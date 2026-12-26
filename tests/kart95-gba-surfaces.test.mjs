import test from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace} from '../app/games/kart95/race.mjs'
import {tracks,packs,GAS,BRAKE} from '../app/public/kart95/track.js'
import {advanceDriver} from '../app/public/kart95/track-core.js'
import {scale} from '../app/public/kart95/physics.js'
import {themes,songs,limits,offsets} from '../app/public/kart95/gba-materials.js'
import {circuitContact,circuitDriver,circuitTire} from '../app/public/kart95/gba-surfaces.js'
import {mixer} from './kart95-audio-mixer.mjs'

installPacks('app/kart95-packs',new Map())
function race(track,mirror=false){
  return makeRace([{id:1,driver:0,profile:0,online:true}],{track,mirror,preset:'custom',
    mode:tracks[track].arena?'arena':'race',cc:1,laps:1,enabled:0})
}
function sample(tile,speed,fields={},cc=1,keys=GAS){
  const {road,players:[p]}=race(48)
  road.surface=()=>tile
  Object.assign(p,{v:speed*scale,force:0,material:64},fields)
  advanceDriver(p,keys,road,cc)
  return p
}

test('All 44 AMKP maps retain original terrain codes at mirrored pixel centres and have playable material samples',()=>{
  const bank=packs.find(pack=>pack.id==='super-circuit').audio,types=new Set()
  let seams=0,walls=0
  for(let i=48;i<92;i++){
    const t=tracks[i],size=128*t.resolution,table=songs[themes[t.id]]
    assert.ok(table,t.name)
    const normal=race(i).road,mirror=race(i,true).road
    const bytes=Buffer.from(t.terrain,'base64')
    let cell=0
    for(let k=0;k<bytes.length;k+=2){
      const tile=bytes[k+1]
      types.add(tile)
      if(tile===30)seams+=bytes[k]
      if(tile===130)walls+=bytes[k]
      if(tile>=64&&tile<96){
        const heard=circuitTire({material:tile,skid:1,lean:4000},t.id,false,650)
        assert.equal(heard,table[(tile-64)/2])
        assert.ok(bank['floor-'+heard]?.url)
      }
      for(let j=0;j<bytes[k];j++,cell++){
        const x=(cell%size+.5-size/2)*3.2,y=(Math.floor(cell/size)+.5-size/2)*3.2
        assert.equal(normal.surface(x,y),tile)
        assert.equal(mirror.surface(x,-y),tile)
      }
    }
    assert.equal(cell,size*size)
  }
  assert.equal(seams,384)
  assert.equal(walls,4118)
  assert.deepEqual([...types].sort((a,b)=>a-b),[0,16,18,20,22,24,28,30,32,34,36,38,40,42,64,66,68,70,72,74,76,78,80,82,84,86,88,90,92,94,128,130,132])
})

test('Forward drag uses the six AMKP thresholds per driver and class, only above the limit',()=>{
  for(const [driver,row] of [0,3,2,6,1,7,4,6,5].entries()){
    assert.equal(circuitDriver({driver}),row)
    for(let cc=0;cc<4;cc++)for(let j=0;j<6;j++){
      const cap=limits[row][j]*16+offsets[Math.min(2,cc)]
      const tile=84+j*2
      const p=sample(tile,cap+1,{driver},cc)
      assert.equal(p.force,-[4,10,16,24,48,112,160,192][(cap+1)>>8],driver+' '+cc+' '+tile)
      assert.ok(sample(tile,cap,{driver},cc).force>=0)
    }
  }
})

test('Luigi Circuit and Snow Land start an interruptible wobble at 768 and respect star protection',()=>{
  for(const tile of [24,28]){
    assert.ok(!sample(tile,767).floorDelay)
    assert.ok(!sample(tile,850,{star:10}).floorDelay)
    const p=sample(tile,768)
    assert.equal(p.floorDelay,59)
    assert.equal(Math.abs(p.faceOffset),1536)
    assert.ok(!p.spin)
    const {road}=race(56)
    road.surface=()=>64
    advanceDriver(p,BRAKE,road,1)
    assert.equal(p.floorDelay,0)
    assert.equal(p.floorSound,165)
    assert.ok(!p.spin)
    const q=sample(tile,850)
    for(let n=0;n<59;n++)advanceDriver(q,GAS,road,1)
    assert.equal(q.floorSound,162)
    assert.ok(q.skidSpin)
  }
})

