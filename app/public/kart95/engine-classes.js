import {ccOffsets} from './rules.js'

// Keep the three original classes unchanged. The optional fourth class
// doubles throttle increments, without scaling collision or braking forces.
const original=ccOffsets.map((offset,i)=>({offset,throttle:1,slip:i===2?0x120:0,terrain:i===2?48:0}))
const extra={offset:288,throttle:2,slip:0,terrain:48}
export const engineClasses=[...original,extra].map(Object.freeze)
