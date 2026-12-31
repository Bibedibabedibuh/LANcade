import {footprints,weapons} from './balance-data.js'
import {C,SIZE,power,towers,health,cost} from './rules.js'

// Coordinates and distances are in map tiles, before isometric projection.
export const entrances=[[0,C],[C,0],[SIZE-1,C],[C,SIZE-1]]
export const directions=['↖','↗','↘','↙']
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const isFortification=k=>towers.includes(k)||[16,17,18].includes(k)
// The LAN reserve fires from the keep. The keep has no weapon of its own.
const garrison={targets:'both',range:18,minRange:0,rate:1}
export const weapon=k=>k===0?garrison:weapons[k]
export const reach=k=>weapon(k)?.range??0
export const minimum=k=>weapon(k)?.minRange??0
export const canHit=(k,air)=>{
 const targets=weapon(k)?.targets
 return targets==='both'||targets===(air?'air':'ground')
}
export function baseHit({k,l}){
 const w=weapon(k)
 return w.hit?.[l-1]??Math.round(w.dps[l-1]*w.rate*10)/10
}
// The same base values appear in construction, inspection and raid scouting.
export function weaponInfo(b,tr){
 const w=weapon(b.k),num=n=>String(n).replace('.',tr(',|.'))
 const range=(w.minRange?w.minRange+'–':'')+num(w.range)
 const hit=num(baseHit(b))+' HP'+(w.bonus?' + '+Math.round(w.bonus[b.l-1]*100)+' % '+tr('Max.-HP|max HP'):'')
 if(!w.rate)return [
  [tr('Auslöser · Radius|Trigger · Radius'),range+' · '+num(w.splash)+tr(' Felder| tiles')],
  [tr('Schaden|Damage'),hit+tr(' nach | after ')+num(w.delay)+' s']]
 return [
  [tr('Reichweite|Range'),range+tr(' Felder| tiles')],
  [tr('Treffer|Hit'),hit],
  [tr('Angriff alle|Attack every'),num(w.rate)+' s · '+w.dps[b.l-1]+tr(' Schaden/s| DPS')],
  ...(w.splash?[[tr('Trefferradius|Blast radius'),num(w.splash)+tr(' Felder| tiles')]]:[])]
}
export const inRange=(k,d)=>d>=minimum(k)-1e-9&&d<=reach(k)+1e-9
export const covers=(b,pos,air=false)=>{
 const d=distance(center(b),pos)
 return canHit(b.k,air)&&inRange(b.k,d)
}
export const busySlots=p=>new Set(p.base.filter(b=>b.until&&(!b.repair||b.job)).map(b=>b.batch??b)).size
export function strip(x,y,count,axis){
 return Array.from({length:count},(_,i)=>{
  const offset=i-Math.floor(count/2)
  return {x:x+(axis?0:offset),y:y+(axis?offset:0)}
 })
}
// The integer anchor is the centre tile, or the upper of the four central tiles.
export const width=k=>footprints[k]??1
export function center({k,x,y}){
 const offset=width(k)%2?0:.5
 return {x:x+offset,y:y+offset}
}
export function footprint(k,x,y){
 const n=width(k),offset=-Math.floor((n-1)/2)
 return Array.from({length:n*n},(_,j)=>({x:x+offset+j%n,y:y+offset+Math.floor(j/n)}))
}
export function edgeDistance(pos,b){
 const c=center(b),r=width(b.k)/2
 return Math.hypot(Math.max(0,Math.abs(c.x-pos.x)-r),Math.max(0,Math.abs(c.y-pos.y)-r))
}
export const at=(base,pos)=>base.find(b=>{
 const c=center(b),r=width(b.k)/2
 return Math.abs(c.x-pos.x)<r&&Math.abs(c.y-pos.y)<r
})
export const inside=c=>Number.isInteger(c.x)&&Number.isInteger(c.y)&&c.x>=0&&c.x<SIZE&&c.y>=0&&c.y<SIZE
export const vacant=(base,cells,ignore=[])=>cells.every(c=>{
 const hit=at(base,c)
 return inside(c)&&(!hit||ignore.includes(hit))
})
export const movable=b=>!!b&&b.k!==0&&power(b)>0&&b.hp===health(b.k,b.l)
export const refund=b=>cost(b.k,b.l).map(value=>Math.floor(value/2))
export function wallOffer(p,x,y,count,axis){
 if(![1,3,5].includes(count)||![0,1].includes(axis)||!inside({x,y}))return
 const row=strip(x,y,count,axis).map(c=>at(p.base,c))
 if(!row.every(b=>movable(b)&&b.k===16))return
 const parts=row.filter(b=>b.l<Math.min(p.age,3))
 if(!parts.length)return
 const price=[0,0]
 for(const b of parts)cost(16,b.l).forEach((value,i)=>price[i]+=value)
 return {parts,price}
}
// One plan drives the ghost, the input checks and the host's atomic commit.
export function planMove(base,{k,x,y,count,axis,fromX,fromY,fromAxis}){
 const parts=strip(fromX,fromY,count,fromAxis).map(c=>at(base,c))
 const dest=strip(x,y,count,axis),cells=count===1?footprint(k,x,y):dest
 const invalid={valid:false,parts,cells,dest}
 if(!inside({x:fromX,y:fromY})||!cells.every(inside)||(count>1&&k!==16)||
    parts.some(b=>!movable(b)||b.k!==k))return invalid
 const origin=parts[0]
 if(count===1&&(origin.x!==fromX||origin.y!==fromY))return invalid
 if(vacant(base,cells,parts))return {...invalid,valid:true}
 if(count!==1)return invalid
 const swap=cells.map(c=>at(base,c)).find(b=>b&&b!==origin)
 if(!movable(swap)||width(swap.k)!==width(k)||!vacant(base,cells,[swap]))return invalid
 return {...invalid,valid:true,swap}
}
export function threats(s,p){
 return s.groups.filter(u=>u.to===p.i&&!u.assist&&!u.back&&u.n>0).sort((a,b)=>a.eta-b.eta)
}
// Look for a missing barrier and fire support on each direct approach. An
// attacker may still take a detour, break through, or attack a different target.
export function approach(p,edge,air=false){
 const dx=[-1,0,1,0][edge],dy=[0,-1,0,1][edge]
 const point=(d,lateral=0)=>({x:C+dx*d-dy*lateral+(dx>0?1:0),y:C+dy*d+dx*lateral+(dy>0?1:0)})
 const guns=p.base.filter(b=>towers.includes(b.k)&&power(b)&&covers(b,point(6),air))
 const wall=!air&&p.base.some(b=>[16,17].includes(b.k)&&power(b)&&
  (dx?b.y===C&&(b.x-C)*dx>0:b.x===C&&(b.y-C)*dy>0))
 return {point,guns,wall,edge,axis:dx?1:0}
}
export function flank(p,incoming){
 const air=incoming?.k>=9
 if(incoming)return approach(p,incoming.edge,air)
 const lanes=entrances.map((_,edge)=>approach(p,edge))
 const score=a=>a.guns.length*2+Number(a.wall)
 return lanes.sort((a,b)=>score(a)-score(b))[0]
}
export function placement(p,k,incoming,count=1){
 const lane=flank(p,incoming)
 const depths=k===16||k===17?[6,7,5]:k===18?[7,6,9]:k===23?[4,5,6]:[4,5,6,7]
 for(const d of depths)for(const l of (k===16||k===17||k===18?[0,1,-1]:[2,-2,3,-3,0,4,-4])){
  const pos=lane.point(d,l)
  if(vacant(p.base,count===1?footprint(k,pos.x,pos.y):strip(pos.x,pos.y,count,lane.axis)))return {...pos,axis:lane.axis}
 }
}
