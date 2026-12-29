// Original 4/4 arcade score, one column per eighth note. Zero is a rest.
const chords = [
  [38,53,57,62], [38,53,57,62], [34,53,58,62], [36,52,55,60],
  [38,53,57,62], [41,53,57,60], [36,52,55,60], [33,52,57,61]
]
const lead = [
  [74,0,77,79,81,0,77,0], [74,0,72,74,0,69,72,0],
  [70,0,74,77,82,0,81,77], [79,0,0,74,76,0,72,0],
  [74,77,81,0,86,0,84,81], [77,0,81,84,81,0,77,0],
  [76,79,84,0,79,76,74,72], [73,0,76,0,81,79,76,73]
]
const bridge = [
  [62,0,65,0,69,0,0,72], [74,0,0,69,72,0,69,0],
  [70,0,0,65,70,72,74,0], [72,0,67,0,64,0,0,60],
  [62,0,69,0,74,77,74,0], [72,0,0,69,65,0,69,0],
  [67,0,72,0,76,0,79,76], [73,0,69,0,0,76,79,81]
]
const hz=n=>440*2**((n-69)/12)

export class RaceMusic {
  constructor(){
    this.origin=null
    this.enabled=true
    this.section=0
    this.half=250
    this.beats=null
    this.offset=0
  }
  setup(c){
    this.ctx=c
    this.mix=c.createGain()
    this.mix.connect(c.destination)
    this.noise=c.createBuffer(1,Math.floor(c.sampleRate*.2),c.sampleRate)
    const samples=this.noise.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
  }
  unlock(){
    if(!this.enabled)return
    try{
      if(!this.ctx){
        this.setup(new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'}))
        this.timer=setInterval(()=>this.schedule(),24)
      }
      if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{})
    }catch{}
  }
  mute(value){
    this.enabled=!value
    if(!value)this.unlock()
    if(this.mix)this.mix.gain.setTargetAtTime(value?0:1,this.ctx.currentTime,.008)
  }
  // The audio thread owns note times. Network packets only tune the estimate
  // of the gate opening, never restart an already scheduled quarter note.
  sync(origin,interval,section,reset=false,beats=null){
    if(reset||this.origin===null||Math.abs(origin-this.origin)>120||interval!==2*this.half)this.clearQueue()
    this.origin=origin
    this.half=interval/2
    this.section=section
    this.beats=beats
    this.schedule()
  }
  clearQueue(){
    this.next=null
    if(this.bus){this.bus.disconnect();this.bus=null}
  }
  stop(){
    this.clearQueue()
    this.origin=null
    this.intensity=0
    this.stage=0
    this.neon=false
  }
  close(){
    this.stop()
    clearInterval(this.timer)
    this.ctx?.close().catch(()=>{})
    this.ctx=this.noise=this.mix=null
  }
  schedule(){
    const c=this.ctx
    if(!this.enabled||this.origin===null||c?.state!=='running'||document.hidden)return
    const stamp=c.getOutputTimestamp?.()
    // Sample both clocks once. currentTime can advance a render quantum
    // while building the nodes. Ignore stale timestamps after suspension.
    const now=performance.now(), audioNow=c.currentTime
    const age=now-stamp?.performanceTime
    const measured=(audioNow-stamp?.contextTime)*1000-age
    const delay=stamp?.contextTime>0&&age>=-20&&age<250&&measured>=0&&measured<=500
      ? measured : Math.min(500,1000*((c.baseLatency||0)+(c.outputLatency||0)))
    const elapsed=now+delay-this.origin-this.offset
    // Do not play catch-up notes after an interrupted tab or sleeping phone.
    this.next=Math.max(this.next??-8,Math.ceil((elapsed-32)/this.half))
    while(this.next*this.half<elapsed+175){
      const offset=this.next*this.half-elapsed
      this.step(this.next++,audioNow+Math.max(.002,offset/1000))
    }
  }
  synth(bus,t,type,from,to,duration,volume,attack=.004){
    if(volume<=0)return
    const c=this.ctx, osc=c.createOscillator(), envelope=c.createGain()
    osc.type=type
    osc.frequency.setValueAtTime(from,t)
    if(to!==from)osc.frequency.exponentialRampToValueAtTime(to,t+duration*.88)
    envelope.gain.setValueAtTime(.0001,t)
    envelope.gain.exponentialRampToValueAtTime(volume,t+attack)
    envelope.gain.exponentialRampToValueAtTime(.0001,t+duration)
    osc.connect(envelope).connect(bus)
    osc.start(t);osc.stop(t+duration+.01)
  }
  // Hold pitched notes through the beat, leaving a short rest for the next
  // attack. A slight detune gives the lead its two-voice arcade character.
  note(t,type,pitch,duration,volume,bus=this.bus){
    const c=this.ctx, osc=c.createOscillator(), envelope=c.createGain()
    osc.type=type
    osc.frequency.value=pitch
    envelope.gain.setValueAtTime(0,t)
    envelope.gain.linearRampToValueAtTime(volume,t+.008)
    envelope.gain.linearRampToValueAtTime(volume*.52,t+duration*.58)
    envelope.gain.exponentialRampToValueAtTime(.0001,t+duration)
    osc.connect(envelope).connect(bus)
    osc.start(t);osc.stop(t+duration+.005)
  }
  drum(t,cutoff,volume,length,bus=this.bus){
    const c=this.ctx, noise=c.createBufferSource(), filter=c.createBiquadFilter(), env=c.createGain()
    noise.buffer=this.noise
    filter.type='highpass';filter.frequency.value=cutoff
    env.gain.setValueAtTime(volume,t)
    env.gain.exponentialRampToValueAtTime(.0001,t+length)
    noise.connect(filter).connect(env).connect(bus)
    noise.start(t);noise.stop(t+length+.002)
  }
  snap(t){
    const c=this.ctx, noise=c.createBufferSource(), filter=c.createBiquadFilter(), env=c.createGain()
    noise.buffer=this.noise
    filter.type='bandpass'
    filter.frequency.setValueAtTime(4200,t)
    filter.frequency.exponentialRampToValueAtTime(850,t+.06)
    env.gain.setValueAtTime(.035,t)
    env.gain.linearRampToValueAtTime(.19,t+.012)
    env.gain.exponentialRampToValueAtTime(.0001,t+.098)
    noise.connect(filter).connect(env).connect(this.mix)
    noise.start(t);noise.stop(t+.1)
  }
  step(n,t){
    if(globalThis.LANcadeAudio?.music===false)return
    if(!this.bus){
      this.bus=this.ctx.createGain()
      this.bus.gain.value=.63 // -4 dB for the backing track, independent of hit feedback
      this.bus.connect(this.mix)
    }
    const tick=n%2===0,down=n%8===0,bar=Math.floor(n/8)%8,i=n%8,part=this.section
    const unit=this.half/250
    const play=(...v)=>this.synth(this.bus,t,...v)
    // Keep the kick steady through rests. Only the count-in and playable
    // beats get the bright woodblock that carries on small speakers.
    if(tick){
      const accent=n<0||this.beats===null||this.beats.includes(n*this.half)
      play('sine',175,44,.205*unit,accent||n===0 ? .28 : .19,.002)
      if(accent)
        play('triangle',down?1568:1175,710,.07,(down ? .29 : .26)*(globalThis.lcPersonal?.beat??100)/100,.001)
      if(n<0)play('square',n%4===0?494:330,330,.11,.056)
    }
    if(n<0)return
    if(this.stage>=1&&down)this.drum(t,3600,.038,.15)
    if(this.stage>=3&&tick)this.drum(t+this.half/2000,5300,.026,.062)
    if(this.neon&&!tick)this.note(t,'sawtooth',hz(chords[bar][0]+12),.11,.018)
    // Double the existing bass and accent the offbeat as the streak grows.
    if(this.intensity>=1&&tick)this.drum(t,3600,.032,.06)
    if(this.intensity>=2&&!tick)this.note(t,'triangle',hz(chords[bar][0]+24),.11,.05)
    if(this.intensity===3)this.drum(t+this.half/2000,5300,.04,.055)
    if(i===2||i===6){
      this.drum(t,1250,.116,.14)
      play('triangle',240,110,.095,.105)
    }
    if(!tick)this.drum(t,6400,.045,.06)
    const [root,...voicing]=chords[bar]
    const bass=hz(root+[0,12,0,7,0,12,0,i===7&&bar===7?4:7][i])
    this.note(t,'triangle',bass,(tick ? .245 : .17)*unit,tick ? .146 : .087)
    this.note(t,'triangle',bass*2,.15*unit,.035)
    if(i===1||i===5||part>0&&!tick){
      for(const note of voicing)this.note(t,'square',hz(note),.15*unit,.016)
    }
    if(i===0||i===4)for(const note of voicing)this.note(t,'triangle',hz(note),.96*unit,.024)
    const melody=(Math.floor(n/64)%2===0?lead:bridge)[bar]
    const note=melody[i]
    if(note){
      const pitch=hz(note)
      const length=(i!==7&&!melody[i+1] ? .46 : .224)*unit
      this.note(t,'triangle',pitch,length,.091)
      this.note(t,'square',pitch*1.004,length*.85,.028)
      if(part>0)this.note(t,'triangle',pitch/2,length,.056)
      if(part>1)this.note(t+.125*unit,'triangle',pitch*2,.114*unit,.032)
    }
    if(part>0&&!tick)this.drum(t+.125*unit,4800,.026,.043)
    if(bar===7&&i===7)for(const d of [.075,.15])this.drum(t+d*unit,1950,.055,.075*unit)
  }
  // Physical contact is local. The pitched judgement still requires a reply.
  tap(t=this.ctx?.currentTime){
    if(globalThis.LANcadeAudio?.effects===false||!this.enabled||t==null)return
    this.snap(t)
    this.synth(this.mix,t,'triangle',880,165,.082,.14,.001)
  }
  stroke(grade,beatMs,index=0,t,contact=true){
    if(globalThis.LANcadeAudio?.effects===false)return
    if(!this.enabled||!this.ctx)return
    if(t==null){
      if(this.ctx.state!=='running')return
      t=this.ctx.currentTime
    }
    // Pick notes from the chord at the judged beat, even when confirmation
    // arrives just across a bar line. Never wait for the next music tick.
    const bar=Math.floor(Math.max(0,beatMs)/(8*this.half))%chords.length
    const [root,...voicing]=chords[bar]
    if(grade==='miss'){
      const pitch=hz(root+12)
      this.drum(t,850,.074,.09,this.mix)
      this.synth(this.mix,t,'triangle',pitch*3,pitch,.32,.18,.002)
      this.synth(this.mix,t+.068,'sawtooth',pitch*1.5,pitch*.5,.34,.12)
      this.synth(this.mix,t+.135,'triangle',pitch,pitch*.5,.25,.13)
      return
    }
    const high=grade==='perfect'||grade==='bonus'
    const pitch=hz(voicing[index%3]+24)
    // The dry crack marks the impact. A bell climbs through the current
    // triad as the player completes a group.
    if(contact)this.tap(t)
    this.note(t+.008,'triangle',pitch,.14,.109,this.mix)
    if(high)this.synth(this.mix,t+.024,'sine',pitch*2,pitch*2,.24,.055)
    if(grade==='bonus'){
      this.note(t+.069,'triangle',hz(root+43),.132,.087,this.mix)
      this.note(t+.132,'triangle',hz(root+48),.19,.085,this.mix)
    }
  }
  effect(hz,duration=.08,volume=.04,to=hz,delay=0){
    if(globalThis.LANcadeAudio?.effects===false)return
    if(this.enabled&&this.ctx?.state==='running')
      this.synth(this.mix,this.ctx.currentTime+delay,'triangle',hz,to,duration,volume)
  }
}
