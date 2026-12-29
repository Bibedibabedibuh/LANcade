import test from 'node:test'
import assert from 'node:assert/strict'
import {draftStep} from '../app/games/funtracks/draft.mjs'
import {crossings} from '../app/games/funtracks/finish.mjs'
import {launch} from '../app/games/funtracks/engine.mjs'

function trial(count=2){
  const poses=Buffer.alloc(160*count),cars=Array.from({length:count},()=>({speed:120}))
  const keys=Buffer.alloc(12),wake=Buffer.alloc(12)
  for(let i=0;i<count;i++){
    poses.writeInt32LE(i===0?0:140,i*160+4)
    poses.writeInt32LE(64,i*160+28)
  }
  const step=()=>draftStep(wake,cars,poses,keys)
  return {poses,cars,keys,step,wake}
}
test('Only the strongest wake applies, builds over time and fades on passing',()=>{
  const {step,wake,poses}=trial(3)
  assert.deepEqual([...step().slice(0,3)],[4,0,0])
  for(let i=0;i<30;i++)step()
  assert.equal(wake[0],100)
  poses.writeInt32LE(210,4)
  assert.equal(step()[0],94)
  for(let i=0;i<16;i++)step()
  assert.equal(wake[0],0)
})
test('Motion, alignment, track segments, height and control state limit the wake',()=>{
  for(const [offset,value] of [[4,60],[4,390],[8,60],[12,62],[20,1800],[92,300]]){
    const {poses,step}=trial()
    poses.writeInt32LE(value,160+offset)
    assert.equal(step()[0],0)
  }
  for(const flag of [1,2,4,8,16,32,128]){
    const {poses,step}=trial()
    step()
    poses.writeInt32LE(64|flag,28)
    assert.equal(step()[0],0)
  }
  for(const key of [8,16,64]){
    const {keys,step}=trial()
    keys[0]=key
    assert.equal(step()[0],0)
  }
  for(const field of [{speed:64},{place:1}]){
    const {cars,step}=trial()
    Object.assign(cars[1],field)
    assert.equal(step()[0],0)
  }
  const {poses,step,keys}=trial()
  poses.writeInt32LE(990,92)
  assert.ok(step()[0]>0)
  keys[1]=16
  assert.equal(step()[0],0)
})
test('Photo threshold is strict, freezes the first crossing and preserves dead heats',()=>{
  const r={players:Array(6)},poses=Buffer.alloc(960)
  function cross(slot,finish){
    poses.writeInt32LE(slot,4)
    r.frames=slot*2
    crossings(r,{poses},[{slot,finish}])
  }
  cross(0,30000)
  cross(1,30200)
  assert.equal(r.photo,undefined)
  cross(2,30399)
  assert.deepEqual(r.photo,{gap:199,slots:[1,2]})
  assert.equal(r.shot.poses.readInt32LE(4),1)
  cross(3,30500)
  cross(4,30500)
  cross(5,30528)
  assert.deepEqual(r.photo,{gap:0,slots:[3,4]})
  assert.equal(r.shot.frame,6)
  assert.equal(r.shot.poses.readInt32LE(4),3)
})
test('Native draft comparison accelerates the trailing pair without changing the leaders',{
  skip:process.env.LC_FT_FULL_GRID!=='1',timeout:30000
},async()=>{
  function drive(slipstream){
    return new Promise((resolve,reject)=>{
      const stop=launch({models:[0,0,0,0],total:4,track:2,difficulty:1,obstacles:true,slipstream},s=>{
        if(s.start<0&&s.elapsed>=2240){
          stop()
          resolve(s.cars)
          return
        }
        return ()=>Buffer.alloc(12,4)
      },reject,0)
    })
  }
  const off=await drive(false),on=await drive(true)
  assert.deepEqual(on.slice(0,2),off.slice(0,2))
  for(const i of [2,3]){
    assert.ok(on[i].speed>off[i].speed)
    assert.equal(off[i].draft,0)
    assert.ok(on[i].draft>0&&on[i].draft<=100)
    assert.equal(on[i].charge,off[i].charge)
  }
})
