'use strict'
;(()=>{
  // Mono clips are generated once, on demand, and reused for the whole party.
  const durations={
    burp:[.72,.84,.59,.79],fart:[.64,.52,.73,.68],megaFart:[1.76,1.71,1.79],
    beer:[.74,.81,.76],pizza:[.44,.48,.42],push:[.26,.28,.25],punch:[.16],throw:[.32],hit:[.15],jump:[.17]
  }
  const buffers=new Map(),lastTake=new Map(),next=new Map(),voices=new Set()
  const rate=24000,tau=2*Math.PI,sin=Math.sin
  let context,bus,player,track="jazz",muted=false,music=true,inLobby=true

  // Bundled loops and procedural jazz share the same playback lifecycle.
  const tracks={jazz:{title:'Jazz Lounge',description:'LANcade · 1:41 ↻',create:(ctx,done)=>window.createLobbyJazz(ctx,done)},...window.lobbyTracks}
  let current,queue=[],jazzMix=false
  function nextSong(){
    if(!queue.length){
      queue=Object.keys(tracks)
      for(let i=queue.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1))
        ;[queue[i],queue[j]]=[queue[j],queue[i]]
      }
      if(queue.length>1&&queue.at(-1)===current)queue.unshift(queue.pop())
    }
    return queue.pop()
  }
  function syncMusic(){
    if(!music||!inLobby||document.hidden||context?.state!=='running'){
      player?.stop()
      return
    }
    if(!player){
      const shuffle=track==='shuffle'
      current??=shuffle?nextSong():track
      const done=()=>{
        if(player!==source)return
        player=null
        current=nextSong()
        syncMusic()
      }
      const source=player=tracks[current].create(context,shuffle?done:null,jazzMix)
      if(current==='jazz')window.dispatchEvent(new CustomEvent('lobbytrack',{detail:{id:current,state:'playing'}}))
    }
    player.play()
  }
  document.addEventListener('visibilitychange',syncMusic)
  window.addEventListener('pagehide',()=>player?.stop())

  // A damped resonator. Retune at control rate instead of calculating
  // coefficients for every sample as the mouth opens and closes.
  function resonance(width){
    const r=Math.exp(-Math.PI*width/rate)
    let a=0,x1=0,x2=0,y1=0,y2=0
    return (input,hz)=>{
      if(hz){
        const angle=tau*hz/rate
        a=2*r*Math.cos(angle)
      }
      const y=(1-r)*(input-x2)+a*y1-r*r*y2
      x2=x1;x1=input
      y2=y1;y1=y
      return y
    }
  }
  const clamp=x=>Math.min(1,Math.max(0,x))
  const puff=(x,start,end,inTime,outTime)=>clamp((x-start)/inTime)*clamp((end-x)/outTime)

  function bodySound(name,take){
    const burp=name==='burp',mega=name==='megaFart'
    const chest=resonance(115),low=resonance(130),mid=resonance(205),high=resonance(400)
    const pitch=(burp?[58,74,63,52]:mega?[46,53,41]:[55,81,39,66])[take]
    let phase=1,pitchDrift=1,force=1,openness=.5,flutter=0,air=0
    return (t,x,noise,i)=>{
      // Each closure is a little different. Avoid a repeating oscillator buzz.
      air+=.39*(noise-air)
      if(phase>=1){
        phase-=1
        pitchDrift=.7+.6*Math.random()
        openness=.32+.23*Math.random()
        force=.46+.64*Math.random()
      }
      flutter+=.004*(noise-flutter)
      const retune=!(i%32)
      if(burp){
        // A rough glottal source excites a changing set of vowel formants.
        // Air comes in before the voice and escapes after the last gulp.
        const open=sin(Math.PI*x)**.7,throat=open*(.83+.14*sin(t*24+take)+flutter)
        const pulse=phase<openness?sin(Math.PI*phase/openness):
          -3.2*sin(Math.PI*clamp((phase-openness)*8))
        phase+=pitch*pitchDrift*(.78+.49*open-.21*x+flutter+.1*sin(t*45))/rate
        const hiccup=take%2?1-.89*puff(x,.62,.77,.067,.05):1
        const pressure=hiccup*puff(x,.055,.95,.085,.24)
        const source=(pulse*force+.42*air)*pressure
        const breath=air*(.37+.4*pressure)*puff(x,0,1,.04,.16)
        const voice=1.08*chest(source,retune&&145)+
          1.65*low(source+breath,retune&&300+315*throat)+
          .88*mid(source+breath,retune&&925+340*throat+take*45)+
          .36*high(source+breath,retune&&2120+350*throat)
        return .72*voice+.06*breath
      }
      // A fluttering valve: short asymmetric pulses, turbulent air, and a
      // pinched last squeak. The individual takes have different phrasing.
      const last=[.78,.71,.84,.65][take]
      const tail=puff(x,last,1,.024,.10)
      const double=take%2===0?1-.94*puff(x,.3,.44,.03,.045):1
      const pressure=double*puff(x,0,last-.025,.025,.095)+tail*(take===2 ? .5 : .82)
      const squeeze=take===2?0:tail
      const freq=pitch*(1.4-.85*x+(2.2+1.6*x)*squeeze+.23*sin(t*33+take)+flutter*2)
      const flap=phase<openness?sin(Math.PI*phase/openness):-.61*sin(Math.PI*(phase-openness)/(1-openness))
      const slap=Math.exp(-phase*15)
      phase+=Math.max(19,freq*pitchDrift)/rate
      const snap=Math.exp(-phase*7)*sin(phase*tau*3)
      const jet=force*(flap+.64*slap+1.25*snap+air*(.19+1.15*slap))
      const rasp=low(jet,retune&&210+185*squeeze)+
        .64*mid(jet,retune&&540+210*squeeze+150*sin(t*18))+
        .32*high(jet,retune&&1550+360*sin(t*13))
      const blast=mega ? .6*sin(tau*(44*t+.66*(1-Math.exp(-49*t))))*Math.exp(-2.2*t) : 0
      return pressure*(.85*jet+1.65*rasp+.055*air)+blast
    }
  }

  function clink(t,noise,take){
    // Two different glasses, each with a short rim strike and decaying,
    // inharmonic partials. The tiny offset between them makes the clink.
    function glass(age,hz){
      if(age<0)return 0
      const u=tau*age*hz
      return (.54*sin(u)+.27*sin(u*1.004))*Math.exp(-5.4*age)+
        .44*sin(2.56*u)*Math.exp(-12*age)+.27*sin(4.16*u)*Math.exp(-23*age)+
        (.86*noise+.54*sin(.27*u))*Math.exp(-127*age)
    }
    return glass(t,1170+85*take)+.82*glass(t-.016-.004*take,1555-48*take)
  }
  function bite(t,take,noise,air,rumble){
    // Two bites: brittle cracks in the crust, then a short, pitched "nom".
    const gap=.19+take*.017,second=t>=gap,age=second?t-gap:t
    const crack=Math.exp(-56*age)+.75*Math.exp(-133*Math.abs(age-.036))+
      .52*Math.exp(-156*Math.abs(age-.069))
    const crunch=(.58*noise+1.6*air+1.1*rumble)*crack
    const pitch=(second?255:174)+take*11
    const u=tau*(pitch*age+1.55*(1-Math.exp(-45*age)))
    const nom=(.47*sin(u)+.19*sin(2*u)+.14*sin(3*u))*puff(age,.013,.18,.032,.105)
    return crunch+nom
  }
  function shove(t,x,take,noise,air,rumble){
    const contact=.057+take*.007
    const age=t-contact
    const swish=(air-rumble)*sin(Math.PI*x)**2
    if(age<0)return swish
    const thud=sin(tau*(88*age+.8*(1-Math.exp(-145*age))))
    const second=Math.max(0,age-.025)
    return swish+(.95*thud+1.42*air+.41*noise)*Math.exp(-27*age)+
      .6*sin(tau*129*second)*Math.exp(-31*second)+rumble*1.5*(1-x)
  }

  function synth(name,take){
    const seconds=durations[name][take],length=Math.ceil(seconds*rate)
    const clip=context.createBuffer(1,length,rate),out=clip.getChannelData(0)
    const body=['burp','fart','megaFart'].includes(name)?bodySound(name,take):null
    let phase=0,air=0,rumble=0,dc=0
    for(let i=0;i<length;i++){
      const t=i/rate,x=i/(length-1),noise=Math.random()*2-1
      air+=.24*(noise-air)
      rumble+=.055*(noise-rumble)
      let sample
      if(body){
        const v=body(t,x,noise,i)
        // Reject DC pressure, add two quiet early reflections.
        dc+=.006*(v-dc)
        sample=v-dc+(i>=421?.085*out[i-271]-.05*out[i-421]:0)
      }else switch(name){
        case 'beer':
          sample=clink(t,noise,take)
          break
        case 'pizza':
          sample=bite(t,take,noise,air,rumble)
          break
        case 'push':
          sample=shove(t,x,take,noise,air,rumble)
          break
        case 'jump':
          phase+=tau*(275+450*x)/rate
          sample=(sin(phase)+.21*sin(3*phase))*.54*(1-x)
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
      out[i]=.94*Math.tanh(sample)*Math.min(1,t/.003,(1-x)*seconds/.028)
    }
    return clip
  }
  function unlock(){
    try{
      if(!context||context.state==='closed'){
        const Audio=window.AudioContext||window.webkitAudioContext
        if(!Audio)return
        context=new Audio()
        player=null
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
    const count=durations[name].length,previous=lastTake.get(name)
    const take=previous==null?Math.floor(Math.random()*count):
      (previous+1+Math.floor(Math.random()*(count-1)))%count
    lastTake.set(name,take)
    const key=name+take
    if(!buffers.has(key))buffers.set(key,synth(name,take))
    const voice=context.createBufferSource()
    voice.buffer=buffers.get(key)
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
    tracks,
    get current(){return current},
    setTrack(id,mix=false){
      if(id!=='shuffle'&&!Object.hasOwn(tracks,id))return
      if(id===track&&(jazzMix===mix||current==='jazz')){
        jazzMix=mix
        return
      }
      if(id!==track){
        current=null
        queue=[]
      }
      jazzMix=mix
      player?.stop()
      player=null
      track=id
      syncMusic()
    },
    setMusic(enabled){music=enabled;syncMusic()},
    setLobby(visible){inLobby=visible;syncMusic()}
  }
})()
