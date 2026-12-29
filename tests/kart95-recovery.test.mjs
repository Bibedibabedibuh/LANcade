import {test} from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step,advanceLap,botKeys} from '../app/games/kart95/race.mjs'
import {roomRules} from '../app/games/kart95/room-rules.mjs'
import {course,tracks,drive,GAS} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
const settings=roomRules(false).settings

function releaseCheck(road,p,label){
  const t=road.surface(p.x,p.y-(road.gba?0:road.mirror?-.4:.4))
  assert.ok(t<128&&(t<32||t>=64),label+' on '+t)
  assert.ok(Number.isFinite(p.x+p.y+p.s+p.dir),label)
  assert.equal(p.rescue,0,label)
  assert.ok(p.shield>0,label)
}

// Also exercise the fallback on enclosed courses with no natural drop.
// Start on the last tick of a reset and sample real course tiles.
test('Every course and arena: short reset has a driveable exit on both sides, including Mirror',()=>{
  for(const [track,art] of tracks.entries())for(const mirror of [false,true]){
    const road=course(track,mirror,art.arena?'arena':'race')
    for(const fraction of [.125,.375,.625,.875,.995])for(const side of [-12,12]){
      const s=road.length*fraction,pos=road.at(s,side)
      const p={...pos,s,side,mirror,heading:pos.dir,v:0,dx:0,dy:0,driver:0,profile:0,
        rescue:2,coins:5,gate:Math.ceil(fraction*4),lap:0,linePass:0,held:0}
      const label=[track,art.name,mirror,fraction,side].join(' ')
      drive(p,0,road,1)
      releaseCheck(road,p,label)
      for(let j=0;j<20;j++){
        drive(p,GAS,road,1)
        assert.ok(!p.water&&!p.rescue&&!p.impact,label+' blocked after '+j)
      }
      assert.equal(p.coins,3,label)
      assert.ok(p.v>0,label)
    }
  }
})

for(const mirror of [false,true]){
  const flip=mirror?-1:1
  // Real void, lava and off-map tiles. Drive the whole sequence through
  // the host, without injecting a landing target or shortening the timer.
  for(const [track,from,side,tile,cc=1] of [
    [53,3212,-19.2,32],[53,1,17.6,32],[57,10,-30.4,32],
    ...[0,1,2,3].map(cc=>[50,252,-28.8,38,cc]),
    [89,1,0,36],[90,268,-3.2,38],[91,572,-3.2,38]
  ])test('Recovery on '+tracks[track].name+' offset '+from+' mirror '+mirror+' class '+cc,()=>{
    const arena=tracks[track].arena
    const r=makeRace([{id:0,online:true,driver:0,profile:0}],{...settings,track,mirror,
      mode:arena?'arena':'race',laps:1,enabled:0,cc})
    const road=r.road,p=r.players[0],s=road.length-from
    const pos=road.at(s,side*flip)
    r.tick=1000
    Object.assign(p,pos,{s,heading:pos.dir,side:side*flip,gate:Math.ceil(s/road.length*4),linePass:0,coins:5})
    assert.equal(road.surface(p.x,p.y),tile)
    const input={keys:0},commands=new Map([[0,input]])
    const gate=p.gate
    step(r,commands)
    assert.ok(p.rescue)
    for(let j=0;p.rescue&&j<600;j++){
      step(r,commands)
      assert.deepEqual([p.finish,p.lap,p.gate,p.linePass,p.splits],[null,0,gate,0,[]])
    }
    releaseCheck(road,p,road.name)
    input.keys=GAS
    for(let j=0;j<32;j++){
      step(r,commands)
      assert.ok(!p.water&&!p.rescue&&!p.impact)
    }
    assert.equal(p.coins,3)
    if(track===53&&gate===1)assert.equal(p.finish,null,'no free lap just after the start')
    if(gate===4&&!arena){
      for(let j=0;p.finish==null&&j<1200;j++){
        input.keys=botKeys({...p,bot:2},r)
        step(r,commands)
      }
      assert.equal(p.lap,1)
      assert.equal(p.splits.length,1)
    }
  })

  test('Carry, release and reverse debt at the stripe, mirror '+mirror,()=>{
    const road=course(2,mirror)
    const [x,y,w]=road.art.finish,center=road.world((x+w/2)/8,y/8)
    const r={road,settings:{...settings,laps:1},tick:600}
    for(const state of [{rescue:32},{rescueCost:2},{crush:{hoist:{landed:false}}}]){
      const p={...center,...state,y:center.y-flip,s:road.length,gate:4,linePass:0,lap:0,splits:[],last:0}
      advanceLap(r,p,center.y+flip,p.s)
      assert.deepEqual([p.linePass,p.lap,p.splits],[0,0,[]])
      p.y=center.y+flip
      advanceLap(r,p,center.y-flip,p.s)
      assert.equal(p.linePass,0)
      p.gate=1
      advanceLap(r,p,center.y-flip,p.s)
      assert.equal(p.linePass,-1)
      p.y=center.y-flip
      advanceLap(r,p,center.y+flip,p.s)
      assert.deepEqual([p.linePass,p.lap,p.splits],[0,0,[]])
    }
  })
}

