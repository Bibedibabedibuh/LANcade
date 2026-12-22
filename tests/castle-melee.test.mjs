import {FieldBattle} from './castle-fixture.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {advanceSwings,Battle,advanceMissiles} from '../app/games/castle/battle.mjs'
import {defaults,distance,settings} from '../app/public/castle/rules.js'

function complete(t){
 for(let i=0;i<4&&t.swings.size;i++)advanceSwings(t)
}
function setup(k=0){
 const b=new FieldBattle({...defaults,wait:90},[{id:'host',k,slot:0,team:1}])
 const t=b.teams[0],h=t.heroes[0]
 Object.assign(h,{x:800,y:800,guard:0})
 const mob=(x,y)=>Object.assign(b.spawn(t,0),{x,y,hp:500,role:'grunt',k:0,skin:0,resist:''})
 const pet=(x,y)=>{
  const p={owner:h.id,id:++t.serial,k:7,x,y,life:20,shot:0}
  t.pets.push(p)
  return p
 }
 return {b,t,h,mob,pet}
}

test('Söldner überleben 30 s und den Heldentod, bis ein Treffer sie tötet',()=>{
 const {b,t,h,mob}=setup()
 h.bag[0]=8
 b.command(h.id,{type:'item',i:0})
 h.dead=75;h.hp=0
 for(let i=0;i<350;i++)b.step()
 assert.equal(t.pets.length,2)
 const [p,q]=t.pets
 assert.equal(p.hp,180)
 assert.equal(p.life,undefined)
 Object.assign(p,{x:800,y:800});Object.assign(q,{x:980,y:800})
 const enemy=mob(830,800)
 enemy.dmg=185
 b.monster(t,enemy)
 assert.equal(p.hp,180)
 complete(t)
 assert.equal(p.hp,0)
 assert.equal(t.fx.filter(f=>f.type==='blood'&&f.victim===p.id).length,1)
 b.step()
 assert.deepEqual(t.pets,[q])
 assert.equal(h.deaths,0)
 assert.equal(t.kills,0)
})
test('Geschosse treffen Söldner erst beim Einschlag und Feuer trifft beide Begleiter',()=>{
 const {b,t,h,mob}=setup()
 h.bag[0]=8
 b.command(h.id,{type:'item',i:0})
 const [p,q]=t.pets
 Object.assign(h,{x:1030,y:800})
 Object.assign(p,{x:800,y:800})
 Object.assign(q,{x:760,y:800})
 const enemy=Object.assign(mob(890,800),{role:'archer',dmg:40})
 b.monster(t,enemy)
 assert.equal(t.missiles[0].target,p)
 assert.equal(p.hp,180)
 for(let i=0;i<20&&t.missiles.length;i++)advanceMissiles(t)
 assert.equal(p.hp,140)
 const mage=Object.assign(mob(865,800),{role:'mage',dmg:90,spell:0})
 b.monster(t,mage)
 assert.equal(mage.aim.x,p.x)
 mage.aim.time=.1
 b.monster(t,mage)
 assert.deepEqual(t.pets.map(a=>a.hp),[0,0])
 assert.equal(t.fx.filter(f=>f.type==='blood').length,2)
})
test('Skelett zerfällt genau einmal ohne Abschuss, Gold oder EP',()=>{
 const {b,t,h,pet}=setup(2),p=pet(830,800)
 const before=[h.gold,h.xp,t.kills]
 p.life=.1
 b.step();b.step()
 assert.equal(t.pets.length,0)
 assert.deepEqual(t.fx.filter(f=>f.type==='bones').map(f=>f.actor),[p.id])
 assert.deepEqual([h.gold,h.xp,t.kills],before)
})
test('Beide Nahkampfseiten respektieren Wald, Fels und Wasser. Fernangriffe bleiben möglich',()=>{
 for(const [x,y,u,v] of [[1280,128,1312,160],[416,160,416,224],[1888,192,1920,224]]){
  for(const k of [0,3,4]){
   const {b,t,h,mob}=setup(k)
   Object.assign(h,{x,y,hold:true})
   const m=mob(u,v)
   assert.ok(t.nav.free(h)&&t.nav.free(m)&&!t.nav.clear(h,m))
   b.hero(t,h)
   assert.equal(h.shots,k===4?1:0)
   assert.equal(m.hp,500)
   const hp=h.hp
   b.monster(t,m)
   assert.equal(h.hp,hp)
   assert.equal(m.shot,0)
   assert.equal(t.fx.length,k===4?1:0)
   Object.assign(m,{x:u,y:v,role:'archer'})
   b.monster(t,m)
   assert.equal(h.hp,hp)
   advanceMissiles(t);advanceMissiles(t)
   assert.equal(m.hp<500,k===4)
   assert.ok(h.hp<hp)
  }
 }
})
test('Direkter Angriff um die Ecke eines Gerüsts trifft erst nach einem freien Schritt',()=>{
 const {b,t,h,mob}=setup()
 Object.assign(h,{x:808,y:784})
 const m=mob(848,744)
 t.buildings.push({id:++t.serial,x:864,y:800,time:3,level:1,k:0,owner:h.id})
 assert.equal(t.nav.strikeClear(h,m),false)
 assert.ok(distance(h,m)>h.range)
 b.command(h.id,{type:'attack',i:m.id})
 b.hero(t,h)
 assert.equal(h.target,m.id)
 assert.equal(h.shot,0)
 assert.equal(m.hp,500)
 assert.equal(t.fx.length,0)
 for(let tick=0;tick<15&&!h.shot;tick++){
  t.nav.begin()
  b.hero(t,h)
 }
 assert.equal(m.hp,500)
 complete(t)
 assert.ok(t.nav.strikeClear(h,m)&&m.hp<500)
 assert.equal(t.fx.filter(f=>f.type==='contact').length,1)
})
test('Frontreihe schützt die zweite Reihe auch bei Rundumschlag und Schildstoß',()=>{
 for(const i of [0,1]){
  const {b,t,h,mob}=setup()
  const back=mob(868,800),front=mob(834,800)
  b.hero(t,h)
  assert.equal(h.autoTarget,front.id)
  assert.equal(back.hp,500)
  front.hp=1;h.skills[i]=1;h.mp=200
  b.command(h.id,{type:'cast',i})
  assert.equal(front.hp,1)
  complete(t)
  assert.equal(front.hp,0)
  assert.equal(back.hp,500)
  assert.equal(back.stun,0)
  assert.ok(t.nav.strikeClear(h,back))
 }
})
test('Eine verbündete Einheit deckt beide Richtungen. Gehaltene Helden bleiben stehen',()=>{
 const {b,t,h,mob,pet}=setup()
 const m=mob(836,800),p=pet(818,800)
 h.hold=true
 b.hero(t,h);b.monster(t,m)
 assert.equal(h.x,800)
 assert.equal(h.shot,0)
 assert.equal(m.shot,0)
 assert.deepEqual(t.fx,[])
 p.life=0
 b.hero(t,h)
 assert.equal(h.shots,1)
})
test('Begleiter schlagen nicht durch den eigenen Helden und suchen eine Flanke',()=>{
 const {b,t,h,mob,pet}=setup()
 const p=pet(768,800),m=mob(832,800)
 h.shot=10;m.stun=10
 assert.ok(!t.nav.strikeClear(p,m))
 b.step()
 assert.equal(m.hp,500)
 assert.equal(p.shot,0)
 for(let i=0;i<20&&!p.shot;i++)b.step()
 assert.equal(m.hp,500)
 complete(t)
 assert.ok(m.hp<500&&t.nav.strikeClear(p,m))
})
test('Spott gibt keinen Fernschlag. Ein gültiges Ziel vor dem Blocker hat Vorrang',()=>{
 const {b,t,h,mob}=setup(3)
 const m=mob(955,800),hp=h.hp
 const guard=mob(905,800)
 h.skills[0]=1
 b.command(h.id,{type:'cast',i:0})
 assert.equal(m.hp,500)
 complete(t)
 assert.equal(m.hp,500)
 assert.equal(m.taunt,h.id)
 guard.hp=0;h.armor=0
 b.monster(t,m)
 assert.equal(h.hp,hp)
 assert.equal(m.shot,0)
 assert.ok(m.x<955)
 const ally={...h,id:'ally',x:916}
 t.heroes.push(ally)
 b.monster(t,m)
 assert.equal(ally.hp,hp)
 complete(t)
 assert.ok(ally.hp<hp)
 assert.equal(h.hp,hp)
})
test('Burgschläge treffen die zugewandte Mauer und keine dahinterliegende Einheit',()=>{
 const {b,t,h,mob,pet}=setup()
 const m=mob(1000,681)
 Object.assign(h,{x:1000,y:540})
 assert.ok(!t.nav.strikeClear(m,h))
 const shield=pet(1000,653)
 b.monster(t,m)
 assert.equal(t.hp,defaults.base)
 assert.equal(m.shot,0)
 shield.life=0
 b.monster(t,m)
 assert.equal(t.hp,defaults.base)
 complete(t)
 assert.ok(t.hp<defaults.base)
 assert.ok(t.fx.at(-1).to.y>b.map.end.y)
})
test('Flieger blockieren den Boden nicht und sind für Nahkampfbefehle ungültig',()=>{
 const {b,t,h,mob}=setup()
 const air=Object.assign(mob(837,800),{k:4,skin:4,role:'air'})
 const ground=mob(836,800)
 assert.match(b.command(h.id,{type:'attack',i:air.id}),/Flieger/)
 assert.ok(!h.target)
 b.hero(t,h)
 assert.equal(ground.hp,500)
 complete(t)
 assert.equal(air.hp,500)
 assert.ok(ground.hp<500)
})
test('Beide Anmarschwege enden an einer erreichbaren Außenmauer',()=>{
 let routes=0
 for(const layout of [defaults.layout]){
  const b=new Battle({...defaults,layout,gate:0},[{id:'host',slot:0,k:0,team:1}])
  const t=b.teams[0]
  t.heroes[0].dead=1000
  for(const i of b.map.paths.keys()){
   const m=Object.assign(b.spawn(t,i),{k:0,role:'grunt'})
   const before=t.hp
   for(let j=0;j<2500&&t.hp===before;j++){
    t.nav.begin()
    advanceSwings(t)
    b.monster(t,m)
   }
   assert.ok(t.hp<before,'Layout '+layout+', Weg '+i)
   assert.ok(t.nav.free(m))
   assert.ok(distance(t.fx.at(-1).to,b.map.end)>40)
   assert.ok(t.nav.strikeClear(m,t.fx.at(-1).to))
   t.mobs=[]
   routes++
  }
 }
 assert.equal(routes,2)
})

