import {distance} from './rules.js'

import {heroSize,unitSize} from './units.js'
export {heroSize,unitSize}
export const same=(ref,kind,id)=>ref?.kind===kind&&ref.id===id
// The spawn coordinate can lie exactly on the map border.
export function portalPosition(map,p){
 return {x:Math.min(map.W-58,Math.max(58,p.x)),y:Math.min(map.H-58,Math.max(58,p.y))}
}
function visiblePortal(team,map,id){
 const p=portalPosition(map,map.paths[id][0])
 if(!team.vision||team.vision.circles.some(([x,y,r])=>(p.x-x)**2+(p.y-y)**2<=r*r))return p
}
export function resolve(ref,team,map){
 if(!ref)return
 if(ref.kind==='shrine')return map.shrine
 if(ref.kind==='castle')return map.end
 if(ref.kind==='portal')return visiblePortal(team,map,ref.id)
 return team[ref.kind].find(a=>a.id===ref.id&&!a.hidden)
}

// The closest point in the drag box is inside the same ellipse as a direct click.
function hitDistance(pos,size,p){
 return ((p.x-pos.x)/(.48*size))**2+((p.y-pos.y+.31*size)/(.56*size))**2
}
export function boxHitsHero(hero,poses,{origin,end}){
 const pos=poses.get(hero.id)??hero
 const clamp=(v,a,b)=>Math.max(Math.min(a,b),Math.min(v,Math.max(a,b)))
 return hitDistance(pos,heroSize,{
  x:clamp(pos.x,origin.x,end.x),
  y:clamp(pos.y-.31*heroSize,origin.y,end.y)
 })<=1
}

// Hit test from foreground to background, using interpolated screen poses.
export function pick(team,map,p,poses){
 for(const kind of ['heroes','mobs','pets','buildings']){
  let target,best=Infinity
  for(const a of team[kind]){
   if(a.hidden)continue
   const pos=poses?.get(a.id)??a
   const size=kind==='buildings'?70:Math.max(30,pos.size??unitSize(a,kind==='heroes'?0:1))
   const d=hitDistance(pos,size,p)
   if(d<=1&&d<best){best=d;target=a}
  }
  if(target)return {kind,id:target.id}
 }
 if(map.shrine&&Math.abs(p.x-map.shrine.x)<=41&&Math.abs(p.y-map.shrine.y+17)<=43)return {kind:'shrine',id:0}
 if(Math.abs(p.x-map.end.x)<85&&p.y>=map.end.y-122&&p.y<=map.end.y+42)return {kind:'castle',id:0}
 const id=map.paths.findIndex((line,i)=>distance(p,portalPosition(map,line[0]))<62&&visiblePortal(team,map,i))
 if(id!==-1)return {kind:'portal',id}
 return null
}

export function context(ref,active,team,map){
 if(!active)return ref?'inspect':'select'
 const target=resolve(ref,team,map)
 if(ref?.kind==='mobs')return 'attack'
 if(ref?.kind==='heroes'&&target)return target.dead?'revive':'follow'
 if(ref?.kind==='buildings'&&target.k>=13)return 'service'
 return 'move'
}

// Hotspots from the BNE cursor metadata.
const cursor=(name,x,y)=>'url("art/'+name+'.png") '+x+' '+y+', pointer'
export const cursors={
 select:cursor('h_arrow',3,2),inspect:cursor('select',11,11),cast:cursor('htarget',15,15),
 build:cursor('cross',8,8),blocked:'not-allowed',move:cursor('h_arrow',3,2),
 follow:cursor('select',11,11),patrol:cursor('htarget',15,15),attack:cursor('htarget2',15,15),revive:cursor('htarget3',15,15),service:cursor('watch',11,18)
}
export function healthColor(hp,max){
 return hp*4>=max*3?'#61c754':hp*2>=max?'#ffcd45':'#ed4b31'
}
