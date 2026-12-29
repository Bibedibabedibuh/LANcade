import {createGame} from '../app/games/rtminigolf/index.mjs'

// Each event remains visible for 48 ticks. At 8x, a 40 ms advance spans
// at most 40 ticks. Ignore repeated snapshots of an already observed event.
export function recordEvents(trace,state){
  for(const {n,type,slot,t} of state.events??[]){
    if(n>trace.length)trace.push([n,type,slot,t])
  }
}

// Only the golf match runs on virtual time. Socket I/O, lobby readiness,
// animation frames and client timeouts continue on their original clocks.
export function golfClock(seed=501){
  let ms=0
  function advance(delta){
    if(!Number.isSafeInteger(delta)||delta<0||!Number.isSafeInteger(ms+delta))
      throw new RangeError('Expected non-negative, integral milliseconds')
    return ms+=delta
  }
  function room(options){
    let value=seed
    const random=()=>((value=(Math.imul(value,1664525)+1013904223)>>>0)/4294967296)
    return createGame({...options,clock:()=>ms,random})
  }
  return {advance,room}
}
