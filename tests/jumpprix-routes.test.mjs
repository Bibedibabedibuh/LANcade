import test from 'node:test'
import assert from 'node:assert/strict'
import {routes,navigator} from '../app/games/jumpprix/routes.mjs'
import {lines} from '../app/games/jumpprix/lines.mjs'
import {approaches} from '../app/games/jumpprix/approaches.mjs'
import {regular} from '../app/games/jumpprix/regular.mjs'
import {zones,zoneGoals,zoneStep} from '../app/public/jumpprix/zones.js'
import {controller} from '../app/games/jumpprix/bot.mjs'
import {areaFor} from '../app/public/jumpprix/territories.js'
import {goals} from '../app/public/jumpprix/goals.js'

const secrets=[4,9,10,19,21,45,60,62,15,65,66,68,71,67,36,35,57,56,51,88,84,86,89,90]
const houses=[4,19,43,65,33,56]
const keys=secrets.filter(n=>![4,19,45,15,65,35].includes(n))
const guide=area=>navigator(2,area,()=>.46,null,routes,lines)

test('Room approaches use only movement, run and jump inputs',()=>{
  const stages=[5,6,7,11,12,14,16,17,26,27,28,31,32,34,37,39,43,46,47,49,50,52,53,58,59,61,64,73,74,76,78,79,80]
  for(const id of stages){
    assert.ok(approaches[id]?.length,id)
    for(const [room,power,moves] of approaches[id]){
      assert.ok(room>0&&room<=65535&&power>=0&&power<=3&&moves.length>0)
      for(const [x,y,keys,time] of moves){
        assert.ok([x,y,keys,time].every(Number.isInteger))
        assert.equal(keys&~0x1f3,0)
        assert.notEqual(keys&192,192)
        assert.notEqual(keys&48,48)
        // Waiting for Bowser's entrance and holding a continuous cape
        // glide are the only long inputs.
        const limit=room===0xe1c0&&keys===0?1440:power===2&&keys===131?360:120
        assert.ok(time>0&&time<=limit)
      }
    }
  }
})

test('The 16 ordinary branches use legal input from a small start and preserve the secret routes',()=>{
  const ids=[9,10,15,19,35,45,51,56,57,60,62,68,71,88,89,90]
  assert.deepEqual(Object.keys(regular).map(Number),ids)
  for(const id of ids){
    assert.equal(regular[id][0][1],0)
    // Star World 1 uses live steering towards the lock.
    if(id===88)assert.ok(routes[id][0xe1c5].some(([, ,action])=>action==='lock'))
    else assert.ok(lines[id].some(([,goals])=>goals.split(' ').includes(keys.includes(id)?'key':'exit')))
    for(const [room,power,moves] of regular[id]){
      assert.ok(room>0&&room<=65535&&power>=0&&power<=3&&moves.length>0)
      for(const [x,y,pad,frames] of moves){
        assert.ok([x,y,pad,frames].every(Number.isInteger))
        assert.equal(pad&~0x1f3,0)
        assert.notEqual(pad&192,192)
        assert.notEqual(pad&48,48)
        assert.ok(frames>0&&frames<=540)
      }
    }
  }
  assert.deepEqual(regular[62].map(([ptr])=>ptr),[0xca87,0xcb01,0xca87])
})

test('Ordinary jump holds vary with skill while the next steering cue stays on time',()=>{
  const [room,,moves]=approaches[37][0]
  const jump=moves.findIndex(m=>m[2]===1)
  assert.ok(jump>0)
  for(const skill of [0,1,2]){
    let roll=.1
    const r=new Uint8Array(0x20000),play=controller(skill,areaFor('all'),()=>{
      const value=roll
      if(r[148]===moves[jump][0])roll=.98
      return value
    })
    r[0x13bf]=37
    // The automatic castle approach loads before the playable room.
    for(const mode of [20,15,19]){
      r[256]=mode;r[0x71]=1
      play(r,{id:37,goal:'exit'})
    }
    r[0x71]=0;r[256]=20;r[0xce]=room;r[0xcf]=room>>8;r[93]=8
    for(const [index,[x,y,pad,duration]] of moves.slice(0,jump+2).entries()){
      r[148]=x;r[149]=x>>8;r[150]=y;r[151]=y>>8
      const inputs=Array.from({length:duration},()=>play(r,{id:37,goal:'exit'}))
      if(index===jump){
        assert.equal(inputs[0],pad)
        assert.equal(inputs.filter(k=>k&1).length,duration-[5,4,3][skill])
      }else assert.ok(inputs.every(k=>k===pad))
    }
  }
})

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
  const allowed=areaFor('donut').ids
  assert.ok(!allowed.includes(3))
  assert.equal(cape.destination('donut','exit',0,allowed),21)
  assert.equal(cape.destination('donut','exit',1,allowed),4)
  assert.equal(cape.destination('donut','lives',0,allowed),21)
})

test('Key routes prepare equipment, return to their target and skip completed setups',()=>{
  for(const [zone,target,prep,flag,value] of [
    ['donut',9,21,25,2],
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
    if(target===9)dice.push(0,0)
    assert.equal(bot.destination(zone,'key',0,[target,prep],r),target)
    r[flag]=0
    if(target===9)dice.push(0,0)
    assert.equal(bot.destination(zone,'key',0,[target,prep],r),prep)
    assert.notEqual(bot.destination(zone,'key',0,stops,r),target)
  }
})

test('Chocolate Island 2 branches on active play time only, even without the HUD countdown',()=>{
  const r=new Uint8Array(0x20000),game={ram:()=>r,step:()=>0}
  const advance=n=>{while(n--)zoneStep(game,null,0)}
  r[256]=20;r[0x13bf]=36;r.set([39,3,0,0],0xf30)
  advance(39)
  assert.deepEqual([...r.slice(0xf30,0xf34)],[0,3,0,0])
  for(const flag of [0x9d,0x1493,0x13d4]){
    r[flag]=1;advance(40);r[flag]=0
  }
  advance(1)
  assert.deepEqual([...r.slice(0xf30,0xf34)],[39,2,9,9])
  advance(50*40)
  assert.deepEqual([...r.slice(0xf31,0xf34)],[2,4,9])
  r[0x13bf]=35;advance(40)
  assert.deepEqual([...r.slice(0xf31,0xf34)],[2,4,9])
})

test('Carry a key past the green blocks without jumping over the lock',()=>{
  const r=new Uint8Array(0x20000),play=controller(2,areaFor('all'),()=>.46)
  const task={id:21,goal:'key'}
  r[256]=20;r[0x13bf]=21;r[206]=0xd5;r[207]=0xc6;r[148]=16;r[25]=2
  for(let i=0;i<24;i++)play(r,task)
  r[25]=2;r[0x1470]=1;r[148]=4580;r[149]=4580>>8
  assert.equal(play(r,task),130)
  r[148]=4672;r[149]=4672>>8
  assert.equal(play(r,task),66)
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
