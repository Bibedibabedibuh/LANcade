import test from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {packs,course,tracks,GAS} from '../app/public/kart95/track.js'
import {traffic} from '../app/public/kart95/rival-audio.js'
import {mixer} from './kart95-audio-mixer.mjs'

installPacks('app/kart95-packs',new Map())
const settings={track:0,preset:'custom',mode:'race',laps:3,cc:1,enabled:0}
const a={id:1,n:1,x:0,y:0,dir:0,rank:1,v:18,driver:0,online:true}
const b={...a,id:2,n:2,x:-7,y:-4,rank:2,driver:2}
function frame(tick,...players){
  return {settings,phase:'running',round:1,tick,players}
}
test('Nearest engine changes pitch with closing speed and pans on both sides, with a single bounded channel',()=>{
  const sample=(x,y=-4,fields={})=>traffic(frame(103,a,{...b,x,y,...fields},{...b,id:3,x:21,driver:3}),a,
    frame(100,a,b),a,()=>null).engine
  const coming=sample(-5),going=sample(9)
  assert.ok(coming.rate>going.rate&&coming.gain>going.gain)
  assert.ok(coming.pan<0&&sample(-5,4).pan>0)
  assert.equal(coming.family,1)
  assert.equal(sample(-4,0,{rescue:1}).family,3)
  assert.equal(sample(-4,0,{online:false}).family,3)
  assert.equal(sample(-4,14).family,3)
  assert.equal(traffic(frame(2,a,{...b,x:24}),a).engine,undefined)
})
test('Passing voice follows the overtaking driver, once per rank change and only for the three voiced families',async()=>{
  for(const [driver,key] of [[2,'passBowser'],[5,'passYoshi'],[6,'passDK'],[0,null]]){
    const {events,send}=mixer(packs[0].audio)
    const q={...b,driver,bot:0},lost={...a,rank:2},front={...q,rank:1,x:2}
    await send(frame(120,a,q),a)
    await send(frame(123,lost,front),lost)
    await send(frame(126,lost,front),lost)
    const won={...a,passAt:160}
    await send(frame(162,won,q),won)
    assert.deepEqual(events.filter(e=>e.key.startsWith('pass')).map(e=>e.key),[key,'pass'].filter(Boolean))
    assert.equal(events.filter(e=>e.key.startsWith('motor')).length,2)
  }
})
test('LAN snapshots keep simultaneous contacts but do not echo a hit at both karts or after switching focus',async()=>{
  const {events,send}=mixer(packs[0].audio)
  const c={...b,id:3,x:4,y:2,rank:3},far={...b,id:4,x:60}
  await send(frame(300,a,b,c,far),a)
  const p={...a,pipeHit:1,kartHit:301,kartSound:'kartvs',strike:302,strikeSound:'shellhit'}
  const q={...b,kartHit:301,kartSound:'kartvs',itemHit:302,hitSound:'shellhit'}
  const r={...c,wallHit:1,wallMaterial:130,itemHit:301,hitSound:'itemspin'}
  for(const tick of [303,306,309])await send(frame(tick,p,q,r,{...far,pipeHit:1}),tick===309?q:p)
  const fx=events.filter(e=>!e.key.startsWith('motor')&&e.tick>300)
  assert.deepEqual(fx.map(e=>e.key).sort(),['itemspin','kartvs','shell','shellhit','woodwall'])
})
test('Invincibility shatters tile $84 at the probe without recoil in all packs and mirror. Other walls stay solid',()=>{
  for(const track of [12,18,22,34,41,80,86,95])for(const mirror of [false,true]){
    const r=makeRace([{id:1,driver:0,profile:0,online:true}],{...settings,track,mode:tracks[track].arena?'arena':'race',mirror})
    const road=r.road,p=r.players[0]
    let pos
    for(let i=0;i<16384;i++){
      const point=road.world(i%128+.5,(i>>7)+.5)
      if(road.surface(point.x,point.y)===132){pos=point;break}
    }
    assert.ok(pos,road.name)
    const index=road.tileIndex(pos.x,pos.y)
    r.tick=100
    Object.assign(p,pos,{star:150,v:20,dx:0,dy:0,force:0})
    step(r,new Map([[1,{keys:GAS}]]))
    assert.ok(!p.impact&&p.v>=19,road.name)
    assert.equal(p.wallMaterial,132)
    assert.equal(road.surface(pos.x,pos.y),road.art.blockTypes?.[3]??78)
    const guest=course(track,mirror)
    guest.breakBlock(index,road.blockStages[0],road.blockTimes[0])
    assert.equal(guest.surface(pos.x,pos.y),road.surface(pos.x,pos.y))
  }
  for(const [tile,star] of [[132,0],[128,150],[130,150]]){
    const r=makeRace([{id:1,driver:0,profile:0,online:true}],settings)
    const p=r.players[0],start=p.x
    r.tick=100
    r.road.surface=x=>x>start?tile:64
    Object.assign(p,{star,v:20,dx:512,dy:0,force:0})
    step(r,new Map([[1,{keys:GAS}]]))
    assert.ok(p.impact)
  }
})

test('GBA prop flashes do not double a pipe impact, shield blocks remain audible',async()=>{
  const {events,send}=mixer(packs[0].audio)
  await send(frame(200,a,b),a)
  const p={...a,kartHit:201,kartSound:'kartcpu',pipeHit:1,propContact:201,blockHit:202}
  const q={...b,kartHit:203,kartSound:'kartcpu',pipeHit:1,propContact:203}
  await send(frame(203,p,q),p)
  assert.deepEqual(events.filter(e=>e.tick===203).map(e=>e.key).sort(),['shell','shell','shellhit'])
})
