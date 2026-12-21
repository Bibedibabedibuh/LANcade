import { randomUUID } from 'node:crypto';
import { cooldown, DISTANCES, radiusX, radiusY, targetAt } from '../../public/aimgott/geometry.js';

export const CAPACITY = 12;
const COUNTDOWN = 3000, LIMIT = 180000, BREAK = 1500, FRAME_GRACE = 120;
const FIELDS = {
  1: {left: .193, top: .29, width: .614, height: .317, slot: 6000, period: 3100, dx: .065, dy: .095},
  2: {left: .21, top: .30, width: .58, height: .24, slot: 6000, period: 4150, dx: .049, dy: .070},
  3: {left: .18, top: .23, width: .64, height: .285, slot: 9000, period: 5700, dx: .026, dy: .042},
};
const PATTERNS = ['horizontal', 'arch', 'vertical'];
// Times in ms, spread in target radii. Tracking lag matters most on fast passes.
export const BOT_LEVELS = [
  {reaction: 1150, variation: 750, retry: 600, spread: 1.65, lag: 115},
  {reaction: 650, variation: 500, retry: 370, spread: 1.22, lag: 70},
  {reaction: 340, variation: 330, retry: 220, spread: 1.04, lag: 35},
];

export function makeLobby(roster, now) {
  return {
    phase: 'lobby', roundId: '', now, startAt: 0, endAt: 0,
    leg: 1, stage: 1, nextStageAt: 0, winners: [],
    players: roster.map(({id, name, avatar, online, side, botLevel}) => ({
      id, name, avatar, online, botLevel, side: side === 't' ? 't' : 'ct',
      score: 0, kills: 0, bestMs: null, cooldownUntil: 0, dnf: false,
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
  constructor(roster, now, random = Math.random) {
    this.random = random;
    const startAt = now + COUNTDOWN;
    this.state = {...makeLobby(roster, now), phase: 'countdown', roundId: randomUUID(),
      startAt, endAt: startAt + LIMIT};
    this.boundary = startAt;
    this.nextAt = Infinity;
    this.remainingDepths = [];
    this.pattern = 0;
    this.bots = this.state.players.filter(p => p.botLevel != null);
    this.botShots = [];
  }

  finishLeg(at) {
    const s = this.state;
    const active = s.players.filter(p => !p.dnf);
    const best = Math.max(0, ...active.map(p => p.kills));
    const leaders = active.filter(p => p.kills === best);
    s.winners.push(best && leaders.length === 1 ? leaders[0].id : null);
    s.target = null;
    this.nextAt = Infinity;
    this.boundary = s.nextStageAt = at + BREAK;
  }

  // Return true for a change that should be broadcast between regular frames.
  advance(now) {
    const s = this.state;
    if (s.phase === 'finished') return false;
    s.now = Math.max(s.now, now);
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
          s.places = rank(s.players);
          return true;
        }
        s.leg++;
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
      s.target = null;
      this.nextAt = at + 650 + Math.floor(this.random() * 1001);
      this.boundary = Math.min(s.endAt, at + FIELDS[s.stage].slot);
    }
    if (s.now < this.nextAt) return changed || (!!s.target && this.fireBots());
    this.nextAt = Infinity;
    const motion = s.leg % 2 === 0 ? movement(s.stage, this.pattern++, this.random) : undefined;
    s.target = nextTarget(s.stage, this.remainingDepths, this.previous, s.now, this.random, motion);
    // Replace all pending attempts on reveal, including retries for the last plate.
    this.botShots = this.bots.map(player => {
      const skill = BOT_LEVELS[player.botLevel];
      const delay = skill.reaction + this.random() * skill.variation;
      const aimTime = delay * (1 + s.target.depth / 160 + (motion ? .18 : 0));
      return {player, skill, at: Math.max(s.now + aimTime, player.cooldownUntil)};
    }).sort((a, b) => a.at - b.at);
    return true;
  }

  fireBots() {
    const s = this.state;
    let fired = false;
    for (const attempt of this.botShots) {
      if (attempt.at > s.now) break;
      const {player, skill} = attempt;
      const t = targetAt(s.target, s.now - this.random() * skill.lag);
      const angle = this.random() * 2 * Math.PI;
      const error = this.random() * skill.spread * (1 + t.depth / 450);
      const result = this.shoot(player.id, {
        roundId: s.roundId, targetId: t.id,
        x: t.x + Math.cos(angle) * error * radiusX(t.depth),
        y: t.y + Math.sin(angle) * error * radiusY(t.depth),
      });
      if (result === 'hit') return true;
      fired = true;
      attempt.at = Math.max(player.cooldownUntil, s.now + skill.retry * (1 + this.random()));
    }
    if (fired) this.botShots.sort((a, b) => a.at - b.at);
    return fired;
  }

  shoot(id, {roundId, targetId, x, y, aimAt}) {
    const s = this.state;
    if (s.phase !== 'running' || s.nextStageAt || roundId !== s.roundId ||
        (aimAt !== undefined && !Number.isFinite(aimAt)) ||
        !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 1 || y < 0 || y > 1) return;
    const p = s.players.find(player => player.id === id);
    if (!p?.online || p.dnf || s.now < p.cooldownUntil) return;
    // Only the visual sample may rewind. Arrival order, score, cooldown
    // and reaction time always use the server clock.
    const at = Math.min(s.now, Math.max(s.now - FRAME_GRACE, aimAt ?? s.now));
    const t = targetAt(s.target, at);
    // A null ID is a deliberate shot at an empty range. Late packets for
    // claimed or expired targets are harmless and carry no penalty.
    if (targetId !== null && (!t || targetId !== t.id)) return;
    p.cooldownUntil = s.now + cooldown(s.stage, p.side);
    if (!t || targetId === null ||
        Math.hypot((x - t.x) / radiusX(t.depth), (y - t.y) / radiusY(t.depth)) > 1) return 'miss';
    const ms = Math.round(s.now - t.shownAt);
    p.score++;
    p.kills++;
    p.bestMs = Math.min(p.bestMs ?? Infinity, ms);
    this.previous = s.lastHit = {id: t.id, x: t.x, y: t.y, depth: t.depth, playerId: id, at: s.now, ms};
    s.target = null;
    if (p.kills === 3) this.finishLeg(s.now);
    else this.boundary = s.now;
    return 'hit';
  }
}
