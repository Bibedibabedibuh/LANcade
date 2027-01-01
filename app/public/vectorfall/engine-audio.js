// The cue sheet uses PCM frames, including a 60 ms guard after each cue.
// Decode once at the production rate instead of expanding the whole bank to 48 kHz.
const hz=24000
export function recordings(){
  const stop=new AbortController()
  const decoder=new OfflineAudioContext(2,1,hz)
  async function file(name,signal=stop.signal){
    const r=await fetch(new URL('./effects/'+name,import.meta.url),{signal})
    if(!r.ok)throw Error('Missing effect '+name)
    return r
  }
  async function decode(name,signal){
    const bytes=await (await file(name+'.ogg',signal)).arrayBuffer()
    return decoder.decodeAudioData(bytes)
  }
  async function cues(){
    const [buffer,index]=await Promise.all([decode('cues'),file('cues.txt').then(r=>r.json())])
    for(const [offset,n] of Object.values(index)){
      if(offset<0||n<=0||offset+n>buffer.length)throw Error('Invalid VECTOR FALL cue')
    }
    return {buffer,index}
  }
  return {cues,decode,close:()=>stop.abort()}
}

// Hull vibration and ion harmonics are already mixed into motor and fan.
// The magnetic pulse is a short spatial cue. Four continuously variable voices
// cover the rest of the drive without a separate recording for every ship.
export const profiles=[
  // pitch, turbine, exhaust, resonance (Hz), in rules.ships order
  [.92,.76,1.08,3100],[1.09,1.1,.89,4900],[1.04,.92,.78,4100],
  [1.14,1.13,.91,5500],[1.06,1.01,.82,4500],[.82,.74,1.23,2450],
  [.88,.86,1.02,2900],[1.02,1.09,.98,5150],[1.12,.87,.8,4800],
  [.86,.8,1.17,2700],[1.08,1.05,.94,5300],[.96,.89,1.04,3800]
]
export function propulsion(ctx,fx,wet,files,play){
  const layers=[],filter=ctx.createBiquadFilter(),echo=ctx.createDelay(.2)
  filter.type='lowpass';filter.Q.value=.6
  filter.connect(fx);filter.connect(echo);echo.connect(wet)
  const floor=ctx.createGain()
  floor.gain.value=0;floor.connect(fx)
  let closed=false,on=false,zone=null,request,environment,previous,aircraft=0,pending
  let buffers
  let last=-1,turn=0,targetLane,inside=false,road=-1,shotId=null,flyAt=-1
  function loop(buffer,bus){
    const source=ctx.createBufferSource(),amp=ctx.createGain()
    amp.gain.value=0;source.buffer=buffer;source.loop=true
    source.connect(amp);amp.connect(bus);source.start()
    source.onended=()=>{source.disconnect();amp.disconnect()}
    return {source,amp:amp.gain}
  }
  const ready=Promise.all(['motor','fan','flow','hot'].map(k=>files.decode(k))).then(data=>{
    if(!closed)buffers=data
    return !closed
  }).catch(()=>false)
  function retire(layer){
    if(!layer)return
    previous?.source.stop()
    previous=layer
    layer.source.addEventListener('ended',()=>{if(previous===layer)previous=null},{once:true})
    layer.amp.setTargetAtTime(0,ctx.currentTime,.11)
    layer.source.stop(ctx.currentTime+.55)
  }
  function sector(id){
    if(zone!==id&&!closed){zone=id;pending=loadZone(id)}
  }
  async function loadZone(id){
    request?.abort()
    const job=request=new AbortController()
    try{
      const buffer=await files.decode('zone'+id,job.signal)
      if(job.signal.aborted||closed)return
      retire(environment)
      environment=loop(buffer,floor)
      environment.amp.setTargetAtTime(1,ctx.currentTime,.23)
      return true
    }catch{
      if(!job.signal.aborted){retire(environment);environment=null}
    }
  }
  function stop(){
    on=false;turn=0;last=road=-1;shotId=null;inside=false
    for(const l of layers){
      l.amp.setTargetAtTime(0,ctx.currentTime,.015)
      l.source.stop(ctx.currentTime+.075)
    }
    layers.length=0
    floor.gain.setTargetAtTime(0,ctx.currentTime,.04)
  }
  function tune(i,value,rate,t){
    const l=layers[i]
    l.amp.setTargetAtTime(value,t,.045)
    l.source.playbackRate.setTargetAtTime(rate,t,.068)
  }
  function update(running,ship,load,boost,brake,steer,tunnel,d,branch,glide,doppler,sweep,shot,lane){
    if(!running){if(on)stop();return}
    // Sample the onset before throttling engine modulation. Queued moves can
    // change destination without showing a neutral frame at 30 fps.
    if(on&&ship===aircraft){
      if(Math.abs(steer)>.2&&(turn!==Math.sign(steer)||lane!==targetLane)){
        turn=Math.sign(steer);targetLane=lane;play('steer',turn)
      }else if(turn&&Math.abs(steer)<.08){play('lock',turn);turn=0}
    }
    const t=ctx.currentTime
    if(t-last<.024)return
    last=t
    const room=branch<0?1:branch>0?.08:tunnel
    if(on&&ship===aircraft){
      if(!inside&&room>.72)play('tunnel',0)
      if(load>.4&&d>road+112&&d-road<170){play('rail',Math.floor(d/112)%2?1:-1);road=d}
      if(sweep>.35&&shotId!==shot&&t>flyAt+.8){play('fly',Math.sign(shot?.pan||1));flyAt=t;shotId=shot}
    }else{road=d;turn=0}
    if(d<road||d-road>=170)road=d
    if(room>.72||room<.28)inside=room>.72
    on=true;aircraft=ship
    const [pitch,turbine,exhaust,cutoff]=profiles[ship]||profiles[0]
    const spin=pitch*doppler*(.76+.49*load+.21*boost-.15*brake)
    filter.frequency.setTargetAtTime(cutoff*(.72+.48*load)*(1-.55*room),t,.08)
    echo.delayTime.setTargetAtTime(branch<0?.051:.105-.029*room,t,.15)
    floor.gain.setTargetAtTime((.175-.078*load)*(1-.65*room),t,.12)
    if(!layers.length&&buffers)for(const buffer of buffers)layers.push(loop(buffer,filter))
    if(layers.length!==4)return
    tune(0,(.245+.073*load+.035*room)*(1-.38*glide),pitch*(.91+.18*load+.09*boost),t)
    tune(1,turbine*(.09+.13*load+.028*glide),spin,t)
    tune(2,exhaust*(.038+.128*load+.08*glide)*(1-.45*room),.86+.25*load+.13*boost,t)
    tune(3,.19*boost+.035*load**5,.83+.17*load+.11*boost,t)
  }
  return {async ready(){return await ready&&(!pending||await pending)},update,sector,stop,get loaded(){return layers.length===4},close(){
    closed=true;request?.abort()
    for(const l of layers)l.source.stop()
    environment?.source.stop();previous?.source.stop();buffers=null
    floor.disconnect();filter.disconnect();echo.disconnect()
  }}
}
