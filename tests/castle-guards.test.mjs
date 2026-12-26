import test from 'node:test'
import assert from 'node:assert/strict'
import {FieldBattle} from './castle-fixture.mjs'
import {defaults,distance,range,upgradeBenefits,guardSeconds,invisibleWave,unlocked} from '../app/public/castle/rules.js'
import {forecast} from '../app/public/castle/forecast.js'

function game(fog=0){
 const b=new FieldBattle({...defaults,mode:0,wait:90,fog},[{id:'a',slot:0,k:0},{id:'b',slot:1,k:1}])
 const t=b.teams[0]
 t.castle=4
 const site=(k,x=736,y=800)=>{
  const o={id:++t.serial,k,x,y,level:1,owner:'b',time:0,shot:0,paid:125}
  t.buildings.push(o)
  t.nav.refresh()
  return o
 }
 return {b,t,site}
}
test('Nur spätere Geisterwellen tragen Unsichtbarkeit, mit Warnung in der Vorschau',()=>{
 const {b,t}=game()
 t.castle=1
 assert.equal(unlocked(t,8),false)
 t.castle=2
 assert.equal(unlocked(t,8),true)
 assert.ok(forecast({wave:10},b.c).every(a=>a.special!=='Unsichtbar'))
 for(let w=1;w<=43;w++){
  b.wave=w
  const cloak=[23,33,43].includes(w)
  assert.equal(!!b.spawn(t,1).invisible,cloak)
  assert.equal(invisibleWave(w),cloak)
  assert.equal(!!b.spawn(t,1,{path:0,x:360,y:340}).invisible,false)
 }
 const warning=forecast({wave:20},b.c)[2]
 assert.equal(warning.special,'Unsichtbar')
 assert.match(warning.tip,/Wachauge/)
 b.finalBoss=true;b.wave=23
 assert.ok(!b.spawn(t,0).invisible)
})
for(const fog of [0,1])test('Nur ein fertiges Wachauge im Radius gibt Geister als Ziel frei, Nebel '+fog,()=>{
 const {b,t,site}=game(fog),h=t.heroes[0]
 b.wave=23
 const m=Object.assign(b.spawn(t,1),{x:h.x+32,y:h.y})
 const tower=site(0,h.x-75,h.y)
 const eye=site(8,m.x-380,m.y)
 eye.time=1
 const snap=()=>b.snapshot(t).team
 const order=()=>b.command(h.id,{type:'attack',i:m.id})
 assert.equal(snap().mobs.length,0)
 assert.match(order(),/sichtbar/)
 b.structure(t,tower)
 assert.equal(tower.shot,0)
 eye.time=0
 assert.equal(snap().mobs[0].invisible,true)
 assert.equal(order(),undefined)
 b.structure(t,tower)
 assert.ok(tower.shot>0)
 m.x++
 assert.equal(snap().mobs.length,0)
 b.hero(t,h)
 assert.ok(!h.target)
 eye.level=2
 assert.equal(snap().mobs.length,1)
 b.command('b',{type:'sell',b:eye.id})
 assert.equal(snap().mobs.length,0)
 assert.match(order(),/sichtbar/)
})
test('Bastion füllt die Wache einzeln bis zur Ausbaustufe, ersetzt Gefallene und räumt beim Verkauf auf',()=>{
 const {b,t,site}=game(),base=site(10)
 base.time=1
 const run=n=>{for(let i=0;i<n;i++)b.structure(t,base)}
 run(9)
 assert.equal(t.pets.length,0)
 run(2)
 assert.equal(t.pets.length,1)
 assert.equal(t.pets[0].owner,'b')
 assert.match(upgradeBenefits(base,t,b.c)[0],/Krieger 1 → 2/)
 base.level=5
 const period=guardSeconds*10
 run(period-1)
 assert.equal(t.pets.length,1)
 run(period*4)
 assert.equal(t.pets.length,5)
 const dead=t.pets[0]
 b.strike(t,{},dead,5000)
 b.step()
 assert.equal(t.pets.length,4)
 run(period-2)
 assert.equal(t.pets.length,4)
 run(1)
 assert.equal(t.pets.filter(p=>p.bastion===base.id).length,5)
 assert.ok(!t.pets.includes(dead))
 assert.equal(b.command('b',{type:'sell',b:base.id}),undefined)
 assert.equal(t.pets.length,0)
})
test('Bastionskrieger verteidigt den Standort, ignoriert Flieger und kehrt nach der Verfolgung zurück',()=>{
 const {b,t,site}=game(),base=site(10,480,800)
 b.structure(t,base)
 const p=t.pets[0],r=range(base,t)
 const m=Object.assign(b.spawn(t,1),{x:base.x+165,y:base.y,stun:90,hp:5000,max:5000,k:4})
 const run=n=>{for(let i=0;i<n;i++)b.step()}
 run(15)
 assert.equal(distance(p,p.post),0)
 m.k=0
 run(40)
 assert.ok(m.hp<m.max)
 assert.ok(distance(p,p.post)>40)
 m.x=base.x+r+1
 const hp=m.hp
 run(50)
 assert.equal(m.hp,hp)
 assert.ok(distance(p,p.post)<=30)
})

