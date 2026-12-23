import {test} from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {roomRules} from '../app/games/kart95/room-rules.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {awardRace,raceScores,draft} from '../app/games/kart95/race-extras.mjs'
import {collect,equip,interact,ahead,weapons,promote} from '../app/games/kart95/items.mjs'
import {drawWeights} from '../app/games/kart95/extra-items.mjs'
import {GAS,FIRE,allItems,classicItems,battleRequirement} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
function race(n=4,opts={}){
  const roster=Array.from({length:n},(_,id)=>({id,driver:id,profile:0,online:true}))
  return makeRace(roster,{...roomRules(false).settings,enabled:allItems,...opts})
}
function tick(r,keys=0){step(r,new Map([[0,{keys}]]))}
test('Host settings persist across presets and reject invalid team grids',()=>{
  const {change,settings:s}=roomRules(false)
  assert.equal(s.doubleItems,false)
  assert.equal(change('doubleItems',1),false)
  assert.ok(change('doubleItems',true))
  assert.ok(change('preset','snes'))
  assert.ok(!s.gapItems&&!s.doubleItems&&!s.slipstream&&!s.startTurbo)
  assert.ok(change('preset','custom'))
  assert.ok(s.doubleItems&&s.repeatGuard&&s.slipstream)
  for(const count of [2,3]){
    change('format',count)
    assert.ok(battleRequirement(s,5))
    assert.equal(battleRequirement(s,12),'')
    const r=race(12,s)
    for(let i=1;i<=count;i++)assert.equal(r.players.filter(p=>p.team===i).length,12/count)
  }
  assert.equal(roomRules(true).change('format',2),false)
})
test('Three launch windows and false start share the engine boost path',()=>{
  const speeds=[]
  for(const [at,level] of [[-60,0],[-74,1],[-83,2],[-92,3],[-120,0]]){
    const r=race()
    r.tick=-130
    while(r.tick<0)tick(r,r.tick+1>=at?GAS:0)
    const p=r.players[0]
    assert.equal(p.startLevel,level)
    assert.equal(!!p.overrev,at===-120)
    while(r.tick<24)tick(r,GAS)
    speeds.push(p.v)
  }
  assert.ok(speeds[3]>speeds[2]&&speeds[2]>speeds[1]&&speeds[1]>speeds[0]&&speeds[4]<speeds[0],String(speeds))
})
test('Wind shadow needs continuous alignment and a clear stretch, then cools down',()=>{
  const r=race(2),[p,q]=r.players
  r.road.surface=()=>64
  Object.assign(p,{x:10,y:15,s:12,v:22,dir:0})
  Object.assign(q,{x:28,y:15,s:30,v:23,dir:0})
  for(r.tick=0;r.tick<59;r.tick++)draft(r,p)
  assert.equal(p.wake,59)
  r.road.surface=()=>128
  draft(r,p)
  assert.equal(p.wake,55)
  r.road.surface=()=>64
  for(let i=0;i<5;i++)draft(r,p)
  assert.equal(p.draftBoost,54)
  p.draftBoost=0
  draft(r,p);assert.equal(p.wake,0)
  r.tick+=150;q.y+=8
  draft(r,p);assert.equal(p.wake,0)
})
test('Draw weights keep disabled items out, honor the forced item and damp streaks at equal rank',()=>{
  const r=race(),[q,p]=r.players
  q.s=50;p.s=49
  const pool=[1,1,3,3]
  const close=drawWeights(r,p,pool)
  p.s=-100
  const far=drawWeights(r,p,pool)
  assert.ok(far.get(1)>close.get(1))
  assert.equal(far.get(3),close.get(3))
  p.lastDraw=1;p.drawStreak=2
  assert.ok(drawWeights(r,p,pool).get(1)<far.get(1)/10)
  r.settings.enabled=1
  assert.deepEqual([...drawWeights(r,p,[1]).keys()],[1])
})
function box(r,p){
  r.pickups=[{x:p.x,y:p.y,box:true,wait:0}]
  r.road={...r.road,art:{...r.road.art,panelArt:null},setPanel:undefined}
  collect(r,p)
  return r.pickups[0].wait
}
test('Two actual box pickups, a full inventory and delayed promotion after the last of three boosts',()=>{
  for(const doubleItems of [false,true]){
    const r=race(4,{doubleItems,enabled:1<<6}),p=r.players[0]
    r.tick=100
    assert.ok(box(r,p));assert.equal(p.item,7)
    assert.equal(!!box(r,p),doubleItems)
    assert.equal(box(r,p),0)
    for(let i=2;i>=0;i--){
      interact(r,p,FIRE,false);promote(r,p)
      assert.equal(p.ammo,i|| (doubleItems?3:0))
    }
    assert.ok(!p.reserve)
  }
})
test('Timed power-up and running roulette do not erase or double-fire a backup',()=>{
  const r=race(4,{doubleItems:true}),p=r.players[0]
  r.tick=1;equip(p,11);p.reserve=7
  interact(r,p,FIRE,false);promote(r,p)
  assert.equal(p.item,11)
  r.tick=p.expiry
  interact(r,p,0,false)
  assert.equal(p.item,7);assert.equal(p.ammo,3)
  p.reserve=9;p.reserveRoll=67;equip(p,0);promote(r,p)
  assert.equal(p.roll,67);assert.equal(p.pending,9)
  for(let i=0;i<67;i++)interact(r,p,0,false)
  assert.equal(p.item,9);assert.equal(p.ammo,10)
})
test('Classic roulette accepts a reserve in a custom room',()=>{
  const r=race(4,{doubleItems:true,enabled:classicItems}),p=r.players[0]
  r.tick=50
  box(r,p);assert.ok(p.pending)
  box(r,p);assert.ok(p.reserve)
  assert.equal(box(r,p),0)
})
test('Allies are skipped by aiming, horn, lightning, ink, stealing and projectile contacts',()=>{
  for(const k of [6,8,15,21,22]){
    const r=race(4,{format:2}),[p,enemy,mate]=r.players
    r.tick=5
    Object.assign(mate,{s:p.s+1,x:p.x,y:p.y})
    Object.assign(enemy,{s:p.s+5,x:p.x+5,y:p.y})
    assert.equal(ahead(r,p),enemy)
    equip(p,k);equip(mate,19)
    interact(r,p,FIRE,false)
    if(k===6){assert.equal(r.objects.at(-1).target,enemy.n);weapons(r)}
    assert.ok(!mate.ink&&!mate.mini&&!mate.spin&&!mate.itemHit)
    assert.equal(mate.item,19)
    if(k===22)assert.equal(p.item,0)
  }
})
test('Last Kart Driving eliminates once per interval, freezes losing karts and finishes with unique places',()=>{
  for(const n of [2,12]){
    const r=race(n,{format:1,track:24})
    for(let left=n;left>1;left--){
      r.tick=r.cutAt-1;tick(r)
      assert.equal(r.players.filter(p=>!p.eliminated).length,left-1)
      assert.equal(r.done,left===2)
      assert.equal(new Set(r.players.map(p=>p.rank)).size,n)
    }
    assert.equal(r.players.find(p=>p.survived).rank,1)
  }
})
test('Full team races dispatch drafting, passes and awards through the live simulation in both packs',()=>{
  for(const [track,format] of [[0,2],[24,3]]){
    const roster=Array.from({length:12},(_,id)=>({id,driver:id,online:true,bot:id%3,profile:id%4}))
    const r=makeRace(roster,{...roomRules(false).settings,format,track,laps:1,enabled:0})
    const inputs=new Map()
    let boosts=0
    while(!r.done&&r.tick<9000){
      step(r,inputs)
      for(const p of r.players)if(p.draftAt===r.tick&&p.draftBoost)boosts++
    }
    assert.ok(r.done&&boosts>0)
    assert.ok(r.players.some(p=>p.passAt>0))
    assert.ok(r.players.every(p=>p.launchDistance>0))
    assert.equal(new Set(r.players.map(p=>p.rank)).size,12)
    const prizes=awardRace(r.players),teams=raceScores(r.players)
    assert.ok(prizes.length>0&&prizes.length<=6)
    assert.equal(teams.length,format)
    assert.equal(teams.reduce((total,t)=>total+t.points,0),82+prizes.length)
  }
})
test('Bonus awards are capped, avoid tied metrics and count toward team totals',()=>{
  const r=race(4,{format:2}),[a,b,c,d]=r.players
  Object.assign(a,{drifts:4,collected:8,passes:2})
  Object.assign(b,{blocks:2,recovered:6,drifts:4})
  Object.assign(c,{shots:5,directHits:3,cleanRun:400})
  Object.assign(d,{launchDistance:1000,escape:.5})
  const awards=awardRace(r.players)
  assert.equal(awards.length,6)
  assert.ok(!awards.some(x=>x.name==='Driftkönig'))
  assert.ok(r.players.every(p=>p.bonus<=2))
  const teams=raceScores(r.players)
  assert.equal(teams[0].points+teams[1].points,15+12+10+9+6)
})
