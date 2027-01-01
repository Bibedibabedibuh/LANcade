import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {raceAsset} from '../app/games/funtracks/engine.mjs'
import {decodeEffect,decodeVoice,raceAudio} from '../app/public/funtracks/audio.js'

const ctx={
  createBuffer(numberOfChannels,length,sampleRate){
    const data=new Float32Array(length)
    return {getChannelData:()=>data,numberOfChannels,length,sampleRate,duration:length/sampleRate}
  }
}
const bytes=(type,id)=>Uint8Array.from(raceAsset(type,id)).buffer

test('Every master replaces the DSP reference and keeps its timing and engine table',async()=>{
  const {assets}=JSON.parse(readFileSync('docs/audio-remaster/funtracks/manifest.json'))
  const masters=new Map(JSON.parse(readFileSync('docs/audio-remaster/funtracks/elevenlabs.json')).assets.map(a=>[a.id,a.sha256]))
  const hashes=new Set(),legacy=new Set(assets.map(a=>a.pcm_sha256))
  for(const a of assets){
    const [,id,part]=a.id.split('-')
    let data=bytes(part?'engine':'fx',Number(id))
    if(part==='curve'){
      assert.equal(createHash('sha256').update(Buffer.from(data,4,800)).digest('hex'),a.original_sha256)
      continue
    }
    if(part){
      const cut=804+new DataView(data).getUint32(0,true)
      data=part==='0'?data.slice(804,cut):data.slice(cut)
    }
    assert.equal(createHash('sha256').update(new Uint8Array(data)).digest('hex'),masters.get(a.id),a.id)
    assert.equal(new DataView(data).getUint32(data.byteLength-20),0x6c634658)
    const {clip,rate,from,to}=await decodeEffect(ctx,data,Number(id))
    assert.equal(rate,a.hz)
    assert.equal(clip.duration,a.runtime_s)
    assert.deepEqual(to?[from,to]:null,a.loop_s)
    const hash=createHash('sha256').update(clip.getChannelData(0)).digest('hex')
    assert(!legacy.has(hash),a.id)
    hashes.add(hash)
  }
  assert.equal(hashes.size,127)
})

test('All 105 SFX are finite and non-silent, including the full-length scenery loops',async()=>{
  const surfaces=new Set()
  let count=0
  for(let id=0;id<=184;id++){
    let data
    try{data=bytes('fx',id)}catch{continue}
    const dry=await decodeEffect(ctx,data)
    const wet=await decodeEffect(ctx,data,id)
    for(const k of ['rate','from','to'])assert.equal(wet[k],dry[k])
    const x=wet.clip.getChannelData(0)
    assert.equal(x.length,dry.clip.length)
    assert.ok(x.every(v=>Number.isFinite(v)&&Math.abs(v)<.97))
    assert.ok(x.some(v=>Math.abs(v)>.001))
    if(wet.to)assert.equal(x[Math.round(wet.to*wet.clip.sampleRate)-1],x[Math.round(wet.from*wet.clip.sampleRate)])
    else if(id>=80&&![81,82,104].includes(id))assert.equal(x[0],x.at(-1))
    if(id>=1&&id<=4)surfaces.add(x[1200])
    count++
  }
  assert.equal(count,105)
  assert.equal(surfaces.size,4)
})
test('All 22 engine cycles meet continuously, including former GF1 loops',async()=>{
  for(let i=0;i<11;i++){
    const bank=bytes('engine',i),split=804+new DataView(bank).getUint32(0,true)
    for(const [part,data] of [bank.slice(804,split),bank.slice(split)].entries()){
      const {cycle,level}=await decodeVoice(ctx,data,part,i)
      const x=cycle.getChannelData(0)
      assert.ok(level>0&&x.length>100)
      assert.equal(x[0],x.at(-1))
    }
  }
})

function monitorAudio(t){
  const played=[]
  const param=()=>({setTargetAtTime(v){this.value=v},cancelScheduledValues(){}})
  const node=()=>({connect(target){this.output=target},disconnect(){}})
  class Context{
    state='running'
    currentTime=0
    destination={}
    createBuffer=ctx.createBuffer
    createGain(){return {...node(),gain:param()}}
    createWaveShaper(){return node()}
    createStereoPanner(){return {...node(),pan:param()}}
    createBufferSource(){return {...node(),playbackRate:param(),start(){played.push(this)},stop(){this.stopped=true}}}
    async close(){this.state='closed'}
  }
  globalThis.AudioContext=Context
  t.after(()=>delete globalThis.AudioContext)
  t.mock.method(globalThis,'fetch',async path=>{
    const [,,type,id]=path.split('/')
    return {ok:true,arrayBuffer:async()=>bytes(type,Number(id))}
  })
  const settle=()=>new Promise(r=>setImmediate(r))
  return {played,settle}
}

test('One equally prominent local boost per activation on all eight tracks',async t=>{
  const {played,settle}=monitorAudio(t)
  const boost=await decodeEffect(ctx,bytes('fx',48),48)
  const m=raceAudio(),p={model:0,slot:0,nitro:0,nitroReserve:0}
  for(let track=0;track<8;track++){
    const poses=new Int32Array(40)
    m.update(-1,p,track,1,false)
    m.telemetry(poses,0,0,[p],0)
    await settle()
    const first=played.length
    poses[7]=8
    m.telemetry(poses,0,0,[p],.028)
    m.telemetry(poses,0,0,[p],.056)
    await settle()
    const shots=played.slice(first).filter(v=>!v.loop)
    assert.equal(shots.length,track===7?1:2)
    const [local]=shots.filter(v=>v.buffer.length===boost.clip.length)
    assert.deepEqual(local.buffer.getChannelData(0),boost.clip.getChannelData(0))
    assert.equal(local.output.gain.value,.28)
    if(track!==7)assert.equal(shots.find(v=>v!==local).output.gain.value,.145)
  }
  m.close()
})

test('Repeated poses, NOS, spectator changes, edge ranges, mute and rematch',async t=>{
  const {played,settle}=monitorAudio(t)
  const m=raceAudio(),p={model:0,slot:0,nitro:0,nitroReserve:0}
  const tick=(own=true)=>m.update(-1,p,0,1,false,own)
  tick()
  await settle()
  const shots=()=>played.filter(v=>!v.loop)
  assert.equal(played.length,2)
  p.nitro=1;p.nitroReserve=35
  tick();tick()
  p.nitroReserve=0
  tick();tick()
  await settle()
  assert.equal(shots().length,2)
  p.nitro++
  tick(false);tick()
  const poses=new Int32Array(56)
  const frame=()=>m.telemetry(poses,0,0,[p],1)
  poses.set([-802,1875,35,0,65536,22000,1,1],40)
  frame()
  await settle()
  assert.equal(shots().length,2)
  poses[41]=50;poses[46]=2
  frame();frame()
  await settle()
  assert.equal(shots().length,3)
  m.update(-1,null,0,1)
  assert.ok(played.every(v=>v.stopped))
  tick();frame()
  await settle()
  assert.equal(shots().length,3)
  m.update(-1,p,0,2)
  frame()
  await settle()
  assert.equal(shots().length,4)
  m.close()
  assert.ok(played.every(v=>v.stopped))
})
