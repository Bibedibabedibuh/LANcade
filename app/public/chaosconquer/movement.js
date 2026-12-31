import {clamp,dist,types} from './rules.js'
import {randomStream} from './districts.js'
import {spatialLevel} from './acoustics.js'

const tau=2*Math.PI
const stepLength=Math.PI/3.2,linkLength=(4.36+Math.PI*.57)/13

// Use world displacement across snapshots, never camera motion or private
// orders. Skip deployment, boarding, crane transfers and network jumps.
export function motionSource(u,old,p,ticks){
 if(!old||old.k!==u.k||old.lift||u.lift||!u.hp||!(ticks>0&&ticks<=6))return
 const speed=dist(u,old)*20/ticks,pace=speed/types[u.k].speed
 if(pace<.18||pace>1.3)return
 return {id:u.id,k:u.k,x:p.x,y:p.y,speed}
}

// A four-second loop per unit class. Transients wrap back to the beginning
// and engine harmonics complete whole cycles, including their RPM modulation.
export function movementSamples(k,rate){
 const data=new Float32Array(4*rate),random=randomStream(2821+113*k)
 const noise=()=>random()*2-1
 function hit(at,duration,volume,from,to,grit,attack=.002){
  const first=Math.round(at*rate),n=Math.round(duration*rate)
  let phase=0,low=0
  for(let i=0;i<n;i++){
   const t=i/n,hz=from+(to-from)*t
   phase+=tau*hz/rate
   low+=(noise()-low)*Math.min(.97,6*hz/rate)
   const env=Math.min(1,i/(attack*rate))*(1-t)*Math.exp(-4*t)
   data[(first+i)%data.length]+=volume*env*((1-grit)*Math.sin(phase)+1.8*grit*low)
  }
 }
 if(k<2){
  // Three slightly staggered pairs of boots. The heavier flame kit has
  // a duller heel and loose bottle fittings on the backpack.
  for(let i=0;i<16;i++)for(let j=0;j<3;j++){
   const t=i*.25+[0,.098,.173][j]+random()*.022
   const force=(j===0?.85:.43)*(.82+random()*.34)
   const heel=(k===0?166:130)+noise()*16
   hit(t,.16,.51*force,heel,54,.36,.006)
   hit(t+.012,.105,.25*force,1180,303,1)
   hit(t+.055,.13,.14*force,3320,720,1,.014)
   if(k===1&&j===0&&i%2===0){
    hit(t+.085,.13,.081,824,790,.14)
    hit(t+.103,.096,.065,1860,1640,.21)
   }
  }
 }else{
  const tank=k===4,buggy=k===2
  const frequency=buggy?103:tank?48:68
  let bass=0,road=0
  for(let i=0;i<data.length;i++){
   const t=i/rate,turn=tau*t
   const phase=turn*frequency+Math.sin(turn*.75)*(buggy?3.5:1.6)+.34*Math.sin(turn*3)
   const load=.83+.11*Math.sin(turn*1.25)+.06*Math.sin(turn*5)
   const n=noise()
   bass+=(n-bass)*.08;road+=(n-road)*.47
   const engine=Math.sin(phase)+.61*Math.sin(phase*2+.6)+.33*Math.sin(phase*3)
    +(buggy?.34:.15)*Math.sin(phase*5+.2)
   const exhaust=(.5+.5*Math.cos(phase))**3
   data[i]=load*(engine*(buggy?.094:.12)+bass*(.19+exhaust*.34))+(road-bass)*(buggy?.048:.032)
  }
  if(tank){
   // Each pair of shoes hits the drive sprockets a few milliseconds apart.
   for(let i=0;i<32;i++){
    const t=i/8+random()*.007,f=498+noise()*73
    const force=i%4?.77:1
    hit(t,.15,.28*force,195,81,.48)
    hit(t,.078,.31*force,4710,860,1)
    hit(t+.004,.16,.146*force,f,f*.98,.09)
    hit(t+.022,.116,.107*force,f*2.7,f*2.68,.22)
    hit(t+.031,.066,.16*force,2590,641,1)
   }
  }else{
   // Suspension bumps and the tools rattling in the repair truck.
   for(let i=0;i<9;i++){
    const at=i*.44+random()*.23
    hit(at,.18,.16,158,58,.65)
    if(!buggy){
     hit(at+.01,.13,.12,995,964,.32)
     hit(at+.063,.11,.08,1680,1580,.25)
    }
   }
  }
 }
 return data.map(v=>Math.tanh(v))
}

