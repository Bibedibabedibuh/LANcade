import {range} from './rules.js'
import {structure,art} from './art.js'
import {halo,powderSmoke} from './indicators.js'
import {shard,stroke} from './strike-art.js'

// One bearing in projected space for the weapon, release and muzzle effects.
export function bearing(view,from,to){
 const at=p=>view?.depth?view.depth.project(p.x,p.y):p
 const a=at(from),b=at(to)
 return Math.atan2(b.y-a.y,b.x-a.x)
}
export function muzzle(k,angle,size){
 const reach=(k===1?.323:.28)*size
 return {x:Math.cos(angle)*reach,y:Math.sin(angle)*reach-size*(k===1?.505:.47)}
}
// During reload, follow the nearest disclosed target. Do not retain any
// hidden unit reference. The server's shot vector wins on the release frame.
export function trainWeapons(team,tracks,now){
 for(const b of team.buildings){
  if(b.time||b.k!==1&&b.k!==6)continue
  const t=tracks.get(b.id)
  if(!t||now-t.attack<300)continue
  let best=range(b,team)**2,goal
  for(const a of team.mobs){
   if(a.hidden||a.hp<=0||(b.k===6)!==(a.k===4))continue
   const d=(a.x-b.x)**2+(a.y-b.y)**2
   if(d<best){best=d;goal=a}
  }
  if(goal){
   const desired=bearing(null,b,goal),start=t.angle??-.52
   const delta=Math.atan2(Math.sin(desired-start),Math.cos(desired-start))
   t.aimFrom=start
   t.angle=start+Math.max(-.84,Math.min(.84,delta))
   t.aimTime=now
   t.aimPoint=null
  }else t.aimFrom=null
 }
}
function disk(c,x,y,rx,ry,col){
 c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);c.fill()
}
export function cannon(c,a,kick){
 c.save();c.scale(1/256,1/256)
 // A geared, iron-bound carriage in the centre of the bare watch platform.
 for(const [y,r,col] of [[6,43,'#251618'],[1,39,'#965129'],[-3,38,'#4e291c'],[-8,34,'#c2823b'],[-9,30,'#452623']])
  disk(c,0,y,r,r*.49,col)
 for(let i=0;i<11;i++)disk(c,Math.cos(i*.571)*35,Math.sin(i*.571)*17-6,2,2,'#ffd289')
 c.translate(0,-24);c.rotate(a);c.translate(-kick*256,0)
 const side=Math.sin(a)*.35-Math.cos(a)*.9
 const stops=['#100e17','#302630','#7a7176','#c3abb0','#635457','#302631','#14121a']
 const bands=['#372018','#9f5621','#efb258','#fff1ac','#cd813b','#74361c','#2c1820']
 const ramp=colors=>{
  const g=c.createLinearGradient(0,-17,0,17)
  colors.forEach((v,i)=>g.addColorStop(Math.pow(i/6,1+side*.48),v))
  return g
 }
 const metal=ramp(stops),gold=ramp(bands),front=Math.sin(a),end=front>-.15
 // A short end cap at the near end prevents a visible bore when facing away.
 disk(c,-31,0,10,16,'#25131a')
 c.fillStyle=metal;c.beginPath();c.moveTo(-32,-17);c.lineTo(82,-12);c.lineTo(82,12);c.lineTo(-32,17);c.fill()
 for(const x of [-30,-24,-4,1,39,43,69,76]){
  const h=x<10?18:15
  c.fillStyle='#24171c';c.fillRect(x-1,-h-1,5,2*h+2)
  c.fillStyle=gold;c.fillRect(x,-h,x===76?7:3,h*2)
 }
 for(let i=0;i<6;i++)shard(c,9+4*i,0,0,2.7,i%2?2:4,'#894726','#ddab6d')
 stroke(c,'#fff2b899',1.3,[5,side*8,34,side*7])
 if(end){
  const w=3+8*Math.max(0,front)
  disk(c,82,0,w+1,16,'#381e16');disk(c,82,0,w,15,gold);disk(c,83,0,w*.83,12,'#100d17')
  disk(c,83,1,w*.62,10,'#25191b')
 }else{
  disk(c,-28,0,10,16,metal);disk(c,-34,0,7,9,gold);disk(c,-36,0,5,6,metal)
 }
 c.restore()
}
export function artillery(c,img,b,size,track,age,theme,tint,view){
 const {x,y,k}=b,gun=k===1
 let a=track.aimPoint?bearing(view,b,track.aimPoint):track.angle??-.52
 if(!track.aimPoint&&track.aimFrom!=null){
  const u=view?.reduced?.matches?1:Math.max(0,Math.min(1,((view?.last??track.aimTime)-track.aimTime)/100))
  a=track.aimFrom+(a-track.aimFrom)*u
  if(view?.depth)a=bearing(view,b,{x:x+Math.cos(a)*48,y:y+Math.sin(a)*48})
 }
 const reduced=view?.reduced?.matches,kick=!reduced&&age<200?.043*Math.min(age/24,1)*(1-age/200)**2:0
 structure(c,img,theme,k,x,y,size,false,true,tint)
 // Keep the original decorated front of the tower below the turntable.
 c.save();c.beginPath();c.rect(x-size*.5,y-size*.29,size,size*.49);c.clip()
 structure(c,img,theme,k,x,y,size,false,false,tint);c.restore()
 c.save();c.translate(x,y-size*.41);c.scale(size,size)
 if(gun)cannon(c,a,kick)
 else{
  // Use the nearest of the eight raster poses, correcting the residual
  // bearing around the pivot. Frame zero in the atlas is the cannon.
  const oct=Math.round((a+Math.PI/2)*4/Math.PI)
  const i=(oct+8)%8,dir=i>4?8-i:i
  const pose=age<55?2:age<150?3:age<300?4:1
  c.translate(-Math.cos(a)*kick,-.06-Math.sin(a)*kick)
  c.rotate(a-(oct*Math.PI/4-Math.PI/2))
  if(i>4)c.scale(-1,1)
  c.drawImage(art.siege,dir*128,pose*128,128,128,-.36,-.36,.72,.72)
 }
 c.restore()
 if(age>=320||reduced)return
 const offset=muzzle(k,a,size),mx=x+offset.x,my=y+offset.y
 if(gun){
  if(age<105){
   c.save();c.globalAlpha*=1-age/105
   halo(c,mx,my,size*.3,'#ff912e',.86)
   for(let j=-1;j<=1;j++)shard(c,mx,my,a+j*.38,j?8:17,3,'#ff8426','#fff4bb')
   c.restore()
  }
  powderSmoke(c,mx,my,size,age/320)
 }else if(age<85)shard(c,mx,my,a,5,1,'#da9a56','#ffe39b')
}

