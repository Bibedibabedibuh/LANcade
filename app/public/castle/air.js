import {flightPosition} from './projectiles.js'
import {lights,missile} from './motion.js'
import {bearing,muzzle} from './artillery.js'
import {shard,stroke} from './strike-art.js'
import {halo} from './indicators.js'
import {ordnance} from './ordnance.js'
import {effect} from './art.js'

// Project the foot on the actual mesh. Keep the vertical component of the
// sprite visible even in the orthographic, zero-pitch view.
export function airborne(view,x,y,lift){
 const {depth,scale,left,top}=view
 if(!depth)return {x:(x-left)*scale,y:(y-top-lift)*scale,k:scale}
 const p=depth.project(x,y,depth.mesh.height(x,y)+lift)
 p.y-=lift*(1-depth.sin)*p.k
 return p
}
export function flyingShots(view,team,alpha){
 const shots=[]
 for(const shot of team.missiles??[]){
  const p=flightPosition(shot,alpha)
  if(!p)continue
  const mount=shot.height===40&&(shot.projectile==='shell'||shot.projectile==='bolt')
   ?team.buildings.find(b=>b.x===shot.x&&b.y===shot.y&&(b.k===1||b.k===6)):null
  const offset=mount&&muzzle(mount.k,bearing(view,mount,shot.to),67+mount.level*2)
  function locate(pt){
   const q=airborne(view,pt.x,pt.groundY,pt.height)
   if(offset){
    q.x+=offset.x*q.k*(1-pt.u)
    q.y+=(offset.y+shot.height)*q.k*(1-pt.u)
   }
   return q
  }
  const head=locate(p)
  if(head.x< -140||head.y< -140||head.x>view.canvas.width+140||head.y>view.canvas.height+140)continue
  const color=shot.disc?'#ff92d2':lights[shot.projectile],trail=[]
  if(p.u>0&&!view.reduced.matches&&view.graphics?.level!==0){
   const lag=Math.min(p.u,.95/shot.steps)
   for(let i=1;i<=9;i++){
    const q=flightPosition(shot,alpha,lag*i/10)
    if(q)trail.push(locate(q))
   }
  }
  const last=flightPosition(shot,alpha,.02)
  if(last){
   const tail=locate(last)
   p.angle=Math.atan2(head.y-tail.y,head.x-tail.x)
  }
  shots.push({p,head,trail,color,origin:shot.height===40?'tower':shot.school!=null?'hero':'other',school:shot.school,kind:shot.disc?'disc':shot.projectile})
 }
 return shots
}
export function drawShot(c,{p,head,trail,color,kind,school},intensity=1,turbulence=0){
 c.save();c.resetTransform()
 const smoke=kind==='shell'||kind==='rocket',flame=kind==='fire'||kind==='meteor'||kind==='flamingBolt'
 const ink=school===5?'#7dde68':color
 let last=head
 for(let i=0;i<trail.length;i++){
  const q=trail[i],f=1-i/trail.length
  c.globalAlpha=intensity*f
  if(ink&&!(i%2))halo(c,q.x,q.y,(7+10*f)*q.k,ink,.25*f)
  if(smoke||flame){
   c.fillStyle=smoke?'#ad9b8973':i%2?'#ff8b23':'#ffd147'
   const r=(smoke?2+i*.4:1+3*f)*q.k
   c.beginPath();c.arc(q.x+Math.sin(7*i)*r*.6,q.y-i*.72*q.k,r,0,Math.PI*2);c.fill()
  }
  if(!smoke){
   const d=(kind==='lightning'?4:kind==='death'||kind==='disc'?2:0)*Math.sin(i*15+p.u*6)
   const tip={x:q.x+d*q.k+turbulence*i*.23,y:q.y-d*q.k}
   const pts=[last.x,last.y,tip.x,tip.y]
   if(ink)stroke(c,ink,3.8*f*q.k,pts)
   stroke(c,ink?'#fffbd9':'#fbebc88c',Math.max(.7,1.3*f*q.k),pts)
   last=tip
  }
  if((flame||kind==='venom'||kind==='ice')&&i%2)
   shard(c,q.x,q.y+Math.cos(i*13)*8*q.k,p.angle,3*q.k,q.k,ink,'#fff6b8')
 }
 c.globalAlpha=Math.max(.68,intensity)
 c.setTransform(head.k,0,0,head.k,head.x,head.y)
 if(kind==='disc'){
  halo(c,0,0,19,color,.55)
  c.rotate(p.angle);c.scale(1,.62)
  for(const s of [-1,1]){
   c.beginPath();c.arc(0,0,9,s*1.57+(p.u||0)*6,s*1.57+(p.u||0)*6+2.7)
   c.strokeStyle=color;c.lineWidth=3.5;c.stroke()
   c.strokeStyle='#ffeca1';c.lineWidth=1.35;c.stroke()
  }
  shard(c,0,0,0,6,2,'#ffd3e6','#fff')
 }else if(kind==='shell'||kind==='bolt'){
  c.globalAlpha=1
  ordnance(c,kind,p.angle)
 }else if(school===5){
  halo(c,0,0,13,ink,.56);shard(c,0,0,p.angle,8,3,'#488528','#cbff92')
 }else{
  c.rotate(['arrow','volley','siegeBolt','flamingBolt'].includes(kind)?p.angle-Math.round(p.angle*4/Math.PI)*Math.PI/4:0)
  missile(c,{...p,x:0,y:0},kind)
 }
 c.restore()
}
export const explosive=f=>['shell','rocket','meteor','fire'].includes(f.projectile)||f.action==='blast'||f.action==='breach'
export const heavy=f=>explosive(f)&&(f.projectile!=='fire'||f.r>=65)

