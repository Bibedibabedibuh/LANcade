import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle,bossLoot,advanceMissiles} from '../app/games/castle/battle.mjs'
import {defaults,settings,heroes,skillValue,groundBlock,CELL,skillOrder,waveFor,waveTicks,spellSource,spellCapacity,relicStart} from '../app/public/castle/rules.js'
import {regenerationSources} from '../app/public/castle/indicators.js'
import {portalsClosed} from '../app/public/castle/overview.js'

const start=(opts={},classes=[1])=>new Battle({...defaults,mode:0,layout:8,wait:5,...opts},
 classes.map((k,slot)=>({id:String(slot),k,slot,team:1})))

test('Felsenpass besitzt pro Partei dieselbe Ausrichtung und getrennte Laufmasken',()=>{
 const b=start({mode:1},[0,1]),[a,z]=b.teams
 assert.equal(b.c.waves,0)
 assert.notEqual(a.nav.map,z.nav.map)
 assert.notEqual(a.nav.mask,z.nav.mask)
 assert.deepEqual(a.nav.map.paths,z.nav.map.paths)
 assert.equal(a.nav.map.paths.length,2)
 assert.equal(a.side,0)
 assert.equal(z.side,0)
 for(const path of a.nav.map.paths){
  for(let i=1;i<path.length-1;i++)assert.ok(a.nav.clear(path[i-1],path[i]))
  assert.ok(path.at(-2).y>path.at(-1).y)
 }
})

test('Gold und volle Kampf-EP gehen an die Lebenden, auch bei ungeradem Rest',()=>{
 const b=start({},[0,1,2]),t=b.teams[0],[a,c,d]=t.heroes
 b.strike(t,{},Object.assign(d,{guard:0,level:30}),1000)
 assert.equal(d.dead,60)
 a.combatTicks=c.combatTicks=80
 for(let i=0;i<2;i++)b.reward(t,{bounty:9,experience:13})
 for(const h of [a,c])assert.deepEqual([h.gold,h.xp],[469,13])
 assert.deepEqual([d.gold,d.xp],[460,0])
 c.dead=60
 b.reward(t,{bounty:9,experience:13})
 assert.deepEqual([a.gold,a.xp],[478,26])
 a.dead=10
 b.reward(t,{bounty:9,experience:13})
 assert.deepEqual([a.gold,a.xp],[478,26])
})

test('Alle Klassen erreichen Stufe 30 und können sämtliche verdienten Punkte investieren',()=>{
 for(const k of heroes.keys()){
  const b=start({},[k]),t=b.teams[0],h=t.heroes[0]
  h.combatTicks=80
  b.reward(t,{experience:150000})
  assert.equal(h.level,2)
  for(let l=3;l<=30;l++){
   b.tick=h.levelReady-1;b.hero(t,h);assert.equal(h.level,l-1)
   b.tick++;b.hero(t,h);assert.equal(h.level,l)
  }
  assert.deepEqual([h.level,h.points,h.talents,h.xp],[30,87,28,0])
  for(let n=0;n<87;n++)assert.equal(b.command(h.id,{type:'attr',i:n%3}),undefined)
  for(const [i,max] of [8,7,5,7,6].entries())for(let n=1;n<max;n++)assert.equal(b.command(h.id,{type:'talent',i}),undefined)
  assert.equal(h.talents,0)
  assert.equal(h.attr.reduce((a,b)=>a+b),87)
  assert.deepEqual(h.skills,[8,7,5,7,6])
  b.reward(t,{experience:150000})
  assert.equal(h.xp,0)
  assert.ok(b.command('0',{type:'attr',i:0,bulk:true}))
  assert.ok(b.command('0',{type:'talent',i:1}))
  for(const i of [3,4,5])assert.ok(b.command('0',{type:'cast',i,x:h.x,y:h.y}))
  assert.equal(h.record.casts,0)
 }
})

