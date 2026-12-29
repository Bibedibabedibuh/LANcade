import { randomUUID } from 'node:crypto';
import { Extras, applyItem, botSpread } from './extras.mjs';
import { newMarks, recordShot } from './marks.mjs';
import { contains, defaultRules, effect, sizeOf, teamScores } from '../../public/aimgott/perks.js';
import { cooldown, DISTANCES, radiusX, radiusY, targetAt } from '../../public/aimgott/geometry.js';

export const CAPACITY = 12;
const COUNTDOWN = 3000, LIMIT = 180000, BREAK = 1500, FRAME_GRACE = 120;
const LATE_WINDOW = 500;
const FIELDS = {
  1: {left: .193, top: .29, width: .614, height: .317, slot: 6000, period: 3100, dx: .065, dy: .095},
  2: {left: .21, top: .30, width: .58, height: .24, slot: 6000, period: 4150, dx: .049, dy: .070},
  3: {left: .18, top: .23, width: .64, height: .285, slot: 9000, period: 5700, dx: .026, dy: .042},
};
const PATTERNS = ['horizontal', 'arch', 'vertical'];
const COLORS = ['#52dfff', '#ffbc48', '#ff72bc', '#a990ff', '#44ebbc', '#ff795e',
  '#d6f661', '#639bff', '#ff97ec', '#fff48a', '#7bff91', '#eeeeff'];
