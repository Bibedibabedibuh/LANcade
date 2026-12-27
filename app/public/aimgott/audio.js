// Local PCM synthesis. One sample clock keeps the timbre independent of device rate.
const RATE = 44100
const tau = 2*Math.PI
const STEP = 60 / 96 / 4
const roots = [0,0,-2,-2,-4,-4,-5,-5]
const hz = n => 73.416 * 2 ** (n / 12)
const cues = {count:[31], go:[38], finish:[24,31,36]}

// Very short filtered noise bursts model air pressure, grit and moving parts.
// Durations here and in the patches below are in milliseconds.
function sample(c,ms,paint){
  const buf = c.createBuffer(2,Math.ceil(RATE*ms/1000),RATE)
  const left = buf.getChannelData(0), right = buf.getChannelData(1)
  const index = t => Math.round(t*.001*RATE)
  function noise(t,span,f,q,level,pan=0,rise=.35){
    const w=tau*f/RATE, a=Math.sin(w)/(2*q), b=a/(1+a)
    const p=2*Math.cos(w)/(1+a), r=(a-1)/(1+a)
    let x1=0,x2=0,y1=0,y2=0
    // Unit-power bandpass with a short attack and an exponential tail.
    let env=level*Math.sqrt(3/b)
    const decay=Math.exp(-5/index(span)), attack=Math.exp(-5/index(rise))
    let start=1
    for(let i=index(t), end=Math.min(left.length,i+index(span));i<end;i++){
      const x=Math.random()*2-1, y=b*(x-x2)+p*y1+r*y2
      x2=x1;x1=x;y2=y1;y1=y
      const v=y*env*(1-start)
      left[i]+=v*(1-pan); right[i]+=v*(1+pan)
      env*=decay; start*=attack
    }
  }
  function ring(t,span,f,level,pan=0,drop=0){
    let phase=0, extra=drop
    const decay=Math.exp(-6/index(span)), glide=Math.exp(-15/index(span))
    for(let i=index(t), end=Math.min(left.length,i+index(span));i<end;i++){
      const v=Math.sin(phase)*level
      left[i]+=v*(1-pan); right[i]+=v*(1+pan)
      phase+=tau*(f+extra)/RATE
      level*=decay; extra*=glide
    }
  }
  function metal(t,level,f){
    noise(t,17,f*2.7,.8,.42*level,.11)
    noise(t+3,39,f*.52,1.3,.24*level,.08)
    ring(t,43,f,.22*level,.06)
    ring(t+1,60,f*2.16,.11*level,.18)
  }
  paint({noise,ring,metal})
  return buf
}

const shots = {
  // Damped muzzle pulse, spectral centre, spread, mechanical action.
  pistol:{low:147,body:605,crack:3350,length:72,level:.72,action:62},
  m4:{low:115,body:740,crack:1900,length:67,level:.66,action:43},
  ak:{low:89,body:350,crack:1670,length:122,level:.77,action:67},
  awp:{low:61,body:235,crack:1260,length:260,level:.86,action:370}
}

