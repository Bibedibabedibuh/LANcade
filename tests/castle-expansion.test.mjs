import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,mapFor,blocked,heroes,roles,equipment,castRange,range,curses} from '../app/public/castle/rules.js'
import {standings} from '../app/public/castle/results.js'

function game(classes=[0],options={}){
 return new Battle({...defaults,...options},classes.map((k,slot)=>({id:String(slot),slot,k,team:slot+1,name:heroes[k][0]})))
}
test('Zwillingspass hat zwei Fronten, schnelle Querverbindung und gültige große Koordinaten',()=>{
 const b=game([6],{layout:3}),t=b.teams[0],h=t.heroes[0],map=mapFor(3)
 assert.equal(map.paths.length,2)
 assert.equal(map.W*map.H,3000*1800)
 assert.ok(blocked(map,t,{x:1600,y:900},0))
 b.command('0',{type:'move',x:2150,y:1260})
 assert.equal(h.goal.y,1260)
 b.command('0',{type:'move',x:3150,y:1260})
 assert.equal(h.goal.x,2150)
 assert.equal(b.command('0',{type:'cast',i:0,...map.end}),undefined)
 Object.assign(h,{x:1600,y:400})
 b.command('0',{type:'move',x:1600,y:1450});b.hero(t,h)
 assert.ok(Math.abs(h.y-425.488)<.001)
 b.wave=5;assert.equal(b.spawn(t,0).path,0)
 b.wave=10;assert.equal(b.spawn(t,0).path,1)
})
test('Schleifental führt beide Horden durch die Mitte, um das Schloss und von Süden ans Tor',()=>{
 const b=game([0],{layout:4,gate:1}),t=b.teams[0],map=b.map
 assert.equal(map.H/map.W,3)
 assert.equal(map.paths.length,2)
 t.heroes[0].dead=1000
 b.wave=1
 for(const side of [0,1]){
  const m=b.spawn(t,side)
  assert.ok(m.y<map.H*.04&&Number.isFinite(m.hp))
  assert.equal(m.x<map.W/2,!side)
  for(const p of map.paths[side])assert.ok(blocked(map,t,p,0))
  let center=false,loop=false,bottom=false
  for(let i=0;i<2000&&m.hp;i++){
   b.monster(t,m)
   if(m.y>1750&&m.y<2250&&Math.abs(m.x-750)<60)center=true
   if(center&&m.y>3500&&m.y<3750&&(side?m.x>1180:m.x<310))loop=true
   if(loop&&m.y>4250)bottom=true
  }
  assert.ok(center&&loop&&bottom&&m.escaped)
  assert.ok(m.y>map.end.y&&Math.abs(m.x-map.end.x)<15)
 }
 assert.equal(t.breaches,2)
 assert.equal(blocked(map,t,{x:480,y:2850},0),undefined)
})
test('Durchbruch zieht genau einmal Burgleben ab, ohne Gold, Kristall oder Abschuss',()=>{
 for(const [w,loss] of [[1,120],[5,600]]){
  const b=game([0],{gate:1}),t=b.teams[0]
  b.wave=w;b.pause=0
  Object.assign(b.spawn(t,0),b.map.end)
  b.step();b.step()
  assert.deepEqual([t.hp,t.breaches,t.kills,t.crystals,t.heroes[0].gold],[3000-loss,1,0,0,460])
 }
 const b=game(),t=b.teams[0],m=Object.assign(b.spawn(t,0),b.map.end)
 b.monster(t,m)
 assert.ok(m.atGate&&m.hp>0&&t.hp<3000)
})
test('Alle Rollen erscheinen. Heiler, Beschwörer und Schützen handeln eigenständig',()=>{
 const b=game(),t=b.teams[0],h=t.heroes[0]
 const all=new Set()
 for(let w=1;w<=10;w++){
  b.wave=w
  for(let i=0;i<14;i++)all.add(b.spawn(t,i).role)
 }
 assert.deepEqual(all,new Set(Object.keys(roles)))
 t.mobs=[];b.wave=2
 const tank=b.spawn(t,0),healer=b.spawn(t,3)
 tank.hp=1;Object.assign(healer,{x:tank.x+32,y:tank.y});b.monster(t,healer)
 assert.ok(tank.hp>1)
 const archer=b.spawn(t,2)
 Object.assign(archer,{x:h.x-200,y:h.y});h.guard=0;b.monster(t,archer)
 assert.ok(h.hp<h.max)
 b.wave=6
 const necro=b.spawn(t,0)
 for(let i=0;i<3;i++){necro.spell=0;b.monster(t,necro)}
 assert.equal(t.mobs.filter(m=>m.summoned).length,2)
})
test('Sturmrufer unterbricht einen angekündigten Feuerkreis, Ausweichen vermeidet Schaden',()=>{
 const b=game([6]),t=b.teams[0],h=t.heroes[0]
 h.guard=0;b.wave=5
 const mage=Object.assign(b.spawn(t,2),{x:h.x-250,y:h.y,hp:5000})
 b.monster(t,mage)
 assert.ok(mage.aim)
 assert.equal(castRange(h),445)
 b.command('0',{type:'cast',i:1,x:mage.x,y:mage.y})
 assert.ok(!mage.aim&&mage.silence)
 mage.spell=0;mage.silence=0;b.monster(t,mage);h.y+=120
 for(let i=0;i<16;i++)b.monster(t,mage)
 assert.equal(h.hp,h.max)
 h.y-=120;mage.spell=0;b.monster(t,mage)
 for(let i=0;i<16;i++)b.monster(t,mage)
 assert.ok(h.hp<h.max)
})
test('Bardin stärkt das Team, Pionier verstärkt Angriffstürme',()=>{
 const b=game([7,8]),t=b.teams[0],[a,p]=t.heroes
 Object.assign(p,{x:a.x,y:a.y,hp:10,mp:15})
 b.command('0',{type:'cast',i:1})
 assert.ok(p.hp>10&&p.mp>15&&a.record.healing>0)
 b.command('0',{type:'cast',i:2});assert.ok(p.beat>0)
 b.command('1',{type:'build',i:0,x:850,y:740})
 for(let i=0;i<38;i++)b.step()
 const tower=t.buildings[0]
 assert.ok(range(tower,t)>220)
 b.command('1',{type:'cast',i:1});assert.equal(tower.boost,5)
 const m=Object.assign(b.spawn(t,0),{x:850,y:720})
 b.structure(t,tower)
 assert.ok(m.max-m.hp>22&&tower.shot<.5)
})
test('Händler prüft Besitz, Tauschpreis, Slots, Tod und Spezialisierung',()=>{
 const b=game([1]),t=b.teams[0],h=t.heroes[0]
 const equip=i=>b.command('0',{type:'equip',b:1,i})
 equip(1);assert.equal(h.gear[0],null)
 b.command('0',{type:'build',i:15,x:850,y:740})
 for(let i=0;i<58;i++)b.step()
 equip(1);assert.equal(h.gold,155)
 assert.ok(equip(1));assert.ok(equip(6))
 equip(0);assert.equal(h.gold,70)
 h.gold=5000
 for(let i=0;i<equipment.length;i++){equip(i);assert.equal(h.gear[Math.floor(i/3)],i)}
 b.command('0',{type:'mastery',i:0});assert.equal(h.mastery,null)
 h.level=3;b.command('0',{type:'mastery',i:2});b.command('0',{type:'mastery',i:0})
 assert.equal(h.mastery,2)
 h.dead=.1;assert.ok(equip(0));b.hero(t,h)
 assert.deepEqual(h.gear,[2,5,8]);assert.equal(h.cap,170)
 assert.equal(h.mastery,2)
})
test('Sabotage meldet Restzeit, Blockade kostet Angreifer kein Gold und Portal ist konterbar',()=>{
 const b=game([0,1],{mode:1}),[a,t]=b.teams,h=a.heroes[0]
 const curse=i=>b.command('0',{type:'curse',team:2,i})
 b.pause=0;b.wave=1;b.remaining=1;b.next=999
 curse(2);assert.equal(b.snapshot(a).scores[1].portal,4)
 b.command('1',{type:'counter',i:0})
 assert.equal(t.portal,0)
 assert.equal(t.heroes[0].record.counters,1)
 assert.ok(b.command('1',{type:'counter',i:1}))
 t.heroes[0].counter=0;b.command('1',{type:'counter',i:1})
 h.sabotage=0;const gold=h.gold
 for(let i=0;i<curses.length;i++)assert.ok(curse(i))
 assert.equal(h.gold,gold)
 t.ward=0;curse(2)
 for(let i=0;i<40;i++)b.step()
 assert.equal(t.mobs.filter(m=>m.summoned&&m.elite).length,3)
 h.sabotage=0;curse(3)
 assert.equal(t.night,12)
})
test('Mehrere gewichtete Titel drehen knappe Duelle, ein klarer Vorsprung bleibt',()=>{
 for(const gap of [80,900]){
  const b=game([0,1],{mode:2}),[a,z]=b.teams
  b.tick=3200;z.hp-=gap
  a.heroes[0].record.upgrades=9
  z.heroes[0].record.healing=77;z.heroes[0].record.bosses=1
  b.finish()
  assert.equal(standings(b.report,0)[0].team,1)
  assert.equal(b.winners[0],gap===80?2:1)
  assert.ok(b.report.awards.reduce((n,a)=>n+a.points,0)<=600)
 }
})