function playerColors(roster) {
  const taken = new Set();
  const colors = roster.map(({profileColor}) => {
    if (typeof profileColor !== 'string' || !/^#[a-f0-9]{6}$/i.test(profileColor)) return;
    const color = profileColor.toLowerCase();
    if (taken.has(color)) return;
    taken.add(color);
    return color;
  });
  const free = COLORS.filter(color => !taken.has(color));
  return colors.map(color => color ?? free.shift());
}

const validPoint = (x, y) => Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x <= 1 && y >= 0 && y <= 1;
// Times in ms, spread in target radii. Tracking lag matters most on fast passes.
export const BOT_LEVELS = [
  {reaction: 1275, variation: 775, retry: 660, spread: 1.82, lag: 130},
  {reaction: 650, variation: 500, retry: 370, spread: 1.22, lag: 70},
  {reaction: 340, variation: 330, retry: 220, spread: 1.12, lag: 35},
];

// Visual movement only. Vary the arc by seat and attempt, without consuming
// any of the random draws used for hit accuracy or the next plate.
function botCursor(path, target, now) {
  const {from, start, end, bend} = path;
  const u = Math.min(1, (now - start) / Math.max(1, end - start));
  const sweep = Math.min(1, u / .8);
  const correction = Math.max(0, (u - .8) / .2);
  const overshoot = Math.abs(bend) * .32;
  const smooth = t => t * t * (3 - 2 * t);
  const along = smooth(sweep) * (1 + overshoot) - smooth(correction) * overshoot;
  const across = bend * Math.sin(Math.PI * smooth(u)) * (1 - 1.28 * u);
  const dx = (target.x - from.x) * 16, dy = (target.y - from.y) * 9;
  const clamp = n => Math.max(0, Math.min(1, n));
  return {x: clamp(from.x + (dx * along - dy * across) / 16),
    y: clamp(from.y + (dy * along + dx * across) / 9), at: now};
}

export function makeLobby(roster, now) {
  const colors = playerColors(roster);
  return {
    phase: 'lobby', roundId: '', now, startAt: 0, endAt: 0,
    leg: 1, stage: 1, nextStageAt: 0, winners: [],
    players: roster.map(({id, name, avatar, online, side, botLevel}, i) => ({
      id, name, avatar, online, botLevel, color: colors[i], aim: null, side: side === 't' ? 't' : 'ct',
      score: 0, kills: 0, shots: 0, misses: 0, bestMs: null, cooldownUntil: 0, dnf: false,
    })),
    number: 0, target: null, lastHit: null, places: [],
  };
}

function rank(players) {
  const ranked = players.filter(p => !p.dnf).sort((a, b) => b.score - a.score);
  const places = ranked.map(() => []);
  let place = 0;
  ranked.forEach((p, index) => {
    if (index && ranked[index - 1].score !== p.score) place = index;
    places[place].push(p.id);
  });
  return places;
}

function teamPlaces(players) {
  const active = players.filter(p => !p.dnf);
  const teams = teamScores(players).filter(team => active.some(p => p.side === team.id));
  return rank(teams).map(sides => active.filter(p => sides.includes(p.side)).map(p => p.id));
}

function reachedGoal(s, p) {
  const tally = s.teams ? teamScores(s.players).find(team => team.id === p.side) : p;
  return tally.kills >= s.goal;
}

function nearby(a, b) {
  // Compare the actual two rays. Flat screen distances vary with yaw.
  const ax = (a.x - .5) * 2, ay = (.5 - a.y) * 1.125;
  const bx = (b.x - .5) * 2, by = (.5 - b.y) * 1.125;
  const cosine = (ax * bx + ay * by + 1) / (Math.hypot(ax, ay, 1) * Math.hypot(bx, by, 1));
  return cosine > Math.cos(12 * Math.PI / 180);
}

function nextDepth(stage, remaining, previous, random) {
  const depths = DISTANCES[stage];
  if (stage === 1) return depths[Math.floor(random() * depths.length)];
  // Rifle stages use every distance once per shuffle, without a repeat
  // between the last draw of one shuffle and the first draw of the next.
  if (!remaining.length) remaining.push(...depths);
  const choices = remaining.filter(d => d !== previous?.depth);
  const depth = choices[Math.floor(random() * choices.length)];
  remaining.splice(remaining.indexOf(depth), 1);
  return depth;
}

function movement(stage, index, random) {
  const {period, dx, dy} = FIELDS[stage];
  const kind = PATTERNS[index % PATTERNS.length];
  const direction = random() < .5 ? -1 : 1;
  return {kind, period, dx: kind === 'vertical' ? 0 : dx * direction,
    dy: kind === 'horizontal' ? 0 : kind === 'arch' ? dy / 2 : dy * direction};
}

function nextTarget(stage, remaining, previous, shownAt, random, motion) {
  const {left, top, width, height} = FIELDS[stage];
  // Reserve room for the entire path, including the lowest point of an arc.
  const padX = Math.abs(motion?.dx ?? 0), padY = Math.abs(motion?.dy ?? 0);
  const position = () => ({x: left + padX + random() * (width - 2 * padX),
    y: top + padY + random() * (height - 2 * padY)});
  let point = position();
  const depth = nextDepth(stage, remaining, previous, random);
  if (previous) {
    // Sample the whole field again, including the same side of the range.
    // Bound retries for a constant RNG and retain the original pistol rule.
    if (stage !== 1 || motion) {
      for (let n = 0; n < 8 && nearby(previous, point); n++) point = position();
    }
    if (nearby(previous, point)) {
      const span = stage === 1 ? .127 : .11;
      if (motion) point.x = previous.x <= .5 ? left + width - padX : left + padX;
      else point.x = previous.x <= .5 ? .68 + random() * span : left + random() * span;
    }
  }
  return {id: randomUUID(), ...point, depth, shownAt, motion};
}

// Reveal the target and its fresh ID together. An earlier slot's shot
// cannot be reused, even if the new target appears at the same position.
export class ShootingRange {
  constructor(roster, now, random = Math.random, mode = 'classic', custom = defaultRules(), teams = false) {
    this.random = random;
    const startAt = now + COUNTDOWN;
    this.state = {...makeLobby(roster, now), phase: 'countdown', roundId: randomUUID(),
      mode, teams, goal: mode === 'classic' ? 3 : 5, specials: [], startAt, endAt: startAt + LIMIT};
    if (mode === 'custom') {
      this.state.custom = custom;
      this.state.goal = custom.goal;
    }
    if (mode !== 'classic' && (mode !== 'custom' || custom.enabled.length)) this.extras = new Extras(this.state, random);
    this.boundary = startAt;
    this.nextAt = Infinity;
    this.remainingDepths = [];
    this.pattern = 0;
    this.bots = this.state.players.filter(p => p.botLevel != null);
    this.botShots = [];
    this.paths = new Map();
    // Keep private shot outcomes outside the shared state and the scoring path.
    this.endedTargets = new Map();
    this.lateCounts = new Map();
    this.marks = new Map(roster.map(p => [p.id, newMarks()]));
  }

  rememberTarget(target, at, winnerId = null) {
    if (!target || this.state.now - at > LATE_WINDOW) return;
    this.endedTargets.set(target.id, {at, winnerId, notified: new Set()});
  }

  reportLate(id, targetId, notify) {
    const ended = this.endedTargets.get(targetId);
    if (!ended || ended.winnerId === id || ended.notified.has(id)) return;
    ended.notified.add(id);
    const counts = this.lateCounts.get(id) ?? {claimed: 0, expired: 0};
    counts[ended.winnerId === null ? 'expired' : 'claimed']++;
    this.lateCounts.set(id, counts);
    const {roundId, leg} = this.state;
    notify({type: 'lateShot', roundId, leg, targetId, winnerId: ended.winnerId});
  }

  finishLeg(at) {
    const s = this.state;
    const active = s.teams ? teamScores(s.players) : s.players.filter(p => !p.dnf);
    const best = Math.max(0, ...active.map(p => p.kills));
    const leaders = active.filter(p => p.kills === best);
    s.winners.push(best && leaders.length === 1 ? leaders[0].id : null);
    if (s.extra) this.rememberTarget(s.extra, Math.min(at, s.extra.until));
    this.rememberTarget(s.target, at);
    s.target = null;
    this.pending = null;
    this.extras?.finish(s);
    this.paths.clear();
    for (const p of s.players) p.aim = null;
    this.nextAt = Infinity;
    this.boundary = s.nextStageAt = at + (s.unlock ? 4600 : BREAK);
  }

  aim(id, {roundId, leg, x, y}, now) {
    const s = this.state;
    if (s.phase !== 'running' || s.nextStageAt || roundId !== s.roundId || leg !== s.leg || !validPoint(x, y)) return;
    const p = s.players.find(p => p.id === id);
    if (!p?.online || p.dnf || p.botLevel != null || (p.aim && now - p.aim.at < 40)) return;
    p.aim = {x, y, at: now};
  }

  prepareTarget() {
    const s = this.state;
    const motion = s.leg % 2 === 0 ? movement(s.stage, this.pattern++, this.random) : undefined;
    const t = nextTarget(s.stage, this.remainingDepths, this.previous, this.nextAt, this.random, motion);
    if (s.extra && Math.abs(t.x - s.extra.x) < .22) t.x = s.extra.x < .5 ? .68 : .32;
    return t;
  }

  preview(id) {
    const s = this.state;
    if (!this.pending || !effect(s.players.find(p => p.id === id && !p.dnf), 'wall', s.now)) return;
    const {x, y, depth} = this.pending;
    return {x, y, depth, until: this.nextAt};
  }

  // Return true for a change that should be broadcast between regular frames.
  advance(now) {
    const s = this.state;
    if (s.phase === 'finished') return false;
    s.now = Math.max(s.now, now);
    for (const [id, ended] of this.endedTargets) {
      if (s.now - ended.at > LATE_WINDOW) this.endedTargets.delete(id);
    }
    for (const p of s.players) {
      if (p.aim && s.now - p.aim.at > 850) p.aim = null;
      if (p.lastMiss && s.now - p.lastMiss.at >= 450) delete p.lastMiss;
    }
    if (s.now < s.startAt) return false;
    let changed = false;
    // Always advance from the scheduled boundary so delayed ticks do not
    // stretch a stage. A hit moves the next boundary up to the shot time.
    while (s.now >= this.boundary) {
      changed = true;
      const at = this.boundary;
      if (s.target) this.previous = targetAt(s.target, at);
      if (s.nextStageAt) {
        s.nextStageAt = 0;
        if (s.leg === 6) {
          s.phase = 'finished';
          for (const p of s.players) p.marks = this.marks.get(p.id);
          s.places = s.teams ? teamPlaces(s.players) : rank(s.players);
          return true;
        }
        s.leg++;
        this.extras?.begin(s, at);
        s.stage = Math.ceil(s.leg / 2);
        if (s.leg % 2 === 1) this.remainingDepths = [];
        this.pattern = 0;
        s.endAt = at + LIMIT;
        for (const p of s.players) p.kills = 0;
      }
      if (at >= s.endAt) {
        this.finishLeg(s.endAt);
        continue;
      }
      s.phase = 'running';
      s.number++;
      this.rememberTarget(s.target, at);
      s.target = null;
      this.pending = null;
      this.nextAt = at + 650 + Math.floor(this.random() * 1001);
      this.boundary = Math.min(s.endAt, at + FIELDS[s.stage].slot);
    }
    if (this.extras?.tick(this, BOT_LEVELS)) changed = true;
    if (s.nextStageAt) return changed;
    if (s.now < this.nextAt) {
      if (!this.pending && this.nextAt - s.now <= 500 && s.players.some(p => effect(p, 'wall', s.now))) {
        this.pending = this.prepareTarget();
        changed = true;
      }
      const event = changed || (!!s.target && this.fireBots());
      this.trackBots();
      return event;
    }
    const previewed = !!this.pending;
    s.target = this.pending ?? this.prepareTarget();
    s.target.shownAt = s.now;
    this.pending = null;
    this.nextAt = Infinity;
    // Replace all pending attempts on reveal, including retries for the last plate.
    this.botShots = this.bots.map(player => {
      const skill = BOT_LEVELS[player.botLevel];
      const delay = skill.reaction + this.random() * skill.variation;
      const headStart = previewed && effect(player, 'wall', s.now) ? 400 : 0;
      const aimTime = Math.max(130, delay * (1 + s.target.depth / 160 + (s.target.motion ? .18 : 0)) - headStart);
      return {player, skill, at: Math.max(s.now + aimTime, player.cooldownUntil)};
    }).sort((a, b) => a.at - b.at);
    this.trackBots();
    return true;
  }

  trackBots() {
    const s = this.state;
    if (!s.target && !s.extra) return;
    for (const [seat, player] of this.bots.entries()) {
      const main = s.target && this.botShots.find(a => a.player === player);
      const extra = s.extra && this.extras.attempts.find(a => a.player === player && !a.done);
      const shot = extra && (!main || extra.at <= main.at) ? extra : main;
      if (!shot) continue;
      const target = shot === extra ? s.extra : s.target;
      const end = Math.max(shot.at, player.cooldownUntil);
      let path = this.paths.get(player);
      if (path?.target !== target || path.end !== end) {
        const phase = (seat + 1) * 2.4 + s.number * 1.7 + end * .003;
        const bend = (.1 + .055 * Math.cos(phase)) * (Math.sin(phase) < 0 ? -1 : 1);
        path = {target, end, start: s.now, from: player.aim ?? {x: .5, y: .5}, bend};
        this.paths.set(player, path);
      }
      player.aim = botCursor(path, targetAt(target, s.now - shot.skill.lag), s.now);
    }
  }

  fireBots() {
    const s = this.state;
    let fired = false;
    for (const attempt of this.botShots) {
      const {player, skill} = attempt;
      if (attempt.at > s.now || player.cooldownUntil > s.now) continue;
      const t = targetAt(s.target, s.now - this.random() * skill.lag);
      const angle = this.random() * 2 * Math.PI;
      const error = this.random() * skill.spread * (1 + t.depth / 450) * botSpread(player,s.now)
        * (effect(player,'magnet',s.now) ? .55 : 1);
      const result = this.shoot(player.id, {
        roundId: s.roundId, targetId: t.id,
        x: Math.max(0, Math.min(1, t.x + Math.cos(angle) * error * radiusX(t.depth))),
        y: Math.max(0, Math.min(1, t.y + Math.sin(angle) * error * radiusY(t.depth))),
      });
      if (result === 'hit') return true;
      fired = true;
      attempt.at = Math.max(player.cooldownUntil, s.now + skill.retry * (1 + this.random()));
    }
    if (fired) this.botShots.sort((a, b) => a.at - b.at);
    return fired;
  }

  shoot(id, {roundId, leg, targetId, x, y, aimAt}, notify) {
    const s = this.state;
    // Older clients omit leg. A delayed empty shot has no target ID to
    // distinguish it from a new shot after a weapon change.
    if (s.phase !== 'running' || roundId !== s.roundId || (leg !== undefined && leg !== s.leg) ||
        (aimAt !== undefined && !Number.isFinite(aimAt)) ||
        !validPoint(x, y)) return;
    const p = s.players.find(player => player.id === id);
    if (!p?.online || p.dnf || s.now < p.cooldownUntil) return;
    // Only the visual sample may rewind. Arrival order, score, cooldown
    // and reaction time always use the server clock.
    const at = Math.min(s.now, Math.max(s.now - FRAME_GRACE, aimAt ?? s.now));
    const extra = s.extra && s.extra.id === targetId;
    const t = targetAt(extra ? s.extra : s.target, at);
    // A null ID is a deliberate shot at an empty range. Late packets for
    // claimed or expired targets are harmless and carry no penalty.
    if (targetId !== null && (!t || targetId !== t.id)) {
      if (notify && p.botLevel == null) this.reportLate(id, targetId, notify);
      return;
    }
    if (s.nextStageAt) return;
    p.aim = {x, y, at: s.now};
    p.cooldownUntil = s.now + cooldown(s.stage, p.side);
    p.shots++;
    const marks = this.marks.get(id);
    if (!t || targetId === null || !contains(t, {x,y}, sizeOf(t,p,s.now))) {
      recordShot(marks, s.stage, {miss: true});
      p.misses++;
      if (p.botLevel != null) p.lastMiss = p.aim;
      return 'miss';
    }
    const ms = Math.round(s.now - t.shownAt);
    this.rememberTarget(t, s.now, id);
    if (extra) {
      const {sabotaged, ...result} = applyItem(s, p, t.kind, this.random);
      recordShot(marks, s.stage, {kind: t.kind, sabotaged});
      s.lastHit = {id:t.id, x:t.x, y:t.y, depth:t.depth, playerId:id, at:s.now, ms, item:t.kind, ...result};
      s.extra = null;
      if (reachedGoal(s, p)) this.finishLeg(s.now);
      return 'hit';
    }
    recordShot(marks, s.stage, {ms});
    p.score++;
    p.kills++;
    p.bestMs = Math.min(p.bestMs ?? Infinity, ms);
    this.previous = s.lastHit = {id: t.id, x: t.x, y: t.y, depth: t.depth, playerId: id, at: s.now, ms};
    s.target = null;
    if (reachedGoal(s, p)) this.finishLeg(s.now);
    else this.boundary = s.now;
    return 'hit';
  }
}
