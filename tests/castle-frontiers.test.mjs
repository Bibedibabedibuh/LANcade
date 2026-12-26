import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/castle/battle.mjs'
import {mapFor,defaults,mapTitle,W,H,groundBlock,blocked} from '../app/public/castle/rules.js'
import {flow,lanes,cellId,cellCenter,inField,plots} from '../app/public/castle/labyrinth.js'

function battle(layout,n=1,botLevel){
 const seats=Array.from({length:n},(_,i)=>({id:'p'+i,slot:i,team:1,k:[4,0,1][i],bot:botLevel!=null,botLevel}))
 return new Battle({...defaults,layout,mode:0,gate:1,fog:0,wait:90,base:99999},seats)
}
const at=(x,y)=>cellCenter(x+26*y)

test('Vier zusätzliche Karten mit zwei Portalen, Schrein und derselben Spielfläche',()=>{
 assert.deepEqual([11,12,13,14].map(mapTitle),['Drachenauge','Frostgeflecht','Schilftor','Freimark'])
 for(const layout of [11,12,13,14]){
  const m=mapFor(layout)
  assert.deepEqual([m.W,m.H],[W,H])
  assert.ok(m.shrine.radius>0)
  assert.equal(m.paths.length,2)
  assert.notDeepEqual(m.paths[0][0],m.paths[1][0])
  for(const path of m.paths){
   assert.deepEqual(path.at(-1),m.end)
   assert.ok(groundBlock(m,path[0]))
  }
  if(layout===12)assert.equal(battle(layout).teams[0].nav.crossings.size,3)
 }
})

