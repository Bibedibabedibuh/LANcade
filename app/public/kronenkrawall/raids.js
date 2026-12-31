import {breachTimes} from './raid-data.js'
import {drills} from './practice-data.js'
import {C,SIZE,power,towers} from './rules.js'
import {covers} from './defense.js'
import {entry,scout} from './routes.js'

// Encode a deployment as a side and a tile along the outside perimeter.
// Clients never supply spawn coordinates in the village itself.
export const pin=(edge,slot=C)=>edge*SIZE+slot
export const sideOf=point=>Math.floor(point/SIZE)
export const validPin=point=>Number.isInteger(point)&&point>=0&&point<4*SIZE
export const position=point=>entry(sideOf(point),point%SIZE)
export function perimeter(x,y){
 if(!Number.isInteger(x)||!Number.isInteger(y))return
 const dx=x-C,dy=y-C
 const depth=Math.max(Math.abs(dx),Math.abs(dy))
 if(depth<C-1||depth>C+2)return
 const horizontal=Math.abs(dx-.5)>=Math.abs(dy-.5)
 const edge=horizontal?dx<0?0:2:dy<0?1:3
 return pin(edge,Math.max(0,Math.min(SIZE-1,horizontal?y:x)))
}
export function validDrops(drops,site,length){
 return drops===undefined||(!site&&Array.isArray(drops)&&drops.length===length&&drops.every(validPin))
}
// Group limits and spawn times are checked before any reserve is removed.
// Stage 91 opens with one guard and two sappers, followed by the main force.
export function deployments(troops,delay=0,breach=false){
 const rows=[]
 if(breach){
  if(!troops[1]||!troops[5])return null
  troops=troops.slice()
  for(const [j,k] of [1,5].entries()){
   const n=Math.min(troops[k],drills[91][j])
   rows.push({k,n,delay:delay+breachTimes[j]})
   troops[k]-=n
  }
  delay+=breachTimes[2]
 }
 troops.forEach((n,k)=>{if(n)rows.push({n,k,delay})})
 return rows.at(-1)?.delay<=15?rows:null
}
export function formation(chosen,point,overrides){
 return chosen.map((_,k)=>overrides[k]??point)
}
export function preview(base,chosen,drops,order,selected,stats){
 const hero=!!stats&&(selected===chosen.length||!chosen.some(Boolean))
 const k=hero?stats.k:chosen[selected]&&selected!==9?selected:chosen.findIndex((n,k)=>n&&k!==9)
 if(k<0)return
 const at=drops[hero?chosen.length:k]
 const route=scout(base,k,sideOf(at),order,at%SIZE,hero?stats:undefined)
 if(!route)return
 const exposed=base.filter(b=>towers.includes(b.k)&&power(b)&&route.points.some(v=>covers(b,v,k>=10)))
 return {...route,exposed,...(hero?{hero:true}:{})}
}
export const rival=(p,v)=>!!p&&p.team!==v.team&&!v.out&&!v.dnf
export const available=(s,v)=>Math.max(v.shield,s.speed.peace)<=s.t
export function targets(s,p){
 return s.players.filter(v=>rival(p,v)&&available(s,v)).sort((a,b)=>a.i-b.i)
}
export function mapChoices(s,p,filter){
 const n=s.players.length
 if(filter===1)return targets(s,p).map(v=>v.i)
 const start=filter===2?n:0
 return Array.from({length:n+s.sites.length-start},(_,i)=>start+i)
}
export function nextTarget(s,p,to){
 const open=targets(s,p).filter(v=>v.i!==to)
 return open.find(v=>v.i>to)??open[0]
}
export const guns=v=>v.base.filter(b=>towers.includes(b.k)&&power(b))
// Estimate a single hit on a gold mine or the keep with the host's current stock.
export const spoils=(gold,k,raider=false)=>Math.min(Math.floor(gold*.18),(!k?120:k===1?80:8)*(raider?2:1))
export function milestones(raid){
 const percent=raid.total?Math.floor(100*raid.broken/raid.total):0
 return {percent,goals:[percent>=50,!!raid.keep,percent>=100]}
}
