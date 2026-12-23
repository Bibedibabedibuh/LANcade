import {test} from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {equip,interact,hit} from '../app/games/kart95/items.mjs'
import {drive,driverClass,GAS,DRIFT,LEFT,RIGHT,FIRE,updateDrift} from '../app/public/kart95/track.js'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
function field(track,mirror){
  return makeRace([{id:0,driver:0,profile:0,online:true}],{track,cc:1,mode:'race',enabled:1,laps:1,mirror})
}
const durations=[0,30,90,150]
const tier=points=>points>=828?3:points>=542?2:points>=256?1:0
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
        if(![52,109,166].some(t=>Math.abs(n-t)<=1))continue
        const level=tier(n*5)
        assert.equal(p.spark,level)
        const released={...p}
        drive(released,GAS,road,cc)
        assert.equal(released.turbo,durations[level])
        assert.equal(released.turboLevel,level)
        assert.ok(!released.spark&&!released.charge&&!released.drift)
        assert.equal(p.charge,Math.min(828,n*5))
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
      assert.equal(n,[0,78,221,364][level])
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
