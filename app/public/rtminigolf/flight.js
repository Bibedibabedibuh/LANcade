import {R,HZ,courses,clamp,zoneAt,slope,near,fraction,inPool} from './courses.js'

export const speed=p=>Math.hypot(p.vx,p.vy)
export const deg=Math.PI/180
const dt=1/HZ
// All four sails share one phase, including on reconnect and during replay.
export const rotor=(mill,tick)=>mill.phase+tick*2*Math.PI/(HZ*mill.period)
export const blocked=(mill,tick)=>Math.abs(Math.sin(2*rotor(mill,tick)))<.52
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
export function fly(p,hole,gateOpen,tick=0){
  const c=courses[hole],ox=p.x,oy=p.y
  if(p.transit){
    const ride=p.transit,t=++ride.step/ride.duration,ch=c.channels[ride.index]
    p.x=ride.x+(ch.out.x-ride.x)*t
    p.y=ride.y+(ch.out.y-ride.y)*t+4*ch.bend*t*(1-t)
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
    const friction=zone?.surface==='ice'?102:zone?.surface==='sand'?580:240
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
  if(ramp&&!flying&&ox<ramp.x&&p.x>=ramp.x&&Math.abs(p.y-ramp.y)<ramp.width/2&&p.vx>100){
    p.vz=p.vx*.52
    p.vx*=.85;p.vy*=.85;p.z=.01
    event='jump'
  }
  if(flying&&p.z<=0){
    p.z=p.vz=0
    p.vx*=.78;p.vy*=.78
    event='land'
  }
  if(!p.z&&inPool(c,p.x,p.y))return 'water'
  for(const w of near(c,p)){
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
      p.vx-=1.82*dot*nx
      p.vy-=1.82*dot*ny
      if(dot< -12){event='bank';p.banks++}
    }
  }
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
    const dx=p.x-ch.x,dy=p.y-ch.y
    if(dx*dx+dy*dy>ch.r*ch.r)continue
    // Glancing entries produce a wider exit angle. A gentle putt still clears the pipe.
    const v=speed(p),offset=(dy*p.vx-dx*p.vy)/(ch.r*(v||1))
    p.transit={index,step:0,duration:Math.round(HZ*(1.55-v/1500)),x:p.x,y:p.y,
      angle:(ch.angle+offset*16)*deg,v:Math.max(145,v*.65)}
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
  if(v<12||r<21&&v<=140||v<=85&&inward>0){
    p.rolling=false
    p.x=cx;p.y=cy;p.vx=p.vy=0
    return 'cup'
  }
  if(!p.rim&&r<26&&inward>0){
    p.rim=true
    if(v>140&&v<410){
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
  const p={x:ball.x,y:ball.y},points=[]
  launch(p,angle,power)
  for(let n=0;n<360&&p.rolling;n++){
    const event=fly(p,hole,gateTicks>n,tick+n+1)
    if(n%4===0||event)points.push([p.x,p.y])
    if(['water','gate','jump','tunnel','blade'].includes(event)||p.banks>1||cup(p,hole)||points.length>=22)break
  }
  return points
}
