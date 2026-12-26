import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle,spawnTimes} from '../app/games/castle/battle.mjs'
import {defaults,nextXP,onRoad,breachCost,waveFor} from '../app/public/castle/rules.js'
import {spawnRate,teamPressure} from '../app/public/castle/pacing.js'

function start(k=1,layout=8,botLevel){
 const b=new Battle({...defaults,layout,mode:0,wait:90,fog:0},[{slot:0,k,id:'hero',team:1,bot:botLevel!=null,botLevel}])
 const t=b.teams[0]
 return {b,t,h:t.heroes[0],nav:t.nav}
}

test('Titanenwellen und die beiden Erholungswellen behalten ihren gemeinsamen Takt',()=>{
 const sizes=[24,25,26,27,28].map(w=>spawnTimes(40,()=>0,w))
 assert.deepEqual(sizes.map(a=>a.length),[41,35,33,37,41])
 assert.deepEqual(sizes.map(a=>new Set(a).size),[10,10,8,9,10])
 assert.deepEqual([120,121,160,161,200,201,250,251].map(spawnRate),[1,.9,.9,.75,.75,.6,.6,.4])
 assert.deepEqual([3,4,6,8,9,12].map(teamPressure),[[1,1],[.95,1],[.9,.95],[.875,.95],[.85,.92],[.85,.92]])
})

test('Aufgestaute Portalgruppen behalten Typ und Eile und werden nicht zu Endbossen',()=>{
 const {b,t,nav}=start()
 b.wave=b.fastWave=17
 for(let i=0;i<251;i++)t.mobs.push({id:-1-i,x:480,y:800,hp:1,k:0})
 nav.begin()
 for(let i=1;i<=10;i++)b.arrival(t,i)
 assert.equal(t.mobs.length,255)
 assert.equal(t.portalQueue.waiting.length,6)
 t.mobs.length=0;nav.begin()
 assert.equal(b.snapshot(t).remaining,6)
 assert.equal(b.snapshot(t).team.portalQueue,undefined)
 b.wave=25;b.finalBoss=true;b.fastWave=0
 for(b.tick=1;b.tick<=72;b.tick++)b.drain(t)
 assert.equal(t.mobs.length,6)
 assert.ok(t.mobs.every(m=>!m.boss&&m.fast&&m.skin===waveFor(17)[3]))
 assert.equal(b.snapshot(t).remaining,0)
})

test('Vier Schlossstufen erhalten den bisherigen Schaden und schalten die Rettung bei 30 % frei',()=>{
 const {b,t,h}=start()
 t.hp-=410
 for(let i=1;i<=4;i++){
  t.castle=i;b.fortify(t)
  assert.equal(t.maxHp,3000+150*i)
  assert.equal(t.maxHp-t.hp,410)
 }
 const rescue=()=>b.command(h.id,{type:'rescue',i:1})
 t.hp=1081;assert.ok(rescue())
 t.hp--;assert.equal(rescue(),undefined)
 assert.equal(t.shield,15);assert.ok(rescue())
 assert.deepEqual([{}, {elite:true},{boss:true}].map(breachCost),[95,190,500])
 t.hp=0;b.fortify(t);assert.equal(t.hp,0)
})

test('Frühere erste Fähigkeiten kosten bis Stufe 10 insgesamt gleich viele EP',()=>{
 const {h}=start()
 let prior=0,current=0
 for(h.level=1;h.level<10;h.level++){
  const n=h.level
  prior+=Math.round((245+37*n+1.1*n**2)*h.xpScale)
  current+=nextXP(h)
  if(n<=3)assert.ok(current<prior)
 }
 assert.equal(current,prior)
})

test('Krieger reduziert Fernkampfschaden nur im festen Stand zusätzlich',()=>{
 const {b,t,h}=start(3)
 const hit=(braced,role)=>{
  h.hp=h.max;h.guard=0;h.braced=braced
  b.strike(t,{role,k:0,hp:100,x:h.x+100,y:h.y},h,100)
  return h.max-h.hp
 }
 assert.ok(Math.abs(hit(true,'archer')-.85*hit(true,'grunt'))<1e-6)
 assert.equal(hit(false,'archer'),hit(false,'grunt'))
})

test('Natternhain · mittlere KI deckt den Zufluss von Norden mit den ersten Türmen',()=>{
 const {b,t,h,nav}=start(1,10,1)
 t.castle=1
 assert.ok(h.y<nav.map.end.y)
 for(let tick=0;tick<600&&t.buildings.length<2;tick++)b.step()
 assert.equal(t.buildings.length,2)
 assert.ok(t.buildings.every(o=>o.y<nav.map.end.y&&onRoad(nav.map,o,110)))
})

test('Felsenpass · eng gestaffelte Reihen biegen auch am äußeren Rand des Knotens ab',()=>{
 const {b,t,nav}=start()
 const line=nav.map.paths[1],next=line.length-3
 const m=Object.assign(b.spawn(t,1),{x:879,y:3230,path:1,next})
 const tail=Object.assign(b.spawn(t,2),{x:859,y:3245})
 for(let i=0;i<24;i++)t.mobs.push({x:330,y:200+i*27,hp:100,k:0,id:500+i})
 nav.begin();nav.wait.set(m,39)
 assert.ok(nav.occupied(m,tail))
 nav.march(m,line,60)
 assert.equal(m.next,next+1)
 assert.equal(m.y,3230)
 nav.march(m,line,60)
 assert.ok(m.y<3230)
 const reinforcement={id:999,x:820,y:3100,k:0,hp:100}
 t.mobs.push(reinforcement)
 assert.ok(nav.occupied(m,reinforcement))
})

test('Bei einer festsitzenden Front kommt Hilfe, während ein Bot das Tor sichert',()=>{
 const b=new Battle({...defaults,layout:10,mode:0,wait:90,fog:0},[0,1,2].map(slot=>({
  slot,id:'p'+slot,k:1,team:1,bot:true,botLevel:1
 })))
 const t=b.teams[0],[guard,helper,ally]=t.heroes
 for(const h of t.heroes)h.gold=0
 const {x,y}=t.nav.map.end
 Object.assign(ally,{x,y:y-800})
 const enemy=Object.assign(b.spawn(t,1),{x,y:y-882,focus:ally.id,role:'archer',hp:1200})
 for(let i=1;i<=160;i++)b.spawn(t,i)
 b.step()
 assert.equal(helper.target,enemy.id)
 assert.notEqual(guard.target,enemy.id)
})
