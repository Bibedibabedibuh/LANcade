import thorsten from './calls-thorsten.js'
import kerstin from './calls-kerstin.js'

// Portraits of Magier, Waldläufer and Bardin.
export const voiceFor=k=>k===1||k===4||k===7?kerstin:thorsten

export function heroAudio(ctx,output){
 const buffers=new Map(),last=new Map()
 const level=ctx.createGain()
 level.gain.value=.78
 level.connect(output)
 let current=null,pending=null,next=0,previous
 function play(call){
  const pool=voiceFor(call.k)[call.action]
  const skip=last.get(pool)
  let index=Math.floor(Math.random()*(pool.length-(skip===undefined?0:1)))
  if(skip!==undefined&&index>=skip)index++
  const clip=pool[index]
  current=call
  if(!buffers.has(clip)){
   const bytes=Uint8Array.from(atob(clip),ch=>ch.charCodeAt(0))
   buffers.set(clip,ctx.decodeAudioData(bytes.buffer))
  }
  buffers.get(clip).then(buffer=>{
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
   last.set(pool,index)
   previous=call.action
   next=ctx.currentTime+1.6
  }).catch(()=>{
   buffers.delete(clip)
   if(current===call)current=pending=null
  })
 }
 return {
  say(k,action){
   const call={k,action,time:ctx.currentTime}
   // Finish the current line. Only the most recent different command can follow it.
   if(current){
    pending=current.action===action?null:call
   }else if(previous!==action||call.time>=next)play(call)
  },
  stop(){
   const source=current?.source
   current=pending=null
   next=0
   if(source){source.onended=null;source.stop()}
  }
 }
}
