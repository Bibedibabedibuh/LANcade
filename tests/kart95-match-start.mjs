import assert from 'node:assert/strict'
import {advancePlaced} from '../app/games/kart95/match.mjs'

// Some isolated measurements wait on the grid after the signal.
// Advance all slots from green instead of injecting later coordinates.
export function waitOnGrid(r,clock){
  assert.equal(r.road.art.matchClock,336)
  assert.ok(clock>=336&&clock<512)
  for(let tick=336;tick<clock;tick++)for(const o of r.objects)if(o.placed)advancePlaced(o,r.road)
  r.matchClock=clock
  r.blockPhase=clock&7
}
