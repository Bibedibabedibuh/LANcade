import test from 'node:test'
import assert from 'node:assert/strict'
import {routes,navigator} from '../app/games/jumpprix/routes.mjs'
import {lines} from '../app/games/jumpprix/lines.mjs'
import {zones,zoneGoals} from '../app/public/jumpprix/zones.js'
import {goals} from '../app/public/jumpprix/goals.js'

const secrets=[4,9,10,19,21,45,60,62,15,65,66,68,71,67,36,35,57,56,51,88,84,86,89,90]
const houses=[4,19,43,65,33,56]
const keys=secrets.filter(n=>![4,19,45,15,65,35].includes(n))
const guide=area=>navigator(2,area,()=>.46,null,routes,lines)

test('Each secret exit and each ghost house is selectable in its own zone',()=>{
  const seen=new Set(),locks=new Set()
  for(const [name,area] of Object.entries(zones)){
    if(!area.levels)continue
    const bot=guide(area)
    const stops=area.levels.map(n=>Array.isArray(n)?n[1]:n)
    for(const goal of ['exit','key']){
      if(!zoneGoals(name).includes(goal))continue
      for(let attempt=0;attempt<stops.length;attempt++){
        const stage=bot.destination(name,goal,attempt,stops)
        if(stage==null)continue
        assert.ok(stops.includes(stage))
        if(goal==='key')assert.ok(keys.includes(stage))
        ;(goal==='key'?locks:seen).add(stage)
      }
    }
  }
  for(const stage of [...secrets,...houses]){
    assert.ok(Object.keys(routes[stage]).length)
    assert.ok(seen.has(stage),'missing exit '+stage)
    if(keys.includes(stage)&&stage!==36)assert.ok(locks.has(stage),'missing key '+stage)
  }
})

test('Opening route choices vary without losing alternate attempts',()=>{
  const rotate=navigator(2,zones.twin,()=>.1,null,routes,lines)
  assert.equal(rotate.destination('twin','exit',0,zones.twin.levels),15)
  assert.equal(rotate.destination('twin','exit',1,zones.twin.levels),13)
  assert.equal(guide(zones.twin).destination('twin','exit',0,zones.twin.levels),13)
  const cape=navigator(2,zones.donut,()=>.23,null,routes,lines)
  assert.equal(cape.destination('donut','exit',0,[3,4]),3)
  assert.equal(cape.destination('donut','exit',1,[3,4]),4)
})

test('Key routes prepare equipment, return to their target and skip completed setups',()=>{
  for(const [zone,target,prep,flag,value] of [
    ['donut',9,3,25,2],
    ['star',89,84,0xdc1,1],['star',90,84,0xdc1,1]
  ]){
    const r=new Uint8Array(0x20000)
    const stops=zones[zone].levels.map(n=>Array.isArray(n)?n[1]:n)
    // Exercise the alternate opening choice with all stops available.
    const dice=[0,({9:0,89:.6,90:.9})[target]]
    const bot=navigator(2,zones[zone],()=>dice.shift()??.46,null,routes,lines)
    assert.equal(bot.destination(zone,'key',0,stops,r),prep)
    r[flag]=value
    assert.equal(bot.destination(zone,'key',1,stops,r),target)
    assert.equal(bot.destination(zone,'key',0,[target,prep],r),target)
    r[flag]=0
    assert.equal(bot.destination(zone,'key',0,[target,prep],r),prep)
    assert.notEqual(bot.destination(zone,'key',0,stops,r),target)
  }
})

test('Vanilla Dome 1 needs no detour to the removed red palace',()=>{
  assert.equal(guide(zones.vanilla).destination('vanilla','key',0,[62,63],new Uint8Array(0x20000)),62)
})
test('Life routes select the collection stage in each zone and return for a lost mount',()=>{
  for(const [zone,stage] of Object.entries({island:42,donut:3,vanilla:1,twin:14,forest:66,chocolate:28,valley:55,star:84,special:76})){
    const r=new Uint8Array(0x20000),bot=guide(zones[zone])
    const stops=zones[zone].levels.map(n=>Array.isArray(n)?n[1]:n)
    assert.equal(bot.destination(zone,'lives',0,stops,r),stage)
    r[0xdc1]=1
    assert.equal(bot.destination(zone,'lives',1,stops,r),zone==='star'?86:stage)
    r[0xdc1]=0
    assert.equal(bot.destination(zone,'lives',2,stops,r),stage)
  }
})

test('Coin missions select stages with repeatable groups in their own zone',()=>{
  for(const [zone,stage] of Object.entries({island:38,vanilla:1,twin:13,forest:70,valley:55,star:88})){
    const area=zones[zone],bot=guide(area)
    for(const attempt of [0,1,2])assert.equal(bot.destination(zone,'coins',attempt,area.levels),stage)
    assert.ok(lines[stage].some(([,missions])=>missions.split(' ').includes('coins')))
  }
})

test('All zone missions have targets and only zones with midway gates offer them',()=>{
  for(const [name,area] of Object.entries(zones)){
    if(!area.levels)continue
    const pool=zoneGoals(name)
    assert.equal(pool.length,new Set(pool).size)
    for(const goal of pool)assert.ok(goals[goal].target>0)
    assert.equal(pool.includes('halfway'),!['star','special'].includes(name))
  }
})

test('Practised inputs are legal and deviations hand control back to the planner',()=>{
  for(const rooms of Object.values(lines)){
    for(const [,missions,,moves] of rooms){
      for(const mission of missions.split(' '))assert.ok(goals[mission])
      for(const [x,y,mask,frames] of moves){
        assert.ok([x,y,mask,frames].every(Number.isInteger))
        assert.ok(frames>0&&!(mask&~0xfff)&&(mask&192)!==192&&(mask&48)!==48)
      }
    }
  }
  const bot=guide(zones.vanilla),r=new Uint8Array(0x20000)
  r[0x13bf]=43
  const [room,,clock,[[x,y,mask,frames]]]=lines[43][0]
  r[206]=room;r[207]=room>>8;r[20]=clock
  r[148]=x;r[149]=x>>8;r[150]=y;r[151]=y>>8
  for(let i=0;i<frames;i++)assert.equal(bot.follow(r,'exit'),mask)
  r[149]=10
  assert.equal(bot.follow(r,'exit'),undefined)
  assert.equal(bot.follow(r,'coins'),undefined)
})
