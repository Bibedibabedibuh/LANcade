import {clamp,targetPoint} from './rules.js'
import {randomStream} from './districts.js'

// Two seamless layers per process. Short blows ring across the loop boundary,
// the longer pneumatic and motor sounds have their own run-up and release.
export function workSamples(kind,finish,rate){
 const data=new Float32Array(rate*4)
 const rand=randomStream(361+kind*3701+(finish?9:0))
 function stroke(at,duration,volume,hz,end=hz,noise=0,attack=.003,decay=5){
  const first=Math.floor(at*rate),length=Math.round(duration*rate)
  let phase=0,low=0
  for(let i=0;i<length;i++){
   const t=i/length,f=hz+(end-hz)*t
   phase+=Math.PI*2*f/rate
   low+=((rand()*2-1)-low)*Math.min(.98,6*f/rate)
   const env=Math.min(1,i/(attack*rate),8*(1-t))*Math.exp(-decay*t)
   data[(i+first)%data.length]+=volume*env*((1-noise)*Math.sin(phase)+noise*low*1.65)
  }
 }
 function metal(t,level,hz){
  stroke(t,.09,level,5400,730,1)
  for(const ratio of [1,1.53,2.77])stroke(t,.38,level*.48/ratio,hz*ratio,hz*ratio*.997)
  stroke(t,.17,level*.83,177,73,.38)
 }
 function air(t,length,level,hz){
  stroke(t,length,level,hz,hz*.48,1,.028,1.5)
 }
 function drive(t,length,level,hz,end){
  stroke(t,length,level,hz,end,.26,.085,.52)
  stroke(t,length,.48*level,hz*3,end*3,.32,.094,.72)
  stroke(t,length,.44*level,hz*6.05,end*6.05,.72,.07,.87)
 }
 if(kind===0){
  // Rifle racks and bolts, then a squad's boots on the steel ramp.
  for(const t of [.14,1.83,3.21]){
   if(!finish){
    air(t,.21,.17,2600);metal(t+.11,.29,968);metal(t+.22,.18,1553)
   }else for(const d of [0,.33]){
    stroke(t+d,.28,.46,132,53,.54)
    air(t+d+.03,.115,.24,860);metal(t+d+.044,.1,640)
   }
  }
 }else if(kind===1){
  // Coupling and pressurisation, followed by short burner tests.
  for(const t of [0,2.21]){
   if(!finish){
    metal(t,.21,1315);air(t+.11,1.35,.24,3900);drive(t+.12,1.1,.07,288,467)
   }else{
    metal(t,.24,1855);air(t+.067,1.46,.75,780)
    stroke(t+.06,1.3,.28,123,54,.74,.053,2)
   }
  }
 }else if(kind===2){
  // Tack welds, then the light engine coughs and revs.
  if(!finish)for(const t of [.12,.51,1.5,2.72,3.51]){
   for(let j=0;j<21;j++)stroke(t+rand()*.32,.017,.23,5360,3130,1)
   drive(t,.38,.105,104,121);metal(t+.36,.17,757)
  }
  else for(const t of [.05,1.97]){
   drive(t,1.65,.17,64,173)
   for(let j=0;j<14;j++)stroke(t+.164*j-.004*j*j,.13,.26,124,62,.76)
  }
 }else if(kind===3){
  // Pneumatic ratchet followed by the hydraulics of the repair arm.
  for(const t of [.09,1.48,2.99]){
   if(!finish){
    air(t,.62,.12,3200)
    for(let i=0;i<8;i++)metal(t+.049*i,.14,1090+rand()*40)
   }else{
    drive(t,.89,.124,225,129);air(t,.91,.16,1920);metal(t+.77,.29,550)
   }
  }
 }else if(kind===4){
  // Foundry press, then articulated track links running over sprockets.
  if(!finish)for(const t of [.03,1.94]){
   air(t,1.54,.48,554);drive(t,.8,.123,79,59)
   stroke(t+.61,.72,.63,116,43,.23);metal(t+.62,.45,365)
  }
  else{
   for(let j=0;j<20;j++)metal(j*.2,j%4?.13:.29,405+rand()*100)
   drive(.08,3.81,.16,65,84)
  }
 }else{
  // Hoist and return stroke.
  drive(0,3.5,.16,finish?164:76,finish?78:184)
  for(let i=0;i<23;i++)metal(i*.154,.11+rand()*.08,731+rand()*155)
  if(finish)metal(2.84,.36,284)
 }
 return data.map(v=>Math.tanh(v))
}

