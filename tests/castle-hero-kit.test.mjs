import test from 'node:test'
import assert from 'node:assert/strict'
import {FieldBattle} from './castle-fixture.mjs'
import {advanceMissiles} from '../app/games/castle/battle.mjs'
import {defaults,develop,attackRange,attackInterval,recovery,heroes} from '../app/public/castle/rules.js'

function setup(k,friend){
 const b=new FieldBattle({...defaults,mode:0,wait:0,fog:0},[k,friend].filter(i=>i!=null).map((k,slot)=>({id:'h'+slot,slot,k,name:'Test'})))
 b.wave=1;b.waveEnd=500
 const t=b.teams[0],[h,ally]=t.heroes
 for(const a of t.heroes){
  Object.assign(a,{level:25,mp:500,cap:500,x:800+a.slot*40,y:800,guard:0,hold:true,paths:[0,0]})
  develop(a)
 }
 const spawn=(x=880,y=800)=>Object.assign(b.spawn(t,1),{x,y,k:0,role:'grunt',trait:'',hp:10000,max:10000,shot:20,speed:0})
 const cast=(i,p=h,hero=h)=>b.command(hero.id,{type:'cast',i,x:p.x,y:p.y})
 return {b,t,h,ally,spawn,cast}
}
test('Jede Technik und Vollendung lässt sich lebend genau einmal an der Burg wechseln',()=>{
 for(let k=0;k<heroes.length;k++){
  const {b,t,h}=setup(k)
  h.paths=[]
  const cmd=(type,i,bIndex)=>b.command(h.id,{type,i,b:bIndex})
  for(const stage of [0,1]){
   assert.equal(cmd('path',0,stage),undefined)
   h.x=500
   assert.ok(cmd('change',stage,0))
   Object.assign(h,t.nav.map.end,{dead:5})
   assert.ok(cmd('change',stage,0))
   h.dead=0
   assert.equal(cmd('change',stage,0),undefined)
   assert.ok(cmd('change',stage,1))
   assert.equal(h.paths[stage],1)
  }
 }
})
test('Ritter schützt mit Rettung einen Verbündeten und verbraucht eine Parade',()=>{
 const {b,t,h,ally,cast,spawn}=setup(0,7)
 h.paths[0]=1
 assert.equal(cast(0,ally),undefined)
 assert.ok(ally.guard>0)
 ally.y+=100
 const m=spawn(h.x+38)
 b.hero(t,h)
 b.strike(t,m,h,40)
 assert.equal(h.parry,4)
 assert.equal(h.parryReady,false)
})
test('Glutkugel lässt Eis stehen, Feuerball bricht es erst beim Aufprall',()=>{
 const {b,t,h,cast,spawn}=setup(1)
 const m=spawn()
 assert.equal(cast(1,m),undefined)
 b.hero(t,h)
 for(let i=0;i<5;i++)advanceMissiles(t)
 assert.ok(m.frost&&m.hp<m.max)
 assert.equal(cast(0,m),undefined)
 const mp=h.mp
 assert.ok(m.frost)
 for(let i=0;i<6;i++)advanceMissiles(t)
 assert.equal(m.frost,0)
 assert.ok(h.mp>mp)
})
test('Knochenruf verbraucht einen Haufen, Gruftwache hält die Zielposition',()=>{
 const {t,h,cast}=setup(2)
 const p={x:915,y:800}
 h.bones.push({...p,time:8,max:100})
 assert.equal(cast(0,p),undefined)
 assert.equal(h.bones.length,0)
 assert.equal(t.pets.length,2)
 assert.equal(t.pets[1].defender,true)
 assert.equal(cast(2,p),undefined)
 assert.equal(t.pets.filter(a=>a.army&&a.post.x===p.x).length,4)
})
test('Krieger sammelt Treffer bis zum begrenzten Gegenstoß',()=>{
 const {b,t,h,cast,spawn}=setup(3)
 const m=spawn()
 assert.equal(cast(2),undefined)
 b.strike(t,m,h,15)
 assert.equal(h.absorbed,1)
 h.shot=10
 for(let i=0;i<40;i++)b.hero(t,h)
 assert.equal(h.bulwark,0)
 assert.ok(m.hp<m.max)
})
test('Waldläufer geht nach Stillstand in Schützenstellung und löst sie bei Bewegung',()=>{
 const {b,t,h}=setup(4)
 const range=attackRange(h,t),interval=attackInterval(h)
 for(let i=0;i<10;i++)b.hero(t,h)
 assert.ok(h.braced&&attackRange(h,t)>range&&attackInterval(h)>interval)
 h.x+=5;b.hero(t,h)
 assert.equal(h.braced,false)
})
test('Druide verbraucht die gezielt gesetzte Blüte beim Heilen',()=>{
 const {h,ally,cast}=setup(5,1)
 h.paths[0]=1
 assert.equal(cast(0,ally),undefined)
 assert.equal(h.flower.x,ally.x)
 ally.hp=10
 assert.equal(cast(1),undefined)
 assert.ok(ally.hp>10)
 assert.equal(h.flower,null)
})
test('Sturmrufer unterbricht zwei Zauber, bekommt nur einmal Abklingzeit zurück',()=>{
 const {h,cast,spawn}=setup(6)
 const m=spawn(),n=spawn(920)
 m.incantation=n.incantation=1
 assert.equal(cast(0,m),undefined)
 assert.equal(m.incantation,null)
 assert.equal(n.incantation,null)
 assert.equal(h.cd[0],recovery(h,0)-1-.15*h.skills[4])
})
test('Bardin verteilt das Mana erst auf dem Rückweg und reduziert nur Q und W',()=>{
 const {b,t,h,ally,cast,spawn}=setup(7,4)
 spawn(900)
 ally.mp=h.mp=100
 b.hero(t,h)
 const mp=h.mp
 for(let i=0;i<3;i++)advanceMissiles(t)
 assert.equal(ally.mp,100)
 for(let i=0;i<3;i++)advanceMissiles(t)
 assert.ok(ally.mp>100&&h.mp>mp)
 ally.cd=[5,6,40]
 assert.equal(cast(1),undefined)
 assert.deepEqual(ally.cd,[3,4,40])
 assert.equal(h.cd[1],recovery(h,1))
})
test('Pionier schießt ballistisch auf Boden, ein ausgewichenes Ziel bleibt unverletzt',()=>{
 const {b,t,h,spawn}=setup(8)
 const m=spawn()
 b.hero(t,h)
 assert.equal(t.missiles[0].view.projectile,'shell')
 m.y+=150
 for(let i=0;i<6;i++)advanceMissiles(t)
 assert.equal(m.hp,m.max)
})

