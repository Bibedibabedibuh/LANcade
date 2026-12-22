import test from 'node:test'
import assert from 'node:assert/strict'
import {heroAudio,voiceFor} from '../app/public/castle/voices.js'
import {heroes} from '../app/public/castle/rules.js'

function setup(){
 const played=[]
 const ctx={
  currentTime:0,
  createGain:()=>({gain:{},connect(){}}),
  createBufferSource:()=>({
   connect(){},
   start(){played.push(this)},
   stop(){this.stopped=true}
  })
 }
 return {ctx,played,audio:heroAudio(ctx,{},async id=>id)}
}
test('Jede der neun Klassen hat ein eigenes Profil mit Befehlen und Wiederholungssprüchen',()=>{
 assert.equal(new Set(heroes.map((_,k)=>voiceFor(k))).size,9)
 for(const k of heroes.keys())for(const action of ['select','move','attack','annoyed']){
  assert.ok(voiceFor(k)[action].length)
 }
})
test('Klickfolgen spielen nur den jüngsten Folgebefehl und wechseln den Spruch',async()=>{
 const {ctx,played,audio}=setup()
 audio.say(0,'select')
 audio.say(0,'move')
 audio.say(0,'attack')
 await Promise.resolve()
 assert.equal(played.length,1)
 assert.ok(voiceFor(0).select.includes(played[0].buffer))
 ctx.currentTime=1
 played[0].onended()
 await Promise.resolve()
 assert.equal(played.length,2)
 assert.ok(voiceFor(0).attack.includes(played[1].buffer))
 audio.say(0,'attack')
 played[1].onended()
 ctx.currentTime=2.3
 audio.say(0,'attack')
 await Promise.resolve()
 assert.equal(played.length,2)
 ctx.currentTime=3
 audio.say(0,'attack')
 await Promise.resolve()
 assert.equal(played.length,3)
 assert.notEqual(played[1].buffer,played[2].buffer)
})
test('Stummschalten verwirft auch noch nicht dekodierte und vorgemerkte Rufe',async()=>{
 const {played,audio}=setup()
 audio.say(7,'move')
 audio.stop()
 await Promise.resolve()
 assert.equal(played.length,0)
 audio.say(7,'move')
 await Promise.resolve()
 assert.ok(voiceFor(7).move.includes(played[0].buffer))
 audio.say(7,'attack')
 audio.stop()
 assert.equal(played[0].stopped,true)
 assert.equal(played[0].onended,null)
 await Promise.resolve()
 assert.equal(played.length,1)
})
test('Wiederholte Auswahl ärgert den Helden, ein Befehl setzt die Auswahlfolge zurück',async()=>{
 const {ctx,played,audio}=setup()
 for(const action of ['select','select','select','select','move','select']){
  audio.say(0,action)
  await Promise.resolve()
  played.at(-1).onended()
  ctx.currentTime+=2
 }
 assert.ok(voiceFor(0).annoyed.includes(played[3].buffer))
 assert.ok(voiceFor(0).select.includes(played[5].buffer))
})
