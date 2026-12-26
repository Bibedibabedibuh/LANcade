import {test} from 'node:test'
import {crc32} from 'node:zlib'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {equip,interact,hit} from '../app/games/kart95/items.mjs'
import {cameraPose,speedCamera} from '../app/public/kart95/camera.js'
import {raceTimeline} from '../app/public/kart95/prediction.js'
import {drive,driverClass,GAS,DRIFT,LEFT,RIGHT,FIRE,updateDrift} from '../app/public/kart95/track.js'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
function field(track,mirror){
  return makeRace([{id:0,driver:0,profile:0,online:true}],{track,cc:1,mode:'race',enabled:1,laps:1,mirror})
}
const durations=[0,30,90,150]
const tier=points=>points>=660?3:points>=450?2:points>=256?1:0
for(const track of [0,24])for(const mirror of [false,true]){
  const label=track+' mirror '+mirror
  test('Release before, on and after each turbo threshold '+label,()=>{
    const r=field(track,mirror),road={...r.road,surface:()=>64}
    for(let driver=0;driver<8;driver++)for(let cc=0;cc<4;cc++)for(const turn of [LEFT,RIGHT]){
      const keys=GAS|DRIFT|turn
      const p={...r.players[0],driver,profile:driverClass[driver],v:24,coins:5}
      const original={...p,driftTurbo:false}
      for(let i=0;i<19;i++){
        drive(p,keys,road,cc)
        drive(original,keys,road,cc)
        for(const k of ['x','y','dir','v','air','hopZ','rack','slide','lean'])assert.equal(p[k],original[k],k+' '+i)
        assert.equal(p.charge,0)
      }
      for(let n=1;n<=167;n++){
        drive(p,keys,road,cc)
        if(![52,90,132].some(t=>Math.abs(n-t)<=1))continue
        const level=tier(n*5)
        assert.equal(p.spark,level)
        const released={...p}
        drive(released,GAS,road,cc)
        assert.equal(released.turbo,durations[level])
        assert.equal(released.turboLevel,level)
        assert.ok(!released.spark&&!released.charge&&!released.drift)
        assert.equal(p.charge,Math.min(660,n*5))
      }
    }
  })
  test('Countersteering, interruption and mushroom overlap '+label,()=>{
    const r=field(track,mirror),road={...r.road,surface:()=>64}
    for(const level of [1,2,3]){
      const p={...r.players[0],v:25,coins:5}
      for(let i=0;i<39;i++)drive(p,GAS|DRIFT|LEFT,road,1)
      assert.equal(p.charge,100)
      let n=0
      while(p.spark<level&&n++<400)drive(p,GAS|DRIFT|RIGHT,road,1)
      assert.equal(n,[0,78,175,280][level])
      const interrupted={...p}
      assert.ok(hit(interrupted))
      assert.ok(!interrupted.spark&&!interrupted.charge&&!interrupted.turbo)
      equip(p,1)
      interact(r,p,FIRE,false)
      drive(p,GAS,road,1)
      assert.equal(p.turbo,durations[level])
      assert.equal(p.boost,31)
      for(let i=1;i<=durations[level];i++){
        drive(p,GAS,road,1)
        assert.equal(p.boost,Math.max(0,31-i))
        assert.equal(p.turbo,durations[level]-i)
      }
      assert.equal(p.turboLevel,0)
    }
  })
}
test('Drift direction stays fixed while steering adjusts radius and charge',()=>{
  for(const mirror of [false,true])for(const turn of [LEFT,RIGHT]){
    const r=field(0,mirror),road={...r.road,surface:()=>64}
    const sign=turn===LEFT?-1:1,opposite=turn===LEFT?RIGHT:LEFT
    const p={...r.players[0],v:24}
    for(let i=0;i<60;i++)drive(p,GAS|DRIFT|turn,road,1)
    const arcs=[opposite,0,turn].map(key=>{
      const q=structuredClone(p)
      for(let i=0;i<36;i++){
        drive(q,GAS|DRIFT|key,road,1)
        assert.equal(q.driftDir,sign)
        assert.ok(q.rack*sign>0&&q.slide*sign<0&&q.lean*sign<0)
      }
      assert.equal(q.charge-p.charge,36*(key===turn?5:2))
      return (q.dir-p.dir)*sign
    })
    assert.ok(0<arcs[0]&&arcs[0]<arcs[1]&&arcs[1]<arcs[2],arcs.join())
  }
})
test('Steering changes ease in and out during a drift, even across a direct reversal',()=>{
  for(const mirror of [false,true])for(const turn of [LEFT,RIGHT]){
    const r=field(0,mirror),road={...r.road,surface:()=>64}
    const p={...r.players[0],v:24},opposite=turn===LEFT?RIGHT:LEFT
    for(let i=0;i<80;i++)drive(p,GAS|DRIFT|turn,road,1)
    let heading=p.heading,yaw=cameraPose(p,mirror).yaw,rate,pan
    for(const key of [turn,0,opposite,turn,opposite,0,turn]){
      const oldRack=p.rack
      for(let i=0;i<50;i++){
        drive(p,GAS|DRIFT|key,road,1)
        const camera=cameraPose(p,mirror).yaw
        const nextRate=p.heading-heading,nextPan=camera-yaw
        if(rate!=null){
          assert.ok(Math.abs(nextRate-rate)<.01,'travel direction changes smoothly')
          assert.ok(Math.abs(nextPan-pan)<.003,'camera follows smoothly')
        }
        if(!i&&key!==turn)assert.notEqual(p.rack,oldRack,'first step responds')
        heading=p.heading;yaw=camera;rate=nextRate;pan=nextPan
      }
      assert.equal(p.driftBend,key===turn?0:key===opposite?1024:512)
      assert.equal(Math.abs(p.slide),key===turn?8192:key===opposite?4096:6144)
    }
  }
})
test('Mid-transition prediction and release agree with the host without delaying the turbo',()=>{
  const r=field(0,false),road={...r.road,surface:()=>64},p={...r.players[0],v:24}
  for(let i=0;i<80;i++)drive(p,GAS|DRIFT|RIGHT,road,1)
  for(let i=0;i<4;i++)drive(p,GAS|DRIFT|LEFT,road,1)
  assert.ok(p.driftBend>0&&p.driftBend<1024)
  for(const keys of [GAS|DRIFT|RIGHT,GAS|LEFT]){
    const timeline=raceTimeline(),host=structuredClone(p)
    timeline.accept({phase:'running',settings:r.settings,tick:84,round:1,players:[p]},0)
    const predicted=timeline.sample(100,road,p.id,keys).players[0]
    for(let i=0;i<6;i++)drive(host,keys,road,1)
    for(const k of ['dir','heading','rack','slide','lean','driftInput','driftBend','turbo','faceOffset'])assert.equal(predicted[k],host[k],k)
    if(!(keys&DRIFT)){
      assert.equal(host.turbo,25)
      assert.equal(host.driftBend,undefined)
      assert.equal(host.driftInput,undefined)
    }
  }
})
test('Releasing the button returns slip, body and steering to the native surface rules',()=>{
  for(const mirror of [false,true])for(const turn of [LEFT,RIGHT])for(const tile of [64,78]){
    const r=field(0,mirror),road={...r.road,surface:()=>tile}
    const p={...r.players[0],v:24}
    for(let i=0;i<71;i++)drive(p,GAS|DRIFT|turn,road,1)
    for(const key of [0,turn,turn===LEFT?RIGHT:LEFT]){
      const q={...p,charge:0,spark:0},base={...q,drift:false,driftDir:0,driftTurbo:false,snesReady:false}
      for(let i=0;i<90;i++){
        drive(q,GAS|key,road,1)
        drive(base,GAS|key,road,1)
        assert.ok(!q.drift&&!q.charge&&!q.spark&&!q.turbo)
        for(const k of ['dir','heading','rack','slide','lean','faceOffset','skid'])
          assert.equal(q[k],base[k],k)
        if(i===12&&!key)assert.ok(Math.abs(q.slide)>0,'inertia beyond the old 12-frame cut-off')
      }
    }
  }
})
// US Time Trial, Mario Circuit 1. One CRC per 154-frame run of the
// input sequence below, captured from the unmodified cartridge.
// WRAM $1018,$101C unsigned, $10A4,$10A2,$102A,$10A8,$10AA,$10B2 signed.
// Each row covers L then R, regular corner then jump, neutral/hold/opposite.
test('Kart angles and whole-pixel coordinates match 48 SNES corner exits',()=>{
  const reference=[
    'a01ad4b8 a0005efd 10af435e b9407a64 3d2340ed eecc6601 caa63f35 504c7a56 21331300 af0bd56c 911ffed1 58759e57',
    'fc3c10e0 e9c6014 b69512fc 455df0c0 4e7eb4b4 a29029a2 76da8fee 867e958b 4c43f757 8eec1743 c3ac7612 564135c6',
    '1c35cc0e f2aee917 94298231 f2245922 af329975 1fe8a59a 2d43e0fe 7bd76750 38fbda52 34190ce4 5e301d89 984607a5',
    '3ecdffba 84ad6582 acde473 e0544201 743167e fcd271e9 f7becc16 ad6a2d53 389f53dd cf84d2e7 8d9e168e 756a9fa3'
  ].join(' ').split(' ')
  const pos=x=>Math.floor(x/.4+512+1e-8)
  const angle=a=>Math.round((a+Math.PI/2)*32768/Math.PI)<<16>>16
  for(let driver=0;driver<4;driver++)for(const turn of [LEFT,RIGHT])for(const jump of [0,DRIFT]){
    for(const exit of [0,turn,turn===LEFT?RIGHT:LEFT]){
      const r=makeRace([{id:0,driver,profile:driverClass[driver],online:true}],
        {mode:'trial',track:0,cc:1,laps:5,enabled:0,driftTurbo:true})
      r.tick=0
      const p=r.players[0],frames=[]
      for(const [ticks,keys] of [[80,GAS],[32,GAS|turn|jump],[42,GAS|exit]]){
        const pad=new Map([[0,{keys}]])
        for(let i=0;i<ticks;i++){
          step(r,pad)
          frames.push([pos(p.x),pos(p.y),angle(p.dir),angle(p.heading),
            angle(p.dir+(p.faceOffset||0)*Math.PI/32768),p.slide||0,p.lean||0,p.rack])
        }
      }
      assert.equal(crc32(JSON.stringify(frames)).toString(16),reference.shift(),
        JSON.stringify({driver,turn,jump,exit}))
    }
  }
})
// US Time Trial, Mario Circuit 1. WRAM $10A8, $10AA and $10B2.
// Sample after 80 B, 32 B+right+R, then 12 B without direction.
test('SNES recovery retains independent angles after twelve neutral frames',()=>{
  for(const [driver,expected] of [[0, [-7040, -7296, 1472]], [1, [-6272, -6592, 1280]], [2, [0, 0, 1120]], [3, [-7040, -7296, 1024]]]){
    const r=makeRace([{id:0,driver,profile:driverClass[driver],online:true}],
      {mode:'trial',track:0,cc:1,laps:5,enabled:0,driftTurbo:true})
    r.tick=0
    for(const [n,keys] of [[80,GAS],[32,GAS|RIGHT|DRIFT],[12,GAS]])
      for(let i=0;i<n;i++)step(r,new Map([[0,{keys}]]))
    const p=r.players[0]
    assert.deepEqual([p.slide||0,p.lean||0,p.rack],expected)
  }
})
test('Speed zoom eases into and out of overlapping boosts independently of refresh rate',()=>{
  const results=[]
  for(const dt of [2,1,.5]){
    const view=speedCamera(),p={v:26}
    const draw=()=>view.sample(p,'deluxe',true,dt)
    for(let i=0;i<120/dt;i++)draw()
    const base=draw()
    for(const type of ['turbo','boost','draftBoost','snesBoost','rocket']){
      p[type]=1
      let previous=base
      for(let i=0;i<60/dt;i++){
        const value=draw()
        assert.ok(value>=previous&&value<=base+.210001)
        if(!i)assert.ok(value-base<.0083*dt*dt)
        if((i+1)*dt===18)assert.ok(value-base>.20)
        previous=value
      }
      p.boost=1
      p[type]=0
      if(type!=='boost')assert.ok(Math.abs(draw()-previous)<.00001)
      p.boost=0
      const start=previous,points=[]
      for(let i=1;i<=120/dt;i++){
        const value=draw()
        assert.ok(value<=previous+.000001&&value>=base-.000001)
        if(i===1)assert.ok(start-value<.0024*dt*dt)
        if(i*dt===36)assert.ok(value-base<.007)
        if(i*dt===10)points.push(value)
        previous=value
      }
      results.push(points[0])
    }
    assert.equal(view.sample(p,'classic',true,1),0)
    assert.equal(view.sample(p,'deluxe',false,1),0)
  }
  assert.ok(Math.max(...results)-Math.min(...results)<.00001)
})
test('A custom room can disable turbo rewards independently of drift controls',()=>{
  for(const preset of ['custom','snes']){
    const {road,players:[p]}=makeRace([{id:0,driver:0,profile:0,online:true}],
      {track:0,cc:1,mode:'race',enabled:1,laps:1,preset,driftTurbo:false})
    const flat={...road,surface:()=>64}
    p.v=24
    for(let i=0;i<71;i++)drive(p,GAS|DRIFT|RIGHT,flat,1)
    assert.equal(p.drift,preset==='custom')
    assert.ok(!p.spark&&!p.charge)
    for(let i=0;i<14;i++)drive(p,GAS|RIGHT,flat,1)
    assert.ok(!p.turbo&&!p.drift)
    assert.ok(p.slide<0,'continued steering still works after release')
  }
})
test('Locked controls cannot start a second drift or release stored charge',()=>{
  for(const key of ['impact','shellWait','bananaWait','trapLock']){
    const p={v:24,turn:1,charge:260,drift:true,driftDir:1,spark:1,[key]:5}
    updateDrift(p,GAS|DRIFT|RIGHT,1)
    assert.equal(p.charge,0,key)
    updateDrift(p,GAS,0)
    assert.equal(p.turbo,0,key)
  }
})
test('Ramp descent and water skips do not count as grounded charge frames',()=>{
  for(const state of [{rampZ:50,rampV:-200},{skipV:100,hopZ:200}]){
    const p={v:24,turn:1,charge:255,drift:true,driftDir:1,spark:0,...state}
    updateDrift(p,GAS|DRIFT|RIGHT,1)
    assert.equal(p.charge,255)
    assert.equal(p.spark,0)
  }
})
test('No added charge through a full ramp or low bump until the first grounded step',()=>{
  for(const track of [0,24])for(const mirror of [false,true])for(const tile of [16,18,28]){
    const r=field(track,mirror),p=r.players[0]
    const keys=DRIFT|GAS|RIGHT
    let current=tile
    const road={...r.road,surface:()=>current}
    Object.assign(p,{v:23,force:0,held:keys,charge:245,drift:true,driftDir:1})
    drive(p,keys,road,1)
    assert.ok(p.air>1)
    assert.equal(p.charge,250)
    current=64
    for(let i=0;i<80&&p.air;i++){
      drive(p,keys,road,1)
      assert.equal(p.charge,250)
      assert.equal(p.spark,0)
    }
    assert.ok(!p.air&&!p.lowRamp&&!p.rampZ)
    drive(p,keys,road,1)
    assert.equal(p.charge,255)
    drive(p,keys,road,1)
    assert.equal(p.spark,1)
  }
})
test('Steering locks ignore held shoulder while the kart is still moving',()=>{
  for(const track of [0,24])for(const mirror of [false,true])for(const lock of ['shellWait','bananaWait','trapLock']){
    const r=field(track,mirror),p=r.players[0]
    const road={...r.road,surface:()=>64}
    Object.assign(p,{[lock]:5,v:25,dx:0,dy:0,force:0,slide:0,lean:0,held:DRIFT})
    for(let i=0;i<5;i++){
      drive(p,GAS|DRIFT|LEFT,road,1)
      assert.ok(!p.drift&&!p.charge&&!p.spark&&!p.turbo)
    }
    assert.equal(p[lock],0)
  }
})
test('Time trial finish clears charged and active turbo on the crossing step',()=>{
  for(const track of [0,24])for(const mirror of [false,true]){
    const r=makeRace([{id:0,driver:0,profile:0,online:true}],{track,mode:'trial',cc:1,laps:1,mirror})
    const p=r.players[0],flip=mirror?-1:1
    r.tick=500
    const [left,y,width]=r.road.art.finish
    Object.assign(p,{x:(left+width/2-512)*.4,y:(y-512+.125)*.4*flip,dx:0,dy:-800*flip,
      v:24,force:0,gate:4,linePass:0,drift:true,driftDir:1,charge:260,spark:1,turbo:24,turboLevel:3})
    step(r,new Map())
    assert.ok(p.finish)
    for(const k of ['charge','driftDir','spark','turbo','turboLevel'])assert.equal(p[k],0,k)
    assert.equal(p.drift,false)
  }
})
