import { advance, ride, rival } from './race.mjs';

// Each lightning mark gets one decision, even if a kick blocks the input.
// Timing errors are in ms. A bad swing costs the same as a human miss.
const skills = [
  {skip: .34, miss: .12, spread: 90, clear: .50, attack: .35},
  {skip: .16, miss: .05, spread: 70, clear: .76, attack: .70},
  {skip: .04, miss: .01, spread: 48, clear: .95, attack: .95},
];
export const validLevel = level => Number.isInteger(level) && level >= 0 && level < skills.length;

function jockey(race, p, random) {
  const skill = skills[p.botLevel];
  const strikeAt = random() < skill.attack ? 300 + random() * 1000 : Infinity;
  const takeoffs = race.hurdles.map(() => random() < skill.clear
    ? 220 + random() * 340 : random() < .5 ? 730 : 80);
  let beat = 0, swingAt = null, jumped = -1;
  return () => {
    if (p.finishAt !== null || p.dnf) return;
    // The score grows during the race as each rider approaches a fence.
    if (swingAt === null && beat < p.beats.length) {
      const roll = random();
      if (roll < skill.skip) beat++;
      else {
        const error = roll < skill.skip + skill.miss ? 120 + random() * 60 : random() * skill.spread;
        swingAt = race.startAt + p.beats[beat] + (random() < .5 ? -error : error);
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
    if (!p.attackUsed && p.distance >= strikeAt) {
      const left = rival(race, p, 'left'), right = rival(race, p, 'right');
      if (!left && !right) return;
      const side = !right || (left && Math.abs(left.distance - p.distance) < Math.abs(right.distance - p.distance))
        ? 'left' : 'right';
      ride(race, p.id, {type: 'attack', side});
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
      next += 20;
    }
    return advance(race, now);
  };
}
