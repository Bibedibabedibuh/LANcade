import {fps} from './machine.js'
import {castles} from './territories.js'

// Keep previews, adjudication and the post-run explanation on the same integer clock.
export const ticks=seconds=>Math.round(seconds*fps)
export const collectionLimit=ticks(180)
export function allowance(t,site,p,count){
  if(!site.owner||site.owner===p.id)return 0
  const age=Math.floor((t-site.since)/(60*fps))
  const catchup=count>1?Math.floor(3*(p.rank-1)/(count-1)):0
  return age+Math.min(3,Math.max(0,catchup))
}
export const effective=run=>run.time-ticks(run.credit||0)
// Negative wins. Only simultaneous challengers have a raw-time tiebreaker.
export const compare=(a,b)=>b.value-a.value||effective(a)-effective(b)
export const simultaneous=(a,b)=>compare(a,b)||a.time-b.time
export const capturePoints=(id,owner)=>owner?35:castles.includes(id)?50:20
export function eventBonus(event,id,owner,flawless){
  if(!event?.targets.includes(id)||event.kind==='bounty'&&owner!==event.leader||
    event.kind==='stars'&&!flawless)return 0
  return event.bonus
}
