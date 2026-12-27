import { advance, ride, rival } from './race.mjs';

// Each lightning mark gets one decision, even if a kick blocks the input.
// Timing errors are in ms. A bad swing costs the same as a human miss.
const skills = [
  {skip: .30, miss: .055, spread: 86, clear: .63, attack: .35, defend: .18},
  {skip: .12, miss: .026, spread: 68, clear: .84, attack: .70, defend: .43},
  {skip: .08, miss: .017, spread: 54, clear: .91, attack: .95, defend: .65},
];
const STEP = 20;
export const validLevel = level => Number.isInteger(level) && level >= 0 && level < skills.length;

// Prefer the leader. A rider flanked on both sides already faces a second
// threat, so give them some breathing room and avoid chasing stragglers.
function targetScore(race, p, q, side) {
  if (!q || q.incoming || Math.max(q.shieldUntil, q.turboUntil) > race.now) return -Infinity;
  if (q.received > p.received && q.distance < p.distance) return -Infinity;
  const pressure = q.received + (rival(race, q, side) ? .65 : 0);
  return q.distance - pressure * race.reach;
}

function jockey(race, p, random) {
  const skill = skills[p.botLevel];
  const role = p.persona;
  const aggression = role === 'fighter' ? 1 : role === 'precise' ? .2 : skill.attack;
  const defend = skill.defend + (['fighter', 'tactics'].includes(role) ? .12 : 0);
  const wantsAttack = random() < aggression;
  let strikeAt = (.16 + random() * (role === 'fighter' ? .15 : .52)) * race.trackLength;
  const clear = skill.clear + (role === 'jumper' ? .06 : 0);
  const takeoffs = race.hurdles.map(() => random() < clear
    ? role === 'jumper' ? 300 + random() * 160 : 220 + random() * 340
    : random() < .5 ? 730 : 80);
  let warning, defendAt, fullAt;
  let beat = 0, swingAt = null, jumped = -1;
  return () => {
    if (p.finishAt !== null || p.dnf) return;
    const fraction = p.distance / race.trackLength;
    // Bank a full gauge briefly for defence or the final straight. Waiting
    // for a fixed race percentage used to discard entire charges on long tracks.
    if (p.energy >= 100 && race.now >= p.turboUntil) {
      fullAt ??= race.now;
      const hold = role === 'tactics' && !p.wind ? 900 : role === 'late' && fraction > .65 ? 1200 : 0;
      if (p.incoming || race.trackLength - p.distance <= p.speed * 5 || race.now - fullAt >= hold)
        ride(race, p.id, {type: 'turbo'});
    } else fullAt = null;
    if (p.incoming) {
      if (warning !== p.incoming) {
        warning = p.incoming;
        defendAt = random() < defend ? warning.at - 80 - random() * 240 : Infinity;
      }
      if (race.now >= defendAt) ride(race, p.id, {type: 'parry', side: warning.side, warning: warning.at});
    }
    // The score grows during the race as each rider approaches a fence.
    if (swingAt === null && beat < p.beats.length) {
      const roll = random();
      // Early hits pay off for longer. Keep the opening deficit of a
      // late bloomer small enough to recover with a strong finish.
      const push = role === 'sprinter' ? .22 - .65 * fraction : role === 'late' ? .65 * fraction - .18 :
        role === 'chaos' ? .38 * Math.sin(fraction * 35) : 0;
      const skip = skill.skip * (1 - push) + (role === 'jumper' ? .018 : role === 'precise' ? .005 : 0);
      if (roll < skip) beat++;
      else {
        const miss = skill.miss * (role === 'steady' ? .94 : 1 - push);
        const spread = Math.min(89, skill.spread * (role === 'precise' ? .8 : 1 - .2 * push));
        const error = roll < skip + miss ? 120 + random() * 60 : random() * spread;
        // Round both early and late taps to the same decision grid. A late
        // 85 ms tap must not become a 100 ms miss while an early one counts.
        const offset = Math.round(error / STEP) * STEP;
        swingAt = race.startAt + p.beats[beat] + (random() < .5 ? -offset : offset);
      }
    }
    if (swingAt !== null && race.now >= swingAt) {
      ride(race, p.id, {type: 'hit'});
      beat++;
      swingAt = null;
    }
    const fence = p.nextHurdle;
    if (fence !== jumped && p.speed > 0 && fence < takeoffs.length &&
        (race.hurdles[fence] - p.distance) * 1000 <= p.speed * takeoffs[fence]) {
      ride(race, p.id, {type: 'jump'});
      jumped = fence;
    }
    if (wantsAttack && !p.incoming && p.strikes && p.distance >= strikeAt) {
      const left = rival(race, p, 'left'), right = rival(race, p, 'right');
      if (!left && !right) return;
      const a = targetScore(race, p, left, 'left'), b = targetScore(race, p, right, 'right');
      if (a === -Infinity && b === -Infinity) return;
      const side = a > b || (a === b && random() < .5) ? 'left' : 'right';
      if (rival(race, side === 'left' ? left : right, side) && random() < .7) {
        strikeAt = p.distance + race.trackLength * .25;
        return;
      }
      ride(race, p.id, {type: 'attack', side});
      strikeAt = p.distance + (role === 'fighter' ? 40 : 150);
    }
  };
}

// Anchor decisions to the gate. Network traffic and long server frames must
// neither give a bot extra attempts nor make it miss a whole group of beats.
export function raceClock(race, random = Math.random) {
  const bots = race.players.filter(p => validLevel(p.botLevel)).map(p => jockey(race, p, random));
  let next = race.startAt;
  return now => {
    while (bots.length && next <= now && next <= race.endAt) {
      if (advance(race, next)) return true;
      for (const think of bots) think();
      next += STEP;
    }
    return advance(race, now);
  };
}
