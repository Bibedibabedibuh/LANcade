import test from 'node:test'
import assert from 'node:assert/strict'
import {relief,floorFinish,partitionLights} from '../app/public/triggerfriends/surface.js'
import {Scene} from '../app/public/triggerfriends/three.module.min.js'
import {company} from '../app/public/triggerfriends/operators.js'
import {detailAtlas} from '../app/public/triggerfriends/prop-atlas.js'

test('Static prop finishes reuse one padded UV region per material and scene',()=>{
  const atlas=detailAtlas(),slots=[]
  for(const name of ['sheet','fan','basin','carton','keys','weave','slats','invoice','hide']){
    const tile=atlas.slot(name)
    assert.equal(atlas.slot(name),tile)
    assert(tile.span>0&&tile.u>0&&tile.v>0&&tile.u+tile.span<1&&tile.v+tile.span<1)
    for(const other of slots){
      assert(Math.abs(tile.u-other.u)>tile.span||Math.abs(tile.v-other.v)>tile.span)
    }
    slots.push(tile)
  }
  assert.throws(()=>atlas.slot('screen'),/Static prop atlas/)
  assert.deepEqual(detailAtlas().slot('sheet'),slots[0])
})

test('Surface relief wraps each axis separately on rectangular floors',()=>{
  const width=7,height=5
  const data=new Uint8ClampedArray(width*height*4)
  const surface={width,height,getContext:()=>({getImageData:()=>({data})})}
  data[0]=255
  const normals=relief(surface,.005)
  const at=(x,y)=>Array.from(normals.slice((x+y*width)*4,(x+y*width+1)*4))
  assert.equal(normals.length,data.length)
  assert.deepEqual(at(0,0),[128,128,255,255])
  assert(at(1,0)[0]>128&&at(width-1,0)[0]<128)
  assert(at(0,1)[1]<128&&at(0,height-1)[1]>128)
  assert.deepEqual(at(width-1,height-1),[128,128,255,255])
})

test('Finish mask follows clipped canal tiles, not bridges, paint or grass',()=>{
  const width=10,height=6,mask=floorFinish(width,height,2)
  mask.paint(9,-1,-1,8,6)
  mask.paint(9,1,0,2,3,true)
  mask.paint(13,.5,1,3,1)
  const surface={width,height,getContext:()=>({getImageData:()=>({data:new Uint8Array(4*width*height)})})}
  const packed=relief(surface,.005,mask.data)
  const at=(x,y)=>packed[(y*width+x)*4+3]
  assert.equal(at(2,0),255)
  assert.equal(at(5,5),255)
  assert(at(3,2)<180&&at(3,2)>at(0,0))
  assert.equal(at(6,0),at(9,5))
  assert.deepEqual(packed.filter((_,i)=>i%4!==3),relief(surface,.005).filter((_,i)=>i%4!==3))
})

test('Office wall fixtures and light pools share spacing and warm wing threshold',()=>{
  const lights=[]
  const collect=(...args)=>lights.push(args)
  partitionLights(42,8,1,2,1,collect)
  assert.equal(lights.length,0)
  partitionLights(42,8,12,2,1,collect)
  assert.deepEqual(lights,[[39,9,false,6],[45,9,true,6]])
})

test('Local light changes visible uniforms independently of pose and is reset between frames',()=>{
  const scene=new Scene(),sampled=[]
  let warm=true
  const rigs=company(scene,{sample(x,y,tint){sampled.push(x);tint.setRGB(warm?1.32:1,1,1)}})
  const view={x:0,y:0,w:8,h:8}
  const p={id:'a',x:3,y:4,model:4,role:0,a:.12,weapon:4}
  function frame(){
    rigs.update(view,[p,{...p,id:'hidden',x:40}],80)
    const mesh=scene.children[0]
    return [mesh.instanceColor.array[0],mesh.instanceColor.array[1],...mesh.instanceMatrix.array.slice(0,16)]
  }
  try{
    const first=frame()
    warm=false
    const second=frame()
    assert.deepEqual(sampled,[3,3])
    assert(first[0]>second[0])
    assert.deepEqual(first.slice(1),second.slice(1))
    warm=true
    assert.deepEqual(frame(),first)
  }finally{rigs.dispose()}
})
