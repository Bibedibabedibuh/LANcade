'use strict'
;(()=>{
  // Mono clips are generated once, on demand, and reused for the whole party.
  const durations={burp:.68,fart:.63,megaFart:1.76,punch:.16,push:.24,throw:.32,hit:.15,jump:.17}
  const buffers=new Map(),next=new Map(),voices=new Set()
  const rate=24000,tau=2*Math.PI,sin=Math.sin
  let context,bus,jazz,muted=false,music=true,inLobby=true

  function syncMusic(){
    if(!music||muted||!inLobby||document.hidden||context?.state!=='running'){
      jazz?.stop()
      return
    }
    jazz??=window.createLobbyJazz(context)
    jazz.play()
  }
  document.addEventListener('visibilitychange',syncMusic)
  window.addEventListener('pagehide',()=>jazz?.stop())

  function synth(name){
    const seconds=durations[name],length=Math.ceil(seconds*rate)
    const clip=context.createBuffer(1,length,rate),out=clip.getChannelData(0)
    let phase=0,air=0,rumble=0
    for(let i=0;i<length;i++){
      const t=i/rate,x=i/(length-1),noise=Math.random()*2-1
      air+=.24*(noise-air)
      rumble+=.055*(noise-rumble)
      let sample
      switch(name){
        case 'burp':{
          // Each irregular throat pulse excites two short vowel resonances.
          const open=sin(Math.PI*x),rattle=sin(tau*22*t+1.7*sin(tau*5*t))
          phase+=(85+35*open-27*x+13*rattle+25*rumble)/rate
          const age=(phase%1)/90
          const vowel=sin(tau*(350+200*open)*age)+.56*sin(tau*(940+170*open)*age)
          sample=(.8+.24*rattle)*(.64*sin(tau*phase)+1.4*vowel*Math.exp(-300*age)+.48*air)
          sample*=Math.min(1,x*12,(1-x)*5)
          break
        }
        case 'fart':{
          // Low rasp with flutter, a few interrupted puffs and a squeaky tail.
          const flutter=sin(tau*t*(35-19*t)+1.2*sin(tau*7*t))
          phase+=tau*(98-48*x+19*flutter+22*rumble+195*x**10)/rate
          const buzz=Math.tanh(4*sin(phase)+1.6*sin(3*phase))+.36*sin(5*phase)
          const puffs=1-.93*Math.max(0,sin(tau*4*t-1.6))**8
          sample=(buzz+.85*air)*(.65+.35*flutter)*puffs
          break
        }
        case 'megaFart':{
          const flutter=sin(tau*(31*t-6*t*t)+1.4*sin(tau*5*t))
          phase+=tau*(104-56*x+24*flutter+16*rumble+185*x**12)/rate
          const blast=Math.tanh(5*sin(phase)+1.3*sin(3*phase))+.48*sin(5*phase)
          const pulses=.8+.2*sin(tau*3*t)+.18*flutter
          sample=(blast+.95*air+1.6*rumble)*pulses+.75*sin(phase/2)*Math.exp(-1.3*t)
          break
        }
        case 'jump':
          phase+=tau*(275+450*x)/rate
          sample=(sin(phase)+.21*sin(3*phase))*.54*(1-x)
          break
        case 'push':
          // Broad, low double whoosh from both palms.
          phase+=tau*(85+165*Math.exp(-10*x))/rate
          sample=(.72*sin(phase)+2.4*rumble+.6*air)*sin(Math.PI*x)*(.76+.24*sin(tau*2*x))
          break
        case 'punch':
          // Short whip with a tight glove snap, even on a missed punch.
          phase+=tau*(120+680*Math.exp(-6*x))/rate
          sample=(.64*sin(phase)+1.45*air)*Math.exp(-4*x)+1.3*(noise-air)*Math.exp(-22*Math.abs(x-.28))
          break
        case 'throw':{
          const spin=sin(tau*12*t)
          phase+=tau*(440+640*sin(Math.PI*(.17+.91*x))+58*spin)/rate
          sample=(.56*sin(phase)+.15*sin(2*phase)+.95*air)*(.82+.18*spin)*Math.sin(Math.PI*x)**.6
          break
        }
        case 'hit':
          phase+=tau*(79+270*Math.exp(-32*t))/rate
          sample=1.6*sin(phase)*Math.exp(-4*x)+1.8*noise*Math.exp(-12*x)
          break
      }
      out[i]=Math.tanh(sample)*Math.min(1,t/.004,(1-x)*seconds/.028)
    }
    return clip
  }
  function unlock(){
    try{
      if(!context||context.state==='closed'){
        const Audio=window.AudioContext||window.webkitAudioContext
        if(!Audio)return
        context=new Audio()
        jazz=null
        context.onstatechange=syncMusic
        bus=context.createGain()
        bus.gain.value=muted ? 0 : .15
        bus.connect(context.destination)
        voices.clear()
        next.clear()
      }
      if(context.state!=='running')context.resume().catch(()=>{})
      else syncMusic()
    }catch{bus=null} // The party also works in browsers without audio output.
  }
  function mute(value){
    muted=!!value
    syncMusic()
    if(!bus||context.state==='closed')return
    const now=context.currentTime
    bus.gain.setTargetAtTime(muted ? 0 : .15,now,.004)
    if(muted)for(const voice of voices)voice.stop(now+.025)
  }
  function play(name){
    if(muted||document.hidden||!bus||context.state!=='running'||!Object.hasOwn(durations,name))return
    // Limit both simultaneous voices and bursts from many players in one frame.
    const now=context.currentTime,comic=name==='burp'||name==='fart'
    if((voices.size>=4&&name!=='megaFart')||now<(next.get(name)||0))return
    if(!buffers.has(name))buffers.set(name,synth(name))
    const voice=context.createBufferSource()
    voice.buffer=buffers.get(name)
    voice.playbackRate.value=.95+Math.random()*.1
    if(name==='megaFart'){
      const boost=context.createGain()
      boost.gain.value=1.65
      voice.connect(boost).connect(bus)
    }else voice.connect(bus)
    voice.onended=()=>{voices.delete(voice);voice.disconnect()}
    voice.start()
    voices.add(voice)
    next.set(name,now+(name==='megaFart'?1.8:comic ? .36 : .085))
  }
  window.BrawlAudio={unlock,play,mute,
    setMusic(enabled){music=enabled;syncMusic()},
    setLobby(visible){inLobby=visible;syncMusic()}
  }
})()
