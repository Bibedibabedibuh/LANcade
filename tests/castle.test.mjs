import {FieldBattle} from './castle-fixture.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {advanceSwings,Battle} from '../app/games/castle/battle.mjs'
import {defaults,settings,blocked,mapFor,valid,heroes,buildings,goods} from '../app/public/castle/rules.js'
import {createGame} from '../app/games/castle/index.mjs'
import {EventEmitter} from 'node:events'

const seats=Array.from({length:12},(_,i)=>({id:'h'+i,k:i%6,slot:i,team:i%3+1,name:'Held'+i}))
const start=(n=2,c={})=>new Battle({...defaults,mode:0,...c},seats.slice(0,n))
function run(b,n){for(let i=0;i<n;i++){b.step();for(const t of b.teams)t.fx=[]}}
test('Alle drei Modi, sechs Landschaften und sichere Einstellungen',()=>{
 assert.equal(start(12).teams.length,1)
 assert.equal(settings.mode[1][defaults.mode],'Jeder für sich')
 assert.equal(new Battle(defaults,seats).teams.length,12)
 assert.deepEqual(start(12,{mode:2}).teams.map(t=>t.heroes.length),[4,4,4])
 assert.equal(settings.land[1].length,6)
 for(const [key,value] of Object.entries(defaults))assert.ok(valid(key,value))
 for(const v of [-1,NaN,null,1.3,1e6,'2'])assert.ok(!valid('difficulty',v))
 assert.equal(valid('__proto__',1),false)
 assert.deepEqual(settings.layout[1],[8,9,10,11,12,13,14])
 for(const id of settings.layout[1])assert.ok(valid('layout',id))
 assert.ok(!valid('layout',15))
 assert.equal(defaults.layout,8)
 for(let i=0;i<8;i++){
  assert.equal(valid('layout',i),false)
  assert.deepEqual(mapFor(i).paths,mapFor(8).paths)
  const map=mapFor(i)
  for(const path of map.paths)for(const p of path)assert.ok(blocked(map,{buildings:[]},p,0))
 }
})
test('Turmbau, Eigentum, 50 % Verkauf und Mindestabstand',()=>{
 const b=new FieldBattle({...defaults,mode:0,wait:90},seats.slice(0,2)),t=b.teams[0],h=t.heroes[0]
 const build=(x,y,i)=>b.command(h.id,{type:'build',i,x,y})
 t.castle=3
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
 assert.equal(tower.time,40)
 run(b,399)
 assert.ok(tower.time>0)
 run(b,1)
 b.command('h0',{type:'sell',b:tower.id})
 assert.equal(h.gold,460-Math.ceil(tower.paid/2))
 assert.equal(t.buildings.length,0)
})
test('Gemeinsame Forschung, Akademie, Händler und sechs Inventarplätze',()=>{
 const b=new FieldBattle({...defaults,mode:0,wait:90},seats.slice(0,2)),t=b.teams[0],h=t.heroes[0]
 h.gold=t.heroes[1].gold=5000;t.stone=302
 t.castle=4
 const cmd=(type,i,building)=>b.command('h1',{type,i,b:building})
 for(const [i,x,y] of [[13,850,740],[14,750,740],[19,935,800]])assert.equal(b.command(h.id,{type:'build',i,x,y}),undefined)
 run(b,185)
 assert.ok(cmd('research',1,1))
 cmd('research',0,1);cmd('research',6,2)
 run(b,900)
 assert.ok(t.tech[0]&&t.tech[6]);assert.equal(h.damage,heroes[0][3]+40)
 assert.equal(b.command(h.id,{type:'build',i:3,x:700,y:675}),undefined)
 assert.match(cmd('buy',0,3),/Handelsgebäude/)
 assert.match(cmd('equip',0,3),/Handelsgebäude/)
 const shop=t.buildings[2]
 b.command('h1',{type:'move',x:shop.x,y:shop.y})
 run(b,55)
 t.heroes[1].level=26
 for(let i=0;i<6;i++)cmd('buy',i,3)
 assert.ok(cmd('buy',6,3))
 cmd('item',2)
 assert.equal(t.heroes[1].haste,15)
 assert.equal(goods.length,9);assert.equal(buildings.length,21)
})
test('Belohnungen, Aufstieg, Lebenskristalle und 10 Sekunden Wiederbelebung',()=>{
 const b=start(3,{wait:90}),t=b.teams[0],[h,a,d]=t.heroes
 Object.assign(d,{dead:60,hp:0,x:h.x,y:h.y})
 h.combatTicks=80
 b.reward(t,{boss:true,experience:180});b.reward(t,{boss:true,experience:180})
 assert.equal(a.xp,540)
 assert.equal(a.points,0)
 assert.equal(h.gold,a.gold);assert.equal(d.gold,460);assert.equal(d.xp,0)
 assert.equal(h.points,3)
 for(let i=0;i<3;i++)b.command(h.id,{type:'attr',i})
 assert.deepEqual(h.attr,[1,1,1])
 assert.equal(h.skills[0],1)
 assert.ok(b.command(h.id,{type:'talent',i:0}))
 assert.equal(h.skills[0],1)
 b.command(h.id,{type:'revive',i:d.id})
 run(b,99)
 assert.ok(d.dead);run(b,1)
 assert.equal(d.dead,0);assert.equal(t.crystals,1)
 d.dead=60;run(b,599);assert.ok(d.dead);run(b,1);assert.equal(d.dead,0)
})
test('Fähigkeiten, Beschwörungen, Mana und Abklingzeit',()=>{
 const b=start(6),t=b.teams[0]
 while(t.heroes.some(h=>h.level<15)){b.tick+=250;b.reward(t,{})}
 for(const h of t.heroes){
  for(let i=0;i<3;i++){
   h.mp=100
   const m=Object.assign(b.spawn(t,1),{x:h.x+20,y:h.y,hp:5000,max:5000})
   const cmd={type:'cast',i,x:m.x,y:m.y}
   b.command(h.id,cmd)
   assert.ok(h.mp<100&&h.cd[i]>0)
   assert.ok(b.command(h.id,cmd))
   for(let j=0;j<4;j++)advanceSwings(t)
  }
 }
 assert.equal(t.pets.filter(p=>p.k===7).length,5)
})
test('Sabotage trifft nur die Zielburg und hat Abklingzeit',()=>{
 const b=start(3,{mode:1,waves:30})
 run(b,100)
 b.teams[0].buildings.push({id:99,k:16,mana:300,owner:'h0'})
 b.command('h0',{type:'curse',team:2,i:0})
 assert.deepEqual(b.teams.map(t=>t.rush),[0,12,0])
 b.command('h0',{type:'curse',team:3,i:1})
 assert.equal(b.teams[2].ban,0)
 b.teams[0].hp=b.teams[2].hp=0
 b.step();assert.deepEqual(b.winners,[2])
})
test('Vollständige KI-Partien mit zwölf Plätzen am Felsenpass',()=>{
 for(const layout of [defaults.layout]){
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
 // Allow time for the builders to return to the keep between stages.
 const b=new Battle({...defaults,mode:1,speed:300},seats.slice(0,3).map((s,botLevel)=>({...s,bot:true,botLevel})))
 for(const t of b.teams)t.castle=1
 run(b,8)
 assert.deepEqual(b.teams.map(t=>t.buildings.length+t.heroes[0].buildQueue.length),[1,1,1])
 for(const t of b.teams){
  const h=t.heroes[0]
  assert.equal(h.gold+[...t.buildings,...h.buildQueue].reduce((n,a)=>n+a.paid,0),460)
  // Cover fortifications and research independently of bounty from wave three.
  h.gold=10000;t.stone=1000
 }
 b.wave=23;b.pause=0;b.waveEnd=5000
 run(b,3000)
 assert.deepEqual(b.teams.map(t=>t.tech[3]),[false,false,true])
})
test('Gemeinsame Pause bleibt nach Reconnect bestehen und lässt sich auch aus einer fremden Ansicht beenden',async()=>{
 const room=createGame({host:seats[0],onChange(){}})
 const client=i=>{
  const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,send(data){
   const m=JSON.parse(data)
   if(m.type==='state')this.frame=m
  },msg(type,args={}){this.emit('message',JSON.stringify({type,...args}))}})
  if(i==null)room.watch(ws)
  else room.connect(ws,seats[i])
  return ws
 }
 try{
  const host=client(0),guest=client(1),watcher=client()
  host.msg('start')
  guest.msg('view',{slot:0})
  host.msg('pause')
  const tick=host.frame.tick
  assert.equal(guest.frame.pausedBy,'Held0')
  assert.equal(guest.frame.view,'h0')
  watcher.msg('resume')
  host.msg('move',{x:830,y:720})
  const rejoined=client(0)
  assert.equal(rejoined.frame.pausedBy,'Held0')
  assert.ok(!rejoined.frame.team.heroes[0].goal)
  await new Promise(resolve=>setTimeout(resolve,240))
  guest.msg('resume')
  assert.equal(rejoined.frame.tick,tick)
  assert.equal(rejoined.frame.pausedBy,null)
  guest.msg('pause')
  assert.equal(watcher.frame.pausedBy,'Held1')
  rejoined.msg('resume')
  await new Promise(resolve=>setTimeout(resolve,155))
  assert.ok(rejoined.frame.tick>tick)
 }finally{room.close()}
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
  assert.equal(a.last.config.mode,1)
  a.msg({type:'set',key:'mode',value:0})
  b.msg({type:'set',key:'waves',value:1});b.msg({type:'bot'});b.msg({type:'start'})
  assert.equal(room.status().count,2);assert.equal(a.last.config.waves,0)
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

test('Schmiede verarbeitet bezahlte Teamaufträge nacheinander und nur einmal',()=>{
 const b=start(2,{wait:90,speed:200}),t=b.teams[0],[a,h]=t.heroes
 t.castle=4
 b.wave=74
 a.gold=h.gold=5000
 const forge={id:1,k:13,owner:a.id,paid:180,time:0,level:1,x:800,y:800}
 t.buildings.push(forge)
 const order=(hero,i)=>b.command(hero.id,{type:'research',i,b:1})
 assert.match(order(a,2),/Runenkunde/)
 order(a,0)
 assert.match(order(h,0),/Wird erforscht/)
 order(h,1)
 assert.match(order(a,1),/Warteschlange/)
 h.gold=0
 assert.match(order(h,2),/Gold/)
 order(a,2)
 assert.equal(a.gold,1357)
 assert.equal(forge.study.time,45)
 assert.deepEqual(b.snapshot(t).team.buildings[0].queue.map(q=>q.i),[1,2])
 b.command(a.id,{type:'sell',b:1})
 assert.equal(t.buildings.length,1)
 run(b,449)
 assert.ok(!t.tech[0])
 run(b,1)
 assert.ok(t.tech[0]&&!t.tech[1])
 assert.equal(forge.study.time,75)
 run(b,750)
 assert.equal(forge.study.time,120)
 assert.equal(h.record.research,1)
 run(b,1200)
 assert.equal(forge.study,null)
 assert.equal(a.record.research,2)
 assert.ok(t.tech.slice(0,3).every(Boolean))
 b.command(a.id,{type:'sell',b:1})
 assert.equal(t.buildings.length,0)
})
