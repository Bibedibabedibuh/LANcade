import test from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {snesSession} from '../app/games/kart95/snes-core.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {raceFrame} from '../app/games/kart95/frame.mjs'
import {classicItems,tracks,GAS,FIRE,DRIFT,LEFT,RIGHT,BRAKE} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
test('Offline Classic ignores LAN extensions even with all packs installed',()=>{
  assert.equal(tracks.length,128)
  for(const settings of [{cc:3},{driver:8},{track:24},{second:0},{mode:'arena',track:0},{mode:'race'},{track:20},{seed:65536}])
    assert.throws(()=>snesSession(settings),RangeError)
  for(let track=0;track<24;track++){
    const arena=track>=20
    const {race:r}=snesSession({mode:arena?'arena':'trial',track,second:1,cc:0,mirror:true,laps:1,driftTurbo:true,enabled:0})
    assert.equal(r.players.length,arena?2:1)
    assert.equal(r.policy,undefined)
    assert.equal(r.end,null)
    assert.equal(r.settings.mirror,false)
    assert.equal(r.settings.driftTurbo,false)
    assert.equal(r.settings.laps,5)
    assert.equal(r.settings.enabled,classicItems)
    if(arena)assert.equal(r.players[1].balloons,3)
    else assert.equal(r.settings.cc,1)
  }
})
for(const options of [
  {mode:'cup',track:0,cc:0,driver:1},
  {mode:'cup',track:10,cc:2,driver:2,second:4},
  {mode:'trial',track:6,driver:7},
  {mode:'race',track:19,driver:3,second:5},
  {mode:'arena',track:20,driver:5,second:0}
])test('Offline and LAN Classic inputs, '+JSON.stringify(options),()=>{
  const session=snesSession({...options,seed:12345}),core=session.race
  const grid=core.players.map(({id,driver,name,profile,online,bot})=>({id,driver,name,profile,online,bot}))
  const lan=makeRace(grid,{...core.settings})
  lan.itemRandom.seed=core.itemRandom.seed
  lan.gpAttempts=session.attempts
  assert.ok(lan.policy.items)
  const humans=grid.filter(p=>p.bot==null)
  for(let i=0;i<1200;i++){
    const keys=humans.map((_,j)=>i<329?0:GAS|(i%182<52?(j?RIGHT:LEFT):i%182>135?(j?LEFT:RIGHT):0)|
        (i%182<73?DRIFT:0)|(i%71===0?FIRE:0)|(i%430>411?BRAKE:0))
    session.advance(...keys)
    step(lan,new Map(humans.map((p,j)=>[p.id,{keys:keys[j],tap:0}])))
    assert.equal(core.itemRandom.seed,lan.itemRandom.seed)
    const snapshot=r=>({...raceFrame(r),end:null})
    assert.deepEqual(snapshot(core),snapshot(lan),'simulation field '+i)
  }
})
