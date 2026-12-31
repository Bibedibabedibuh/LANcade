import {clamp} from './rules.js'
import {randomStream} from './districts.js'
import {soundscape} from './ambience.js'
import {workshop} from './workshop.js'
import {movementAudio} from './movement.js'

// Render a small bank once per client. Combining filtered transients with
// pitched resonances keeps a steel impact distinct even on small speakers.
export const rate=24000
export function samples(name){
 const out=new Float32Array(rate*(name==='thunder'?3.5:2))
 let seed=1273,length=0
 function layer(start,seconds,level,hz,to=hz,noise=0,attack=.002){
  const n=Math.floor(seconds*rate),first=Math.floor(start*rate)
  let phase=0,filtered=0
  length=Math.max(length,first+n)
  for(let i=0;i<n;i++){
   const t=i/n,f=hz*Math.pow(to/hz,t)
   phase+=Math.PI*2*f/rate
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   filtered+=(seed/2147483648-1-filtered)*Math.min(1,6*f/rate)
   const env=Math.min(1,i/(attack*rate))*Math.exp(-4*t)*(1-t*t)
   out[first+i]+=level*env*((1-noise)*Math.sin(phase)+noise*filtered*1.65)
  }
 }
 const bang=(t,power,low)=>{
  layer(t,.08,power*.85,7200,520,1)
  layer(t,.23,power,low,low*.21,.38)
  layer(t+.04,.29,power*.45,930,170,1)
 }
 switch(name){
  case 'thunder':
   layer(0,.52,.56,2400,290,1,.014)
   layer(.035,1.8,1.45,420,72,1,.045)
   for(const t of [.18,.43,.84,1.32,1.87])
    layer(t,1.6,1.85-t*.65,210-t*35,55,1,.16)
   break
  case 'rifle':bang(0,.61,375);bang(.103,.49,340);break
  case 'burst':for(const t of [0,.064,.128])bang(t,.54,252);break
  case 'guard':bang(0,.8,159);layer(.06,.27,.25,670,370);break
  case 'torch':layer(0,.55,.88,590,3800,1,.05);layer(.04,.44,.44,175,57,.8);break
  case 'cannon':bang(0,.92,119);layer(.025,.75,.9,290,70,1);layer(.09,.6,.36,685,154);break
  case 'blast':case 'collapse':
   bang(0,.88,134);layer(0,1.12,1.35,420,66,1)
   layer(.025,.79,.64,94,32,.1)
   for(let i=0;i<(name==='collapse'?14:4);i++)layer(.09+i*.052,.24,.31,650+i*109,326,.78)
   break
  case 'steel':layer(0,.22,.52,1780,1203,.16);layer(0,.18,.29,2960,2580);layer(0,.15,.4,3800,500,1);break
  case 'wall':layer(0,.33,.7,2300,160,1);layer(.05,.4,.59,522,90,1);break
  case 'crew':layer(0,.17,.58,1180,200,1);layer(0,.12,.32,198,74);break
  case 'repair':layer(0,.38,.35,5000,1800,1);layer(.025,.29,.26,430,1210,.15);break
  case 'alarm':for(const t of [0,.28])layer(t,.29,.47,500,847,.04,.018);break
  case 'loss':layer(0,.55,.46,670,171,.13);break
  case 'claim':layer(0,.43,.42,280,1090,.08);break
  case 'ping':layer(0,.32,.5,1430,1050);break
  case 'built':layer(0,.17,.46,1400,320,.47);layer(.13,.25,.36,510,880);break
  case 'deny':layer(0,.19,.38,210,90,.32);break
  case 'order':layer(0,.089,.37,920,360,.32);break
  default:throw Error('Unknown effect '+name)
 }
 return out.slice(0,length).map(x=>Math.tanh(x))
}

// Generate each ear once. Overlap the tail with the start so the wind
// and individual drops continue across the loop boundary without a click.
export function weatherSamples(landscape,channel){
 const rain=landscape==='forest',sand=landscape==='desert'
 const random=randomStream(9241+channel*781)
 const length=8*rate,overlap=rate/2,data=new Float32Array(length+overlap)
 let low=0,bass=0,high=0,drop=0,whistle=0,speed=0
 for(let i=0;i<data.length;i++){
  const noise=2*random()-1
  low+=(noise-low)*(rain?.24:sand?.13:.075)
  bass+=(low-bass)*.019
  high+=(noise-high)*.72
  if(rain){
   // Short, scattered splashes on top of a softer continuous hiss.
   if(random()<.003)drop=.18+.4*random()
   drop*=.995
   data[i]=(low-bass)*.16+(high-low)*(.064+drop*.6)
  }else{
   const phase=i*Math.PI*2/length
   const gust=.73+.19*Math.sin(phase*3)+.12*Math.sin(phase*5+channel*.7)
   // A narrow wind resonance shifts in pitch with the gusts.
   const f=(sand?.098:.058)*gust+.025
   speed=.987*speed+f*(noise-whistle)
   whistle+=f*speed
   data[i]=gust*((low-bass)*.57+whistle*.042+(sand?(high-low)*.07:0))
  }
 }
 for(let i=0;i<overlap;i++){
  const a=i/overlap*Math.PI/2
  data[i]=data[i]*Math.sin(a)+data[length+i]*Math.cos(a)
 }
 return data.subarray(0,length)
}

