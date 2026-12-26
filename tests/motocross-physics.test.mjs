import {test} from 'node:test'
import assert from 'node:assert/strict'
import {
  HZ, LENGTH, RADIUS, checkpoints, ramps, obstacles, ground, slope,
  createRider, step, botInput, score, compare, draft, bridges, multiplier, snowballs, ballX,
} from '../app/public/motocross/physics.js'

const gas={gas:true}
function rideUntil(p,done,controls=()=>gas){
  for(let i=0;i<120*HZ&&!done(p);i++)step(p,controls(p))
  assert.ok(done(p),'rider did not reach expected state before timeout')
}

test('ramps rise, obstacles leave room for takeoff, checkpoints are safe',()=>{
  assert.equal(checkpoints[0],0)
  for(const [i,{x,end}] of ramps.entries()){
    assert.ok(checkpoints[i]<x&&x<end&&end<(checkpoints[i+1]??LENGTH))
    assert.ok(ground(end)>ground(x))
    assert.ok(Math.abs(slope(checkpoints[i]))<.1)
  }
  for(const o of obstacles){
    const r=ramps.findLast(r=>r.end<o.x)
    assert.ok(o.x-o.width/2>r.end)
    assert.ok(o.height>RADIUS&&o.width>0)
  }
})

test('a clean run takes about a minute, clears every gap and stops at the finish',()=>{
  const p=createRider({id:'h'})
  let jumps=0
  for(let i=0;i<75*HZ&&p.finish==null;i++){
    const grounded=p.grounded
    step(p,gas)
    if(grounded&&!p.grounded)jumps++
    assert.ok(Number.isFinite(p.x+p.y+p.vx+p.vy+p.angle+p.spin))
  }
  assert.ok(p.finish>=45&&p.finish<=75)
  assert.equal(jumps,ramps.length)
  assert.equal(p.x,LENGTH)
  assert.equal(p.checkpoint,checkpoints.at(-1))
  assert.equal(p.tricks,0)
  assert.equal(p.crashes,0)
  assert.equal(p.feedback,'finish')
  const frozen={...p}
  step(p,{back:true,gas:true})
  assert.deepEqual(p,frozen)
})

test('braking wins over gas and does not reverse the bike',()=>{
  const p=createRider({})
  for(let i=0;i<HZ;i++)step(p,gas)
  const x=p.x
  for(let i=0;i<HZ;i++)step(p,{gas:true,brake:true})
  assert.ok(p.x>x&&p.x<ramps[0].x)
  assert.equal(p.vx,0)
  const stopped=p.x
  step(p,{brake:true})
  assert.equal(p.x,stopped)
})

test('both directions and double flips score only after a controlled landing',()=>{
  for(const n of [-2,-1,1,2]){
    const p=createRider({})
    rideUntil(p,p=>p.checkpoint>0&&!p.grounded)
    const target=2*Math.PI*Math.abs(n)-.5
    rideUntil(p,p=>p.grounded||p.crash,p=>{
      assert.equal(p.tricks,0)
      const lean=Math.sign(n)*p.angle<target
      return {gas:true,forward:lean&&n<0,back:lean&&n>0}
    })
    assert.equal(p.feedback,'trick')
    assert.equal(p.combo,n)
    assert.deepEqual(p.rotations,[n])
    assert.equal(p.flips,Math.abs(n))
    assert.equal(p.tricks,(Math.abs(n)===2?250:100)+(p.landing==='perfect'?50:0))
    assert.ok(p.nitro>=22*Math.abs(n))
  }
})

function reverseJump(direction,target){
  const p=createRider({})
  rideUntil(p,p=>p.checkpoint>0&&!p.grounded)
  const event=p.event
  let reverse=false
  rideUntil(p,p=>p.grounded||p.crash,p=>{
    assert.equal(p.tricks,0)
    assert.equal(p.flips,0)
    assert.equal(p.event,event)
    const angle=direction*p.angle
    if(angle>=target)reverse=true
    const lean=!reverse?direction:angle>.5?-direction:0
    return {gas:true,back:lean>0,forward:lean<0}
  })
  assert.ok(reverse&&p.grounded)
  return {p,event}
}

