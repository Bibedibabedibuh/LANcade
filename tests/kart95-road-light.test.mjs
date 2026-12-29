import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bakeMaterials,landscape,lightFrame,materialPixel} from '../app/public/kart95/materials.js'

const index=(x,y)=>(y*1024+x)*4

test('Wet sand follows the painted coastline inside a tile without wrapping or touching the source',()=>{
  const beach={art:{theme:5},surface:()=>72}
  const pixels=new Uint32Array(2048**2).fill(0xff9cbdce)
  for(let y=0;y<2048;y++)pixels.fill(0xffffad94,y*2048,y*2048+1018)
  const style=landscape(beach),map=bakeMaterials(beach,pixels,style)
  const distance=x=>map[index(x,500)+2]
  assert.equal(distance(0),0)
  assert.equal(distance(1023),255)
  assert.deepEqual([507,508,509,510].map(distance),[104,120,136,152])
  assert.equal(pixels[1000*2048+1017],0xffffad94)
  assert.equal(pixels[1000*2048+1018],0xff9cbdce)
  const cam={mask:new Uint8Array(128**2).fill(4),details:map,cos:1,sin:0}
  const sample=(tick,reduced)=>{
    cam.light=lightFrame(style,{kind:'clear',night:0,dusk:0,intensity:0},tick,false,reduced)
    return materialPixel(0xff9cbdce,1018,1000,cam,12)
  }
  assert.equal(sample(0,true),sample(90,true))
  assert.ok(new Set(Array.from({length:60},(_,i)=>sample(i*3,false))).size>1)
})

test('Asphalt grain stays bounded and does not darken lane paint or coloured kerbs',()=>{
  const road={art:{theme:1},surface:()=>64}
  const pixels=new Uint32Array(2048**2).fill(0xff666666)
  pixels.fill(0xffffffff,0,2048*16)
  pixels.fill(0xff2222ff,2048*16,2048*32)
  const map=bakeMaterials(road,pixels,landscape(road))
  const alpha=(x,y)=>map[index(x,y)+3]
  assert.equal(alpha(75,3),255)
  assert.equal(alpha(75,12),255)
  const samples=Array.from({length:128},(_,x)=>alpha(x,86))
  assert.ok(new Set(samples).size>6)
  assert.ok(Math.min(...samples)>=237)
})
