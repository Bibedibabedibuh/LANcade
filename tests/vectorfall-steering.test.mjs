import test from 'node:test'
import assert from 'node:assert/strict'
import {pilot,move,step,smooth} from '../app/public/vectorfall/rules.js'
import {laneMotion,chaseLane,followLane} from '../app/public/vectorfall/steering.js'

const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,`${x} vs ${y}`)
const diff=a=>a.slice(1).map((x,i)=>x-a[i])
const peakJerk=a=>Math.max(...diff(diff(diff(a))).map(Math.abs))

for(const dt of [1,2])for(const v of [180,720]){
  test(`lane change at ${v} km/h, ${60/dt} fps eases hull and camera without changing timing`,()=>{
    const p=pilot({},0,{mode:'standard'}),model={},slide=laneMotion(),pan=chaseLane()
    const raw=[],body=[],before=[],after=[]
    let eye=0
    for(let t=0;t<=60;t++){
      if(t===3)move(p,'right',3,t)
      step(p,t,3,v)
      close(p.x,smooth(Math.min(1,Math.max(0,t-2)/(v===180?11:8))))
      if(t%dt)continue
      const state=structuredClone(p)
      eye+=(p.x-eye)*(1-Math.exp(-dt*.38))
      const x=slide(model,p,dt,false)
      raw.push(p.x);body.push(x);before.push(eye);after.push(pan(model,dt,false))
      assert.deepEqual(p,state)
      assert.ok(Math.abs(x-p.x)<.2)
    }
    for(const samples of [body,after]){
      assert.ok(diff(samples).every(d=>d>=-1e-9))
      assert.ok(samples.at(-1)>.99999)
    }
    assert.ok(peakJerk(body)<peakJerk(raw))
    assert.ok(peakJerk(after)<peakJerk(before))
    assert.ok(peakJerk(body.map((x,i)=>x-after[i]))<peakJerk(raw.map((x,i)=>x-before[i])))
  })
}

test('ramp sampling is independent of frame rate, including pauses',()=>{
  const slow=followLane(.4),fast=followLane(.4)
  slow(0,0);fast(0,0)
  for(let i=1;i<=5;i++){
    fast(i-.5,1)
    close(fast(i,1),slow(i,2))
    close(fast(i,0),slow(i,0))
  }
})

test('countersteering, fractional ticks, cuts, warp and reduced motion',()=>{
  const model={},slide=laneMotion(),pan=chaseLane()
  const p=pilot({},0,{mode:'standard'})
  slide(model,p,0,true);pan(model,0,true)
  let positive=false,negative=false
  for(let t=1;t<=56;t++){
    if(t===1||t===6)move(p,t===1?'right':'left',3,t)
    step(p,t,3,720)
    const x=slide(model,p,1,false,.5,720)
    if(t===1)close(model.laneTarget,smooth(1.5/8))
    const eye=pan(model,1,false)
    assert.ok(x>=-1e-8&&x<=1&&eye>=-1e-8&&eye<=1)
    positive||=model.turn>.5
    negative||=model.turn<-.5
  }
  assert.ok(positive&&negative)
  close(model.laneX,0)
  Object.assign(p,{warp:{at:57},x:-1,to:-1})
  close(slide(model,p,1,false),-1)
  close(pan(model,1,true),-1)
  Object.assign(p,{x:1,to:1})
  close(slide(model,p,0,true),1)
  close(pan(model,0,true),1)
})
