// The same beat-relative Web Audio approach as Brickstorm. Both arrangements
// already contain percussion, so the drum kit follows their MIDI hits.
export function chipScore(ctx,song,output){
 const chill=song.id==='chill'
 const bus=ctx.createGain(),mutant=ctx.createGain()
 // Keep coincident piano chords and bass attacks below full scale,
 // including on the quieter podium bus which bypasses the game limiter.
 const soft=ctx.createWaveShaper()
 soft.curve=Float32Array.from({length:2049},(_,i)=>.78*Math.tanh((i/1024-1)/.78))
 bus.connect(soft);soft.connect(output);mutant.connect(bus)
 const noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.32),ctx.sampleRate)
 const samples=noise.getChannelData(0)
 for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
 const lanes=song.programs.map(([program,volume],i)=>{
  const pan=ctx.createStereoPanner()
  pan.pan.value=program===6?(i===3?-.38:.38):program===-1||program===32||program===33?0:(i%2?.13:-.13)
  pan.connect(bus)
  return {program,pan,level:volume/127}
 })
 function envelope(source,out,at,len,level,attack=.005,sustain=0){
  const env=ctx.createGain()
  env.gain.setValueAtTime(.00001,at)
  env.gain.linearRampToValueAtTime(level,at+attack)
  if(sustain>attack)env.gain.exponentialRampToValueAtTime(level*.45,at+sustain)
  env.gain.exponentialRampToValueAtTime(.00001,at+len)
  source.connect(env);env.connect(out)
  source.start(at);source.stop(at+len+.002)
 }
 function tone(type,f,out,at,len,level,to,sustain){
  const osc=ctx.createOscillator()
  osc.type=type
  osc.frequency.setValueAtTime(f,at)
  if(to)osc.frequency.exponentialRampToValueAtTime(to,at+len*.6)
  envelope(osc,out,at,len,level,.005,sustain)
 }
 function hiss(at,len,level,rate){
  const source=ctx.createBufferSource()
  source.buffer=noise
  source.playbackRate.value=rate
  envelope(source,bus,at,len,level,.001)
 }
 function drum(key,at,v){
  if(key===35||key===36)return tone('sine',148,bus,at,.24,.25*v,43)
  if(key>=37&&key<=40){
   tone('triangle',211,bus,at,.16,.098*v,94)
   hiss(at,.18,.105*v,.84)
  }else if([41,43,45,47,61,62,64,66].includes(key)){
   const f=110*2**((key-41)/12)
   tone('sine',f,bus,at,.19,.102*v,f*.63)
  }else{
   const crash=[49,51,55,57].includes(key)
   hiss(at,crash?.36:.079,(crash?.061:.051)*v,crash?.83:1.75)
  }
 }
 function voice(event,at,secondsPerTick,state){
  const [,part,key,ticks,velocity]=event
  const {program,pan,level}=lanes[part]
  // Chill uses a fixed velocity of 50. Fever ranges from 2 to 127.
  const v=level*velocity/(chill?53:86)
  if(program===-1)return drum(key,at,v)
  if(program===118){
   const root=110*2**((key-21)/12)
   return tone('sine',root,pan,at,.21,.157*v,root*.37)
  }
  if(program===121)return hiss(at,.056,.031*v,1.64)
  const f=440*2**((key-69)/12)
  const len=Math.max(.086,ticks*secondsPerTick*1.65)
  const bass=program===32||program===33||program===67||program===0&&key<49
  if(bass){
   tone('triangle',f,pan,at,len,.14*v)
   tone('sine',f>=82?f/2:f,pan,at,len*.87,.085*v)
   if(state.boss)tone('sawtooth',f*1.005,mutant,at,len*.68,.011*state.boss*v)
  }else if(program===40){
   const held=ticks*secondsPerTick
   tone('triangle',f,pan,at,held+.22,.076*v,null,held)
   tone('sine',f*2,pan,at,held+.12,.021*v,null,held)
  }else if(program===6){
   tone('square',f,pan,at,len,.038*v)
   tone('triangle',f*2,pan,at,len*.69,.027*v)
  }else{
   const bright=program===56||program===80||program===27||program===84
   const wave=bright?'sawtooth':chill?'sine':program===0?'square':'triangle'
   tone(wave,f,pan,at,len,(bright?.057:chill?.133:program===0?.054:.117)*v)
   tone('triangle',f,pan,at+.006,len*.85,.046*v)
   if(chill||state.team||state.chain>=2)tone('sine',f,pan,at+song.ppq*secondsPerTick*.375,len,.026*v)
   if(state.ratio>.55||state.chain>=4||state.boss===3)tone('triangle',f*2,pan,at,len*.76,.019*v)
  }
 }
 let cursor=0,tick=0,tense=0,next=0,timer
 // Each call consumes a half-open eighth-note window. Changing tempo at
 // its boundary keeps offsets and loop timing independent of frame rate.
 function step(at,state={}){
  const target=state.danger||state.last?1:0
  tense+=(target-tense)*.18
  const seconds=30/song.bpm/(1+.14*tense+(state.boss===3?.06:0))
  const width=song.ppq/2
  while(cursor<song.events.length&&song.events[cursor][0]<tick+width){
   const event=song.events[cursor++]
   voice(event,at+(event[0]-tick)*seconds/width,seconds/width,state)
  }
  tick+=width
  if(tick===song.beats*song.ppq)tick=cursor=0
  return seconds
 }
 function play(status=()=>({})){
  if(timer!=null)return
  const pump=()=>{
   if(ctx.state!=='running'||document.hidden)return
   next=Math.max(next,ctx.currentTime+.012)
   while(next<ctx.currentTime+.125)next+=step(next,status(next))
  }
  bus.gain.setTargetAtTime(1,ctx.currentTime,.009)
  timer=setInterval(pump,40)
  pump()
 }
 function stop(){
  clearInterval(timer);timer=null
  bus.gain.setTargetAtTime(0,ctx.currentTime,.014)
 }
 return {step,play,stop,mutant}
}