test('Zugabe wiederholt genau einmal, verbraucht weder zusätzliches Mana noch eine weitere Leiche',()=>{
 const {b,t,h,ally,cast}=setup(7,2)
 assert.equal(cast(2),undefined)
 assert.ok(ally.beat&&ally.encore)
 ally.beat=0
 const p={x:890,y:800}
 ally.bones=[{...p,time:8,max:50},{...p,time:8,max:50}]
 assert.equal(cast(0,p,ally),undefined)
 assert.equal(t.pets.length,2)
 const mp=ally.mp
 for(let i=0;i<8;i++)b.hero(t,ally)
 assert.equal(t.pets.length,3)
 assert.equal(ally.bones.length,1)
 assert.equal(ally.record.casts,1)
 assert.ok(ally.mp>=mp)
 assert.ok(t.pets[2].hp<t.pets[0].hp)
})
test('Eisnova und Meteorschauer belohnen nur den ersten Temperaturschock des Einsatzes',()=>{
 const {b,t,h,spawn,cast}=setup(1)
 h.paths[1]=1;h.shot=10
 const p={x:910,y:800}
 for(const x of [820,910,1000])spawn(x)
 assert.equal(cast(1,p),undefined)
 assert.equal(cast(2,p),undefined)
 const mp=h.mp
 for(let i=0;i<23;i++)b.step()
 assert.equal(t.fields.length,0)
 const refund=5+2*h.skills[4]
 assert.ok(h.mp-mp>=refund&&h.mp-mp<refund*2)
})
test('Stille blockiert neue Beschwörungen, unterbricht aber keinen begonnenen Zauber',()=>{
 const {b,t,h,spawn,cast}=setup(6)
 const casting=Object.assign(spawn(),{role:'summoner',incantation:1.2,spell:6})
 const ready=Object.assign(spawn(912),{role:'summoner',spell:0})
 assert.equal(cast(1,ready),undefined)
 b.step()
 assert.equal(casting.incantation,1.1)
 assert.ok(ready.muted&&!ready.incantation)
})
test('Schuss auf die eigene Position trifft bei gleicher Richtung keine seitlichen Ziele',()=>{
 const {b,t,h,spawn,cast}=setup(4)
 const side=spawn(910)
 h.shot=10;h.facing={x:0,y:-1}
 assert.equal(cast(2),undefined)
 for(let i=0;i<7;i++)b.step()
 assert.equal(side.hp,side.max)
})
