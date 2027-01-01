import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,tick,throttle,standings,flightSpeed,finalScores} from '../app/games/galaxy/engine.mjs'
import {achievementPoints,scoreAt,showStep} from '../app/public/galaxy/results.js'
import {createGame,view} from '../app/games/galaxy/index.mjs'
import {upgradeHintText} from '../app/public/galaxy/feedback.js'
import {recordRanks} from '../app/games/galaxy/race.mjs'
import {score,playStep} from '../app/public/galaxy/score.js'
import {attacks,catchup,levels,sabotageTarget,finaleDuration,seekerKind} from '../app/public/galaxy/rules.js'
import {alongside,animateGhosts,edgeMarkers,cameraOffset,animateArrows,interpolateBots,rankLayout,rankAt} from '../app/public/galaxy/render.js'
import {EventEmitter} from 'node:events'
import {PartySeries} from '../app/series.mjs'

const roster=Array.from({length:12},(_,i)=>({id:'id'+i,name:'Test '+i,ship:i%3}))
function match(options={},n=2){
  const g=createMatch(roster.slice(0,n),options,29)
  g.time=0
  return g
}
// Sample the centre of every interval of the seeded sabotage roll.
function attackSeed(kind){
  const desired=(kind+.5)/attacks.length
  return Math.round(((desired-1013904223/2**32+1)%1)*2**32/1664525)
}
function run(g,frames){for(let i=0;i<frames;i++)tick(g)}
test('Survival Phantom follows the corridor, falls back below 30% and checks jump landings',()=>{
  function fly({mode='survival',bot=1,hp=22,bullet=false,ship=1}={}){
    const g=match({mode})
    const p=g.players[ship]
    // This seeded decision attempts a jump. No wave or loot interferes.
    Object.assign(p,{bot,hp,brain:1,wave:20,y:180,gap:100})
    if(bullet)p.bullets.push({id:++p.uid,x:p.x,y:100,t:0,vx:0,vy:0})
    if(bot<0)p.actions.special=true
    tick(g)
    return p
  }
  const cautious=fly({bullet:true})
  assert.ok(Math.abs(cautious.aimX-100)<=22)
  assert.equal(cautious.aimY,230)
  assert.equal(cautious.special,0)
  const clear=fly({hp:23})
  assert.equal(clear.aimY,156)
  assert.equal(clear.special,4.5)
  assert.equal(fly({bot:-1,bullet:true}).special,4.5)
  assert.equal(fly({mode:'score'}).aimY,262)
  assert.equal(fly({mode:'score',bullet:true}).special,4.5)
  assert.equal(fly({ship:0}).aimY,156)
})
test('eleven unique 500-point awards compare final statistics, keeping the original first kill',()=>{
  const g=match({},11)
  const [a,b,c,d,e,f,h,i,j,k,l]=g.players
  a.kills=1;b.groundKills=1;c.loot=2
  tick(g)
  b.kills=20;c.groundKills=3;d.loot=4
  b.sabotagesTaken=2;e.lastTicks=125;f.hitsTaken=5
  h.deaths.push(120,320)
  i.shotsFired=10;i.shotsHit=7;j.shotsFired=100;j.shotsHit=69;j.longestGap=213
  k.inputs=9;a.bot=0;a.inputs=100;l.novaBest=7
  const rows=finalScores(g)
  assert.deepEqual(g.awards.map(a=>[a.id,a.slot]),[
    ['first',0],['ground',2],['loot',3],['accuracy',7],['gap',8],['nova',10],
    ['sabotage',1],['last',4],['hits',5],['deaths',6],['inputs',9]
  ])
  assert.equal(g.awards[3].result,'70,00 % (7/10)')
  assert.equal(g.awards[4].result,'3,55 s')
  assert.ok(rows.every(p=>p.bonus===500&&p.score===p.base+500))
  assert.deepEqual(finalScores(g),rows)
})
test('unplayed categories, tied records and simultaneous first kills do not pay out',()=>{
  const g=match({},3),[a,b,c]=g.players
  assert.deepEqual(finalScores(g).map(p=>p.bonus),[0,0,0])
  a.kills=b.kills=1
  tick(g)
  c.kills=2;c.loot=a.loot=5
  a.shotsHit=2;a.shotsFired=6;b.shotsHit=1;b.shotsFired=3
  tick(g)
  finalScores(g)
  assert.deepEqual(g.awards,[])
})
test('each payout reorders the board without feeding back into the original standings',()=>{
  const g=match({},3),[a,b,c]=g.players
  a.score=800;b.score=600;c.score=50
  c.kills=1
  tick(g)
  b.groundKills=1
  const rows=finalScores(g)
  assert.deepEqual(rows.map(p=>p.score),[1100,1050,800])
  for(const [paid,order] of [[0,[0,1,2]],[1,[0,1,2]],[2,[1,0,2]],[3,[1,2,0]]]){
    assert.deepEqual(scoreAt(rows,'score',g.awards,paid).map(p=>p.slot),order)
  }
  assert.deepEqual(scoreAt(rows,'team',g.awards,2).map(p=>p.rank),[1,1,2])
  assert.deepEqual(scoreAt(rows,'boss',g.awards,2).map(p=>p.slot),[1,0,2])
  assert.deepEqual(scoreAt(rows.map(p=>({...p,lives:3-p.slot})),'survival',g.awards,2).map(p=>p.slot),[0,1,2])
  assert.equal(standings(g)[0].score,800)
})
test('one skill bonus for the leader, a second earned bonus for the trailing pilot and all titles retained',()=>{
  const g=match({},3),[a,b,c]=g.players
  Object.assign(a,{score:2000,groundKills:12,hitsTaken:7})
  b.score=1000
  Object.assign(c,{score:500,longestCritical:90,earlyHits:4,inputs:250})
  const rows=finalScores(g)
  assert.deepEqual(g.awards.map(a=>[a.id,a.points,a.catchup]),[
    ['ground',500,false],['survivor',500,false],['hits',0,false],['inputs',500,true],['unlucky',0,false]
  ])
  assert.deepEqual(rows.map(p=>[p.slot,p.bonus]),[[0,500],[2,1000],[1,0]])
  assert.deepEqual(scoreAt(rows,'score',g.awards,2),scoreAt(rows,'score',g.awards,3))
  assert.deepEqual(scoreAt(rows,'score',g.awards,4),rows)
  c.score=501
  assert.equal(finalScores(g).find(p=>p.slot===2).bonus,500)
  c.earlyHits=c.inputs=0;c.score=0
  assert.equal(finalScores(g).find(p=>p.slot===2).bonus,500)
})
test('duration scales each award by completed seconds, with a two-minute floor',()=>{
  for(const [seconds,expected] of [[-3,500],[0,500],[60,500],[120,500],[120.99,500],[121,504],
    [150,625],[299.99999999,1250],[300,1250],[600,2500],[1200,5000],[3600,15000],[5400,22500]]){
    assert.equal(achievementPoints(seconds),expected)
  }
})
test('early stops use actual play time for bonuses, thresholds and score reveals',()=>{
  for(const mode of ['score','sabotage','boss']){
    const g=match({minutes:60,mode},3),[leader,mid,rear]=g.players
    leader.score=20000;mid.score=10000
    Object.assign(rear,{groundKills:2,loot:4,novaBest:3,earlyHits:1})
    g.time=600
    for(const [gap,count] of [[2499,1],[2500,2],[4999,2],[5000,3]]){
      rear.score=mid.score-gap
      const rows=finalScores(g)
      assert.equal(rows.find(p=>p.slot===2).bonus,count*2500)
      assert.equal(g.awards.filter(a=>a.catchup).length,count-1)
      assert.deepEqual(scoreAt(rows,mode,g.awards,4),rows)
      assert.equal(scoreAt(rows,mode,g.awards,1).find(p=>p.slot===2).score,rear.score+2500)
    }
  }
})
test('scaled team awards use team totals and Survival uses reserve deficits',()=>{
  const g=match({mode:'team',minutes:20},4),[a,b,c,d]=g.players
  g.time=1200
  a.score=15000;c.score=10000;b.score=5000
  Object.assign(d,{groundKills:1,loot:2,novaBest:1})
  const rows=finalScores(g)
  assert.equal(rows.find(p=>p.slot===3).bonus,15000)
  assert.equal(rows.find(p=>p.slot===1).value,20000)
  g.mode='survival'
  g.time=60
  d.deaths.push(120,240)
  const last=finalScores(g).at(-1)
  assert.equal(last.bonus,1500)
  assert.equal(last.value,1)
  assert.equal(last.rank,4)
})
test('up to three earned titles pay 500 each in short games, using the original median throughout the reveal',()=>{
  const g=match({},3),[leader,mid,rear]=g.players
  leader.score=5000;mid.score=3000
  Object.assign(rear,{groundKills:10,loot:4,novaBest:3,earlyHits:1})
  for(const [gap,bonus] of [[499,500],[500,1000],[999,1000],[1000,1500],[3000,1500]]){
    rear.score=mid.score-gap
    const rows=finalScores(g)
    assert.equal(rows.find(p=>p.slot===2).bonus,bonus)
    assert.equal(g.awards.length,4)
    assert.equal(g.awards.filter(a=>a.catchup).length,bonus/500-1)
    for(let i=0;i<=4;i++){
      const step=scoreAt(rows,g.mode,g.awards,i).find(p=>p.slot===2)
      assert.equal(step.score,rear.score+Math.min(i*500,bonus))
    }
  }
  assert.deepEqual(g.awards.map(a=>[a.points,a.catchup]),[[500,false],[500,true],[500,true],[0,false]])
})
test('eligibility follows the original median and mode, independent of unequal team sizes',()=>{
  const g=match({},4),[a,b,c,d]=g.players
  a.score=1000;b.score=900;c.score=500;d.score=200
  d.groundKills=1;d.inputs=3
  const bonus=mode=>{g.mode=mode;return finalScores(g).find(p=>p.slot===3).bonus}
  assert.equal(bonus('score'),1000)
  d.score=201
  assert.equal(bonus('score'),500)
  a.bosses=b.bosses=c.bosses=1
  assert.equal(bonus('boss'),1000)
  d.bosses=1
  assert.equal(bonus('boss'),500)
  d.score=200
  assert.equal(bonus('boss'),1000)
  d.deaths=[]
  assert.equal(bonus('survival'),500)
  d.deaths.push(120)
  assert.equal(bonus('survival'),1000)
  b.team=0
  d.score=1400
  assert.equal(bonus('team'),1000)
  d.score++
  assert.equal(bonus('team'),500)
  d.loot=2
  d.score=400
  assert.equal(bonus('team'),1500)
  a.bosses=b.bosses=c.bosses=3
  assert.equal(bonus('boss'),1500)
  d.deaths.push(480)
  assert.equal(bonus('survival'),1500)
})
test('Pechvogel starts after respawn protection and counts at most one hit per return',()=>{
  const g=match(),[p]=g.players
  p.wave=20;p.sites=[]
  const hit=()=>{p.bullets.push({x:p.x,y:p.y,vx:0,vy:0,t:0});tick(g)}
  hit()
  assert.equal(p.earlyHits,0)
  p.dead=.01;tick(g);hit()
  assert.equal(p.earlyHits,0)
  while(p.safe>0)tick(g)
  hit();run(g,35);hit()
  assert.equal(p.earlyHits,1)
  p.dead=.01;tick(g)
  run(g,230);hit()
  assert.equal(p.earlyHits,1)
  p.dead=.01;tick(g)
  run(g,110);hit()
  assert.equal(p.earlyHits,2)
  finalScores(g)
  assert.equal(g.awards.find(a=>a.id==='unlucky').result,'2')
})
test('Überlebenskünstler tracks the longest uninterrupted critical flight by hull, excluding pauses',()=>{
  const g=match({},3),[a,b,c]=g.players
  for(const p of g.players){p.wave=20;p.sites=[]}
  a.hp=15;b.hp=11;c.hp=22
  run(g,60)
  assert.deepEqual(g.players.map(p=>p.longestCritical),[0,60,0])
  b.startIn=.5
  run(g,29)
  assert.equal(b.longestCritical,60)
  b.items.push({type:'repair',x:b.x,y:b.y})
  tick(g)
  assert.equal(b.criticalTicks,0)
  b.hp=11;c.hp=21
  run(g,30)
  assert.equal(b.longestCritical,60)
  b.bullets.push({x:b.x,y:b.y,vx:0,vy:0,t:0})
  tick(g)
  assert.equal(b.criticalTicks,0)
  finalScores(g)
  assert.equal(g.awards.find(a=>a.id==='survivor').result,'1,00 s')
  assert.equal(g.awards.find(a=>a.id==='survivor').slot,b.slot)
})
test('time at the back is cumulative and ignores an all-way tie',()=>{
  const g=match({},3),[a,b,c]=g.players
  run(g,5)
  a.score=50;run(g,7)
  b.score=100;run(g,3)
  c.score=200;run(g,4)
  assert.deepEqual([a.lastTicks,b.lastTicks,c.lastTicks],[4,7,10])
  finalScores(g)
  assert.equal(g.awards.find(a=>a.id==='last').slot,2)
})
test('only accepted damage counts and the interval needs two hits in the same life',()=>{
  const g=match(),[p]=g.players
  p.wave=20
  const hit=()=>{p.bullets.push({x:p.x,y:p.y,vx:0,vy:0,t:0});tick(g)}
  hit();hit()
  assert.equal(p.hitsTaken,1)
  assert.equal(p.longestGap,0)
  run(g,58);hit()
  assert.equal(p.longestGap,60)
  p.hp=1;run(g,35);hit()
  assert.equal(p.deaths.length,1)
  run(g,300);hit()
  assert.equal(p.hitsTaken,4)
  assert.equal(p.longestGap,60)
})
test('capsules visit every slot in order and activation on MAX leaves the selection intact',()=>{
  const g=match({catchup:0},1),[p]=g.players
  p.up=[3,4,3,2,3];p.nova=5
  const cell=()=>{p.items.push({type:'cell',x:p.x,y:p.y});tick(g)}
  for(const slot of [0,1,2,3,4,5,0,1,2]){
    cell()
    assert.equal(view(p).cursor,slot)
    assert.equal(p.hint.slot,slot)
    if(slot===3)continue
    assert.match(upgradeHintText(view(p)),/ · MAX$/)
    p.actions.upgrade=true;tick(g)
    assert.equal(p.cursor,slot)
    assert.deepEqual(view(p).up,[3,4,3,2,3,5])
    assert.ok(!p.fx.some(f=>f.type==='installed'))
  }
  cell()
  assert.equal(p.cursor,3)
  assert.equal(upgradeHintText(view(p)),'DROHNE 3/3')
  p.actions.upgrade=true;tick(g)
  assert.equal(p.cursor,-1)
  assert.ok(p.fx.some(f=>f.type==='installed'&&f.slot===3))
  assert.equal(p.score,1000)
  for(let i=0;i<6;i++){
    cell()
    assert.deepEqual([p.score,p.cursor,p.hint.points],[1000+250*(i+1),i,250])
    assert.equal(upgradeHintText(view(p)),'VOLLAUSBAU +250')
  }
  p.actions.nova=true;tick(g)
  assert.deepEqual([p.cursor,view(p).up[5],p.nova],[5,4,4])
  p.actions.upgrade=true;tick(g)
  assert.equal(view(p).up[5],5)
  assert.equal(p.cursor,-1)
})
test('filling the selected system through another pickup never moves the marker',()=>{
  const g=match({catchup:0},1),[p]=g.players
  for(const [slot,item] of [[5,{type:'nova'}],[0,{type:'salvage',slot:0,left:8}]]){
    p.up[0]=2;p.nova=4;p.cursor=slot
    p.items.push({...item,x:p.x,y:p.y})
    tick(g)
    assert.equal(p.cursor,slot)
    assert.equal(view(p).up[slot],slot===5?5:3)
    p.actions.upgrade=true;tick(g)
    assert.equal(p.cursor,slot)
    p.items.push({type:'cell',x:p.x,y:p.y})
    tick(g)
    assert.equal(p.cursor,(slot+1)%6)
  }
})
test('salvage is personal and expires harmlessly eight active seconds after respawn',()=>{
  for(const difficulty of [0,1,2,3]){
    const g=match({difficulty,respawn:2}),[p,q]=g.players
    p.wave=q.wave=20
    p.sites=[];p.ground=[] // isolate salvage from automatic ground kills
    p.up=[3,4,3,3,3];p.nova=5;p.x=26;p.y=32;p.hp=1
    p.bullets.push({x:p.x,y:p.y,vx:0,vy:0,t:0})
    tick(g)
    const sum=()=>p.up.reduce((a,b)=>a+b)
    const kept=difficulty===3?8:10
    assert.deepEqual([sum(),p.nova,p.items.length,q.items.length],[kept,2,3,0])
    while(p.dead)tick(g)
    assert.ok(p.items.every(i=>i.type==='salvage'&&i.left===8))
    const [first]=p.items
    p.x=first.x;p.y=first.y
    tick(g)
    assert.equal(sum(),kept+1)
    assert.ok(p.hint.recovered)
    run(g,478)
    assert.equal(p.items.length,2)
    tick(g)
    assert.equal(p.items.length,0)
    assert.equal(p.fx.filter(f=>f.type==='boom').length,2)
    assert.deepEqual([p.hp,p.score,p.loot],[100,0,0])
  }
})
test('speed tiers affect combat awards only in point modes',()=>{
  for(const mode of ['score','team','survival','boss','sabotage']){
    for(const [y,bonus] of [[141,0],[140,5],[61,5],[60,10]]){
      const g=match({mode,catchup:0}),[p]=g.players
      p.y=y;p.wave=20
      p.enemies.push({type:'dart',x:200,y:90,hp:0,max:5,w:10,h:10})
      p.items.push({type:'cash',x:p.x,y})
      tick(g)
      assert.equal(p.score,450+(['score','team'].includes(mode)?bonus:0),mode+' '+y)
    }
  }
})
test('scrap changes lanes, hits for 12 and vanishes on expiry',()=>{
  const g=match(),[p,q]=g.players
  p.wave=q.wave=20
  p.attack=100;p.seed=attackSeed(9);p.actions={sabotage:true,target:q.id}
  run(g,61)
  assert.equal(q.effect,9)
  const b=q.bullets[0],vx=b.vx
  assert.equal(view(q).bullets[0][1],2)
  run(g,10)
  assert.notEqual(b.vx,vx)
  b.x=q.x;b.y=q.y
  tick(g)
  assert.equal(q.hp,63)
  run(g,589)
  assert.equal(q.effect,-1)
  assert.ok(!q.bullets.some(a=>a.type===2))
})
test('misfire only varies primary cadence, including when a later seat fires first',()=>{
  const g=match(),[q,p]=g.players
  p.wave=q.wave=20
  p.attack=100;p.seed=attackSeed(10);p.actions={sabotage:true,target:q.id}
  run(g,60)
  q.up[2]=1;q.keys.fire=true
  const intervals=[new Set(),new Set()],last=[]
  for(let i=0;i<180;i++){
    const id=q.uid
    tick(g)
    assert.equal(q.effect,10)
    for(const j of [0,1])if(q.shots.some(s=>s.id>id&&Number(s.vy>0)===j)){
      if(last[j]!=null)intervals[j].add(i-last[j])
      last[j]=i
    }
  }
  assert.ok(intervals[0].size>2)
  assert.equal(intervals[1].size,1)
  q.actions.special=true;tick(g)
  assert.ok(q.special>0)
})
test('catch-up targets require sustained deficit and grant a weapon level only on destruction',()=>{
  for(const catchup of [0,1,2,3]){
    const g=match({catchup},3),[a,b,c]=g.players
    for(const p of g.players)p.wave=20
    a.score=b.score=5000
    run(g,719)
    assert.ok(!g.players.some(p=>p.enemies.some(e=>e.bonus)))
    tick(g)
    assert.ok(!a.enemies.length&&!b.enemies.length)
    const target=c.enemies.find(e=>e.bonus==='weapon')
    assert.equal(!!target,!!(catchup&1))
    if(!target)continue
    assert.equal(c.up[1],0)
    run(g,30)
    c.actions.nova=true;tick(g)
    assert.equal(c.up[1],1)
    assert.ok(c.hint.weapon)
    c.up[1]=4
    run(g,690)
    c.enemies.find(e=>e.bonus==='weapon').hp=0
    tick(g)
    assert.equal(c.up[2],1)
  }
})
test('two final bonus targets, short incoming attacks only and no timed finale in Survival',()=>{
  for(const mode of ['score','survival']){
    const g=match({mode,minutes:1,catchup:0}),[a,b]=g.players
    a.wave=b.wave=20
    for(const time of [45,51]){
      g.time=time;tick(g)
      const drone=a.enemies.find(e=>e.bonus==='bonus')
      assert.equal(!!drone,mode==='score')
      if(drone){drone.hp=0;tick(g)}
    }
    assert.equal(a.score,mode==='score'?440:0)
    g.time=54;a.attack=100;a.seed=attackSeed(9);a.actions={sabotage:true,target:b.id}
    run(g,61)
    assert.equal(b.alert.kind,mode==='score'?6:9)
    g.time=59;b.attack=100;b.actions={sabotage:true,target:a.id}
    tick(g)
    assert.equal(b.attack,mode==='score'?100:0)
  }
})
test('slot two upgrades the three fixed primary salvos from 1/5 through 5/5',()=>{
  const g=match({catchup:0},3)
  const counts=[[2,2,3,4,4],[2,2,2,3,3],[3,5,5,7,9]]
  for(const p of g.players){p.wave=20;p.keys.fire=true}
  for(let level=1;level<=5;level++){
    if(level>1){
      for(const p of g.players){
        p.keys.fire=false
        for(let i=0;i<2;i++)p.items.push({type:'cell',x:p.x,y:p.y})
      }
      tick(g)
      for(const p of g.players){
        assert.equal(p.cursor,1)
        p.actions.upgrade=true
        p.keys.fire=true;p.shots=[];p.cd=0
      }
    }
    tick(g)
    for(const p of g.players){
      const w=view(p)
      assert.equal(w.weapon,p.ship)
      assert.equal(w.up[1]+1,level)
      assert.equal(w.cursor,-1)
      const count=counts[p.ship][level-1]
      assert.equal(p.shots.length,count)
      assert.equal(new Set(p.shots.map(b=>b.x)).size,count)
      assert.ok(p.shots.every(b=>b.kind===p.ship&&b.tier===level-1))
      assert.ok(w.shots.every(b=>level===1?b.length===4:b.length===6&&b[5]===level-1))
      const total=p.shots.reduce((sum,b)=>sum+b.power,0)
      assert.ok(Math.abs(total-[2,2.7,3.75][p.ship]*(1+.35*(level-1)))<1e-8)
      assert.equal(w.fx.filter(f=>f.type==='maximum').length,level===5?1:0)
      assert.equal(w.muzzle,1)
    }
  }
  for(const p of g.players){p.cursor=1;p.actions.upgrade=true}
  tick(g)
  for(const p of g.players){
    assert.equal(view(p).fx.filter(f=>f.type==='maximum').length,1)
    assert.equal(p.cursor,1)
    assert.equal(p.up[1],4)
    p.items.push({type:'cell',x:p.x,y:p.y})
  }
  tick(g)
  assert.ok(g.players.every(p=>p.cursor===2))
})
test('upgraded laser tails hit crossing targets once and keep their original tier after a downgrade',()=>{
  const g=match(),p=g.players[1]
  p.wave=20;p.sites=[];p.up[1]=4;p.actions.fire=true
  run(g,9)
  const laser=p.shots[0]
  assert.equal(laser.beam,48)
  p.up[1]=0
  const e={id:++p.uid,type:'dart',x:laser.x-5,y:laser.y+22,w:2,h:2,hp:10,max:10,vx:0,vy:-44,age:0,cd:99}
  p.enemies.push(e)
  run(g,3)
  assert.equal(e.hp,10-laser.power)
  assert.equal(p.shotsHit,1)
  assert.equal(view(p).shots[0][5],4)
})
test('all fifteen primary volleys deal their full damage once to a broad target',()=>{
  for(let tier=0;tier<5;tier++){
    const g=match({},3)
    for(const p of g.players){
      p.wave=20;p.sites=[];p.up[1]=tier;p.actions.fire=true
      p.enemies.push({id:++p.uid,type:'heavy',x:p.x,y:174,w:102,h:12,hp:100,max:100,age:0,vx:0,vy:-44,cd:99})
    }
    run(g,48)
    for(const p of g.players){
      const damage=100-p.enemies[0].hp
      assert.ok(Math.abs(damage-[2,2.7,3.75][p.ship]*(1+.35*tier))<1e-8)
      assert.equal(p.shotsHit,p.shotsFired)
    }
  }
})
test('full power leaves drones, rear guns and the manual special unchanged',()=>{
  const g=match({},3)
  for(const p of g.players){
    p.wave=20;p.up=[0,4,2,2,0,0];p.actions={fire:true,special:true}
  }
  tick(g)
  for(const p of g.players){
    const shots=view(p).shots
    assert.equal(shots.filter(s=>s.length===4).length,4)
    assert.equal(shots.filter(s=>s.length===5).length,p.ship===1?3:9)
    assert.equal(shots.filter(s=>s.length===6).length,[4,3,9][p.ship])
  }
})
test('theft and death change upgrade levels without transferring another ship’s weapon',()=>{
  for(const level of [3,4]){
    const g=match({},3),[,phantom,titan]=g.players
    phantom.up[1]=level;titan.up[1]=4
    phantom.seed=attackSeed(4);phantom.attack=100
    phantom.actions={sabotage:true,target:titan.id}
    run(g,61)
    assert.equal(view(titan).theft,'Streufeuer -1')
    assert.equal(view(phantom).fx.some(f=>f.type==='maximum'),level===3)
    assert.deepEqual([phantom.up[1],titan.up[1]],[4,3])
    for(const p of [phantom,titan]){
      p.hp=1
      p.bullets.push({x:p.x,y:p.y,vx:0,vy:0,t:0})
    }
    tick(g)
    assert.deepEqual([phantom.up[1],titan.up[1]],[3,2])
    assert.deepEqual([view(phantom).weapon,view(titan).weapon],[1,2])
  }
})
test('one piercing projectile may hit several targets but earns only one accuracy hit',()=>{
  const g=match(),[,p]=g.players
  p.wave=20;p.keys.fire=true;p.sites=[]
  for(const [id,y] of [[1,270],[2,270],[3,248]]){
    p.enemies.push({id,x:p.x-4,y,hp:3,max:3,type:'dart',w:2,h:4,age:0,vx:0,vy:0,cd:10})
  }
  tick(g)
  p.keys.fire=false
  run(g,4)
  assert.ok(p.enemies.every(e=>e.hp<3))
  assert.equal(p.shotsFired,2)
  assert.equal(p.shotsHit,1)
  p.actions.nova=true;tick(g)
  assert.equal(p.shotsFired,2)
  assert.equal(p.shotsHit,1)
})
test('Nova-Blitz counts direct kills per pulse, excluding boss cleanup and prior wrecks',()=>{
  const g=match(),[p,q]=g.players
  p.wave=20;p.nova=4;p.sites=[];p.ground=[]
  const foe=(type,hp)=>({id:++p.uid,type,x:125,y:82,vx:0,vy:0,w:8,h:8,hp,max:hp,age:0,cd:5})
  const pulse=(...enemies)=>{
    p.enemies=enemies
    p.actions.nova=true
    tick(g)
  }
  p.boss=2
  pulse(foe('core',28),foe('pod',35),foe('dart',1),foe('dart',0),foe('wall',1),foe('heavy',29))
  assert.equal(p.novaBest,2)
  pulse(foe('dart',3))
  assert.equal(p.novaBest,2)
  pulse(foe('dart',3),foe('dart',5),foe('heavy',28))
  assert.equal(p.novaBest,3)
  q.novaBest=2
  finalScores(g)
  assert.equal(g.awards.find(a=>a.id==='nova').result,'3')
  q.novaBest=3
  finalScores(g)
  assert.ok(!g.awards.some(a=>a.id==='nova'))
})
test('highscore shows every unboosted rank before the shared bonus phase',()=>{
  const awards=[{points:500},{points:0}]
  assert.equal(showStep(3,awards,0).from,0)
  assert.equal(showStep(3,awards,60000).paid,0)
  assert.equal(showStep(3,awards,60000,2).paid,2)
  assert.equal(showStep(3,awards,60000,2).done,false)
  assert.equal(showStep(3,awards,60000,3).done,true)
})
test('AI eases into a turn, visual interpolation preserves real distances and snaps on jumps',()=>{
  const g=match(),[p,q]=g.players
  p.bot=1;p.x=90;p.y=262;p.wave=20;p.think=1;p.aimX=390;p.aimY=262
  q.keys={right:true}
  const old=standings(g)
  tick(g)
  const dx=p.x-90
  assert.ok(dx>0&&dx<1)
  run(g,3)
  const rows=standings(g)
  const half=interpolateBots(old,rows,.5)
  assert.equal(half[0].x,(rows[0].x+90)/2)
  assert.equal(half[0].distance,rows[0].distance)
  assert.equal(half[1],rows[1])
  const pos=p.x;p.aimX=20
  tick(g)
  assert.ok(p.x>pos)
  run(g,10)
  assert.ok(p.x<pos)
  for(const extra of [{sector:1},{dead:1},{y:100}]){
    const next={...rows[0],...extra}
    assert.equal(interpolateBots(old,[next],.5)[0],next)
  }
})
test('identical formations, independent distance, lack of friendly fire',()=>{
  const g=match(),[p,q]=g.players
  assert.deepEqual([throttle(18),throttle(180),throttle(342)],[1.2,1,.8])
  tick(g)
  assert.deepEqual(p.enemies,q.enemies)
  p.keys={fire:true,up:true}
  run(g,80)
  assert.ok(p.shots.length>0)
  assert.equal(q.shots.length,0)
  assert.ok(p.distance>q.distance)
  assert.equal(q.hp,75)
})
test('fatal terrain pauses only its own instance, reduces equipment and permits repeated respawns',()=>{
  const g=match({mode:'survival',respawn:2}),[p,q]=g.players
  p.up=[1,2,1,1,1,0]
  p.enemies.push({type:'wall',x:p.x,y:p.y,hp:3,w:20,h:20,age:0,vy:0,vx:0,cd:0})
  tick(g)
  assert.equal(p.dead,2)
  const before=p.distance
  run(g,110)
  assert.equal(p.distance,before)
  assert.equal(p.up.reduce((a,b)=>a+b),4)
  assert.equal(standings(g)[0].id,q.id)
  run(g,20)
  assert.equal(p.hp,100)
  assert.ok(p.distance>before)
})
test('rankings respect ties, team totals, boss kills and survival lives',()=>{
  const g=match({},4)
  g.players.forEach((p,i)=>{p.score=[5,5,0,1][i];p.bosses=i;p.distance=3-i})
  assert.deepEqual(standings(g).map(a=>a.rank),[1,1,3,4])
  g.mode='team'
  assert.deepEqual(standings(g).map(a=>[a.team,a.rank]),[[1,1],[1,1],[0,2],[0,2]])
  g.mode='boss';assert.equal(standings(g)[0].id,'id3')
  g.mode='survival';assert.equal(standings(g)[0].id,'id0')
})
test('rank-weighted sabotage respects ties, manual targeting, teams and graduated charging',()=>{
  const g=match({catchup:2},4),[a,b,c,d]=g.players
  g.players.forEach((p,i)=>{p.score=(4-i)*100})
  tick(g)
  assert.ok(a.attack<b.attack&&b.attack<c.attack&&c.attack<d.attack)
  const counts=[0,0,0,0]
  for(let i=0;i<1000;i++)counts[sabotageTarget(g.players,(i+.5)/1000).slot]++
  assert.deepEqual(counts,[400,300,200,100])
  b.score=a.score
  tick(g)
  assert.equal(a.rank,b.rank)
  d.attack=100;d.actions={sabotage:true,target:c.id}
  tick(g)
  assert.equal(c.pending.from,d.name)
  assert.equal(a.notice,'')
  g.mode='team'
  a.attack=100;a.actions={sabotage:true,target:c.id}
  tick(g)
  assert.equal(a.attack,100)
})
test('arrows follow the camera while captions keep their horizontal slots',()=>{
  const [pilot,a,b]=standings(match({},3))
  a.distance=pilot.distance+30
  b.distance=pilot.distance+10
  a.x=80;b.x=180
  for(const [x,dx] of [[15,12],[232,0],[449,-12]]){
    pilot.x=x
    assert.equal(cameraOffset(x),dx)
    const markers=edgeMarkers([pilot,a,b],pilot,false)
    assert.equal(markers.length,2)
    for(const m of markers)assert.equal(m.pin,m.a.x+dx)
    assert.deepEqual(markers.map(m=>m.a),[a,b])
    assert.ok(markers[0].x+markers[0].width<markers[1].x)
  }
})
test('only touching arrows move, centered and independent on each flight edge',()=>{
  const [pilot,a,b,c,d,e]=standings(match({},6))
  const rows=[pilot,b,a,c,e,d]
  pilot.distance=200
  Object.assign(a,{distance:230,x:120})
  Object.assign(b,{distance:210,x:120})
  Object.assign(c,{distance:220,x:300})
  Object.assign(d,{distance:190,x:120})
  Object.assign(e,{distance:180,x:300})
  const markers=edgeMarkers(rows,pilot,false)
  assert.deepEqual(markers.map(m=>m.a.slot),[1,2,3,4,5])
  assert.deepEqual(markers.map(m=>m.pin),[116,124,300,120,300])
  assert.deepEqual(markers.map(m=>m.ahead),[true,true,true,false,false])
})
test('arrows ease through crossings by pilot, independent of caption swaps and refresh rate',()=>{
  const [pilot,a,b]=standings(match({},3))
  const sample=hz=>{
    const motion={}
    Object.assign(a,{distance:10,x:100})
    Object.assign(b,{distance:20,x:100})
    const frame=time=>{
      const markers=edgeMarkers([pilot,a,b],pilot,false,motion.pilots)
      const moving=animateArrows(motion,markers,time)
      return {moving,pin:markers.find(m=>m.a===a).pin}
    }
    assert.deepEqual(frame(0),{moving:false,pin:96})
    a.x=105;b.x=95;a.distance=30
    let mid
    for(let i=1;i<=hz/10;i++){
      const {pin,moving}=frame(1000*i/hz)
      assert.ok(moving&&pin>96&&pin<105)
      if(i===1)assert.ok(pin<100)
      mid=pin
    }
    a.x=b.x=100
    frame(150)
    frame(300)
    assert.deepEqual(frame(400),{moving:false,pin:104})
    return mid
  }
  const reference=sample(30)
  assert.ok(Math.abs(sample(60)-reference)<1e-8)
  assert.ok(Math.abs(sample(120)-reference)<1e-8)
})
test('new arrows, edge changes and resumed frames start at the current position',()=>{
  const motion={}
  const frame=(now,pin,ahead)=>{
    const m={a:{slot:2},pin,ahead}
    animateArrows(motion,[m],now)
    return m.pin
  }
  assert.equal(frame(0,40,true),40)
  assert.equal(frame(16,310,false),310)
  assert.equal(frame(1000,90,false),90)
  animateArrows(motion,[],1010)
  assert.equal(frame(1020,220,false),220)
})
test('opposite edges fade independently and reverse smoothly even with eleven simultaneous passes',()=>{
  const rows=standings(match({},12)),[pilot,...others]=rows,motion={}
  pilot.distance=100
  function frame(now,gap){
    for(const a of others)a.distance=pilot.distance+gap
    const markers=edgeMarkers(rows,pilot,false,motion.pilots,{elapsed:motion.time==null?null:now-motion.time})
    const moving=animateArrows(motion,markers,now)
    const alpha=[]
    for(const ahead of [true,false]){
      const group=markers.filter(m=>m.ahead===ahead)
      alpha.push(group[0]?.alpha??0)
      for(const [i,m] of group.entries()){
        assert.equal(m.alpha,group[0].alpha)
        assert.ok(m.x>=0&&m.x+m.width<=464)
        assert.equal(m.live,ahead?gap>0:gap<0)
        if(i)assert.ok(group[i-1].x+group[i-1].width<m.x)
      }
    }
    return [...alpha,moving]
  }
  assert.deepEqual(frame(0,4),[1,0,false])
  assert.deepEqual(frame(50,-1),[1,0,true])
  const [outgoing,incoming]=frame(125,-2)
  assert.ok(outgoing<1&&outgoing>.5)
  assert.equal(incoming,.5)
  assert.deepEqual(frame(125,1),[outgoing,incoming,true])
  const [back,leaving]=frame(140,1)
  assert.ok(back>outgoing&&leaving<incoming)
  assert.deepEqual(frame(400,1),[1,0,false])
  assert.deepEqual(frame(420,0),[1,0,true])
  assert.deepEqual(frame(550,0),[.5,0,true])
  assert.deepEqual(frame(700,0),[0,0,false])
  assert.equal(motion.pilots.size,0)
  assert.deepEqual(frame(720,-3),[0,0,true])
  assert.deepEqual(frame(870,-5),[0,1,false])
})
test('a brief split across a metre boundary keeps the ghost without flickering arrows',()=>{
  const rows=standings(match()),[pilot,rival]=rows,ghostMotion={}
  const frame=(now,distance)=>{
    pilot.distance=distance
    rival.distance=distance+.3
    animateGhosts(ghostMotion,rows,pilot,now)
    return edgeMarkers(rows,pilot,false,null,{now,ghostMotion}).length
  }
  assert.equal(frame(0,30.5),0)
  assert.equal(frame(33,31.8),0)
  assert.equal(frame(66,33.2),0)
  assert.equal(frame(99,34.9),0)
  assert.equal(frame(200,40.8),1)
})
test('equal HUD metres show living rivals in the same sector instead of border arrows',()=>{
  const [pilot,rival]=standings(match())
  pilot.distance=712.5
  for(const bot of [-1,1]){
    rival.bot=bot
    for(const distance of [712,712.5,712.99]){
      rival.distance=distance
      assert.ok(alongside(rival,pilot))
      assert.deepEqual(edgeMarkers([pilot,rival],pilot,false),[])
    }
    for(const distance of [711.99,713]){
      rival.distance=distance
      assert.ok(!alongside(rival,pilot))
      assert.equal(edgeMarkers([pilot,rival],pilot,false)[0].ahead,distance>pilot.distance)
    }
  }
  rival.distance=pilot.distance
  assert.ok(!alongside(pilot,pilot))
  for(const patch of [{stage:1},{sector:10},{dead:1}])assert.ok(!alongside({...rival,...patch},pilot))
  assert.ok(!alongside(rival,{...pilot,dead:1}))
})
test('ghosts ease through brief ties, reverse from current opacity and clear on discontinuities',()=>{
  const rows=standings(match({},3)),[pilot,a,b]=rows
  const motion={}
  const frame=ms=>animateGhosts(motion,rows,pilot,ms)
  const alpha=p=>motion.pilots.get(p.slot)?.alpha??0
  b.distance=2
  assert.ok(frame(0))
  assert.equal(alpha(a),0)
  a.distance=1
  frame(75)
  assert.equal(alpha(a),.5)
  assert.equal(alpha(b),0)
  frame(100)
  const peak=alpha(a)
  assert.ok(peak>.5&&peak<1)
  b.distance=0
  frame(150)
  const falling=alpha(a)
  assert.ok(falling>0&&falling<peak)
  a.distance=0
  frame(151)
  assert.ok(alpha(a)>falling&&alpha(a)-falling<.02)
  assert.equal(frame(310),false)
  assert.equal(alpha(a),1)
  assert.equal(alpha(b),1)
  a.distance=1
  assert.ok(frame(540))
  assert.equal(alpha(a),.5)
  assert.equal(frame(670),false)
  assert.equal(motion.pilots.has(a.slot),false)
  assert.equal(alpha(b),1)
  for(const patch of [{dead:1},{distance:180},{sector:1},{stage:1}]){
    const time=motion.time
    Object.assign(b,patch)
    frame(time+20)
    assert.equal(alpha(b),0)
    Object.assign(b,{stage:0,sector:0,distance:0,dead:0})
    frame(time+40)
    frame(time+200)
    assert.equal(alpha(b),1)
  }
  pilot.dead=1
  frame(motion.time+20)
  assert.equal(motion.pilots.size,0)
})
test('both borders order captions by horizontal position regardless of distance',()=>{
  const [pilot,a,b,c,d]=standings(match({},5))
  const rows=[pilot,d,b,c,a]
  pilot.distance=100
  Object.assign(a,{distance:105,x:420})
  Object.assign(b,{distance:120,x:40})
  Object.assign(c,{distance:90,x:390})
  Object.assign(d,{distance:85,x:80})
  const positions=()=>edgeMarkers(rows,pilot,false).map(m=>[m.a.slot,m.x])
  const initial=positions()
  assert.deepEqual(initial.map(([slot])=>slot),[2,1,4,3])
  b.distance=104;d.distance=91
  assert.deepEqual(positions(),initial)
  b.distance=105;d.distance=90
  assert.deepEqual(positions(),initial)
  a.x=20;b.x=440;c.x=10;d.x=450
  assert.deepEqual(positions(),[[1,initial[0][1]],[2,initial[1][1]],[3,initial[2][1]],[4,initial[3][1]]])
})
test('captions change slots when the rendered triangles actually cross',()=>{
  const [pilot,a,b,c]=standings(match({},4))
  for(const sign of [-1,1]){
    const motion={}
    Object.assign(a,{distance:sign*30,x:60,name:'Rot'})
    Object.assign(b,{distance:sign*10,x:220,name:'Grün'})
    Object.assign(c,{distance:sign*70,x:280,name:'Blau'})
    const frame=now=>{
      const markers=edgeMarkers([pilot,c,b,a],pilot,false,motion.pilots)
      animateArrows(motion,markers,now)
      for(let i=1;i<markers.length;i++){
        assert.ok(markers[i-1].pin<=markers[i].pin)
        assert.ok(markers[i-1].x+markers[i-1].width<markers[i].x)
      }
      return markers.map(m=>m.name+' '+m.metres)
    }
    const initial=['Rot 30 m','Grün 10 m','Blau 70 m']
    assert.deepEqual(frame(0),initial)
    b.x=280;c.x=220
    assert.deepEqual(frame(16),initial)
    assert.deepEqual(frame(100),['Rot 30 m','Blau 70 m','Grün 10 m'])
  }
})
test('sidebar follows pilots through a pass and reversal, including the clickable top layer',()=>{
  const [a,b,c]=standings(match({},3))
  const state={rows:[a,b,c],world:{slot:a.slot}}
  let cells=rankLayout(state,false)
  const frame=now=>{
    cells=rankLayout(state,false,now,cells)
    return cells.find(cell=>cell.slot===a.slot)
  }
  const {x,y,height}=frame(0)
  state.rows=[b,a,c]
  assert.equal(frame(10).y,y)
  assert.equal(rankAt(cells,x+40,y+height+6),b.slot)
  const early=frame(70)
  assert.ok(early.moving&&early.y>y&&early.y<y+height/2)
  assert.equal(frame(130).y,y+height/2)
  assert.equal(rankAt(cells,x+40,y+height),a.slot)
  state.rows=[a,b,c]
  assert.equal(frame(130).y,y+height/2)
  assert.ok(frame(190).y<y+height/2)
  assert.equal(frame(370).y,y)
  assert.ok(cells.every(cell=>!cell.moving))
  assert.equal(rankAt(cells,x+40,y+height+6),b.slot)
})
test('compact sidebar slides across columns, handles tied ranks and resets on closing controls',()=>{
  const rows=standings(match({},12))
  const state={rows,world:{slot:5}}
  const first=rankLayout(state,true)
  const start=first.find(c=>c.slot===5),end=first.find(c=>c.slot===6)
  ;[rows[5],rows[6]]=[rows[6],rows[5]]
  const swapped=rankLayout(state,true,20,first)
  const mid=rankLayout(state,true,140,swapped)
  assert.equal(rankAt(mid,(start.x+end.x)/2+4,(start.y+end.y)/2+4),5)
  const last=rankLayout(state,true,260,mid)
  assert.equal(rankAt(last,start.x+4,start.y+4),6)
  assert.equal(rankAt(last,end.x+4,end.y+4),5)
  const full=rankLayout(state,false,160,mid)
  assert.ok(full.every(c=>!c.moving&&c.x===start.x))
  assert.equal(new Set(full.map(c=>c.y)).size,12)
})
test('names and live gaps slide on both borders and reverse from the current position',()=>{
  const rows=standings(match({},5)),[pilot,a,b,c,d]=rows
  for(const reverse of [false,true]){
    const motion={}
    pilot.distance=100
    for(const [i,r] of [a,b,c,d].entries()){
      Object.assign(r,{x:i%2?280:180,distance:100+(i<2?1:-1)*(i+1)*10})
    }
    const frame=now=>{
      const markers=edgeMarkers(rows,pilot,false,motion.pilots,{now})
      const moving=animateArrows(motion,markers,now)
      const cards=[a,b,c,d].map(r=>markers.find(m=>m.a===r))
      for(const m of cards){
        assert.ok(m.captionX>=0&&m.captionX+m.width<=464)
        assert.equal(m.metres,Math.abs(m.a.distance-100)+' m')
      }
      return {x:cards.map(m=>m.captionX),moving}
    }
    const start=frame(0).x
    const swap=()=>{for(const r of [a,b,c,d])r.x=460-r.x}
    swap()
    assert.deepEqual(frame(100).x,start)
    a.distance++;d.distance--
    const early=frame(160).x
    assert.ok(early[0]>start[0]&&early[1]<start[1]&&early[0]<early[1])
    assert.deepEqual(early.slice(2),early.slice(0,2))
    if(reverse)swap()
    const mid=frame(220)
    assert.ok(mid.moving)
    assert.ok(mid.x.every(x=>x===(start[0]+start[1])/2))
    assert.equal(frame(280).x[0]<mid.x[0],reverse)
    assert.deepEqual(frame(520),{x:reverse?start:[start[1],start[0],start[3],start[2]],moving:false})
  }
})
test('eleven edge markers fit on either edge, ignoring ties and allies',()=>{
  const [pilot,...others]=standings(match({},12))
  for(const delta of [-1,1])for(const x of [1,232,463]){
    others.forEach((a,i)=>Object.assign(a,{x,name:'LongPilotName'+i,distance:pilot.distance+delta*(i+1)*13000}))
    const markers=edgeMarkers([pilot,...others],pilot,false)
    assert.equal(markers.length,11)
    for(const [i,a] of markers.entries()){
      assert.equal(a.ahead,delta>0)
      assert.ok(a.x>=4&&a.x+a.width<=460)
      assert.ok(a.name.length>0)
      assert.ok((a.name.length+a.metres.length)*a.advance<=a.width-7)
      assert.ok(a.pin-a.radius>=0&&a.pin+a.radius<464)
      if(i)assert.ok(markers[i-1].pin+markers[i-1].radius<a.pin-a.radius)
      if(i)assert.ok(markers[i-1].x+markers[i-1].width<a.x)
    }
  }
  others.forEach((a,i)=>Object.assign(a,{name:'Nova',distance:pilot.distance+100+i}))
  assert.ok(edgeMarkers([pilot,...others],pilot,false).every(m=>m.name==='Nova'))
  others[0].distance=pilot.distance
  others[2].distance=pilot.distance-.01
  const team=edgeMarkers([pilot,...others],pilot,true)
  assert.equal(team.length,5)
  assert.ok(team.every(m=>m.a.team!==pilot.team&&m.a.distance!==pilot.distance))
  assert.ok(team.some(m=>!m.ahead&&m.metres==='<1 m'))
})
test('sabotage charges up to five percent faster across ranks and all catch-up settings',()=>{
  for(const catchup of [0,1,2,3])for(const mode of ['score','sabotage']){
    const g=match({catchup,mode},10)
    g.players.forEach((p,i)=>{p.score=10-i;p.wave=20})
    run(g,60)
    const rate=mode==='sabotage'?12:6
    g.players.forEach((p,i)=>assert.ok(Math.abs(p.attack-rate*(1+.05*i/9))<1e-8))
  }
})
test('middle rank gets a twenty-second target lock and a ten-second debuff',()=>{
  const g=match({},3),[p,q]=g.players
  p.score=200;q.score=100
  p.seed=attackSeed(5);p.attack=100;p.actions={sabotage:true,target:q.id}
  run(g,61)
  assert.equal(q.afflicted,10)
  assert.equal(standings(g)[1].lock,20)
})
test('nine simultaneous attacks claim one target once and preserve all other charges',()=>{
  const g=match({mode:'sabotage'},10),[target,...rivals]=g.players
  target.score=10000
  for(const p of rivals){p.attack=100;p.actions={sabotage:true,target:target.id}}
  tick(g)
  assert.equal(rivals.filter(p=>p.attack===0).length,1)
  assert.equal(rivals.filter(p=>p.attack===100).length,8)
  assert.equal(rivals.reduce((sum,p)=>sum+p.score,0),300)
  assert.equal(target.sabotagesTaken,1)
  assert.ok(rivals.every(p=>!p.sabotagesTaken))
  assert.equal(standings(g)[0].lock,-1)
  run(g,60)
  assert.equal(standings(g)[0].lock,10)
  assert.ok(new Set(g.players.map(p=>p.seed)).size>1)
})
test('cooldown depends on rank at impact and covers all eleven attacks',()=>{
  const cases=new Set()
  for(let i=0;i<attacks.length;i++){
    const g=match({},10),p=g.players[0],q=g.players.at(-1)
    g.players.forEach((a,j)=>{a.wave=20;a.score=10-j})
    p.attack=100;p.seed=attackSeed(i);p.actions={sabotage:true,target:q.id}
    run(g,61)
    cases.add(q.notice)
    assert.equal(standings(g).at(-1).lock,30)
    q.score=100
    g.time+=29
    p.attack=100;p.actions={sabotage:true,target:q.id}
    tick(g)
    assert.equal(p.attack,100)
    assert.equal(standings(g)[0].lock,1)
    g.time+=1
    tick(g)
    if(q.enemies.some(e=>e.reinforcement)||q.bullets.some(b=>b.homing))assert.equal(standings(g)[0].lock,-1)
    q.enemies=[];q.bullets=[]
    p.actions={sabotage:true,target:q.id}
    tick(g)
    assert.equal(p.attack,0)
    run(g,60)
    assert.equal(standings(g)[0].lock,10)
  }
  assert.equal(cases.size,attacks.length)
})
test('space hazards only spawn on empty routes and are removed on sector changes',()=>{
  for(let stage=0;stage<10;stage++){
    const g=match({stage}),p=g.players[0],types=new Set()
    p.mid=true;p.safe=99
    for(let n=0;n<20;n++){
      p.enemies=[];p.wave=n;p.scroll=n*180
      tick(g)
      for(const e of p.enemies)if(['rock','wall'].includes(e.type))types.add(e.type)
    }
    assert.equal(types.size,stage>=8?2:0)
  }
  const g=match({stage:8}),p=g.players[0]
  p.wave=5;p.scroll=900
  tick(g)
  assert.ok(p.enemies.some(e=>e.type==='wall'))
  p.stage=1
  tick(g)
  assert.ok(!p.enemies.some(e=>['rock','wall'].includes(e.type)))
})
test('all timed attacks expire after ten seconds even during respawn',()=>{
  const seen=new Set()
  for(let i=0;i<attacks.length;i++){
    const g=match(),[p,q]=g.players
    p.seed=attackSeed(i);p.attack=100;p.actions={sabotage:true,target:q.id}
    run(g,61)
    if(q.effect<0||seen.has(q.effect))continue
    seen.add(q.effect)
    assert.equal(q.afflicted,10)
    q.dead=12
    run(g,599)
    assert.ok(q.afflicted>0)
    tick(g)
    assert.equal(q.effect,-1)
  }
  assert.deepEqual([...seen].sort((a,b)=>a-b),[0,1,3,5,7,8,9,10])
})
test('sabotage spends one full charge and affects only the selected opponent',()=>{
  const cases=new Set()
  for(let i=0;i<attacks.length;i++){
    const g=match({mode:'sabotage'},3),[p,q,r]=g.players
    p.attack=100;p.seed=attackSeed(i)
    p.actions={sabotage:true,target:r.id}
    tick(g)
    assert.equal(p.score,300)
    assert.equal(q.notice,'')
    assert.equal(p.attack,0)
    assert.equal(view(p).alert,undefined)
    assert.equal(view(q).alert,undefined)
    assert.equal(view(r).pending.from,p.name)
    assert.equal(view(p).outgoing.slot,r.slot)
    run(g,59)
    assert.equal(view(r).alert,undefined)
    tick(g)
    assert.equal(view(r).alert.from,p.name)
    assert.equal(view(r).alert.id,1)
    assert.equal(r.notice,p.name+' · '+attacks[view(r).alert.kind])
    cases.add(r.notice)
  }
  assert.equal(cases.size,attacks.length)
})
function seekerFixture(){
  const game=match({},1),[p]=game.players
  p.wave=20;p.sites=[];p.ground=[]
  const add=(x,y,type='dart')=>{
    const e={id:++p.uid,type,x,y,w:8,h:8,hp:100,max:100,age:0,vx:0,vy:-55,cd:99}
    p.enemies.push(e)
    return e
  }
  return {game,p,add}
}
test('slot five automatically fires 1, 2 or 3 missiles every 180, 150 or 120 ticks',()=>{
  for(const [level,period] of [[1,180],[2,150],[3,120]]){
    const {game,p,add}=seekerFixture()
    const enemy=add(156,65)
    p.up[4]=level-1;p.cursor=4;p.actions.upgrade=true
    tick(game)
    assert.equal(p.up[4],level)
    assert.equal(p.shots.length,level)
    assert.ok(view(p).shots.every(s=>s[1]===seekerKind&&s.length===9&&s.every(Number.isFinite)))
    assert.equal(view(p).rocketReload,1)
    run(game,period/2)
    assert.ok(Math.abs(view(p).rocketReload-.5)<1e-8)
    run(game,period/2-1)
    assert.equal(p.shotsFired,level)
    assert.equal(p.shotsHit,level)
    assert.equal(enemy.hp,100-level*5)
    tick(game)
    assert.equal(p.shotsFired,level*2)
  }
})
test('all three seekers can turn back from a corner and intercept a target behind the pilot',()=>{
  for(const x of [15,449]){
    const {game,p,add}=seekerFixture()
    p.x=x;p.y=18;p.up[4]=3
    const rear=add(464-x,320)
    rear.vy=-66
    run(game,118)
    assert.equal(p.shotsHit,3)
    assert.equal(rear.hp,85)
  }
})
test('seekers wait for visible targets and respect weapon lock, death and sector transitions',()=>{
  const {game,p,add}=seekerFixture()
  p.up[4]=2
  add(60,40,'wall')
  add(110,-80)
  tick(game)
  assert.equal(p.shotsFired,0)
  const a=add(80,90),b=add(366,290)
  p.effect=1;p.debuffUntil=game.time+.5
  run(game,29)
  assert.equal(p.shotsFired,0)
  tick(game)
  assert.deepEqual(p.shots.map(s=>s.target),[a,b])
  const heading=view(p).shots[0][4]
  a.hp=0
  run(game,5)
  assert.ok(p.shots.every(s=>s.target===b))
  assert.notEqual(view(p).shots[0][4],heading)
  p.hp=1;p.bullets.push({x:p.x,y:p.y,vx:0,vy:0,t:0})
  tick(game)
  assert.ok(p.dead)
  assert.equal(p.shots.length,0)
  run(game,30)
  assert.equal(p.shotsFired,2)
  p.dead=0;p.rocketReload=0
  tick(game)
  assert.equal(p.shots.length,1)
  p.sector++
  tick(game)
  assert.equal(p.shots.length,0)
})
test('releasing sustained fire no longer creates a charged shot and the Viper special stays independent',()=>{
  const {game,p,add}=seekerFixture()
  add(68,70)
  p.keys.fire=true
  run(game,110)
  const before=p.shotsFired
  p.keys.fire=false
  tick(game)
  assert.equal(p.shotsFired,before)
  assert.equal('charge' in view(p),false)
  p.up[4]=3;p.actions.special=true
  tick(game)
  assert.equal(p.shots.filter(b=>b.special&&b.kind===3).length,9)
  assert.equal(p.shots.filter(b=>b.kind===seekerKind).length,3)
})
test('secondary shots carry headings, including the centre round and piercing beams',()=>{
  const g=match({},3)
  for(const p of g.players){
    p.wave=1 // no tracking targets, so the central missile flies straight
    p.keys.fire=true
    p.actions.special=true
  }
  tick(g)
  for(const p of g.players){
    const w=view(p),launch=w.fx.find(f=>f.type==='special')
    assert.equal(launch.ship,p.ship)
    if(p.ship===1)assert.equal(launch.y-launch.endY,80)
    const salvo=w.shots.filter(row=>row.length===5)
    assert.equal(salvo.length,p.ship===1?3:9)
    assert.ok(salvo.every(row=>Number.isFinite(row[4])))
    assert.ok(salvo.some(row=>row[4]===0))
    assert.ok(w.shots.some(row=>row.length===4))
    p.actions.special=true
  }
  tick(g)
  for(const p of g.players)assert.equal(p.fx.filter(f=>f.type==='special').length,1)
})
test('boss muzzle flash starts on the salvo tick and breakup keeps the defeated hull',()=>{
  for(const kind of ['core','guard']){
    const g=match({mode:kind==='core'?'boss':'score'}),p=g.players[0]
    if(kind==='guard')p.scroll=1800
    tick(g)
    const boss=p.enemies.find(e=>e.type===kind)
    const packet=()=>view(p).enemies.find(e=>e[0]===boss.id)
    boss.y=60;boss.cd=.03
    tick(g)
    assert.equal(packet()[11],undefined)
    assert.equal(packet()[10],1)
    tick(g)
    assert.ok(p.bullets.length>0)
    assert.equal(packet()[11],0)
    run(g,6);assert.equal(packet()[11],6)
    run(g,7);assert.equal(packet()[11],undefined)
    boss.hp=0;tick(g)
    assert.equal(packet(),undefined)
    assert.equal(view(p).fx.filter(f=>f.hull===kind).length,1)
    run(g,35)
    if(kind==='core'){
      assert.equal(view(p).fx.some(f=>f.hull==='core'),true)
      run(g,Math.ceil(finaleDuration*60)-34)
    }
    assert.equal(view(p).fx.some(f=>f.hull),false)
  }
})
test('all ten sectors spawn their guard and multipart boss and advance linearly',()=>{
  const g=match({mode:'survival'}),p=g.players[0]
  for(let i=0;i<10;i++){
    assert.equal(p.stage,i)
    p.scroll=1800;tick(g)
    assert.equal(p.boss,1)
    p.enemies.find(a=>a.type==='guard').hp=0
    tick(g)
    p.slow=0;p.scroll=3600;tick(g)
    assert.equal(p.enemies.filter(a=>a.type==='pod').length,2)
    p.enemies.find(a=>a.type==='core').hp=0
    tick(g)
    p.slow=0;tick(g)
    assert.equal(view(p).startIn,3)
    const frozen=p.distance
    run(g,179)
    assert.equal(p.distance,frozen)
    tick(g)
    assert.equal(p.startIn,0)
  }
  assert.equal(p.stage,0)
  assert.equal(p.bosses,20)
})
test('receiver keeps the real countdown and shadow fades on both edges',()=>{
  const g=match(),[p,q]=g.players
  p.seed=attackSeed(5);p.attack=100;p.actions={sabotage:true,target:q.id}
  run(g,61)
  const start=view(q)
  assert.equal(start.effect,5)
  assert.equal(start.alert.kind,5)
  assert.equal(view(p).effect,-1)
  assert.equal(start.afflicted,10)
  assert.ok(start.shade>0&&start.shade<.1)
  q.notice='BOSS DOWN';q.incoming=false
  run(g,35)
  assert.equal(view(q).shade,1)
  assert.equal(view(q).attacker,p.name)
  assert.ok(view(q).alert)
  run(g,70)
  assert.equal(view(q).alert,undefined)
  assert.equal(view(q).effect,5)
  run(g,483)
  assert.ok(view(q).shade<.5&&view(q).shade>0)
  run(g,12)
  assert.equal(q.effect,-1)
  assert.equal(q.afflicted,0)
  assert.ok(q.shade<.001)
})
test('shadow cannot be refreshed early and moves on the next eligible attack',()=>{
  const g=match(),[p,q]=g.players
  for(const pilot of g.players)pilot.wave=20
  function shade(){
    p.seed=attackSeed(5);p.attack=100;p.actions={sabotage:true,target:q.id}
    tick(g)
    if(q.pending)run(g,60)
  }
  shade()
  run(g,60)
  const phase=view(q).shadePhase
  assert.ok(Number.isFinite(phase))
  shade()
  assert.ok(Math.abs(view(q).shadePhase-phase)<.1)
  assert.equal(p.attack,100)
  assert.ok(q.afflicted<9)
  run(g,539)
  assert.equal(standings(g).find(row=>row.id===q.id).lock,0)
  shade()
  run(g,60)
  assert.ok(view(q).shadePhase-phase>2)
  assert.equal(q.shade,1)
  assert.equal(view(p).shadePhase,undefined)
})
test('the railgun fires on its locked line and hits only once per beam',()=>{
  for(const dodge of [false,true]){
    const g=match(),[p]=g.players
    p.scroll=1260;p.wave=7
    run(g,88)
    const e=p.enemies.find(a=>a.lock!==undefined)
    const angle=e.lock
    assert.equal(p.hp,100)
    if(dodge)p.x=420
    run(g,31)
    assert.equal(e.lock,angle)
    assert.equal(view(p).enemies.find(row=>row[0]===e.id)[10],0)
    assert.equal(p.bullets.length,0)
    assert.equal(p.hp,dodge?100:86)
    p.safe=0
    run(g,12)
    assert.equal(e.lock,undefined)
    assert.equal(p.hp,dodge?100:86)
  }
})
test('bonus drops are independent even with better loot enabled',()=>{
  const g=match({catchup:1}),[p,q]=g.players
  p.hp=45;p.nova=4;q.score=10000
  for(const [type,score,nova] of [['nova',0,5],['nova',0,5],['cash',350,5],['teleport',350,5]]){
    p.items.push({type,x:p.x,y:p.y})
    tick(g)
    assert.deepEqual([p.score,p.hp,p.nova,p.cursor],[score,45,nova,-1])
    assert.equal(p.distance-q.distance,type==='teleport'?180:0)
  }
})
test('a teleport skips one wave without advancing Survival rank',()=>{
  const g=match({mode:'survival'}),[p,q]=g.players
  p.items.push({type:'teleport',x:p.x,y:p.y})
  tick(g)
  assert.equal(p.scroll-q.scroll,180)
  assert.equal(p.wave,2)
  assert.equal(q.wave,1)
  assert.deepEqual(standings(g).map(a=>[a.value,a.rank]),[[3,1],[3,1]])
  tick(g)
  assert.equal(p.wave,2)
  assert.deepEqual(p.enemies,q.enemies)
})
test('teleport preserves both bosses and carries the unused jump into the next sector',()=>{
  for(const [scroll,wave,kind] of [[1750,10,1],[3550,20,2]]){
    const g=match(),[p]=g.players
    Object.assign(p,{scroll,wave,mid:kind===2})
    p.items.push({type:'teleport',x:p.x,y:p.y})
    run(g,2)
    assert.equal(p.boss,kind)
    p.enemies.find(e=>e.type===(kind===1?'guard':'core')).hp=0
    tick(g)
    assert.equal(p.items.length,1)
    assert.ok(['nova','cash','teleport'].includes(p.items[0].type))
    p.slow=0
    tick(g)
    assert.equal(p.wave,kind===1?11:1)
    if(kind===2){
      assert.equal(p.stage,1)
      assert.ok(p.scroll>=130&&p.scroll<131)
    }
  }
})
test('one randomly selected item stays behind the barrier',()=>{
  const g=match({stage:8}),[p]=g.players
  p.wave=5;p.scroll=900
  run(g,160)
  const items=p.items.filter(i=>i.anchored)
  assert.equal(items.length,1)
  assert.ok(['nova','cash','teleport'].includes(items[0].type))
  assert.ok(p.enemies.filter(e=>e.type==='wall').every(e=>e.y-items[0].y>40))
})
test('all pilots receive the same single roll at a given location in each match',()=>{
  const types=new Set()
  for(let seed=0;seed<90;seed++){
    const g=createMatch(roster.slice(0,3),{stage:8},seed)
    g.time=10
    for(const p of g.players)Object.assign(p,{wave:5,scroll:900,seed:1234*p.slot})
    tick(g)
    const drops=g.players.map(p=>p.items.filter(i=>i.anchored))
    for(const drop of drops){
      assert.equal(drop.length,1)
      assert.deepEqual(drop,drops[0])
    }
    types.add(drops[0][0].type)
  }
  assert.deepEqual([...types].sort(),['cash','nova','teleport'])
})
test('boss entry and exit ease scrolling in both directions',()=>{
  for(const mode of ['score','boss']){
    const g=match({mode}),p=g.players[0]
    if(mode==='score')p.scroll=1800
    tick(g)
    const full=flightSpeed(p)
    run(g,40)
    assert.ok(flightSpeed(p)>full*.45&&flightSpeed(p)<full*.55)
    run(g,45)
    const stop=p.scroll
    run(g,12)
    assert.equal(p.scroll,stop)
    p.enemies.find(a=>['core','guard'].includes(a.type)).hp=0
    tick(g)
    if(mode==='boss'){
      const peer=g.players[1]
      run(g,Math.ceil(finaleDuration*60)+10)
      assert.equal(flightSpeed(p),0)
      const remaining=p.startIn,life=peer.life
      run(g,120)
      assert.ok(peer.life>life&&p.startIn<remaining)
    }
    run(g,100)
    assert.ok(flightSpeed(p)>0&&flightSpeed(p)<full)
    run(g,50)
    assert.equal(flightSpeed(p),full)
  }
})
test('only the final shot pays the formation bonus once, at the kill position and only to its pilot',()=>{
  const g=match(),[p,q]=g.players
  run(g,82)
  const hit=()=>{
    const {x,y}=p.enemies[0]
    p.shots.push({x,y,vx:0,vy:-30,kind:0,power:5,id:++p.uid,t:0})
    tick(g)
    return {x,y}
  }
  for(let i=0;i<4;i++)hit()
  assert.equal(p.score,320)
  assert.ok(!view(p).fx.some(f=>f.type==='formation'))
  const {x,y}=hit()
  assert.equal(p.score,650)
  assert.equal(standings(g).find(row=>row.slot===0).score,650)
  assert.equal(q.score,0)
  assert.ok(!view(q).fx.some(f=>f.type==='formation'))
  const rewards=()=>view(p).fx.filter(f=>f.type==='formation')
  assert.equal(rewards().length,1)
  assert.deepEqual(rewards()[0],{id:rewards()[0].id,type:'formation',x,y,points:250,t:0})
  run(g,60)
  assert.equal(rewards().length,1)
  run(g,32)
  assert.equal(rewards().length,0)
  assert.equal(p.score,650)
})
test('escaping or ramming one ship prevents a bonus on the remaining kills',()=>{
  for(const escape of [true,false]){
    const g=match({},1),[p]=g.players
    p.sites=[];p.ground=[]
    run(g,82)
    const first=p.enemies[0]
    first.x=p.x
    first.y=escape?401:p.y
    tick(g)
    assert.equal(p.enemies.length,4)
    p.actions.nova=true
    tick(g)
    assert.equal(p.kills,4)
    assert.equal(p.score,320)
    assert.ok(!p.fx.some(f=>f.type==='formation'))
  }
})
test('Nova rewards formations of at least three ships, never combining separate pairs or carrier escorts',()=>{
  for(const [wave,ticks,points] of [[2,120,[200]],[4,110,[]],[5,100,[250]],[10,70,[]],[11,120,[150]],[12,70,[]],[15,100,[]]]){
    const g=match({},1),[p]=g.players
    Object.assign(p,{wave,scroll:wave*180,mid:true,safe:20,ground:[],sites:[]})
    run(g,ticks)
    const base=p.enemies.reduce((score,e)=>score+e.max*10+50,0)
    p.actions.nova=true
    tick(g)
    assert.deepEqual(p.fx.filter(f=>f.type==='formation').map(f=>f.points),points,'wave '+wave)
    assert.equal(p.streak,points.length)
    assert.equal(p.score,base+points.reduce((a,b)=>a+b,0))
  }
})
test('all sectors include lateral passes, without bounces or shots outside the viewport',()=>{
  const directions=new Set()
  for(let stage=0;stage<10;stage++){
    let passes=0
    for(let n=0;n<20;n++){
      const g=match({stage},1),[p]=g.players
      Object.assign(p,{mid:true,wave:n,scroll:n*180,y:330,safe:20,sites:[],ground:[]})
      tick(g)
      const flight=p.enemies.filter(e=>e.cross)
      if(!flight.length)continue
      passes++
      p.wave=20
      assert.equal(p.enemies.length,flight.length)
      for(const e of flight){
        directions.add(e.type+Math.sign(e.vx))
        assert.ok(e.vx>0?e.x<-70:e.x>534)
        assert.equal(Math.sign(e.heading),Math.sign(e.vx))
      }
      const shot=new Set(),firstY=new Map(flight.map(e=>[e,e.y]))
      for(let f=0;f<330;f++){
        const before=p.enemies.map(e=>[e,e.x,e.cd])
        tick(g)
        for(const [e,x,cd] of before){
          assert.ok((e.x-x)*e.vx>0)
          if(e.cd>cd){
            assert.ok(e.x>=42&&e.x<=422)
            shot.add(e)
          }
          if(e.type==='manta'&&Math.abs(e.x-116)<1.5)assert.ok(Math.abs(e.y-firstY.get(e))>34)
        }
      }
      assert.equal(shot.size,flight.length)
      assert.equal(p.enemies.length,0)
      assert.ok(flight.every(e=>e.vx>0?e.x>464:e.x<0))
    }
    assert.ok(passes>=2,'missing passes in sector '+stage)
  }
  assert.equal(directions.size,6)
})
test('the same crossing is queued for both pilots and a Nova only hits active ships',()=>{
  const g=match({stage:0}),[p,q]=g.players
  for(const a of g.players)Object.assign(a,{wave:2,scroll:360,safe:10})
  tick(g)
  assert.deepEqual(view(p).enemies,view(q).enemies)
  p.actions.nova=true
  tick(g)
  assert.equal(p.kills,0)
  assert.equal(p.enemies.length,4)
  run(g,60)
  assert.equal(p.enemies.filter(e=>e.x<464).length,1)
  p.nova=1;p.actions.nova=true
  tick(g)
  assert.equal(p.kills,1)
  assert.equal(p.enemies.length,3)
})
test('Talons open their fan, orbit a bomber in a diamond and repeat a fixed bearing',()=>{
  for(const [stage,n] of [[0,5],[1,6]]){
    const g=match({stage},1),[p]=g.players
    Object.assign(p,{wave:n,scroll:n*180,safe:20,y:325})
    tick(g)
    p.wave=20
    const talons=p.enemies.filter(e=>e.type==='talon')
    assert.equal(talons.length,stage?4:5)
    run(g,95)
    if(stage){
      const heavy=p.enemies.find(e=>e.type==='heavy')
      for(const e of talons)assert.ok(Math.abs(Math.hypot((e.x-heavy.x)/76,(e.y-heavy.y)/56)-1)<1e-6)
    }else{
      assert.ok(talons.at(-1).x-talons[0].x>330)
      assert.equal(p.bullets.length,2)
      assert.equal(p.bullets[0].vx,p.bullets[1].vx)
    }
    run(g,375)
    assert.equal(p.enemies.length,0)
  }
})
test('magnet repels nearby items without preventing pickup, cargo changes acceleration and braking',()=>{
  for(const kind of [7,8]){
    const seed=attackSeed(kind)
    const g=match(),[p,q]=g.players
    p.attack=100;p.seed=seed;p.actions={sabotage:true,target:q.id}
    run(g,60)
    q.items.push({x:q.x+52,y:q.y-15,type:'cash'},{x:q.x,y:q.y,type:'cash'})
    q.keys.right=true
    const start=q.x
    tick(g)
    assert.equal(q.effect,kind)
    assert.equal(q.score,350)
    if(kind===7){
      assert.ok(q.items[0].x>start+52)
      run(g,23)
      assert.equal(q.loot,2)
    }else{
      assert.ok(q.x>start&&q.x-start<.5)
      run(g,15)
      q.keys.right=false
      const before=q.x
      run(g,8)
      assert.ok(q.x>before+5)
      q.effect=-1
      const end=q.x
      tick(g)
      assert.equal(q.x,end)
    }
  }
})
test('series pays extra at three and five, an escape breaks the next streak',()=>{
  const g=match({},1),[p]=g.players
  for(let n=1;n<=9;n++){
    Object.assign(p,{wave:0,scroll:0,nova:1,items:[],ground:[],sites:[]})
    tick(g)
    p.wave=20
    if(n===8){p.enemies[0].y=410;tick(g)}
    p.actions.nova=true
    tick(g)
    const earned=p.fx.filter(f=>f.type==='arcade'&&f.title.includes('FOLGE'))
    assert.deepEqual(earned.map(f=>f.points),n===3?[500]:n===5?[1000]:[])
    run(g,100)
  }
  assert.equal(p.streak,1)
})
test('ten actual enemy kills in a rolling three-second window pay once',()=>{
  for(const delay of [180,181]){
    const g=match({},1),[p]=g.players
    for(let i=0;i<2;i++){
      Object.assign(p,{wave:0,scroll:0,nova:1,items:[],sites:[],ground:[]})
      tick(g)
      p.wave=20;p.actions.nova=true
      tick(g)
      if(!i)run(g,delay-2)
    }
    assert.equal(p.kills,10)
    assert.deepEqual(p.fx.filter(f=>f.type==='arcade').map(f=>f.points),delay===180?[300]:[])
  }
})
test('a hit interrupts the clean flight timer and defeats perfect even after repair',()=>{
  const g=match(),[p,q]=g.players
  for(const pilot of g.players)Object.assign(pilot,{wave:20,ground:[],sites:[],cleanTicks:1799})
  const hit=()=>p.bullets.push({id:++p.uid,x:p.x,y:p.y,vx:0,vy:0,t:0})
  hit();tick(g)
  assert.equal(p.score,0)
  assert.equal(q.score,250)
  assert.equal(p.cleanTicks,0)
  for(const pilot of g.players)Object.assign(pilot,{mid:true,scroll:3600,safe:0})
  hit();tick(g)
  p.hp=100
  for(const pilot of g.players)pilot.enemies.find(e=>e.type==='core').hp=0
  tick(g)
  assert.equal(q.score-p.score,1250)
  assert.ok(q.fx.some(f=>f.title==='PERFECT'&&f.points===1000))
  assert.ok(!p.fx.some(f=>f.title==='PERFECT'))
  const before=p.x
  p.keys.right=true
  run(g,10)
  assert.ok(p.x>before&&p.x<before+5)
})
test('passes require a reversal through any intervening tie, and history keeps both ends',()=>{
  const g=match(),[a,b]=g.players
  a.score=20;tick(g)
  assert.equal(view(a).pass,undefined)
  b.score=20;tick(g)
  assert.equal(view(a).pass,undefined)
  b.score=21;tick(g)
  assert.deepEqual(view(a).pass,{slot:1,ahead:false,more:0,t:0})
  assert.deepEqual(view(b).pass,{slot:0,ahead:true,more:0,t:0})
  assert.deepEqual(g.history.map(row=>row.slice(1)),[[1,1],[1,2],[1,1],[2,1]])
  run(g,102)
  assert.equal(view(a).pass,undefined)
  for(let i=0;i<5000;i++){
    g.time+=1/60
    a.score=i%2?100:0
    recordRanks(g,standings(g))
  }
  assert.ok(g.history.length<=640)
  assert.ok(g.history.filter(([ms])=>ms<20000).length>50)
  assert.deepEqual(g.history[0],[0,1,1])
  assert.deepEqual(g.history.at(-1).slice(1),[1,2])
})
test('new formations fire, deploy threats, warn of rear approaches and leave the field',()=>{
  const check=new Set()
  for(let wave=0;wave<20;wave++){
    const g=match(),p=g.players[0]
    p.mid=true;p.wave=wave;p.scroll=wave*180;p.safe=20
    tick(g)
    const types=p.enemies.map(a=>a.type)
    p.wave=20
    if(types.includes('raider')){
      assert.ok(p.enemies.some(a=>a.type==='raider'&&a.y>475))
      run(g,110)
      assert.ok(p.enemies.some(a=>a.type==='raider'&&a.y<330))
      check.add('raider')
    }
    if(types.includes('sniper')){
      run(g,89)
      assert.ok(view(p).enemies.some(a=>Number.isFinite(a[11])))
      run(g,34)
      assert.ok(view(p).enemies.some(a=>Number.isFinite(a[11])&&a[10]===0))
      check.add('sniper')
    }
    if(types.includes('layer')||types.includes('carrier')){
      run(g,100)
      const layer=types.includes('layer')
      assert.ok(p.enemies.some(a=>a.type===(layer?'mine':'dart')))
      check.add(layer?'layer':'carrier')
    }
    if(types.includes('spinner')||types.includes('needle')||types.includes('interceptor')){
      run(g,88)
      assert.ok(p.bullets.length>0)
      for(const type of types)check.add(type)
    }
    run(g,510)
    assert.ok(!p.enemies.some(a=>a.type==='raider'))
  }
  for(const type of ['raider','sniper','layer','carrier','spinner','needle','interceptor'])assert.ok(check.has(type),type)
})
test('each sector has a distinct 16-bar score with valid notes and a boss arrangement',()=>{
  assert.deepEqual(score.map(s=>s.name),levels.map(s=>s[0]))
  const themes=new Set()
  score.forEach((s,i)=>{
    for(const pattern of [...s.phrases,s.low])assert.match(pattern,/^[0-9a-f.-]{16}$/)
    assert.match(s.rhythm,/^[KSh.]{16}$/)
    const events=[]
    const play=(hz,duration,vol,wave,at)=>{assert.ok(hz>0&&duration>0&&vol>0&&at>=0);events.push(hz)}
    for(let n=0;n<256;n++)playStep(play,i,n,n)
    assert.ok(playStep(play,i,0,0,true)<playStep(play,i,0,0))
    themes.add(JSON.stringify(events))
  })
  assert.equal(themes.size,10)
})
test('twelve independent AI pilots run all five modes with finite coordinates',()=>{
  for(const mode of ['score','survival','team','boss','sabotage']){
    const g=createMatch(roster.map((p,i)=>({...p,bot:i%3})),{minutes:1,mode,difficulty:3},1234)
    run(g,3800)
    if(mode==='survival'){
      for(let i=0;i<60*900&&!g.finished;i++)tick(g)
      assert.ok(g.players.filter(p=>p.outAt==null).length<=1)
    }
    assert.equal(g.finished,true,mode)
    for(const a of standings(g)){
      assert.ok(Number.isFinite(a.x+a.y+a.best+a.score))
      assert.ok(a.best>0)
    }
  }
})
test('a lone host can launch without bots except when Team Battle needs a second team',t=>{
  const host=roster[0]
  for(const mode of ['score','survival','boss','sabotage','team']){
    const room=createGame({host})
    t.after(()=>room.close())
    const socket=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,close(){},send(m){this.frame=JSON.parse(m)}})
    room.connect(socket,host)
    const send=message=>socket.emit('message',Buffer.from(JSON.stringify(message)))
    send({type:'config',key:'mode',value:mode})
    send({type:'start'})
    assert.equal(socket.frame.phase,mode==='team'?'lobby':'running')
    assert.deepEqual(socket.frame.rows.map(p=>p.id),[host.id])
    if(mode==='team'){
      send({type:'bot'})
      send({type:'start'})
      assert.equal(socket.frame.phase,'running')
    }
  }
})
test('timed finish slows only the final ticks, freezes scores and reports once',t=>{
  t.mock.timers.enable({apis:['setInterval']})
  const host=roster[0]
  let now=0,results=0
  const room=createGame({host,clock:()=>now,onResult:()=>results++})
  t.after(()=>room.close())
  const sock=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,close(){},send(m){this.frame=JSON.parse(m)}})
  room.connect(sock,host)
  const send=m=>sock.emit('message',Buffer.from(JSON.stringify(m)))
  send({type:'config',key:'minutes',value:1})
  send({type:'start'})
  function advance(ms){now+=ms;t.mock.timers.tick(34)}
  for(let i=0;i<126;i++)advance(500)
  assert.ok(sock.frame.time>59.7&&sock.frame.time<60)
  advance(750)
  assert.equal(sock.frame.time,60)
  assert.ok(sock.frame.freeze>0&&sock.frame.freeze<1)
  const scene=sock.frame.world
  send({type:'input',keys:['fire']});advance(300)
  assert.deepEqual(sock.frame.world,scene)
  assert.equal(results,0)
  advance(600);advance(1000)
  assert.equal(sock.frame.phase,'finished')
  assert.equal(results,1)
  assert.ok(sock.frame.report)
})
test('only host settings, isolated shots, session settlement exactly once, bots occupy ranks',async t=>{
  const [host,guest]=roster
  const series=new PartySeries(['galaxy','galaxy'],new Map([['galaxy',true]]),host.id)
  series.choose(host,0);series.choose(guest,1);series.start([host.id,guest.id])
  let now=0,results=0,settled=false
  const room=createGame({host,session:true,clock:()=>now,onResult:r=>{
    results++;series.finish(r)
    r.presentationDone.then(()=>{settled=true})
  }})
  t.after(()=>room.close())
  function join(user){
    const sock=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,close(){},send(m){this.frame=JSON.parse(m)}})
    room.connect(sock,user)
    sock.input=(type,props={})=>sock.emit('message',Buffer.from(JSON.stringify({type,...props})))
    return sock
  }
  const h=join(host),b=join(guest)
  assert.equal(catchup[h.frame.settings.catchup],'Beides')
  assert.equal(catchup[b.frame.settings.catchup],'Beides')
  h.input('config',{key:'catchup',value:0})
  assert.equal(b.frame.settings.catchup,0)
  b.input('config',{key:'mode',value:'team'})
  b.input('start')
  assert.equal(h.frame.phase,'lobby')
  h.input('bot')
  h.input('start')
  assert.equal(h.frame.settings.mode,'score')
  assert.equal(h.frame.settings.catchup,0)
  h.input('stop')
  assert.equal(room.status().phase,'running')
  assert.equal(results,0)
  h.input('input',{keys:['fire']})
  for(let i=0;i<4;i++){now+=900;await new Promise(r=>setTimeout(r,50))}
  assert.ok(h.frame.world.shots.length)
  assert.equal(b.frame.world.shots.length,0)
  b.input('stop')
  assert.equal(room.status().phase,'running')
  h.input('input',{keys:['fire']})
  h.input('input',{keys:['fire','left','target']})
  h.input('input',{keys:['fire','left','target']})
  h.input('input',{keys:[]})
  h.input('input',{keys:['left']})
  h.input('stop');h.input('stop');h.input('lobby')
  assert.equal(h.frame.report.awards.find(a=>a.id==='inputs').result,'3')
  assert.equal(results,1)
  assert.equal(h.frame.phase,'finished')
  assert.equal(series.phase,'result')
  assert.equal(series.history[0].awards.length,2)
  const {round}=h.frame.report
  b.input('nextAward',{round,step:0})
  assert.equal(h.frame.report.step,0)
  now+=60000
  const awardCount=h.frame.report.awards.length
  for(const [step,next] of [[0,awardCount],[awardCount,awardCount+1]]){
    assert.equal(settled,false)
    b.input('nextAward',{round,step})
    h.input('nextAward',{round,step})
    b.input('nextAward',{round,step:next})
    assert.equal(h.frame.report.step,next)
    assert.deepEqual(b.frame.report,h.frame.report)
    await Promise.resolve()
    now+=Math.ceil(h.frame.report.unlock-h.frame.report.elapsed)+50
  }
  assert.equal(settled,true)
  assert.equal(results,1)
})
