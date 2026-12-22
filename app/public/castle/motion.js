import {halo} from './indicators.js'
import {art,effect,structure,playerTile} from './art.js'
import {heroColor} from './rules.js'
import {spriteRow,meleeFrames,walkingPose} from './melee.js'
export {spriteRow}
export function direction(angle){
 const compass=(Math.round(angle*4/Math.PI)+10)%8
 return {dir:compass>4?8-compass:compass,flip:compass>4}
}
const sizes=[1,1.35,1,1.42,1.46,1.4,1.5,1.38,1.25,1.12,1.38,1.43,1.28,1.36,1.55,1.08,1.35,1.3,1,1,1.44,1.35,1.15,1.34,1.04,1.3,1,1,1.38,1.42,1.2,1.36]
export function actorFrame(c,img,row,pose,angle,x,y,size,color){
 const {dir,flip}=direction(angle)
 const sheet=img&&color&&playerTile(img,row%8*400,Math.floor(row/8)*960,400,960,color)
 const offset=sheet?0:row,w=Math.round(size*sizes[row]*1.17)
 c.save();c.translate(Math.round(x),Math.round(y-size*.31))
 if(flip)c.scale(-1,1)
 c.drawImage(sheet||img,(offset%8*5+dir)*80,(Math.floor(offset/8)*12+pose)*80,80,80,-Math.floor(w/2),-Math.floor(w/2),w,w)
 c.restore()
}
function face(track,a,b){
 const dx=b.x-a.x,dy=b.y-a.y
 if(dx)track.facing=Math.sign(dx)
 if(dx||dy)track.angle=Math.atan2(dy,dx)
}
export class Motion{
 tracks=new Map()
 update(team,prev,now){
  const active=new Map()
  for(const group of [team.heroes,team.mobs,team.pets,team.buildings])for(const a of group){
   const track=this.tracks.get(a.id)??{walk:0,facing:1,attack:-Infinity,tower:group===team.buildings}
   const old=prev.get(a.id)??a,dx=a.x-old.x,dy=a.y-old.y
   track.walk=(track.walk+(track.travel||0))%3600
   track.travel=a.dead||a.stun?0:Math.hypot(dx,dy)
   if((dx||dy)&&now-track.attack>260)track.angle=Math.atan2(dy,dx)
   track.row=group===team.buildings?null:spriteRow(a,group===team.heroes?0:group===team.mobs?1:2)
   track.k=a.k
   track.hero=group===team.heroes
   track.role=a.role
   track.hidden=a.hidden
   if(dx&&now-track.attack>260)track.facing=Math.sign(dx)
   track.swing=null
   track.x=a.x;track.y=a.y
   if(a.dead||a.stun||a.constructing)track.contact=track.attack=-Infinity
   if(a.aim)track.angle=Math.atan2(a.aim.y-a.y,a.aim.x-a.x)
   if(a.constructing){
    const site=team.buildings.find(b=>b.id===a.constructing)
    if(site)track.angle=Math.atan2(site.y-a.y,site.x-a.x)
   }
   active.set(a.id,track)
  }
  this.tracks=active
  for(const swing of team.swings??[]){
   const track=active.get(swing.actor)
   if(!track)continue
   track.swing=swing
   track.attack=track.contact=-Infinity
   face(track,track,swing.to)
   track.reach=Math.hypot(swing.to.x-track.x,swing.to.y-track.y)
  }
  for(const f of team.fx){
   const track=active.get(f.actor)
   if(!track)continue
   const target=f.to??f
   const origin=f.to?f:prev.get(f.actor)??f
   if(f.type==='contact'||f.contact){
    track.contact=now
    track.attack=-Infinity
    track.reach=f.to?Math.hypot(f.to.x-f.x,f.to.y-f.y):0
   }else track.attack=now
   face(track,origin,target)
   track.color=f.color
  }
 }
 unit(c,img,a,kind,x,y,size,alpha,now,ownerColor){
  const t=this.tracks.get(a.id),row=spriteRow(a,kind)
  const flying=[18,19,26].includes(row)
  const phase=flying?now/135+a.id:(t.walk+t.travel*alpha)/(kind===0?13:8)
  const age=a.constructing?now%490:Math.max(0,now-t.attack)
  const angle=t.angle??Math.PI/2,elapsed=now-t.contact
  let pose,extension=0
  if(a.stun)pose=0
  else if(t.swing){
   const frames=meleeFrames(row),{age,ticks}=t.swing
   // Hold the final wind-up pose until the server confirms the blow.
   const i=Math.min(frames.length-2,Math.floor((age+alpha)/ticks*(frames.length-1)))
   pose=frames[i]
   extension=Math.max(0,age+alpha-ticks+1)**2
  }else if(elapsed<150){
   pose=meleeFrames(row).at(-1)
   extension=1-Math.max(0,elapsed-60)/90
  }else pose=age<265?age<55?5:age<110?6:age<185?7:8:a.aim?6:
   flying?Math.floor(phase)%3:t.travel?walkingPose(row,phase):0
  if(extension){
   const lean=Math.min(size*.48,Math.max(0,t.reach-size*.62))*extension
   x+=Math.cos(angle)*lean;y+=Math.sin(angle)*lean
  }
  actorFrame(c,img,row,pose,angle,x,y,size,kind===0?heroColor(a):kind===2?ownerColor:null)
 }
}

