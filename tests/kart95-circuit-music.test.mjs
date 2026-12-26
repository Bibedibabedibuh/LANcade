import test from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {tracks,packs} from '../app/public/kart95/track.js'
import {mixer} from './kart95-audio-mixer.mjs'

installPacks('app/kart95-packs',new Map())
const bank=packs.find(p=>p.id==='super-circuit').audio
test('Single-lap races start with the fast course theme without a lap fanfare',async()=>{
  for(const [index,track] of tracks.entries()){
    if(track.arena)continue
    const {events,send}=mixer(packs.find(pack=>track.key.startsWith(pack.id+'/')).audio)
    await send({phase:'running',round:1,tick:85,settings:{track:index,laps:1,mode:'race',preset:'custom'}},
      {id:1,driver:0,lap:0,v:0})
    const gba=track.music.startsWith('gba-')
    const song=events.find(e=>e.key===track.music+(gba?'-final':''))
    assert.ok(song,track.key)
    assert.equal(song.rate,gba?1:1.18)
    assert.ok(!events.some(e=>e.key==='final'||e.key==='lap'))
  }
})
test('Super Circuit EU course headers select 22 looping themes and faster final laps',()=>{
  const ids=[25,21,24,22,25,27,23,22,25,35,21,26,31,30,29,22,32,27,22,36,
    41,42,45,47,41,43,45,42,47,41,48,43,44,47,41,42,48,45,44,46,18,18,18,18]
  assert.deepEqual(tracks.slice(48,92).map(t=>t.music),ids.map(id=>'gba-'+id))
  assert.equal(new Set(ids.map(id=>bank['gba-'+id].url)).size,22)
  const length=c=>c.loopEnd-c.loopStart
  for(const id of new Set(ids)){
    const key='gba-'+id
    assert.ok(length(bank[key])>1)
    if(id!==18)assert.ok(Math.abs(length(bank[key+'-final'])/length(bank[key])-.8)<.02,key)
  }
})
test('Rainbow Road plays its intro once, resumes after a star and changes tempo on cue',async()=>{
  const {events,send}=mixer(bank)
  const at=(tick,lap,starMusic)=>send({phase:'running',round:1,tick,starMusic,
    settings:{track:67,laps:3,mode:'race',preset:'custom'}},{id:1,driver:0,lap,v:0})
  const resume={tick:400,active:false,delay:0}
  await at(85,0)
  await at(300,0,{tick:300,active:true,delay:0})
  await at(400,0,resume)
  await at(500,1,resume)
  await at(1000,2,resume)
  await at(1171,2,resume)
  await at(1172,2,resume)
  assert.deepEqual(events.filter(e=>!e.key.startsWith('motor')).map(e=>[e.start,e.key]),
    [[85,'gba-36'],[300,'star'],[400,'gba-36-resume'],[500,'lap'],[1000,'final'],[1172,'gba-36-final']])
})