test('Spellbringer verlangt abgeschlossenen Bau und regeneriert unabhängig von Held und Gold',()=>{
 const b=start({mode:1},[1,2]),t=b.teams[0],h=t.heroes[0]
 const curse=()=>b.command('0',{type:'curse',team:2,i:0})
 const site={k:16,id:1,time:.1,owner:h.id}
 t.buildings.push(site)
 assert.match(curse(),/bauen/)
 b.structure(t,site)
 assert.equal(spellSource(t).mana,100)
 b.pause=0
 assert.equal(curse(),undefined)
 assert.deepEqual([h.gold,h.mp,site.mana],[460,110,5])
 for(let i=0;i<10;i++){b.tick++;b.structure(t,site)}
 assert.equal(site.mana,7)
 site.mana=spellCapacity
 b.structure(t,site)
 assert.equal(site.mana,spellCapacity)
})

test('Spellbringer im Burghof ist einmalig und gehört der ganzen Mannschaft',()=>{
 const battle=new Battle({...defaults,mode:2,layout:8,wait:5,speed:300},[{id:'a',slot:0,k:0,team:1},{id:'b',slot:1,k:1,team:1},{id:'c',slot:2,k:2,team:2}])
 const [t,rival]=battle.teams
 const plan={type:'build',i:16,x:672,y:2784}
 assert.match(battle.command('a',plan),/Vorposten/)
 t.castle=1
 assert.match(battle.command('a',plan),/Schloss 2/)
 t.castle=2;t.stone=178
 assert.match(battle.command('a',{...plan,x:130,y:650}),/Burghof/)
 assert.equal(battle.command('a',plan),undefined)
 assert.match(battle.command('b',plan),/vorhanden/)
 assert.equal(t.heroes[0].gold,460);assert.equal(t.stone,0)
 for(let i=0;i<50;i++)battle.step()
 assert.ok(spellSource(t))
 const mana=spellSource(t).mana
 assert.equal(battle.command('b',{type:'curse',team:2,i:0}),undefined)
 assert.equal(rival.rush,12)
 assert.equal(spellSource(t).mana,mana-95)
 spellSource(t).mana=spellCapacity
 const ward={type:'counter',i:1}
 assert.equal(t.spellCD,8)
 assert.match(battle.command('a',ward),/8 s/)
 assert.equal(spellSource(t).mana,spellCapacity)
 for(let i=0;i<80;i++)battle.step()
 assert.equal(battle.command('a',ward),undefined)
 assert.equal(t.spellCD,8)
 assert.ok(t.heroes[1].sabotage>0)
 assert.equal(t.heroes[1].gold,460)
 assert.equal(spellSource(rival),undefined)
})

test('Bonusjagden geben Gold, Burgleben, Kristalle und Gegenstände, Durchbrüche kosten nichts',()=>{
 const b=start({gate:1}),t=b.teams[0],h=t.heroes[0]
 for(const w of [9,14,21,26]){
  b.wave=w;t.hp=2400
  const gold=h.gold
  const m=b.spawn(t,0)
  assert.equal(m.hunt,waveFor(w)[4])
  Object.assign(m,b.map.end)
  b.monster(t,m)
  assert.equal(m.escaped,true)
  assert.equal(t.hp,2400)
  for(let j=0;j<10;j++)b.reward(t,m)
  if(w===9)assert.equal(h.gold-gold,240)
  if(w===14)assert.equal(t.hp,3000)
  if(w===21)assert.equal(t.crystals,2)
  if(w===26){
   assert.ok(h.bag.includes(relicStart))
   h.level=26
   b.command('0',{type:'swap',i:0,to:5})
   assert.equal(h.bag[5],relicStart)
   b.command('0',{type:'swap',i:5,to:-1})
   assert.equal(h.bag[5],relicStart)
  }
 }
})

