import test from 'node:test'
import assert from 'node:assert/strict'
import {match,tick,act,quit} from '../app/games/kronenkrawall/engine.mjs'
import {profile,recovery} from '../app/public/kronenkrawall/champions.js'
import {occupied,heroXp} from '../app/public/kronenkrawall/rules.js'
import {preview} from '../app/public/kronenkrawall/raids.js'
import {threats} from '../app/public/kronenkrawall/defense.js'

function setup(hero=0,mode='crown',heroes=true){
 const g=match([{id:'a',hero},{id:'b',hero:4},{id:'c',hero:2}],{minutes:10,protect:0,events:false,mode,heroes})
 const [p,v,a]=g.players
 for(const player of g.players){
  Object.assign(player,{progress:5,age:2,stage:3,mana:100})
  player.base[0].hit=9999
 }
 const step=t=>{for(let i=0;i<t*4;i++)tick(g)}
 const send=(to,extra={})=>act(g,p,{cmd:'march',heroPoint:6,edge:0,order:0,troops:Array(12).fill(0),to,...extra})
 step(.25)
 return {g,p,v,a,step,send}
}
test('One field hero for each role, no free soldiers or housing charges on recall',()=>{
 for(let hero=0;hero<8;hero++){
  const {g,p,send,step}=setup(hero)
  const h=g.champions[0]
  assert.equal(h.hero,hero)
  h.hp-=55
  assert.ok(send(1,{heroPoint:70}))
  const u=g.groups[0]
  assert.deepEqual([u.x,u.y,u.hp,u.n],[28,14,h.hp,1])
  assert.equal(occupied(g,p),0)
  assert.ok(!send(3)&&!act(g,p,{cmd:'skill'}))
  step(g.speed.travel+2)
  assert.equal(u.n,1)
  assert.ok(u.x<28||g.fx.some(f=>f[7]===u.id)) // A long-range hero can shoot from the rim.
  assert.ok(act(g,p,{cmd:'heroReturn',to:1}))
  assert.ok(!act(g,p,{cmd:'heroReturn',to:1}))
  step(g.speed.travel)
  assert.equal(g.champions[0].hp,u.hp)
  assert.ok(!g.groups.length&&p.reserve.every(n=>!n))
  step(15)
  assert.equal(g.champions[0].hp,profile(p).max)
 }
})
test('Hero deployment validates availability, perimeter, shield and detachment atomically',()=>{
 const {p,v,send,g}=setup()
 p.reserve[0]=4
 const troops=p.reserve.slice()
 for(const heroPoint of [null,false,1.3,112,-1])assert.ok(!send(1,{heroPoint,troops}))
 v.shield=10
 assert.ok(!send(1,{troops}))
 assert.ok(!send(0))
 assert.equal(p.reserve[0],4)
 assert.ok(!g.groups.length)
 assert.ok(!setup(0,'crown',false).send(1))
 const early=setup()
 early.g.champions[0]=null;early.p.age=1;early.step(1)
 assert.ok(!early.send(1))
})
test('A guarding hero fights, can be frozen and knocked out, then returns once at full health',()=>{
 const {p,v,g,step}=setup()
 const h=g.champions[0]
 const u={id:++g.uid,i:1,to:0,k:0,n:5,hp:225,x:16,y:14,eta:0,hit:999}
 g.groups.push(u)
 v.stage=8
 assert.ok(act(g,v,{cmd:'spell',k:2,x:16,y:14,to:0}))
 step(1.5)
 const before=u.hp
 assert.ok(before<225)
 assert.equal(h.ice,g.t+2.5)
 step(2.25)
 assert.equal(u.hp,before)
 step(1)
 assert.ok(u.hp<before)
 assert.ok(g.fx.some(f=>f[7]===h.id&&f[10]==='queen'))
 p.skill=g.t+10 // An unavailable ability cannot rescue the guard.
 u.x=h.x;u.y=h.y;u.n=80;u.hp=u.n*45;u.hit=0
 step(1)
 assert.equal(h.n,0)
 assert.ok(g.fx.some(f=>f[7]===u.id&&f[11]==='queen'))
 assert.equal(g.champions[0],null)
 assert.ok(!act(g,p,{cmd:'skill'}))
 u.n=0
 step(recovery(g.speed))
 assert.equal(g.champions[0].hp,profile(p).max)
 assert.equal(p.reserve[0],0)
})
test('Allied hero guards without firing friendly defenses or triggering invasion',()=>{
 const {p,a,g,step,send}=setup(0,'team')
 a.base[0].hit=0
 assert.ok(send(2))
 step(11)
 const h=g.champions[0]
 assert.ok(h.assist&&!a.invaded)
 assert.deepEqual(threats(g,a),[])
 assert.equal(h.hp,h.stats.max)
 const u={id:++g.uid,i:1,to:2,k:0,n:10,hp:450,x:16,y:14,eta:0,hit:999}
 g.groups.push(u);a.base[0].hit=999
 step(2)
 assert.ok(g.fx.some(f=>f[7]===h.id))
 assert.ok(!act(g,p,{cmd:'spell',k:3,to:2,x:6,y:6}))
 quit(g,a)
 assert.ok(h.back)
})
test('Hero can capture sites alone, cannot farm the same star, and earns one quest bonus',()=>{
 const {g,p,send,step}=setup()
 for(const j of [1,1,2,3,4]){
  const s=g.sites[j];s.owner=-1;s.hp=1
  assert.ok(send(j+3))
  step(9)
  assert.equal(s.owner,0)
  assert.ok(act(g,p,{cmd:'return',to:j+3}))
  step(7)
 }
 assert.equal(p.stars.length,3)
 assert.equal(heroXp(p),p.conquests*12+60)
})
test('Independent hero flank matches preview and withdrawal leaves troops in battle',()=>{
 const {p,v,send,g}=setup(2)
 p.reserve[0]=4
 const troops=p.reserve.slice(),drops=troops.map(()=>6)
 const route=preview(v.base,troops,[...drops,45],0,12,profile(p))
 assert.equal(route.hero,true)
 assert.ok(send(1,{troops,drops,heroPoint:45}))
 const [squad,hero]=g.groups
 assert.deepEqual([squad.x,squad.y],[-1,6])
 assert.deepEqual([hero.x,hero.y],[route.points[0].x,route.points[0].y])
 assert.equal(occupied(g,p),4)
 assert.ok(act(g,p,{cmd:'heroReturn',to:1}))
 assert.ok(hero.back&&!squad.back)
})
test('Horde guards gain one journey star per cleared wave even with multiple lanes',()=>{
 const {p,g,step}=setup(0,'horde')
 const enemy=()=>({id:++g.uid,i:-1,to:0,k:0,n:1,hp:1,x:16,y:14,eta:0,hit:999,wave:4})
 g.groups.push(enemy(),enemy())
 step(.75)
 assert.equal(p.stars.length,0)
 step(2)
 assert.equal(p.stars.length,1)
 g.groups.push(enemy())
 step(2)
 assert.equal(p.stars.length,1)
})
test('Personal goals only pay once and defensive victories count without a march',()=>{
 const {g,p,step}=setup()
 const h=g.champions[0]
 h.hp=90
 assert.ok(act(g,p,{cmd:'skill'}))
 assert.deepEqual(p.stars,['recover'])
 for(let j=0;j<2;j++){
  g.groups.push({id:++g.uid,i:1,to:0,k:0,n:1,hp:1,x:16,y:14,eta:0,hit:999})
  step(2)
 }
 assert.deepEqual(p.stars,['recover','duel'])
})
test('A deployed hero heals itself and shields its own formation, leaving distant fronts untouched',()=>{
 const {g,p,step,send}=setup()
 p.gear=1
 assert.ok(send(4))
 step(7)
 const h=g.champions[0]
 h.hp-=40
 const near={...h,id:99,stats:undefined,hero:undefined,k:0,n:3,hp:100}
 const far={...near,id:100,to:5}
 g.groups.push(near,far)
 assert.ok(act(g,p,{cmd:'skill'}))
 assert.ok(h.tome&&near.tome&&!far.tome&&near.hp===100&&h.hp>h.stats.max-40)
 assert.equal(far.hp,100)
})

