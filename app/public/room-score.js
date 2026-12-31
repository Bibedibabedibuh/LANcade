// Sample instruments once per room. The audio clock runs independently of
// the game. Schedule each bar shortly before its first beat.
const scales={
  major:[0,2,4,5,7,9,11],minor:[0,2,3,5,7,8,10],dorian:[0,2,3,5,7,9,10],
  phrygian:[0,1,3,5,7,8,10],mixolydian:[0,2,4,5,7,9,10],lydian:[0,2,4,6,7,9,11]
}
const {sin,exp,tanh,PI}=Math
const tones={
  marimba:(x,t)=>sin(x)*exp(-6*t)+.47*sin(4.01*x)*exp(-28*t),
  box:(x,t)=>sin(x)*exp(-3*t)+.32*sin(2.98*x)*exp(-9*t)+.19*sin(6.6*x)*exp(-25*t),
  glass:(x,t)=>sin(x+1.6*sin(x*2)*exp(-12*t))*exp(-4*t),
  chime:(x,t)=>(.78*sin(x)+.3*sin(2.01*x)+.12*sin(5.1*x))*exp(-2*t),
  pulse:(x,t)=>.68*tanh(4*(sin(x)+.26*sin(2*x)))*exp(-2*t),
  chip:(x,t)=>.6*tanh(8*sin(x))*(.5+.5*exp(-24*t)),
  spark:(x,t)=>sin(x+.85*sin(3*x)+.28*sin(5*x))*exp(-6*t),
  saw:(x,t)=>.58*sin(x+.7*sin(x))+.38*sin(1.004*x+.5*sin(2*x)),
  air:(x,t)=>.48*(sin(.996*x)+sin(1.004*x))*(1-exp(-19*t)),
  reed:(x,t)=>.75*sin(x+.04*sin(t*34))+.22*sin(3*x)+.15*sin(5*x),
  horn:(x,t)=>.73*sin(x)+.33*sin(2*x)+.12*sin(3*x),
  brass:(x,t)=>tanh(sin(x)+.58*sin(2*x)+.27*sin(3*x))*(1-exp(-70*t)),
  nylon:(x,t)=>sin(x)*exp(-4*t)+.3*sin(2*x)*exp(-12*t),
  banjo:(x,t)=>(.56*sin(x)+.42*sin(x*2)+.32*sin(x*3.01)+.18*sin(x*5))*exp(-8*t),
  pluck:(x,t)=>sin(x+2*sin(x)*exp(-22*t))*exp(-8*t),
  drive:(x,t)=>.68*tanh(3*(sin(x)+sin(1.5*x)))*exp(-3*t),
  grit:(x,t)=>.73*tanh(3*sin(x+.08*sin(32*t))+.88*sin(3.008*x))*exp(-2*t),
  sub:(x,t)=>.9*sin(x)+.23*sin(2*x)*exp(-4*t),
  pick:(x,t)=>tanh(1.4*sin(x)+.47*sin(2*x)+.27*sin(3*x))*exp(-3*t),
  synth:(x,t)=>sin(x+.8*exp(-5*t)*sin(x)),
  round:(x,t)=>sin(x)*exp(-3*t),
  wood:(x,t)=>sin(x+sin(x)*exp(-10*t))*exp(-5*t)+.2*sin(3*x)*exp(-20*t),
  rubber:(x,t)=>sin(x+3.1*exp(-21*t)*sin(2*x))*exp(-3.2*t)
}
function sample(ctx,seconds,fn){
  const rate=24000,buffer=ctx.createBuffer(1,Math.ceil(seconds*rate),rate)
  const data=buffer.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=fn(i/rate)*Math.min(1,i/48,(data.length-i)/240)
  return buffer
}
function kit(ctx){
  let last=0
  const noise=()=>Math.random()*2-1
  return [
    sample(ctx,.36,t=>sin(2*PI*(51*t+2.35*(1-exp(-44*t))))*exp(-15*t)),
    sample(ctx,.21,t=>(.58*noise()+.42*sin(t*1160))*exp(-22*t)),
    sample(ctx,.11,t=>{const n=noise(),v=n-last;last=n;return v*exp(-48*t)})
  ]
}
export function roomScore(ctx,theme,output=ctx.destination){
  const step=30/theme.bpm,cells=theme.bass.length,barSeconds=cells*step
  const melody=theme.line.split(' '),scale=scales[theme.scale]
  const pitch=degree=>theme.root+scale[degree%7]+12*Math.floor(degree/7)
  const tracks=theme.voices.map((voice,i)=>{
    const base=i===2?36: i===1?55:64
    const frequency=440*2**((base-69)/12)
    return {base,buffer:sample(ctx,2,t=>tones[voice](2*PI*frequency*t,t))}
  })
  const drums=kit(ctx),voices=new Set(),volume=ctx.createGain()
  const trim=ctx.createGain()
  trim.gain.value=theme.gain
  volume.connect(trim);trim.connect(output)
  const pan=[.14,-.27,0,0,.05,.31].map(value=>{
    const node=ctx.createStereoPanner()
    node.pan.value=value;node.connect(volume)
    return node
  })
  function playNote(i,at,length,level,note){
    const src=ctx.createBufferSource(),amp=ctx.createGain()
    src.buffer=i<3?tracks[i].buffer:drums[i-3]
    if(i<3)src.playbackRate.value=2**((note-tracks[i].base)/12)
    const end=at+Math.min(length,src.buffer.duration/src.playbackRate.value)
    amp.gain.setValueAtTime(0,at)
    amp.gain.linearRampToValueAtTime(level,at+.004)
    amp.gain.setValueAtTime(level,Math.max(at+.004,end-.045))
    amp.gain.linearRampToValueAtTime(0,end)
    src.connect(amp);amp.connect(pan[i])
    voices.add(src)
    src.onended=()=>voices.delete(src)
    src.start(at);src.stop(end)
  }
  function bar(index,start){
    // A, A with a high response, B with a breakdown, then a full reprise.
    const part=index>>3,phrase=index%8+(part===2||part===3&&index%8<4?8:0)
    const root=Number(theme.harmony[phrase])-1
    const low=pitch(root)-24
    const sparse=part===2&&index%8<3
    function line(pattern,emit){
      for(let i=0;i<cells;i++){
        const key=pattern[i]
        if(key==='-'||key==='.')continue
        let end=i+1
        while(pattern[end]==='-')end++
        emit(key,start+i*step,(end-i)*step,i)
      }
    }
    line(theme.bass,(key,t,length,i)=>{
      if(!sparse||i===0)playNote(2,t,length*.95,.075,low+({r:0,o:12,f:7})[key])
    })
    line(theme.comp,(key,t,length)=>{
      const notes=key==='x'?[0,2,4]:[2*(Number(key)-1)]
      for(const d of notes)playNote(1,t,length*1.25,notes.length===1?.035:.018,pitch(root+d)-12)
    })
    line(melody[phrase],(key,t,length,i)=>{
      const n=pitch('1234567abcde'.indexOf(key))
      playNote(0,t,length*.98,i===0?.054:.046,n)
      if(part===1&&index%2&&i<cells-2)playNote(1,t+1.5*step,step,.017,n+12)
      if(part===3&&i%2===0)playNote(1,t,step*1.5,.018,n)
    })
    theme.drums.forEach((hits,k)=>{
      if(sparse&&k!==2)return
      for(const hit of hits){
        const i=parseInt(hit,16)
        const gain=[.085,.041,.016][k]*(i%2?.62:1)
        playNote(k+3,start+i*step/2,.36,gain)
      }
    })
  }
  let timer,next,index=0
  function schedule(){
    next=Math.max(next,ctx.currentTime+.015)
    if(next>ctx.currentTime+.32)return
    bar(index,next)
    index=(index+1)%32
    next+=barSeconds
  }
  function play(){
    if(timer)return
    const now=ctx.currentTime
    volume.gain.cancelScheduledValues(now)
    volume.gain.setValueAtTime(0,now)
    volume.gain.setTargetAtTime(1,now,.055)
    next=now+.025
    schedule()
    timer=setInterval(schedule,130)
  }
  function stop(){
    if(!timer)return
    clearInterval(timer);timer=null
    const now=ctx.currentTime
    volume.gain.setTargetAtTime(0,now,.016)
    for(const src of voices)src.stop(now+.08)
  }
  return {play,stop,bar,barSeconds}
}
