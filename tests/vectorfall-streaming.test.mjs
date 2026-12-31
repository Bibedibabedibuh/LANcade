import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../app/public/triggerfriends/three.module.min.js'
import {compileLayer,section,route,trackPath,boxMaterial,boxes} from '../app/public/vectorfall/route.js'
import {course} from '../app/public/vectorfall/rules.js'
import {roadStream} from '../app/public/vectorfall/stream.js'
import {kineticBatch} from '../app/public/vectorfall/kinetic.js'
import {districtMotion} from '../app/public/vectorfall/activity.js'

function track(s=0){
  const r={tempo:100,sector:s,mode:'standard',protect:0,events:true}
  return route(course(31415,r),r,0)
}
function rig(){
  const stage=new T.Group(),parts=[]
  const item=section(stage,new T.MeshBasicMaterial(),boxMaterial(null),{
    place(id,m,z){parts.push(id,z,...m.elements)}
  })
  const [inst,mesh]=stage.children,geo=mesh.geometry
  function snapshot(){
    parts.length=0;item.show(true,null)
    return [parts.slice(),geo.index.array.slice(0,geo.drawRange.count),
      ...Object.values(geo.attributes).map(a=>a.array.slice(0,geo.drawRange.count/6*4*a.itemSize)),
      ...[inst.instanceMatrix,inst.instanceColor,inst.geometry.attributes.cell].map(a=>a.array.slice(0,inst.count*a.itemSize))]
  }
  return {item,geo,snapshot}
}

test('LOD updates retain the road and reproduce fresh section attributes after slab transfers',()=>{
  const warm=rig(),cold=rig()
  let scratch
  for(const s of [0,1,2]){
    const path=track(s),workerPath=trackPath(structuredClone(path.sections))
    for(const start of [0,64,128,320,512,1024,1216,1280,640]){
      for(const lite of [true,false]){
        const base=compileLayer(start,workerPath,null,lite)
        for(const level of [-1,0,1,0]){
          const overlay=compileLayer(start,workerPath,level,lite,scratch)
          const packet={overlay,base:level<0?base:null}
          const copy=structuredClone(packet,{transfer:level<0?[base.buffer,overlay.buffer]:[overlay.buffer]})
          warm.item.build(start,path,level,lite,copy)
          if(level>=0&&copy.overlay.cells[24])assert.ok(warm.geo.attributes.position.updateRanges[0].start>0)
          scratch=copy.overlay.buffer
          new Uint8Array(scratch).fill(127)
          cold.item.build(start,track(s),level,lite)
          assert.deepEqual(warm.snapshot(),cold.snapshot())
        }
      }
    }
  }
})

test('worker deadlines, stale replies and a blocked module worker all use local fallback',()=>{
  const original=globalThis.Worker,frames=[],messages=[]
  let fake
  globalThis.Worker=class {
    constructor(){fake=this}
    postMessage(m){messages.push(m)}
    terminate(){this.stopped=true}
  }
  const item={build(start,path,detail,lite,data){frames.push(data?.id??0)}}
  try{
    const path=track(),stream=roadStream()
    stream.plan(path,20,6,false,true)
    const request=messages.find(x=>x.detail===-1)
    stream.apply(item,7,path,-1,false,false)
    fake.onmessage({data:{...request,overlay:{buffer:new ArrayBuffer(4)}}})
    stream.plan(path,98,7,false,true)
    const next=messages.find(x=>x.start===512)
    fake.onmessage({data:{...next,overlay:{buffer:new ArrayBuffer(4)}}})
    stream.apply(item,8,path,-1,false,false)
    const other=track(1)
    stream.plan(other,20,6,true,false)
    fake.onmessage({data:{...request,overlay:{buffer:new ArrayBuffer(4)}}})
    stream.apply(item,7,other,-1,true,false)
    fake.onerror({preventDefault(){}})
    assert.ok(fake.stopped)
    globalThis.Worker=class {constructor(){throw Error('disabled')}}
    const offline=roadStream()
    offline.plan(path,20,6,false,true);offline.apply(item,7,path,-1,false,false)
    assert.deepEqual(frames,[0,next.id,0,0])
    offline.stop();stream.stop()
  }finally{if(original)globalThis.Worker=original;else delete globalThis.Worker}
})

test('recycled motion slots clear their shader parameters before gameplay objects reuse them',()=>{
  const mesh=boxes(new T.Group(),boxMaterial(null),760,true),light={spread(){},spark(){}}
  const move=districtMotion(mesh.put,light,kineticBatch(mesh))
  const path={width:()=>6,band:()=>({sector:2})},attr=mesh.mesh.geometry.attributes.vfMotion
  move(path,64,350,false,false,null)
  const count=mesh.mesh.count
  assert.ok(count>0&&attr.getX(0)>0)
  mesh.mesh.count=0
  for(let i=0;i<count;i++)mesh.put(64,0,1,1,1,1,'#ffffff')
  move(path,64,0,false,false,{intersectsSphere:()=>false})
  assert.equal(mesh.mesh.material.userData.tick.value,0)
  assert.ok(attr.array.slice(0,4*count).every(x=>x===0))
})
