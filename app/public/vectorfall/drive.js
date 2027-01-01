import {driving,impactLoad,padPhase,smooth} from './rules.js'

// A short ignition, sustained thrust and a soft return. Sample on the
// authoritative 42-tick pad window, including spectator cuts and replays.
export function drivePulse(p,t){
  if(p.exit!=null)return 0
  const load=impactLoad(p,t)
  if(load)return -load
  if(driving(p,t)&&(!(p.pad<0)||padPhase(p,t)>=1))return 1
  if(!p.pad||!(t>=p.padAt))return 0
  const u=padPhase(p,t)
  if(u>=1)return 0
  return Math.sign(p.pad)*(.42+.58*smooth(Math.min(1,u*7)))*smooth(Math.min(1,(1-u)*2.65))
}
