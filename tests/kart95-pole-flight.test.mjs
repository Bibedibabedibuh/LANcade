import test from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {raceFrame} from '../app/games/kart95/frame.mjs'
import {circuitContact} from '../app/games/kart95/circuit-actors.mjs'
import {strikePole,restorePoles} from '../app/games/kart95/pole-flight.mjs'
import {poleFlight} from '../app/public/kart95/pole-flight.js'
import {packs,course} from '../app/public/kart95/track.js'
import {mixer} from './kart95-audio-mixer.mjs'

installPacks('app/kart95-packs',new Map())
function race(track,mirror=false){
  const r=makeRace([{id:1,driver:0,profile:0,online:true}],{track,mirror,mode:'race',cc:1,laps:3,preset:'custom',enabled:0})
  r.tick=100
  Object.assign(r.players[0],{star:150,coins:7,shield:0})
  return r
}
test('Crash_pole halves the signed vector once, never the motor or inventory',()=>{
  for(const pack of [0,24])for(const mirror of [false,true])for(const i of [0,1,3,5,7,10,12,19]){
    const r=race(pack+i,mirror),p=r.players[0],flip=mirror?-1:1
    const type=r.road.art.objectType
    const o=r.road.obstacles[0]
    if(r.moles)Object.assign(r.moles.slots[0],{z:700,state:4})
    if(r.stones)r.stones[0].z=0
    if(r.fish)r.swimmers={0:[{...o,lift:1,poleIndex:0}]}
    Object.assign(p,o,{dx:-325,dy:311*flip,v:20})
    strikePole(r,p)
    const e=r.road.actorEvents?.[0]
    assert.ok(e,r.road.art.name)
    assert.equal(e.duration,[0,2,6].includes(type)?32:48)
    assert.equal(e.side,flip)
    strikePole(r,p)
    assert.deepEqual([p.dx,p.dy,p.v,p.coins,p.spin,p.star],[-163,155*flip,20,7,0,150])
    assert.equal(poleFlight(e,99),undefined)
    assert.equal(poleFlight(e,100).flip,false)
    assert.equal(poleFlight(e,115).flip,true)
    assert.equal(poleFlight(e,100+e.duration-1),undefined)
  }
})
test('Only the struck slot disappears. An arriving driver sees the same removal until the area clears',()=>{
  const r=race(0),p=r.players[0]
  Object.assign(p,r.road.obstacles[0])
  step(r,new Map())
  const frame=JSON.parse(JSON.stringify(raceFrame(r)))
  assert.equal(frame.actorEvents[0].tick,r.tick)
  assert.equal(p.poleSound,'shell')
  assert.equal(p.poleTick,r.tick)
  const other={...p,n:2,star:0,poleUntil:0,poleTick:undefined}
  r.players=[other]
  step(r,new Map())
  assert.ok(!other.bump&&!other.pipeHit)
  r.tick+=60
  restorePoles(r)
  assert.ok(r.road.actorEvents[0])
  other.x+=120
  restorePoles(r)
  assert.ok(!r.road.actorEvents[0]&&frame.actorEvents[0])
  assert.ok(!race(0).road.actorEvents)
})
test('A star passes beneath a raised stone and cannot launch a submerged mole or a wall',()=>{
  for(const [track,z] of [[3,1024],[19,256],[7,0]]){
    const r=race(track),p=r.players[0]
    Object.assign(p,r.road.obstacles[0])
    const slots=r.stones??r.moles.slots
    slots[0].z=z
    strikePole(r,p)
    assert.ok(!p.poleTick)
  }
  const r=race(0),p=r.players[0]
  Object.assign(p,r.road.obstacles[0],{hopZ:1024})
  strikePole(r,p)
  assert.ok(!p.poleTick)
})
test('Super Circuit protected contacts use impact positions, sine or ballistic flight and no kart damage',()=>{
  for(const mirror of [false,true])for(const [track,type] of [[49,128],[51,129],[51,130],[62,138]]){
    const r=race(track,mirror),p=r.players[0]
    const o=r.road.propsAt(5).find(a=>a.type===type&&a.solid&&
      (type!==138||r.road.surface(a.x,a.y)===42))
    assert.ok(o,String(type))
    r.tick=4
    Object.assign(p,{x:o.x,y:o.y})
    // The bubble is over lava. Approach low on a jump so the floor
    // doesn't trigger rescue before the actor collision is evaluated.
    if(type===130)Object.assign(p,{rampZ:640,rampV:50,launch:8,air:8})
    step(r,new Map())
    const frame=JSON.parse(JSON.stringify(raceFrame(r)))
    const event=frame.actorEvents[o.index]
    assert.equal(event?.kind,'knock',String(type))
    assert.ok(!p.spin&&!p.grabTicks&&!p.crush&&!p.bump)
    assert.equal(p.coins,7)
    const road=course(track,mirror)
    const at=t=>road.propsAt(t+5,frame.actorEvents).find(a=>a.index===o.index)
    assert.equal(at(0).x,o.x)
    assert.ok(!at(5).solid&&at(5).lift>0)
    if(type===128)assert.ok(at(16).flipY&&at(16).lift===4.8)
    if(type===129)assert.equal(at(1).lift,.9)
    assert.equal(at(40),undefined)
  }
})
test('GBA stars knock out eligible actors, leave scenery and falling hazards alone and damage snowmen in two stages',()=>{
  for(const mirror of [false,true]){
    const seen=new Set()
    for(let track=48;track<68;track++){
      const r=race(track,mirror),p=r.players[0]
      for(const tick of [5,55,63,120,155,268]){
        r.tick=tick
        for(const o of r.road.propsAt(tick,{})){
          if(seen.has(o.type)||!(o.solid||o.trigger||o.repel))continue
          seen.add(o.type)
          Object.assign(p,{x:o.x,y:o.y,dx:512,dy:0})
          circuitContact(r,p,[o])
          const event=r.road.actorEvents[o.index]
          if([132,143,151,162].includes(o.type)){
            assert.equal(event,undefined)
          }else if(o.type===146){
            assert.equal(event.kind,'crack')
            r.tick+=36
            circuitContact(r,p,[r.road.propsAt(r.tick).find(q=>q.index===o.index)])
            assert.equal(r.road.actorEvents[o.index].kind,'break')
            r.tick=tick
          }else{
            assert.equal(event.kind,'knock')
            const pose=r.road.propsAt(tick+6).find(q=>q.index===o.index)
            assert.ok(pose&&!pose.solid&&pose.lift>0,'flight '+o.type)
            if(o.type===129)assert.ok(Math.abs(pose.x-o.x-7.2)<1e-8)
            assert.ok(!r.road.propsAt(tick+60).some(q=>q.index===o.index))
          }
          assert.equal(p.dx,512)
          assert.equal(p.coins,7)
        }
      }
    }
    assert.deepEqual([...seen].sort((a,b)=>a-b),[3,6,8,10,12,128,129,130,132,134,135,138,142,143,146,151,152,156,160,161,162,163])
  }
})
test('Star hit cues survive skipped snapshots and do not replay',async()=>{
  const r=race(0),p=r.players[0],{send,events}=mixer(packs[0].audio)
  for(const tick of [100,103,106,109,112,115]){
    const state={settings:r.settings,phase:'running',round:1,tick,players:[]}
    if(tick>=103)Object.assign(p,{poleTick:101,poleSound:'shell'})
    if(tick>=109)state.players.push({...p,n:2,poleTick:108,poleSound:'shellhit'})
    await send(state,{...p})
  }
  assert.deepEqual(events.filter(e=>['shell','shellhit'].includes(e.key)).map(e=>e.key),['shell','shellhit'])
})
