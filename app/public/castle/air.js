import {flightPosition} from './projectiles.js'
import {lights,missile} from './motion.js'
import {halo} from './indicators.js'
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
  const head=airborne(view,p.x,p.groundY,p.height)
  if(head.x< -140||head.y< -140||head.x>view.canvas.width+140||head.y>view.canvas.height+140)continue
  const color=shot.disc?'#ff92d2':lights[shot.projectile],trail=[]
  if(color&&p.u>0&&!view.reduced.matches){
   const lag=Math.min(p.u,.95/shot.steps)
   for(let i=1;i<=9;i++){
    const q=flightPosition(shot,alpha,lag*i/10)
    if(q)trail.push(airborne(view,q.x,q.groundY,q.height))
   }
  }
  const last=flightPosition(shot,alpha,.02)
  if(last){
   const tail=airborne(view,last.x,last.groundY,last.height)
   p.angle=Math.atan2(head.y-tail.y,head.x-tail.x)
  }
  shots.push({p,head,trail,color,kind:shot.disc?'disc':shot.projectile})
 }
 return shots
}
export function drawShot(c,{p,head,trail,color,kind}){
 c.save();c.resetTransform()
 let last=head
 for(let i=0;i<trail.length;i++){
  const q=trail[i],f=1-i/trail.length
  c.globalAlpha=1
  halo(c,q.x,q.y,(6+11*f)*q.k,color,.14*f)
  c.strokeStyle=color;c.lineWidth=Math.max(1,4*f*q.k)
  c.globalAlpha=f*.75;c.lineCap='round'
  c.beginPath();c.moveTo(last.x,last.y);c.lineTo(q.x,q.y);c.stroke()
  last=q
 }
 c.globalAlpha=1
 c.setTransform(head.k,0,0,head.k,head.x,head.y)
 if(kind==='disc'){
  halo(c,0,0,17,color,.65)
  c.rotate(p.angle)
  for(const [x,tint] of [[0,'#fff6df'],[-5,color]]){
   c.fillStyle=tint
   c.beginPath();c.arc(x,0,8,-1.34,1.34)
   c.quadraticCurveTo(x+7,0,x+1.83,-7.8);c.fill()
  }
 }else missile(c,{...p,x:0,y:0},kind)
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

export function explosion(c,view,f,age){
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
  c.globalAlpha=.38*(1-t*t)
  effect(c,8,Math.floor(16*t),p.x,p.y,(38+34*t)*size*p.k)
 }
 for(let i=0;i<(size===1?21:8);i++){
  const t=age/(520+(i*91)%370)
  if(t>=1)continue
  const angle=i*2.4+f.x,dist=(28+i*31%63)*size
  const b=bounce(view.depth?.mesh,f.x,f.y,Math.cos(angle)*dist,Math.sin(angle)*dist*.77,(19+i*17%58)*size,t)
  const p=airborne(view,b.x,b.y,b.lift)
  c.save()
  c.globalAlpha=Math.min(1,4*(1-t))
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
