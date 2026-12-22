// The BNE units share order confirmations between walking and attacking.
function profile(what,n,yes,move,attack,annoyed,count=3){
 const series=(key,total)=>Array.from({length:total},(_,i)=>key+(i+1))
 const orders=ids=>ids.map(i=>yes+i)
 return {select:series(what,n),move:orders(move),attack:orders(attack),annoyed:series(annoyed,count)}
}
export const profiles=[
 profile('knwhat',4,'knyessr',[1,2],[3,4],'knpissd'),
 profile('wzwhat',3,'wzyessr',[1,2],[2,3],'wzpissd'),
 profile('dkwhat',2,'dkyessr',[1,2],[2,3],'dkpissd'),
 profile('hwhat',6,'hyessir',[1,2],[3,4],'hpissed',7),
 profile('ewhat',4,'eyessir',[1,4],[2,3],'epissed'),
 profile('khwhat',3,'khyessr',[1,2],[2,3],'khpissd'),
 profile('kuwhat',3,'kuyessr',[1,2],[3],'kupissd'),
 profile('alwhat',3,'alyessr',[1,2],[2,3],'alpissd'),
 profile('dwhat',2,'dwyessr',[1,2,4],[3,5],'dwpissd')
]
export const voiceFor=k=>profiles[k]

export function heroAudio(ctx,output,load){
 const last=new Map()
 const level=ctx.createGain()
 level.gain.value=.78
 level.connect(output)
 let clicks=0,lastSelect=-Infinity,current=null,pending=null,next=0,previous
 function play(call){
  const pool=call.clip?[call.clip]:voiceFor(call.k)[call.action]
  const skip=pool.length>1?last.get(pool):undefined
  let index=Math.floor(Math.random()*(pool.length-(skip===undefined?0:1)))
  if(skip!==undefined&&index>=skip)index++
  const clip=pool[index]
  current=call
  load(clip).then(buffer=>{
   if(current!==call)return
   const source=ctx.createBufferSource()
   call.source=source
   source.buffer=buffer
   source.connect(level)
   source.onended=()=>{
    if(current!==call)return
    current=null
    const follow=pending
    pending=null
    if(follow&&ctx.currentTime-follow.time<1.4)play(follow)
   }
   source.start()
   if(pool.length>1)last.set(pool,index)
   previous=call.action
   next=ctx.currentTime+1.6
  }).catch(()=>{
   if(current===call)current=pending=null
  })
 }
 return {
  say(k,action){
   const time=ctx.currentTime
   clicks=action==='select'?(time-lastSelect<3?clicks+1:1):0
   if(clicks)lastSelect=time
   if(clicks>=4)action='annoyed'
   const call={k,action,time}
   // Finish the current line. Only the most recent different command can follow it.
   if(current){
    pending=current.action===action?null:call
   }else if(previous!==action||call.time>=next)play(call)
  },
  announce(clip){
   const call={clip,action:clip,time:ctx.currentTime}
   if(current)pending=call
   else play(call)
  },
  stop(){
   clicks=0
   const source=current?.source
   current=pending=null
   next=0
   if(source){source.onended=null;source.stop()}
  }
 }
}