// Project on the two camera axes, including the longer view at low angles.
// Bound simultaneous sources and total power even in a twelve-player overview.
export function workMix(cam,sites,jobs){
 const {x,y,width,height,cs,sn}=cam
 const zoom=1/Math.sqrt(1+(width/61)**3),list=[]
 for(const a of sites){
  const job=jobs[a.id]
  if(!job.running&&!job.transport)continue
  const p=targetPoint(a),dx=p.x-x,dy=p.y-y
  const u=(dx*cs+dy*sn)/(.54*width+6),v=(dy*cs-dx*sn)/(.54*height+6)
  const weight=Math.max(0,1-u*u-v*v)**2
  if(zoom*weight<.025)continue
  const pct=job.transport?(28-job.seconds)/3:job.pct
  const blend=clamp((pct-.29)/.48,0,1)
  const level=weight*zoom*(.52+.18*pct)
  list.push({id:a.id,kind:job.transport?5:a.k,level,pan:clamp(u*1.24,-.93,.93),
   blend:blend*blend*(3-2*blend),pct,offset:job.transport?3*pct:(job.seconds+a.id*.73)%4})
 }
 list.sort((a,b)=>b.level-a.level)
 const audible=list.slice(0,4)
 const power=Math.hypot(...audible.map(a=>a.level))
 if(power>.82)for(const a of audible)a.level*=.82/power
 return audible
}

export function workshop(ctx,main,rate){
 const cache=new Map(),active=new Map()
 function layer(kind,finish,output,offset){
  const key=kind*2+Number(finish)
  if(!cache.has(key)){
   const data=workSamples(kind,finish,rate)
   const buffer=ctx.createBuffer(1,data.length,rate)
   buffer.copyToChannel(data,0);cache.set(key,buffer)
  }
  const src=ctx.createBufferSource(),gain=ctx.createGain()
  gain.gain.value=0
  src.buffer=cache.get(key);src.loop=true
  src.connect(gain).connect(output)
  src.start(0,offset)
  return {src,gain:gain.gain}
 }
 function stop(){
  for(const voice of active.values())for(const part of voice.parts)part.src.stop()
  active.clear()
 }
 function update(cam,sites,jobs){
  const heard=workMix(cam,sites,jobs),now=ctx.currentTime
  for(const [key,voice] of active){
   if(heard.some(a=>a.id*6+a.kind===key))continue
   // Keep the fading voices reachable so muting also silences their tails.
   if(voice.until==null){
    for(const part of voice.parts)part.gain.setTargetAtTime(0,now,.04)
    voice.until=now+.2
   }
   if(voice.until<=now){
    for(const part of voice.parts)part.src.stop()
    active.delete(key)
   }
  }
  for(const a of heard){
   const key=a.id*6+a.kind
   let voice=active.get(key)
   if(!voice){
    const pan=ctx.createStereoPanner()
    pan.pan.value=a.pan;pan.connect(main)
    const parts=[false,true].map(f=>layer(a.kind,f,pan,a.offset))
    voice={pan,parts}
    active.set(key,voice)
   }
   if(!voice.until&&a.pan===voice.panValue&&a.pct===voice.pct&&a.level===voice.level)continue
   voice.panValue=a.pan;voice.pct=a.pct;voice.level=a.level
   voice.until=null
   voice.pan.pan.setTargetAtTime(a.pan,now,.075)
   for(const [i,part] of voice.parts.entries()){
    const weight=i?a.blend:1-a.blend
    part.gain.setTargetAtTime(a.level*Math.sqrt(weight),now,.065)
    part.src.playbackRate.setTargetAtTime(a.kind===5?1:.88+.21*a.pct+.014*(a.id%4),now,.1)
   }
  }
 }
 return {update,stop}
}
