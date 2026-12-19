// Distances in metres, all times on the server's monotonic clock in ms.
const TRACK = 520, BASE = 10, STEP = 0.55, DURATION = 60000;
const KICK = 600, RECOIL = 200, STUN = 800, SHIELD = 2000;
const rhythm = [1350, 900, 900, 900, 1200, 750, 750, 750, 1500, 750, 750, 750,
  1200, 600, 600, 600, 1200, 600, 600, 600, 1200, 900, 900, 900];
const beats = [900, 1800, 2700, 3600, 4500];
for (let i = 0; ; i++) {
  const next = beats.at(-1) + rhythm[i % rhythm.length];
  if (next >= DURATION) break;
  beats.push(next);
}
Object.freeze(beats);

export function makeRace(roster, now, start = true) {
  const startAt = start ? now + 3000 : null;
  return {
    phase: start ? 'countdown' : 'lobby', now, startAt, endAt: start ? startAt + DURATION : null,
    trackLength: TRACK, beats, window: 160, winners: [], places: [[], [], []],
    players: roster.map(({id, name, avatar, online = true}, lane) => ({
      id, name, avatar, online, lane, distance: 0, speed: 0, level: 0, hitCount: 0,
      lastBeat: -1, lastHitAt: null, kickAt: null, attackAt: null, stunAt: null,
      attackUsed: false, attackSide: null, attackedBy: null, finishAt: null, place: null, dnf: false,
    })),
  };
}

const active = p => p.finishAt === null && !p.dnf;
const until = (at, duration) => at === null ? -Infinity : at + duration;
function pace(p, now) {
  if (!active(p)) return 0;
  if (now < until(p.kickAt, RECOIL)) return -8;
  return (BASE + STEP * p.level) * (now < until(p.kickAt, KICK) || now < until(p.stunAt, STUN) ? 0.5 : 1);
}

// Split integration at the actual recoil/recovery instants. Finish times are
// interpolated within the update so the order never depends on seat or tick.
function move(p, from, to) {
  while (active(p) && from < to) {
    const recoil = until(p.kickAt, RECOIL), kick = until(p.kickAt, KICK), stun = until(p.stunAt, STUN);
    const end = Math.min(to, from < recoil ? recoil : from < kick ? kick : Infinity,
      from < stun ? stun : Infinity);
    const speed = pace(p, from);
    const next = p.distance + (end - from) * speed / 1000;
    if (next >= TRACK) {
      p.finishAt = from + (TRACK - p.distance) / speed * 1000;
      p.distance = TRACK;
    } else {
      p.distance = Math.max(0, next);
    }
    from = end;
  }
  p.speed = pace(p, to);
}

// Returns true only for the transition into the finished state.
export function advance(race, now) {
  if (race.phase === 'finished' || race.phase === 'lobby') return false;
  const from = Math.max(race.now, race.startAt);
  race.now = Math.max(now, race.now);
  if (race.now < race.startAt) return false;
  race.phase = 'race';
  for (const p of race.players) {
    move(p, from, Math.min(race.now, race.endAt));
    if (active(p) && race.now >= race.endAt) {
      p.dnf = true;
      p.speed = 0;
    }
  }
  if (race.players.some(active)) return false;
  race.phase = 'finished';
  const finishers = race.players.filter(p => !p.dnf && p.finishAt !== null)
    .sort((a, b) => a.finishAt - b.finishAt);
  let rank = 0;
  for (const [i, p] of finishers.entries()) {
    if (p.finishAt - finishers[rank].finishAt >= 1) rank = i;
    p.place = rank + 1;
    race.places[rank]?.push(p.id);
  }
  race.winners = race.places[0];
  return true;
}

// Lanes stay in their starting order. A rider can only reach the adjacent
// active lane, even when that opponent is far ahead or has a temporary shield.
export function rival(race, p, side) {
  if (!active(p) || !p.online || (side !== 'left' && side !== 'right')) return;
  const delta = side === 'left' ? -1 : 1;
  for (let lane = p.lane + delta; race.players[lane]; lane += delta) {
    const candidate = race.players[lane];
    if (candidate.online && active(candidate)) return candidate;
  }
}

export function ride(race, id, action, roundTrip = 0) {
  if (race.phase !== 'race') return;
  const p = race.players.find(player => player.id === id);
  const now = race.now;
  if (!p?.online || !active(p) || now < until(p.kickAt, KICK) || now < until(p.stunAt, STUN)) return;
  if (action.type === 'hit') {
    // A client sees a delayed snapshot and the tap travels back. Trust only
    // measured latency, never a beat number or timestamp provided by a client.
    const lag = Math.max(0, Math.min(80, roundTrip));
    const at = now - race.startAt - lag;
    const beat = race.beats.findIndex(t => Math.abs(at - t) <= race.window);
    if (beat === -1) {
      p.kickAt = now;
      p.level = Math.max(0, p.level - 1);
    } else if (beat > p.lastBeat) {
      p.lastBeat = beat;
      p.lastHitAt = now;
      p.level++;
      p.hitCount++;
      // Credit the small speed increment from when the beat was played.
      p.distance += lag * STEP / 1000;
      if (p.distance >= TRACK) {
        p.distance = TRACK;
        p.finishAt = now;
      }
    }
    p.speed = pace(p, now);
  } else if (action.type === 'attack' && !p.attackUsed) {
    const target = rival(race, p, action.side);
    if (!target) return 'Gerade kein passender Gegner. Deine Gerte bleibt bereit.';
    if (now < until(target.stunAt, SHIELD)) return 'Dieser Jockey ist noch kurz geschützt.';
    p.attackAt = now;
    p.attackSide = action.side;
    p.attackUsed = true;
    target.attackedBy = p.id;
    // The struck jockey's mount bucks. Unlike a mistimed personal tap this
    // interrupts the rhythm temporarily without removing a permanent level.
    target.kickAt = now;
    target.stunAt = now;
    target.speed = pace(target, now);
  }
}
