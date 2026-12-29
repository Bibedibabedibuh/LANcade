import {test} from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step,botKeys} from '../app/games/kart95/race.mjs'
import {raceFrame} from '../app/games/kart95/frame.mjs'
import {raceTimeline} from '../app/public/kart95/prediction.js'
import {roomRules} from '../app/games/kart95/room-rules.mjs'
import {equip} from '../app/games/kart95/items.mjs'
import {collectLine} from '../app/games/kart95/coin-line.mjs'
import {allItems,FIRE,GAS} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())

test('LAN photo finish: both local views follow the same corrected winner and split',()=>{
  for(const track of [0,24])for(const mirror of [false,true])for(const lead of [-.35,0,.35]){
    const r=makeRace([0,1].map(id=>({id,driver:id,online:true,profile:0})),
      {...roomRules(false).settings,track,mirror,laps:1,enabled:0})
    r.tick=2300
    const [x,y,width]=r.road.art.finish,flip=mirror?-1:1,dir=-Math.PI/2*flip
    const views=[raceTimeline(),raceTimeline()]
    for(const [i,p] of r.players.entries()){
      const side=i?4:-4
      Object.assign(p,{x:(x+width/2-512)*.4+side,y:((y-512)*.4+5+(i?lead:0))*flip,
        s:r.road.length-5,side,dir,heading:dir,v:21,gate:4,linePass:0,coins:5})
    }
    const inputs=new Map([[0,{keys:GAS}],[1,{keys:GAS}]])
    for(let i=0;i<20&&r.players[0].duelAge==null;i++)step(r,inputs)
    const winner=lead<0?1:0
    const frame={...raceFrame(r),phase:'running',round:1,settings:r.settings}
    for(const [id,view] of views.entries()){
      view.accept(structuredClone(frame),0)
      const players=view.sample(50,r.road,id,GAS).players
      assert.deepEqual(players.map(p=>p.winnerDriver),[winner,winner])
      assert.equal(players[winner].rank,1)
      assert.equal(players[1-winner].finish-players[winner].finish,10)
      assert.equal(players[1-winner].splits[0]-players[winner].splits[0],10)
    }
  }
})

test('Close pack: nearest readable label wins, HUD keeps countdown and chat clear',async()=>{
  const {placeKartLabels,rankInset,compactInfoY}=await import('../app/public/kart95/action-feedback.js')
  const entry=(u,z,name)=>({kind:'kart',u,v:140,z,scale:6,o:{name}})
  const far=entry(210,24,'Further'),near=entry(211,15,'Nearer'),other=entry(280,13,'Other')
  const me=entry(260,12,'Player'),off=entry(1,11,'Hidden')
  placeKartLabels([far,near,other,me,off],me.o,480,270)
  assert.equal(near.plate.name,'Neare')
  assert.equal(other.plate.name,'Other')
  for(const item of [far,me,off])assert.equal(item.plate,undefined)
  const behind=entry(210,30,'Back'),blocked=entry(210,15,'Front')
  behind.v=120
  placeKartLabels([behind,blocked],me.o,480,270)
  assert.equal(blocked.plate,undefined)
  assert.ok(compactInfoY>=72)
  for(const scale of [.8,1,1.25,2,4])assert.ok(rankInset(scale)*scale>=38)
})

function field(mirror=false){
  const seats=[0,1,2].map(id=>({id,driver:id,online:true,profile:0}))
  const r=makeRace(seats,{...roomRules(false).settings,track:2,laps:1,mirror,enabled:allItems,coinLine:true})
  r.tick=2300
  return r
}

for(const mirror of [false,true])test('Ghost Valley 1: a horn hit at the edge cannot finish a kart on the hook, mirror '+mirror,()=>{
  const r=field(mirror),[p,q]=r.players,flip=mirror?-1:1
  const speeds=[19.108,19.513,20.115]
  for(const [i,kart] of r.players.entries()){
    const s=r.road.length-46-i*4,side=11*flip-.395
    const a=r.road.at(s,side)
    Object.assign(kart,a,{heading:a.dir,v:speeds[i],s,side,gate:4,linePass:0,coins:8})
  }
  p.heading=p.dir+=.48*flip
  equip(q,15)
  let lifted=false,released=false
  for(let i=0;i<600&&p.finish==null;i++){
    const inputs=new Map(r.players.map(kart=>{
      const keys=i<16?GAS:botKeys({...kart,bot:1},{road:r.road,tick:r.tick,settings:r.settings})
      return [kart.id,{keys:keys|(!i&&kart===q?FIRE:0)}]
    }))
    step(r,inputs)
    if(!i)assert.equal(p.itemHit,2301)
    if(p.rescue){
      lifted=true
      assert.equal(p.finish,null,'finish credited during recovery at tick '+r.tick)
      assert.deepEqual([p.gate,p.lap,p.linePass,p.splits],[4,0,0,[]])
    }else if(lifted&&!released){
      released=true
      assert.ok(p.y*flip>(r.road.art.finish[1]-512)*.4)
      assert.ok(r.road.surface(p.x,p.y)>=64&&r.road.surface(p.x,p.y)<128)
    }
  }
  assert.ok(released&&p.finish>0)
  assert.deepEqual([p.gate,p.linePass,p.lap,p.splits.length],[5,1,1,1])
  assert.deepEqual(r.players.map(k=>k.rank).sort(),[1,2,3])
})

test('Outer line cannot give a coin or turbo while disconnected, submerged or crushed',()=>{
  const r=field(),p=r.players[0]
  Object.assign(p,r.line.coins[2],{s:r.line.s,lineLap:0,lineMask:3,coins:12})
  for(const patch of [{online:false},{water:2},{waterExit:3},{crush:{}},{rescue:1},{spin:1},{finish:4},{air:1}]){
    const blocked={...p,...patch}
    collectLine({...r,players:[blocked]})
    assert.deepEqual([blocked.coins,blocked.lineMask,blocked.turbo],[12,3,0],JSON.stringify(patch))
  }
  collectLine(r)
  collectLine(r)
  assert.deepEqual([p.coins,p.lineMask,p.turbo],[13,7,30])
})