test('Burgwertung, einzelner Endgegner und Endlosstrom haben verschiedene Abschlussbedingungen',()=>{
 for(const finale of [0,1,2]){
  const b=start({waves:1,finale}),t=b.teams[0]
  for(let i=0;i<50+waveTicks-1;i++){b.step();t.mobs=[]}
  b.step()
  assert.equal(portalsClosed(b.snapshot(t),b.c),finale!==2)
  if(!finale)assert.deepEqual(b.winners,[1])
  if(finale===1){
   assert.equal(b.winners,null)
   assert.equal(t.mobs.length,1)
   assert.ok(t.mobs[0].boss)
   t.mobs=[];b.step()
   assert.deepEqual(b.winners,[1])
  }
  if(finale===2){
   assert.equal(b.wave,2)
   assert.ok(t.mobs.length>=2)
   assert.equal(b.winners,null)
   t.hp=0;b.step()
   assert.deepEqual(b.winners,[])
  }
 }
})

test('MT · alle Boden- und Baufelder sind links und rechts symmetrisch',()=>{
 const map=start().map
 let free=0
 for(let y=CELL/2;y<map.H;y+=CELL)for(let x=CELL/2;x<map.W/2;x+=CELL){
  const block=groundBlock(map,{x,y})
  assert.equal(groundBlock(map,{x:map.W-x,y}),block,[x,y].join(','))
  if(!block&&y>map.end.y&&y<map.end.y+300)free++
 }
 assert.ok(free>=6)
 for(let y=0;y<map.H/16;y++)for(let x=0;x<map.W/32;x++){
  assert.equal(map.blocked(x,y),map.blocked(map.W/16-x,y))
 }
})
test('MT · Heilung am Schrein endet am Radius und belebt niemanden wieder',()=>{
 const b=start({},[1,2,3]),t=b.teams[0],s=b.map.shrine
 const [a,z,d]=t.heroes
 assert.equal(s.rate,.02)
 Object.assign(a,{x:s.x+s.radius,y:s.y,hp:100,hold:true})
 Object.assign(z,{x:s.x-s.radius-1,y:s.y,hp:100,hold:true})
 Object.assign(d,{x:s.x+65,y:s.y+10,hp:0,dead:20})
 for(let i=0;i<10;i++)b.step()
 assert.deepEqual(regenerationSources(t,a,s),{life:true,mana:false})
 assert.equal(regenerationSources(t,z,s),null)
 assert.equal(regenerationSources(t,d,s),null)
 assert.ok(Math.abs(a.hp-101-a.max*s.rate)<.001)
 assert.ok(Math.abs(z.hp-101)<.001)
 assert.equal(d.hp,0)
 assert.ok(groundBlock(b.map,s))
})
test('Licht am Helden folgt fertigen Versorgungsgebäuden, Reichweite und Manasperre',()=>{
 const b=start({},[1,2]),t=b.teams[0],[h,ally]=t.heroes
 const heal={k:9,owner:h.id,x:h.x-225,y:h.y,level:1,time:3}
 const well={...heal,owner:ally.id,k:12,x:h.x+225}
 t.buildings.push(heal,well)
 const sources=()=>regenerationSources(t,h,b.map.shrine)
 assert.equal(sources(),null)
 heal.time=0
 assert.deepEqual(sources(),{life:true,mana:false})
 well.time=0
 assert.deepEqual(sources(),{life:true,mana:true})
 h.x++
 assert.deepEqual(sources(),{life:false,mana:true})
 t.night=5
 assert.equal(sources(),null)
 t.night=0
 t.tech[4]=true
 assert.deepEqual(sources(),{life:true,mana:true})
 h.dead=3
 assert.equal(sources(),null)
})
test('Manuelle Punktebefehle erst nach dem Respawn möglich',()=>{
 const b=start(),t=b.teams[0],h=t.heroes[0]
 Object.assign(h,{dead:5,hp:0,talents:3,level:12,points:13})
 h.skills[0]=1
 for(const type of ['attr','talent'])assert.match(b.command(h.id,{type,i:0,bulk:true}),/gefallen/)
 assert.deepEqual([h.points,h.talents,h.attr[0],h.skills[0]],[13,3,0,1])
 Object.assign(h,{dead:0,hp:h.max})
 b.command(h.id,{type:'attr',i:0,bulk:true})
 b.command(h.id,{type:'talent',i:0})
 assert.deepEqual([h.points,h.talents,h.attr[0],h.skills[0]],[12,2,1,2])
})
test('Ausbau · lebende Besitzer verbessern aus der Ferne ohne Befehlswechsel',()=>{
 const b=start({},[0,1]),t=b.teams[0],[h,ally]=t.heroes
 t.castle=3
 for(const k of [0,7,8,10]){
  const a={id:100+k,x:600,y:2350,level:1,owner:h.id,k,paid:150}
  t.buildings.push(a)
  Object.assign(h,{x:a.x+510,y:a.y,gold:1000,goal:{x:810,y:2000}})
  Object.assign(ally,{x:a.x-50,y:a.y})
  const cmd={type:'upgrade',b:a.id}
  b.command(ally.id,cmd)
  h.dead=10
  assert.match(b.command(h.id,cmd),/gefallen/)
  assert.equal(h.gold,1000)
  assert.equal(a.level,1)
  h.dead=0
  b.command(h.id,cmd)
  assert.equal(a.level,2)
  assert.ok(h.gold<1000)
  assert.deepEqual(h.goal,{x:810,y:2000})
 }
})
test('Die Übersicht nennt alle 45 Fähigkeiten und ihre Freischaltung',()=>{
 for(const k of heroes.keys()){
  const h={k,skills:Array(5).fill(0)}
  for(const i of skillOrder){
   assert.match(skillValue(h,i),/Ab Stufe/)
   h.skills[i]=1
   assert.ok(skillValue(h,i).includes(heroes[k][6][i]))
  }
 }
})

