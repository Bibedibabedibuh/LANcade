import test from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {roomRules} from '../app/games/kart95/room-rules.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {raceFrame} from '../app/games/kart95/frame.mjs'
import {equip,interact} from '../app/games/kart95/items.mjs'
import {canTouchDrop,loseItem} from '../app/games/kart95/lightning-drops.mjs'
import {allItems,FIRE,items} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
function race(options={}){
  const grid=[0,1,2].map(id=>({id,driver:id,profile:0,online:true}))
  const r=makeRace(grid,{...roomRules(false).settings,enabled:allItems,doubleItems:true,...options})
  r.tick=100;r.dropSeed=0
  return r
}
function zap(r,k){
  const [a,b]=r.players
  equip(a,21);equip(b,k)
  interact(r,a,FIRE,false)
  return b
}
test('The host controls item loss independently from double inventory and the SNES preset',()=>{
  const {settings,change}=roomRules(false)
  assert.equal(settings.lightningDrops,true)
  assert.ok(change('preset','snes'))
  assert.ok(!settings.lightningDrops)
  assert.ok(change('preset','custom'))
  assert.ok(change('lightningDrops',false))
  assert.equal(zap(race(settings),9).item,9)
  const r=race()
  r.dropSeed=1000
  r.players[1].reserve=19
  const p=zap(r,6)
  assert.equal(p.item,19)
  assert.ok(!p.reserve&&!p.orbitSlots&&!r.looseItems)
  assert.ok(p.lightning)
})
test('One coin flip per victim, no lost reserve, no drops from protected karts or allies',()=>{
  const r=race()
  const [a,b,c]=r.players
  c.team=a.team=1
  equip(c,9)
  b.reserve=1
  zap(r,4)
  assert.equal(b.item,1)
  assert.equal(c.item,9)
  assert.equal(r.dropSeed,1013904223)
  assert.deepEqual(r.looseItems.map(o=>o.kind),[2,2,2])
  assert.equal(new Set(r.looseItems.map(o=>o.x+','+o.y)).size,3)
  assert.deepEqual(raceFrame(r).looseItems,r.looseItems)
  for(const key of ['star','mega','ghost','rocket','itemGuard']){
    const t=race()
    t.players[1][key]=20
    assert.equal(zap(t,3).item,3)
    assert.ok(!t.looseItems)
  }
})
test('All 35 inventory entries resolve on contact even with two full slots',()=>{
  for(let id=1;id<items.length;id++){
    const r=race({mirror:id%2===0})
    const [p,b,c]=r.players
    equip(b,id)
    loseItem(r,b)
    if(id===20){assert.equal(r.looseCoins.length,2);continue}
    const o=r.looseItems[0]
    const danger=[2,3,4,5,6,9,10,12,16,17,24,26,27,30,31,32,33,34].includes(id)
    assert.equal(o.trap,danger,items[id])
    assert.equal(r.looseItems.length,[4,5,6].includes(id)?3:[32,33,34].includes(id)?2:1)
    equip(p,1)
    Object.assign(p,{reserve:18,x:o.x,y:o.y,shield:0,coins:7})
    r.tick=o.land-1
    step(r,new Map())
    assert.ok(!r.looseItems.includes(o),items[id])
    assert.ok(Number.isFinite(p.v)&&Number.isFinite(p.heading),items[id])
    assert.deepEqual([p.item,p.ammo,p.reserve],[1,1,18],items[id])
    if(danger){
      assert.ok(p.itemHit===r.tick||p.cloud,items[id])
      assert.ok(!p.groundPickup)
      if([9,12,27].includes(id))assert.equal(r.objects.length,0)
    }else{
      assert.equal(p.groundPickup,r.tick,items[id])
      if(id===19)assert.ok(p.star&&r.starMusic.active)
      if(id===21)assert.ok(c.lightning)
      if(id===11)assert.equal(p.boost,180)
      if(id===14)assert.ok(r.objects.some(o=>o.kind===14&&!o.remaining))
      if(id===22)assert.ok(p.ghost)
      if(id===29)assert.ok(p.tail&&p.groundTail)
    }
  }
})
test('The existing slot, ammo, orbiting shields and reserve survive an instant pickup',()=>{
  const r=race()
  const [a,b]=r.players
  equip(b,19);loseItem(r,b)
  const o=r.looseItems[0]
  equip(a,5)
  Object.assign(a,{reserve:2,x:o.x,y:o.y})
  r.tick=o.land-2
  step(r,new Map())
  assert.ok(!a.star)
  step(r,new Map())
  assert.ok(a.star)
  assert.deepEqual([a.item,a.ammo,a.reserve,a.orbitSlots],[5,3,2,[0,1,2]])
  assert.ok(!raceFrame(r).looseItems)
})
test('Only remaining shells fall, with owner protection, no friendly fire and timed expiry',()=>{
  const r=race()
  const [a,b,c]=r.players
  equip(b,6);b.ammo=1
  loseItem(r,b)
  assert.equal(r.looseItems.length,1)
  const o=r.looseItems[0]
  assert.equal(o.kind,17)
  a.team=b.team=1
  r.tick=o.land
  assert.ok(!canTouchDrop(r,a,o)&&!canTouchDrop(r,b,o)&&canTouchDrop(r,c,o))
  r.tick=o.land+90
  assert.ok(canTouchDrop(r,b,o))
  r.tick=o.end-1
  step(r,new Map())
  assert.ok(!r.looseItems.length)
})

test('An instant bolt can scatter another kart inventory without skipping or consuming the new traps',()=>{
  const r=race()
  const [a,b,c]=r.players
  equip(b,21);loseItem(r,b)
  const o=r.looseItems[0]
  Object.assign(a,{x:o.x,y:o.y,shield:0})
  equip(c,6)
  r.tick=o.land-1
  step(r,new Map())
  assert.equal(c.item,0)
  assert.deepEqual(r.looseItems.map(q=>q.kind),[17,17,17])
  assert.ok(r.looseItems.every(q=>q.land>r.tick))
  assert.equal(a.groundPickup,r.tick)
  for(let i=0;i<60;i++)step(r,new Map())
  assert.ok(r.players.every(p=>Number.isFinite(p.x+p.y+p.v)))
})
test('A star clears the contacted stationary trap without leaving a second hit behind',()=>{
  for(const id of [9,12,27,32,33,34,4,5,6]){
    const r=race()
    const [a,b]=r.players
    equip(b,id);loseItem(r,b)
    const o=r.looseItems[0]
    Object.assign(a,{x:o.x,y:o.y,star:90,shield:0})
    r.tick=o.land-1
    step(r,new Map())
    assert.ok(!a.spin&&!a.itemHit&&!r.looseItems.includes(o))
    assert.equal(a.blockHit,r.tick)
    a.star=0
    step(r,new Map())
    assert.ok(!a.spin&&!a.itemHit)
  }
})