for(const layout of [13,14]){
 const name=mapTitle(layout)
 test(name+' · gemeinsame Aufträge dürfen die letzte Lücke nicht schließen',()=>{
  const b=battle(layout,2),t=b.teams[0],map=t.nav.map,f=map.field
  t.castle=2
  for(const h of t.heroes)h.gold=10000
  for(const id of [...f.entries,f.exit])assert.ok(groundBlock(map,cellCenter(id)))
  const build=x=>b.command(t.heroes[x%2].id,{type:'build',i:0,...at(x,f.top+4),append:true})
  for(let x=f.left;x<f.right;x++)assert.equal(build(x),undefined)
  const before=t.heroes.map(h=>h.gold)
  assert.match(build(f.right),/Weg zur Burg/)
  assert.deepEqual(t.heroes.map(h=>h.gold),before)
  assert.equal(plots(t,true).length,f.right-f.left)
  const cost=flow(f,plots(t,true))
  for(const line of lanes(f,cost)){
   assert.equal(cellId(line.at(-1)),f.exit)
   assert.ok(line.some(p=>cellId(p)===(f.top+4)*26+f.right))
   for(let j=1;j<line.length;j++)assert.equal(cost[cellId(line[j])],cost[cellId(line[j-1])]-1)
  }
  assert.equal(t.buildings.length,0)
  assert.deepEqual(t.nav.cost,flow(f,[]))
 })

 test(name+' · kein Gegner darf in einer Tasche hinter Türmen eingeschlossen werden',()=>{
  const t=battle(layout).teams[0],map=t.nav.map,f=map.field
  const p=at(10,f.top+5),id=cellId(p)
  for(const d of [1,-1,26])t.buildings.push({k:0,...cellCenter(id+d)})
  const last=cellCenter(id-26)
  assert.ok(flow(f,[...t.buildings,last]))
  assert.match(blocked(map,t,last,0),/einschließen/)
  t.mobs.push({...p,k:1,hp:10})
  assert.match(blocked(map,t,last,0),/einschließen/)
  assert.equal(blocked(map,t,at(15,f.top+5),0),undefined)
 })

 test(name+' · kein ständiges Umleiten durch Verkauf, Neubewertung beim Wellenwechsel',()=>{
  const b=battle(layout),t=b.teams[0],f=t.nav.map.field
  const wall=Array.from({length:f.right-f.left},(_,i)=>({...at(f.left+i,f.top+5),id:i+1,k:0,level:1,owner:'p0',paid:100,time:0}))
  t.buildings.push(...wall)
  t.nav.refresh()
  t.mobs.push({...cellCenter(f.entries[0]),k:0,hp:10})
  const sell=()=>b.command('p0',{type:'sell',b:wall[6].id})
  b.wave=1;b.waveEnd=b.tick+50
  const length=t.nav.cost[f.entries[0]]
  assert.match(sell(),/Verkauf/)
  assert.equal(t.buildings.length,wall.length)
  b.waveEnd=b.tick+40
  assert.equal(sell(),undefined)
  assert.ok(t.nav.cost[f.entries[0]]<length)
 })

 test(name+' · Bosse und schnelle Einheiten passieren versetzte, ein Feld breite Lücken',()=>{
  const b=battle(layout),t=b.teams[0],nav=t.nav,f=nav.map.field
  t.heroes[0].dead=9000;b.wave=30
  for(let j=0;j<(layout===13?3:6);j++){
   const y=f.top+3+j*(layout===13?5:6),gap=f.left+(j*11+42)%(f.right-f.left+1)
   for(let x=f.left;x<=f.right;x++)if(x!==gap)t.buildings.push({k:0,...at(x,y)})
  }
  for(let tick=0;tick<6000;tick++){
   nav.begin()
   if(tick<300&&tick%3===0){
    const m=b.spawn(t,tick/3,null,tick%9===0?0:null)
    m.spell=99999
    if(m.boss)m.speed=25
    else if(tick%2)m.speed*=1.5
   }
   for(const m of t.mobs){
    b.monster(t,m)
    if(inField(f,m))assert.ok(nav.cost[cellId(m)]>0)
   }
   t.mobs=t.mobs.filter(m=>m.hp>0)
   if(tick>=300&&!t.mobs.length)break
  }
  assert.equal(t.breaches,100)
 })

 test(name+' · ein neuer Turm lenkt eine bereits laufende Einheit um',()=>{
  const b=battle(layout),t=b.teams[0],nav=t.nav,f=nav.map.field
  const m=b.spawn(t,1)
  Object.assign(m,at(8,f.top+3),{path:0,k:0,next:f.index})
  nav.begin()
  nav.march(m,nav.map.paths[0],50)
  const wallY=f.top+6
  for(let x=f.left;x<f.right;x++){
   const p=at(x,wallY)
   assert.equal(blocked(nav.map,t,p,0),undefined)
   t.buildings.push({k:0,...p})
  }
  let passed=false
  for(let j=0;j<1100&&m.next===f.index;j++){
   nav.begin()
   nav.march(m,nav.map.paths[0],50)
   if(Math.floor(m.y/64)===wallY){
    assert.equal(Math.floor(m.x/64),f.right)
    passed=true
   }
  }
  assert.ok(passed)
  assert.equal(m.next,f.index+1)
 })

 test(name+' · Luftgegner behalten die direkte Fluglinie, auch bei einer Turmreihe',()=>{
  const b=battle(layout),t=b.teams[0],nav=t.nav,f=nav.map.field
  const start=cellCenter(f.entries[0]),end=cellCenter(f.exit)
  const m=b.spawn(t,1)
  Object.assign(m,start,{path:0,k:4,next:f.index})
  for(let x=f.left;x<f.right;x++)t.buildings.push({k:0,...at(x,f.top+4)})
  for(let j=0;j<800&&m.next===f.index;j++){
   nav.begin()
   nav.march(m,nav.map.paths[0],50)
   const part=(m.y-start.y)/(end.y-start.y)
   assert.ok(Math.abs(m.x-start.x-(end.x-start.x)*part)<.01)
  }
  assert.equal(m.next,f.index+1)
 })

 test(name+' · die KI verlängert mit eigenen Türmen den Weg',()=>{
  const b=battle(layout,1,1),t=b.teams[0],f=t.nav.map.field,initial=flow(f,[])
  t.castle=2;t.heroes[0].gold=5000
  b.wave=12;b.waveEnd=5000
  for(let i=0;i<1400;i++){b.step();t.fx.length=0}
  assert.ok(t.buildings.some(a=>inField(f,a)))
  assert.ok(f.entries.every(k=>t.nav.cost[k]>0))
  assert.ok(f.entries.some(k=>t.nav.cost[k]>initial[k]))
 })
}
