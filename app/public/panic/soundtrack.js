// The supplied MIDI arrangements keep their timing, dynamics and controllers.
// Synth voices, tape drift and the stereo returns are local to Panel Panic.
const banks=new WeakMap()
function instruments(ctx){
  if(banks.has(ctx))return banks.get(ctx)
  const bank={}
  // One-second tables at A3. The lower parts and drum bodies stay centred.
  const waves={
    sine:[1],triangle:[1,0,-.11,0,.04,0,-.02],
    pulse:[.79,.22,-.19,-.17,.04,.09],saw:[.66,.33,.22,.165,.132,.11],
    bass:[.88,.46,.30,.18,.12,.08,.07,.045,.03],keys:[.88,.16,-.21,.055,.12],
    kick:[.95,.23,.09],
    pad:[.68,.37,.22,.14,.08,.05],glass:[.9,.06,.17,0,.05,.08]
  }
  for(const [name,partials] of Object.entries(waves)){
    const spread=({keys:.19,pulse:.18,saw:.29,pad:.34,glass:.16})[name]
    const wave=bank[name]=ctx.createBuffer(spread?2:1,ctx.sampleRate,ctx.sampleRate)
    const data=wave.getChannelData(0)
    for(let i=0;i<data.length;i++){
      const phase=2*Math.PI*220*i/data.length
      for(let j=0;j<partials.length;j++)if(partials[j])data[i]+=partials[j]*Math.sin(phase*(j+1))
    }
    // Two quiet, slightly detuned copies share the same envelope and MIDI
    // automation. Integer cycle counts keep both channels seamless on loop.
    if(spread){
      const right=wave.getChannelData(1)
      for(let i=0;i<data.length;i++){
        const phase=2*Math.PI*i/data.length
        const l=219*phase-.7,r=221*phase+.7
        right[i]=data[i]+spread*(Math.sin(r)+.36*Math.sin(2*r))
        data[i]+=spread*(Math.sin(l)+.36*Math.sin(2*l))
      }
    }
  }
  bank.noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.45),ctx.sampleRate)
  const samples=bank.noise.getChannelData(0)
  let prev=0
  for(let i=0;i<samples.length;i++){
    const sample=Math.random()-.5
    samples[i]=sample-prev;prev=sample
  }
  // Band-limit the gated snare tail separately from the brighter hi-hat.
  bank.snare=ctx.createBuffer(2,Math.ceil(ctx.sampleRate*.25),ctx.sampleRate)
  const pole=hz=>1-Math.exp(-2*Math.PI*hz/ctx.sampleRate)
  const high=pole(4600),low=pole(640)
  for(let channel=0;channel<2;channel++){
    const data=bank.snare.getChannelData(channel)
    let top=0,bottom=0
    for(let i=0;i<data.length;i++){
      top+=high*(Math.random()-.5-top)
      bottom+=low*(top-bottom)
      data[i]=2*(top-bottom)
    }
  }
  // Diffuse stereo plate. Cache one impulse per audio context. Its energy
  // is independent of sample rate and no recorded samples are required.
  bank.plate=ctx.createBuffer(2,Math.ceil(ctx.sampleRate*1.65),ctx.sampleRate)
  let seed=3819
  for(let channel=0;channel<2;channel++){
    const tail=bank.plate.getChannelData(channel)
    for(let i=0;i<tail.length;i++){
      const t=i/ctx.sampleRate
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      tail[i]=(seed/2147483648-1)*Math.sqrt(30/ctx.sampleRate)*
        Math.min(1,Math.max(0,(t-.017)/.025))*Math.exp(-4.2*t)
    }
  }
  banks.set(ctx,bank)
  return bank
}

