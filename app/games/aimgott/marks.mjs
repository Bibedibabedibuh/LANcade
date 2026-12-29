import { honors } from '../../presentation.mjs';

// Keep counters off the 10 Hz wire until the last leg is over.
export function newMarks() {
  const weapon = () => ({shots: 0, hits: 0});
  return {weapons: [weapon(), weapon(), weapon()], hits: 0, streak: 0, longest: 0,
    skulls: 0, sabotages: 0, timedHits: 0, totalMs: 0};
}

export function recordShot(marks, stage, {miss, kind, sabotaged, ms}) {
  const gun = marks.weapons[stage - 1];
  gun.shots++;
  if (kind === 'skull') marks.skulls++;
  if (sabotaged) marks.sabotages++;
  if (miss || kind === 'skull') {
    marks.streak = 0;
    return;
  }
  gun.hits++;
  marks.hits++;
  if (ms != null) {
    marks.timedHits++;
    marks.totalMs += ms;
  }
  marks.longest = Math.max(marks.longest, ++marks.streak);
}

const rate = (hits, shots) => shots ? hits / shots : 0;

export function markAwards(state) {
  const finalists = state.players.filter(p => !p.dnf).map(p => {
    const {hits, weapons, longest, skulls, sabotages} = p.marks;
    const awp = weapons[2];
    return {
      id: p.id, bestMs: p.bestMs, wins: state.winners.filter(id => id === p.id).length,
      accuracy: rate(hits, p.shots), sniper: rate(awp.hits, awp.shots), longest, skulls, sabotages,
    };
  });
  if (finalists.length < 2) return [];
  const awards = state.teams ? [] : honors(finalists, [['wins', 'Rundensieger', 'Meiste gewonnene Runden']]);
  // Compare exact ratios and round only the displayed percentage.
  for (const [key, name, goal] of [
    ['accuracy', 'Scharfschütze', 'Höchste Trefferquote'],
    ['longest', 'Unaufhaltsam', 'Längste Trefferserie'],
    ['sniper', 'Meisterschütze', 'Beste AWP-Quote'],
    ['skulls', 'Pechvogel', 'Meiste Totenkopftreffer'],
    ['sabotages', 'Saboteur', 'Meiste erfolgreiche Sabotagen'],
  ]) {
    const [award] = honors(finalists, [[key, name, goal]]);
    if (!award) continue;
    if (key === 'accuracy' || key === 'sniper') {
      award.result = (Number(award.result) * 100).toLocaleString('de-DE', {maximumFractionDigits: 1}) + ' %';
    }
    awards.push(award);
  }
  // A reaction of zero milliseconds is a valid record.
  const fastest = finalists.filter(p => p.bestMs != null).sort((a,b) => a.bestMs - b.bestMs);
  if (fastest.length && fastest[0].bestMs !== fastest[1]?.bestMs) {
    awards.push({id: fastest[0].id, name: 'Blitzreflex', goal: 'Schnellster Treffer',
      result: fastest[0].bestMs + ' ms', points: 0, honor: true});
  }
  return awards;
}