// A ballistic hop followed by a shorter, damped rebound. Each hop joins
// its two terrain samples, including shots crossing the bank of a river.
export function bounce(mesh,x,y,dx,dy,height,time){
 const t=Math.max(0,Math.min(time,1)),hit=.73
 const first=t<hit,a=first?0:.8,b=first ? .8 : 1,u=first?t/hit:(t-hit)/(1-hit)
 const f=a+(b-a)*u,px=x+dx*f,py=y+dy*f
 let lift=height*4*u*(1-u)*(first?1:((1-hit)/hit)**2)
 if(mesh&&lift>0){
  const z0=mesh.height(x+a*dx,y+a*dy),z1=mesh.height(x+b*dx,y+b*dy)
  lift+=z0*(1-u)+z1*u-mesh.height(px,py)
 }
 return {x:px,y:py,lift:Math.max(0,lift),f}
}

export function explosion(c,view,f,age,intensity=1){
 if(view.reduced.matches)return
 const size=heavy(f)?1:.53
 const u=age/f.duration
 c.save();c.resetTransform()
 // Three successive fire pockets expand outwards and rise above the impact.
 if(u<1)for(let i=0;i<3;i++){
  const t=(u-i*.095)/.8
  if(t<0||t>=1)continue
  const x=f.x+Math.sin(i*2.35)*Math.sqrt(t)*47*size,y=f.y+Math.cos(i*2.35)*Math.sqrt(t)*26*size
  const p=airborne(view,x,y,6+size*t*(32+11*i))
  c.globalAlpha=.38*intensity*(1-t*t)
  effect(c,8,Math.floor(16*t),p.x,p.y,(38+34*t)*size*p.k)
 }
 for(let i=0;i<(size===1?21:8)*(f.sparse?.34:1);i++){
  const t=age/(520+(i*91)%370)
  if(t>=1)continue
  const angle=i*2.4+f.x,dist=(28+i*31%63)*size
  const b=bounce(view.depth?.mesh,f.x,f.y,Math.cos(angle)*dist,Math.sin(angle)*dist*.77,(19+i*17%58)*size,t)
  const p=airborne(view,b.x,b.y,b.lift)
  c.save()
  c.globalAlpha=intensity*Math.min(1,4*(1-t))
  c.translate(p.x,p.y);c.rotate(i+t*13);c.scale(p.k*size,p.k*size)
  if(i%3){
   halo(c,0,0,7,'#ff630d',.54)
   c.fillStyle=t>.65?'#e75815':'#ffe681';c.fillRect(-1,-2,2,4)
  }else{
   c.fillStyle='#271919';c.fillRect(-3,-2,6,5)
   c.fillStyle='#94604b';c.fillRect(-2,-2,4,3)
   c.fillStyle='#ea9849';c.fillRect(-2,-2,4,1)
  }
  c.restore()
 }
 c.restore()
}