// GM program -> waveform, attack level, proportion of the note held.
const patches={
  6:['pulse',.047,.24],8:['keys',.105,.39],11:['glass',.085,.47],
  12:['keys',.091,.32],18:['pulse',.074,.68],25:['keys',.092,.49],
  44:['pad',.067,.74],46:['keys',.105,.47],49:['pad',.064,.92],
  52:['pad',.062,.93],64:['saw',.09,.61],72:['pulse',.084,.58],
  73:['glass',.075,.50],78:['keys',.102,.60],80:['pulse',.054,.30],
  82:['saw',.081,.38],117:['triangle',.089,.09],123:['glass',.088,.30]
}
// Shared by the pitched instruments. Bass, drums and gameplay cues bypass
// the tape and reverb so they stay precise even on small speakers.
function synthRack(ctx,bus,bank,bpm){
  const input=ctx.createBiquadFilter(),tape=ctx.createDelay(.02),duck=ctx.createGain()
  const bass=ctx.createGain()
  bass.connect(bus)
  input.type='lowpass'
  input.frequency.value=2650
  input.Q.value=-2
  tape.delayTime.value=.006
  input.connect(tape);tape.connect(duck);duck.connect(bus)

  const wet=ctx.createGain(),dark=ctx.createBiquadFilter()
  dark.type='lowpass'
  dark.frequency.value=1850
  dark.Q.value=-3
  wet.gain.value=.35
  tape.connect(dark);wet.connect(duck)
  const plate=ctx.createConvolver()
  plate.normalize=false
  plate.buffer=bank.plate
  dark.connect(plate);plate.connect(wet)
  // A slow stereo chorus and two filtered, dotted-eighth echoes.
  function tap(seconds,pan,level){
    const delay=ctx.createDelay(seconds+.01),position=ctx.createStereoPanner(),send=ctx.createGain()
    delay.delayTime.value=seconds
    position.pan.value=pan
    send.gain.value=level
    dark.connect(delay);delay.connect(position);position.connect(send);send.connect(wet)
    return delay.delayTime
  }
  const left=tap(.016,-.88,.61),right=tap(.022,.88,.61)
  tap(45/bpm,-.68,.56)
  tap(90/bpm,.68,.32)
  function move(at,seconds,drive){
    input.frequency.setTargetAtTime(2650+drive*1650,at,.13)
    wet.gain.setTargetAtTime(.35-drive*.13,at,.16)
    // Audio-clock modulation also runs smoothly at low frame rates.
    for(let j=1;j<=4;j++){
      const t=at+seconds*j/4
      tape.delayTime.linearRampToValueAtTime(.006+.00155*Math.sin(t*2.7)+.00013*Math.sin(t*16),t)
      left.linearRampToValueAtTime(.016+.0027*Math.sin(t*3.1),t)
      right.linearRampToValueAtTime(.022+.0027*Math.cos(t*3.1),t)
    }
  }
  function kick(at,velocity){
    // Open a short pocket for the transient, then let the bass surge
    // back between kicks. Faster tracks need a shorter recovery.
    const depth=Math.min(1,velocity)
    duck.gain.setTargetAtTime(1-.52*depth,at,.007)
    duck.gain.setTargetAtTime(1,at+.048,10/bpm)
    bass.gain.setTargetAtTime(1-.38*depth,at,.005)
    bass.gain.setTargetAtTime(1,at+.034,6/bpm)
  }
  function stop(at){
    // Silence this return on a fast pause/resume too. Its queued echoes
    // must not be heard underneath the next playback.
    wet.gain.cancelScheduledValues(at)
    wet.gain.setTargetAtTime(0,at,.008)
  }
  return {input,bass,move,kick,stop}
}
const KICK=1,SNARE=2,HAT=4
const bassPart=program=>program>=32&&program<=37
// Index the supplied kit once. Keep its syncopations and avoid doubling a
// hit at a grid boundary, including the boundary between two loops.
function rhythm(song){
  const grid=new Uint8Array(song.beats*2)
  const hasBass=song.programs.some(bassPart)
  const lowest=new Map()
  for(const [tick,part,n] of song.events){
    const program=song.programs[part]
    if(program===-1){
      const step=Math.round(tick*2/song.ppq)%grid.length
      grid[step]|=n===36?KICK:n===38||n===40?SNARE:n===42?HAT:0
    }else if(!hasBass&&program===52){
      // The harp arrangement has no bass track. Double only the lower
      // voice of each choir chord, preserving its original articulation.
      lowest.set(tick,Math.min(lowest.get(tick)??Infinity,n))
    }
  }
  return {grid,lowest,active:hasBass||song.programs.includes(-1)}
}
// Match full-loop RMS levels and leave room for swaps and danger cues.
const mix={
  'froggy-s-stage':.275,'gargantua-blargg-s-stage':.30,'lakitu-s-stage':.27,
  'lunge-fish-s-stage':.25,'poochie-s-stage':.325,'raphael-the-raven':.30,'yoshi-s-stage':.25
}
export function remixScore(ctx,song,output=ctx.destination,level=1){
  const bank=instruments(ctx),bus=ctx.createGain()
  let rack
  const trim=mix[song.id]*level
  bus.connect(output)
  const width=song.ppq/2,total=song.beats*song.ppq
  const kit=rhythm(song)
  let cursor=0,tick=0,next=0,tension=0,timer,root=48
  const sources=new Set()
  const stereo=pan=>(pan-64)/128
  function tone(wave,n,at,len,level,hold=0,out=bus,end){
    const src=ctx.createBufferSource(),env=ctx.createGain()
    src.buffer=bank[wave];src.loop=wave!=='noise'&&wave!=='snare'
    src.playbackRate.value=2**((n-57)/12)
    if(end!=null){
      src.playbackRate.setValueAtTime(src.playbackRate.value,at)
      src.playbackRate.exponentialRampToValueAtTime(2**((end-57)/12),at+len*.6)
    }
    const gain=env.gain
    gain.setValueAtTime(.00001,at)
    const attack=wave==='pad' ? Math.min(.095,len*.22) : wave==='keys' ? .012 : wave==='kick' ? .002 : .005
    gain.linearRampToValueAtTime(level,at+attack)
    if(hold>attack){
      gain.exponentialRampToValueAtTime(level*.55,at+hold)
      // Keep the body audible before the final fade to silence.
      gain.exponentialRampToValueAtTime(level*.085,at+hold+(len-hold)*.72)
    }
    gain.exponentialRampToValueAtTime(.00001,at+len)
    src.connect(env);env.connect(out)
    sources.add(src);src.onended=()=>sources.delete(src)
    src.start(at);src.stop(at+len+.005)
    return src
  }
  function drum(n,at,v){
    if(n===36){
      rack.kick(at,v)
      const kick=tone('kick',53,at,.285,.237*v,.105)
      kick.playbackRate.setValueAtTime(kick.playbackRate.value,at)
      kick.playbackRate.exponentialRampToValueAtTime(59/220,at+.031)
      kick.playbackRate.exponentialRampToValueAtTime(46/220,at+.22)
      tone('triangle',74,at,.053,.092*v,.012,bus,39)
    }else if(n===38||n===40){
      tone('triangle',56,at,.16,.136*v,.049,bus,44)
      tone('noise',56,at,.105,.093*v,.017)
      // Short gated wash behind the snare, ending before the next beat.
      tone('snare',57,at+.018,.22,.102*v,.185)
    }else if(n===42)tone('noise',67,at,.103,.057*v,.013)
    else tone('triangle',n+7,at,.105,.078*v,.017,bus,n+2)
  }
  function groove(beat,at,drive){
    if(!kit.active)return
    const hits=kit.grid[beat],backbeat=beat%4===2
    // The slowest arrangement already has a busy double-time kit.
    if(song.bpm<85)return
    if(beat%2){
      if(!(hits&HAT))drum(42,at,.74+.24*drive)
    }else{
      if(!(hits&KICK))drum(36,at,(backbeat ? .74 : .93)+.09*drive)
      if(backbeat&&!(hits&SNARE))drum(38,at,.80+.12*drive)
    }
  }
  function playNote(event,at,d,state){
    const [,part,n,length,vel,gain,pan,cents=0,mod=0,changes]=event
    const program=song.programs[part]
    const v=vel/100
    if(program===-1){
      // Quieter pickup kicks preserve the main four-on-the-floor pulse.
      const position=event[0]/song.ppq
      const pickup=n===36&&Math.abs(position-Math.round(position))>.12
      return drum(n,at,v*gain/127*(pickup ? .68 : 1))
    }
    const duration=Math.max(.052,length*d)
    const bass=bassPart(program)
    if(bass)root=n
    const [wave,volume,sustain]=bass?['bass',.177,.67]:patches[program]
    const out=bass?rack.bass:rack.input
    const env=ctx.createGain()
    env.gain.setValueAtTime(gain/127,at)
    // Keep the files' stereo separation gentle on headphones.
    let panner
    if(pan!==64||changes?.some(c=>c[2]!==pan)){
      panner=ctx.createStereoPanner()
      panner.pan.setValueAtTime(stereo(pan),at)
      env.connect(panner);panner.connect(out)
    }else env.connect(out)
    const release=bass ? .09 : wave==='pad' ? .62 : .23
    const voice=tone(wave,n,at,duration+release,volume*v,duration*sustain,env)
    // Keep polyphonic guitar parts light. Give high registers and the
    // harp/choir arrangement a little support from the lower octave.
    const pad=program===49||program===52
    let lower
    if(bass){
      lower=tone('sine',n<40?n:n-12,at,duration+.062,.102*v,duration*.61,env)
    }else if(program!==6&&n>=51){
      const body=pad ? .051 : program===46 ? .067 : n>=71 ? .066 : .031
      lower=tone('pad',n-12,at+.009,duration+.36,body*v,duration*.83+.065,env)
    }
    let support,supportGain
    if(program===52&&kit.lowest.get(event[0])===n){
      root=n-24
      // Copy the choir's fades and bends, keeping the bass in the centre.
      supportGain=ctx.createGain()
      supportGain.gain.setValueAtTime(gain/127,at)
      supportGain.connect(rack.bass)
      support=tone('bass',root,at,duration+.08,.15*v,duration*.66,supportGain)
    }
    if(changes||cents||mod){
      const bend=(time,pitch,depth)=>{
        const value=pitch+depth*.19*Math.sin(32*time)
        voice.detune.linearRampToValueAtTime(value,time)
        lower?.detune.linearRampToValueAtTime(value,time)
        support?.detune.linearRampToValueAtTime(value,time)
      }
      bend(at,cents,mod)
      for(const [offset,g,p,b,m] of changes??[]){
        const time=at+offset*d
        env.gain.linearRampToValueAtTime(g/127,time)
        supportGain?.gain.linearRampToValueAtTime(g/127,time)
        panner?.pan.linearRampToValueAtTime(stereo(p),time)
        bend(time,b,m)
      }
    }
    if(!bass&&!pad){
      tone('glass',n,at+.006,duration*.8+.048,.033*v,0,env)
      if(state.chain>=2||state.finale)tone('sine',n,at+width*d*.75,duration+.03,.023*v,0,env)
      if(state.chain>=4||state.finale)tone('triangle',n+12,at,duration+.02,.015*v,0,env)
    }
  }
  function step(at,state={}){
    tension+=((state.urgent?1:0)-tension)*.18
    const seconds=30/song.bpm/(1+.14*tension+(state.finale?.06:0))
    rack??=synthRack(ctx,bus,bank,song.bpm)
    const drive=Math.min(1,tension+(state.finale ? .6 : 0)+Math.min(.4,(state.chain||0)*.09))
    rack.move(at,seconds,drive)
    const beat=tick/width
    groove(beat,at,drive)
    if(state.level>=12||state.urgent||state.finale)tone('noise',68,at+seconds*.5,.062,beat%2 ? .033 : .022)
    let accent=root
    while(cursor<song.events.length&&song.events[cursor][0]<tick+width){
      const e=song.events[cursor++]
      playNote(e,at+(e[0]-tick)*seconds/width,seconds/width,state)
      if(e[0]===tick)accent=root
    }
    if(state.level>=35||state.finale)tone('bass',accent,at,seconds*.74,beat%2 ? .063 : .043,seconds*.27,rack.bass)
    tick+=width
    if(tick===total)cursor=tick=0
    return seconds
  }
  bus.gain.value=trim
  function pump(state={}){
    const now=ctx.currentTime
    next=Math.max(next,now+.012)
    while(next<now+.12)next+=step(next,state)
  }
  function resume(){
    bus.gain.setTargetAtTime(trim,ctx.currentTime,.009)
  }
  function play(){
    if(timer!=null)return
    resume()
    const schedule=()=>{if(ctx.state==='running'&&!document.hidden)pump()}
    timer=setInterval(schedule,40)
    schedule()
  }
  function stop(){
    clearInterval(timer);timer=null
    bus.gain.setTargetAtTime(0,ctx.currentTime,.012)
    rack?.stop(ctx.currentTime)
    rack=null
    for(const src of sources)src.stop(ctx.currentTime+.065)
    sources.clear()
  }
  function rescue(time,close){
    for(const [i,interval] of [12,19,24,31].entries()){
      if(i<3||close)tone('triangle',root+interval,time+i*.055,.36,.065)
    }
  }
  function pulse(time){
    tone('sine',35,time,.14,.145)
    tone('sine',32,time+.103,.115,.095)
  }
  return {play,stop,resume,pump,step,rescue,pulse}
}
