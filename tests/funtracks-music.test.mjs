import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {raceAsset} from '../app/games/funtracks/engine.mjs'
import {raceAudio} from '../app/public/funtracks/audio.js'

const cues=[2,3,4,5,6,6,7,5]

test('Every Turbo Rally course selects the reviewed stereo Opus loop',()=>{
  const hashes=JSON.parse(readFileSync(new URL('../resources/turbo-rally/sha256.json',import.meta.url)))
  const distinct=new Set()
  for(const [course,id] of cues.entries()){
    const data=raceAsset('music',course)
    const digest=createHash('sha256').update(data).digest('hex')
    assert.equal(digest,hashes['music/'+id+'.ogg'])
    distinct.add(digest)
    assert.equal(data.toString('ascii',28,36),'OpusHead')
    assert.equal(data[37],2)
    assert.equal(data.readUInt32LE(40),48000)
    const last=data.lastIndexOf('OggS')
    assert.ok(last>0)
    const seconds=(Number(data.readBigUInt64LE(last+6))-data.readUInt16LE(38))/48000
    assert.ok(seconds>=265&&seconds<=415)
  }
  assert.equal(distinct.size,6)
})

test('Music handles pending decode, race start, mute, re-entry and scene close',async t=>{
  const played=[],pending=[],requests=[]
  const node=()=>({connect(){},disconnect(){}})
  const gain=()=>({...node(),gain:{setTargetAtTime(v){this.value=v},cancelScheduledValues(){}}})
  class Audio{
    state='running'
    destination={}
    currentTime=0
    createGain=gain
    createWaveShaper=node
    createBufferSource(){return {...node(),start(){played.push(this)},stop(){this.stopped=true}}}
    decodeAudioData(bytes){return new Promise(resolve=>pending.push(()=>resolve(bytes)))}
    async close(){this.state='closed'}
  }
  const old=globalThis.AudioContext
  globalThis.AudioContext=Audio
  t.after(()=>{if(old)globalThis.AudioContext=old;else delete globalThis.AudioContext})
  t.mock.method(globalThis,'fetch',async(path,{signal})=>{
    requests.push({path,signal})
    return {ok:true,arrayBuffer:async()=>path}
  })
  const settle=()=>new Promise(resolve=>setImmediate(resolve))
  const music=raceAudio()
  const select=async(course,round=1)=>{music.update(course,null,course,round,false,false);await settle()}
  await select(0)
  await select(7)
  assert.ok(requests[0].signal.aborted)
  pending.pop()()
  pending.pop()()
  await select(7,2)
  assert.equal(requests.length,2)
  assert.equal(played.length,1)
  assert.equal(played[0].buffer,'/funtracks/music/7')
  assert.equal(played[0].loop,true)
  await select(-1)
  assert.ok(played[0].stopped)
  for(const id of [3,0,6,7,4,5,1,2,7]){
    await select(id)
    pending.shift()()
    await settle()
    assert.equal(played.filter(v=>!v.stopped).length,1)
  }
  await select(1)
  music.close()
  pending.shift()()
  await settle()
  assert.ok(played.every(v=>v.stopped))
  assert.equal(played.length,10)
})

