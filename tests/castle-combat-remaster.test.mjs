import test from 'node:test'
import assert from 'node:assert/strict'
import {readPitch,maxPitch} from '../app/public/castle/perspective.js'
import {thunderCue,surfaceWeather} from '../app/public/castle/weather.js'
import {castleAudio} from '../app/public/castle/audio.js'
import {bearing,muzzle,trainWeapons} from '../app/public/castle/artillery.js'
import {bladeTip,substance} from '../app/public/castle/strike-art.js'
import {density,emphasis,decorate} from '../app/public/castle/combat-view.js'
import {flyingShots} from '../app/public/castle/air.js'
import {createAdminDebug} from '../app/admin-debug.mjs'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,waveFor} from '../app/public/castle/rules.js'

test('36 Grad beim ersten Start, gespeicherte Draufsicht bleibt gültig',()=>{
 const desc=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
 try{
  let saved=null
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>saved}})
  assert.equal(readPitch(),36);assert.equal(readPitch(),maxPitch)
  saved='0';assert.equal(readPitch(),0)
  saved='23';assert.equal(readPitch(),23)
 }finally{
  if(desc)Object.defineProperty(globalThis,'localStorage',desc)
  else delete globalThis.localStorage
 }
})
test('Donner einmal pro sichtbarem Gewitter, trotz Doppelpuls, nicht bei Schnee oder reduzierter Bewegung',()=>{
 const v={config:{land:0,wait:10},state:{wave:2},reduced:{matches:false}}
 const sample=tick=>{v.state.tick=tick;v.conditions=surfaceWeather(v);return thunderCue(v)}
 const a=sample(765)
 assert.ok(a.delay>=200&&a.delay<700)
 for(const i of [765,766,767,769,770,780])assert.equal(sample(i),undefined)
 v.reduced.matches=true;assert.equal(sample(1002),undefined)
 v.reduced.matches=false;v.config.land=1;assert.equal(sample(1002),undefined)
 v.config.land=0;assert.notEqual(sample(1002).rate,a.rate)
})
test('Donner hat eigenen Abspielkanal und folgt der Stummschaltung',async t=>{
 const played=[]
 const node=()=>({connect(){},gain:{}})
 const ctx={currentTime:3,createDynamicsCompressor:node,createGain:node,decodeAudioData:v=>v,
  createBufferSource:()=>({...node(),playbackRate:{value:1},start(at){played.push([this.buffer,at,this.playbackRate.value])},stop(){}})}
 t.mock.method(globalThis,'fetch',async url=>({ok:true,arrayBuffer:()=>url.pathname.split('/').pop()}))
 const a=castleAudio(ctx)
 a.play('thunder');a.thunder({delay:320,rate:.86})
 await new Promise(resolve=>setImmediate(resolve))
 assert.deepEqual(played,[['thunder.wav',3,1],['thunder.wav',3.32,.86]])
 a.mute(true);ctx.currentTime=5;a.thunder({delay:0,rate:1})
 await new Promise(resolve=>setImmediate(resolve));assert.equal(played.length,2)
})
test('Kanone und Ballista folgen ausschließlich sichtbaren Boden- bzw. Luftzielen',()=>{
 const b={id:1,x:0,y:0,k:1,level:1}
 const team={tech:[],heroes:[],buildings:[b],mobs:[{x:1,y:0,k:0,hp:3,hidden:true},{x:0,y:90,k:1,hp:1},{x:-30,y:0,k:4,hp:1}]}
 const track={attack:0},tracks=new Map([[1,track]])
 for(let t=1;t<=3;t++)trainWeapons(team,tracks,t*100)
 assert.ok(track.angle<Math.PI/2)
 for(let t=4;t<=10;t++)trainWeapons(team,tracks,t*100)
 assert.equal(track.angle,Math.PI/2)
 b.k=6
 for(let t=11;t<=16;t++)trainWeapons(team,tracks,t*100)
 assert.equal(track.angle,Math.PI)
})
test('Geschosse verlassen die Mündung in allen Richtungen und landen exakt am Ziel',()=>{
 const v={canvas:{width:720,height:540},left:0,top:0,scale:1,reduced:{matches:false}}
 for(const k of [1,6])for(let i=0;i<32;i++){
  const a=i*Math.PI/16,b={x:320,y:240,k,level:3}
  const to={x:b.x+180*Math.cos(a),y:b.y+180*Math.sin(a)}
  const m={x:b.x,y:b.y,age:0,windup:0,steps:4,height:40,endHeight:12,to,projectile:k===1?'shell':'bolt'}
  const team={buildings:[b],missiles:[m]}
  const p=flyingShots(v,team,0)[0].head,d=muzzle(k,bearing(v,b,to),73)
  assert.ok(Math.hypot(p.x-b.x-d.x,p.y-b.y-d.y)<1e-6)
  m.age=3
  const q=flyingShots(v,team,1)[0].head
  assert.ok(Math.hypot(q.x-to.x,q.y-to.y+12)<1e-6)
 }
})
test('Klingenspitzen, Materialwahl, Vorfahrt für Warnungen und eigener Hieb',()=>{
 for(let i=0;i<8;i++)for(let j=0;j<4;j++)assert.ok(bladeTip(i*Math.PI/4,j).every(Number.isFinite))
 for(const [t,k] of [[{ward:true},'ward'],[{pack:'ballista'},'wood'],[{row:7},'bone'],[{hero:true,k:0},'steel'],[{row:21},'blood']])assert.equal(substance(t,false,true),k)
 assert.equal(substance({},true,true),'stone')
 assert.equal(substance({},false,false),'stone')
 const budget=density(240,2)
 assert.ok(budget<density(10,2))
 assert.equal(emphasis({weight:'boss'},{id:1},budget),1)
 assert.ok(emphasis({actor:1},{id:1},budget)>emphasis({type:'contact',actor:2},{id:1},budget))
 const f=decorate({type:'class',shape:'arc',spell:true},null,new Map(),new Map(),false)
 assert.ok(!f.spell&&f.duration<260)
})
test('Debugtempo 1–32 läuft für alle Teilnehmer über dieselbe Simulation',async()=>{
 const b=new Battle({...defaults,mode:0},[0,1].map(slot=>({slot,k:slot,id:'P'+slot,name:'P'+slot})))
 const menu=createAdminDebug('castle',{debugState:()=>b,status:()=>({phase:'running'})})
 const {id}=await menu.request({op:'read'})
 const {actions,players}=await menu.request({op:'enable',id})
 for(const n of [2,4,8,16,32,1]){
  const index=actions.findIndex(a=>a.de.endsWith('· '+n+'×'))
  const r=await menu.request({op:'apply',index,target:players[0].key,id})
  assert.equal(r.applied,true);assert.ok(r.players.every(p=>p.stats.Tempo===n))
  assert.equal(b.snapshot(b.teams[0]).tempo,n)
 }
})
test('Felsenpass erhöht nur den frühen Bodendruck, ohne Bonusjagden oder Flieger zu verteuern',()=>{
 const create=layout=>new Battle({...defaults,layout,mode:0,difficulty:1},[{slot:0,k:0,id:'p'}])
 const pass=create(8),ref=create(9)
 for(const wave of [1,6,9,10,12,15,21,24,32,45,65]){
  pass.wave=ref.wave=wave
  const a=pass.spawn(pass.teams[0],1),b=ref.spawn(ref.teams[0],1)
  const ramp=Math.max(0,Math.min(1,(wave-12)/48))
  const bonus=waveFor(wave)[4]||a.role==='air'?0:Math.max(0,Math.min(1,(wave-6)/6,(45-wave)/32))*.57
  assert.ok(Math.abs(a.max-b.max*(1+.055*ramp)*(1+bonus))<1.5)
  assert.deepEqual([a.dmg,a.bounty,a.experience],[b.dmg,b.bounty,b.experience])
 }
})
