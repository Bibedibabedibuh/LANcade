'use strict'
// Original 32-bar lounge arrangement. Each line is an eight-bar phrase.
// MIDI: bass root, second bass note, and the four notes under the right hand.
globalThis.createLobbyJazz=function(ctx,done){
  const beat=60/76,barSeconds=4*beat
  const chords={
    F9: [41,48,57,60,64,67], D7: [38,45,54,60,63,69],
    Gm: [43,38,58,62,65,69], C13:[36,43,58,62,64,69],
    Am: [45,40,55,59,60,64], D9: [38,45,54,60,64,69],
    F6: [41,36,57,62,67,72], Em: [40,46,55,58,62,65],
    A7: [33,40,55,58,61,64], Dm: [38,45,53,60,64,69],
    G13:[43,38,53,59,64,69], Bb: [34,41,57,60,62,65],
    Bbm:[34,41,55,60,61,65], C9: [36,43,52,58,62,67]
  }
  const form=[
    'F9 D7 Gm C13 Am D9 Gm C9',
    'F6 Em A7 Dm G13 Gm C13 F9',
    'Bb Bbm Am D7 Gm G13 Gm C13',
    'F9 D9 Gm C13 Am D7 Gm C9'
  ].join(' ').split(' ').map(key=>chords[key])
  // Pairs of swung eighth-note positions and pitches. Leave space for the keys.
  const melody=[
    [1,76,2,79,5,81], [0,78,3,75,5,72], [0,74,3,77,6,81], [1,79,4,76],
    [2,72,5,76,6,79], [0,78,3,76], [0,74,2,70,5,69], [],
    [1,72,2,76,5,79], [0,77,3,74,6,70], [1,73,4,76,7,79], [0,81,5,77],
    [1,76,4,74,6,71], [0,70,3,74], [1,76,2,79,5,74], [0,72],
    [0,77,3,81,5,84], [1,82,4,79,7,77], [0,76,3,72,5,71], [0,69,6,72],
    [0,74,3,77,4,81,7,79], [0,76,3,74,6,71], [0,70,5,69], [2,67],
    [1,76,2,79,5,81], [0,78,3,76,5,72], [0,74,3,77,6,81], [1,79,4,76],
    [0,72,3,71,5,69], [1,72,4,75,6,78], [0,77,3,74,5,70], [0,69,4,67]
  ]
  const rate=24000,tau=2*Math.PI,sin=Math.sin,exp=Math.exp
  function sample(seconds,fn){
    const b=ctx.createBuffer(1,Math.ceil(rate*seconds),rate),v=b.getChannelData(0)
    for(let i=0;i<v.length;i++){
      const t=i/rate
      v[i]=fn(t,Math.random()*2-1)*Math.min(1,t/.003,(v.length-1-i)/(rate*.05))
    }
    return b
  }
  // Sample the tines, strings and bars once. Transpose the buffers at playback.
  const keys=sample(3.6,t=>{
    const p=t*tau*261.63
    const tine=.72*exp(-7*t)*sin(2.002*p)+.19*exp(-22*t)*sin(5*p)
    return (.8*sin(p+tine)+.17*sin(1.997*p)*exp(-2*t))*exp(-1.28*t)*(.93+.07*sin(4*tau*t))
  })
  const bass=sample(2.7,(t,n)=>{
    const p=t*tau*82.41+.34*(1-exp(-65*t))
    return (.78*sin(p)+.42*sin(2*p)*exp(-1.7*t)+.21*sin(3*p)*exp(-3*t)+
      .1*sin(4.01*p)*exp(-5*t)+.045*n*exp(-60*t))*exp(-1.6*t)*Math.min(1,t/.012)
  })
  const vibes=sample(3.3,t=>{
    const p=t*tau*523.25
    return (sin(p)+.22*sin(4.01*p)*exp(-8*t)+.06*sin(9.2*p)*exp(-18*t))*
      exp(-1.45*t)*(.9+.1*sin(tau*5.1*t))*Math.min(1,t/.009)
  })
  let air=0
  const brush=sample(.64,(t,n)=>{
    air+=.39*(n-air)
    return (n-air)*(.52*exp(-23*t)+.17*sin(Math.PI*t/.64)**2)
  })
  const kick=sample(.38,t=>sin(tau*53*t+3.1*(1-exp(-56*t)))*exp(-12*t))
  const ride=sample(.78,(t,n)=>(n+.28*sin(3481*tau*t)+.22*sin(5787*tau*t))*exp(-6*t))
  const volume=ctx.createGain(),room=ctx.createConvolver(),wet=ctx.createGain()
  // Short stereo room around the piano and vibes. Keep the low end dry.
  const tail=ctx.createBuffer(2,Math.round(ctx.sampleRate*1.1),ctx.sampleRate)
  for(let ch=0;ch<2;ch++){
    const v=tail.getChannelData(ch)
    let low=0
    for(let i=Math.round(.018*ctx.sampleRate);i<v.length;i++){
      low+=.35*(Math.random()*2-1-low)
      v[i]=low*exp(-6*i/v.length)
    }
  }
  room.buffer=tail
  wet.gain.value=.26
  room.connect(wet).connect(volume)
  volume.connect(ctx.destination)
  const voices=new Set()
  function note(buffer,time,level,pitch=0,pan=0,length=0){
    const src=ctx.createBufferSource(),gain=ctx.createGain(),stereo=ctx.createStereoPanner()
    src.buffer=buffer
    src.playbackRate.value=2**(pitch/12)
    gain.gain.value=level
    stereo.pan.value=pan
    src.connect(gain).connect(stereo).connect(volume)
    if(buffer===keys||buffer===vibes)stereo.connect(room)
    voices.add(src)
    src.onended=()=>voices.delete(src)
    // When resuming mid-bar, skip notes that already ended.
    const age=Math.max(0,ctx.currentTime-time)
    if((length&&age>=length+.2)||age*src.playbackRate.value>=buffer.duration){
      voices.delete(src)
      return
    }
    src.start(Math.max(ctx.currentTime,time),age*src.playbackRate.value)
    if(length){
      gain.gain.setTargetAtTime(0,time+length,.035)
      src.stop(time+length+.2)
    }
  }
  function bar(index,start){
    const [root,fifth,...voicing]=form[index]
    const at=e=>start+(Math.floor(e/2)+(e%2)*.58)*beat
    const hits=[[0,5],[1,4,7],[0,3,6],[1,5]][index%4]
    for(const e of hits){
      voicing.forEach((m,k)=>note(keys,at(e)+.014+k*.012,(e===0 ? .033 : .025)*(1-.05*k),
        m-60,-.34+k*.13,(e===7 ? .42 : e===0?1.95:1.02)*beat))
    }
    note(bass,at(0),.074,root-40,0,1.66*beat)
    note(bass,at(4),.058,fifth-40,0,(index%2 ? .87 : 1.5)*beat)
    if(index%2){
      const next=form[(index+1)%form.length][0]
      note(bass,at(6),.046,next+(next>fifth?-1:1)-40,0,.8*beat)
    }
    for(const e of [0,4])note(kick,at(e),e===0 ? .04 : .025)
    for(const e of [2,6])note(brush,at(e)+.026,.041,0,-.32)
    for(const e of [0,2,3,4,6,7])note(ride,at(e)+.01,e%2 ? .006 : .01,e%2?-1:0,.36)
    const line=melody[index]
    for(let i=0;i<line.length;i+=2){
      const e=line[i]
      note(vibes,at(e)+.033,e%2 ? .022 : .027,line[i+1]-72,.26,at(line[i+2]??(e+4))-at(e))
    }
  }
  let timer,nextBar,origin,elapsed=0
  function schedule(){
    const now=ctx.currentTime
    // Skip missed bars if timers were throttled while audio kept running.
    nextBar=Math.max(nextBar,Math.floor((now-origin)/barSeconds))
    const nextTime=origin+nextBar*barSeconds
    if(done&&nextBar>=form.length){
      if(now>=origin+form.length*barSeconds){
        stop()
        volume.disconnect()
        done()
      }
      return
    }
    if(nextTime>now+.4)return
    bar(nextBar%form.length,nextTime)
    nextBar++
  }
  function play(){
    if(timer)return
    volume.gain.cancelScheduledValues(ctx.currentTime)
    volume.gain.setValueAtTime(0,ctx.currentTime)
    volume.gain.setTargetAtTime(1,ctx.currentTime,.25)
    origin=ctx.currentTime+.04-elapsed
    if(done)volume.gain.setTargetAtTime(0,Math.max(ctx.currentTime,origin+form.length*barSeconds-.6),.14)
    nextBar=Math.floor(elapsed/barSeconds)
    timer=setInterval(schedule,165)
    schedule()
  }
  function stop(){
    if(!timer)return
    clearInterval(timer);timer=null
    const now=ctx.currentTime
    elapsed=Math.max(0,now-origin)
    volume.gain.cancelScheduledValues(now)
    volume.gain.setTargetAtTime(0,now,.04)
    for(const voice of voices)voice.stop(now+.2)
  }
  return {play,stop,bar,barSeconds}
}
