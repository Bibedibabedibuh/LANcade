import test from 'node:test'
import assert from 'node:assert/strict'
import {match,act,tick} from '../app/games/kronenkrawall/engine.mjs'
import {ability,spellStats,upgrade,viable} from '../app/public/kronenkrawall/magic.js'
import {heroLevel,health,units} from '../app/public/kronenkrawall/rules.js'

const building=(k,x,y)=>({k,x,y,l:1,hp:health(k,1)})
function setup(settings={},hero=0){
 const g=match([{id:'a',hero},{id:'b'},{id:'c'}],{minutes:10,protect:0,events:false,...settings})
 const [p,v]=g.players
 for(const player of g.players){
  Object.assign(player,{progress:5,age:5,stage:11,gold:1000,wood:1000,mana:100})
  Object.assign(player.base[0],{hp:health(0,5),l:5,hit:999})
 }
 p.base.push(building(12,2,2))
 function troop(i,to,x,y,k=0,eta=0){
  const u={id:++g.uid,i,to,k,n:6,hp:6*units[k][5],x,y,edge:1,order:0,eta,start:0,hit:999}
  g.groups.push(u)
  return u
 }
 const step=t=>{for(let j=0;j<t*4;j++)tick(g)}
 const cast=(k,to=0,x=6,y=6)=>act(g,p,{cmd:'spell',k,to,x,y})
 return {g,p,v,troop,step,cast}
}
test('Heroes keep their roles and gain levels, activation healing, cooldown and equipment effects',()=>{
 for(let hero=0;hero<8;hero++){
  const {p,g,troop}=setup({},hero)
  const a=ability(p)
  p.kills=300
  assert.equal(heroLevel(p),5)
  assert.ok(ability(p).heal>a.heal&&ability(p).cooldown<a.cooldown)
  const u=troop(0,1,1,1),later=troop(0,1,1,2,0,9)
  u.hp-=30;p.mana=0
  assert.ok(act(g,p,{cmd:'equip',k:hero%2}))
  assert.ok(act(g,p,{cmd:'skill'}))
  assert.ok(u.hp>units[0][5]*6-30)
  assert.ok((hero%2?u.tome:u.vial)>0)
  assert.ok(!later.tome&&!later.vial)
  assert.ok(!act(g,p,{cmd:'equip',k:1-hero%2}))
  assert.ok(!act(g,p,{cmd:'skill'}))
  if(hero===2)assert.equal(p.mana,100)
 }
})
test('Disabled settings and a missing forge reject locked improvements without payment',()=>{
 for(const setting of [{magic:false},{heroes:false}]){
  const {p,g,cast}=setup(setting)
  assert.equal(act(g,p,{cmd:'equip',k:1}),setting.heroes!==false)
  assert.equal(cast(1),setting.magic!==false)
  assert.equal(act(g,p,{cmd:'spellUp',k:0,level:1}),setting.magic!==false)
 }
 const {p,g}=setup()
 const equip={cmd:'equip',k:0},up={cmd:'spellUp',k:1,level:1}
 p.base[1].until=2
 assert.ok(!act(g,p,equip)&&!act(g,p,up))
 delete p.base[1].until
 p.age=2;p.stage=3
 assert.ok(!act(g,p,equip)&&!act(g,p,up))
 assert.deepEqual([p.gold,p.wood],[1000,1000])
})
test('All six upgrades charge once per level, reject stale input, and keep cast levels stable',()=>{
 for(let k=0;k<6;k++){
  const {p,g}=setup()
  for(const level of [1,2]){
   const offer=upgrade(p,k),before=p.gold
   const cmd={cmd:'spellUp',k,level}
   assert.ok(act(g,p,cmd))
   assert.ok(!act(g,p,cmd))
   assert.equal(p.gold,before-offer.gold)
  }
  assert.equal(p.spellLevels[k],3)
  assert.ok(!act(g,p,{cmd:'spellUp',k,level:3}))
  assert.notDeepEqual(spellStats(k,1),spellStats(k,3))
 }
 const {g,p,cast}=setup()
 assert.ok(cast(1))
 assert.ok(act(g,p,{cmd:'spellUp',k:1,level:1}))
 assert.equal(g.fields[0].level,1)
})
test('Healing pulses reach later arrivals, expire and never repair destroyed buildings',()=>{
 const {p,g,cast,step,troop}=setup({heroes:false}) // Isolate healing from defensive fire.
 const forge=p.base[1],ruin=building(8,3,2)
 forge.hp=20;ruin.hp=0;p.base.push(ruin)
 const u=troop(0,1,10,13,0,1)
 u.hp-=40
 const before=u.hp
 assert.ok(!cast(1,1))
 assert.equal(p.mana,100)
 assert.ok(cast(1,0,2,2))
 assert.ok(forge.hp>20)
 assert.ok(!cast(1))
 step(7)
 assert.ok(forge.hp>150)
 assert.equal(ruin.hp,0)
 assert.equal(g.fields.length,0)
 assert.ok(cast(1,1,12,13))
 const later=troop(0,1,10,12,0,8)
 later.hp-=30
 step(2)
 assert.ok(u.hp>before&&later.hp>6*units[0][5]-30)
})
test('Frost stops enemy guns, leaves distant towers shooting and rejects an empty battlefield',()=>{
 const {p,g,v,cast,step,troop}=setup()
 const gun=building(8,2,4),far=building(8,11,8)
 v.base.push(gun,far)
 assert.ok(!viable(g,p,2,1)&&!cast(2,1,2,4))
 troop(0,1,2,4);troop(0,1,11,8)
 assert.ok(cast(2,1,2,4))
 step(1)
 assert.equal(gun.hit,undefined)
 assert.ok(far.hit>0)
 step(2)
 assert.ok(gun.hit>0)
})
test('Shields are local, rage follows troops briefly, and offensive spells spare allies',()=>{
 const {p,g,cast,step,troop}=setup({mode:'team'})
 const friendly=troop(2,3,6,6),enemy=troop(1,3,6,6)
 troop(0,3,6,6)
 const hp=friendly.hp
 assert.ok(cast(0,3))
 assert.equal(friendly.hp,hp)
 assert.ok(enemy.hp<hp)
 step(6)
 assert.ok(cast(5,0,1,1))
 assert.ok(p.base[1].guard>g.t)
 assert.ok(!p.base[0].guard)
 step(6)
 const u=troop(0,1,2,2)
 assert.ok(cast(4,1,2,2))
 assert.ok(u.rageDamage>0&&u.rageSpeed>0)
 u.x=u.y=11;u.ice=g.t+3
 step(2)
 assert.ok(u.fury<=g.t)
})
test('Quake uses five pulses, hits barriers harder and cannot destroy a keep or storage',()=>{
 const {v,cast,troop,step}=setup()
 const wall=building(16,13,11),store=building(20,15,10)
 v.base.push(wall,store)
 v.base[0].hp=2
 troop(0,1,6,4)
 assert.ok(!cast(3,0))
 assert.ok(cast(3,1,13,12))
 const hp=wall.hp
 step(2)
 assert.ok(wall.hp<hp&&wall.hp<health(16,1)*.4)
 assert.equal(store.hp,health(20,1))
 assert.equal(v.base[0].hp,1)
})
