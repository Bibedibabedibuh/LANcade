import {LENGTH} from './physics.js'

export function bikeAudio(button){
  let ctx,volume,motor,filter,gain,crowd,nitro,enabled=localStorage.getItem('motocross.sound')!=='off'
  let weather,rumble,pan,muffle,source
  // Start loading packaged sounds in the lobby. Decoding follows the first gesture.
  const files=['motor','crowd','nitro'].map(name=>fetch(new URL(name+'.wav',import.meta.url))
    .then(r=>r.ok?r.arrayBuffer():null).catch(()=>null))
  async function sample(index,output){
    const bytes=await files[index]
    if(!bytes||ctx.state==='closed')return
    const buffer=await ctx.decodeAudioData(bytes)
    if(ctx.state==='closed')return
    if(!output){nitro=buffer;return}
    const loop=ctx.createBufferSource()
    loop.buffer=buffer
    loop.loop=true
    loop.connect(output)
    loop.start()
    if(index===0)motor=loop
  }
  function sync(){
    button.setAttribute('aria-pressed',String(enabled))
    if(volume)volume.gain.setTargetAtTime(enabled ? .23 : 0,ctx.currentTime,.015)
  }
  // Only decode the current scenery. A rematch can change it during decoding.
  async function disaster(design,distance=Infinity,impact=false){
    if(!ctx||ctx.state==='closed')return
    const t=ctx.currentTime
    const proximity=document.hidden?0:Math.max(0,1-Math.max(0,distance)/100)
    rumble.gain.cancelScheduledValues(t)
    rumble.gain.setTargetAtTime(proximity**1.6*(impact?1.8:1.28),t,impact ? .025 : .12)
    pan.pan.setTargetAtTime(impact?0:-.76+.36*proximity,t,.09)
    muffle.frequency.setTargetAtTime(impact?350:460+proximity**3*9000,t,.09)
    if(impact){
      tone(108,26,0,.72,'sine',1)
      rumble.gain.setTargetAtTime(0,t+.34,.23)
    }
    if(!design||design===weather)return
    weather=design
    source?.stop()
    try{
      const response=await fetch(new URL(design+'-force.wav',import.meta.url))
      if(!response.ok||ctx.state==='closed')return
      const buffer=await ctx.decodeAudioData(await response.arrayBuffer())
      if(weather!==design||ctx.state==='closed')return
      source=ctx.createBufferSource()
      source.buffer=buffer
      source.loop=true
      source.connect(muffle)
      source.start()
    }catch{ /* A missing ambience must not interrupt the race. */ }
  }
  function unlock(){
    if(!enabled||!window.AudioContext)return
    if(!ctx){
      ctx=new AudioContext()
      volume=ctx.createGain()
      if(globalThis.LANcadeAudio?.effects!==false)volume.connect(ctx.destination)
      filter=ctx.createBiquadFilter()
      filter.Q.value=.4
      gain=ctx.createGain()
      gain.gain.value=0
      filter.connect(gain).connect(volume)
      crowd=ctx.createGain()
      crowd.gain.value=0
      crowd.connect(volume)
      rumble=ctx.createGain()
      rumble.gain.value=0
      pan=ctx.createStereoPanner()
      muffle=ctx.createBiquadFilter()
      muffle.Q.value=.4
      muffle.connect(pan).connect(rumble).connect(volume)
      Promise.allSettled([sample(0,filter),sample(1,crowd),sample(2)])
      sync()
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  }
  function tone(hz,end,offset,duration,type='sine',db=0){
    if(!ctx||!enabled)return
    const osc=ctx.createOscillator(),env=ctx.createGain(),t=ctx.currentTime+offset
    osc.type=type
    osc.frequency.setValueAtTime(hz,t)
    osc.frequency.exponentialRampToValueAtTime(end,t+duration)
    env.gain.setValueAtTime(0,t)
    env.gain.linearRampToValueAtTime(.42*10**(db/20),t+.009)
    env.gain.exponentialRampToValueAtTime(.001,t+duration)
    osc.connect(env).connect(volume)
    osc.start(t)
    osc.stop(t+duration)
  }
  function cue(key){
    if(key==='crash')tone(140,32,0,.42,'sawtooth',-6)
    if(key==='trick'||key==='finish'){
      const notes=key==='finish'?[392,494,587,784,988]:[587,784,988]
      notes.forEach((f,i)=>tone(f,f,i*.08,.24,'triangle'))
    }
    if(key==='go')tone(880,880,0,.42)
    if(key==='count')tone(440,440,0,.19)
    if(key==='startWarning')tone(540,370,0,.16,'triangle')
    if(key==='bank')tone(780,1080,0,.1,'triangle')
    if(key==='jump')tone(80,230,0,.22,'triangle')
    if(key==='land')tone(105,45,0,.13,'triangle',-4)
    if(key==='perfect'){tone(175,38,0,.27,'triangle',-4);tone(430,1450,.04,.22,'sine',-4)}
    if((key==='boost'||key==='turbo')&&ctx&&enabled){
      const manual=key==='boost'
      if(nitro){
        const jet=ctx.createBufferSource(),level=ctx.createGain()
        jet.buffer=nitro
        jet.playbackRate.value=manual ? .79 : 1.12
        level.gain.value=manual?2.35:1.25
        jet.connect(level).connect(volume)
        jet.start()
      }
      tone(82,34,0,.27,'sine',-2)
      if(manual)tone(460,1780,.04,.68,'sine',-12)
    }
    if(key==='break'||key==='snow')tone(310,44,0,.22,'square')
  }
  function engine(p,gas){
    if(!ctx)return
    const active=p&&!p.crash&&!p.dnf&&p.finish==null&&p.out==null&&!document.hidden
    const finale=active?Math.min(1,Math.max(0,(p.x-(LENGTH-310))/65)):0
    const t=ctx.currentTime
    crowd.gain.setTargetAtTime(finale*(p?.feedback==='trick'?1.1:.82),t,.18)
    if(!active){
      gain.gain.setTargetAtTime(0,t,.045)
      if(!p||document.hidden)disaster()
      return
    }
    const speed=Math.hypot(p.vx,p.vy)
    const power=gas||p.boost||p.turbo
    // Drop revs on upshifts. The free rear wheel can rev independently in flight.
    const ratio=p.grounded?speed*.047-Math.min(3,Math.floor(speed/7))*.19:Math.abs(p.vx)*.021
    const rpm=.52+ratio+(power?(p.grounded ? .13 : .49):0)+(p.boost ? .24 : p.turbo ? .1 : 0)
    motor?.playbackRate.setTargetAtTime(Math.min(1.95,rpm),t,.075)
    filter.frequency.setTargetAtTime(power?6200:1450,t,.075)
    gain.gain.setTargetAtTime((power?1.12:.59)*(p.boost>.95 ? .58 : 1),t,.045)
  }
  sync()
  button.onclick=()=>{
    enabled=!enabled
    localStorage.setItem('motocross.sound',enabled?'on':'off')
    unlock()
    sync()
  }
  return {unlock,cue,engine,disaster,close:()=>ctx?.close()}
}
