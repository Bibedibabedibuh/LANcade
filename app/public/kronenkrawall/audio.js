import {samples,tracks} from './audio-data.js'
import {material,musicScene,soundEvents} from './sound-events.js'

const url=name=>new URL('audio/'+name+'.ogg',import.meta.url)
const clamp=(x,low,high)=>Math.max(low,Math.min(x,high))
const sceneVolume={home:.38,map:.23,combat:.24}
// Repeated boom tails otherwise mask voices and arrows long after the impact.
const tails={impact23:.94,hit7:.83,blast:.68,fire15:1.04,fire21:.95,warning:1.9,spell5:2.4}
const cooldown={attack7:.08,hit7:.08,click:.065,work:1.25,blast:.65,impact23:.5,fire15:.65,destroy:.42}

// Long recordings stay compressed. Keep the two playheads independent so a
// change of camera can fade back into the village where the player left it.
function soundtrack(ctx,output){
 const players=new Map()
 let target=null,closed=false
 function make(name){
  const media=new Audio(),gain=ctx.createGain()
  gain.gain.value=0
  ctx.createMediaElementSource(media).connect(gain).connect(output)
  const p={media,gain,index:0}
  media.loop=tracks[name].length===1
  media.onended=()=>{
   p.index=(p.index+1)%tracks[name].length
   media.src=url(tracks[name][p.index])
   if(p===target)media.play().catch(()=>{})
  }
  media.src=url(tracks[name][0])
  players.set(name,p)
  return p
 }
 function set(scene,instant=false){
  if(closed)return
  const name=scene==='map'?'home':scene
  target=name?(players.get(name)??make(name)):null
  for(const p of players.values()){
   const active=p===target,volume=active?sceneVolume[scene]:0
   if(active&&p.media.paused)p.media.play().catch(()=>{})
   if(p.volume===volume&&!instant)continue
   p.volume=volume
   clearTimeout(p.timer)
   const level=p.gain.gain,now=ctx.currentTime
   level.cancelScheduledValues(now)
   level.setTargetAtTime(volume,now,instant?.008:.28)
   if(!active)p.timer=setTimeout(()=>p.media.pause(),instant?45:1450)
  }
 }
 function close(){
  closed=true
  for(const p of players.values()){
   clearTimeout(p.timer);p.media.onended=null;p.media.pause();p.media.removeAttribute('src');p.media.load()
  }
  players.clear()
 }
 return {set,close}
}

