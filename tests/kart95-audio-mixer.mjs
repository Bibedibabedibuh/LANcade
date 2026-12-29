import assert from 'node:assert/strict'
import {kartAudio} from '../app/public/kart95/audio.js'
import {terrainSounds} from '../app/public/kart95/terrain-sounds.js'

const documentStub={addEventListener(){},getElementById(){return this}}
globalThis.document=documentStub
globalThis.window={addEventListener(){}}
globalThis.fetch=async url=>({ok:true,arrayBuffer:async()=>url})
export function mixer(bank,options){
  const events=[]
  const context={
    currentTime:0,decodeAudioData:async url=>({duration:120,url}),
    createGain:()=>({gain:{setTargetAtTime(){}},connect(){},disconnect(){}}),
    createBufferSource:()=>({
      playbackRate:{setTargetAtTime(){}},connect(v){return v},disconnect(){},
      start(when,offset=0){
        if(this.loop)assert.ok(Number.isFinite(this.loopStart)&&this.loopEnd>this.loopStart)
        this.key=Object.keys(terrainSounds).find(k=>'./'+terrainSounds[k].file+'.ogg'===this.buffer.url)
          ??Object.keys(bank).find(k=>bank[k].url===this.buffer.url)
        assert.ok(this.key)
        events.push({tick:Math.round(context.currentTime*60),start:Math.round(when*60),key:this.key,offset})
        Object.defineProperty(events.at(-1),'rate',{value:this.playbackRate.value})
      },
      stop(){this.onended()}
    })
  }
  const audio=kartAudio(options)
  audio.unlock(context)
  return {events,audio,async send(s,p){
    context.currentTime=s.tick/60
    audio.update(s,p)
    for(let i=0;i<10;i++)await Promise.resolve()
  }}
}
