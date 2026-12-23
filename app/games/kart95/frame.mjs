// The same frame feeds the local renderer and the LAN snapshot encoder.
// These are borrowed references. Copy before retaining a previous frame.
export function raceFrame(race){
  return {...(race.cutAt?{cutAt:race.cutAt}:{}),...(race.line?{line:race.line}:{}),...(race.skyProgress!=null?{skyProgress:race.skyProgress}:{}),players:race.players,tick:race.tick,end:race.end,starMusic:race.starMusic,
    ...(race.road.actorEvents?{actorEvents:race.road.actorEvents}:{}),
    ...(race.looseCoins?{looseCoins:race.looseCoins}:{}),
    objects:race.objects,broken:race.road.broken,blockStages:race.road.blockStages,blockTimes:race.road.blockTimes,
    swimmers:race.swimmers,moles:race.moles?.slots,castle:race.castle,
    panelPhase:race.panelPhase,coinPhase:race.coinPhase,
    available:race.pickups.map(i=>i.wait?0:1).join('')}
}
