import {classic,horizons} from '../../public/kart95/rules.js'

// The pack ID is stable across independent installations and versions.
const base=Object.freeze({rules:classic,extra:false,arenaRev:-321,retryDelay:33})
const expansion=Object.freeze({rules:horizons,extra:true,arenaRev:-317,retryDelay:43})
export const packProfile=id=>id==='horizons'?expansion:base
export const roadProfile=road=>road.art?.key?.startsWith('horizons/')?expansion:base
