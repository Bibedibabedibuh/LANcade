import {test} from 'node:test'
import assert from 'node:assert/strict'
import {
  HZ, LENGTH, RADIUS, checkpoints, ramps, obstacles, ground, slope,
  createRider, step, botInput, score, compare,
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
    assert.equal(p.flips,Math.abs(n))
    assert.equal(p.tricks,100*Math.abs(n))
    assert.equal(score(p),p.elapsed-Math.abs(n))
  }
})

test('missing a jump hits the log, a spinning landing resets at the last checkpoint',()=>{
  const slow=createRider({})
  rideUntil(slow,p=>p.crash,p=>({gas:p.vx<7}))
  assert.ok(Math.abs(slow.x-obstacles[0].x)<2)
  assert.equal(slow.feedback,'crash')
  const p=createRider({})
  rideUntil(p,p=>p.crash,p=>({gas:true,back:p.checkpoint>0}))
  assert.equal(p.checkpoint,checkpoints[1])
  assert.equal(p.tricks,0)
  assert.equal(p.crashes,1)
  const time=p.elapsed
  rideUntil(p,p=>!p.crash)
  assert.ok(p.elapsed-time>1)
  assert.equal(p.feedback,'respawn')
  assert.equal(p.x,checkpoints[1])
  assert.equal(p.y,ground(p.x)+RADIUS)
  assert.equal(p.spin,0)
  rideUntil(p,p=>p.finish!=null)
  assert.equal(p.crashes,1)
})

test('finish times use trick credit, ties stay tied and unfinished riders trail finishers',()=>{
  const a={finish:61,tricks:200},b={finish:59,tricks:0},c={finish:60,tricks:0}
  assert.equal(compare(a,b),0)
  assert.ok(compare(a,c)<0)
  assert.ok(compare({finish:null,x:LENGTH-1,tricks:5000},c)>0)
  assert.ok(compare({x:100},{x:80})<0)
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