function gunshot(c,id){
  const {low,body,crack,length:L,level,action} = shots[id]
  const heavy=id==='awp'
  const buf = sample(c,heavy ? 1160 : 405+L*2,({noise,ring,metal})=>{
    // Sharp leading edge, then the short barrel resonance and turbulent blast.
    const tight=id==='m4'
    noise(0,8,7100,.6,tight ? .24 : .68)
    noise(.65,28,crack,1.1,tight ? .26 : .52)
    noise(1.3,L*.66,body*2.3,.7,tight ? .14 : .41)
    noise(2,L,body,tight ? 3.4 : 1.75,.56)
    ring(1.7,L*.94,low,.97,0,low*1.35)
    ring(2.4,L*.53,body*.72,.46,0,90)
    noise(4,L*1.35,low*1.5,.87,.41,0,6)
    if(id==='pistol'){
      noise(3,68,3350,.9,.42)
      ring(5,88,1760,.19,.1)
      // The ejected casing skips twice on concrete.
      for(const [t,v] of [[254,.04],[324,.016]]){
        ring(t,119,3420,v,.51)
        ring(t,86,6190,v*.68,.38)
        noise(t,22,3920,.74,v*1.25,.46)
      }
    }
    if(tight){
      ring(2,69,302,.73,0,180)
      noise(21,46,325,2,.41)
    }
    if(id==='ak'){
      noise(8,91,648,2.1,.56)
      noise(18,115,2370,2.2,.26,.04)
      ring(9,124,307,.51,.07,60)
    }
    if(heavy){
      noise(2,84,4300,.67,.59)
      noise(12,265,916,.6,.38,.03,15)
      noise(17,250,117,.66,.45,0,11)
      noise(68,570,168,.8,.21,-.05,29)
      noise(141,513,470,.72,.098,-.22,106)
    }
    // Soft, decorrelated outdoor wash. Early reflections are added below.
    for(const side of [-1,1]){
      const t=side<0 ? 44 : 59
      noise(t,175+L,440,.65,.056,.55*side,42)
      noise(t+50,280+L,188,.84,.038,.68*side,93)
      noise(t+82,226+L,1350,.72,.016,.72*side,68)
    }
    if(!heavy){
      metal(action*.48,.26,1470)
      metal(action,tight ? .56 : .49,id==='ak' ? 803 : 1120)
      metal(action+7,.22,1770)
    }else{
      // The manual action unlocks, draws back, returns and seats.
      metal(337,.42,1220)
      metal(358,.22,2180)
      noise(368,190,1400,.67,.12,.18,96)
      noise(398,136,3800,1.3,.049,.12,71)
      metal(454,.63,822)
      metal(461,.31,1650)
      noise(619,235,990,.89,.13,.14,114)
      noise(642,115,3410,1.7,.052,.11,89)
      metal(731,.73,986)
      metal(743,.34,2015)
      metal(804,.48,630)
      metal(811,.24,1610)
    }
  })
  // Short, progressively darker returns from the sides of the yard. Keep
  // the primary transient centred even on a phone downmixed to mono.
  for(let side=0;side<2;side++){
    const data=buf.getChannelData(side)
    const direct=data.slice(0,Math.round(RATE*Math.min(.15,.001*L)))
    const delays=side ? [16,39,73,137,231] : [12,47,83,122,249]
    const gains=heavy ? [.21,-.18,.15,-.13,.089] : [.20,-.16,.108,-.075,.046]
    delays.forEach((delay,k)=>{
      const start=Math.round(RATE*delay*.001)
      let lp=0
      for(let i=0;i<direct.length;i++){
        lp+=(direct[i]-lp)*(.39/(1+k))
        data[i+start]+=lp*gains[k]
      }
    })
    for(let i=0;i<data.length;i++) data[i]=level*Math.tanh(data[i])
  }
  return buf
}

// Short metal and gravel impacts replace pitched UI bleeps during fire.
function makeEffects(c){
  const hit=sample(c,510,({metal,ring})=>{
    metal(0,.35,794)
    for(const [f,d,v] of [[961,312,.106],[1557,495,.074],[2706,219,.052],[4180,131,.037]])
      ring(1,d,f,v)
    ring(13,290,949,.036,-.32)
  })
  const miss=sample(c,206,({noise})=>{
    noise(0,57,585,1.25,.071)
    noise(7,119,2590,.8,.028,.27)
    noise(46,114,1860,1.6,.016,-.38)
  })
  const appear=sample(c,190,({metal,noise})=>{
    metal(0,.14,820)
    noise(12,104,660,1,.038,-.12,59)
    metal(69,.30,455)
  })
  return {hit,miss,appear}
}