export function gameAudio(){
 const events=soundEvents(),buffers=new Map(),voices=new Set(),recent=new Map(),take=new Map()
 let ctx,bus,battle,music,muted=false,score=true,closed=false,scene=null,scope=null,epoch=0
 const audible=()=>!closed&&!muted&&!document.hidden
 const effects=()=>audible()&&window.LANcadeAudio?.effects!==false
 const musical=()=>audible()&&score&&window.LANcadeAudio?.music!==false
 function load(name){
  if(!buffers.has(name)){
   const pending=fetch(url(name)).then(r=>{
    if(!r.ok)throw Error(r.status)
    return r.arrayBuffer()
   }).then(data=>ctx.decodeAudioData(data)).catch(()=>{buffers.delete(name);return null})
   buffers.set(name,pending)
  }
  return buffers.get(name)
 }
 function warm(...keys){
  if(!ctx||!effects())return
  for(const key of keys)for(const [name] of samples[key]??[])load(name)
 }
 function reset(fieldOnly=false){
  epoch++
  recent.clear()
  for(const v of voices)if(!fieldOnly||v.field){
   v.node.stop();voices.delete(v)
  }
 }
 function refresh(){
  if(!ctx)return
  if(!effects())reset()
  music.set(musical()?scene:null,!musical())
 }
 function unlock(){
  if(closed||!window.AudioContext||!effects()&&!musical())return
  if(!ctx){
   try{ctx=new AudioContext()}catch{return}
   const limiter=ctx.createDynamicsCompressor()
   limiter.threshold.value=-12;limiter.knee.value=10;limiter.ratio.value=8
   limiter.attack.value=.003;limiter.release.value=.19
   limiter.connect(ctx.destination)
   bus=ctx.createGain();bus.gain.value=.48;bus.connect(limiter)
   battle=ctx.createBiquadFilter();battle.type='highpass';battle.frequency.value=105
   battle.connect(bus)
   music=soundtrack(ctx,limiter)
   warm('click','build','pick','ready','work','warning','invalid','train','chime','deploy0')
  }
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
  refresh()
 }
 // Reserve headroom for warnings, spells and construction confirmations.
 async function play(key,{level=1,pitch=1,delay=0,pan=0,priority=1,field=false}={}){
  if(!ctx||!effects()||!samples[key])return
  const now=ctx.currentTime,stamp=epoch
  // Several shots of one catapult volley can arrive in the same LAN packet.
  const scheduled=now+delay/1000
  if(scheduled-(recent.get(key)??-Infinity)<(cooldown[key]??.15))return
  recent.set(key,scheduled)
  const variations=samples[key],i=(take.get(key)??Math.floor(Math.random()*variations.length))%variations.length
  take.set(key,i+1)
  const [name,volume,lo,hi,offset]=variations[i],start=scheduled+offset
  const buffer=await load(name)
  if(stamp!==epoch||!buffer||!effects()||ctx.currentTime-start>.4)return
  if(voices.size>=14){
   const victim=[...voices].find(v=>v.priority<priority)
   if(!victim)return
   victim.node.stop();voices.delete(victim)
  }
  const node=ctx.createBufferSource(),gain=ctx.createGain()
  node.buffer=buffer;node.playbackRate.value=pitch*(lo+Math.random()*(hi-lo))
  const at=Math.max(ctx.currentTime,start)
  const combat=/^(attack|deploy|hit|die|fire|impact|destroy|blast|air|trap|spell)/.test(key)
  const output=combat?battle:bus
  const crowd=combat?Math.sqrt(3/(3+voices.size)):1
  const attenuation=key==='warning' ? .61 : tails[key] ? .72 : 1
  const amplitude=volume*level*attenuation*crowd
  const duration=buffer.duration/node.playbackRate.value,tail=tails[key]
  gain.gain.value=amplitude
  if(tail&&duration>tail){
   gain.gain.setValueAtTime(amplitude,at+tail*.54)
   gain.gain.exponentialRampToValueAtTime(.0001,at+tail)
  }
  node.connect(gain)
  if(pan&&ctx.createStereoPanner){
   const stereo=ctx.createStereoPanner()
   stereo.pan.value=pan;gain.connect(stereo).connect(output)
  }else gain.connect(output)
  const voice={node,priority,field}
  voices.add(voice)
  node.onended=()=>voices.delete(voice)
  node.start(at)
  if(tail&&duration>tail)node.stop(at+tail)
 }
 function listen(s,opt){
  const next=s.phase==='running'?(opt.world?'map':opt.focus):null
  if(next!==scope){reset(next!=null);scope=next}
  const mode=musicScene(s,opt)
  if(scene!==mode){scene=mode;refresh()}
 }
 function update(old,s,opt){
  listen(s,opt)
  const cues=events(old,s,opt)
  if(!ctx||!effects())return
  for(const u of s.groups)if(!opt.world&&u.to===opt.focus&&!u.back&&u.eta<=s.t+2)
   warm('deploy'+u.k,'attack'+u.k,'hit'+u.k,'die'+u.k)
  const mix=Math.min(1,Math.sqrt(4/Math.max(1,cues.length)))
  for(const cue of cues){
   const {point}=cue
   const x=point?((point.x-point.y)*opt.zoom/14+2*opt.dx/Math.max(1,innerWidth)):0
   const pan=clamp(x,-1,1)*.76
   const level=cue.level*(cue.priority>=3?1:mix)*(1-.24*clamp(Math.abs(x),0,1))
   play(cue.key,{...cue,pan,level,field:!!point})
  }
 }
 function pick(k){
  const {key,pitch}=material(k)
  play(key,{pitch})
 }
 function inspect(k){
  if(k===1||k===14)play('gold',{level:.68})
  else if(k===11)play('mana',{level:.68})
  else if(k===22)play('work')
  else if(k===5)play('reload')
  else pick(k)
 }
 function close(){
  closed=true;reset();music?.close();ctx?.close();buffers.clear()
 }
 return {unlock,play,pick,inspect,listen,update,refresh,close,
  mute(value){muted=value;refresh()},
  music(value){score=value;refresh()}}
}