test('opposite flips in one jump retain their order and score once on landing',()=>{
  for(const direction of [1,-1]){
    const {p,event}=reverseJump(direction,2*Math.PI)
    assert.equal(p.feedback,'trick')
    assert.equal(p.event,event+1)
    assert.deepEqual(p.rotations,[direction,-direction])
    assert.equal(p.combo,2*direction)
    assert.equal(p.flips,2)
    const points=direction===1?350:300
    assert.equal(p.landing,direction===1?'perfect':'good')
    assert.equal(p.turbo,direction===1?1.5:0)
    assert.equal(score(p),points)
    rideUntil(p,p=>!p.grounded)
    assert.deepEqual(p.rotations,[])
    rideUntil(p,p=>p.grounded)
    assert.equal(p.tricks,points)
  }
})

test('a double followed by a reverse single still scores three flips',()=>{
  // Extra airtime isolates the counter from the length of the actual ramps.
  const p={...createRider({}),grounded:false,y:4,vy:30}
  const turn=2*Math.PI
  let reverse=false
  rideUntil(p,p=>p.grounded||p.crash,p=>{
    if(p.angle>=2*turn)reverse=true
    return {back:!reverse,forward:reverse&&p.angle>turn+.5}
  })
  assert.equal(p.feedback,'trick')
  assert.deepEqual(p.rotations,[2,-1])
  assert.equal(p.flips,3)
  assert.equal(p.tricks,500)
})

test('reversing a partial turn never earns two flips',()=>{
  for(const direction of [1,-1]){
    const {p,event}=reverseJump(direction,1.8*Math.PI)
    assert.equal(p.event,event+1)
    assert.equal(p.feedback,'land')
    assert.deepEqual(p.rotations,[])
    assert.equal(p.flips,0)
    assert.equal(p.tricks,0)
    assert.notEqual(p.feedback,'trick')
  }
})

test('missing a jump hits the log, a spinning landing resets at the last checkpoint',()=>{
  const slow=createRider({})
  rideUntil(slow,p=>p.crash,p=>({gas:p.vx<7}))
  assert.ok(Math.abs(slow.x-obstacles[0].x)<2)
  assert.equal(slow.feedback,'crash')
  const p=createRider({})
  rideUntil(p,p=>p.crash,p=>({gas:true,back:p.checkpoint>0&&!p.grounded}))
  assert.equal(p.checkpoint,checkpoints[1])
  assert.equal(p.tricks,0)
  assert.deepEqual(p.rotations,[])
  assert.equal(p.combo,0)
  assert.equal(p.crashes,1)
  const time=p.elapsed
  rideUntil(p,p=>!p.crash)
  assert.ok(p.elapsed-time>.8&&p.elapsed-time<1)
  assert.ok(p.vx>0&&p.turbo>0)
  assert.equal(p.feedback,'respawn')
  assert.equal(p.x,checkpoints[1])
  assert.equal(p.y,ground(p.x)+RADIUS)
  assert.equal(p.spin,0)
  rideUntil(p,p=>p.finish!=null)
  assert.equal(p.crashes,1)
})

test('classic uses the line, freestyle uses points, ties stay tied',()=>{
  const a={finish:61,tricks:200},b={finish:59,tricks:0},c={finish:60,tricks:0}
  assert.ok(compare(a,b)>0)
  assert.ok(compare(a,c,'freestyle')<0)
  assert.equal(compare(b,c,'freestyle'),0)
  assert.ok(compare({...b,bonus:250},a,'freestyle')<0)
  assert.ok(compare({finish:null,x:LENGTH-1,tricks:5000},c)>0)
  assert.ok(compare({x:100},{x:80})<0)
})

