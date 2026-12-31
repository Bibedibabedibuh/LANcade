import test from 'node:test'
import assert from 'node:assert/strict'
import {match,act,tick} from '../app/games/kronenkrawall/engine.mjs'
import {ability,spellStats,upgrade,viable} from '../app/public/kronenkrawall/magic.js'
import {maintain} from '../app/games/kronenkrawall/champions.mjs'
import {heroLevel,health,units,occupied} from '../app/public/kronenkrawall/rules.js'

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
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,actual+' != '+expected)
test('Eight roles use five local abilities, with self healing and optional forge replacement',()=>{
 for(let hero=0;hero<8;hero++){
  const {p,g,troop}=setup({},hero)
  p.age=2
  const bases=[115,200,90,400,200,400,90,200]
  const a=ability(p)
  assert.equal(a.base,bases[hero])
  assert.equal(a.heal,[291,460,90,1600,460,1600,90,376][hero])
  p.kills=300
  assert.equal(heroLevel(p),5)
  assert.ok(ability(p).heal>a.heal&&ability(p).cooldown<a.cooldown)
  p.age=3;p.kills=0;p.mana=0
  maintain(g,p)
  const h=g.champions[0],far=troop(0,1,1,1)
  far.hp-=30;h.hp=1
  const before=occupied(g,p)
  assert.ok(act(g,p,{cmd:'skill'}))
  assert.equal(h.hp,Math.min(h.stats.max,1+a.heal))
  assert.equal(p.mana,0)
  assert.ok(!far.tome&&!far.vial&&far.hp===units[0][5]*6-30)
  assert.equal(occupied(g,p),before)
  assert.equal(g.groups.filter(u=>u.summon).reduce((n,u)=>n+u.n,0),[5,8,0,0,8,0,0,2][hero])
  assert.ok(!act(g,p,{cmd:'equip',k:1})&&!act(g,p,{cmd:'skill'}))
  g.t=p.skill
  assert.ok(act(g,p,{cmd:'equip',k:1}))
  assert.equal(ability(p).primary,'warden')
  assert.ok(act(g,p,{cmd:'equip',k:-1}))
  assert.equal(ability(p).primary,a.primary)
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
for(let i=0;i<3;i++)test('Archive spell tier '+(i+1)+' uses exact geometry, delays, totals and expiry',()=>{
 const level=i+1
 const rows=Array.from({length:6},(_,k)=>spellStats(k,level))
 assert.deepEqual(rows.map(r=>r.radius),[2,5,3.5,[3.5,3.8,4.1][i],5,5])
 assert.deepEqual(rows.map(r=>r.delay),[.9,1.5,1.5,1.5,1.5,1.5])
 assert.deepEqual(rows.map(r=>r.pulses),[1,41,1,5,60,1])
 assert.deepEqual(rows.map(r=>r.duration),[.1,12,2.5+.5*i,1.6,18,7])
 for(let k=0;k<6;k++){
  const {p,g,v,cast,troop,step}=setup({heroes:false})
  p.spellLevels[k]=level
  const r=rows[k],foe=[0,2].includes(k)
  const inside=troop(foe?1:0,1,6+r.radius,6,1)
  const outside=troop(foe?1:0,1,6.001+r.radius,6,1)
  const siege=troop(0,1,6,6,6)
  const tower=building(8,6,6),store=building(20,6,6)
  tower.hit=999;v.base.push(tower,store)
  if(k===3)troop(0,1,1,1).ice=99
  for(const u of g.groups){u.hp=1200;u.ice=r.delay;u.assist=k!==3}
  // Fix positions to measure an inclusive boundary independently of pathing.
  const advance=seconds=>{
   for(let j=0;j<seconds*4;j++){
    inside.x=6+r.radius;outside.x=inside.x+.001
    inside.y=outside.y=6
    step(.25)
   }
  }
  assert.ok(cast(k,1))
  const f=g.fields[0]
  advance(k===0?.75:1.25)
  assert.equal(f.count,0)
  advance(.25)
  assert.equal(f.count,1)
  assert.equal(outside.hp,1200)
  assert.ok(!outside.fury&&!outside.guard&&outside.ice===r.delay)
  assert.equal(store.hp,health(20,1))
  if(k===0){
   assert.equal(inside.hp,1200-150-30*i)
   assert.equal(tower.hp,health(8,1)-150-30*i)
   close(inside.ice,1)
  }else if(k===1){
   assert.equal(inside.hp,1215+5*i)
   inside.ice=99
   advance(12)
   assert.equal(inside.hp,1200+615+205*i)
   assert.equal(siege.hp,1200)
  }else if(k===2){
   close(inside.ice,4+.5*i)
   close(tower.ice,inside.ice)
  }else if(k===3){
   advance(1.75)
   close(tower.hp,health(8,1)*(1-[.145,.17,.21][i]))
  }else if(k===4){
   close(inside.rageDamage,1.3+.1*i)
   close(inside.rageSpeed,1.25+.125*i)
   assert.ok(!siege.fury)
   inside.ice=99
   advance(18)
   close(inside.fury,20.2)
  }else{
   close(inside.protection,.86+.02*i)
   close(inside.ice,8.5);close(inside.guard,8.5)
   assert.ok(!siege.guard&&!tower.ice)
  }
  assert.equal(f.count,r.pulses)
 }
})
test('Earthquake counts casts per structure, with different wall and building falloff',()=>{
 const {g,v,cast,troop,step,p}=setup({heroes:false})
 assert.ok(!viable(g,p,3,1)&&!cast(3,1))
 const wall=building(16,6,6),mine=building(1,6,6)
 v.base.push(wall,mine)
 troop(0,1,6,6).ice=100
 assert.ok(!cast(3,0))
 assert.ok(cast(3,1));step(6)
 assert.ok(cast(3,1));step(3.25)
 close(wall.hp,health(16,1)*(1-.145-.145/2-.05))
 close(mine.hp,health(1,1)*(1-.145-.145/3))
})
test('Healing reaches later arrivals, scales on heroes and never repairs the forge',()=>{
 const {p,g,cast,step,troop}=setup({mode:'team'})
 maintain(g,p)
 const h=g.champions[0]
 h.x=h.y=6;h.hp=50;h.ice=99
 const u=troop(2,0,6,6,0,1.75)
 u.assist=true;u.hp-=40;u.ice=99
 p.base[1].hp=10
 assert.ok(cast(1))
 step(1.5)
 const hp=h.hp
 assert.equal(u.hp,6*units[0][5]-40)
 step(.5)
 close(h.hp,hp+15*.55+Math.ceil(h.stats.max/15))
 assert.equal(u.hp,6*units[0][5]-25)
 assert.equal(p.base[1].hp,16) // Only the regular +6 passive repair.
})
test('Tome follows its bearer with a lingering shield. Life gem never refills spent health',()=>{
 const {p,g,step,troop}=setup({},2)
 p.age=2;maintain(g,p)
 const h=g.champions[0],u=troop(0,0,h.x-9,h.y)
 u.assist=true;u.ice=99
 assert.ok(act(g,p,{cmd:'skill'}))
 assert.equal(u.tome,1)
 step(.25)
 assert.equal(u.life,undefined)
 step(.25)
 assert.equal(u.life,u.hp*.5)
 u.life=0;step(.25)
 assert.equal(u.life,0)
 u.x-=.1
 step(2)
 close(u.tome,1.7)
 close(h.tome,3.2)
})
test('Shield hits four distinct enemies and dark orb pierces a line, slowing for eight seconds',()=>{
 for(const hero of [3,7]){
  const {g,p,troop,step}=setup({},hero)
  p.age=2;maintain(g,p)
  const h=g.champions[0]
  h.hit=99
  const targets=Array.from({length:5},(_,i)=>troop(1,0,h.x-i-1,h.y,1))
  for(const u of targets){u.ice=99;u.hp=1500}
  assert.ok(act(g,p,{cmd:'skill'}))
  for(const u of g.groups)if(u.summon)u.hit=99
  step(1.5)
  assert.deepEqual(targets.map(u=>u.hp),hero===3?[500,500,500,500,1500]:Array(5).fill(1455))
  if(hero===7)for(const u of targets){assert.equal(u.slow,.2);assert.ok(u.chill>8&&u.chill<8.5)}
 }
})

test('Cloak and vial change only the hero hit, with no global army modifier',()=>{
 for(const hero of [0,1])for(const i of [0,1,2,3,4]){
  const {p,g,troop,step}=setup({},hero)
  p.age=2;p.kills=60*i
  maintain(g,p)
  const h=g.champions[0]
  const target=troop(1,0,h.x-.1,h.y,1)
  target.hp=2400;target.ice=99
  assert.ok(act(g,p,{cmd:'skill'}))
  for(const u of g.groups)if(u.summon)u.hit=99
  step(Math.ceil(h.stats.first*4)/4)
  const expected=hero===0?h.stats.hit+[340,440,540,640,730][i]:h.stats.hit*(i<2?2.2:2.3)
  close(2400-target.hp,expected)
  const a=ability(p)
  if(hero===0)close(h.hidden,i<2?4.2:4.8)
  else {
   close(h.vial,10)
   close(h.vialSpeed,i<2?2.25:2.8)
  }
  assert.equal(g.groups.filter(u=>u.summon).reduce((sum,u)=>sum+u.n,0),a.puppet.count)
 }
})
test('Ice Block mitigates a real incoming shell without boosting buildings or enemies',()=>{
 for(let i=0;i<3;i++){
  const {p,g,cast,step,troop}=setup({heroes:false})
  p.spellLevels[5]=i+1
  const u=troop(0,1,6,6,1)
  u.ice=1.5
  g.shells.push({to:1,x:6,y:6,end:1.75,amount:200})
  const before=u.hp
  assert.ok(cast(5,1))
  step(1.75)
  close(before-u.hp,28-4*i)
 }
})
test('Overlapping life gems use the best live cap and carry damage when it drops',()=>{
 const {p,g,step,troop}=setup({mode:'team'},2)
 p.age=2
 const ally=g.players[2]
 ally.hero=6;ally.kills=300
 maintain(g,p);maintain(g,ally)
 const h=g.champions[0],strong=g.champions[2]
 Object.assign(strong,{to:0,assist:true,x:h.x,y:h.y,ice:99})
 g.groups.push(strong)
 const u=troop(0,0,h.x,h.y)
 u.assist=true;u.ice=99
 step(.5)
 close(u.life,u.hp*.6)
 u.life-=5
 strong.x-=10
 step(.5)
 close(u.life,u.hp*.5-5)
})
