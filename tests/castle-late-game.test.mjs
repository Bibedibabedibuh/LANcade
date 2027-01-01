import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle,spawnTimes} from '../app/games/castle/battle.mjs'
import {combatWave,siegeCurve,synergyShare} from '../app/public/castle/pacing.js'
import {attackGroups,wavesOfAttack} from '../app/public/castle/endgame.js'
import {defaults,settings,waveSize,waveTicks} from '../app/public/castle/rules.js'
import {forecast} from '../app/public/castle/forecast.js'

const game=(layout=8,ids='481',waves=0)=>new Battle({...defaults,layout,mode:0,wait:5,waves},
 [...ids].map((k,slot)=>({id:'hero'+slot,k:+k,slot,team:1})))
function unit(b,w,j=1,titan=null,delayed=null){
 b.wave=w
 const t=b.teams[0]
 t.mobs.length=0
 t.nav.begin()
 const {max,dmg,bounty,experience,speed,role}=b.spawn(t,j,null,titan,delayed)
 return {max,dmg,bounty,experience,speed,role}
}

test('Endlos · stetiger Übergang, keine zusätzliche exponentielle Lebenskurve',()=>{
 for(let w=1;w<=100;w++)assert.deepEqual(siegeCurve(w),{power:combatWave(w),health:1,damage:1})
 for(let w=101;w<=1000;w++){
  const prev=siegeCurve(w-1),now=siegeCurve(w)
  for(const key of ['power','health','damage']){
   assert.ok(Number.isFinite(now[key])&&now[key]>prev[key])
   assert.ok(now[key]/prev[key]<1.03)
  }
 }
 assert.ok(siegeCurve(120).health<1.3)
 assert.ok(siegeCurve(150).health<2)
 assert.ok(siegeCurve(146).power-siegeCurve(145).power>siegeCurve(145).power-siegeCurve(144).power)
})

test('Endlos · höhere Frequenz und mehr Gegner, weiterhin Erholung nach Titanen',()=>{
 for(const level of [0,1,2]){
  const batch=w=>spawnTimes(waveSize(w,level),()=>.5,w)
  for(const w of [50,51,52,75,99,100,101,102,105,125,126,127,145,150,505]){
   const times=batch(w)
   assert.equal(new Set(times).size,attackGroups(w))
   assert.ok(times[0]===0&&times.at(-1)<waveTicks)
   assert.ok(times.every((tick,i)=>!i||tick>=times[i-1]&&tick-times[i-1]<=63))
  }
  assert.equal(attackGroups(145),20)
  assert.ok(attackGroups(126)<attackGroups(127)&&attackGroups(127)<attackGroups(128))
  assert.ok(batch(145).length>batch(99).length)
  assert.ok(batch(145).length<2*batch(99).length)
  assert.equal(wavesOfAttack(200),wavesOfAttack(145))
 }
 const b=game()
 for(const w of [100,101,102,110,126,127,145]){
  b.wave=w-1
  assert.ok(forecast(b,b.c)[0].tip.includes(attackGroups(w)+' Gruppen in 50 s'))
 }
})

test('Frostgeflecht und Natternhain · Entlastung für kleine Gruppen, nur am Boden und nach dem Aufbau',()=>{
 for(const [layout,discount] of [[12,.28],[10,.10]]){
  const solo=game(layout,'1'),pass=game(8,'1')
  for(const w of [1,18,21,24,26,51,54,64,69,84,104]){
   const lane=unit(solo,w),reference=unit(pass,w)
   assert.deepEqual({...reference,max:lane.max},lane)
   const ramp=Math.max(0,Math.min(1,(w-12)/48))
   // The Felsenpass opening bonus in this sample applies only to wave 18.
   const opening=w===18?1+.57*27/32:1
   assert.ok(Math.abs(reference.max-lane.max*(1+.055*ramp)*opening)<1.4)
  }
  for(const ids of ['1','12','123','1234','12345']){
   const b=game(layout,ids),ref=game(layout,ids)
   ref.teams[0].nav.map.siegeRelief=0
   for(const [w,ramp,base] of [[18,0,1],[22,1/3,1],[30,1,1],[57,1,.9725],[90,1,.945],[120,1,.945]]){
    const tuned=unit(b,w),raw=unit(ref,w)
    const factor=1-discount*ramp*Math.max(0,4-ids.length)/3/base
    assert.ok(Math.abs(tuned.max-raw.max*factor)<1)
    assert.deepEqual({...tuned,max:raw.max},raw)
   }
  }
 }
})

