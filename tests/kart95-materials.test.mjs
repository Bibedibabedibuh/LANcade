import {test} from 'node:test'
import assert from 'node:assert/strict'
import {landscape,lightFrame,mist,wetPatch,bakeMaterials,reflectionAt,materialPixel} from '../app/public/kart95/materials.js'

const road={name:'Mario Circuit',art:{theme:1},surface:x=>x>=0&&x<3.2?128:64}
const style=landscape(road)
const clear={kind:'clear',intensity:0,dusk:0,night:0}
const rain={...clear,kind:'rain',intensity:1}

test('Contact shading stops at the wall and relief follows the native pixels',()=>{
  const pixels=new Uint32Array(2048**2).fill(0xff777777)
  pixels[1000*2048+962]=0xffffffff
  const map=bakeMaterials(road,pixels,style)
  const index=x=>4*(500*1024+x)
  assert.ok(map[index(480)]<96)
  assert.ok(map[index(482)]>160)
  assert.ok(map[index(511)+3]<map[index(506)+3])
  assert.equal(map[index(512)+3],255)
  const ice=landscape({art:{theme:4}})
  assert.ok(ice.gain[2]>ice.gain[0])
  assert.ok(bakeMaterials(road,pixels,ice)[index(504)+2]<map[index(504)+2])
  assert.equal(pixels[1000*2048+962],0xffffffff)
})

test('World noise wraps continuously, rain accumulates and a late join reproduces the same puddles',()=>{
  assert.equal(mist(-.25,-.75),mist(127.75,127.25))
  const start=lightFrame(style,rain,0,true,false)
  const end=lightFrame(style,rain,1200,true,false)
  const join=lightFrame(style,rain,1200,true,false)
  const dry=lightFrame(style,clear,1200,true,false)
  const deluxe=lightFrame(style,rain,1200,false,false)
  let patches=0
  for(let i=-60;i<60;i++){
    const patch=wetPatch(i,i,end)
    assert.equal(patch,wetPatch(i,i,join))
    assert.ok(patch>=wetPatch(i,i,start))
    assert.equal(wetPatch(i,i,dry),0)
    assert.equal(wetPatch(i,i,deluxe),0)
    if(patch>.5)patches++
  }
  assert.ok(patches>0&&patches<120)
  assert.equal(reflectionAt(0,0,128,end),0)
  assert.ok(reflectionAt(0,0,34,dry)>0)
})

test('Clouds require open sky and Ultra. Reduced motion freezes weather detail',()=>{
  const cave=landscape({name:'Hazy Cavern 1',art:{theme:0}})
  assert.equal(lightFrame(cave,clear,120,true,false).clouds,0)
  assert.equal(lightFrame(style,clear,120,false,false).clouds,0)
  assert.equal(lightFrame(style,{...clear,night:1},120,true,false).clouds,0)
  assert.ok(lightFrame(style,clear,120,true,false).clouds>0)
  assert.deepEqual(lightFrame(style,rain,120,true,true),lightFrame(style,rain,1200,true,true))
})

test('Native pickup pixels and gaps bypass material shading at both tile resolutions',()=>{
  const rgb=0xff405060|0
  for(const size of [128,256]){
    const cam={light:lightFrame(style,rain,1200,true,false),cos:1,sin:0,
      mask:new Uint8Array(size**2),details:new Uint8Array([128,128,100,150])}
    for(const k of [5,8,15]){
      cam.mask[0]=k
      assert.equal(materialPixel(rgb,0,0,cam,12),rgb)
    }
    cam.mask[0]=4
    assert.notEqual(materialPixel(rgb,0,0,cam,12),rgb)
  }
})