test('Tod, Betäubung, Stopp, Zielwechsel und neue Deckung können einen begonnenen Schlag verhindern',()=>{
 for(const why of ['death','stun','stop','move','target','out','pet','wall','deadTarget']){
  const {b,t,h,mob,pet}=setup()
  const a=mob(836,800),other=mob(800,860)
  b.command(h.id,{type:'attack',i:a.id})
  b.hero(t,h)
  assert.equal(t.swings.size,1)
  advanceSwings(t);advanceSwings(t)
  assert.equal(a.hp,500)
  if(why==='death')b.strike(t,a,h,h.max)
  if(why==='stun')h.stun=1
  if(why==='stop')b.command(h.id,{type:'stop'})
  if(why==='move')b.command(h.id,{type:'move',x:700,y:800})
  if(why==='target')b.command(h.id,{type:'attack',i:other.id})
  if(why==='out')a.x+=50
  if(why==='pet')pet(818,800)
  if(why==='wall')t.buildings.push({id:++t.serial,k:0,x:832,y:800,time:3})
  if(why==='deadTarget')a.hp=0
  complete(t)
  assert.equal(h.record.damage,0,why)
  assert.equal(other.hp,500,why)
  assert.ok(!t.fx.some(f=>f.type==='contact'),why)
 }
})

