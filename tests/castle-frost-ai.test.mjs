import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,blocked,buildingSight,buildingCost,distance} from '../app/public/castle/rules.js'

function setup(wave,waves=0){
 const b=new Battle({...defaults,mode:0,layout:12,wait:60,waves},[
  {id:'human',slot:0,k:5},{id:'bot',slot:1,k:7,bot:true,botLevel:2},{id:'ally',slot:2,k:3}
 ])
 const t=b.teams[0],h=t.heroes[1],map=t.nav.map
 b.wave=wave;b.waveEnd=500;t.castle=2
 const at=(x,y)=>({x:map.end.x+x,y:map.end.y+y})
 const add=(k,x,y,owner=h.id)=>{
  const tower={...at(x,y),k,owner,id:++t.serial,level:1,shot:0,time:0}
  assert.equal(blocked(map,t,tower,k,t.heroes.find(a=>a.id===owner)),undefined)
  t.buildings.push(tower)
  t.nav.refresh()
  return tower
 }
 Object.assign(t.heroes[0],at(0,-195))
 Object.assign(t.heroes[2],at(70,-195))
 Object.assign(h,at(0,-274),{gold:1200})
 add(0,-64,-320);add(1,64,-320);add(0,256,-320)
 add(0,-128,-64,'human');add(0,128,-64,'ally')
 return {b,t,h,map,at,add}
}

test('Frostgeflecht · die schwere KI sichert den gemeinsamen Knick vor der konkurrierenden Mine',()=>{
 const {b,t,h,at,map}=setup(11)
 const gold=h.gold
 b.step()
 const eye=h.site??t.buildings.find(o=>o.k===8)
 assert.equal(eye.k,8)
 assert.deepEqual({x:eye.x,y:eye.y},at(0,-320))
 assert.equal(h.gold,gold-buildingCost(t,8))
 for(let i=0;i<60;i++)b.step()
 const built=t.buildings.filter(o=>o.k===8)
 assert.equal(built.length,1)
 for(const path of map.paths)for(const p of path.slice(-2))
  assert.ok(distance(built[0],p)<=buildingSight(built[0],t))
})
test('Frostgeflecht · ein kurzes Spiel ohne Geister braucht keine vorgezogene Aufklärung',()=>{
 const {b,t,h}=setup(11,20)
 b.step()
 assert.equal((h.site??t.buildings.at(-1)).k,7)
})
test('Frostgeflecht · ein rückwärtiges Wachauge lässt die Kreuzung offen, ein passendes wird geteilt',()=>{
 for(const behind of [true,false]){
  const {b,h,t,add,map}=setup(20)
  const eye=behind?add(8,-320,64,'human'):add(8,0,-320,'human')
  assert.equal(distance(eye,map.paths[0].at(-2))>buildingSight(eye,t),behind)
  b.step()
  assert.equal(h.site?.k===8||t.buildings.some(o=>o.k===8&&o.owner===h.id),behind)
  assert.ok(t.buildings.includes(eye))
 }
})
test('Frostgeflecht · Ausweichplatz am Sichtrand, sonst rechtzeitig Flugabwehr',()=>{
 for(const occupied of [false,true]){
  const {b,h,t,add,map}=setup(21)
  add(7,-256,0,'human');add(7,192,-64);add(7,0,-320,'ally')
  if(occupied)add(0,192,-320,'ally')
  b.step()
  const plan=h.site??t.buildings.at(-1)
  assert.equal(plan.k,occupied?6:8)
  if(!occupied){
   const radius=buildingSight({...plan,time:0,level:1},t)
   assert.ok(distance(plan,map.end)>350&&distance(plan,map.end)<=radius)
   assert.ok(distance(plan,map.paths[0].at(-2))<=radius)
  }
 }
})
