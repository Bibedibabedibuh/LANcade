import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,lastFlag,valid} from '../app/public/castle/rules.js'
import {standings} from '../app/public/castle/results.js'
import {forecast} from '../app/public/castle/forecast.js'

const players=Array.from({length:5},(_,slot)=>({slot,id:'p'+slot,k:slot,name:'P'+slot,team:slot===4?2:1}))
const game=(config={},seats=players)=>new Battle({...defaults,mode:2,wait:90,...config},seats)
const call={type:'call',x:200,y:300,kind:'help'}

test('Vorposten · 100 konkurrierende Aufträge bezahlen nur einmal und nur lebende Helden buchen',()=>{
 const b=game(),t=b.teams[0],order={type:'expand',i:1}
 assert.ok(b.command('p0',order))
 t.stone=9;t.heroes[0].dead=5
 assert.ok(b.command('p0',order))
 assert.equal(t.stone,9)
 for(let i=0;i<100;i++)assert.equal(!!b.command('p'+(1+i%3),order),i>0)
 assert.equal(t.stone,5)
 assert.equal(t.expansion,12)
 assert.equal(b.snapshot(t).team.outpostBy,1)
 for(let i=0;i<120;i++)b.step()
 assert.equal(t.castle,1)
 assert.equal(t.outpostBy,undefined)
})
test('Teamrufe · Erstzusage, Teamgrenze, Sichtwechsel, Rücknahme, Sperre und Ablauf',()=>{
 const b=game(),t=b.teams[0],signals=()=>b.snapshot(t).team.signals
 b.command('p0',{...call,x:-1})
 b.command('p0',{...call,kind:'invented'})
 assert.deepEqual(signals(),[])
 b.command('p0',call)
 const {slot,id}=signals()[0],answer={type:'acceptCall',slot,id}
 assert.deepEqual(b.snapshot(t,false).team.signals,[])
 b.command('p4',answer);b.command('p0',answer)
 assert.equal(signals()[0].helper,undefined)
 b.command('p1',answer);b.command('p2',answer)
 assert.equal(signals()[0].helper,1)
 b.command('p1',{...answer,type:'cancelCall'})
 assert.equal(signals().length,1)
 b.command('p0',{...answer,type:'cancelCall'})
 b.tick=29
 assert.ok(b.command('p0',call))
 assert.equal(signals().length,0)
 b.tick=30
 b.command('p0',call);b.command('p0',answer);b.command('p1',answer)
 assert.equal(signals()[0].helper,undefined)
 b.command('p1',{...call,kind:'hold'});b.command('p2',{...call,kind:'build'})
 assert.ok(b.command('p3',call))
 assert.deepEqual(signals().map(p=>p.kind),['help','hold','build'])
 b.tick=60
 b.command('p0',{...call,x:350})
 assert.equal(signals().length,3)
 b.tick=150
 assert.deepEqual(signals().map(p=>p.x),[350])
 b.tick=180
 assert.equal(signals().length,0)
})
test('Nur echte Wiederbelebung nach Bestätigung vermerkt die Rettung für beide Beteiligten',()=>{
 const b=game(),t=b.teams[0],[a,h]=t.heroes
 Object.assign(a,{dead:30,hp:0,x:h.x,y:h.y})
 t.crystals=1
 b.command(a.id,{...call,x:a.x,y:a.y})
 b.command(h.id,{type:'acceptCall',slot:0,id:b.snapshot(t).team.signals[0].id})
 assert.deepEqual(t.calls.forPlayer(0),[])
 b.command(h.id,{type:'revive',i:a.id})
 for(let n=0;n<100;n++)b.step()
 assert.equal(h.record.revives,1)
 assert.deepEqual(t.calls.forPlayer(0),[{slot:0,helper:1,tick:100}])
 assert.deepEqual(t.calls.forPlayer(0),t.calls.forPlayer(1))
 assert.deepEqual(t.calls.forPlayer(2),[])
 assert.deepEqual(b.snapshot(t).team.signals,[])
})
test('Letzte Fahne · kein Koop, kein künstliches Wellenende, vier Parteien, letzter Tick',()=>{
 assert.ok(valid('waves',lastFlag))
 assert.throws(()=>game({waves:lastFlag,mode:0}),/zwei Parteien/)
 const b=game({waves:lastFlag,mode:1},players.slice(0,4))
 assert.equal(b.horizon,Infinity)
 b.pause=0;b.wave=100;b.waveEnd=1
 b.teams[0].hp=0
 b.step()
 assert.equal(b.wave,101)
 assert.equal(b.winners,null)
 assert.equal(forecast(b.snapshot(b.teams[1]),b.c).length,3)
 b.teams[1].hp=0;b.step()
 assert.equal(b.winners,null)
 b.teams[2].hp=0;b.step()
 assert.deepEqual(b.winners,[4])
 assert.ok(b.report.lastFlag&&!b.report.endless&&!b.report.early)
 b.step()
 assert.equal(b.tick,3)
})
test('Letzte Fahne · gleichzeitiger Fall bleibt unabhängig von der Reihenfolge gleich gewertet',()=>{
 for(const reverse of [false,true]){
  const b=game({waves:lastFlag,mode:1,gate:1},players.slice(0,2))
  if(reverse)b.teams.reverse()
  b.wave=1;b.pause=0
  for(const t of b.teams){
   t.hp=1
   Object.assign(b.spawn(t,0),b.map.end)
  }
  b.step()
  assert.deepEqual(b.winners,[])
  assert.deepEqual(standings(b.report).map(a=>[a.team,a.rank,a.fall]),[[1,1,1],[2,1,1]])
 }
})

test('Letzte Fahne und Endlosrekord · gleiche Gegner, KI und Wirtschaft auf allen sieben Karten',()=>{
 const random=Math.random
 function simulate(layout,waves){
  let seed=layout
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const b=game({layout,waves,mode:1},players.slice(0,2).map(p=>({...p,bot:true,botLevel:2})))
  b.pause=0;b.wave=99;b.waveEnd=1
  for(const t of b.teams){t.castle=3;t.stone=140;t.heroes[0].gold=5000}
  for(let n=0;n<75;n++)b.step()
  return b.teams.map(t=>{
   const {waves:limit,...team}=b.snapshot(t).team
   return JSON.stringify(team)
  })
 }
 try{
  for(let layout=8;layout<=14;layout++)assert.deepEqual(simulate(layout,lastFlag),simulate(layout,0))
 }finally{Math.random=random}
})
