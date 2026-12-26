import {FieldBattle} from './castle-fixture.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {advanceSwings,Battle,advanceMissiles} from '../app/games/castle/battle.mjs'
import {defaults,mapFor,blocked,heroes,roles,equipment,castRange,range,curses} from '../app/public/castle/rules.js'
import {standings} from '../app/public/castle/results.js'

function game(classes=[0],options={}){
 return new FieldBattle({...defaults,...options},classes.map((k,slot)=>({id:String(slot),slot,k,team:slot+1,name:heroes[k][0]})))
}
test('Durchbruch zieht genau einmal Burgleben ab, ohne Gold, Kristall oder Abschuss',()=>{
 for(const [w,loss] of [[1,95],[5,500],[19,190]]){
  const b=game([0],{gate:1}),t=b.teams[0]
  b.wave=w;b.pause=0
  Object.assign(b.spawn(t,0),b.map.end)
  b.step();b.step()
  assert.deepEqual([t.hp,t.breaches,t.kills,t.crystals,t.heroes[0].gold],[3000-loss,1,0,0,460])
 }
 const b=game(),t=b.teams[0],m=Object.assign(b.spawn(t,0),{x:b.map.end.x,y:b.map.end.y+75})
 b.monster(t,m)
 assert.equal(t.hp,3000)
 for(let tick=0;tick<3;tick++)advanceSwings(t)
 assert.ok(m.atGate&&m.hp>0&&t.hp<3000)
})
test('Alle Rollen erscheinen. Heiler, Beschwörer und Schützen handeln eigenständig',()=>{
 const b=game(),t=b.teams[0],h=t.heroes[0]
 const all=new Set()
 for(let w=1;w<=38;w++){
  b.wave=w
  all.add(b.spawn(t,1).role)
 }
 assert.deepEqual(all,new Set(Object.keys(roles)))
 t.mobs=[];b.wave=2
 const tank=b.spawn(t,0)
 b.wave=8
 const healer=b.spawn(t,3)
 tank.hp=1;Object.assign(healer,{x:tank.x+32,y:tank.y});b.monster(t,healer)
 assert.equal(tank.hp,1)
 advanceMissiles(t);advanceMissiles(t)
 assert.ok(tank.hp>1)
 b.wave=7
 const archer=b.spawn(t,2)
 Object.assign(archer,{x:h.x-120,y:h.y});h.guard=0;b.monster(t,archer)
 assert.equal(h.hp,h.max)
 for(let tick=0;tick<4;tick++)advanceMissiles(t)
 assert.ok(h.hp<h.max)
 b.wave=6
 const necro=Object.assign(b.spawn(t,0),{x:h.x-200,y:h.y})
 for(let i=0;i<2;i++){
  necro.spell=0;b.monster(t,necro)
  assert.ok(necro.incantation)
  for(let n=0;n<12;n++)b.monster(t,necro)
 }
 assert.equal(t.mobs.filter(m=>m.summoned).length,2)
})
test('Sturmrufer unterbricht einen angekündigten Feuerkreis, Ausweichen vermeidet Schaden',()=>{
 const b=game([6]),t=b.teams[0],h=t.heroes[0]
 h.guard=0;b.wave=5
 while(h.level<9){b.tick+=250;b.reward(t,{})}
 const mage=Object.assign(b.spawn(t,2),{x:h.x-160,y:h.y,hp:5000})
 b.monster(t,mage)
 assert.ok(mage.aim)
 assert.ok(castRange(h)>=160)
 b.command('0',{type:'cast',i:0,x:mage.x,y:mage.y})
 assert.ok(!mage.aim&&h.cd[0]>0)
 mage.spell=0;mage.silence=0;b.monster(t,mage);h.y+=120
 for(let i=0;i<16;i++)b.monster(t,mage)
 assert.equal(h.hp,h.max)
 h.y-=120;mage.spell=0;b.monster(t,mage)
 for(let i=0;i<16;i++)b.monster(t,mage)
 assert.ok(h.hp<h.max)
})
test('Bardin stärkt das Team, Pionier verstärkt Angriffstürme',()=>{
 const b=game([7,8],{mode:0}),t=b.teams[0],[a,p]=t.heroes
 while(a.level<15){b.tick+=250;b.reward(t,{})}
 // Two distinct positions, both in song range and outside the new tower.
 Object.assign(a,{x:940,y:735})
 Object.assign(p,{x:905,y:777,hp:10,mp:15})
 b.command('0',{type:'cast',i:1})
 assert.ok(p.mp>15&&a.afterSong)
 b.command('0',{type:'cast',i:2});assert.ok(p.beat>0)
 b.command('1',{type:'build',i:0,x:850,y:740})
 for(let i=0;i<38;i++)b.step()
 const tower=t.buildings[0]
 assert.equal(range(tower,t),220)
 b.command('1',{type:'cast',i:1,x:tower.x,y:tower.y});assert.ok(tower.boost>=5)
 const m=Object.assign(b.spawn(t,0),{x:805,y:720})
 b.structure(t,tower)
 assert.equal(m.hp,m.max)
 advanceMissiles(t)
 assert.ok(m.max-m.hp>=22&&tower.shot<.5)
})
test('Händler bietet ab Stufe 20 sechs freie Plätze, Ausrüstung bleibt beim Tod und bringt beim Verkauf halben Preis',()=>{
 const b=game([1]),t=b.teams[0],h=t.heroes[0]
 const equip=i=>b.command('0',{type:'equip',b:[0,2,3,4].includes(i)?2:1,i})
 t.castle=2;t.stone=21
 equip(1);assert.equal(h.bag[0],null)
 b.command('0',{type:'build',i:20,x:850,y:740})
 for(let i=0;i<58;i++)b.step()
 equip(1);assert.equal(h.gold,270);assert.equal(t.stone,0)
 assert.ok(equip(1));h.gold=0;assert.ok(equip(6))
 t.buildings.push({id:2,k:15,level:1,x:h.x+50,y:h.y})
 h.gold=5000;h.level=20
 for(const i of [0,2,3,4,5])assert.equal(equip(i),undefined)
 assert.deepEqual(h.bag,[10,9,11,12,13,14])
 assert.match(equip(6),/voll/)
 assert.equal(h.damage,heroes[1][3]+19*3+34)
 const gold=h.gold
 b.command('0',{type:'trade',b:1,i:0})
 assert.equal(h.gold,gold+equipment[1][1]/2)
 assert.equal(h.spell,1+19*.19)
 h.level=3;b.command('0',{type:'mastery',i:2})
 assert.equal(h.mastery,undefined)
 h.dead=.1;assert.ok(equip(7));b.hero(t,h)
 assert.deepEqual(h.bag,[null,9,11,12,13,14]);assert.equal(h.cap,170+19*4)
})
test('Sabotage meldet Restzeit, Blockade kostet Angreifer kein Gold und Runenzauber blockiert neue Portale',()=>{
 const b=game([0,1],{mode:1}),[a,t]=b.teams,h=a.heroes[0]
 const curse=i=>b.command('0',{type:'curse',team:2,i})
 b.pause=0;b.wave=1;b.remaining=1;b.next=999
 assert.match(curse(2),/Spellbringer/)
 for(const team of [a,t])team.buildings.push({k:16,mana:300,level:1,owner:team.heroes[0].id,id:99})
 curse(2);assert.equal(a.buildings[0].mana,145)
 assert.equal(b.snapshot(a).scores[1].portal,4)
 const wave=b.spawn(t,1)
 b.command('1',{type:'counter',i:0})
 assert.equal(wave.stasis,15)
 assert.equal(t.portal,4)
 assert.equal(t.heroes[0].record.counters,1)
 assert.ok(b.command('1',{type:'counter',i:1}))
 t.heroes[0].counter=0
 assert.match(b.command('1',{type:'counter',i:1}),/Spellbringer/)
 for(let i=0;i<80;i++)b.step()
 b.command('1',{type:'counter',i:1})
 assert.equal(t.shield,15)
 assert.equal(t.mobs.filter(m=>m.summoned&&m.elite).length,3)
 t.mobs=[]
 h.sabotage=0;const gold=h.gold
 for(let i=0;i<curses.length;i++)assert.ok(curse(i))
 assert.equal(h.gold,gold)
 t.ward=0;a.buildings[0].mana=300;curse(2)
 for(let i=0;i<40;i++)b.step()
 assert.equal(t.mobs.filter(m=>m.summoned&&m.elite).length,3)
 for(let i=0;i<40;i++)b.step()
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