test('A ready cloak rescues the queen once, and her escort never joins the reserve',()=>{
 const {g,p,step}=setup()
 const h=g.champions[0]
 h.hp=1
 const u={id:++g.uid,i:1,to:0,k:0,n:80,hp:3600,x:h.x,y:h.y,eta:0,hit:0}
 g.groups.push(u)
 step(1)
 assert.equal(h.hp,291)
 assert.ok(h.hidden>g.t&&p.skill>g.t)
 assert.equal(g.groups.find(v=>v.summon).n,5)
 assert.equal(occupied(g,p),0)
 assert.ok(!act(g,p,{cmd:'skill'}))
 u.ice=99
 step(4.5)
 g.groups.push({id:++g.uid,i:1,to:0,k:0,n:80,hp:3600,x:h.x,y:h.y,eta:g.t,hit:0})
 step(2.5)
 assert.equal(g.champions[0],null)
 assert.ok(!g.groups.some(v=>v.summon))
 assert.equal(p.reserve[2],0)
})
test('Escorts disappear upon recall, including delayed batches',()=>{
 for(const hero of [0,1,7]){
  const {g,p,send,step}=setup(hero)
  assert.ok(send(4));step(7)
  assert.ok(act(g,p,{cmd:'skill'}))
  assert.ok(g.groups.some(u=>u.summon))
  assert.ok(act(g,p,{cmd:'heroReturn',to:4}))
  step(.25)
  assert.ok(!g.groups.some(u=>u.summon))
  step(10)
  assert.equal(occupied(g,p),0)
 }
})
