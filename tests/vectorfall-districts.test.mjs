import test from 'node:test'
import assert from 'node:assert/strict'
import {areaAt,areas,architecture} from '../app/public/vectorfall/districts.js'
import {districtMotion} from '../app/public/vectorfall/activity.js'
import {inside,bridgeAt} from '../app/public/vectorfall/scenery.js'

test('all 24 architectural bays recur deterministically at safe anchors',()=>{
  const keys=new Set()
  assert.equal(new Set(areas.flat()).size,24)
  for(let j=1;j<1900;j+=4){
    const id=areaAt(j),z=j*8+4
    assert.equal(id===3,inside(z))
    assert.equal(id===2,bridgeAt(j))
    for(let sector=0;sector<3;sector++){
      const key=areas[sector][id]
      if(keys.has(key))continue
      keys.add(key)
      const build=(detail,lite)=>{
        const output=[]
        const capture=(...args)=>output.push(args)
        architecture(capture,capture,z,j,6,sector,id,detail,lite)
        for(const v of output.flat(2))assert.ok(Number.isFinite(v)||typeof v==='string'||typeof v==='boolean')
        return output
      }
      const full=build(1,false),small=build(1,true)
      assert.ok(full.length>0&&small.length<=full.length,key)
      assert.ok(build(-1,true).length<=full.length,key)
      assert.deepEqual(build(1,false),full)
    }
  }
  assert.equal(keys.size,24)
})

test('district animation stays outside the track, respects culling and repeats for a frozen clock',()=>{
  let trace=[]
  const capture=(...args)=>trace.push(args)
  const move=districtMotion((...args)=>{
    const [,x,h,w,height]=args
    assert.ok(Math.abs(x)-w/2>6||h-height/2>5.5)
    capture(...args)
  },{spark:capture,spread:capture})
  const hidden={intersectsSphere:()=>false}
  for(let sector=0;sector<3;sector++){
    const path={width:()=>6,band:()=>({sector})}
    for(let d=0;d<3072;d+=32){
      trace=[];move(path,d,0,false,false,hidden)
      assert.equal(trace.length,0)
      move(path,d,0,false,false,null)
      const frozen=trace
      trace=[];move(path,d,78,false,false,null)
      assert.ok(trace.length<=100)
      trace=[];move(path,d,0,false,false,null)
      assert.deepEqual(trace,frozen)
      trace=[];move(path,d,0,true,true,null)
      assert.ok(trace.length<=frozen.length)
    }
  }
})
