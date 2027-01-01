import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Battle,advanceMissiles} from '../app/games/castle/battle.mjs'
import {defaults,waveFor,waves,valid,mobs,factions,enemyLabel,waveLeader} from '../app/public/castle/rules.js'
import {packs} from '../app/public/castle/art/packs.js'
import {combatSkin,reinforcements,bossName} from '../app/public/castle/reinforcements.js'
import {spriteRow} from '../app/public/castle/melee.js'
import {portalsClosed} from '../app/public/castle/overview.js'
import {standings} from '../app/public/castle/results.js'
import {daylight} from '../app/public/castle/daylight.js'

const seats=[{id:'one',slot:0,k:0,team:1},{id:'two',slot:1,k:1,team:2}]
test('Alle ausgewählten Bildsätze liegen vollständig vor, die Reserve bleibt separat',()=>{
 assert.equal(new Set(packs.map(r=>r[0])).size,23)
 for(const [id,n,w,h,role] of packs){
  const scale=role==='Heldenreserve'?1:2
  const bytes=readFileSync(new URL('../app/public/castle/art/packs/'+id+'.png',import.meta.url))
  const cols=n%5===0?5:1
  assert.equal(bytes.readUInt32BE(16),w*cols*scale,id)
  assert.equal(bytes.readUInt32BE(20),n/cols*h*scale,id)
 }
 assert.deepEqual(packs.filter(r=>r[4].endsWith('reserve')).map(r=>r[0]),
  ['mine','barracks','paladin','ranger','danath','khadgar','lothar','uther'])
})

test('Zwölf Gegner im 30er-Zyklus behalten Kampfrolle, Fraktion und Trefferzeit',()=>{
 const b=new Battle(defaults,seats),t=b.teams[0]
 assert.equal(Object.keys(reinforcements).length,12)
 for(const [key,{wave,base,id,name}] of Object.entries(reinforcements)){
  const skin=Number(key)
  assert.equal(mobs[skin],name)
  assert.ok(packs.some(r=>r[0]===id&&r[4]==='Welle'))
  assert.equal(waveFor(wave)[3],skin)
  assert.deepEqual(waveFor(wave===14?42:wave+30),waveFor(wave))
  if(wave===14)assert.equal(waveFor(wave)[4],'life')
  else assert.deepEqual(waves[(wave-1)%10].slice(2),[waveFor(wave)[2],base])
  b.wave=wave
  const m=b.spawn(t,0)
  assert.equal(m.skin,skin)
  assert.equal(combatSkin(skin),base)
  assert.ok(factions[m.k].includes(base))
  assert.equal(spriteRow(m,1),spriteRow({...m,skin:base},1))
 }
})

test('Ballisten treffen mit Bolzen erst nach der Flugzeit und belagern mit Feuer',()=>{
 const b=new Battle(defaults,seats),t=b.teams[0],h=t.heroes[0]
 h.guard=0
 b.wave=27
 const m=b.spawn(t,1)
 Object.assign(m,{x:h.x+70,y:h.y})
 const hp=h.hp
 b.monster(t,m)
 assert.equal(t.missiles[0].view.projectile,'siegeBolt')
 assert.equal(h.hp,hp)
 while(t.missiles.length)advanceMissiles(t)
 assert.ok(h.hp<hp)
 h.dead=20
 Object.assign(m,{atGate:true,shot:0})
 b.monster(t,m)
 assert.equal(t.missiles[0].view.projectile,'flamingBolt')
 assert.equal(t.hp,defaults.base)
 while(t.missiles.length)advanceMissiles(t)
 assert.ok(t.hp<defaults.base)
})

test('Endlos läuft auch nach Ausfall aller Helden und der vorletzten Burg weiter',()=>{
 assert.ok(valid('waves',0))
 for(const finale of [0,1,2]){
  const b=new Battle({...defaults,mode:1,waves:0,finale},seats)
  const [a,t]=b.teams
  for(const team of b.teams)team.heroes[0].dead=12
  b.step()
  assert.equal(b.report,undefined)
  a.hp=0;a.fall=b.tick
  b.pause=0;b.wave=100;b.waveEnd=b.tick+1
  b.step()
  assert.equal(b.wave,101)
  assert.equal(b.winners,null)
  assert.ok(t.mobs.length)
  assert.equal(portalsClosed({remaining:0,wave:101},b.c),false)
  t.hp=0;t.fall=b.tick
  b.step()
  assert.deepEqual(b.winners,[t.id])
  assert.ok(b.report.endless)
  assert.equal(standings(b.report)[0].team,t.id)
 }
})

test('Tageslicht wechselt stufenlos von Tag über Abend und Nacht zum Morgen',()=>{
 assert.deepEqual(daylight(2000),daylight(0))
 assert.ok(daylight(720)[0]>daylight(720)[2])
 assert.ok(daylight(1250)[0]<daylight(1250)[2])
 for(let i=1;i<=2000;i++){
  const prev=daylight(i-1)
  assert.ok(daylight(i).every((v,k)=>Math.abs(v-prev[k])<=1))
 }
})

test('Nur der Boss trägt einen Eigennamen, seine Gefolgschaft behält den Gegnertyp',()=>{
 const b=new Battle({...defaults,boss:1},seats),t=b.teams[0]
 const named=Object.values(reinforcements).filter(m=>m.bossName)
 assert.equal(new Set(named.map(m=>m.bossName)).size,7)
 assert.equal(waveFor(11)[0],'Gnolle')
 for(const model of named){
  b.wave=model.wave
  const boss=b.spawn(t,0),regular=b.spawn(t,1)
  assert.equal(bossName(regular),undefined)
  assert.equal(enemyLabel(regular),(regular.elite?'Elite · ':'')+model.name)
  assert.equal(bossName(boss),model.bossName)
  assert.notEqual(model.bossName,model.name)
  assert.equal(enemyLabel(boss),'Boss · '+model.bossName)
  assert.equal(waveLeader(b.wave),'Boss '+model.bossName)
  assert.equal(waveLeader(b.wave+30),waveLeader(b.wave))
  assert.ok(!waveFor(b.wave)[0].includes(model.bossName))
  assert.equal(packs.find(row=>row[0]===model.id)[5],model.name)
 }
})
