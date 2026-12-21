// Render short one-shot sounds once. The attack is a wooden impact with
// a noisy transient, followed by short resonances of the wood and nail.
export function makeSound(ctx,kind){
 const done=kind==='done',start=kind==='start',metal=kind==='nail'
 const rate=ctx.sampleRate
 const buffer=ctx.createBuffer(1,Math.ceil(rate*(done?.64:start?.38:.23)),rate)
 const data=buffer.getChannelData(0)
 let seed=127,low=0
 const sine=(hz,t)=>Math.sin(Math.PI*2*hz*t)
 for(let i=0;i<data.length;i++){
  const t=i/rate
  const noise=(seed=seed*16807%2147483647)/1073741824-1
  low+=.35*(noise-low)
  const hit=(time,f)=>{
   if(time<0)return 0
   const wood=sine(f,time)+.55*sine(f*1.72,time)+.22*sine(f*3.65,time)
   return Math.min(1,time*1800)*(.23*wood*Math.exp(-32*time)+.65*low*Math.exp(-64*time)+.3*(noise-low)*Math.exp(-240*time))
  }
  let v
  if(done){
   v=hit(t,165)
   for(const [hz,delay] of [[587,0],[880,.12]]){
    const u=t-delay
    if(u>=0)v+=.14*(sine(hz,u)+.32*sine(hz*2.03,u))*Math.min(1,u*600)*Math.exp(-9*u)
   }
  }else if(start)v=hit(t,104)+.65*hit(t-.135,177)
  else if(metal)v=hit(t,240)+.12*(sine(1580,t)+.45*sine(2620,t))*Math.exp(-24*t)
  else v=hit(t,191)+.36*hit(t-.076,230)
  data[i]=v*Math.min(1,(data.length-i)/(.012*rate))
 }
 return buffer
}

// Compare server frames, so walking, reservations and joining an existing
// round never trigger a spurious hammer strike.
export function constructionCue(previous,current,owner){
 if(!previous)return
 const before=new Map(previous.map(b=>[b.id,b]))
 let best
 for(const b of current){
  const old=before.get(b.id)
  let kind
  if(b.time&&!old?.time)kind='start'
  else if(!b.time&&old?.time)kind='done'
  else if(b.time&&Math.floor(old.time*2)>Math.floor(b.time*2)&&b.time>=.2){
   kind=Math.floor(b.time*2)%2?'nail':'wood'
  }
  if(!kind)continue
  const own=b.owner===owner
  const priority=(own?4:0)+(kind==='done'?3:kind==='start'?2:1)
  if(!best||priority>best.priority)best={kind,own,priority}
 }
 return best
}
export function builderAudio(ctx,output){
 const sounds=new Map()
 let next=0
 return (previous,current,owner)=>{
  if(ctx.state!=='running')return
  const cue=constructionCue(previous,current,owner)
  if(!cue||ctx.currentTime<next&&cue.priority<6)return
  const {kind,own}=cue
  if(!sounds.has(kind))sounds.set(kind,makeSound(ctx,kind))
  const source=ctx.createBufferSource(),gain=ctx.createGain()
  source.buffer=sounds.get(kind)
  gain.gain.value=own?.63:.22
  source.connect(gain);gain.connect(output);source.start()
  next=ctx.currentTime+.17
 }
}
