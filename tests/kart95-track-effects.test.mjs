import test from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {packs,tracks,drive,GAS,LEFT,BRAKE} from '../app/public/kart95/track.js'
import {integrate,scale} from '../app/public/kart95/physics.js'
import {startMushroom} from '../app/games/kart95/items.mjs'
import {tyreSound} from '../app/public/kart95/audio.js'
import {mixer} from './kart95-audio-mixer.mjs'

installPacks('app/kart95-packs',new Map())
function solo(track,mode='race'){
  const r=makeRace([{id:1,driver:0,profile:0,online:true}],{track,mode,cc:1,laps:1,preset:'custom',enabled:0})
  r.tick=50
  const p=r.players[0]
  Object.assign(p,r.road.obstacles[0],{coins:6,shield:0,v:0})
  return [r,p]
}
test('A pipe remains solid outside the previous group of four anchors',()=>{
  const [r,p]=solo(0)
  p.pipeSector=1
  r.road.pipeSector=()=>1
  assert.ok(!r.road.pipes[1].includes(r.road.obstacles[0]))
  step(r,new Map())
  assert.ok(p.bump)
  assert.equal(p.coins,6)
})
test('Castle blocks only flatten on descent and leave coins untouched',()=>{
  for(const falling of [false,true]){
    const [r,p]=solo(3)
    Object.assign(r.stones[0],falling?{z:580,v:-64,phase:2}:{z:0,v:0,phase:4,timer:120})
    step(r,new Map())
    assert.equal(!!p.crush,falling)
    assert.equal(!!p.bump,!falling)
    assert.equal(p.coins,6)
    assert.ok(Number.isFinite(p.dir)&&Number.isFinite(p.v))
  }
  const [trial,kart]=solo(3,'trial')
  step(trial,new Map())
  assert.ok(!kart.crush&&!kart.bump)
})
test('Rainbow blocks drop only the coins actually debited and cannot double-charge',()=>{
  for(const n of [0,1,6]){
    const [r,p]=solo(19)
    p.coins=n
    Object.assign(r.stones[0],{z:0,v:0,phase:4,timer:120})
    step(r,new Map())
    assert.ok(p.spin)
    step(r,new Map())
    assert.equal(p.coins,Math.max(0,n-4))
    assert.equal(r.looseCoins.length,Math.min(n,4))
  }
})
test('A stone landing selects one near, middle or distant cue, including in Mirror',()=>{
  for(const mirror of [false,true])for(const [range,tone] of [[-10,'stompNear'],[6,'stompNear'],[30,'stompMid'],[65,'stompFar'],[88,'stompFar'],[110,undefined]]){
    const r=makeRace([{id:1,driver:0,profile:0,online:true}],{track:3,mode:'race',mirror,cc:1,laps:3,preset:'custom'})
    const p=r.players[0],flip=mirror?-1:1
    r.tick=40
    p.dir=p.heading=Math.PI/2*flip
    r.road.obstacles=[{x:p.x,y:p.y+range*flip}]
    Object.assign(r.stones[0],{z:10,v:-64,phase:2})
    step(r,new Map())
    assert.equal(p.stompSound,tone)
    const tick=p.stompTick
    for(let i=0;i<5;i++)step(r,new Map())
    assert.equal(p.stompTick,tick)
  }
})
test('Stone impacts survive skipped frames and each recorded landing plays once',async()=>{
  const [r,p]=solo(3)
  const {events,send}=mixer(packs[0].audio)
  const emit=()=>send({settings:r.settings,phase:'running',round:1,tick:r.tick},{...p})
  await emit()
  Object.assign(r.stones[0],{z:10,v:-64,phase:2})
  for(let i=0;i<3;i++)step(r,new Map())
  await emit()
  await emit()
  assert.deepEqual(events.filter(e=>e.key.startsWith('stomp')).map(e=>e.key),['stompNear'])
})
test('An attached mole overrides the ground cue until a star removes it',()=>{
  const [r,p]=solo(7)
  Object.assign(p,{moleTicks:2,moleShakes:1,material:90,v:15})
  assert.equal(tyreSound(p,r.road.art.theme),'mole')
  p.star=200
  integrate(p,1,0,true,false,false,90)
  assert.ok(!p.moleTicks&&!p.moleShakes)
  assert.equal(tyreSound(p,r.road.art.theme),'grass')
})
test('Lakitu lifts up to two coins once on departure',()=>{
  for(const n of [0,1,6]){
    const [r,p]=solo(0)
    Object.assign(p,{rescueCost:1,lakituExit:60,coins:n})
    for(let i=0;i<2;i++)drive(p,0,r.road,1)
    assert.equal(p.liftCoins,Math.min(n,2))
    assert.equal(p.coins,Math.max(0,n-2))
  }
})
test('Ground sound follows actual tyre slip, dirt, water and takeoff across packs',()=>{
  const p={material:68,v:15,drift:true}
  for(const t of tracks.filter(t=>t.theme===0))assert.equal(tyreSound(p,t.theme),'woodskid')
  assert.equal(tyreSound({...p,material:80},0),'bridge')
  assert.equal(tyreSound(p,6),'castleskid')
  assert.equal(tyreSound({...p,material:76,drift:false},3),'gravel')
  assert.equal(tyreSound({...p,material:92},1),'wetroad')
  assert.equal(tyreSound({...p,water:1},1),'submerge')
  assert.equal(tyreSound({...p,air:1},1),undefined)
})
test('Resist_area_sound has priority over braking and slip at the $0100 speed gate',()=>{
  for(let material=64;material<=94;material+=2){
    const sound=({80:'bridge',84:'gravel',86:'gravel',88:'snow',90:'grass',92:'wetroad',94:'wetroad'})[material]
    const p={material,v:256*scale}
    assert.equal(tyreSound({...p,v:255*scale},1),undefined)
    assert.equal(tyreSound(p,1),sound)
    assert.equal(tyreSound({...p,held:BRAKE},1),sound||'brake')
    assert.equal(tyreSound({...p,lean:3071,skid:1},1),sound)
    assert.equal(tyreSound({...p,lean:-3072,skid:1},1),sound||'roadskid')
    assert.equal(tyreSound({...p,air:1,held:BRAKE},1),undefined)
    assert.equal(tyreSound({...p,skidSpin:1},1),'groundspin')
  }
  const fall={duration:200,wait:60,water:true}
  assert.equal(tyreSound({fall,rescue:145},1),'submerge')
  assert.equal(tyreSound({fall,rescue:140},1),'lift')
})
test('Wall type, pipe sound and bump takeoff survive LAN intervals without spurious splash or wall sounds',async()=>{
  const [r,p]=solo(0)
  const {events,send}=mixer(packs[0].audio)
  let tick=100
  const emit=fields=>send({settings:r.settings,phase:'running',round:1,tick:tick+=3},{...p,...fields})
  await emit({v:22})
  await emit({v:10})
  assert.ok(!events.some(e=>e.key==='wall'))
  for(const wallMaterial of [128,130,132])for(let i=0;i<2;i++)await emit({wallHit:wallMaterial,wallMaterial})
  for(let i=0;i<2;i++)await emit({pipeHit:1})
  for(let i=0;i<2;i++)await emit({takeoffCount:1,takeoffSound:'seam',skipV:12})
  await emit({})
  const cues=events.filter(e=>['wall','woodwall','item','shell','seam','land','splash'].includes(e.key))
  assert.deepEqual(cues.map(e=>e.key),['wall','woodwall','item','shell','seam','land'])
})
test('A ramp records the launch before consuming a mushroom, landings read the new ground',()=>{
  for(const mirror of [false,true])for(const [tile,sound,boost] of [[16,'jump'],[16,'dashjump',1],[18,'dirtjump'],[28,'dirtjump'],[30,'seam']]){
    const r=makeRace([{id:1,driver:0,profile:0,online:true}],{track:0,mode:'race',mirror,cc:1,laps:3,preset:'custom'})
    const p=r.players[0]
    r.road.surface=()=>tile
    p.v=800*scale
    if(boost)startMushroom(r,p)
    drive(p,GAS,r.road,1)
    assert.equal(p.takeoffSound,sound)
    assert.equal(p.takeoffCount,1)
    r.road.surface=()=>92
    for(let i=0;i<60&&!p.landingCount;i++)drive(p,GAS,r.road,1)
    assert.equal(p.landingCount,1)
    assert.equal(p.wetLanding,true)
  }
})
test('Only a wall actually struck produces a wall event in both directions',()=>{
  for(const mirror of [false,true])for(const wall of [128,130,132]){
    const r=makeRace([{id:1,driver:0,profile:0,online:true}],{track:0,mode:'race',mirror,cc:1,laps:3,preset:'custom'})
    const p=r.players[0]
    Object.assign(p,{x:0,y:0,dir:0,heading:0,dx:800,dy:0,v:800*scale})
    r.road.surface=x=>x>1?wall:64
    drive(p,GAS,r.road,1)
    assert.equal(p.wallHit,1)
    assert.equal(p.wallMaterial,wall)
    assert.ok(p.dx<0)
  }
})
test('Wooden courses play their own tyre loop on ordinary turns in either direction',async()=>{
  for(const [track,t] of tracks.entries())if(t.theme===0)for(const mirror of [false,true]){
    const r=makeRace([{id:1,driver:0,profile:0,online:true}],{track,mode:'race',mirror,cc:1,laps:3,preset:'custom'})
    const p=r.players[0]
    p.v=15
    assert.equal(tyreSound(p,0),undefined)
    for(let i=0;i<5;i++)drive(p,GAS|LEFT,r.road,1)
    assert.ok(!p.drift)
    assert.equal(tyreSound(p,0),'woodskid',t.key)
    assert.equal(tyreSound({...p,v:0},0),undefined)
    assert.equal(tyreSound({...p,air:3},0),undefined)
    const {events,send}=mixer(packs.find(pack=>t.key.startsWith(pack.id+'/')).audio)
    await send({settings:r.settings,phase:'running',round:1,tick:100,players:[p]},p)
    const loop=r.road.gba?'floor-76':'woodskid'
    assert.equal(events.filter(e=>e.key===loop).length,1,t.name)
  }
})
test('Oil uses incoming speed, pose and tyre contact even during post-hit protection',()=>{
  for(const [track,x,y] of [[4,7,44],[31,86,78],[37,10,54]])for(const mirror of [false,true]){
    const r=makeRace([{id:1,driver:0,profile:0,online:true}],{track,mode:'race',mirror,cc:1,laps:3,preset:'custom'})
    const origin=r.road.world(x,y)
    assert.equal(r.road.surface(origin.x,origin.y),24)
    for(const offset of [-4.3,-3.6,3.6,4.3]){
      const p={...r.players[0],...origin,x:origin.x+offset,dir:Math.PI/2,heading:Math.PI/2,dx:0,dy:0,v:900*scale}
      assert.equal(r.road.surface(p.x,p.y),64)
      drive(p,GAS,r.road,1)
      assert.equal(!!p.skidSpin,Math.abs(offset)<4)
    }
    for(const state of [{v:767*scale},{air:6},{star:60},{ghost:20},{mega:20},{rocket:30},{shield:60},{lean:-800},{lean:800}]){
      const p={...r.players[0],...origin,dir:0,heading:0,dx:0,dy:0,v:768*scale,...state}
      drive(p,GAS,r.road,1)
      const spin=!!(state.shield||state.lean)
      assert.equal(!!p.skidSpin,spin,JSON.stringify([track,mirror,state]))
      if(!spin)continue
      assert.equal(p.skidSpin,Math.sign(state.lean)||(mirror?-1:1))
      for(let i=0;i<8;i++)drive(p,GAS,r.road,1)
      assert.ok(p.spin&&Math.abs(p.faceOffset)>4000&&p.v<768*scale)
      for(let i=0;i<60;i++)drive(p,GAS,r.road,1)
      assert.ok(!p.spin&&!p.skidSpin)
    }
  }
})
test('A mushroom keeps steering through activation and turns at speed in both directions',()=>{
  for(const direction of [-1,1])for(const rolling of [false,true]){
    const [r,p]=solo(0)
    const rack=rolling?direction*1024:0
    Object.assign(p,{v:900*scale,dir:0,heading:0,rack,slide:rolling?-1700*direction:0,skid:1})
    startMushroom(r,p)
    assert.equal(p.rack,rack)
    assert.equal(p.slide,0)
    for(let i=0;i<20;i++)integrate(p,1,direction,true,false,false,64)
    assert.ok(p.heading*direction>.1)
    assert.ok(p.v>1200*scale)
  }
})
test('Feather, water entry, exit and finish whistle each have their own cues',async()=>{
  const [r,p]=solo(0)
  const {send,events}=mixer(packs[0].audio)
  const frame=(tick,data={})=>send({settings:r.settings,phase:'running',round:1,tick,players:[p]}, {...p,...data})
  await frame(100)
  await frame(101,{feather:1,air:2})
  await frame(110,{water:10})
  await frame(120,{waterExit:1})
  for(let i=0;i<5;i++)await frame(500+i,{winAge:i,finishTick:500,finish:8300})
  const keys=events.map(e=>e.key)
  for(const [key,n] of Object.entries({feather:1,splash:2,finish:1}))assert.equal(keys.filter(k=>k===key).length,n,keys.join(','))
})