export function towerMotion(c,img,b,size,track,now,theme=0,tint){
 const {k,x,y}=b,age=Math.max(0,now-track.attack),angle=track.angle??-.6
 const firing=age<250
 const recoil=firing?Math.sin(Math.PI*age/250)*3:0
 const mounted=k===1||k===6
 structure(c,img,theme,k,x,y,size,false,mounted,tint)
 if(mounted){
  const {dir,flip}=direction(angle),width=Math.round(size*.69)
  const frame=k===1?0:firing?1+Math.min(3,Math.floor(age/63)):1
  c.save();c.translate(Math.round(x-Math.cos(angle)*recoil),Math.round(y-size*.45-Math.sin(angle)*recoil))
  if(flip)c.scale(-1,1)
  const tile=playerTile(art.weapons,dir*64,frame*64,64,64,tint)
  c.drawImage(tile||art.weapons,tile?0:dir*64,tile?0:frame*64,64,64,-width/2,-width/2,width,width)
  c.restore()
 }
 if(firing){
  const frame=Math.min(3,Math.floor(age/62.5))
  effect(c,[10,9,14,3,20,19,10][k],frame,x+Math.cos(angle)*size*.3,y-size*.5+Math.sin(angle)*size*.26,size)
 }else if(k>=2&&k<=5||k>=8&&k<=12){
  const phase=now/140+b.id*3
  const i=Math.floor(phase)%14
  if(i<6)effect(c,k===9?7:10,i,x+Math.sin(phase*.35)*size*.14,y-size*.58,size*.66)
 }
}
const lights={ice:'#50dfff',lightning:'#718aff',venom:'#9fef2c',fire:'#ff6a17',death:'#b152ff',
 magic:'#57baff',heal:'#53ff93',meteor:'#ff5815',star:'#ffe067',volley:'#aaff48'}
export function missile(c,{sprite:type,x,y,angle,u},projectile){
 const color=lights[projectile]
 if(color){
  const r=(projectile==='meteor'?46:28)*(1+.12*Math.sin(u*Math.PI))
  halo(c,x-10*Math.cos(angle),y-10*Math.sin(angle),r*.78,color,.37)
  halo(c,x,y,r,color,.88)
 }
 const {dir,flip}=direction(angle)
 const phase=Math.min(.999,u)
 const frame=type===4?Math.floor(phase*4):type===7||type===10?Math.floor(phase*6):
  dir+([1,2,3,11,20].includes(type)?Math.floor(phase*3)*5:0)
 effect(c,type,frame,x,y,type===0?72:type===4?44:62,flip)
}
