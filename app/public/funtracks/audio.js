import {main,position,sectors,hazardNodes,traffic,slideStart,springStart,mobileCount} from './alpine.js'
import {trapOffset,trapMesh,boards,crossings} from './alpine-traps.js'
import {master,effectsMix} from './sfx.js'

// The PCM16 masters have a trailing lcFX chunk. Its clock and loop markers
// use simulation ticks, independent of the higher sample rate on disk.
function authored(ctx,data){
  const v=new DataView(data),p=data.byteLength-20
  if(p<44||v.getUint32(0)!==0x52494646||v.getUint32(p)!==0x6c634658)return null
  const length=v.getUint32(40,true)/2,hz=v.getUint32(24,true),rate=v.getUint32(p+8,true)
  const from=v.getUint32(p+12,true)/rate,to=v.getUint32(p+16,true)/rate
  if(v.getUint32(8)!==0x57415645||v.getUint16(20,true)!==1||v.getUint16(22,true)!==1||
     v.getUint16(34,true)!==16||v.getUint32(36)!==0x64617461||v.getUint32(p+4,true)!==12||
     !length||!Number.isInteger(length)||44+length*2!==p||!rate||!hz||from>to||to>length/hz)
    throw Error('Invalid Turbo Rally master')
  const clip=ctx.createBuffer(1,length,hz),out=clip.getChannelData(0)
  for(let i=0;i<length;i++)out[i]=v.getInt16(44+2*i,true)/32768
  return {clip,rate,from,to}
}

// Keep the disc's mono PCM clock. This avoids inflating 11 kHz scenery to
// the device rate in the cache. Other RIFF layouts use the browser decoder.
function pcm(ctx,data){
  const v=new DataView(data)
  if(v.getUint16(20,true)!==1||v.getUint16(22,true)!==1||v.getUint16(34,true)!==8||
     v.getUint32(36)!==0x64617461)return ctx.decodeAudioData(data)
  const bytes=new Uint8Array(data,44,v.getUint32(40,true))
  const clip=ctx.createBuffer(1,bytes.length,v.getUint32(24,true))
  const x=clip.getChannelData(0)
  for(let i=0;i<x.length;i++)x[i]=(bytes[i]-128)/128
  return clip
}

// Overlap the two ends of the original engine cycle. The last sample then
// leads directly into the first unblended sample, at every playback rate.
export function engineCycle(ctx,clip){
  const n=clip.length,fade=Math.min(Math.round(clip.sampleRate*.035),Math.floor(n/5))
  const output=ctx.createBuffer(clip.numberOfChannels,n-fade,clip.sampleRate)
  for(let ch=0;ch<clip.numberOfChannels;ch++){
    const src=clip.getChannelData(ch),dst=output.getChannelData(ch)
    dst.set(src.subarray(fade))
    for(let i=0;i<fade;i++){
      const phase=i*Math.PI/(2*fade)
      dst[n-2*fade+i]=src[n-fade+i]*Math.cos(phase)+src[i]*Math.sin(phase)
    }
  }
  return output
}

// The disc mixes RIFF samples and signed Gravis patches. Preserve the source
// playback clock even when Web Audio resamples WAV to the output device rate.
export async function decodeVoice(ctx,data,part=0,model=0){
  const prepared=authored(ctx,data)
  if(prepared)return voiceLevel(prepared.clip,prepared.rate)
  const view=new DataView(data)
  let clip,rate
  if(view.getUint32(0)===0x47463150){
    const mode=view.getUint8(0x126),stride=1+(mode&1)
    rate=view.getUint16(0x103,true)
    const bytes=view.getUint32(0xf7,true),from=view.getUint32(0xfb,true),to=view.getUint32(0xff,true)||bytes
    if(bytes+335>data.byteLength||from>=to||to>bytes||!rate)throw Error('Invalid GF1 loop')
    clip=ctx.createBuffer(1,Math.floor((to-from)/stride),rate)
    const ch=clip.getChannelData(0)
    for(let i=0;i<ch.length;i++){
      const p=335+from+i*stride
      const value=stride===1?view.getUint8(p):view.getUint16(p,true)
      const mid=stride===1?128:32768
      ch[i]=((mode&2?value:value^mid)-mid)/mid
    }
  }else{
    rate=view.getUint32(24,true)
    clip=await pcm(ctx,data)
  }
  return voiceLevel(master(engineCycle(ctx,clip),-1-part,0,0,model),rate)
}
function voiceLevel(cycle,rate){
  const samples=cycle.getChannelData(0)
  let sum=0
  for(const sample of samples)sum+=sample*sample
  return {cycle,rate,level:Math.min(.32,.021/Math.max(.001,Math.sqrt(sum/samples.length)))}
}

