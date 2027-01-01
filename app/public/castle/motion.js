import {reinforcements} from './reinforcements.js'
import {regaliaFor} from './regalia.js'
import {edgeGlint} from './strike-art.js'
import {sizing} from './art/sizing.js'
import {artillery} from './artillery.js'
import {halo} from './indicators.js'
import {art,effect,structure,playerTile} from './art.js'
import {unitSize} from './units.js'
import {heroColor} from './rules.js'
import {spriteRow,windupPose,walkingPose} from './melee.js'
export {spriteRow}
export function direction(angle){
 const compass=(Math.round(angle*4/Math.PI)+10)%8
 return {dir:compass>4?8-compass:compass,flip:compass>4}
}
// One fixed canvas per costume, including the overscan for weapons, capes
// and wings. The visual footprint is independent of the combat radius.
const sizes=[1.38,1.65,1.69,1.69,1.42,1.59,1.62,1.43,1.18,1.82,1.69,1.28,1.63,1.72,1.55,1.51,1.5,1.25,1.75,1.81,1.73,1.65,1.26,1.68,1.65,1.36,1.82,1.38,1.76,1.46,1.64,1.61]
const packSizes={gnoll:1.55,berserker:1.68,ogre:1.99,boar:1.34,twin:1.78,iron:1.9,axeman:1.69,bonecaller:1.73,blade:1.54,thrower:1.61,ballista:1.7,mage:1.67}
// Second forms are visual only. Keep the base row for scale and combat timing.
const variants={0:32,3:33,4:34,9:35,10:36}
export function appearance(row,a,hero){
 return (hero?a.level>=6:a.elite||a.boss)?variants[row]??row:row
}
// Keep small alternate views available even when the detail cache is full.
// Each western page contains SW, W and NW with its own light and weapon arm.
const pageLimit=typeof navigator!=='undefined'&&/Android/.test(navigator.userAgent)?2:9
function pages(limit,concurrency){
 const costumes=new Map(),awaiting=new Set()
 return function pageFor(file){
  if(costumes.has(file)){
   const page=costumes.get(file)
   costumes.delete(file);costumes.set(file,page)
   page.last=performance.now()
   return page.image
  }
  if(awaiting.size>=concurrency||awaiting.has(file)||typeof Image==='undefined')return
  // Requests count towards the budget. A crowd must not continuously evict
  // all its own pages and restart decoding on each frame.
  if(costumes.size+awaiting.size>=limit){
   const first=costumes.keys().next()
   if(first.done||performance.now()-costumes.get(first.value).last<800)return
   costumes.delete(first.value)
  }
  awaiting.add(file)
  const page=new Image()
  page.src=new URL('./art/'+file+'.png',import.meta.url)
  page.decode().then(()=>{
   costumes.set(file,{image:page,last:performance.now()})
  },()=>costumes.set(file,{image:null,last:performance.now()})).finally(()=>awaiting.delete(file))
 }
}
const costume=pages(pageLimit,2),overview=pages(32,6)
export function actorFrame(c,img,row,pose,angle,x,y,size,color,skin=row,pack,lord){
 const {dir,flip}=direction(angle)
 const id=lord??pack??skin
 const base=size*(pack?packSizes[pack]:sizes[row])
 const detail=base*Math.abs(c.getTransform?.().a??1)>40
 const page=detail?costume((flip?'west/':lord?'lords/':pack?'packs/':'company/')+id):null
 const side=page||(flip?overview('west-small/'+id):lord?overview('small/'+id):null)
 const west=flip&&!!side,cell=page?160:40
 const w=Math.round(base*(sizing[side?id:pack??skin]??1))
 const sx=(west?3-dir:side||pack?dir:skin%8*5+dir)*cell,sy=(side||pack?pose:Math.floor(skin/8)*12+pose)*cell
 if(pack)img=art['packs/'+pack]
 const sheet=color&&playerTile(side||img,sx,sy,cell,cell,color,true)
 c.save();c.translate(Math.round(x),Math.round(y-size*.31))
 if(flip&&!west)c.scale(-1,1)
 c.imageSmoothingEnabled=true
 c.drawImage(sheet||side||img,sheet?0:sx,sheet?0:sy,cell,cell,-Math.floor(w/2),-Math.floor(w/2),w,w)
 c.restore()
}
function face(track,a,b){
 const dx=b.x-a.x,dy=b.y-a.y
 if(dx)track.facing=Math.sign(dx)
 if(dx||dy)track.angle=Math.atan2(dy,dx)
}
export class Motion{
 tracks=new Map()
 update(team,prev,now,final=false){
  const active=new Map()
  for(const group of [team.heroes,team.mobs,team.pets,team.buildings])for(const a of group){
   const track=this.tracks.get(a.id)??{walk:0,facing:1,attack:-Infinity,tower:group===team.buildings}
   const old=prev.get(a.id)??a,dx=a.x-old.x,dy=a.y-old.y
   track.walk=(track.walk+(track.travel||0))%3600
   track.travel=a.dead||a.stun?0:Math.hypot(dx,dy)
   if((dx||dy)&&now-track.attack>260)track.angle=Math.atan2(dy,dx)
   track.row=group===team.buildings?null:spriteRow(a,group===team.heroes?0:group===team.mobs?1:2)
   if(!track.tower){
    track.size=unitSize(a,group===team.heroes?0:group===team.mobs?1:2)
    track.air=group===team.mobs&&a.k===4
   }
   track.boss=!!(a.boss||a.raid!=null||a.champion!=null)
   track.ward=!!(a.guard||a.bulwark)
   track.k=a.k
   track.hero=group===team.heroes
   track.pack=group===team.mobs?reinforcements[a.skin]?.id:undefined
   track.appearance=appearance(track.row,a,track.hero)
   track.lord=track.tower||track.hero?undefined:regaliaFor(a,final)
   if(!track.tower&&!a.hidden){
    const skin=track.lord??track.pack??track.appearance
    if(track.lord)overview('small/'+track.lord)
    if(track.warmed!==skin&&overview('west-small/'+skin))track.warmed=skin
   }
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
   }else{
    track.attack=now
    track.release=f.projectile?f.windup*100:undefined
   }
   face(track,origin,target)
   if(track.tower&&f.type==='shot'&&f.to)track.aimPoint=f.to
   track.color=f.color
  }
 }
 unit(c,img,a,kind,x,y,size,alpha,now,ownerColor){
  const t=this.tracks.get(a.id),row=spriteRow(a,kind)
  const flying=!t.pack&&[18,19,26].includes(row)
  const phase=flying?now/135+a.id:(t.walk+t.travel*alpha)/(kind===0?13:8)
  const age=a.constructing?now%490:Math.max(0,now-t.attack)
  const angle=t.angle??Math.PI/2,elapsed=now-t.contact
  let pose,extension=0
  if(a.stun)pose=0
  else if(t.swing){
   const {age,ticks}=t.swing
   // Only the confirmed contact below can display the impact pose.
   pose=windupPose(age,ticks,alpha)
   extension=Math.max(0,age+alpha-ticks+1)**2
  }else if(elapsed<150){
   pose=8
   extension=1-Math.max(0,elapsed-60)/90
  }else if(age<265){
   const release=a.constructing?110:t.release??110
   pose=age<release*.5?5:age<release?6:age<release+75?7:8
  }else if(a.aim)pose=6
  else pose=flying||t.travel?walkingPose(row,phase):0
  if(extension){
   const lean=Math.min(size*.48,Math.max(0,t.reach-size*.62))*extension
   x+=Math.cos(angle)*lean;y+=Math.sin(angle)*lean
  }
  actorFrame(c,img,row,pose,angle,x,y,size,kind===0?heroColor(a):kind===2?ownerColor:null,t.appearance,t.pack,t.lord)
  if(img&&row===0&&t.swing&&pose>=5&&pose<=7){
   c.save();c.translate(x,y);edgeGlint(c,angle,pose-5,size);c.restore()
  }
 }
}

