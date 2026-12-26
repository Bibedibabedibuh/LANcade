import {reinforcements} from './reinforcements.js'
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
// Second forms are visual only. Keep the base row for scale and combat timing.
const variants={0:32,3:33,4:34,9:35,10:36}
export function appearance(row,a,hero){
 return (hero?a.level>=6:a.elite||a.boss)?variants[row]??row:row
}
// The imported sets have five facing columns, but different attack and death rows.
const poseRows={
 gnoll:[0,1,2,3,4,5,6,7,8,9,10,12],
 // QoL replaces Boar with a scorpion. Its second row is the carcass.
 boar:[0,0,0,0,0,0,0,0,0,1,1,1],
 ballista:[0,1,2,1,2,3,4,4,0],
 bonecaller:[0,1,2,3,4,5,6,7,8,9,12,15],
 mage:[0,1,2,3,4,5,6,7,8,9,12,14],
 ogre:[0,1,2,3,4,5,6,7,8,9,10,11]
}
poseRows.twin=poseRows.iron=poseRows.ogre
export function actorFrame(c,img,row,pose,angle,x,y,size,color,skin=row,pack){
 const {dir,flip}=direction(angle)
 if(pack){
  const source=art['packs/'+pack],cell=source.width/5
  const frame=poseRows[pack]?.[pose]??pose
  const scale=pack==='boar'?.039:pack==='ballista'?.022:.021
  const width=Math.round(size*cell*scale)
  c.save()
  c.translate(Math.round(x),Math.round(y-size*.31))
  if(flip)c.scale(-1,1)
  c.drawImage(source,dir*cell,frame*cell,cell,cell,-Math.floor(width/2),-Math.floor(width/2),width,width)
  c.restore()
  return
 }
 const sheet=img&&color&&playerTile(img,skin%8*400,Math.floor(skin/8)*960,400,960,color)
 const offset=sheet?0:skin,w=Math.round(size*sizes[row]*1.17)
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
   track.pack=group===team.mobs?reinforcements[a.skin]?.id:undefined
   track.appearance=appearance(track.row,a,track.hero)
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
   if(f.type==='class')continue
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
   // Retain server hit times, even for replacements of beasts with a different gait.
   pose=t.pack?5+Math.floor(3*(age+alpha)/ticks):frames[i]
   if(t.pack)pose=Math.max(5,Math.min(7,pose))
   extension=Math.max(0,age+alpha-ticks+1)**2
  }else if(elapsed<150){
   pose=t.pack?8:meleeFrames(row).at(-1)
   extension=1-Math.max(0,elapsed-60)/90
  }else pose=age<265?age<55?5:age<110?6:age<185?7:8:a.aim?6:
   flying?Math.floor(phase)%3:t.travel?walkingPose(t.pack?0:row,phase):0
  if(extension){
   const lean=Math.min(size*.48,Math.max(0,t.reach-size*.62))*extension
   x+=Math.cos(angle)*lean;y+=Math.sin(angle)*lean
  }
  if(t.pack==='boar'&&t.travel&&!a.stun){
   const sway=Math.sin(phase*Math.PI)*size*.04
   x-=Math.sin(angle)*sway
   y+=Math.cos(angle)*sway
  }
  actorFrame(c,img,row,pose,angle,x,y,size,kind===0?heroColor(a):kind===2?ownerColor:null,t.appearance,t.pack)
 }
}

export function towerMotion(c,img,b,size,track,now,theme=0,tint){
 const {k,x,y}=b,age=Math.max(0,now-track.attack),angle=track.angle??-.6
 const firing=age<250
 const recoil=firing?Math.sin(Math.PI*age/250)*3:0
 const mounted=k===6
 structure(c,img,theme,k,x,y,size,false,mounted,tint)
 if(mounted){
  const {dir,flip}=direction(angle),width=Math.round(size*.69)
  const frame=firing?1+Math.min(3,Math.floor(age/63)):1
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
export const lights={flamingBolt:'#ff7b12',ice:'#50dfff',lightning:'#718aff',venom:'#9fef2c',fire:'#ff6a17',death:'#b152ff',
 magic:'#57baff',heal:'#53ff93',meteor:'#ff5815',star:'#ffe067',volley:'#aaff48'}
// Draw only at the server-confirmed impact, independently of the shooter.
export function impactFlash(c,type,x,y,u,reduced=false){
 const frost=type==='ice',electric=type==='lightning'
 if(!frost&&!electric&&type!=='arrow'&&type!=='bolt')return false
 const ink=frost?'#49e1ff':electric?'#8f9bff':'#ffb74c'
 const rays=frost?10:electric?6:5
 halo(c,x,y,(frost?41:electric?34:17)*(1-u*.48),ink,.94*(1-u))
 c.save()
 c.translate(Math.round(x),Math.round(y))
 c.globalAlpha=Math.min(1,(1-u)*2)
 const phase=reduced?.42:u
 for(let i=0;i<rays;i++){
  const angle=i*2*Math.PI/rays+.23
  const d=phase*(frost?28:electric?24:13)*(1+(i%3)*.14)
  const dx=Math.cos(angle),dy=Math.sin(angle)
  const len=(frost?10:electric?17:6)*(1-phase*.5)
  for(let j=0;j<len;j++){
   const offset=electric?(Math.floor(j/3+i+phase*6)%3-1)*2:0
   const px=Math.round(dx*(d+j)-offset*dy)
   const py=Math.round(dy*(d+j)+offset*dx+(frost?phase*phase*18:0))
   const wide=frost?Math.round(2*Math.sin(Math.PI*j/len)):1
   c.fillStyle=frost?'#1076aa':ink
   c.fillRect(px-wide,py-wide,2*wide+1,2*wide+1)
   c.fillStyle=j%3===0?ink:'#f3ffff'
   c.fillRect(px,py-wide,wide+1,wide+1)
  }
 }
 c.restore()
 return true
}
export function missile(c,{sprite:type,x,y,angle,u},projectile){
 if(type==='axe'){
  c.save()
  c.translate(Math.round(x),Math.round(y))
  c.rotate(angle+Math.round(u*16)*Math.PI/4)
  c.drawImage(art.axe,0,0,32,32,-13,-13,26,26)
  c.restore()
  return
 }
 const color=lights[projectile]
 if(color){
  const r=(projectile==='meteor'?46:28)*(1+.12*Math.sin(u*Math.PI))
  halo(c,x-10*Math.cos(angle),y-10*Math.sin(angle),r*.78,color,.27)
  halo(c,x,y,r,color,.63)
 }
 const {dir,flip}=direction(angle)
 if(type===6){
  const img=art[projectile==='flamingBolt'?'packs/flame':'packs/bolt']
  c.save();c.translate(Math.round(x),Math.round(y))
  if(projectile==='flamingBolt')c.globalCompositeOperation='lighter'
  if(flip)c.scale(-1,1)
  c.drawImage(img,dir*64,0,64,64,-25,-25,50,50)
  c.restore()
  return
 }
 const phase=Math.min(.999,u)
 const frame=type===4?Math.floor(phase*4):type===7||type===10?Math.floor(phase*6):
  dir+([1,2,3,11,20].includes(type)?Math.floor(phase*3)*5:0)
 effect(c,type,frame,x,y,type===0?72:type===4?44:62,flip)
}
