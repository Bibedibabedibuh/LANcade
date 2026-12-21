import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {Battle} from '../app/games/castle/battle.mjs'
import {createGame} from '../app/games/castle/index.mjs'
import {defaults} from '../app/public/castle/rules.js'
import {standings} from '../app/public/castle/results.js'

const seats=Array.from({length:12},(_,i)=>({id:'hero'+i,slot:i,team:i%2+1,name:'Held'+i,k:i%6}))
const start=(mode,count)=>new Battle({...defaults,mode},seats.slice(0,count))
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
 assert.equal(third.hp,0)
 assert.equal(h.record.towerKills,2)
 h.hp-=8
 Object.assign(druid,{x:h.x,y:h.y})
 b.command(druid.id,{type:'cast',i:0})
 assert.equal(druid.record.healing,8)
 t.mobs=[]
 for(const a of t.heroes)a.shot=5
 monster()
 t.pets.push({owner:h.id,x:h.x,y:h.y,life:5,shot:0})
 b.step()
 assert.equal(h.record.petKills,1)
 assert.equal(h.record.kills,4)
})
test('Gemeinsame Vergabe ignoriert Doppelklicks, alte Runden und Überspringen durch Gäste',()=>{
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
  a.msg('start')
  a.msg('cast',{i:0})
  a.msg('finish')
  const args={round:1,step:0}
  b.msg('skipReport',args)
  b.msg('nextAward',args)
  assert.equal(a.report.step,0)
  a.msg('skipReport',args)
  assert.ok(b.report.elapsed>=2650)
  assert.equal(a.report.awards.length,1)
  b.msg('nextAward',args)
  a.msg('nextAward',args)
  assert.equal(a.report.step,1)
  const back=connect(1)
  assert.equal(back.report.step,1)
  back.msg('finishReport',{round:1,step:1})
  assert.equal(a.report.step,1)
  a.msg('finishReport',{round:1,step:1})
  assert.equal(back.report.step,2)
  a.msg('reset')
  a.msg('start');a.msg('finish')
  a.msg('finishReport',args)
  assert.equal(a.report.round,2)
  assert.equal(a.report.step,0)
 }finally{room.close()}
})