test('draft only replenishes nitro and cannot stack from multiple bikes',()=>{
  const p={...createRider({}),vx:20}
  const r={...p,x:2},s={...p,x:3}
  for(let i=0;i<HZ;i++)draft([p,r,s])
  assert.ok(p.nitro>8&&p.nitro<10)
  assert.equal(p.vx,20)
  assert.equal(p.boost+p.turbo+p.tricks,0)
  assert.equal(s.nitro,0)
  draft([p,{...r,out:1}])
  assert.equal(p.draft,0)
  step(p,{gas:true,nitro:true})
  assert.equal(p.boost,0)
  p.nitro=40
  for(let i=0;i<30;i++)step(p,{gas:true,nitro:true})
  assert.equal(p.nitro,10)
  assert.ok(p.boost>0&&p.vx>23)
})

test('wheelies earn points and nitro',()=>{
  const wheelie=createRider({})
  for(let i=0;i<110;i++)step(wheelie,{gas:true,back:true})
  assert.equal(wheelie.tricks,25)
  assert.equal(wheelie.nitro,8)
})

test('all ramps lead to one continuous surface regardless of lean or nitro',()=>{
  for(const i of [2,5,8,11])for(const input of [gas,{gas:true,back:true},{gas:true,back:true,nitro:true}]){
    const x=ramps[i].end-.15
    const p={...createRider({}),x,checkpoint:i*90,vx:input.nitro?27:23,nitro:30}
    step(p,input)
    assert.equal(p.grounded,false)
    rideUntil(p,p=>p.grounded||p.crash)
    assert.equal(p.crashes,0)
    assert.ok(Math.abs(p.y-ground(p.x)-RADIUS)<.12)
  }
})

test('successful trick chains reach double value and reset on crash',()=>{
  const p=createRider({})
  for(let n=1;n<=6;n++){
    Object.assign(p,{grounded:false,y:RADIUS,angle:2*Math.PI,steered:true,rotations:[]})
    step(p)
    assert.equal(p.gain,[0,150,180,210,240,300,300][n])
    assert.equal(p.gain,150*multiplier(n))
  }
  Object.assign(p,{grounded:false,y:RADIUS,angle:Math.PI})
  step(p)
  assert.ok(p.crash)
  assert.equal(p.streak,0)
})

test('snow bridges collapse on slow riders, wheelies clear rolling snowballs',()=>{
  const p={...createRider({}),x:bridges[0].start+5,snowTime:1.14,checkpoint:checkpoints[5]}
  p.y=ground(p.x)+RADIUS
  step(p)
  assert.equal(p.feedback,'break')
  assert.ok(p.slow>0)
  assert.equal(p.grounded,true)
  assert.equal(p.crashes,0)
  const x=ballX(snowballs[0],1)
  for(const wheelie of [0,20]){
    const r={...createRider({}),x,vx:21,elapsed:1,wheelie,checkpoint:360}
    step(r,{gas:true,back:!!wheelie})
    assert.equal(r.slow>0,!wheelie)
  }
})

test('a late correction slows a bike, a close trick earns 75 extra and a crash earns nothing',()=>{
  for(const [tilt,landing,points] of [[.5,'rough',100],[.84,'wobble',175],[1.2,'crash',0]]){
    const p={...createRider({}),grounded:false,y:RADIUS,vx:20,angle:2*Math.PI+tilt,steered:true}
    step(p)
    assert.equal(p.crash?'crash':p.landing,landing)
    assert.equal(p.tricks,points)
    assert.ok(p.vx<20)
  }
})

test('all 11 bot slots can finish on every level, with repeatable skill differences',()=>{
  function run(id,level){
    const p=createRider({id})
    rideUntil(p,p=>p.finish!=null,p=>botInput(p,level))
    return p
  }
  for(let n=1;n<12;n++){
    const id='motocross-bot-'+n
    const [easy,medium,hard]=[0,1,2].map(level=>run(id,level))
    assert.ok(easy.finish-hard.finish<25)
    assert.ok(compare(hard,medium)<0&&compare(medium,easy)<0)
    assert.ok(hard.flips>medium.flips&&medium.flips>easy.flips)
    assert.deepEqual(hard,run(id,2))
  }
})