export function movementMix(cam,sources,active){
 const list=[]
 for(const p of sources){
  const {level,pan}=spatialLevel(cam,p)
  if(level<.024)continue
  const {k,id,speed}=p,pace=speed/types[k].speed
  // At normal playback the loops contain four steps or eight links per second.
  const pitch=k<2?speed/(4*stepLength):k===4?speed/(8*linkLength):
   (.54+.46*pace)*(.975+(id%9)*.006)
  const strength=level*Math.min(1,pace*1.5)
  const gain=strength*(k<2?.65:k===4?.46:.4)
  list.push({id,k,pan,gain,pitch:clamp(pitch,.52,1.56),priority:strength*(active?.has(id)?1.12:1)})
 }
 // A little hysteresis avoids rapidly swapping equally loud units in a crowd.
 list.sort((a,b)=>b.priority-a.priority||a.id-b.id)
 const heard=list.slice(0,8)
 const power=Math.hypot(...heard.map(a=>a.gain))
 if(power>.89)for(const a of heard)a.gain*=.89/power
 return heard
}

export function movementAudio(ctx,main,rate){
 const buffers=new Map(),voices=new Map()
 let lastTick,seenAt
 function bufferFor(k){
  if(!buffers.has(k)){
   const data=movementSamples(k,rate),buffer=ctx.createBuffer(1,data.length,rate)
   buffer.copyToChannel(data,0);buffers.set(k,buffer)
  }
  return buffers.get(k)
 }
 // Prepare one sound at a time in the lobby when the browser has idle time.
 function prepare(k=0){
  if(!globalThis.requestIdleCallback||k>=types.length)return
  requestIdleCallback(()=>{
   if(ctx.state==='closed')return
   bufferFor(k)
   prepare(k+1)
  })
 }
 prepare()
 function start(a){
  const src=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner()
  src.buffer=bufferFor(a.k);src.loop=true
  gain.gain.value=0;pan.pan.value=a.pan;src.playbackRate.value=a.pitch
  src.connect(pan).connect(gain).connect(main)
  src.start(0,(a.id*.618034)%src.buffer.duration)
  return {src,k:a.k,gain:gain.gain,pan:pan.pan}
 }
 function update(cam,sources,tick){
  const now=ctx.currentTime
  if(tick!==lastTick){lastTick=tick;seenAt=now}
  const heard=now-seenAt>.32?[]:movementMix(cam,sources,voices)
  for(const [id,v] of voices){
   if(heard.some(a=>a.id===id&&a.k===v.k))continue
   if(v.until==null){
    v.until=now+.2
    v.gain.setTargetAtTime(0,now,.035)
   }
   if(now>=v.until){v.src.stop();voices.delete(id)}
  }
  for(const a of heard){
   let v=voices.get(a.id)
   if(!v||v.k!==a.k){
    v?.src.stop()
    voices.set(a.id,v=start(a))
   }
   if(!v.until&&a.pan===v.balance&&a.gain===v.level&&Math.abs(a.pitch-v.pitch)<.001)continue
   v.balance=a.pan;v.level=a.gain;v.pitch=a.pitch;v.until=null
   v.pan.setTargetAtTime(a.pan,now,.052)
   v.gain.setTargetAtTime(a.gain,now,.043)
   v.src.playbackRate.setTargetAtTime(a.pitch,now,a.k<2?.04:.12)
  }
 }
 function stop(){
  for(const v of voices.values())v.src.stop()
  voices.clear();lastTick=undefined
 }
 return {update,stop}
}
