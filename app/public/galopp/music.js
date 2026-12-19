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
  sync(origin,interval,section,reset=false){
    if(reset||this.origin===null||Math.abs(origin-this.origin)>120)this.stop()
    this.origin=origin
    this.half=interval/2
    this.section=section
    this.schedule()
  }
  stop(){
    this.origin=null
    this.next=null
    if(this.bus){this.bus.disconnect();this.bus=null}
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
    if(!this.bus){this.bus=c.createGain();this.bus.connect(this.mix)}
    const now=performance.now()
    const stamp=c.getOutputTimestamp?.()
    const delay=stamp?.contextTime>0
      ? c.currentTime-stamp.contextTime-(now-stamp.performanceTime)/1000
      : (c.baseLatency||0)+(c.outputLatency||0)
    const speaker=now+Math.max(0,Math.min(180,delay*1000))
    const elapsed=speaker-this.origin
    // Do not play catch-up notes after an interrupted tab or sleeping phone.
    this.next=Math.max(this.next??-12,Math.ceil((elapsed-32)/this.half))
    while(this.next*this.half<elapsed+175){
      const offset=this.next*this.half-elapsed
      this.step(this.next++,c.currentTime+Math.max(.002,offset/1000))
    }
  }
  synth(bus,t,type,from,to,duration,volume,attack=.004){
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
  note(t,type,pitch,duration,volume){
    const c=this.ctx, osc=c.createOscillator(), envelope=c.createGain()
    osc.type=type
    osc.frequency.value=pitch
    envelope.gain.setValueAtTime(0,t)
    envelope.gain.linearRampToValueAtTime(volume,t+.008)
    envelope.gain.linearRampToValueAtTime(volume*.52,t+duration*.58)
    envelope.gain.exponentialRampToValueAtTime(.0001,t+duration)
    osc.connect(envelope).connect(this.bus)
    osc.start(t);osc.stop(t+duration+.005)
  }
  drum(t,cutoff,volume,length){
    const c=this.ctx, noise=c.createBufferSource(), filter=c.createBiquadFilter(), env=c.createGain()
    noise.buffer=this.noise
    filter.type='highpass';filter.frequency.value=cutoff
    env.gain.setValueAtTime(volume,t)
    env.gain.exponentialRampToValueAtTime(.0001,t+length)
    noise.connect(filter).connect(env).connect(this.bus)
    noise.start(t);noise.stop(t+length+.002)
  }
  step(n,t){
    const tick=n%2===0,down=n%8===0,bar=Math.floor(n/8)%8,i=n%8,part=this.section
    const play=(...v)=>this.synth(this.bus,t,...v)
    // A kick and a bright woodblock share each playable stroke. The block
    // keeps the pulse audible on small speakers with little low end.
    if(tick){
      play('sine',175,44,.205,.28,.002)
      play('triangle',down?1568:1175,710,.063,down ? .17 : .12,.001)
      if(n<0)play('square',n%4===0?494:330,330,.11,.056)
    }
    if(n<0)return
    if(i===2||i===6){
      this.drum(t,1250,.116,.14)
      play('triangle',240,110,.095,.105)
    }
    if(!tick)this.drum(t,6400,.045,.06)
    const [root,...voicing]=chords[bar]
    const bass=hz(root+[0,12,0,7,0,12,0,i===7&&bar===7?4:7][i])
    this.note(t,'triangle',bass,tick ? .245 : .17,tick ? .146 : .087)
    this.note(t,'triangle',bass*2,.15,.035)
    if(i===1||i===5||part>0&&!tick){
      for(const note of voicing)this.note(t,'square',hz(note),.15,.016)
    }
    if(i===0||i===4)for(const note of voicing)this.note(t,'triangle',hz(note),.96,.024)
    const melody=(Math.floor(n/64)%2===0?lead:bridge)[bar]
    const note=melody[i]
    if(note){
      const pitch=hz(note)
      const length=i!==7&&!melody[i+1] ? .46 : .224
      this.note(t,'triangle',pitch,length,.091)
      this.note(t,'square',pitch*1.004,length*.85,.028)
      if(part>0)this.note(t,'triangle',pitch/2,length,.056)
      if(part>1)this.note(t+.122,'triangle',pitch*2,.114,.032)
    }
    if(part>0&&!tick)this.drum(t+.125,4800,.026,.043)
    if(bar===7&&i===7)for(const d of [.075,.151])this.drum(t+d,1950,.055,.075)
  }
  effect(hz,duration=.08,volume=.04,to=hz,delay=0){
    if(this.enabled&&this.ctx?.state==='running')
      this.synth(this.mix,this.ctx.currentTime+delay,'triangle',hz,to,duration,volume)
  }
}