export function voiceCurve(table,index,part){
  const i=Math.max(1,Math.min(index,199)),offset=part*400
  return {hz:20000+600*table[offset+i],gain:Math.max(0,table[offset+199+i])*650/65536}
}

// The race banks contain standalone samples, delta-coded FastTracker
// instruments and Gravis patches. Effects also need the non-looped attack.
export async function decodeEffect(ctx,data,id){
  const prepared=authored(ctx,data)
  if(prepared)return prepared
  const fx=await decodeSample(ctx,data)
  if(id!=null)master(fx.clip,id,fx.from,fx.to)
  return fx
}
async function decodeSample(ctx,data){
  const v=new DataView(data),format=v.getUint32(0)
  if(format===0x52494646)return {rate:v.getUint32(24,true),clip:await pcm(ctx,data)}
  const xi=format===0x45787465
  if(!xi&&format!==0x47463150)throw Error('Unknown race sample')
  const start=xi?338:335,mode=v.getUint8(xi?312:294)
  const stride=1+Number(!!(mode&(xi?16:1)))
  const bytes=v.getUint32(xi?298:247,true)
  const rate=xi?Math.round(8363*2**((v.getInt8(314)+v.getInt8(311)/128)/12)):v.getUint16(259,true)
  if(!rate||!bytes||bytes+start>data.byteLength)throw Error('Invalid sample size or rate')
  const clip=ctx.createBuffer(1,Math.floor(bytes/stride),rate),out=clip.getChannelData(0)
  const mid=stride===1?128:32768
  let sum=0
  for(let i=0;i<out.length;i++){
    const p=start+stride*i
    const raw=stride===1?v.getUint8(p):v.getUint16(p,true)
    sum=xi?(sum+raw)&(2*mid-1):raw
    out[i]=((!xi&&(mode&2)?sum:sum^mid)-mid)/mid
  }
  const from=v.getUint32(xi?302:251,true),end=v.getUint32(xi?306:255,true)+(xi?from:0)
  const loop=(mode&(xi?3:4))&&end>from&&end<=bytes
  return {clip,rate,from:loop?from/stride/rate:0,to:loop?end/stride/rate:0}
}

// Motion identifies the car even when multiple drivers share a model or position.
// Keep the two layers of the listener's ignition and only the nearest other starts.
export function turboStarts(){
  let mask=0,listener=-1
  const free=[0,0]
  return (poses,slot,count,time)=>{
    let next=0
    for(let i=0;i<count;i++)if(poses[i*40+7]&8)next|=1<<i
    const edges=listener===slot?next&~mask:0
    mask=next
    listener=slot
    if(!edges)return []
    const starts=[],n=slot*40
    for(let i=0;i<count;i++)if(edges&(1<<i)){
      const k=i*40,dx=poses[k+1]-poses[n+1],dz=poses[k+3]-poses[n+3]
      const d=Math.hypot(dx,dz)
      if(d<1875)starts.push({i,d,dx,dz})
    }
    const selected=[]
    for(const start of starts.sort((a,b)=>a.d-b.d)){
      if(start.i===slot)selected.push({...start,channel:0})
      else{
        const channel=free.findIndex(t=>time>=t)
        if(channel<0)continue
        free[channel]=time+.12
        selected.push({...start,channel:2+channel})
      }
    }
    return selected
  }
}