export function mixer(){
 let ctx,main,ambience,background,industry,motion,lastStrike,enabled=true
 const cache=new Map(),voices=new Set(),last=new Map()
 const available=()=>enabled&&!document.hidden&&window.LANcadeAudio?.effects!==false
 function unlock(){
  if(!available()||!window.AudioContext)return
  if(!ctx){
   ctx=new AudioContext()
   const limiter=ctx.createDynamicsCompressor()
   limiter.threshold.value=-16;limiter.ratio.value=8;limiter.attack.value=.004
   main=ctx.createGain();main.gain.value=.56
   main.connect(limiter).connect(ctx.destination)
   background=soundscape(ctx,main)
   industry=workshop(ctx,main,rate)
   motion=movementAudio(ctx,main,rate)
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
 }
 function bufferFor(key,stereo=false){
  if(!cache.has(key)){
   const data=stereo?weatherSamples(key,0):samples(key)
   const buffer=ctx.createBuffer(stereo?2:1,data.length,rate)
   buffer.copyToChannel(data,0)
   if(stereo)buffer.copyToChannel(weatherSamples(key,1),1)
   cache.set(key,buffer)
  }
  return cache.get(key)
 }
 function play(key,volume=1,pan=0,delay=0,sequence=false){
  if(!available()||ctx?.state!=='running')return
  const now=ctx.currentTime,important=['alarm','loss','claim','ping','deny'].includes(key)
  if(voices.size>=(important?22:17)||!sequence&&now-(last.get(key)??-10)<(important?.4:.047))return
  last.set(key,now)
  const src=ctx.createBufferSource(),gain=ctx.createGain(),stereo=ctx.createStereoPanner()
  src.buffer=bufferFor(key);src.playbackRate.value=important?1:.96+Math.random()*.08
  gain.gain.value=volume;stereo.pan.value=clamp(pan,-.88,.88)
  src.connect(gain).connect(stereo).connect(main)
  voices.add(src);src.onended=()=>voices.delete(src);src.start(now+delay)
 }
 function spatial(e,cam){
  const offset=p=>((p.x-cam.x)*.96+(p.y-cam.y)*.28)*2/cam.span
  const near=p=>clamp(1.25-Math.hypot(offset(p),(p.y-cam.y)*2/cam.span)*.72,0,1)
  const at=(key,p,level,delay)=>{const v=near(p);if(v>.03)play(key,v*level,offset(p),delay)}
  if(e.type==='hit'||e.type==='launch'){
   if(e.k!==4||e.type==='launch')at(['rifle','torch','burst','','cannon','guard'][e.k],{x:e.fromX,y:e.fromY},.72)
   if(e.type==='hit')at(e.material==='building'?'wall':e.material,e,.52,.06)
  }else if(e.type==='repair')at('repair',e,.59)
  else if(e.type==='destroy'||e.type==='blast')at(e.material==='building'?'collapse':'blast',e,.9)
 }
 function stopWeather(){
  if(!ambience)return
  ambience.loop.stop()
  ambience.roll?.stop()
  ambience=null
 }
 function weather(landscape,env){
  if(!env?.storm)lastStrike=null
  if(!env?.storm||!available()||ctx?.state!=='running')return stopWeather()
  if(ambience?.landscape!==landscape){
   stopWeather()
   const loop=ctx.createBufferSource(),gain=ctx.createGain()
   gain.gain.value=0
   loop.buffer=bufferFor(landscape,true);loop.loop=true
   loop.connect(gain).connect(main);loop.start()
   ambience={landscape,loop,gain,level:0}
  }
  if(ambience.level!==env.storm){
   ambience.level=env.storm
   ambience.gain.gain.setTargetAtTime(env.storm*.68,ctx.currentTime,.075)
  }
  if(env.thunder!=null&&lastStrike!==env.thunder){
   lastStrike=env.thunder
   const roll=ctx.createBufferSource()
   roll.buffer=bufferFor('thunder')
   roll.connect(ambience.gain);roll.start()
   ambience.roll=roll
  }
 }
 function environment(landscape,env,tick,view,sites){
  weather(landscape,env)
  if(!env||!available()||ctx?.state!=='running'){
   background?.stop();industry?.stop();motion?.stop();return
  }
  // Industrial scenery keeps its background hum. Active buildings have
  // their own sound instead, so a stopped factory really does fall silent.
  background.update(landscape,env,tick,view,env.jobs?[]:sites)
  if(view&&env.jobs)industry.update(view.cam,sites,env.jobs)
  else industry.stop()
  if(view&&env.motion)motion.update(view.cam,env.motion,tick)
  else motion.stop()
 }
 function silence(){background?.stop();industry?.stop();motion?.stop();stopWeather();for(const v of voices)v.stop();voices.clear()}
 return {unlock,play,spatial,weather,environment,silence,toggle(){enabled=!enabled;if(!enabled)silence();else unlock();return enabled},
  close(){silence();ctx?.close()}}
}
