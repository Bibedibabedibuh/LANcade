import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,heroes,mobs,blocked,mapFor} from '../app/public/castle/rules.js'
import {Motion,spriteRow} from '../app/public/castle/motion.js'

const start=layout=>new Battle({...defaults,layout,gate:1},[{id:'host',name:'Held',slot:0,team:1,k:0}])
test('Spiralwacht und Kreuzpfade behalten Laufrichtung und Torseite',()=>{
 for(const [layout,path] of [[5,0],[6,0],[6,1]]){
  const b=start(layout),t=b.teams[0]
  t.heroes[0].dead=1000
  const m=b.spawn(t,path),line=b.map.paths[path]
  assert.equal(m.path,path)
  let steps=0
  while(!m.escaped&&steps++<2400)b.monster(t,m)
  assert.ok(m.escaped)
  assert.equal(m.next,line.length-1)
  assert.ok(layout===5?m.y>b.map.end.y:m.x>b.map.end.x)
  assert.ok(Math.hypot(m.x-b.map.end.x,m.y-b.map.end.y)<=82)
  if(layout===5)assert.ok(line.some(p=>p.x>1200)&&line.some(p=>p.y>1300))
 }
 const map=mapFor(6),[upper,lower]=map.paths
 const junction=upper.find(p=>p.x===1217.5&&p.y===527.5)
 const i=upper.indexOf(junction),j=lower.indexOf(junction)
 assert.ok(i>0&&j>0)
 assert.ok(upper[i-1].x<junction.x&&upper[i+1].x>junction.x)
 assert.ok(lower[j-1].y<junction.y&&lower[j+1].y>junction.y)
 assert.ok(blocked(map,{buildings:[]},junction,0))
 assert.deepEqual(upper.slice(-5),lower.slice(-5))
})
test('Alle neun Helden und alle Gegner nutzen die jeweils passende Sprite-Reihe',()=>{
 const rows=[...heroes.map((_,k)=>spriteRow({k},0)),...mobs.map((_,skin)=>spriteRow({skin},1)),spriteRow({role:'healer'},1)]
 assert.deepEqual(rows.sort((a,b)=>a-b),Array.from({length:32},(_,i)=>i))
})
test('Laufschritt folgt der Strecke, Treffer und Zauber starten die Angriffsposen',()=>{
 const b=start(2),t=b.teams[0],h=t.heroes[0],motion=new Motion()
 const prev=new Map([[h.id,{x:h.x-36,y:h.y}]])
 motion.update(t,prev,0)
 const frames=[]
 const c={save(){},restore(){},translate(){},scale(){},drawImage(img,x){frames.push(x/128)}}
 for(const a of [0,.5,1])motion.unit(c,null,h,0,h.x,h.y,60,a,100)
 assert.deepEqual(frames,[0,1,2])
 const m=Object.assign(b.spawn(t,0),{x:h.x-50,y:h.y,hp:5000})
 const tower={x:h.x,y:h.y,k:1,owner:h.id,id:++t.serial,level:1,shot:0}
 t.buildings.push(tower)
 b.hero(t,h);b.structure(t,tower);b.monster(t,m)
 assert.deepEqual(t.fx.filter(f=>f.type==='shot').map(f=>f.actor),[h.id,tower.id,m.id])
 motion.update(t,new Map(),200)
 for(const a of [h,m,tower])assert.equal(motion.tracks.get(a.id).attack,200)
 assert.equal(motion.tracks.get(h.id).facing,-1)
 assert.equal(motion.tracks.get(tower.id).tower,true)
 for(const now of [250,490])motion.unit(c,null,h,0,h.x,h.y,60,1,now)
 assert.deepEqual(frames.slice(-2),[3,1])
 t.fx=[];t.mobs=[]
 b.command(h.id,{type:'cast',i:0})
 motion.update(t,new Map(),500)
 assert.equal(motion.tracks.get(h.id).attack,500)
 assert.equal(motion.tracks.has(m.id),false)
})