export function towerMotion(c,img,b,size,track,now,theme=0,tint,view){
 const {k,x,y}=b,age=Math.max(0,now-track.attack),angle=track.angle??-.6
 if(k===1||k===6)return artillery(c,img,b,size,track,age,theme,tint,view)
 structure(c,img,theme,k,x,y,size,false,false,tint)
 const firing=age<320
 if(firing&&k>0&&k<6){
   const u=age/320,px=x+Math.cos(angle)*.26*size,py=y-(.52-Math.sin(angle)*.18)*size
   const ink=['','','#92deff','#becaff','#93c75c','#c295f3'][k]
   halo(c,px,py,size*(.11+.1*u),ink,.64*(1-u)**2)
 }else if(!firing&&(k>=2&&k<=5||k>=8&&k<=12)){
  const phase=now/140+b.id*3
  const i=Math.floor(phase)%14
  if(i<6)effect(c,k===9?7:10,i,x+Math.sin(phase*.35)*size*.14,y-size*.58,size*.35)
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
  c.drawImage(art.axe,0,0,64,64,-13,-13,26,26)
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
  c.drawImage(img,dir*128,0,128,128,-25,-25,50,50)
  c.restore()
  return
 }
 const phase=Math.min(.999,u)
 const frame=type===4?Math.floor(phase*4):type===7||type===10?Math.floor(phase*6):
  dir+([1,2,3,11,20].includes(type)?Math.floor(phase*3)*5:0)
 effect(c,type,frame,x,y,type===0?72:type===4?44:62,flip)
}