test('GBA ramp aliases, bumps, seams, water, boost duration and breakable edges',()=>{
  for(const tile of [0,16]){
    const kart=sample(tile,650)
    assert.equal(kart.takeoffSound,'jump')
    assert.equal(kart.rampV,247)
  }
  assert.ok(!sample(18,383).air)
  assert.equal(sample(18,384).takeoffSound,'dirtjump')
  assert.equal(sample(18,384).v/scale,364)
  assert.ok(sample(30,256).skipV)
  assert.ok(!sample(30,255).skipV)
  assert.equal(sample(22,700).boost,34)
  assert.equal(sample(34,511).water,1)
  assert.equal(sample(34,512).water,-1)
  assert.equal(Math.round(sample(34,1024).v/scale),847)
  assert.equal(Math.round(sample(34,1025).v/scale),314)
  const {road,players:[p]}=race(53)
  const x=p.x
  road.surface=at=>at>x?130:64
  Object.assign(p,{dx:512,dy:0,v:700*scale,force:0})
  advanceDriver(p,GAS,road,1)
  assert.ok(p.breakIndex!=null)
  assert.ok(!sample(132,700,{star:30}).impact)
})
test('Deep water allows the bank exit after 25 steps and switches to recovery after 144',()=>{
  const {road}=race(49)
  const p=sample(34,400),q={...p}
  road.surface=()=>64
  for(let n=0;n<24;n++)advanceDriver(p,GAS,road,1)
  assert.equal(p.water,25)
  advanceDriver(p,GAS,road,1)
  assert.equal(p.waterExit,1)
  road.surface=()=>34
  for(let n=0;n<143;n++)advanceDriver(q,GAS,road,1)
  assert.equal(q.water,144)
  advanceDriver(q,GAS,road,1)
  assert.ok(q.rescue>0&&q.fall.water)
})
test('The GBA mixer replaces tyre chatter once per eligible cell and uses the pit cues',async()=>{
  const bank=packs.find(pack=>pack.id==='super-circuit').audio
  assert.equal(Object.keys(bank).filter(k=>k.startsWith('floor-')).length,65)
  const {events,send}=mixer(bank)
  const {settings,players:[base]}=race(62)
  for(const [tick,x,fields] of [[100,0,{}],[103,2,{}],[106,3,{}],[115,3,{}],
    [120,3,{floorTile:42,grabTicks:92,spin:33}],[212,3,{floorTile:42,pitFlip:true,air:57}]]){
    const p={...base,x,v:20,material:92,floorTile:92,...fields}
    await send({settings,phase:'running',round:1,tick,players:[p]},p)
  }
  assert.deepEqual(events.filter(e=>e.key.startsWith('floor-')).map(e=>e.key),['floor-137','floor-137','floor-162','floor-381'])
})
test('Surface audio respects theme, braking, ground contact and the four-pixel restart gate',()=>{
  const sound=(id,tile,other={})=>circuitTire({material:tile,...other},'gba-'+id,false,800)
  assert.equal(sound(4,64),undefined)
  assert.equal(sound(4,64,{drift:1}),70)
  assert.equal(sound(17,64,{drift:1}),76)
  assert.equal(sound(14,84),84)
  assert.equal(sound(20,80),83)
  assert.equal(sound(11,80),82)
  assert.equal(sound(9,80),81)
  assert.equal(sound(5,92),137)
  assert.equal(sound(5,92,{air:5}),undefined)
  assert.equal(sound(5,92,{water:4}),161)
  assert.equal(circuitTire({material:92},'gba-5',true,800),177)
  const a=circuitContact(null,{x:0,y:0},137,0)
  assert.equal(circuitContact(a,{x:1.6,y:0},137,5),a)
  assert.equal(circuitContact(a,{x:1.59,y:0},137,6),a)
  assert.notEqual(circuitContact(a,{x:1.6,y:0},137,6),a)
})
