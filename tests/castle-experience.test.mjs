import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,combatXpTicks} from '../app/public/castle/rules.js'

function setup(...classes){
 const b=new Battle({...defaults,mode:0,wait:60},classes.map((k,slot)=>({id:'h'+slot,k,slot})))
 const t=b.teams[0],[h,a,d]=t.heroes
 for(const [j,v] of t.heroes.entries())Object.assign(v,{x:800+20*j,y:800,hold:true,guard:0})
 const mob=(dx=80)=>Object.assign(b.spawn(t,0),{x:800+dx,y:800,hp:500,max:500,stun:20,
  k:0,role:'grunt',trait:'',resist:'',hidden:false})
 const run=n=>{for(let i=0;i<n;i++)b.step()}
 const cast=i=>{
  h.skills[i]=1;h.cd[i]=0;h.mp=h.cap
  assert.equal(b.command(h.id,{type:'cast',i,x:h.x,y:h.y}),undefined)
 }
 return {b,t,h,a,d,mob,run,cast}
}
test('Turmwache halbiert nur den persönlichen Anteil und verliert keine halben EP',()=>{
 const {b,t,h,a,d}=setup(1,2,3)
 a.combatTicks=1;d.dead=12
 const reward=()=>b.reward(t,{bounty:14,experience:26})
 reward()
 assert.deepEqual([h.xp,h.xpHalf,a.xp,d.xp],[6,1,13,0])
 h.combatTicks=1;reward()
 assert.deepEqual([h.xp,h.xpHalf,a.xp],[19,1,26])
 h.combatTicks=0;reward()
 assert.deepEqual([h.xp,h.xpHalf,a.xp,d.xp],[26,0,39,0])
 assert.deepEqual([h.gold,a.gold,d.gold],[481,481,460])
})
test('Persönlicher Treffer zählt ab Einschlag, erneuert acht Spielsekunden und läuft auch bei 32× nach 80 Ticks ab',()=>{
 const {b,t,h,mob,run}=setup(4)
 const hit=()=>{
  Object.assign(mob(),{hp:1,experience:12,bounty:1})
  h.shot=0
  b.step()
  assert.equal(t.missiles.length,1)
  run(t.missiles[0].view.windup+t.missiles[0].view.steps)
 }
 hit()
 assert.deepEqual([h.xp,h.combatTicks],[12,80])
 run(47)
 assert.equal(b.snapshot(t).team.heroes[0].combatTicks,33)
 hit()
 assert.equal(h.combatTicks,combatXpTicks)
 b.tempo=32
 run(79)
 assert.equal(h.combatTicks,1)
 b.reward(t,{experience:12});b.step();b.reward(t,{experience:12})
 assert.deepEqual([h.xp,h.combatTicks],[42,0])
})
test('Effektive Heilung zählt, Überheilung, natürliche Regeneration und Heilgebäude nicht',()=>{
 const {b,t,h,a,cast}=setup(5,1)
 cast(1);assert.equal(h.combatTicks,0)
 a.hp-=70
 t.buildings.push({id:900,k:9,level:1,owner:h.id,x:a.x,y:a.y})
 b.step()
 assert.ok(a.hp>a.max-70)
 assert.deepEqual([h.combatTicks,a.combatTicks],[0,0])
 cast(1)
 assert.deepEqual([h.combatTicks,a.combatTicks],[80,0])
 b.strike(t,{},h,99999)
 assert.ok(h.dead);assert.equal(h.combatTicks,0)
 h.dead=.1;b.step()
 assert.equal(h.combatTicks,0)
})
test('Wurzeln und Spott brauchen ein gültiges Ziel, aber keinen Schaden',()=>{
 for(const k of [3,5]){
  const {h,mob,cast}=setup(k)
  cast(0);assert.equal(h.combatTicks,0)
  const m=mob(38);cast(0)
  assert.ok(m.root||m.lure)
  assert.deepEqual([m.hp,h.combatTicks],[500,80])
 }
})
test('Persönlicher Begleiter zählt, automatischer Turm und Königsgarde nicht',()=>{
 for(const type of ['archer','tower','royal']){
  const {t,h,mob,run}=setup(2)
  h.shot=30
  const p={owner:h.id,id:++t.serial,k:0,level:1,x:800,y:800,shot:0,hp:100,max:100}
  if(type==='tower')t.buildings.push(p)
  else t.pets.push({...p,[type]:true})
  if(type==='royal'){
   h.x=p.x=t.nav.map.end.x;h.y=p.y=t.nav.map.end.y
   Object.assign(t.pets[0],{x:h.x,y:h.y+100})
  }
  const m=mob()
  if(type==='royal')Object.assign(m,{x:h.x,y:h.y+120})
  run(10)
  assert.ok(m.hp<500,type)
  assert.equal(h.combatTicks>0,type==='archer',type)
 }
})
