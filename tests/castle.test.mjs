import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,settings,blocked,mapFor,valid,heroes,buildings,goods} from '../app/public/castle/rules.js'
import {createGame} from '../app/games/castle/index.mjs'
import {EventEmitter} from 'node:events'

const seats=Array.from({length:12},(_,i)=>({id:'h'+i,k:i%6,slot:i,team:i%3+1,name:'Held'+i}))
const start=(n=2,c={})=>new Battle({...defaults,...c},seats.slice(0,n))
function run(b,n){for(let i=0;i<n;i++){b.step();for(const t of b.teams)t.fx=[]}}
test('Alle drei Modi, sechs Landschaften und sichere Einstellungen',()=>{
 assert.equal(start(12).teams.length,1)
 assert.equal(start(12,{mode:1}).teams.length,12)
 assert.deepEqual(start(12,{mode:2}).teams.map(t=>t.heroes.length),[4,4,4])
 assert.equal(settings.land[1].length,6)
 for(const [key,value] of Object.entries(defaults))assert.ok(valid(key,value))
 for(const v of [-1,NaN,null,1.3,1e6,'2'])assert.ok(!valid('difficulty',v))
 assert.equal(valid('__proto__',1),false)
 for(let i=0;i<settings.layout[1].length;i++){
  const map=mapFor(i)
  for(const path of map.paths)for(const p of path)assert.ok(blocked(map,{buildings:[]},p,0))
 }
})
test('Turmbau, Eigentum, 50 % Verkauf und Mindestabstand',()=>{
 const b=start(),t=b.teams[0],h=t.heroes[0]
 const build=(x,y,i)=>b.command(h.id,{type:'build',i,x,y})
 assert.ok(build(1000,600,0));assert.ok(build(NaN,100,0));assert.ok(build(100,300,0))
 assert.ok(build(850,740,3))
 assert.equal(build(850,740,9),undefined)
 assert.match(build(800,755,7),/170/)
 assert.equal(t.buildings.length,0)
 run(b,6)
 assert.ok(t.buildings[0].time)
 run(b,30)
 const tower=t.buildings[0]
 b.command('h1',{type:'sell',b:tower.id})
 assert.equal(t.buildings.length,1)
 b.command('h0',{type:'upgrade',b:tower.id})
 assert.equal(tower.level,2)
 run(b,20)
 b.command('h0',{type:'sell',b:tower.id})
 assert.equal(h.gold,460-Math.ceil(tower.paid/2))
 assert.equal(t.buildings.length,0)
})
test('Gemeinsame Forschung, Akademie, Händler und sechs Inventarplätze',()=>{
 const b=start(2,{wait:90}),t=b.teams[0],h=t.heroes[0]
 h.gold=t.heroes[1].gold=5000
 const cmd=(type,i,building)=>b.command('h1',{type,i,b:building})
 for(const [i,x,y] of [[13,850,740],[14,750,740],[15,935,800]])assert.equal(b.command(h.id,{type:'build',i,x,y}),undefined)
 run(b,185)
 assert.ok(cmd('research',1,1))
 cmd('research',0,1);cmd('research',6,2)
 run(b,60)
 assert.ok(t.tech[0]&&t.tech[6]);assert.equal(h.damage,heroes[0][3]+16)
 assert.equal(b.command(h.id,{type:'build',i:3,x:700,y:675}),undefined)
 for(let i=0;i<6;i++)cmd('buy',i,3)
 assert.ok(cmd('buy',6,3))
 cmd('item',2)
 assert.equal(t.heroes[1].haste,15)
 assert.equal(goods.length,9);assert.equal(buildings.length,16)
})
test('Belohnungen, Aufstieg, Lebenskristalle und 10 Sekunden Wiederbelebung',()=>{
 const b=start(3,{wait:90}),t=b.teams[0],[h,a,d]=t.heroes
 Object.assign(d,{dead:60,hp:0,x:h.x,y:h.y})
 b.reward(t,{boss:true});b.reward(t,{boss:true})
 assert.equal(h.gold,a.gold);assert.equal(d.gold,460);assert.equal(d.xp,0)
 assert.equal(h.points,3);assert.equal(new Set(h.picks[0]).size,3)
 const i=h.picks[0][0]
 b.command(h.id,{type:'talent',i})
 assert.equal(h.skills[i],2);assert.equal(h.picks.length,0)
 b.command(h.id,{type:'revive',i:d.id})
 run(b,99)
 assert.ok(d.dead);run(b,1)
 assert.equal(d.dead,0);assert.equal(t.crystals,1)
 d.dead=60;run(b,599);assert.ok(d.dead);run(b,1);assert.equal(d.dead,0)
})
test('Fähigkeiten, Beschwörungen, Mana und Abklingzeit',()=>{
 const b=start(6),t=b.teams[0]
 for(const h of t.heroes){
  for(let i=0;i<3;i++){
   h.mp=100
   const cmd={type:'cast',i,x:h.x,y:h.y}
   b.command(h.id,cmd)
   assert.ok(h.mp<100&&h.cd[i]>0)
   assert.ok(b.command(h.id,cmd))
  }
 }
 assert.equal(t.pets.length,10)
})
test('Sabotage trifft nur die Zielburg und hat Abklingzeit',()=>{
 const b=start(3,{mode:1})
 run(b,100)
 b.command('h0',{type:'curse',team:2,i:0})
 assert.deepEqual(b.teams.map(t=>t.rush),[0,12,0])
 b.command('h0',{type:'curse',team:3,i:1})
 assert.equal(b.teams[2].ban,0)
 b.teams[0].hp=b.teams[2].hp=0
 b.step();assert.deepEqual(b.winners,[2])
})
test('Vollständige KI-Partien mit zwölf Plätzen auf jeder Wegeführung',()=>{
 for(const layout of settings.layout[1].keys()){
  const b=new Battle({...defaults,layout,mode:2,waves:3,boss:2},seats.map(s=>({...s,bot:true})))
  run(b,6500)
  assert.ok(b.winners?.length)
  assert.equal(b.wave,3)
  for(const t of b.teams){
   assert.ok(t.kills>0);assert.ok(t.buildings.length)
   assert.doesNotThrow(()=>JSON.stringify(b.snapshot(t)))
  }
 }
})
test('Jede Schlachtfeldoption hat eine Erklärung, KI-Stufen steuern Reaktion und Forschung',()=>{
 for(const [,,,tip] of Object.values(settings))assert.ok(tip?.length>30)
 const b=new Battle({...defaults,mode:1},seats.slice(0,3).map((s,botLevel)=>({...s,bot:true,botLevel})))
 run(b,8)
 assert.deepEqual(b.teams.map(t=>t.buildings.length+t.heroes[0].buildQueue.length),[1,1,1])
 for(const t of b.teams){
  const h=t.heroes[0]
  assert.equal(h.gold+[...t.buildings,...h.buildQueue].reduce((n,a)=>n+a.paid,0),460)
  h.gold=2500
 }
 run(b,400)
 assert.deepEqual(b.teams.map(t=>t.tech[3]),[false,false,true])
})
test('Nur Host ändert Regeln, Teams oder KI, Gast behält Sitz nach Reconnect',()=>{
 const room=createGame({host:seats[0],onChange(){}})
 function connect(s){
  const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,send(data){this.last=JSON.parse(data)},msg(m){this.emit('message',JSON.stringify(m))}})
  room.connect(ws,s)
  return ws
 }
 try{
  const a=connect(seats[0]),b=connect(seats[1])
  b.msg({type:'set',key:'waves',value:1});b.msg({type:'bot'});b.msg({type:'start'})
  assert.equal(room.status().count,2);assert.equal(a.last.config.waves,10)
  a.msg({type:'bot'})
  const bot=a.last.seats[2]
  assert.equal(bot.botLevel,1)
  const choose={type:'botLevel',id:bot.id,level:2}
  b.msg(choose)
  assert.equal(a.last.seats[2].botLevel,1)
  for(const level of [0,1,2]){
   a.msg({...choose,level})
   assert.equal(b.last.seats[2].botLevel,level)
  }
  for(const level of [-1,3,1.5,'1',null])a.msg({...choose,level})
  a.msg({...choose,id:'h0'})
  a.msg({type:'set',key:'wait',value:15})
  assert.equal(b.last.seats[2].botLevel,2)
  assert.equal(b.last.seats[0].botLevel,undefined)
  a.msg({type:'remove',id:bot.id})
  a.msg({type:'set',key:'waves',value:1});a.msg({type:'start'})
  assert.equal(room.status().phase,'running')
  const c=connect(seats[1])
  assert.equal(c.last.team.heroes[1].id,'h1')
  a.msg({type:'reset'})
  assert.equal(c.last.phase,'setup')
 }finally{room.close()}
})
