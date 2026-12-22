import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {sampleNames,selection,spells,attacks,towers} from '../app/public/castle/samples.js'
import {score,tracks} from '../app/public/castle/music.js'
import {towerMissiles} from '../app/public/castle/projectiles.js'
import {attackCue} from '../app/public/castle/combat.js'
import {castleAudio} from '../app/public/castle/audio.js'
import {heroes,buildings,defaults} from '../app/public/castle/rules.js'
import {advanceSwings,Battle} from '../app/games/castle/battle.mjs'

test('Alle lokalen Stimmen, Effekte und Musikstücke sind im Paket vorhanden',()=>{
 for(const [dir,ids,suffix,magic] of [['audio',sampleNames,'.wav','RIFF'],['music',Object.values(tracks).flat(),'.ogg','OggS']]){
  const root=new URL('../app/public/castle/'+dir+'/',import.meta.url)
  assert.deepEqual(readdirSync(root).sort(),ids.map(id=>id+suffix).sort())
  for(const name of readdirSync(root)){
   const bytes=readFileSync(new URL(name,root))
   assert.equal(bytes.toString('ascii',0,4),magic,name)
   assert.ok(bytes.length>1000,name)
  }
 }
})
test('Jede aktive Fähigkeit, Heldenklasse und jeder Turm hat einen Ton',()=>{
 assert.equal(heroes.length,attacks.length)
 assert.equal(buildings.length,selection.length)
 for(const k of heroes.keys()){
  assert.equal(spells[k].filter(Boolean).length,4)
  for(const skill of [0,1,2,5]){
   const shot=attackCue({type:'ring',skill},{hero:true,k})
   assert.equal(shot.sound,spells[k][skill])
  }
 }
 for(const k of towers.keys())assert.equal(attackCue({type:'shot',projectile:towerMissiles[k],windup:0},{tower:true,k}).sound,towers[k])
 const arrow=attackCue({type:'shot',projectile:'arrow',windup:1},{role:'archer'})
 assert.deepEqual(arrow,{sound:'bowfire',delay:100})
 assert.deepEqual(attackCue({type:'impact',projectile:'arrow'}),{sound:'bowhit',delay:0})
 assert.deepEqual(attackCue({type:'impact',projectile:'shell'}),{sound:'explode',delay:0})
})
test('Trompeten nur bei Partiestart und neuer Welle, auch bei wechselnder Ansicht',async t=>{
 const cues=[],node=()=>({connect(){},gain:{}})
 t.mock.method(globalThis,'fetch',async url=>({ok:true,arrayBuffer:()=>url.pathname.split('/').pop()}))
 const ctx={currentTime:0,createGain:node,createDynamicsCompressor:node,decodeAudioData:id=>id,
  createBufferSource:()=>({...node(),start(){cues.push(this.buffer)}})}
 const audio=castleAudio(ctx),field={map:{end:{}},motion:{tracks:new Map()}}
 let previous
 async function frame(wave,view){
  const hero={id:view??'self'}
  const state={wave,view,team:{heroes:[hero],hp:view?200:3000,buildings:[],fx:[]}}
  ctx.currentTime++
  audio.frame(previous,state,hero,field,view!=null)
  previous=state
  await new Promise(resolve=>setImmediate(resolve))
 }
 await frame(0)
 await frame(0,'a')
 await frame(0,'b')
 await frame(0)
 assert.deepEqual(cues,['hcapture.wav'])
 await frame(1)
 await frame(1,'b')
 await frame(1,'a')
 await frame(1)
 assert.deepEqual(cues,['hcapture.wav','ocapture.wav'])
 await frame(2,'a')
 assert.deepEqual(cues,['hcapture.wav','ocapture.wav','ocapture.wav'])
})
test('Musik bleibt bei derselben Phase erhalten und spielt den Abschluss nur einmal',()=>{
 let starts=0
 const player={paused:true,pause(){this.paused=true},play(){this.paused=false;starts++;return Promise.resolve()},getAttribute(){return this.src}}
 const music=score(player)
 music.change('setup');music.change('setup')
 assert.equal(starts,1)
 music.mute(true)
 music.change('horde')
 assert.match(player.src,/\/(orc|horde)\d.ogg$/)
 assert.equal(player.paused,true)
 music.mute(false)
 assert.equal(starts,2)
 music.mute(true)
 music.change('won')
 music.mute(false)
 assert.match(player.src,/\/title.ogg$/)
 player.ended=player.paused=true
 player.onended();music.resume()
 assert.equal(starts,3)
})
test('Automatisches Ziel bleibt bis zum Verlassen der Reichweite und weicht direkten Befehlen',()=>{
 const battle=new Battle({...defaults},[{id:'host',name:'Held',slot:0,team:1,k:0}])
 const t=battle.teams[0],h=t.heroes[0]
 const mob=x=>Object.assign(battle.spawn(t,0),{x:h.x+x,y:h.y,hp:5000})
 const a=mob(38)
 battle.hero(t,h)
 const b=mob(18)
 b.y+=24 // Closer, but clear of the line to a.
 battle.hero(t,h)
 assert.equal(h.autoTarget,a.id)
 a.x=h.x+300
 for(let n=0;n<3;n++)advanceSwings(t)
 assert.equal(a.hp,5000)
 battle.hero(t,h)
 assert.equal(h.autoTarget,b.id)
 battle.command(h.id,{type:'attack',i:a.id})
 assert.equal(h.autoTarget,null)
 assert.equal(h.target,a.id)
})
