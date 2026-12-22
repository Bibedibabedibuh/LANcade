import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {advanceSwings,Battle,advanceMissiles} from '../app/games/castle/battle.mjs'
import {createGame} from '../app/games/castle/index.mjs'
import {defaults} from '../app/public/castle/rules.js'
import {standings,liveStandings} from '../app/public/castle/results.js'

const seats=Array.from({length:12},(_,i)=>({id:'hero'+i,slot:i,team:i%2+1,name:'Held'+i,k:i%6}))
const start=(mode,count)=>new Battle({...defaults,mode},seats.slice(0,count))
function client(room,i){
 const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,
  send(data){const m=JSON.parse(data);this[m.type]=m},
  msg(type,args={}){this.emit('message',JSON.stringify({type,...args}))}})
 if(i===null)room.watch(ws)
 else room.connect(ws,seats[i])
 return ws
}
test('Ansichtswechsel zeigt die gewählte Seite mit Nebel, ohne Befehle oder Besitzwechsel',ctx=>{
 ctx.mock.timers.enable({apis:['setInterval']})
 const room=createGame({host:seats[0],onChange(){}})
 try{
  const a=client(room,0),b=client(room,1),v=client(room,null)
  for(const [key,value] of [['mode',1],['layout',7],['fog',1]])a.msg('set',{key,value})
  a.msg('start')
  for(const c of [a,v])c.msg('view',{slot:1})
  ctx.mock.timers.tick(100)
  for(const c of [a,v]){
   assert.equal(c.state.view,seats[1].id)
   assert.equal(c.state.team.side,0)
   assert.ok(c.state.team.vision)
   assert.deepEqual(c.state.team,b.state.team)
   c.msg('move',{x:200,y:300})
   c.msg('view',{slot:0})
  }
  ctx.mock.timers.tick(100)
  assert.equal(a.state.view,undefined)
  assert.equal(v.state.team.side,0)
  assert.ok(!a.state.team.heroes[0].goal&&!b.state.team.heroes[0].goal)
 }finally{room.close()}
})
for(const action of ['discard','showReport'])test('Natürliches Ende wartet fünf Sekunden · '+action,ctx=>{
 ctx.mock.timers.enable({apis:['setInterval','setTimeout']})
 let results=0,aborts=0
 const room=createGame({host:seats[0],onChange(){},onResult(){results++},onAbort(){aborts++}})
 try{
  const a=client(room,0),b=client(room,1)
  for(const [key,value] of [['mode',0],['waves',1],['wait',5],['gate',1]])a.msg('set',{key,value})
  a.msg('start')
  for(let i=0;i<2000&&!a.state?.winners;i++)ctx.mock.timers.tick(100)
  assert.ok(a.state.winners)
  ctx.mock.timers.tick(4999)
  a.msg('showReport',{round:1});a.msg('finish')
  assert.ok(!a.report&&!a.decision&&!results&&!aborts)
  ctx.mock.timers.tick(1)
  assert.equal(a.decision.round,1)
  assert.equal(b.decision.round,1)
  const back=client(room,0),viewer=client(room,null)
  assert.deepEqual(back.decision,viewer.decision)
  b.msg('showReport',{round:1});back.msg('discard',{round:0})
  assert.ok(!a.report&&!results&&!aborts)
  back.msg(action,{round:1});back.msg(action,{round:1})
  assert.equal(results,Number(action==='showReport'))
  assert.equal(aborts,Number(action==='discard'))
  assert.equal(!!b.report,action==='showReport')
  assert.equal(room.status().phase,action==='discard'?'setup':'finished')
 }finally{room.close()}
})
test('Live-Rang nutzt Burgleben, Abschüsse und bei gefallenen Burgen den Fallzeitpunkt',()=>{
 const b=start(1,5)
 const [a,z,c,d,e]=b.teams
 z.kills=4;c.kills=4;a.kills=5;a.hp--
 d.hp=e.hp=0;d.fall=20;e.fall=30;d.kills=12
 const scores=b.snapshot(a).scores
 const order=liveStandings(scores)
 assert.deepEqual(order.map(s=>s.id),[z.id,c.id,a.id,e.id,d.id])
 assert.deepEqual(order.map(s=>s.rank),[1,1,3,4,5])
 assert.equal(scores[0].id,a.id)
 const coop=start(0,3),t=coop.teams[0]
 t.heroes[2].record.kills=5
 const [team]=liveStandings(coop.snapshot(t).scores)
 assert.deepEqual(team.players.map(p=>p.slice(3)),[[2,5,1],[0,0,2],[1,0,2]])
})
test('Titel kann das Duell drehen, die Rangliste bleibt reproduzierbar',()=>{
 const b=start(1,2),[a,z]=b.teams
 a.hp=1200
 z.hp=1000
 z.heroes[0].record.bosses=1
 b.finish()
 assert.deepEqual(b.winners,[2])
 assert.equal(standings(b.report,0)[0].key,1)
 assert.equal(standings(b.report,1)[0].key,2)
 assert.equal(standings(b.report,0)[1].bonus,0)
 b.finish()
 assert.equal(standings(b.report)[0].points,1500)
})
test('Koop hat Heldenplätze, eine gemeinsame Burg und begrenzte Aufholboni',()=>{
 const b=start(0,4)
 const [a,x,y,z]=b.teams[0].heroes
 for(const p of [x,y,z])Object.assign(p.record,{kills:40,damage:10000})
 Object.assign(a.record,{towerKills:8,petKills:2,burst:3,upgrades:3,kills:10})
 b.finish()
 assert.deepEqual(b.winners,[1])
 assert.deepEqual(b.report.awards.map(a=>a.points),[500,500,500,0])
 assert.equal(b.report.awards.filter(a=>a.catchup).length,2)
 assert.deepEqual(standings(b.report).map(r=>r.rank),[1,1,1,4])
 assert.equal(b.report.awards.some(a=>a.title==='Hordenschreck'),false)
})
test('Team teilt ein Bonuslimit, zerstörte Burg gewinnt nicht',()=>{
 const b=start(2,12)
 const [a,z]=b.teams
 b.tick=2400
 z.hp=2900
 z.heroes[0].record.healing=110
 z.heroes[1].record.upgrades=9
 b.finish()
 assert.equal(b.report.unit,1000)
 assert.equal(b.report.pool,600)
 assert.deepEqual(b.report.awards.map(a=>a.points),[450,150])
 assert.deepEqual(b.winners,[2])
 const other=start(2,2)
 other.teams[0].hp=1
 other.teams[1].hp=0
 other.teams[1].heroes[0].record.kills=100
 other.finish()
 assert.deepEqual(other.winners,[1])
 assert.equal(standings(other.report)[0].team,1)
})
test('Solotitel erfordern Zielwerte, eine Niederlage bleibt eine Niederlage',()=>{
 const b=start(0,1),t=b.teams[0]
 t.hp=0;Object.assign(t.heroes[0].record,{damage:999,kills:10})
 b.finish()
 assert.deepEqual(b.report.awards.map(a=>a.title),['Hordenschreck'])
 assert.deepEqual(b.winners,[])
})
test('Schaden, Gift, Türme, Heilung und Beschwörungen werden korrekt zugeordnet',()=>{
 const b=start(0,6),t=b.teams[0],h=t.heroes[0],druid=t.heroes[5]
 const monster=()=>{
  b.spawn(t,0)
  return Object.assign(t.mobs.at(-1),{x:h.x,y:h.y,hp:3})
 }
 const first=monster()
 b.hero(t,h)
 assert.equal(first.hp,3)
 for(let i=0;i<3;i++)advanceSwings(t)
 assert.equal(first.hp,0)
 assert.equal(h.record.damage,3)
 b.structure(t,{k:0,owner:h.id,x:h.x,y:h.y,level:1,shot:0})
 assert.equal(h.record.kills,1)
 const second=monster()
 Object.assign(second,{poison:1,venom:40,poisoner:h.id,poisonSource:'tower'})
 b.monster(t,second)
 assert.equal(h.record.towerKills,1)
 const third=monster()
 b.structure(t,{k:0,owner:h.id,x:h.x,y:h.y,level:1,shot:0})
 assert.equal(third.hp,3)
 assert.equal(h.record.towerKills,1)
 advanceMissiles(t)
 assert.equal(third.hp,0)
 assert.equal(h.record.towerKills,2)
 h.hp-=8
 Object.assign(druid,{x:h.x,y:h.y})
 druid.skills[0]=1
 b.command(druid.id,{type:'cast',i:0})
 assert.equal(druid.record.healing,8)
 t.mobs=[]
 for(const a of t.heroes)a.shot=5
 monster()
 t.pets.push({owner:h.id,x:h.x,y:h.y,life:5,shot:0})
 b.step()
 assert.equal(h.record.petKills,0)
 for(let i=0;i<3;i++)b.step()
 assert.equal(h.record.petKills,1)
 assert.equal(h.record.kills,4)
})
test('Gemeinsame Vergabe ignoriert Doppelklicks, alte Runden und Überspringen durch Gäste',ctx=>{
 ctx.mock.timers.enable({apis:['setInterval']})
 const room=createGame({host:seats[0],onChange(){}})
 function connect(i){
  const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,
   send(data){const m=JSON.parse(data);this[m.type]=m},
   msg(type,args={}){this.emit('message',JSON.stringify({type,...args}))}})
  room.connect(ws,seats[i])
  return ws
 }
 try{
  const a=connect(0),b=connect(1)
  a.msg('set',{key:'mode',value:1})
  a.msg('start')
  // The hero now fights alone before the outpost is restored.
  for(let i=0;i<1150&&!a.state?.team.mobs.some(m=>m.hp<m.max);i++)ctx.mock.timers.tick(100)
  a.msg('finish')
  const args={round:1,step:0}
  b.msg('skipReport',args)
  b.msg('nextAward',args)
  assert.equal(a.report.step,0)
  a.msg('skipReport',args)
  assert.ok(b.report.elapsed>=2650)
  const awards=a.report.awards.length
  assert.ok(awards>0)
  b.msg('nextAward',args)
  a.msg('nextAward',args)
  assert.equal(a.report.step,1)
  const back=connect(1)
  assert.equal(back.report.step,1)
  back.msg('finishReport',{round:1,step:1})
  assert.equal(a.report.step,1)
  // The host can finish during the 450 ms lock between two awards.
  a.msg('finishReport',{round:1,step:1})
  assert.equal(back.report.step,awards+1)
  a.msg('reset')
  a.msg('start');a.msg('finish')
  a.msg('finishReport',args)
  assert.equal(a.report.round,2)
  assert.equal(a.report.step,0)
 }finally{room.close()}
})
