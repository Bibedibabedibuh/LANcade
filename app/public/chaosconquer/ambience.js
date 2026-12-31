import {randomStream} from './districts.js'
import {localMix,localSamples} from './acoustics.js'

// Keep the diffuse stereo background separate from the intermittent, local
// sounds. Only the two beds of the current landscape need to be resident.
const rate=16000,tau=2*Math.PI
const calls={desert:['chain','cricket'],forest:['bird','owl'],snow:['raven','ice']}
export function ambientLevels({night,storm}){
 const volume=.32*(1-.82*storm)
 return [volume*Math.sqrt(1-night),volume*Math.sqrt(night)]
}

export function ambientBed(landscape,night,channel){
 const forest=landscape==='forest',snow=landscape==='snow'
 const rand=randomStream(3517+channel*73+night*211)
 const length=(night?13:11)*rate,overlap=rate/2
 const data=new Float32Array(length+overlap)
 let slow=0,air=0,leaves=0,ring=0,velocity=0
 const cutoff=forest?.25:snow?.106:.162
 // Slow swells on the quay, a rustling canopy or the low whistle of cold air.
 // Change the gust shape every 10 ms, interpolate it between control points.
 let breeze=.5,step=0,ripple=0,swell=0
 for(let i=0;i<data.length;i++){
  if(i%160===0){
   const p=i*tau/length
   step=(.73+.18*Math.sin(p*3+channel*.5)+.1*Math.sin(p*7)+.07*rand()-breeze)/160
   swell=(.5+.5*Math.sin(p*5+Math.sin(p*3)+channel*.4))**3
  }
  breeze+=step
  const noise=rand()*2-1
  leaves+=(noise-leaves)*.63
  air+=(leaves-air)*cutoff
  slow+=(air-slow)*.022
  const wind=air-slow,detail=leaves-air
  if(snow){
   const f=(night?.094:.155)*breeze
   velocity=.985*velocity+f*(noise-ring)
   ring+=f*velocity
   data[i]=breeze*(wind*.35+ring*(night?.078:.041)+detail*(night?.009:.04))
  }else if(forest){
   // Insect chorus in the undergrowth, with independent pulses in each ear.
   const insects=night?Math.sin((1.68+channel*.037)*i)*(.5+.5*Math.sin(.014*i))*.024:0
   data[i]=breeze*(wind*(night?.14:.18)+detail*(night?.036:.085))+swell*insects
  }else{
   ripple+=(Math.abs(noise)-.5-ripple)*.018
   data[i]=wind*(night?.11*breeze+.22*swell:.22*breeze)+detail*(night?.08*swell:.065*breeze)+ripple*(night?.48:.12)
  }
 }
 for(let i=0;i<overlap;i++){
  const a=i/overlap*Math.PI/2
  data[i]=data[i]*Math.sin(a)+data[length+i]*Math.cos(a)
 }
 return data.subarray(0,length)
}

// Short, irregular acoustic events. A common envelope keeps the resonances
// and animal calls free of hard edges, including at a change of playback rate.
export function ambientCall(kind,seed){
 const rand=randomStream(seed),data=new Float32Array(rate*3)
 let end=0
 function sound(at,duration,level,hz,to,attack,decay,waver=0,grain=0){
  const start=Math.floor(at*rate),length=Math.floor(duration*rate)
  let phase=0
  for(let i=0;i<length;i++){
   const t=i/length,u=i/rate
   phase+=tau/rate*(hz+(to-hz)*t+waver*Math.sin(t*5)+grain*(rand()-.5))
   const env=Math.min(1,u/attack,(1-t)*6)*Math.exp(-t*decay)
   data[start+i]+=level*env*(Math.sin(phase)+.12*Math.sin(2*phase))
  }
  end=Math.max(end,start+length)
 }
 switch(kind){
  case 'gull':
   for(const at of [0,.83+rand()*.16]){
    sound(at,.65,.16,925,712,.08,.92,237,221)
    sound(at,.65,.067,1850,1424,.08,1.3,474,352)
   }
   break
  case 'water':
   // Small waves slap the quay and leave a scattering of rising bubbles.
   for(let j=0;j<90;j++){
    const at=rand()**2*1.6,hz=260+rand()**2*1650
    sound(at,.06+rand()*.16,.06/(1+at),hz,hz*1.36,.009,3,0,460)
   }
   break
  case 'chain':
   for(let j=0;j<4;j++){
    const at=j*.13+rand()*.07
    for(const hz of [679,1135,1931,2773])sound(at,.65,.065/(1+j*.35),hz,hz,.002,7,0,31)
   }
   break
  case 'cricket':
   for(let j=0;j<5;j++)for(let k=0;k<4;k++){
    const hz=3710+rand()*120
    sound(j*.41+k*.033,.024,.094,hz,hz-82,.006,.65,36,95)
   }
   break
  case 'bird':
   for(let j=0;j<5;j++){
    const hz=1760+rand()*950
    sound(j*.24+rand()*.075,.11+rand()*.08,.115,hz,hz*(j%2?.72:1.32),.025,1,285,70)
   }
   break
  case 'owl':
   for(const [at,len] of [[0,.44],[.67,.16],[.99,.88]]){
    sound(at,len,.21,419,359,.075,.9,34,41)
    sound(at,len,.043,838,718,.08,1.3,68,85)
   }
   break
  case 'raven':
   for(const at of [0,.79+rand()*.2]){
    for(let n=1;n<=4;n++)sound(at,.48,.12/n,485*n,322*n,.06,.85,89*n,1310*n)
   }
   break
  case 'ice':
   for(const at of [0,.14,.67+rand()*.4]){
    sound(at,.41,.13,1410+rand()*410,148,.003,6,0,650)
    sound(at,1.5,.15,278,82,.01,4,0,92)
   }
 }
 return data.subarray(0,end)
}

