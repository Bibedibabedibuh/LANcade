import {nextCut} from './race-extras.mjs'

// The same frame feeds the local renderer and the LAN snapshot encoder.
// These are borrowed references. Copy before retaining a previous frame.
export function raceFrame(race){
  return {...(race.road.dx?{dxStage:race.road.dxStage,sun:race.sun}:{}),...(race.cutAt?{cutAt:race.cutAt}:{}),...(race.line?{line:race.line}:{}),...(race.skyProgress!=null?{skyProgress:race.skyProgress}:{}),players:race.players,tick:race.tick,end:race.end,starMusic:race.starMusic,
    ...(race.cutAt?{cut:nextCut(race)}:{}),
    ...(race.road.actorEvents?{actorEvents:race.road.actorEvents}:{}),
    ...(race.looseItems?.length?{looseItems:race.looseItems}:{}),
    ...(race.looseCoins?{looseCoins:race.looseCoins}:{}),
    objects:race.objects,broken:race.road.broken,blockStages:race.road.blockStages,blockTimes:race.road.blockTimes,
    swimmers:race.swimmers,moles:race.moles?.slots,castle:race.castle||race.stones,
    panelPhase:race.panelPhase,coinPhase:race.coinPhase,
    available:race.pickups.map(i=>i.wait?0:1).join('')}
}