export function raceAudio(){
  let bottleDriver,bottles=0,reserve=0,buses
  const bank=new Map(),oneShots=new Set()
  let ctx,score,engine=[],model=-1,track=-1,loading,closed=false,table,rpm=1,muted=false,followed
  const report=e=>{if(!closed&&e.name!=='AbortError')console.warn('Turbo Rally audio',e)}
  function ensure(){
    ctx??=new AudioContext()
    buses??=effectsMix(ctx)
    if(ctx.state!=='running'&&ctx.state!=='closed')ctx.resume().catch(report)
  }
  async function load(path,options){
    const r=await fetch('/funtracks/'+path,options)
    if(!r.ok)throw Error(path+' '+r.status)
    return r.arrayBuffer()
  }
  function stop(voice){
    if(!voice||voice.stopped)return
    voice.stopped=true
    oneShots.delete(voice)
    voice.gain.gain.cancelScheduledValues(ctx.currentTime)
    voice.gain.gain.setTargetAtTime(0,ctx.currentTime,.009)
    voice.src.stop(ctx.currentTime+.05)
  }
  function play(clip,loop,volume,fx,bus='engine'){
    const src=ctx.createBufferSource(),gain=ctx.createGain()
    src.lcEffect=!!fx
    src.buffer=clip
    if(loop&&fx?.to){src.loopStart=fx.from;src.loopEnd=fx.to}
    if(fx)src.playbackRate.value=fx.speed
    src.loop=loop
    gain.gain.value=0
    gain.gain.setTargetAtTime(volume,ctx.currentTime,loop?.012:.003)
    src.connect(gain)
    const pan=fx&&ctx.createStereoPanner()
    if(pan){pan.pan.value=fx.pan;gain.connect(pan);pan.connect(buses[bus])}
    else gain.connect(bus===null?ctx.destination:buses[bus])
    const voice={src,gain,pan}
    src.onended=()=>{src.disconnect();gain.disconnect();pan?.disconnect();oneShots.delete(voice)}
    src.start(0,fx?.offset??0)
    return voice
  }
  async function song(next){
    if(next===track)return
    track=next
    stop(score);score=null
    loading?.abort()
    if(next<0)return
    const request=loading=new AbortController()
    try{
      const data=await load('music/'+next,{signal:request.signal})
      if(request.signal.aborted)return
      // Decode the packaged loop once. Both music and effects use the
      // same unlocked output, without a second HTML media autoplay gate.
      const music=await ctx.decodeAudioData(data)
      if(!closed&&!request.signal.aborted)score=play(music,true,.59,undefined,null)
    }catch(e){if(request===loading)track=-1;report(e)}
  }
  function buffer(path){
    if(!bank.has(path))bank.set(path,load(path).then(async data=>{
      if(path.startsWith('fx/'))return decodeEffect(ctx,data,Number(path.slice(3)))
      const cut=804+new DataView(data).getUint32(0,true)
      const info=new Int8Array(data,4,800)
      const modelId=Number(path.slice(7))
      const parts=await Promise.all([data.slice(804,cut),data.slice(cut)].map((b,i)=>decodeVoice(ctx,b,i,modelId)))
      return {info,parts}
    }).catch(e=>{bank.delete(path);throw e}))
    return bank.get(path)
  }
  function tune(){
    engine.forEach(({src,gain,rate,level},i)=>{
      const curve=voiceCurve(table,rpm,i)
      src.playbackRate.setTargetAtTime(curve.hz/rate,ctx.currentTime,.035)
      gain.gain.setTargetAtTime(muted?0:curve.gain*level,ctx.currentTime,.025)
    })
  }
  const loops=new Map()
  let flattened,airborne,weatherLevel=0,weatherTime
  let generation=0,course,round,serial=0,signal,mirrored
  let starts=turboStarts()
  const ignition=[]
  function resetEffects(){
    weatherLevel=0;weatherTime=undefined
    generation++;signal=undefined;followed=undefined;starts=turboStarts();ignition.length=0
    bottleDriver=null
    oneShots.forEach(stop)
    for(const entry of loops.values())stop(entry.voice)
    loops.clear()
  }
  // Keep the most audible simultaneous hits. Four ignition channels
  // are separately reserved. Local confirmations always take precedence.
  function admit(id,volume,priority){
    let weakest,same=0,quiet
    for(const v of oneShots){
      if(v.priority===undefined)continue
      if(v.id===id){
        same++
        if(!quiet||quiet.volume>v.volume)quiet=v
      }
      if(!weakest||v.priority<weakest.priority||
        v.priority===weakest.priority&&v.volume<weakest.volume)weakest=v
    }
    const victim=same>=(id===35?3:id===40?2:5)?quiet:oneShots.size>=16?weakest:null
    if(!victim)return true
    if(victim.priority>priority||victim.priority===priority&&victim.volume>volume)return false
    stop(victim)
    return true
  }
  let variation=0
  function sample(id,volume,pan=0,hz=0,local=false){
    const stamp=generation
    // Keep the dry attack for wood and snow impacts. The scenery samples
    // run for several seconds and would mask the next warning at race speed.
    const plank=course===7&&id===165
    const tail=plank?(hz<11000?.18:.39):course===7&&id===69?.48:0
    buffer('fx/'+id).then(fx=>{
      if(closed||stamp!==generation||model<0)return
      const priority=local||id===64||id===65?3:[36,37,38,39,67,69,165].includes(id)?2:id===40?0:1
      if(!admit(id,volume,priority))return
      const shift=[32,33,35,40,41].includes(id)?[1,.983,1.012,.994,1.019][variation++%5]:1
      const speed=(hz?Math.max(.35,Math.min(3,hz/fx.rate)):1)*shift
      // The first distinct knock starts about 4,500 samples into KLUNK.
      const offset=plank?4160/fx.rate:0
      const voice=play(fx.clip,false,plank?volume*1.5:volume,{...fx,pan,speed,offset},priority===3?'feedback':'hits')
      Object.assign(voice,{id,volume,priority})
      if(tail){
        voice.gain.gain.setTargetAtTime(0,ctx.currentTime+tail,.042)
        voice.src.stop(ctx.currentTime+tail+.22)
      }
      oneShots.add(voice)
    }).catch(report)
  }
  function roll(key,id,volume,pan,speed,hz=0,elapsed=0){
    let entry=loops.get(key)
    if(entry?.id!==id){
      stop(entry?.voice)
      entry={id}
      loops.set(key,entry)
      const motor=typeof id==='string'
      buffer(motor?id:'fx/'+id).then(data=>{
        if(closed||loops.get(key)!==entry)return
        const part=motor?data.parts[0]:data
        entry.motor=motor?{info:data.info,level:part.level}:null
        entry.rate=part.rate
        // Native scenery loops start at race load, even out of earshot.
        // Re-enter at the current phase instead of replaying the attack.
        const initial=hz?hz/part.rate:1
        const clip=motor?part.cycle:part.clip
        const end=part.to||clip.duration,from=part.from||0
        const at=elapsed*initial
        const offset=at>=end?from+(at-from)%(end-from):at
        const bus=motor?'rivals':['road','bog','skid'].includes(key)?'road':'scene'
        entry.voice=play(clip,true,0,{...part,pan:entry.pan,speed:initial,offset},bus)
        // A newly decoded loop must not wait for the next network packet.
        tuneLoop(entry)
      }).catch(e=>{if(loops.get(key)===entry)loops.delete(key);report(e)})
    }
    Object.assign(entry,{pan,volume,speed,hz,active:true})
    if(entry.voice)tuneLoop(entry)
  }
  function tuneLoop(entry){
    let {pan,volume,speed,hz}=entry
    const {gain,src,pan:stereo}=entry.voice
    if(entry.motor){
      const curve=voiceCurve(entry.motor.info,speed,0)
      volume*=curve.gain*entry.motor.level
      hz=curve.hz
    }
    if(hz)speed=Math.min(4,Math.max(.25,hz/entry.rate))
    gain.gain.setTargetAtTime(volume,ctx.currentTime,.06)
    stereo.pan.setTargetAtTime(pan,ctx.currentTime,.05)
    src.playbackRate.setTargetAtTime(speed,ctx.currentTime,.04)
  }
  function ignite(channel,path,volume,pan=0){
    stop(ignition[channel]?.voice)
    const request=ignition[channel]={}
    buffer(path).then(data=>{
      if(closed||model<0||request!==ignition[channel])return
      request.voice=play(data.clip,false,volume,{pan,speed:1},channel<2?'feedback':'rivals')
      oneShots.add(request.voice)
    }).catch(report)
  }
  function environment(poses,n,players,elapsed){
    const flags=poses[n+7],velocity=(flags>>>16)&1023
    const x=poses[n+1],z=poses[n+3],yaw=poses[n+5]*Math.PI/1800
    const left=Math.sin(yaw),front=Math.cos(yaw),stereo=mirrored?-.84:.84
    const count=poses[n+39]
    if(signal!==undefined){
      for(const limit of [100,150])if(signal<limit&&signal>=0&&count>=limit)sample(64,.27)
      if(signal>=0&&count<0)sample(65,.32)
    }
    signal=count
    for(const entry of loops.values())entry.active=false
    if(!(flags&161)&&velocity>3){
      const road=((flags>>>8)&255)%10
      const index=road===9?4:road
      const speed=Math.min(1,velocity/130)
      const route=[16384,24576,0,24576,0][index]
      if(route)roll('road',index,.16*Math.min(1,route*velocity*.01/65536),0,1,route+velocity*100)
      if(index<=4&&(flags&2))roll('skid',16+index,.06+speed*.13,0,.86+.34*speed)
    }
    // update_weather_object.c fades the wind by 2500/30000 per tick.
    // Rain intensity follows the slower build-up of precipitation.
    if(course===0||course===1){
      const inZone=!!(poses[n+31]&4)
      const ticks=weatherTime===undefined?1:Math.max(0,(elapsed-weatherTime)/.028)
      weatherTime=elapsed
      if(followed!==n/40)weatherLevel=inZone?1:0
      else weatherLevel=Math.max(0,Math.min(1,weatherLevel+(inZone?1:-1)*ticks/(course===1?12:50)))
      if(weatherLevel)roll('weather',course===1?98:80,(course===1?.07:.145)*weatherLevel,0,1,0,elapsed)
    }
    // Only the two nearest audible rivals get a separate motor voice.
    const rivals=[]
    for(let i=0;i<players.length;i++){
      const k=i*40,p=players[i]
      if(k===n||p.withdrawn||p.dnf||p.outAt||poses[k+7]&160||poses[k+31]&1)continue
      const dx=poses[k+1]-x,dz=poses[k+3]-z,d=Math.hypot(dx,dz)
      if(d<1500)rivals.push({k,d,pan:(front*dz-left*dx)/Math.max(80,d)*stereo})
    }
    for(const {k,d,pan} of rivals.sort((a,b)=>a.d-b.d).slice(0,2))
      roll('car'+k,'engine/'+(poses[k+7]>>>26),.56*(1-d/1500)**2,pan,poses[k+15]&255)
    if(course===7){
      const start=8*(5*players.length+sectors)
      const base=start+8*hazardNodes.length
      function near(key,id,sx,sz,range,volume,rate){
        const dx=sx-x,dz=sz-z,d=Math.hypot(dx,dz)
        if(d<range)roll(key,id,volume*(1-d/range),(front*dz-left*dx)/Math.max(d,128)*stereo,1,rate)
      }
      const [wx,,wz]=position(main[39],600)
      near('cascade',84,wx,wz,1430,.29,11000)
      if(poses[n+31]&4&&velocity>3)roll('bog',2,.18*Math.min(1,velocity/32),0,1,12500+velocity*110)
      for(const [i,{snow,delay}] of crossings.entries()){
        if(snow&&delay)continue
        const k=(5*players.length+trapOffset+boards+i)*8
        if(poses[k]!==trapMesh+boards+i)continue
        const warning=poses[k+7]<0
        if(snow)near('powder',144,poses[k+1],poses[k+3],1260,warning?.24:.41,12300)
        else near('log'+i,151,poses[k+1],poses[k+3],1010,warning?.13:.23,warning?8200:11300)
      }
      if(poses[start+16]>=0)near('bell',87,poses[start+17],poses[start+19],1230,.21,11000)
      for(let j=slideStart;j<mobileCount;j++){
        const k=start+j*8,ms=poses[k+7]
        if(poses[k]<0)continue
        if(j===slideStart&&ms>=-1120&&ms<3100)near('slide',144,poses[k+1],poses[k+3],1520,.45,11000)
        if(j>=springStart&&ms>=-950&&ms<1410)near('jet'+j,84,poses[k+1],poses[k+3],840,ms<0?.12:.35,ms<0?9000:16500)
      }
      for(let j=0;j<traffic.length;j++){
        const k=base+j*8
        if(poses[k]<0)continue
        const dx=poses[k+1]-x,dz=poses[k+3]-z,d=Math.hypot(dx,dz)
        if(d>1050)continue
        const pan=(front*dz-left*dx)/Math.max(80,d)*stereo
        const approach=(front*dx+left*dz)/Math.max(100,d)
        roll('van'+j,'engine/5',.43*(1-d/1050)**2,pan,77+approach*14)
      }
    }
    for(const {i,d,dx,dz,channel} of starts(poses,n/40,players.length,elapsed)){
      if(channel===0){
        ignite(0,'fx/48',.28)
        if(course!==7)ignite(1,'fx/'+(52+(poses[i*40+7]>>>26)),.145)
      }else{
        const pan=(front*dz-left*dx)/Math.max(128,d)*stereo
        ignite(channel,'fx/48',.4*(course===7?.28:.145*.625)*(1-d/1875),pan)
      }
    }
    const nearest=[],previous=serial
    let paired,bursts
    // Each native ignition emits a model burst immediately before sample 48.
    // Preserve independent bursts (e.g. gear changes), including across slot wrap.
    let avalanche=course===4,emitter=0
    for(let i=0;i<poses.length;i+=8){
      const tag=poses[i]
      // The first avalanche segment carries AUSTRIA/00_LAVIN as it moves.
      if(avalanche&&i>=players.length*40&&tag>=0&&poses[i+7]===357){
        avalanche=false
        const dx=poses[i+1]-x,dz=poses[i+3]-z,d=Math.hypot(dx,dz)
        if(d<1500)nearest.push({i,id:144,d,emitter,pan:(front*dz-left*dx)/Math.max(128,d)*stereo})
        emitter++
      }
      if(tag!==-801&&tag!==-802)continue
      const dx=poses[i+1]-x,dz=poses[i+3]-z,d=Math.hypot(dx,dz)
      const pan=(front*dz-left*dx)/Math.max(128,d)*stereo
      const id=poses[i+2]
      if(tag===-802){
        const number=poses[i+6]
        serial=Math.max(number,serial)
        if(number<=previous||d>=1875)continue
        if(id===48){(paired??=new Set()).add(number-1);continue}
        const level=Math.min(1,poses[i+4]/65536)*(1-d/1875)
        if(id>=52&&id<=62){(bursts??=[]).push({number,id,level,pan,hz:poses[i+5]});continue}
        sample(id,(id===36?.215:id===67?.38:id===82?.205:id>=48?.145:.23)*level,pan,poses[i+5])
      }else{
        if(d<1500&&id!==136&&id!==183)nearest.push({i,id,d,pan,emitter})
        emitter++
      }
    }
    if(bursts)for(const {number,id,level,pan,hz} of bursts){
      if(!paired?.has(number))sample(id,.145*level,pan,hz)
    }
    for(const {i,id,d,pan,emitter} of nearest.sort((a,b)=>a.d-b.d).slice(0,4))
      roll(i,id,(course===4&&emitter<2?.37:.275)*(1-d/1500),pan,1,11000,elapsed)
    for(const [key,entry] of loops)if(!entry.active){stop(entry.voice);loops.delete(key)}
  }
  function telemetry(poses,slot,blast,players=[],elapsed=0){
    if(closed||model<0)return
    const n=slot*40
    environment(poses,n,players,elapsed)
    if(course===7){
      const flat=!!(poses[n+31]&2),air=!!(poses[n+7]&1)
      if(slot===followed){
        if(flat!==flattened)sample(flat?38:39,.27,0,22000)
        if(airborne&&!air&&!blast)sample(41,.22,0,22000)
      }
      flattened=flat
      airborne=air
    }
    followed=slot
    rpm=poses[n+15]&255
    muted=!!(poses[n+7]&160)
    tune()
  }
  function update(next,p,stage,session,mirror,own=true){
    mirrored=mirror
    if(closed)return
    if(next>=0||p)ensure()
    const changed=course!==stage||round!==session
    if(changed||(!p&&model>=0)){
      if(changed)serial=0
      resetEffects()
      course=stage;round=session
    }
    song(next)
    const id=p?.model??-1
    if(model!==id||changed){
      model=id
      engine.forEach(stop);engine=[]
      rpm=1;muted=false
      if(id>=0){
        followed=undefined
        buffer('engine/'+id).then(({parts,info})=>{
          if(closed||model!==id||engine.length)return
          table=info
          engine=parts.map(({cycle,rate,level})=>({...play(cycle,true,0),rate,level}))
          tune()
        }).catch(e=>{if(model===id)model=-1;report(e)})
        if(stage!==7)buffer('fx/'+(52+id)).catch(report)
        const regional=stage===7?[2,18,69,144,151,165]:stage===4?[144]:stage===0?[80,81,82]:stage===1?[98,104]:[]
        for(const sound of [64,65,48,50,32,33,35,36,37,38,39,40,41,67,...regional])buffer('fx/'+sound).catch(report)
      }else oneShots.forEach(stop)
    }
    const driver=p&&own?session+'-'+p.slot:null
    if(driver&&driver===bottleDriver){
      if(p.nitro>bottles)sample(50,.38,0,29000,true)
      else if(reserve>0&&p.nitroReserve===0)sample(50,.20,0,21800,true)
    }
    reserve=p?.nitroReserve??0
    bottleDriver=driver
    bottles=p?.nitro??0
  }
  return {update,telemetry,close(){
    update(-1,null)
    closed=true
    bank.clear()
    ctx?.close().catch(report)
  }}
}
