import test from 'node:test'
import assert from 'node:assert/strict'
import {relief} from '../app/public/triggerfriends/surface.js'
import {Scene} from '../app/public/triggerfriends/three.module.min.js'
import {company} from '../app/public/triggerfriends/operators.js'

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