export class Soundtrack {
  unlock(){
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
    if(!Audio || this.closed) return
    try {
      if(!this.ctx){
        const c = new Audio()
        this.setup(c)
        c.onstatechange = () => this.sync()
      }
      if(this.ctx.state !== 'running') this.ctx.resume().catch(()=>{})
      this.sync()
    } catch { this.close() }
  }
  setup(c){
    this.ctx = c
    this.master = c.createGain()
    this.master.gain.value = this.muted ? 0 : 1
    // Transparent for ordinary levels. Guard overlapping automatic fire,
    // impacts and the background beat with a soft knee.
    const guard = c.createWaveShaper()
    guard.curve = Float32Array.from({length:2049},(_,i)=>{
      const x=i/1024-1, a=Math.abs(x)
      return a<.78 ? x : Math.sign(x)*(.78+.18*Math.tanh((a-.78)/.18))
    })
    this.master.connect(guard).connect(c.destination)
    this.music = c.createGain()
    this.music.connect(this.master)
    this.shots = new Map(Object.keys(shots).map(id=>[id,[gunshot(c,id),gunshot(c,id)]]))
    this.fx = makeEffects(c)
    this.noise = c.createBuffer(1,Math.ceil(RATE*.15),RATE)
    const samples = this.noise.getChannelData(0)
    for(let i=1;i<samples.length;i++) samples[i]=(Math.random()-.5)-samples[i-1]*.45
  }
  mute(value){
    this.muted = !!value
    if(!this.ctx) return
    this.master.gain.setTargetAtTime(this.muted ? 0 : 1,this.ctx.currentTime,.008)
    this.sync()
  }
  play(value){
    this.playing = !!value
    this.sync()
  }
  sync(){
    if(!this.ctx) return
    const active = globalThis.LANcadeAudio?.music!==false && this.playing && !this.muted && this.ctx.state === 'running'
    if(!!this.timer === !!active) return
    this.music.gain.setTargetAtTime(active ? 1 : 0,this.ctx.currentTime,.02)
    clearInterval(this.timer)
    this.timer = null
    if(!active) return
    let step = 0, next = this.ctx.currentTime+.015
    const queue = () => {
      const now = this.ctx.currentTime
      // Never replay a backlog after a stall on a phone.
      next = Math.max(next,now)
      while(next<now+.14){
        this.beat(step,next)
        next += STEP
        step = (step+1)%128
      }
    }
    queue()
    this.timer = setInterval(queue,50)
  }
  note(bus,t,wave,frequency,duration,volume,to){
    const c = this.ctx, gain = c.createGain()
    const src = wave ? c.createOscillator() : c.createBufferSource()
    if(wave){
      src.type = wave
      src.frequency.setValueAtTime(frequency,t)
      if(to) src.frequency.exponentialRampToValueAtTime(to,t+duration*.75)
    }else src.buffer = this.noise
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(volume,t+.004)
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
    src.connect(gain).connect(bus)
    src.start(t)
    src.stop(t+duration)
  }
  beat(step,t){
    const i = step%16, f = hz(roots[step>>4])
    const play = (...args) => this.note(this.music,t,...args)
    if(i===0 || i===10) play('sine',106,.18,.07,47)
    if(i===0 || i===6 || i===10) play('triangle',f,i===0 ? .8 : .36,.061)
    if(i===3 || i===14) play('sine',f*3,.36,.025)
    if(i===4 || i===12) play(null,0,.087,.033)
    if(i%4===2) play(null,0,.039,.017)
  }
  effect(name,weapon,delay=0){
    if(this.muted || this.ctx?.state !== 'running') return
    this.trigger(name,weapon,this.ctx.currentTime+delay)
  }
  trigger(name,weapon,t){
    if(globalThis.LANcadeAudio?.effects===false)return
    const sampleAt = (buffer,at,pitch,volume) => {
      const source = this.ctx.createBufferSource(), gain = this.ctx.createGain()
      source.buffer = buffer
      source.playbackRate.value = pitch
      gain.gain.value = volume
      source.connect(gain).connect(this.master)
      source.start(at)
    }
    if(name==='shoot'||name==='remoteShot'){
      const variants = this.shots.get(weapon) ?? this.shots.get('pistol')
      const buffer = variants[0]
      variants.reverse()
      const level=name==='remoteShot'?.3:1
      sampleAt(buffer,t,.983+Math.random()*.034,level*(.955+Math.random()*.045))
      return
    }
    if(name==='hit' || name==='rival'){
      sampleAt(this.fx.hit,t+.046,.965+Math.random()*.07,name==='hit'?1:.37)
      return
    }
    if(name==='appear' || name==='miss'){
      sampleAt(this.fx[name],t + (name==='miss' ? .06 : 0),.94+Math.random()*.12,1)
      return
    }
    const notes = cues[name]
    if(!Array.isArray(notes)) return
    const duration = name==='finish' ? .47 : .2
    notes.forEach((n,i)=>{
      const f=hz(n), at=t+i*duration*.24
      const level = .09
      this.note(this.master,at,'sine',f,duration,level)
      this.note(this.master,at,'triangle',f*2,duration*.53,level*.34)
    })
  }
  close(){
    clearInterval(this.timer)
    this.closed = true
    if(!this.ctx) return
    this.ctx.onstatechange = null
    this.ctx.close().catch(()=>{})
    this.ctx = this.music = this.master = this.noise = this.shots = this.fx = null
  }
}
