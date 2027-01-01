import {test} from 'node:test'
import assert from 'node:assert/strict'
import {
  HZ, LENGTH, RADIUS, checkpoints, ramps, obstacles, ground, slope,
  jumps as allJumps,water,secondRamp,tunnel,target,crevasses,
  createRider, step, botInput, score, compare, draft, bridges, multiplier, snowballs, ballX, settleWheelie,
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
  assert.equal(jumps,allJumps.length)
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
  assert.equal(slow.crashCause,'obstacle')
  assert.equal(slow.crashRamp,1)
  const p=createRider({})
  rideUntil(p,p=>p.crash,p=>({gas:true,back:p.checkpoint>0&&!p.grounded}))
  assert.equal(p.checkpoint,checkpoints[1])
  assert.equal(p.crashCause,'spin')
  assert.equal(p.crashRamp,2)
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

test('one crash reason, prioritising contact over spin and spin over angle',()=>{
  for(const [x,spin,cause] of [[obstacles[0].x,8,'obstacle'],[0,8,'spin'],[0,0,'angle']]){
    const p={...createRider({}),grounded:false,x,y:ground(x),angle:1.6,spin}
    step(p,{back:!!spin})
    assert.equal(p.crashCause,cause)
    assert.equal(p.crashes,1)
  }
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

test('Freestyle banks wheelies once after lowering the wheel or landing, with immediate nitro',()=>{
  const wheelie={gas:true,back:true}
  const p=createRider({})
  for(let i=0;i<110;i++)step(p,wheelie,'freestyle')
  assert.deepEqual([p.tricks,p.pending,p.nitro],[0,25,8])
  const grounded={...p}
  step(grounded,gas,'freestyle')
  step(grounded,gas,'freestyle')
  assert.deepEqual([grounded.tricks,grounded.pending,grounded.banked],[25,0,25])
  for(let i=0;i<60&&p.grounded;i++)step(p,wheelie,'freestyle')
  assert.ok(!p.grounded&&p.pending===25&&p.tricks===0)
  const unsafe={...p,tricks:150}
  for(let i=0;i<150&&!p.grounded;i++)step(p,gas,'freestyle')
  assert.ok(p.grounded&&!p.crashes)
  assert.deepEqual([p.tricks,p.pending,p.banked],[25,0,25])
  for(let i=0;i<150&&!unsafe.crash;i++)step(unsafe,wheelie,'freestyle')
  assert.equal(unsafe.crashes,1)
  assert.deepEqual([unsafe.tricks,unsafe.pending,unsafe.banked],[150,0,0])
})

test('Freestyle resolves pending stars once at timeout and before resetting a lap',()=>{
  for(const grounded of [false,true]){
    const p={...createRider({}),pending:50,grounded,wheelie:grounded?120:0,tricks:100}
    settleWheelie(p)
    settleWheelie(p)
    assert.equal(p.tricks,grounded?150:100)
    assert.equal(p.pending,0)
    const lap={...p,tricks:0,pending:25,x:LENGTH-.05,y:30,vx:15}
    step(lap,{gas:true,back:true},'freestyle')
    assert.equal(lap.lap,1)
    assert.equal(lap.pending,0)
    assert.equal(lap.tricks,grounded?25:0)
  }
})

test('clean landing record counts good and perfect without flips, a poor landing or crash breaks the run',()=>{
  const p=createRider({})
  for(const [angle,steered,clean] of [[0,false,1],[0,true,2],[0,false,3],[.55,true,0],[0,false,1],[1.6,true,0]]){
    Object.assign(p,{grounded:false,y:RADIUS,vx:15,angle,steered})
    step(p)
    assert.equal(p.clean,clean)
  }
  assert.equal(p.bestClean,3)
  assert.equal(p.flips,0)
  assert.equal(p.perfect,1)
  assert.equal(p.crashes,1)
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

test('the ford slows both tyres more than a sustained wheelie and leaves the air route alone',()=>{
  function cross(back){
    const p={...createRider({}),x:water.start-1,vx:23}
    rideUntil(p,r=>r.x>=water.end,()=>({gas:true,back}))
    return p
  }
  const flat=cross(false),raised=cross(true)
  assert.ok(flat.vx<raised.vx&&raised.vx<23)
  assert.ok(raised.elapsed<flat.elapsed)
  const air={...createRider({}),x:water.start,y:5,vx:23,grounded:false}
  rideUntil(air,r=>r.x>=water.end)
  assert.equal(air.vx,23)
  assert.equal(air.grounded,false)
})

test('the double can be jumped twice or cleared with a single nitro charge',()=>{
  for(const nitro of [false,true]){
    const p={...createRider({}),x:ramps[2].x,vx:23,nitro:30}
    const lips=[]
    rideUntil(p,r=>r.x>secondRamp.end&&r.grounded,r=>{
      if(!r.grounded&&lips.at(-1)!==r.takeoff)lips.push(r.takeoff)
      return {gas:true,nitro}
    })
    assert.equal(p.crashes,0)
    assert.equal(lips.length,nitro?1:2)
    assert.ok(Math.abs(lips[0]-ramps[2].end)<.5)
    if(!nitro)assert.ok(Math.abs(lips[1]-secondRamp.end)<.5)
    assert.equal(p.nitro,nitro?0:30)
  }
})

test('a high launch hits the tunnel roof, braking clears it and a crash resets safely',()=>{
  for(const brake of [false,true]){
    const p={...createRider({}),x:ramps[4].x,checkpoint:checkpoints[4],vx:29,boost:1}
    rideUntil(p,r=>r.crash||r.x>tunnel.end,()=>({brake,gas:!brake}))
    assert.equal(p.crashes,brake?0:1)
    if(brake)continue
    assert.equal(p.crashCause,'ceiling')
    assert.equal(p.crashRamp,6)
    assert.ok(p.x>=tunnel.start-1&&p.x<tunnel.end)
    rideUntil(p,r=>!r.crash)
    assert.equal(p.x,checkpoints[4])
    rideUntil(p,r=>r.x>tunnel.end)
    assert.equal(p.crashes,1)
  }
})

test('only touchdown counts in the precision zone, both gravel strips slow, a crash earns nothing',()=>{
  for(const [x,zone] of [[target.start-.1,'gravel'],[target.start,'hit'],[target.end-.1,'hit'],[target.end,'gravel'],[target.end+target.margin,'']]){
    const p={...createRider({}),x,y:ground(x),angle:slope(x),grounded:false}
    step(p)
    assert.equal(p.precision,zone)
    assert.equal(p.nitro,zone==='hit'?target.reward:0)
    assert.equal(p.slow>0,zone==='gravel')
    for(let i=0;i<10;i++)step(p,gas)
    assert.equal(p.nitro,zone==='hit'?target.reward:0)
  }
  const p={...createRider({}),x:target.start+1,y:ground(target.start),angle:Math.PI,grounded:false}
  step(p)
  assert.equal(p.crashes,1)
  assert.equal(p.nitro,0)
})

test('landing limits are inclusive at 0.9 radians and 7 radians per second',()=>{
  for(const kind of ['angle','spin'])for(const delta of [-1e-6,0,1e-6]){
    const p={...createRider({}),grounded:false,y:RADIUS-.01,vy:.01,vx:12}
    if(kind==='angle')p.angle=.9+delta
    else p.spin=(7+delta)/.76
    step(p)
    assert.equal(p.crashCause,delta>0?kind:undefined)
    assert.equal(p.grounded,delta<=0)
  }
})

test('air nitro uses the pitch at ignition once, independent of subsequent flips',()=>{
  for(const angle of [0,Math.PI/2,-Math.PI/2,Math.PI,4*Math.PI+.6,-2*Math.PI-.6]){
    const p={...createRider({}),grounded:false,x:8,y:16,vx:15,vy:1,angle,spin:4,nitro:60}
    const control=structuredClone(p)
    for(let i=1;i<=30;i++){
      step(p,{nitro:true,back:true})
      step(control,{back:true})
      assert.ok(Math.abs(p.vx-control.vx-5.2*Math.cos(angle))<1e-8)
      assert.ok(Math.abs(p.vy-control.vy-11*Math.sin(angle))<1e-8)
      assert.equal(p.spin,control.spin)
      assert.equal(p.nitro,30)
    }
  }
})

test('an upward boost on the second ramp gives enough airtime to land a third backflip',()=>{
  const rider=createRider({})
  rideUntil(rider,p=>!p.grounded)
  rideUntil(rider,p=>p.grounded||p.crash,p=>({gas:true,back:p.angle<2*Math.PI-.5}))
  assert.equal(rider.flips,1)
  assert.equal(rider.nitro,40)
  rideUntil(rider,p=>!p.grounded)
  const attempt=(turns,boost)=>{
    const p=structuredClone(rider)
    rideUntil(p,p=>p.grounded||p.crash,()=>{
      assert.equal(p.tricks,rider.tricks)
      return {gas:true,back:p.angle<turns*2*Math.PI-.5,nitro:boost&&p.angle>=1.38&&p.angle<Math.PI/2}
    })
    return p
  }
  const double=attempt(2,false),triple=attempt(3,true)
  assert.deepEqual(double.rotations,[2])
  assert.equal(attempt(3,false).crashes,1)
  assert.ok(triple.airtime-double.airtime>.6)
  assert.equal(triple.landing,'perfect')
  assert.deepEqual(triple.rotations,[3])
  assert.ok(triple.gain>double.gain)
})

test('three distinct impulses can be chained in one jump without auto-firing',()=>{
  const p={...createRider({}),grounded:false,y:16,vx:12,nitro:100,angle:Math.PI/2}
  for(let i=0;i<30;i++)step(p,{nitro:true})
  assert.equal(p.nitro,70)
  step(p)
  p.angle=0
  step(p,{nitro:true})
  assert.equal(p.vx,17.2)
  step(p)
  step(p,{nitro:true})
  assert.equal(p.nitro,40)
  for(let i=0;i<12;i++)step(p)
  p.angle=-Math.PI/2
  const vy=p.vy
  step(p,{nitro:true})
  assert.ok(p.vy<vy-11)
  assert.equal(p.boostCount,3)
  assert.equal(p.nitro,10)
  assert.equal(p.grounded,false)
})

test('a full tank buys three extra flips with one upward ignition per turn',()=>{
  for(let taps=0;taps<=3;taps++){
    const p={...createRider({}),nitro:100}
    rideUntil(p,p=>!p.grounded)
    rideUntil(p,p=>p.grounded||p.crash,p=>({
      back:p.angle<2*Math.PI*(1+taps)-.5,
      nitro:p.boostCount<taps&&Math.sin(p.angle)>.97
    }))
    assert.equal(p.boostCount,taps)
    assert.equal(p.crashes,0)
    assert.equal(p.flips,1+taps)
  }
})

test('glacier gaps punish a short jump only on alpine and can be cleared with air nitro',()=>{
  for(const gap of crevasses){
    const x=(gap.start+gap.end)/2
    const short={...createRider({}),x,y:ground(x)+RADIUS,
      grounded:false,takeoff:gap.lip,checkpoint:Math.floor(gap.lip/90)*90,vy:-2}
    const other=structuredClone(short)
    step(other,{},'classic','canyon')
    assert.ok(other.grounded&&!other.crash)
    step(short)
    assert.equal(short.crashCause,'crevasse')
    rideUntil(short,p=>p.grounded)
    assert.equal(short.x,short.checkpoint)
  }
  for(const nitro of [false,true]){
    const p={...createRider({}),x:ramps[0].end-.1,vx:15,nitro:30}
    step(p,gas)
    step(p,{nitro})
    rideUntil(p,p=>p.grounded||p.crash)
    if(nitro)assert.ok(p.grounded&&p.x>crevasses[0].end)
    else assert.equal(p.crashCause,'crevasse')
  }
})

test('air nitro respects the brake, fuel, speed cap and forward-only course',()=>{
  for(const [nitro,brake] of [[29,false],[30,true]]){
    const p={...createRider({}),grounded:false,y:10,vx:10,nitro,angle:Math.PI/2}
    const control=structuredClone(p)
    step(p,{nitro:true,brake})
    step(control,{brake})
    assert.deepEqual(p,control)
  }
  for(const [vx,angle,expected] of [[31,0,32],[2,Math.PI,0]]){
    const p={...createRider({}),grounded:false,y:10,vx,nitro:30,angle}
    step(p,{nitro:true})
    assert.equal(p.vx,expected)
  }
})

test('boost immediately before, at and after takeoff affects only subsequent movement',()=>{
  const landings=[]
  for(const offset of [-1,0,1]){
    const p={...createRider({}),nitro:30}
    for(let tick=1;tick<=300&&!p.landedAt;tick++){
      step(p,{gas:true,nitro:tick===149+offset})
      if(tick===149){
        assert.ok(!p.grounded)
        assert.equal(p.nitro,offset===1?30:0)
      }
    }
    assert.ok(p.landedAt&&p.grounded&&!p.crashes)
    assert.equal(p.nitro,0)
    landings.push(p.x)
  }
  // Only the airborne ignition adds height over the ford.
  assert.deepEqual(landings.map(x=>+x.toFixed(2)),[69.37,68.53,83.32])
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
    assert.equal(easy.crashes+medium.crashes+hard.crashes,0,id)
    assert.ok(easy.finish-hard.finish<25)
    assert.ok(compare(hard,medium)<0&&compare(medium,easy)<0)
    assert.ok(hard.flips>medium.flips&&medium.flips>easy.flips)
    assert.deepEqual(hard,run(id,2))
  }
})
