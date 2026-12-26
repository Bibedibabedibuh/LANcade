import test from 'node:test'
import assert from 'node:assert/strict'
import {motion,groups,footY} from '../app/public/jumpprix/echoes.js'
import {fps} from '../app/public/jumpprix/machine.js'
import {place} from '../app/public/jumpprix/goals.js'
import {zones} from '../app/public/jumpprix/zones.js'
import {position} from '../app/games/jumpprix/world.mjs'

const guest={id:'guest',online:true,scene:'level',room:1,map:1,level:42,x:10,y:20,mapX:152,mapY:136}
const now=t=>t*1000/fps

test('Yoshi’s Island 2 keeps ghost feet on the same ground through mounting and dismounting',()=>{
  const track=motion()
  const walking={...guest,y:352,cy:192,mounted:false}
  const riding={...walking,y:336,mounted:true}
  for(const [t,p] of [[0,walking],[4,riding],[8,walking]]){
    track.push({round:1,t,players:[p]},now(t))
    assert.equal(footY(p)-p.cy,192)
  }
  for(let t=5;t<=13;t++){
    const sample=track.sample(walking,now(t))
    assert.equal(footY(sample)-walking.cy,192)
  }
  assert.equal(footY({...riding,y:304,air:true})-walking.cy,160)
  assert.equal(footY({...riding,scene:'map',y:136}),144)
})

test('Keep the overworld entrance when entering a subroom and name every playable course',()=>{
  const ram=Buffer.alloc(189)
  ram.set([20,0,1,42,1])
  ram.writeUInt16LE(520,8)
  ram.set([152,0,136,0],16)
  const p=position(ram)
  assert.deepEqual([p.x,p.mapX,p.mapY,place(p)],[520,152,136,'Yoshi’s Island 2'])
  for(const z of Object.values(zones)){
    for(const level of z.levels||[]){
      assert.doesNotMatch(place({...p,level:Array.isArray(level)?level[1]:level}),/^Level /)
    }
  }
})

test('Interpolate every tick between packets, stop at the last sample, reset on warps',()=>{
  const track=motion()
  function push(t,delta={}){
    const p={...guest,x:10+2*t,y:20+t,...delta}
    track.push({round:1,t,players:[p]},now(t))
    return p
  }
  push(0)
  const p=push(4)
  for(let t=5;t<=9;t++){
    const sample=track.sample(p,now(t))
    assert.ok(Math.abs(sample.x-2*t)<.001)
    assert.ok(Math.abs(sample.y-15-t)<.001)
  }
  assert.equal(track.sample(p,now(11)).x,p.x)
  const changed=push(12,{room:2})
  assert.equal(track.sample(changed,now(12)),changed)
  const warp=push(16,{room:2,x:500})
  assert.equal(track.sample(warp,now(16)),warp)
  push(20,{online:false})
  const back=push(24,{room:2,x:505})
  assert.equal(track.sample(back,now(24)),back)
})

test('Group nearby bots and mark shared entrances, preferring a human in the same room',()=>{
  const me={...guest,id:'host'}
  const bots=Array.from({length:11},(_,i)=>({...guest,id:i,difficulty:2,x:10+i}))
  const players=[me,...bots,{...guest,id:'offline',online:false},{...guest,id:'elsewhere',room:2,map:2}]
  const track=motion()
  const level=groups(players,me,me,track,0)
  assert.equal(level.runners.length,1)
  assert.equal(level.runners[0].count,11)
  assert.equal(level.pins.size,0)
  const map=groups([...players,guest],me,{...me,scene:'map'},track,0)
  assert.equal(map.pins.size,1)
  assert.equal(map.pins.get(42).count,12)
  assert.equal(map.pins.get(42).p,guest)
  assert.equal(map.runners.length,0)
})