test('Endlos · ab drei Helden sinkt nur der Zuschlag für Flächenschaden, Gegner werden weiter stärker',()=>{
 for(const size of [1,2,3,5,9,12]){
  for(const w of [1,99,100,108,116,200]){
   const expected=size<3?1:w<=100?.68:w===108?.59:.50
   assert.ok(Math.abs(synergyShare(w,size)-expected)<1e-8)
  }
  const b=game(8,'012345678345'.slice(0,size))
  // Compare identical Titan models without the rotating regular wave types.
  let prev=unit(b,99,1,0)
  for(let w=100;w<=125;w++){
   const next=unit(b,w,1,0)
   assert.ok(next.max>prev.max&&next.dmg>prev.dmg,'Größe '+size+' · Welle '+w)
   prev=next
  }
 }
})

test('Offene Felder · gleichmäßiges Marschtempo unabhängig vom Rückstau',()=>{
 const pass=game()
 for(const layout of [13,14]){
  const field=game(layout)
  for(const [w,factor] of [[49,1.10],[50,1.1035],[51,1],[54,1],[70,1.1735],[89,1.24],[90,1.24],[114,1],[150,1.24]]){
   const expected=unit(pass,w).speed*factor
   assert.ok(Math.abs(unit(field,w).speed-expected)<1e-8,'Welle '+w)
   field.teams[0].portalQueue.waiting.length=250
   assert.ok(Math.abs(unit(field,w).speed-expected)<1e-8)
   field.teams[0].portalQueue.waiting.length=0
  }
 }
})

test('Freimark · drei verkeilte Gegner lösen sich längs der freien Spur ohne Überlappung',()=>{
 const b=game(14,'1'),t=b.teams[0],nav=t.nav,f=nav.map.field
 t.portalQueue.waiting.length=40
 const cell=12+31*26
 const group=[[-4,-1],[20,2],[-28,1]].map(([dx,dy],i)=>{
  const m=b.spawn(t,i+1)
  Object.assign(m,{x:800+dx,y:2016+dy,next:f.index,boss:false,elite:false,k:1})
  nav.turns.set(m,{next:i?cell:cell+26,dir:26})
  nav.wait.set(m,44)
  return m
 })
 // Allow the next blocked file to resolve after the first step, too.
 for(let tick=0;tick<70;tick++){
  nav.begin()
  for(const m of group)nav.march(m,nav.map.paths[m.path],60)
  for(const a of group)for(const b of group)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=24)
 }
 assert.ok(group.every(m=>m.y>2048))
})

test('Späte Luftbosse · zweite Flak nach KI-Stufe und innerhalb des Wellenlimits',()=>{
 function build(wave,botLevel,waves=0){
  const b=new Battle({...defaults,layout:8,mode:0,wait:5,waves},
   [{id:'bot',slot:0,team:1,k:1,bot:true,botLevel}])
  const t=b.teams[0],h=t.heroes[0]
  b.wave=wave
  b.waveEnd=500
  t.castle=2
  h.gold=1500
  for(const k of [6,8])t.buildings.push({id:++t.serial,k,owner:h.id,level:1,x:t.nav.map.end.x+210,y:t.nav.map.end.y+(k-6)*100})
  b.step()
  return h.site?.k
 }
 assert.equal(build(81,2),6)
 assert.notEqual(build(81,2,82),6)
 assert.notEqual(build(82,1),6)
 assert.equal(build(102,1),6)
})

test('Die Vorschau erklärt die schwächere Eskorte nur in gemeinsamen Bosswellen ab 50',()=>{
 const b=game()
 for(const w of [25,45,50,75,95,100]){
  b.wave=w-1
  assert.equal(forecast(b,b.c)[0].tip.includes('weniger Leben'),w>=50&&w%25===0)
 }
})

test('Endlos · Gruppen aus der Warteschlange behalten Kampfwerte und EP ihrer Ursprungswelle',()=>{
 for(const layout of settings.layout[1]){
  const b=game(layout)
  for(const w of [49,50,54,76,84,96,100,104,121,145,180]){
   const natural=unit(b,w)
   assert.deepEqual(unit(b,w+19,1,null,{wave:w,j:1,fast:false}),natural)
   assert.equal(natural.experience,Math.round((11+1.1*Math.min(w,combatWave(w)))*3))
  }
 }
})

test('Endlos · bis Welle 100 gilt für limitierte und endlose Partien dieselbe Stärke',()=>{
 for(const layout of [8,12,13,14]){
  const finite=game(layout,'03',100),endless=game(layout,'03')
  for(const w of [1,49,50,61,75,85,99,100])assert.deepEqual(unit(finite,w),unit(endless,w))
  for(const w of [50,75,100]){
   const standard=unit(endless,w),boss=unit(endless,w,0),titan=unit(endless,w,1,w/25-1)
   assert.ok(standard.max<boss.max&&boss.max<titan.max)
  }
 }
})
