import {test} from 'node:test'
import assert from 'node:assert/strict'
import {courses,HZ,R} from '../app/public/rtminigolf/courses.js'
import {fly,launch,speed} from '../app/public/rtminigolf/flight.js'
import {boardTilt,ground,mechanisms,wakeOnSurface} from '../app/public/rtminigolf/blue-motion.js'
import {match,step,nextHole} from '../app/games/rtminigolf/match.mjs'
const hole=plan=>courses.findIndex(c=>c.plan===plan)
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' != '+b)

test('passive horizontal, vertical and sloping rails reflect the incident angle while losing speed',()=>{
  const walls=[...courses[0].walls,...courses[1].walls]
  const seen=new Set()
  for(const w of walls){
    // On the second hole only use the static side posts. Its long
    // horizontal rail meets the moving shutter at the sampling point.
    if(w.len<120**2||courses[1].walls.includes(w)&&w.obj?.k!=='b')continue
    const h=courses[0].walls.includes(w)?0:1
    const length=Math.sqrt(w.len),u=w.dx/length,v=w.dy/length
    const nx=-v,ny=u
    for(const angle of [-75,-45,-15,0,15,45,75]){
      const a=angle*Math.PI/180
      const p={x:w.x+w.dx/2+nx*(R+.1),y:w.y+w.dy/2+ny*(R+.1)}
      launch(p,Math.atan2(v,u)*180/Math.PI-90+angle,63)
      const before=speed(p),tangent=(p.vx*u+p.vy*v)/before,normal=(p.vx*nx+p.vy*ny)/before
      assert.equal(fly(p,h,false,1),'bank')
      assert(speed(p)<before)
      close((p.vx*u+p.vy*v)/speed(p),tangent)
      close((p.vx*nx+p.vy*ny)/speed(p),-normal)
      assert(Math.abs(tangent-Math.sin(a))<.003)
    }
    seen.add(!w.dx?'vertical':!w.dy?'horizontal':'sloped')
  }
  assert.equal(seen.size,3)
})
test('sand shortens the roll of the same putt on real terrain',()=>{
  function roll(plan,x,y){
    const p={x,y};launch(p,0,30)
    for(let n=0;n<2*HZ&&p.rolling;n++)fly(p,hole(plan),false,n)
    assert(!p.rolling)
    return p.x-x
  }
  const sand=roll(17,820,717),floor=roll(1,370,690)
  close(sand,36.85);close(floor,150.75)
})
test('a round bumper imparts one outward impulse and emits one hit for the animation',()=>{
  const h=hole(10),o=courses[h].posts[0]
  for(const angle of [0,5,9,13,18,35]){
    const a=angle*Math.PI/180,u=Math.cos(a),v=Math.sin(a)
    const p={x:o.x-(o.r+R+1)*u,y:o.y-(o.r+R+1)*v}
    launch(p,angle,40)
    assert.equal(fly(p,h,false,1),'bumper')
    assert(p.vx*u+p.vy*v< -500)
    close(p.vx*v-p.vy*u,0)
    assert.notEqual(fly(p,h,false,2),'bumper')
    assert.equal(p.banks,1)
  }
})
test('bridge rail is solid on top while the lower crossing goes through the tunnel',()=>{
  const h=hole(21),c=courses[h]
  const [x,y,a,b]=c.bridge[0],length=Math.hypot(a-x,b-y)
  const nx=(b-y)/length,ny=(x-a)/length
  const p={x:(x+a)/2+nx*15,y:(y+b)/2+ny*15}
  launch(p,Math.atan2(-ny,-nx)*180/Math.PI,50)
  assert.equal(fly(p,h,false,1),'bank')
  const [tube]=c.channels
  Object.assign(p,{x:tube.x-2,y:tube.y})
  launch(p,0,50)
  assert.equal(fly(p,h,false,2),'tunnel')
  for(let n=3;n<300&&p.transit;n++)fly(p,h,false,n)
  close(p.x,tube.out.x);close(p.y,tube.out.y)
})
test('airborne ball crosses a stationary player without collision, including touchdown',()=>{
  for(const z of [1,45]){
    const m=match([{id:'fly'},{id:'rest'}],1)
    m.tick=150;m.phase='playing'
    const [a,b]=m.players
    Object.assign(a,{shots:1,x:500,y:690,launched:1})
    launch(a,0,70)
    Object.assign(a,{z,vz:-165})
    Object.assign(b,{x:530,y:690,shots:1,launched:1})
    for(let i=0;i<30;i++)step(m)
    assert(a.x>560)
    assert.equal(b.x,530)
    assert.equal(b.contact,false)
    assert(!m.events.some(e=>e.type==='click'))
  }
})
test('seesaw tilts gradually under load, changes acceleration and returns when empty',()=>{
  const c=courses[hole(19)],board=c.parts[0],p={x:board.x+90,y:board.y,vx:0,vy:0,tilt:-1}
  ground(c,p);assert(p.vx<0)
  for(let n=0;n<18;n++)p.tilt=boardTilt(board,[p],p.tilt)
  close(p.tilt,0)
  for(let n=0;n<18;n++)p.tilt=boardTilt(board,[p],p.tilt)
  close(p.tilt,1);p.vx=0;ground(c,p);assert(p.vx>0)
  for(let n=0;n<36;n++)p.tilt=boardTilt(board,[],p.tilt)
  close(p.tilt,-1)
})
test('turntable leaves clear space free and moves a resting ball only on blade contact',()=>{
  const c=courses[hole(22)],rotor=c.parts.find(o=>o.k==='r')
  const p={x:rotor.x+60,y:rotor.y+104,vx:0,vy:0,shots:1}
  assert(!mechanisms(c,p,0,p.x,p.y))
  assert(!p.convey&&!p.inside)
  let t=1
  while(t<300&&!wakeOnSurface(c,p,t))t++
  assert(t<300)
  assert.equal(mechanisms(c,p,t,p.x,p.y),'blade')
  assert(speed(p)>0&&!p.convey)
})
test('a stopped ferry passenger keeps the actual offset on both axes, a moving ball rolls on',()=>{
  const c=courses[hole(39)],o=c.channels[0].platform
  const p={x:o.x+17,y:o.y-22,vx:1,vy:0}
  assert(!mechanisms(c,p,10,p.x,p.y));assert(!p.transit)
  p.vx=0
  assert.equal(mechanisms(c,p,10,p.x,p.y),'load')
  for(let t=11;p.transit&&t<400;t++)fly(p,hole(39),false,t)
  close(p.x,o.u+17);close(p.y,o.v-22);close(speed(p),0)
})
test('break freezes the simulation and cannot skip a second hole',()=>{
  const m=match([{id:'solo'}],1,60)
  m.tick=m.limit-1
  step(m)
  const before=JSON.stringify(m)
  for(let i=0;i<600*HZ;i++)step(m)
  assert.equal(JSON.stringify(m),before)
  assert(nextHole(m));assert(!nextHole(m));assert.equal(m.index,1)
  assert.equal(m.tick,-3*HZ)
})

