import {test} from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {GAS,DRIFT,course,displayTime,driverClass} from '../app/public/kart95/track.js'
import {raceTimeline} from '../app/public/kart95/prediction.js'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
function record(track,mirror,holdAtRelease=false){
  const settings={mode:'race',track,cc:1,laps:1,enabled:0,mirror}
  const seats=Array.from({length:12},(_,driver)=>({driver,id:driver,profile:driverClass[driver],online:true}))
  const r=makeRace(seats,settings),frames=[]
  const input={keys:0},commands=new Map([[0,input]])
  let releaseTick=Infinity
  while(r.tick<1200){
    if(holdAtRelease&&r.players[0].rescue===2)releaseTick=r.tick
    input.keys=r.tick<0?0:GAS|(r.tick>=90&&r.tick<97?DRIFT:0)
    if(r.tick>=releaseTick)input.keys|=DRIFT
    step(r,commands)
    if(r.tick>=0)frames.push({round:1,phase:'running',settings,tick:r.tick,players:JSON.parse(JSON.stringify(r.players))})
    if(holdAtRelease?r.tick>=releaseTick+12:r.players[0].rescue>0&&r.players[0].rescue<4)break
  }
  return frames
}
for(const track of [2,26])for(const mirror of [false,true])test('held drift during Lakitu release '+track+' mirror '+mirror,()=>{
  const frames=record(track,mirror,true),road=course(track,mirror,'race')
  const start=frames.find(s=>s.players[0].rescue===2)
  assert.ok(start)
  for(const s of frames.slice(start.tick,start.tick+7)){
    const timeline=raceTimeline(),before=structuredClone(s)
    timeline.accept(s,0)
    for(let n=1;n<=6;n++){
      const sample=t=>timeline.sample(t*1000/60,road,0,GAS|DRIFT).players[0]
      sample(n-.5)
      const p=sample(n),actual=frames[s.tick+n].players[0]
      assert.deepEqual(sample(n),p)
      for(const field of ['x','y','v','air','hopping','hopZ','rescue','rescueZ','exitLift','lakituExit','rescueShield'])
        assert.equal(p[field],actual[field],field+' at '+s.tick+' + '+n)
    }
    assert.deepEqual(s,before)
  }
})
for(const track of [2,26])for(const mirror of [false,true])test('prediction and correction '+track+' mirror '+mirror,()=>{
  const frames=record(track,mirror)
  const jump=frames.find(s=>s.players[0].hopping&&s.players[0].air===13)
  const rescue=frames.find(s=>s.players[0].rescue>20)
  assert.ok(jump&&rescue)
  const road=course(track,mirror,'race')
  for(const s of [frames[60],jump,rescue,frames[rescue.tick+60]]){
    const timeline=raceTimeline(),before=structuredClone(s)
    timeline.accept(s,0)
    const keys=s===jump?GAS|DRIFT:GAS
    for(const n of [1,2,3,6]){
      const {players,signalTick}=timeline.sample(n*1000/60,road,0,keys)
      const p=players[0],actual=frames[s.tick+n].players[0]
      assert.equal(signalTick,s.tick+n)
      for(const field of ['x','y','air','rescue','rescueZ','coins','rank','lap','item','spin'])
        assert.equal(p[field],actual[field],field+' at '+s.tick+' + '+n)
    }
    assert.deepEqual(s,before)
  }

  // Same server stream at three display refresh rates. Simulate 90 ms
  // delay, a connection update at the same tick and a 150 ms outage.
  function replay(hz){
    const timeline=raceTimeline(),samples=[]
    const packets=[[0,60],[90,63],[95,63],[100,66],[150,69],[300,78],[310,81]]
    let last=-Infinity
    for(let i=0;i<=hz;i++){
      const now=i*1000/hz
      while(packets.length&&packets[0][0]<=now){
        const [at,n]=packets.shift()
        timeline.accept(frames[n],at)
      }
      const {players,signalTick}=timeline.sample(now,road,0,GAS)
      const time=displayTime(signalTick)
      assert.ok(time>=last)
      last=time
      const watch=timeline.sample(now,road,null,0)
      assert.equal(watch.signalTick,signalTick)
      if(i%(hz/6)===0)samples.push([time,players[0].x,players[0].y,watch.players[0].x,watch.players[0].y])
    }
    assert.equal(timeline.sample(2000,road,0,GAS).signalTick,87)
    timeline.accept({...frames[0],round:2,tick:-180},2000)
    assert.equal(timeline.sample(2000,road,0,GAS).signalTick,-180)
    return samples
  }
  const baseline=replay(60)
  for(const rate of [30,144])assert.deepEqual(replay(rate),baseline)
})
for(const track of [0,24])for(const mirror of [false,true])test('rebound after late input correction '+track+' mirror '+mirror,()=>{
  const frames=record(track,mirror)
  const hit=frames.find(s=>s.players[0].impact)
  assert.ok(hit)
  const timeline=raceTimeline(),road=course(track,mirror,'race')
  const before=frames[hit.tick-3]
  timeline.accept(before,0)
  const unexpected=timeline.sample(100,road,0,GAS|DRIFT)
  assert.ok(unexpected.players[0].hopping)
  timeline.accept(hit,100)
  const confirmed=structuredClone(hit)
  for(const ms of [100,110,120,145,150]){
    const {players,signalTick}=timeline.sample(ms,road,0,GAS)
    const actual=frames[signalTick].players[0]
    assert.equal(signalTick,hit.tick+3)
    for(const key of ['x','y','v','impact','hopping','coins','rank','lap','item'])
      assert.equal(players[0][key],actual[key],key+' after impact')
    assert.deepEqual(timeline.sample(ms,road,0,GAS).players,players)
  }
  assert.deepEqual(hit,confirmed)
  timeline.accept(frames[hit.tick+6],150)
  assert.deepEqual(timeline.sample(150,road,0,GAS).players[0],frames[hit.tick+6].players[0])
})

test('wire precision, HUD jitter and same-step updates',()=>{
  const frames=record(2,false)
  const wire=s=>JSON.parse(JSON.stringify(s,(_,v)=>typeof v==='number'&&!Number.isInteger(v)?Math.round(v*10000)/10000:v))
  const road=course(2,false,'race'),timeline=raceTimeline()
  const at=(now,keys=GAS)=>timeline.sample(now,road,0,keys)
  timeline.accept(wire(frames[60]),0)
  const prior=at(89)
  timeline.accept(wire(frames[63]),90)
  assert.equal(prior.signalTick,65)
  assert.equal(at(90).signalTick,65)
  assert.equal(displayTime(prior.signalTick)*10-displayTime(63)*10,332)
  const same=wire(frames[63])
  same.players[10].online=false
  timeline.accept(same,95)
  assert.equal(at(95).players[10].online,false)
  assert.equal(at(95).signalTick,65)
  timeline.accept(wire(frames[66]),100)
  assert.equal(at(100).signalTick,66)
  const impact=frames.find(s=>s.players[0].impact)
  timeline.accept(wire(frames[impact.tick-3]),200)
  assert.ok(at(300,GAS|DRIFT).players[0].hopping)
  timeline.accept(wire(impact),300)
  for(const ms of [300,350,400]){
    const {players,signalTick}=at(ms)
    const actual=frames[signalTick].players[0],local=players[0]
    assert.equal(local.impact,actual.impact)
    assert.equal(local.coins,actual.coins)
    assert.ok(Math.hypot(local.x-actual.x,local.y-actual.y)<.000071)
  }
})
