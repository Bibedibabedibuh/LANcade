import {distance} from './rules.js'

export const same=(ref,kind,id)=>ref?.kind===kind&&ref.id===id
export function resolve(ref,team,map){
 if(!ref)return
 if(ref.kind==='castle')return map.end
 if(ref.kind==='portal')return map.paths[ref.id][0]
 return team[ref.kind].find(a=>a.id===ref.id&&!a.hidden)
}

// Hit test from foreground to background, using interpolated screen poses.
export function pick(team,map,p,poses){
 for(const kind of ['heroes','mobs','pets','buildings']){
  let target,best=Infinity
  for(const a of team[kind]){
   if(a.hidden)continue
   const pos=poses?.get(a.id)??a
   const size=kind==='heroes'?68:kind==='buildings'?70:a.boss?98:a.elite?57:46
   const d=((p.x-pos.x)/(.48*size))**2+((p.y-pos.y+.31*size)/(.56*size))**2
   if(d<=1&&d<best){best=d;target=a}
  }
  if(target)return {kind,id:target.id}
 }
 if(Math.abs(p.x-map.end.x)<85&&p.y>=map.end.y-122&&p.y<=map.end.y+42)return {kind:'castle',id:0}
 const id=map.paths.findIndex(line=>distance(p,line[0])<62)
 if(id!==-1)return {kind:'portal',id}
 return null
}

export function context(ref,active,team,map){
 if(!active)return ref?'inspect':'select'
 const target=resolve(ref,team,map)
 if(ref?.kind==='mobs')return 'attack'
 if(ref?.kind==='heroes'&&target.dead)return 'revive'
 if(ref?.kind==='buildings'&&target.k>=13)return 'service'
 return 'move'
}

// Hotspots are at the arrow tip, sword point and centre of the crystal.
const cursor=(shape,x,y)=>'url("data:image/svg+xml,'+encodeURIComponent(
 '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><g stroke="#191321" stroke-width="2" stroke-linejoin="round">'+shape+'</g></svg>')+'") '+x+' '+y+', pointer'
export const cursors={
 select:'default',inspect:'pointer',cast:'crosshair',build:'crosshair',blocked:'not-allowed',
 move:cursor('<path fill="#ffe088" d="M3 2 25 14 15 16 10 26Z"/><path fill="#bd7936" stroke="none" d="m6 6 8 9-4 7Z"/><path fill="#acff56" d="m20 21 5 3 5-3v5l-5 3-5-3Z"/>',3,2),
 attack:cursor('<path fill="#e43122" d="M2 2 11 4 25 19 19 25 4 11Z"/><path stroke="#fffacc" d="m5 5 16 16"/><path fill="#ffb632" d="M15 25 25 15 28 18 24 22 30 27 27 30 22 24 18 28Z"/>',2,2),
 revive:cursor('<path fill="#67ffd2" d="M16 1 28 15 16 31 4 15Z"/><path fill="white" d="M13 8h6v5h5v5h-5v5h-6v-5H8v-5h5Z"/>',16,16),
 service:cursor('<path fill="#e3a334" d="M4 13Q5 7 11 9L9 3H23L21 9Q32 17 28 25Q23 31 5 27Q1 23 4 13Z"/><path stroke="#fff3a0" d="M10 10H22M16 14v10M11 19h10"/>',15,15)
}
