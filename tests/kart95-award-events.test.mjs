import {test} from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {roomRules} from '../app/games/kart95/room-rules.mjs'
import {makeRace} from '../app/games/kart95/race.mjs'
import {raceEvents,awardRace,raceScores} from '../app/games/kart95/race-extras.mjs'
import {extraItems} from '../app/games/kart95/extra-items.mjs'
import {collectLooseCoins} from '../app/games/kart95/loose-coins.mjs'
import {collectLine} from '../app/games/kart95/coin-line.mjs'
import {equip,fire,weapons} from '../app/games/kart95/items.mjs'
import {allItems,orbit} from '../app/public/kart95/track.js'
import {updateDrift} from '../app/public/kart95/driving-extras.js'

installPacks('app/kart95-packs',new Map())
function race(opts={}){
  const roster=[0,1,2].map(id=>({id,driver:id,profile:0,online:true}))
  const r=makeRace(roster,{...roomRules(false).settings,track:0,enabled:allItems,
    bonusAwards:true,coinLine:true,driftTurbo:true,...opts})
  r.tick=2300
  return r
}

test('Only a real win by up to half a second earns the photo finish point',()=>{
  for(const gap of [1000,501,500,2,0]){
    const field=[10000,10000+gap,10001+gap].map((finish,i)=>({
      finish,rank:i+1,gridRank:i+1,id:i,team:i===1?2:1
    })).reverse()
    const win=gap>0&&gap<=500
    const awards=awardRace(field)
    assert.deepEqual(awards.map(a=>[a.name,a.id]),win?[['Eiskalt',0]]:[])
    const teams=raceScores(field)
    assert.equal(teams[0].points,25+Number(win))
    assert.equal(teams[1].points,12)
  }
})

test('Two loose coins on the same tick are two pickups with one feedback timestamp',()=>{
  for(const bonusAwards of [true,false]){
    const r=race({bonusAwards}),[p,q]=r.players
    const start=p.coins
    r.looseCoins=[-.5,.5].map(dx=>({x:p.x+dx,y:p.y,land:r.tick-5,owner:q.n}))
    collectLooseCoins(r)
    raceEvents(r)
    assert.equal(p.coins,start+2)
    assert.equal(p.coinPickup,r.tick)
    assert.equal(p.collected||0,bonusAwards?2:0)
  }
})

test('One horn can block two attacks in a tick without double counting the pulse',()=>{
  const r=race(),[p,q]=r.players
  r.objects=[17,12].map(kind=>({kind,owner:q.n,target:p.n,life:30,x:p.x,y:p.y}))
  extraItems.soundHorn(r,p)
  raceEvents(r)
  assert.equal(p.parryTick,r.tick)
  assert.equal(p.blocks,2)
  assert.equal(r.objects.length,0)
})

test('Orbit contacts count as hits but cannot raise three successful throws above 100%',()=>{
  const r=race(),[p,q]=r.players
  equip(p,5)
  Object.assign(p,{shots:3,directHits:3,hits:3})
  Object.assign(q,orbit(p,r.tick,0))
  extraItems.defendKarts(r)
  assert.equal(p.hits,4)
  awardRace(r.players)
  assert.equal(p.accuracy,100)
  assert.equal(p.directHits,3)
})

test('A thrown triple shell still scores a direct hit',()=>{
  const r=race(),[p,q]=r.players
  equip(p,5)
  fire(r,p,false)
  const o=r.objects.at(-1)
  Object.assign(q,{x:o.x+Math.cos(o.dir)*2.2,y:o.y+Math.sin(o.dir)*2.2})
  weapons(r)
  assert.equal(p.shots,1)
  assert.equal(p.directHits,1)
})

test('Drift count requires an applied turbo',()=>{
  const p={gridS:0,drift:true,spark:1,v:20,driftTurbo:true,turbo:80,turboLevel:2}
  updateDrift(p,0,0)
  assert.equal(p.turbo,79)
  assert.equal(p.drifts||0,0)
  Object.assign(p,{drift:true,spark:3})
  updateDrift(p,0,0)
  assert.equal(p.turbo,150)
  assert.equal(p.drifts,1)
})

test('Coin line reports the actual reward, preserving an existing stronger boost',()=>{
  for(const mirror of [true,false]){
    const r=race({mirror}),[p]=r.players
    for(const [lap,turbo,level] of [[0,80,2],[1,0,0]]){
      Object.assign(p,r.line.coins[2],{s:r.line.s+8+lap*r.road.length,lap,lineLap:lap,lineMask:3,turbo,turboLevel:level})
      collectLine(r)
      assert.equal(p.linePrize,r.tick)
      assert.equal(p.turbo,turbo||30)
      assert.equal(!!p.lineCoinsOnly,!!turbo)
      r.tick+=60
    }
  }
})