test('Spellbringer ruft auch im Tod auf freies Gelände und schützt den gemeinsamen Vorrat',()=>{
 const {b,t,site}=game(),[h,ally]=t.heroes
 const call=(i,at={x:390,y:480},id=h.id)=>b.command(id,{type:'champion',i,...at})
 b.pause=0;b.wave=10
 assert.match(call(1),/bauen/)
 const source=site(16)
 source.mana=300
 h.guard=0;b.strike(t,{},h,5000)
 assert.ok(h.dead)
 assert.ok(call(3))
 assert.ok(call(0,{x:NaN,y:1}))
 assert.ok(call(0,{x:source.x,y:source.y}))
 assert.equal(source.mana,300)
 assert.equal(call(1),undefined)
 assert.equal(source.mana,200)
 assert.equal(t.spellCD,8)
 assert.equal(t.championCD,60)
 assert.ok(call(2,undefined,ally.id))
 assert.equal(source.mana,200)
 const [p]=t.pets
 assert.equal(p.life,undefined)
 assert.equal(p.x,390)
 assert.equal(p.y,480)
 assert.equal(b.snapshot(t).team.pets[0].champion,1)
 b.pause=90
 for(let i=0;i<299;i++)b.step()
 b.step()
 assert.equal(t.pets[0],p)
 assert.equal(t.championCD,30)
 b.strike(t,{},p,p.hp)
 b.step()
 assert.equal(t.pets.length,0)
})
test('Eisenwacht bindet Gegner, Glutweber trifft Gruppen, Himmelsjäger priorisiert Flieger',()=>{
 for(const i of [0,1,2]){
  const {b,t,site}=game()
  const source=site(16)
  source.mana=300
  b.pause=0;b.wave=10
  assert.equal(b.command('a',{type:'champion',i,x:420,y:480}),undefined)
  const p=t.pets[0]
  b.pause=90
  const enemy=(x,k)=>Object.assign(b.spawn(t,1),{x,y:480,k,role:'grunt',stun:20,resist:'',hp:5000,max:5000})
  const ground=enemy(450,0),air=enemy(505,4)
  for(let n=0;n<6;n++)b.step()
  if(!i)assert.equal(ground.taunt,p.id)
  assert.equal(ground.hp<5000,i!==2)
  assert.equal(air.hp<5000,i!==0)
 }
})
test('Tod entfernt persönliche Begleiter, lässt die Burgwache und fremde Einheiten leben',()=>{
 const {b,t,site}=game(),[h,ally]=t.heroes
 const source=site(16)
 source.mana=100
 b.pause=0;b.wave=10
 b.command(h.id,{type:'champion',i:0,x:420,y:480})
 const base=site(10,300,800)
 base.owner=h.id
 b.structure(t,base)
 for(const [k,owner] of [[7,h.id],[5,h.id],[0,ally.id]])t.pets.push({k,owner,x:350,y:600,id:++t.serial,hp:100,life:5,shot:0})
 h.guard=0;b.strike(t,{},h,5000)
 assert.deepEqual(t.pets.map(p=>p.hp>0),[true,true,false,false,true])
 assert.equal(t.fx.filter(f=>f.type==='bones').length,1)
 b.pause=90;b.step()
 assert.equal(t.pets.length,3)
})

test('Aufwertungen behalten Sicht und Enttarnung der letzten fertigen Stufe',()=>{
 const {b,t,site}=game(1)
 b.wave=23
 const m=Object.assign(b.spawn(t,1),{x:100,y:100})
 const eye=site(8,480,100),tower=site(0,320,480)
 const sight=()=>b.snapshot(t).team
 const r=o=>sight().vision.circles.find(([x,y])=>x===o.x&&y===o.y)?.[2]
 const radius=r(tower)
 assert.equal(r(eye),380)
 eye.level=tower.level=2
 eye.time=tower.time=15
 assert.equal(r(tower),radius)
 assert.equal(r(eye),380)
 assert.equal(sight().mobs[0].id,m.id)
 m.x=96
 assert.equal(sight().mobs.length,0)
 eye.time=tower.time=0
 assert.ok(r(tower)>radius)
 assert.ok(r(eye)>380)
 assert.equal(sight().mobs.length,1)
})
test('Flüche und Gegenzauber funktionieren im Tod, Heldenaktionen bleiben gesperrt',()=>{
 const b=new FieldBattle({...defaults,mode:1},[{id:'a',k:1,slot:0},{id:'b',k:2,slot:1}])
 const [t,rival]=b.teams,h=t.heroes[0]
 b.pause=0;b.wave=4
 const source={k:16,id:1,time:0,mana:300,owner:h.id}
 t.buildings.push(source)
 h.guard=0;b.strike(t,{},h,5000)
 assert.match(b.command('a',{type:'cast',i:0}),/gefallen/)
 assert.equal(b.command('a',{type:'curse',team:rival.id,i:0}),undefined)
 assert.equal(rival.rush,12)
 assert.equal(source.mana,205)
 t.ban=5
 assert.match(b.command('a',{type:'counter',i:0}),/Spellbringer bereit/)
 t.spellCD=0
 const wave=b.spawn(t,1)
 assert.equal(b.command('a',{type:'counter',i:0}),undefined)
 assert.equal(t.ban,5)
 assert.equal(wave.stasis,15)
 assert.equal(source.mana,120)
 assert.ok(h.dead)
})
