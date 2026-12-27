import {interact} from './features.js'
import {ground,mechanisms,carried,within,boardTilt} from './blue-motion.js'
import {islandAt,insideLoop} from './workshop.js'
import {R,HZ,courses,clamp,zoneAt,slope,near,fraction,inPool} from './courses.js'

export const speed=p=>Math.hypot(p.vx,p.vy)
export const deg=Math.PI/180
const dt=1/HZ
// All four sails share one phase, including on reconnect and during replay.
export const rotor=(mill,tick)=>mill.phase+tick*2*Math.PI/(HZ*mill.period)
export const blocked=(mill,tick)=>Math.abs(Math.sin(2*rotor(mill,tick)))<.52
function reflect(p,nx,ny,dot){
  // Equal angles on passive rails. A grazing hit loses less energy.
  const keep=Math.sqrt(1-(1-.82**2)*dot*dot/(p.vx*p.vx+p.vy*p.vy))
  p.vx=(p.vx-2*dot*nx)*keep
  p.vy=(p.vy-2*dot*ny)*keep
}
function postHit(p,o,ox,oy){
  const r=o.r+R,dx=p.x-o.x,dy=p.y-o.y
  if(dx*dx+dy*dy>=r*r)return ''
  // Backtrack to first contact instead of reflecting on one of the
  // polygon chords retained for route planning.
  const vx=p.x-ox,vy=p.y-oy,a=vx*vx+vy*vy,b=dx*vx+dy*vy
  const back=a?clamp((b+Math.sqrt(b*b+a*(r*r-dx*dx-dy*dy)))/a,0,1):0
  const x=dx-back*vx,y=dy-back*vy,d=Math.hypot(x,y)||1,nx=x/d,ny=y/d
  p.x=o.x+nx*r;p.y=o.y+ny*r
  const dot=p.vx*nx+p.vy*ny
  if(dot>=0)return ''
  reflect(p,nx,ny,dot)
  const push=o.k==='k'?Math.min(265,Math.max(0,850-speed(p))):0
  p.vx+=push*nx;p.vy+=push*ny
  p.x+=back*p.vx*dt;p.y+=back*p.vy*dt
  if(dot>=-12&&!push)return ''
  p.banks++
  return push?'bumper':'bank'
}
// Test against all four moving spars, including the glancing velocity of
// the contact point. The renderer uses the same radius, thickness and phase.
function bladeContact(c,p,tick){
  const m=c.sails
  if(Math.hypot(p.x-m.x,p.y-m.y)>m.r+R+m.half)return false
  for(let i=0;i<4;i++){
    const a=rotor(m,tick)+i*Math.PI/2,ux=Math.cos(a),uy=Math.sin(a)
    const d=clamp((p.x-m.x)*ux+(p.y-m.y)*uy,0,m.r-m.half)
    const x=p.x-m.x-d*ux,y=p.y-m.y-d*uy,r=Math.hypot(x,y)
    if(r>=R+m.half)continue
    const nx=r?x/r:-uy,ny=r?y/r:ux,omega=2*Math.PI/m.period
    const approach=(p.vx+uy*d*omega)*nx+(p.vy-ux*d*omega)*ny
    // At a pinch point the spar rides over the ball. A moving arm must
    // never transfer the ball through the fixed curb or the mill base.
    const next={x:p.x+nx*(R+m.half-r),y:p.y+ny*(R+m.half-r)}
    if(!insideLoop(c.edges[0],next.x,next.y)||insideLoop(c.edges[1],next.x,next.y))return false
    for(const w of near(c,next)){
      const t=fraction(w,next)
      if(Math.hypot(next.x-w.x-t*w.dx,next.y-w.y-t*w.dy)<R)return false
    }
    p.x=next.x;p.y=next.y
    if(approach>=0)continue
    p.vx-=1.5*approach*nx;p.vy-=1.5*approach*ny
    const cap=Math.min(1,900/speed(p))
    p.vx*=cap;p.vy*=cap
    p.rolling=true;p.slow=0
    return true
  }
  return false
}
function takeoff(p,ox,oy,r){
  const u=Math.cos(r.angle),v=Math.sin(r.angle),dx=p.x-r.x,dy=p.y-r.y
  const lip=r.length*.3,s=dx*u+dy*v
  if(s<lip||(ox-r.x)*u+(oy-r.y)*v>=lip||Math.abs(dx*v-dy*u)>r.width/2)return false
  const forward=p.vx*u+p.vy*v
  if(forward<=100)return false
  // The receiving island is 40 cm higher / lower. Express the flight above
  // a linear reference plane between surfaces so z returns to zero on landing.
  const vertical=.51*forward
  const time=(vertical+Math.sqrt(Math.max(0,vertical*vertical-2*981*40*r.rise)))/981
  p.vz=981*time/2;p.z=.01
  p.vx*=.82;p.vy*=.82
  return true
}
function passage(p,t){
  const dx=p.x-t.x,dy=p.y-t.y
  const along=dx*t.ux+dy*t.uy,across=dy*t.ux-dx*t.uy
  if(along<0||along>t.len||Math.abs(across)>=t.width)return false
  // The sloping guide carries even a soft putt out of either end.
  const direction=Math.sign(p.vx*t.ux+p.vy*t.uy)||1
  const forward=direction*Math.max(215,speed(p)-65*dt)
  const side=-across*4
  p.vx=forward*t.ux-side*t.uy
  p.vy=forward*t.uy+side*t.ux
  return true
}
export function launch(p,angle,power){
  const v=clamp(Math.round(power),3,100)*9,rad=Math.round(angle*4)/4*deg
  p.vx=v*Math.cos(rad)
  p.vy=v*Math.sin(rad)
  p.banks=p.slow=0
  p.rolling=true
}
// At 120 Hz a ball travels at most 7.5 units per step, below even one radius.
// Water uses a centre crossing, rails use the closest point on the segment.
export function fly(p,hole,gateOpen,tick=0,tilt){
  const c=courses[hole]
  if(c.plan===19)p.tilt=tilt??boardTilt(c.parts[0],[p],p.tilt)
  return c.feature?interact(advance,c,p,hole,tick):advance(p,hole,gateOpen,tick)
}
function advance(p,hole,gateOpen,tick){
  const c=courses[hole],ox=p.x,oy=p.y
  if(p.convey)return carried(c,p,tick)
  if(p.transit){
    const ride=p.transit,t=Math.max(0,++ride.step/ride.duration),ch=c.channels[ride.index]
    p.x=ride.x+(ch.out.x-(ch.platform?ch.x:ride.x))*t
    p.y=ride.y+(ch.out.y-(ch.platform?ch.y:ride.y))*t+4*ch.bend*t*(1-t)
    if(t<1)return ''
    p.inside=false
    p.transit=null
    p.vx=ride.v*Math.cos(ride.angle)
    p.vy=ride.v*Math.sin(ride.angle)
    return 'exit'
  }
  let event=''
  const flying=p.z>0
  if(flying){
    p.z+=p.vz*dt-981*dt*dt/2
    p.vz-=981*dt
  }else if(c.tunnel&&passage(p,c.tunnel)){
    if(!p.inside)event='tunnel'
    p.inside=true
  }else{
    if(p.inside){event='exit';p.inside=false}
    const zone=zoneAt(hole,ox,oy)
    const friction=c.parts?ground(c,p):zone?.surface==='ice'?102:zone?.surface==='carpet'?345:zone?.surface==='sand'?960:240
    const [ax,ay]=slope(hole,ox,oy,zone??null)
    p.vx+=ax*dt
    p.vy+=ay*dt
    const v=speed(p),drag=v?Math.max(0,1-friction*dt/v):0
    p.vx*=drag
    p.vy*=drag
  }
  p.x+=p.vx*dt
  p.y+=p.vy*dt
  const ramp=c.ramp
  if(!flying&&c.ramps?.some(r=>takeoff(p,ox,oy,r)))event='jump'
  if(ramp&&!flying&&ox<ramp.x&&p.x>=ramp.x&&Math.abs(p.y-ramp.y)<ramp.width/2&&p.vx>100){
    p.vz=p.vx*.52
    p.vx*=.85;p.vy*=.85;p.z=.01
    event='jump'
  }
  if(flying&&p.z<=0){
    p.z=p.vz=0
    const grip=c.shores ? .50 : c.parts ? .64 : .78
    p.vx*=grip;p.vy*=grip
    event='land'
  }
  if(c.shores&&!p.z){
    const at=islandAt(c,p.x,p.y)
    if(at<0)return 'water'
    if(event==='land'){
      const [x,y]=c.checkpoints[at]
      p.safe={x,y}
    }
  }
  if(!p.z&&inPool(c,p.x,p.y))return 'water'
  if(c.parts){
    // A ball descending onto the wall must fall back onto the entry side,
    // never settle between its two solid faces.
    if(c.plan===30&&flying&&p.z<30){
      const wall=c.parts[0]
      if(within(wall,p)){
        p.x=wall.x-wall.w/2-R
        p.vx=-Math.abs(p.vx)*.6
        p.banks++;event='bank'
      }
    }
    if(c.plan===13&&event==='land'&&p.x<68+263*3.2){
      // The short landing feeds into the sand trough below the balcony.
      const sand=c.parts.find(o=>o.k==='s')
      p.convey={x:sand.x,y:sand.y,sx:p.x,sy:p.y,n:0,ticks:72,kind:'slide'}
      p.inside=true;p.vx=p.vy=p.slow=0
      return 'load'
    }
    const e=mechanisms(c,p,tick,ox,oy)
    if(e==='water'||e==='fall'||p.inside)return e
    if(e)event=e
  }
  if(c.posts)for(const o of c.posts){
    const hit=postHit(p,o,ox,oy)
    if(hit)event=hit
  }
  for(const w of near(c,p)){
    if(w.obj?.r)continue
    if(w.cliff&&p.x>589&&p.x<1251||c.plan===30&&w.obj===c.parts[0]&&p.z>=30)continue
    const t=fraction(w,p),dx=p.x-w.x-t*w.dx,dy=p.y-w.y-t*w.dy
    const d2=dx*dx+dy*dy
    if(d2>=R*R)continue
    if(w.water){
      if(flying&&w.pool)continue
      if(t>0&&t<1&&(dx*w.dy-dy*w.dx)*((ox-w.x)*w.dy-(oy-w.y)*w.dx)<=0)return 'water'
      continue
    }
    const d=Math.sqrt(d2)||.001,nx=dx/d,ny=dy/d,dot=p.vx*nx+p.vy*ny
    p.x+=nx*(R-d)
    p.y+=ny*(R-d)
    if(dot<0){
      reflect(p,nx,ny,dot)
      if(dot< -12){event='bank';p.banks++}
    }
  }
  if(c.sails&&bladeContact(c,p,tick))return 'blade'
  if(c.mills)for(const mill of c.mills){
    if((ox<mill.x)===(p.x<mill.x)||Math.abs(p.y-mill.y)>42)continue
    if(!blocked(mill,tick))return 'pass'
    p.x=2*mill.x-p.x-Math.sign(p.vx)*.01
    p.vx*=-.65
    p.vy-=Math.sign(mill.period)*65
    p.slow=0
    return 'blade'
  }
  if(c.gate&&ox<c.gate[0]&&p.x>=c.gate[0]&&Math.abs(p.y-c.gate[1])<42){
    event='gate'
    if(gateOpen){
      const angle=Math.atan2(p.vy,p.vx)-35*deg,s=speed(p)
      p.vx=Math.cos(angle)*s
      p.vy=Math.sin(angle)*s
    }
  }
  if(c.channels)for(const [index,ch] of c.channels.entries()){
    if(ch.platform||p.z>0&&c.parts)continue
    if(c.plan===21&&p.vx<0)continue
    const dx=p.x-ch.x,dy=p.y-ch.y
    if(dx*dx+dy*dy>ch.r*ch.r)continue
    // Glancing entries produce a wider exit angle. A gentle putt still clears the pipe.
    if(ch.roof){
      if(!p.z||p.vx<=0){
        const d=Math.hypot(dx,dy)||1,dot=(dx*p.vx+dy*p.vy)/d
        if(dot<0){p.vx-=1.8*dot*dx/d;p.vy-=1.8*dot*dy/d}
        p.x=ox;p.y=oy
        p.banks++
        return 'bank'
      }
      p.z=p.vz=0
    }
    const v=speed(p),offset=(dy*p.vx-dx*p.vy)/(ch.r*(v||1))
    p.transit={index,step:0,duration:Math.round(HZ*(1.55-v/1500)),x:p.x,y:p.y,
      angle:(ch.angle+(c.parts?0:offset*16))*deg,v:Math.max(145,v*(c.plan===8?.83:.65))}
    p.inside=true
    p.vx=p.vy=p.slow=0
    return 'tunnel'
  }
  if(speed(p)<8)p.slow++
  else p.slow=0
  if(p.slow>=22){p.rolling=false;p.vx=p.vy=0}
  return event
}
// Resolve the rim only after simultaneous ball contacts have transferred their impulse.
export function cup(p,hole){
  if(p.z>0||p.inside)return ''
  const [cx,cy]=courses[hole].cup,dx=p.x-cx,dy=p.y-cy,r=Math.hypot(dx,dy)
  if(r>R*2.4){p.rim=false;return ''}
  const v=speed(p),inward=-(p.vx*dx+p.vy*dy)/(r||1)
  // A central shot crosses more of the opening than a grazing shot.
  const miss=v?Math.abs(p.vx*dy-p.vy*dx)/v:r
  if(v<12||r<21&&v<=140||v<=85&&inward>0||r<26&&inward>0&&v<=325-8*miss){
    p.rolling=false
    p.x=cx;p.y=cy;p.vx=p.vy=0
    return 'cup'
  }
  if(!p.rim&&r<26&&inward>0){
    p.rim=true
    if(v>140&&v<410&&r>0){
      const nx=dx/r,ny=dy/r
      p.vx=(p.vx+1.68*inward*nx)*.72
      p.vy=(p.vy+1.68*inward*ny)*.72
      return 'rim'
    }
    if(v<=140){p.vx-=dx*.75;p.vy-=dy*.75}
  }
  return ''
}
export function preview(ball,hole,angle,power,gateTicks,tick=0){
  const p={x:ball.x,y:ball.y,broken:ball.broken,lit:ball.lit,tilt:ball.tilt},points=[]
  launch(p,angle,power)
  let airborne=false
  for(let n=0;n<360&&p.rolling;n++){
    const event=fly(p,hole,gateTicks>n,tick+n+1)
    if(courses[hole].ramps&&event==='jump')airborne=true
    if(airborne){
      if(event==='land'||event==='water'){
        points.push([p.x,p.y,event])
        break
      }
      if(n%7===0)points.push([p.x,p.y,'air'])
      continue
    }
    if(n%4===0||event)points.push([p.x,p.y])
    if(['water','fall','gate','jump','tunnel','blade','load','blocked'].includes(event)||p.banks>1||cup(p,hole)||points.length>=22)break
  }
  return points
}