test('Bossbeute · genau 1 % Seelenstein und je Boss höchstens eine Zugabe',()=>{
 const counts=Array(10).fill(0)
 for(let i=0;i<10000;i++){
  const item=bossLoot((i+.5)/10000)
  counts[item==='repair'?9:item??8]++
 }
 assert.deepEqual(counts,[750,750,750,750,700,700,500,100,3800,1200])
})
test('Reparaturwerkzeug wird bei Schäden automatisch verbraucht, auch ohne Inventarplatz',()=>{
 const b=start({},[1]),t=b.teams[0],h=t.heroes[0]
 h.bag.fill(1)
 b.reward(t,{x:h.x,y:h.y,boss:true,loot:'repair'})
 for(let i=0;i<7;i++)b.step()
 assert.equal(t.drops.length,1)
 t.hp-=80
 b.step()
 assert.equal(t.hp,b.c.base)
 assert.equal(t.drops.length,0)
 assert.ok(t.fx.some(f=>f.type==='pickup'&&f.amount===80))
 assert.deepEqual(h.bag,Array(6).fill(1))
})
test('Bossbeute liegt sichtbar am Boden, volle Taschen und tote Helden überspringen, nur einmal einsammeln',()=>{
 const b=start({},[1,3,7]),t=b.teams[0],[a,z,d]=t.heroes
 a.bag.fill(1)
 const p={x:a.x,y:a.y}
 Object.assign(z,{...p,dead:20,hp:0})
 Object.assign(d,{x:p.x+500,hold:true})
 b.reward(t,{...p,boss:true,loot:0})
 assert.equal(t.crystals,1)
 for(let i=0;i<9;i++)b.step()
 assert.equal(t.drops.length,1)
 assert.equal(b.snapshot(t).team.drops[0].item,0)
 Object.assign(d,p)
 b.step()
 assert.equal(t.drops.length,0)
 assert.equal(d.bag[0],0)
 assert.equal(z.bag[0],null)
 assert.equal(d.bag[1],null)
 b.reward(t,{...p,boss:true,loot:7})
 b.tick+=900;b.step()
 assert.equal(t.drops.length,0)
 assert.equal(d.bag[1],null)
})

