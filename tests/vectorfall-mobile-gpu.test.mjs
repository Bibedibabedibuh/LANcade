import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../app/public/triggerfriends/three.module.min.js'
import {blockers} from '../app/public/vectorfall/occlusion.js'
import {frameGate} from '../app/public/vectorfall/pacing.js'
import {doubleBuffer} from '../app/public/vectorfall/buffers.js'
import {spriteLimits} from '../app/public/vectorfall/sprites.js'
import {sectionVisibility} from '../app/public/vectorfall/visibility.js'
import {Panels} from '../app/public/vectorfall/art.js'
import {boxes,boxMaterial} from '../app/public/vectorfall/route.js'

test('pacing preserves 60 and 30 Hz deadlines across display rates and pauses',()=>{
  for(const hz of [60,90,120,144])for(const fps of [30,60]){
    const due=frameGate(),period=1000/fps,frames=[]
    for(let i=0;i<10*hz;i++)if(due(1000*i/hz,period))frames.push(i)
    assert.equal(frames.length,fps*10)
    for(let i=1;i<frames.length;i++){
      const gap=frames[i]-frames[i-1]
      assert.ok(gap>=Math.floor(hz/fps)&&gap<=Math.ceil(hz/fps))
    }
    assert.ok(due(20000,period))
    assert.ok(!due(20001,period))
    assert.ok(due(20000+period,period))
  }
})

test('wall coverage requires full containment in front-facing projected area',()=>{
  const cover=blockers(),camera=new T.PerspectiveCamera(),stage=new T.Group()
  const box=(x,z)=>new T.Box3(new T.Vector3(x-1,-1,z-1),new T.Vector3(x+1,1,z+1))
  const wall=[-2,-2,-5,2,-2,-5,2,2,-5,-2,2,-5]
  cover.begin(camera,stage)
  cover.add(wall,0)
  assert.ok(cover.hidden(box(0,-11)))
  for(const visible of [box(0,-4),box(4,-10),box(12,-10),box(NaN,-10)])assert.ok(!cover.hidden(visible))
  cover.begin(camera,stage)
  cover.add([...wall.slice(0,6),...wall.slice(9),...wall.slice(6,9)],0)
  assert.equal(cover.size,0)
  stage.position.z=1000;cover.begin(camera,stage)
  cover.add(wall.map((x,i)=>i%3===2?x-1000:x),0)
  assert.ok(cover.hidden(box(0,-1011)))
})

test('fitting bounds include protrusions at the correct matrix offset',()=>{
  const f={matrix:new T.Matrix4().makeTranslation(3,5,-12),box:new T.Box3()}
  const strips=new Panels(null,2),batch=boxes(new T.Group(),boxMaterial(null),2)
  const visibility=sectionVisibility(strips,batch,[f])
  visibility.begin();visibility.finish()
  assert.ok(f.box.containsPoint(new T.Vector3(3.74,5,-12)))
  assert.ok(f.box.min.toArray().every(Number.isFinite))
  assert.ok(!f.box.containsPoint(new T.Vector3(4,5,-12)))
})

test('dynamic geometry alternates GPU stores sharing CPU data and preserves short draws',()=>{
  const source=new T.BufferGeometry(),mesh=new T.Mesh(source)
  source.setAttribute('position',new T.BufferAttribute(new Float32Array(24),3))
  source.setIndex([0,1,2,0,2,3])
  const pair=doubleBuffer(source)
  source.setDrawRange(0,6);pair.publish(mesh,4)
  const next=mesh.geometry
  assert.notEqual(next,source)
  assert.equal(next.attributes.position.array,source.attributes.position.array)
  pair.publish(mesh,4);assert.equal(mesh.geometry,source)
  source.setDrawRange(0,3);pair.publish(mesh,3)
  assert.equal(mesh.geometry,next)
  assert.equal(next.drawRange.count,3)
  assert.equal(next.attributes.position.updateRanges[0].count,9)
  let disposed=0
  for(const g of [source,next])g.addEventListener('dispose',()=>disposed++)
  pair.close();mesh.geometry.dispose();assert.equal(disposed,2)
})

test('atlas trim keeps the original pivot, transparent margins and faint alpha',()=>{
  const data=new Uint8ClampedArray(512*256*4)
  data[(128*512+1)*4+3]=1
  data[(64*512+64)*4+3]=255
  const limits=spriteLimits({image:{getContext:()=>({getImageData:()=>({data})})}})
  assert.deepEqual(limits[0],[1,1])
  assert.ok(limits[4][0]>.06&&limits[4][0]<.1)
})