test('Gegner und Begleiter verlieren den Schlag bei Betäubung oder abgelaufener Lebenszeit',()=>{
 const {b,t,h,mob,pet}=setup()
 h.shot=10
 const m=mob(834,800),p=pet(866,800)
 b.step()
 assert.ok(t.swings.has(m)&&t.swings.has(p))
 m.stun=1;p.life=.1
 for(let i=0;i<4;i++)b.step()
 assert.equal(h.hp,h.max)
 assert.equal(m.hp,500)
 assert.equal(t.swings.size,0)
})

test('Beschleunigter Schildstoß prüft die Formation im Trefferbild, verbraucht Mana und betäubt nur einmal',()=>{
 const {b,t,h,mob}=setup()
 h.beat=5;h.skills[1]=1
 const a=mob(840,800)
 const mp=h.mp
 b.command(h.id,{type:'cast',i:1})
 assert.ok(h.mp<mp)
 const cost=h.mp
 b.step()
 assert.equal(b.snapshot(t).team.swings[0].ticks,2)
 const block=mob(820,800)
 block.stun=a.stun=10
 b.step()
 assert.equal(a.hp,500)
 assert.equal(block.hp,500)
 b.step()
 assert.equal(block.hp,442)
 assert.equal(a.hp,500)
 assert.ok(block.stun>0&&block.stun<3)
 assert.ok(h.mp>=cost)
 assert.equal(t.fx.filter(f=>f.contact).length,1)
 assert.equal(t.swings.has(h),false)
})

test('Mondbogen erhöht den Angriff aller Klassen, verlängert aber keinen Nahkampfschlag',()=>{
 for(const k of [0,3,4]){
  const {b,t,h,mob}=setup(k)
  const {range,damage}=h
  t.buildings.push({id:++t.serial,k:15,x:720,y:800,level:1,owner:h.id})
  h.hold=true
  const m=mob(990,800)
  m.stun=10
  assert.equal(b.command(h.id,{type:'equip',b:t.buildings[0].id,i:2}),undefined)
  assert.equal(h.damage,damage+10)
  assert.equal(h.range,range+(k===4?34:0))
  for(let i=0;i<5;i++)b.step()
  assert.equal(m.hp,k===4?500-h.damage:500)
 }
})

test('Begleiter kehren um und ignorieren Feinde außerhalb des Heldenradius',()=>{
 for(const k of [0,5,7]){
  const {b,t,h,mob,pet}=setup()
  h.hold=true
  const p=Object.assign(pet(1000,800),{k,hp:100})
  const m=mob(1030,800)
  m.stun=10
  b.step()
  assert.ok(p.x<1000&&p.returning)
  assert.ok(!t.swings.has(p))
  for(let i=0;i<15;i++)b.step()
  assert.ok(distance(h,p)<=72)
  assert.equal(m.hp,500)
 }
})
