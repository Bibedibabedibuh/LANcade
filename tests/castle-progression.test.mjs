import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,buildings,unlocked,limit,skillLevels,skillOrder,skillGain,castleStages,heroes} from '../app/public/castle/rules.js'

test('Jede Talentwahl nennt den konkreten Zugewinn, auch vor der Freischaltung',()=>{
 for(const k of heroes.keys())for(const i of skillOrder)assert.match(skillGain(k,i),/\d/)
 assert.match(skillGain(2,0),/4 s/)
 assert.match(skillGain(2,3),/12 %/)
})

const battle=()=>new Battle({...defaults,mode:2,wait:90,fog:1},heroes.map((_,k)=>({slot:k,k,team:k===8?2:1,id:String(k)})))
test('Schlossbau sperrt neue Pläne bis zum Abschluss und gilt nur für die eigene Mannschaft',()=>{
 const b=battle(),[t,rival]=b.teams
 const plans=()=>buildings.flatMap((_,i)=>unlocked(t,i)?[i]:[])
 assert.equal(t.castle,0)
 assert.deepEqual(plans(),[])
 assert.match(b.command('0',{type:'build',i:0,x:672,y:2784}),/Vorposten/)
 const first={type:'expand',i:1}
 assert.match(b.command('0',first),/Gold/)
 b.reward(t,{bounty:160})
 assert.equal(b.command('0',first),undefined)
 assert.deepEqual(plans(),[])
 for(let i=0;i<120;i++)b.step()
 assert.equal(t.heroes[0].gold,0)
 assert.deepEqual(plans(),[0,1])
 assert.equal(limit(t),1)
 assert.match(b.command('0',{type:'build',i:15,x:850,y:740}),/Schloss 2/)
 assert.equal(t.heroes[1].gold,480)
 assert.deepEqual(castleStages.flatMap(s=>s.plans).sort((a,b)=>a-b),buildings.map((_,k)=>k))
 Object.assign(t.heroes[0],{x:b.map.end.x+112,y:b.map.end.y,hold:true})
 for(const [i,wave,seconds] of [[2,1,60],[3,2,90],[4,5,120]]){
  const cmd={type:'expand',i}
  assert.match(b.command('0',cmd),/30 s/)
  for(let j=0;j<300;j++)b.step()
  assert.ok(b.command('0',{...cmd,i:i+1}))
  b.wave=wave;b.pause=0
  assert.ok(b.command('0',cmd))
  b.wave=wave+1
  const cost=[0,0,260,520,950][i]
  const payer=t.heroes[0],ally=t.heroes[1],balance=ally.gold
  payer.gold=cost-1
  assert.match(b.command('0',cmd),/Gold/)
  assert.equal(payer.gold,cost-1)
  assert.equal(t.expansion,0)
  payer.gold=cost
  assert.equal(b.command('0',cmd),undefined)
  assert.equal(payer.gold,0)
  assert.ok(b.command('1',cmd))
  assert.equal(ally.gold,balance)
  for(let j=1;j<seconds*10;j++)b.step()
  assert.equal(t.castle,i-1)
  b.step()
  assert.equal(b.snapshot(t).team.castle,i)
  assert.equal(rival.castle,0)
  assert.equal(t.expansion,0)
  assert.equal(payer.gold,0)
 }
 assert.equal(plans().length,14)
 t.tech[0]=true
 assert.equal(plans().length,16)
 assert.ok(!unlocked(t,5))
 t.tech[1]=true
 assert.equal(plans().length,17)
 assert.ok(b.command('0',{type:'expand',i:5}))
})
test('Alle neun Klassen beginnen ohne Spezialfähigkeiten und schalten ihre Fähigkeiten gestaffelt bis Stufe 15 frei',()=>{
 const b=battle()
 for(const t of b.teams){
  for(const h of t.heroes){
   assert.deepEqual(h.skills,[0,0,0,0,0,0])
   assert.equal(h.max,heroes[h.k][2])
   assert.equal(h.range,heroes[h.k][4])
   for(let i=0;i<3;i++)assert.match(b.command(h.id,{type:'cast',i,x:h.x,y:h.y}),/Heldenstufe/)
   assert.deepEqual(h.cd,[0,0,0,0,0,0])
   assert.equal(h.mp,h.cap)
  }
  for(let level=2;level<=15;level++){
   while(t.heroes[0].level<level)b.reward(t,{experience:t.heroes.length*11})
   for(const h of t.heroes){
    assert.equal(h.points,(level-1)*3)
    assert.equal(h.skills.filter(Boolean).length,skillLevels.filter(min=>min<=level).length)
    for(const i of skillOrder)assert.equal(h.skills[i],Number(level>=skillLevels[i]))
    assert.equal(h.talents,level-1)
   }
  }
 }
})
test('Freie Rangwahl ohne Vortraining respektiert Stufensperren',()=>{
 const b=battle(),t=b.teams[0],h=t.heroes[0]
 while(h.level<2)b.reward(t,{})
 b.command(h.id,{type:'talent',i:1})
 assert.equal(h.talents,1)
 assert.equal(h.skills[1],0)
 assert.match(b.command(h.id,{type:'cast',i:1}),/Heldenstufe 6/)
 while(h.level<6)b.reward(t,{})
 assert.equal(h.skills[1],1)
 b.command(h.id,{type:'talent',i:1})
 assert.equal(h.skills[1],2)
 assert.match(b.command(h.id,{type:'talent',i:1}),/Stufe 10/)
 assert.equal(b.command(h.id,{type:'cast',i:1}),undefined)
 assert.equal(h.record.casts,1)
})