test('Gegnerleben steigt mit der Startbesetzung, unabhängig von Tod und KI',()=>{
 for(const layout of settings.layout[1]){
  const hp=[0,0,0,0]
  for(let size=1;size<=12;size++){
   const battle=start({layout},Array(size).fill(0)),t=battle.teams[0]
   for(const [j,w] of [1,16,20,30].entries()){
    battle.wave=w
    const m=battle.spawn(t,1)
    assert.ok(m.max>hp[j],JSON.stringify({layout,size,w}))
    hp[j]=m.max
    for(const h of t.heroes)Object.assign(h,{dead:60,hp:0,bot:true,botLevel:2})
    const after=battle.spawn(t,1)
    for(const key of ['max','dmg','speed','bounty','experience'])assert.equal(after[key],m[key])
    for(const h of t.heroes)Object.assign(h,{dead:0,hp:h.max,bot:false})
   }
  }
 }
})
test('Felsenpass erhöht den Druck großer Teams erst im Wellenverlauf',()=>{
 const ratio=wave=>{
  const life=n=>{
   const b=start({},Array(n).fill(1))
   b.wave=wave
   return b.spawn(b.teams[0],1).max
  }
  return life(9)/life(3)
 }
 assert.ok(ratio(50)>ratio(16))
 assert.ok(ratio(100)>ratio(50))
})

function botBattle(k,botLevel){
 const battle=new Battle({...defaults,mode:0,layout:8,wait:90},[{id:'test',slot:0,k,bot:true,botLevel}])
 const t=battle.teams[0],h=t.heroes[0]
 h.gold=0
 return {battle,t,h}
}
test('Schwere KI setzt Tränke nach Bedarf ein ohne manuelle Attributpunkte',()=>{
 for(const k of [0,1])for(const level of [0,1,2]){
  const {battle,h}=botBattle(k,level)
  h.bag[0]=0
  battle.step()
  assert.equal(h.bag[0],0)
  h.hp=h.max*.35
  for(let i=0;i<120;i++)battle.step()
  assert.equal(h.bag[0],level===2?null:0)
  assert.equal(h.gold,0)
  assert.deepEqual(h.attr,[0,0,0])
 }
})
test('Sturmrufer unterbricht einen Beschwörer auf Schwer vor dem Schadenszauber',()=>{
 const {battle,t,h}=botBattle(6,2)
 h.skills=[1,1,0,0,0]
 const caster=Object.assign(battle.spawn(t,1),{role:'summoner',x:h.x+90,y:h.y,hp:1200,spell:6,incantation:1})
 battle.step()
 assert.ok(h.cd[0]>0)
 assert.equal(caster.incantation,null)
 assert.equal(h.cd[1],0)
})
test('Schwere KI verschwendet keine Heilung bei voller Gesundheit',()=>{
 const {battle,t,h}=botBattle(5,2)
 h.skills[1]=1
 Object.assign(battle.spawn(t,1),{x:h.x+90,y:h.y,hp:1200})
 battle.step()
 assert.equal(h.cd[1],0)
 h.hp=h.max*.6
 for(let i=0;i<12;i++)battle.step()
 assert.ok(h.cd[1]>0)
})

test('Auch einfache Bots reagieren auf einen Belagerer am äußeren Rand seiner Feuerreichweite',()=>{
 for(const level of [0,1,2]){
  const {battle,t,h}=botBattle(1,level)
  const {x,y}=t.nav.map.end
  const boss=Object.assign(battle.spawn(t,0),{x,y:y+409,boss:true,crown:2,hp:1200})
  battle.step()
  assert.equal(h.target,boss.id)
 }
})

test('Bei Rückstau hilft die KI auch einem bedrängten Helden vor dem Patrouillenbereich',()=>{
 const b=start({},[1,5]),t=b.teams[0],[h,ally]=t.heroes
 Object.assign(h,{bot:true,botLevel:0,gold:0})
 const {x,y}=t.nav.map.end
 Object.assign(ally,{x,y:y+388})
 const enemy=Object.assign(b.spawn(t,0),{x,y:y+506,focus:ally.id,role:'archer',hp:1200})
 for(let i=1;i<90;i++)b.spawn(t,i%2)
 b.step()
 assert.equal(h.target,enemy.id)
})
