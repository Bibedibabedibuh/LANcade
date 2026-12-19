'use strict'
;(()=>{
  // Mono clips are generated once, on demand, and reused for the whole party.
  const durations={burp:.64,fart:.57,punch:.14,push:.19,hit:.15,jump:.17}
  const buffers=new Map(),next=new Map(),voices=new Set()
  const rate=24000,tau=2*Math.PI,sin=Math.sin
  let context,bus,muted=false

  function synth(name){
    const seconds=durations[name],length=Math.ceil(seconds*rate)
    const clip=context.createBuffer(1,length,rate),out=clip.getChannelData(0)
    let phase=0,air=0
    for(let i=0;i<length;i++){
      const t=i/rate,x=i/(length-1),noise=Math.random()*2-1
      air+=.24*(noise-air)
      let sample
      switch(name){
        case 'burp':{
          // A rattling voice. The vowel rises, opens up and drops in pitch.
          const throat=sin(tau*27*t+1.4*sin(tau*6*t))
          phase+=tau*(94+56*sin(Math.PI*x)-29*x+12*throat+6*air)/rate
          const vowel=.65*sin(phase)+.44*sin(2*phase)+.38*sin(4*phase)+.22*sin(7*phase)
          sample=(.8+.2*throat)*(vowel+.18*air)*Math.min(1,x*15,(1-x)*5)
          break
        }
        case 'fart':{
          // Low rasp with flutter, a few interrupted puffs and a squeaky tail.
          const flutter=sin(tau*t*(27-11*t)+.85*sin(tau*7*t))
          phase+=tau*(82-34*x+13*flutter+10*air+82*x**9)/rate
          const buzz=Math.tanh(3*sin(phase)+.9*sin(3*phase))+.27*sin(5*phase)
          sample=(buzz+.56*air)*(.64+.36*flutter)*(1-.78*Math.max(0,sin(tau*5*t))**6)
          break
        }
        case 'jump':
          phase+=tau*(275+450*x)/rate
          sample=(sin(phase)+.21*sin(3*phase))*.54*(1-x)
          break
        case 'push':
          phase+=tau*(190-120*x)/rate
          sample=(.6*sin(phase)+1.4*air)*sin(Math.PI*x)
          break
        case 'punch':
          phase+=tau*(530-430*x)/rate
          sample=(1.15*(noise-air)+.45*sin(phase))*sin(Math.PI*x)**2*.54
          break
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
        bus=context.createGain()
        bus.gain.value=muted ? 0 : .15
        bus.connect(context.destination)
        voices.clear()
        next.clear()
      }
      if(context.state!=='running')context.resume().catch(()=>{})
    }catch{bus=null} // The party also works in browsers without audio output.
  }
  function mute(value){
    muted=!!value
    if(!bus||context.state==='closed')return
    const now=context.currentTime
    bus.gain.setTargetAtTime(muted ? 0 : .15,now,.004)
    if(muted)for(const voice of voices)voice.stop(now+.025)
  }
  function play(name){
    if(muted||document.hidden||!bus||context.state!=='running'||!Object.hasOwn(durations,name))return
    // Limit both simultaneous voices and bursts from many players in one frame.
    const now=context.currentTime,comic=name==='burp'||name==='fart',group=comic?'comic':name
    if(voices.size>=4||now<(next.get(group)||0))return
    if(!buffers.has(name))buffers.set(name,synth(name))
    const voice=context.createBufferSource()
    voice.buffer=buffers.get(name)
    voice.playbackRate.value=.95+Math.random()*.1
    voice.connect(bus)
    voice.onended=()=>{voices.delete(voice);voice.disconnect()}
    voice.start()
    voices.add(voice)
    next.set(group,now+(comic ? .36 : .085))
  }
  window.BrawlAudio={unlock,play,mute}
})()