// Pick a single point in each interval from the match clock. A late join
// skips old calls instead of playing a backlog or restarting the sequence.
export function ambientEvent(type,slot){
 const seed=Math.imul((slot+1)**2,7919),rand=randomStream(seed)
 const at=slot*11+2+rand()*6
 const nightThreshold=rand(),pan=rand()*1.5-.75,level=.29+rand()*.16
 const speed=.9+rand()*.2
 const [day,night]=rand()<.23?['water','water']:calls[type]
 return {slot,seed,at,nightThreshold,pan,level,speed,day,night}
}

export function soundscape(ctx,main){
 let landscape,beds=[],event,call
 const local=new Map()
 function position(voice,level,pan){
  if(voice.level!==level)voice.gain.gain.setTargetAtTime(level,ctx.currentTime,.15)
  if(voice.balance!==pan)voice.pan.pan.setTargetAtTime(pan,ctx.currentTime,.12)
  voice.level=level;voice.balance=pan
 }
 function spatial(data,loop){
  const buffer=ctx.createBuffer(1,data.length,rate)
  buffer.copyToChannel(data,0)
  const source=ctx.createBufferSource(),pan=ctx.createStereoPanner(),gain=ctx.createGain()
  gain.gain.value=0
  source.buffer=buffer;source.loop=loop
  source.connect(pan).connect(gain).connect(main)
  return {source,pan,gain}
 }
 function location(kind,level,pan,seconds){
  if(!local.has(kind)){
   if(level<.001)return
   const voice=spatial(localSamples(kind,rate),true)
   voice.source.start(0,seconds%voice.source.buffer.duration)
   local.set(kind,voice)
  }
  position(local.get(kind),level,pan)
 }
 function stop(){
  if(!landscape)return
  for(const bed of beds)bed?.source.stop()
  call?.source.stop()
  for(const voice of local.values())voice.source.stop()
  local.clear()
  beds=[];landscape=call=event=null
 }
 function update(type,env,tick,view,sites){
  const seconds=tick/20,levels=ambientLevels(env)
  if(type!==landscape){
   stop()
   landscape=type
  }
  const mix=view&&localMix(view,sites)
  const detail=mix?.zoom??1
  const clear=1-env.storm*.8
  if(mix){
   location('waves',mix.waves.level*clear*.39,mix.waves.pan,seconds)
   location('machines',mix.machines.level*clear*.37,mix.machines.pan,seconds)
  }
  function follow(voice){
   const area=mix?.[voice.area]
   const strength=voice.area==='waves'?area?.level??0:detail
   const pan=area?.level?area.pan:voice.offset
   position(voice,voice.volume*strength*clear,pan)
  }
  if(call)follow(call)
  const background=mix?.woods.level??0
  for(const [index,base] of levels.entries()){
   const level=base*(.55+.45*detail+.28*background)
   let bed=beds[index]
   if(!bed){
    if(!level)continue
    const left=ambientBed(type,index,0),buffer=ctx.createBuffer(2,left.length,rate)
    buffer.copyToChannel(left,0);buffer.copyToChannel(ambientBed(type,index,1),1)
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    gain.gain.value=0
    source.buffer=buffer;source.loop=true
    source.connect(gain).connect(main);source.start(0,seconds%buffer.duration)
    bed=beds[index]={source,gain,level:0}
   }
   if(level!==bed.level){
    bed.level=level
    bed.gain.gain.setTargetAtTime(level,ctx.currentTime,.25)
   }
  }
  const slot=Math.floor(seconds/11)
  if(event?.slot!==slot)event=ambientEvent(type,slot)
  const age=seconds-event.at
  if(age<0||event.played)return
  event.played=true
  if(age>.5||env.storm>.55)return
  const night=env.night>event.nightThreshold
  let kind=night?event.night:event.day
  if(mix){
   if(mix.waves.level>.24)kind=night||kind==='water'?'water':'gull'
   else if(kind==='water')kind=calls[type][night?1:0]
  }
  call=spatial(ambientCall(kind,event.seed),false)
  call.area=kind==='gull'||kind==='water'?'waves':'woods'
  call.offset=event.pan;call.volume=event.level
  call.source.playbackRate.value=event.speed
  call.source.onended=e=>{if(call?.source===e.target)call=null}
  follow(call)
  call.source.start()
 }
 return {update,stop}
}
