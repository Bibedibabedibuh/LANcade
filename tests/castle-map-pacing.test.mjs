import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,settings,waveFor} from '../app/public/castle/rules.js'
import {fieldPressure,fieldRamp} from '../app/public/castle/pacing.js'

function team(layout,ids,difficulty=1,botLevel=2){
 const players=[...ids].map((k,slot)=>({id:'h'+slot,k:+k,slot,team:1,bot:true,botLevel}))
 const b=new Battle({...defaults,mode:0,layout,difficulty},players)
 const t=b.teams[0]
 return {b,t,unit(w){
  b.wave=w
  b.fastWave=0
  t.mobs.length=0
  t.nav.begin()
  const {max,speed,dmg,bounty,experience}=b.spawn(t,1)
  return {max,speed,dmg,bounty,experience}
 }}
}

test('Offene Felder · längere Schussfenster für Solo und Duo, kein weiterer Zuschlag für größere Teams',()=>{
 for(const [size,extra] of [[1,.68+.82],[2,.45],[3,.17],[5,.05]]){
  for(const [wave,ramp] of [[6,0],[19,.5],[32,1],[100,1],[150,1]]){
   assert.equal(fieldPressure(wave,size,.5,1),1+extra*ramp)
  }
 }
})

test('Offene Felder · Druck wächst erst nach dem Aufbau, Umwege bleiben ein Vorteil',()=>{
 assert.equal(fieldRamp(1),0)
 assert.equal(fieldRamp(6),0)
 assert.equal(fieldRamp(32),1)
 assert.equal(fieldRamp(101),1)
 for(const size of [1,2,3,5,9,12]){
  const values=[0,1,2].map(d=>fieldPressure(32,size,.55,d))
  assert.ok(values[0]>1&&values[1]>values[0]&&values[2]>values[1])
  assert.equal(fieldPressure(6,size,.55,2),1)
 }
 for(const layout of [13,14]){
  const {t,unit}=team(layout,'3')
  const before=unit(47)
  t.buildings.push({x:800,y:(t.nav.map.field.bottom-2)*64+32,k:0,level:1,owner:'h0'})
  assert.deepEqual(unit(47),before)
 }
})

test('Freimark · vorderste Einheit kehrt nach dem Ausweichen nicht in die Kolonne um',()=>{
 const {b,t}=team(14,'3')
 const nav=t.nav,f=nav.map.field
 const front=b.spawn(t,1),back=b.spawn(t,2)
 // A shade stepped two units past the plot centre. With a 24-unit gap
 // the old steering tried to reverse forever, even on an empty field.
 for(const m of [front,back]){
  Object.assign(m,{x:480,y:m===front?2210:2186,next:f.index,boss:false,elite:false,k:1})
  nav.turns.set(m,{next:891,dir:26})
 }
 for(let tick=0;tick<55;tick++){
  nav.begin()
  for(const m of [front,back])nav.march(m,nav.map.paths[m.path],60)
  assert.ok(Math.hypot(front.x-back.x,front.y-back.y)>=24)
 }
 assert.ok(front.y>2260&&back.y>2210)
})

test('Offene Felder · keine Zusatzskalierung für Flieger, Beute oder Bonusjagden',()=>{
 const fixed=team(8,'4'),lane=team(9,'4')
 for(const layout of [13,14]){
  const field=team(layout,'4')
  for(const w of [1,5,6,9,14,21,24,26,34,44,84,104]){
   assert.ok(w<=6||waveFor(w)[2]==='air'||waveFor(w)[4])
   const a=field.unit(w),b=fixed.unit(w)
   assert.deepEqual({...b,max:a.max},a)
   assert.ok(Math.abs(b.max-a.max*(1+.055*Math.max(0,Math.min(1,(w-12)/48))))<1.1)
  }
  for(const w of [17,32,55,100,110]){
   const a=field.unit(w),b=fixed.unit(w)
   // Compare the open route with a fixed route without the pass's early HP peak.
   assert.ok(a.max>lane.unit(w).max&&a.speed>b.speed)
   if(w>=45)assert.ok(a.max>b.max)
   assert.deepEqual([a.dmg,a.bounty,a.experience],[b.dmg,b.bounty,b.experience])
  }
 }
})

test('Alle Karten · die KI-Stärke verändert keine Gegnerwerte, gefallene Helden senken den Druck nicht',()=>{
 for(const layout of settings.layout[1]){
  const bots=[0,1,2].map(level=>team(layout,'036',1,level))
  for(const w of [5,17,25,27,34,50,84,101]){
   const a=bots[0].unit(w)
   assert.deepEqual(a,bots[1].unit(w))
   bots[2].t.heroes[2].dead=60
   assert.deepEqual(a,bots[2].unit(w))
  }
 }
})

test('Alle Karten · Leicht, Normal und Schwer bleiben in jeder Teamgröße geordnet',()=>{
 for(const layout of settings.layout[1])for(const ids of ['0','37','146','23578','012345678','012345678345']){
  const games=[0,1,2].map(d=>team(layout,ids,d))
  for(const w of [11,23,24,25,27,54,75,100,101]){
   const [easy,normal,hard]=games.map(g=>g.unit(w))
   assert.ok(easy.max<normal.max&&normal.max<hard.max)
   assert.ok(easy.dmg<normal.dmg&&normal.dmg<hard.dmg)
  }
 }
})
