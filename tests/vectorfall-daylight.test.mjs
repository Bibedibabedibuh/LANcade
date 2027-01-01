import test from 'node:test'
import assert from 'node:assert/strict'
import {daylight} from '../app/public/vectorfall/daylight.js'
import {flurry} from '../app/public/vectorfall/atmosphere.js'
import {flybys} from '../app/public/vectorfall/activity.js'

test('Outdoor projection is deterministic after rebasing, interpolates all eight skies and fades under cover',()=>{
  const sun=daylight()
  for(let i=0;i<8;i++){
    for(let k=0;k<=20;k++){
      sun.update(i,(i+1)%8,k/20,6,-3,8794,.25)
      assert.ok(Math.abs(sun.dir.length()-1)<1e-6)
      assert.equal(sun.params.x,.75)
      assert.ok(sun.params.w>=.18&&sun.params.w<=.84)
    }
    const before=sun.params.clone()
    sun.update(3,5,.3,1,1,2,1)
    assert.equal(sun.params.x,0)
    sun.update(i,(i+1)%8,1,6,-3,8794,.25)
    assert.deepEqual(sun.params,before)
  }
  assert.equal(sun.map.image.data.length,256*256*4)
  sun.close()
})

test('Snow streaks lengthen with speed without adding particles, and stay outside indoor and split sections',()=>{
  function flakes(v,mobile=false,fork=false,d=72){
    const hits=[]
    flurry({spark:(...args)=>hits.push(args)},()=>({sector:3,fork}),d,132,v,2,mobile,0,2.61)
    return hits
  }
  const slow=flakes(180),fast=flakes(720)
  assert.ok(fast.length>25&&fast.length<=150)
  assert.deepEqual(fast,flakes(720))
  assert.equal(slow.length,fast.length)
  assert.ok(flakes(720,true).length<fast.length)
  assert.equal(flakes(720,false,true).length,0)
  assert.equal(flakes(720,false,false,524).length,0)
  assert.ok(fast.every(row=>row.every(Number.isFinite)))
  assert.ok(fast.reduce((s,row)=>s+row[4],0)>slow.reduce((s,row)=>s+row[4],0)*2)
})

test('Orbital traffic moves independently, leaves clearance and yields to gameplay',()=>{
  const traffic=(t,room=true,fork=false,lite=false)=>{
    const parts=[]
    flybys((...row)=>parts.push(row),{spread(){}},{band:()=>({sector:6,fork}),width:()=>8},80,t,lite,()=>room)
    return parts
  }
  const parts=traffic(115)
  assert.equal(parts.length,3)
  assert.ok(parts.every(row=>row[11]?.startsWith('Relay')))
  assert.match(parts[0][11],/^Relay(Scope|Dish)$/)
  assert.ok(parts.every(([z,x,y,w,h,l])=>[z,x,y,w,h,l].every(Number.isFinite)&&x>8&&y>2))
  assert.deepEqual(parts,traffic(115))
  assert.notDeepEqual(parts,traffic(122))
  assert.deepEqual(traffic(115,false),[])
  assert.deepEqual(traffic(115,true,true),[])
  assert.equal(traffic(115,true,false,true).length,2)
})
