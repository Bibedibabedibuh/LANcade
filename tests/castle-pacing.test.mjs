import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/castle/battle.mjs'
import {waveSize,valid,manaRegen,settings,defaults,researchCost,researchLock,nextXP,upgrade,lastFlag} from '../app/public/castle/rules.js'
import {phaseFor,paceFor,researchSeconds,upgradeSeconds,combatWave,stoneQuota} from '../app/public/castle/pacing.js'

function start(waves,n=1,xp=100){
 return new Battle({...defaults,mode:waves===lastFlag?1:0,waves,xp},
  Array.from({length:n},(_,slot)=>({slot,k:slot%9,id:String(slot)})))
}
test('Jede Spieldauer verwendet in Vorschau und Simulation denselben Ausbauplan',()=>{
 assert.equal(defaults.waves,0)
 const benchmark=start(100).teams[0]
 assert.deepEqual(paceFor(benchmark).stages.map(s=>s.cost),[4,71,195,391])
 assert.deepEqual([0,1,2,3,4,5,6].map(i=>researchSeconds(i)),[90,150,240,90,120,150,90])
 for(const waves of settings.waves[1]){
  const game=start(waves,waves===lastFlag?2:1),t=game.teams[0],p=paceFor(t)
  assert.equal(t.waves,waves)
  assert.equal(t.stone,p.openingStone)
  const snap=JSON.parse(JSON.stringify(game.snapshot(t))).team
  assert.deepEqual(paceFor(snap),p)
  assert.equal(snap.cleared,0)
  assert.equal(p.stages[0].cost,4)
  assert.equal(combatWave(1,waves),1)
  const gates=[...p.stages.map(s=>s.wave),p.runes,p.mastery]
  assert.deepEqual(gates,[...gates].sort((a,b)=>a-b))
  assert.deepEqual(p,paceFor(benchmark))
  assert.equal(nextXP(t.heroes[0]),nextXP(benchmark.heroes[0]))
  assert.equal(researchCost(t,2),2663)
  assert.equal(upgrade({k:0,level:4},t),1420)
  assert.deepEqual([1,2,3,4].map(level=>upgradeSeconds(level,t)),[40,60,90,120])
  assert.equal(upgrade({k:0,level:4},snap),upgrade({k:0,level:4},t))
  assert.ok(upgradeSeconds(4,t)>=upgradeSeconds(1,t))
 }
})
test('Auch Vorbestellungen berücksichtigen Wellenfortschritt und die anfängliche Teamgröße',()=>{
 for(const waves of [10,30,50,100]){
  const b=start(waves,4),t=b.teams[0],h=t.heroes[0],plan=paceFor(t)
  const forge={id:1,k:13,owner:h.id,time:0,level:1}
  t.castle=4;t.buildings.push(forge);h.gold=10000
  const study=i=>b.command(h.id,{type:'research',i,b:1})
  assert.equal(study(0),undefined)
  assert.equal(forge.study.time,researchSeconds(0,t))
  for(const [i,wave] of [[1,plan.runes],[2,plan.mastery]]){
   b.wave=wave
   const balance=h.gold,price=researchCost(t,i)
   t.heroes[1].dead=30
   assert.equal(researchCost(t,i),price)
   assert.equal(price,Math.round((i===1?400:750)*plan.cost*1.24))
   const snap=b.snapshot(t).team
   const why=researchLock(snap,snap.heroes[0],i,snap.buildings[0])
   assert.equal(why,'Nach Welle '+wave)
   assert.equal(study(i),why)
   assert.equal(h.gold,balance)
   b.wave++
   assert.equal(study(i),undefined)
   assert.equal(h.gold,balance-price)
  }
  assert.deepEqual(forge.queue.map(o=>o.i),[1,2])
 }
})
test('Aufstiege nach einer großen EP-Beute bleiben zeitlich getrennt und überstehen den Tod',()=>{
 for(const rate of [50,100,300]){
  const b=start(30,1,rate),t=b.teams[0],h=t.heroes[0]
  const threshold=nextXP(h)
  h.combatTicks=80
  b.reward(t,{experience:10000})
  const saved=100*rate-threshold
  assert.equal(h.xp,saved)
  assert.equal(h.levelReady,Math.round(25000/rate))
  b.tick=h.levelReady-1;b.hero(t,h)
  assert.equal(h.level,2)
  h.dead=.1;b.tick++;b.hero(t,h)
  assert.equal(h.level,2)
  assert.equal(h.xp,saved)
  const cost=nextXP(h)
  b.tick++;b.hero(t,h)
  assert.equal(h.level,3)
  assert.equal(h.xp,saved-cost)
 }
})
test('Die ersten vier Steine erfordern zwölf reguläre Abschüsse, danach steigt die Förderung',()=>{
 const b=start(30),t=b.teams[0]
 for(let i=0;i<12;i++)b.reward(t,{})
 assert.equal(t.stone,4)
 assert.equal(stoneQuota(t),2)
 b.reward(t,{boss:true})
 assert.equal(t.stone,14)
 assert.equal(t.mined,4)
 t.mined=333
 assert.equal(stoneQuota(t),2)
 t.mined++
 assert.equal(stoneQuota(t),3)
})

test('Manuelle Attributbefehle steigern gezielt jeweils einen Wert',()=>{
 const b=start(30),t=b.teams[0],h=t.heroes[0]
 h.points=3
 const values=()=>[h.damage,h.max,h.cap,h.spell,manaRegen(h,t)]
 for(let i=0;i<3;i++){
  const before=values()
  b.command(h.id,{type:'attr',i})
  before[i]+=[h.k===3?16:h.k===0?10:8,60,24][i]
  assert.deepEqual(values(),before)
 }
})

test('Drei Schwierigkeitsstufen mit Normal als Standard und einer spielbaren Eröffnung',()=>{
 assert.deepEqual(settings.difficulty[1],['Leicht','Normal','Schwer'])
 assert.equal(defaults.difficulty,1)
 assert.equal(valid('difficulty',3),false)
 assert.equal(waveSize(1,1),waveSize(1,2))
 for(const n of [1,4,12]){
  const health=[],damage=[]
  for(let difficulty=0;difficulty<3;difficulty++){
   const b=start(30,n)
   b.c.difficulty=difficulty
   b.wave=20
   const m=b.spawn(b.teams[0],1)
   health.push(m.max);damage.push(m.dmg)
  }
  for(const values of [health,damage])assert.ok(values[0]<values[1]&&values[1]<values[2])
 }
})

test('Fünf Phasen mit identischem Gegnerdruck bis Welle 100 bei Endlos und festem Wellenlimit',()=>{
 const phases=['Aufbau','Expansion','Festigung','Dominanz','Apokalypse']
 for(const [i,w] of [1,16,36,61,101].entries()){
  assert.equal(phaseFor(w).name,phases[i])
  if(i)assert.equal(phaseFor(w-1).name,phases[i-1])
 }
 const [a,b]=[0,100].map(n=>start(n))
 const spawn=(game,w)=>{
  game.wave=w
  const m=game.spawn(game.teams[0],1)
  return [m.max,m.dmg,m.experience,m.bounty]
 }
 for(const w of [1,13,23,30,31,60,75,100])assert.deepEqual(spawn(a,w),spawn(b,w))
 const before=spawn(a,71),after=spawn(a,101)
 assert.ok(after[0]>before[0]&&after[1]>before[1])
})
