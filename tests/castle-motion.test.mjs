import test from 'node:test'
import assert from 'node:assert/strict'
import {advanceSwings,Battle} from '../app/games/castle/battle.mjs'
import {defaults,heroes,mobs,blocked,mapFor} from '../app/public/castle/rules.js'
import {attackCue} from '../app/public/castle/combat.js'
import {Motion,spriteRow} from '../app/public/castle/motion.js'

const start=layout=>new Battle({...defaults,layout,gate:1},[{id:'host',name:'Held',slot:0,team:1,k:0}])
test('Beide Routen am Felsenpass führen über die Südrampe',()=>{
 for(const path of [0,1]){
  const b=start(defaults.layout),t=b.teams[0]
  t.heroes[0].dead=1000
  const m=b.spawn(t,path),line=b.map.paths[path]
  assert.equal(m.path,path)
  let steps=0
  while(!m.escaped&&steps++<2400)b.monster(t,m)
  assert.ok(m.escaped)
  assert.equal(m.next,line.length-1)
  assert.ok(m.y>b.map.end.y)
  assert.ok(Math.hypot(m.x-b.map.end.x,m.y-b.map.end.y)<=82)
  assert.ok(line.some(p=>p.y>3200))
 }
 const map=mapFor(defaults.layout),[west,east]=map.paths
 assert.deepEqual(west.slice(-3),east.slice(-3))
 assert.ok(blocked(map,{buildings:[]},west.at(-3),0))
})

test('Alle neun Helden und alle Basisgegner nutzen die jeweils passende Sprite-Reihe',()=>{
 const rows=[...heroes.map((_,k)=>spriteRow({k},0)),...mobs.slice(0,22).map((_,skin)=>spriteRow({skin},1)),spriteRow({role:'healer'},1)]
 assert.deepEqual(rows.sort((a,b)=>a-b),Array.from({length:32},(_,i)=>i))
})
test('Laufschritt folgt der Strecke, Treffer und Zauber starten die Angriffsposen',()=>{
 const b=start(2),t=b.teams[0],h=t.heroes[0],motion=new Motion()
 const prev=new Map([[h.id,{x:h.x-36,y:h.y}]])
 motion.update(t,prev,0)
 const frames=[]
 const c={save(){},restore(){},translate(){},scale(){},drawImage(img,x,y){frames.push(y/80)}}
 for(const a of [0,.5,1])motion.unit(c,null,h,0,h.x,h.y,60,a,100)
 assert.deepEqual(frames,[1,2,3])
 const m=Object.assign(b.spawn(t,0),{x:h.x-34,y:h.y,hp:5000})
 const tower={x:h.x-32,y:h.y+100,k:1,owner:h.id,id:++t.serial,level:1,shot:0}
 t.buildings.push(tower)
 b.hero(t,h);b.structure(t,tower);b.monster(t,m)
 assert.deepEqual(t.fx.filter(f=>f.type==='shot').map(f=>f.actor),[tower.id])
 const view=b.snapshot(t).team
 assert.deepEqual(view.swings.map(s=>s.actor),[h.id,m.id])
 motion.update(view,new Map(),200)
 assert.equal(motion.tracks.get(tower.id).attack,200)
 assert.equal(motion.tracks.get(h.id).facing,-1)
 assert.equal(motion.tracks.get(tower.id).tower,true)
 t.fx=[]
 for(let i=0;i<3;i++){
  motion.unit(c,null,h,0,h.x,h.y,60,.5,250+i*100)
  assert.equal(m.hp,5000)
  advanceSwings(t)
  motion.update(b.snapshot(t).team,new Map(),300+i*100)
 }
 assert.ok(m.hp<5000)
 motion.unit(c,null,h,0,h.x,h.y,60,0,500)
 motion.unit(c,null,h,0,h.x,h.y,60,1,700)
 assert.deepEqual(frames.slice(-5),[5,6,7,8,0])
 t.fx=[];t.mobs=[]
 h.skills[0]=1
 b.command(h.id,{type:'cast',i:0})
 motion.update(b.snapshot(t).team,new Map(),800)
 assert.equal(motion.tracks.get(h.id).swing.age,0)
 assert.equal(motion.tracks.has(m.id),false)
})

test('Skelett holt ohne Todesbild aus. Erst die bestätigte Kontaktpose spielt den Trefferton',()=>{
 const b=start(0),t=b.teams[0],h=t.heroes[0],motion=new Motion()
 Object.assign(h,{x:800,y:2900,guard:0})
 const m=Object.assign(b.spawn(t,0),{x:834,y:2900,skin:1,k:1,role:'grunt'})
 b.monster(t,m)
 const frames=[]
 const c={save(){},restore(){},translate(){},scale(){},drawImage(img,x,y){frames.push(y/80)}}
 for(let i=0;i<2;i++){
  const view=JSON.parse(JSON.stringify(b.snapshot(t))).team
  assert.deepEqual(view.fx,[])
  assert.equal(view.swings[0].age,i)
  motion.update(view,new Map(),100*i)
  motion.unit(c,null,m,1,m.x,m.y,46,.5,i*100+50)
  assert.equal(h.hp,h.max)
  advanceSwings(t)
 }
 assert.ok(h.hp<h.max)
 motion.update(b.snapshot(t).team,new Map(),200)
 motion.unit(c,null,m,1,m.x,m.y,46,0,200)
 assert.deepEqual(frames,[5,6,9])
 assert.deepEqual(attackCue(t.fx[0],motion.tracks.get(m.id)),{sound:'sword',delay:0,duration:125})
})
