import test from 'node:test'
import assert from 'node:assert/strict'
import {atmosphere,shelter} from '../app/public/vectorfall/atmosphere.js'
import {weatherAtlas} from '../app/public/vectorfall/weathering.js'

function capture(sector,d,quality,mobile,motion=true,t=91,fork=false){
  const events=[],fx={}
  for(const kind of ['mist','spread','beam','sprite'])fx[kind]=(...args)=>events.push({kind,args})
  atmosphere(fx,()=>({sector,n:3,fork}),d,t,quality,mobile,motion)
  return events
}

test('sector emitters respect handheld limits, reduced motion and forks',()=>{
  for(const sector of [0,1,2]){
    const rich=capture(sector,60,2,false)
    const medium=capture(sector,60,0,false)
    const low=capture(sector,60,1,false)
    assert.ok(rich.length>medium.length&&medium.length>low.length)
    assert.ok(rich.length>capture(sector,60,2,true).length)
    assert.ok(rich.some(e=>e.kind==='beam'))
    assert.ok(rich.some(e=>e.kind==='mist'))
    assert.equal(capture(sector,60,2,false,true,100,true).length,0)
    assert.deepEqual(capture(sector,60,2,true,false,93),capture(sector,60,2,true,false,221))
    assert.deepEqual(capture(sector,60,2,false),rich)
    for(let d=0;d<3200;d+=7){
      const events=capture(sector,d,2,false)
      assert.ok(events.length<=108)
      for(const event of events)assert.ok(event.args.every(Number.isFinite))
    }
  }
})

test('light adapts continuously at both tunnel mouths even for a spectator cut',()=>{
  for(let d=0;d<6200;d+=.5){
    const value=shelter(d)
    assert.ok(value>=0&&value<=1)
    assert.ok(Math.abs(value-shelter(d+.5))<=.032)
  }
  assert.equal(shelter(61*8),.5)
  assert.equal(shelter(62*8),1)
  assert.equal(shelter(76*8),.5)
})

test('weathering is reproducible and leaves warning and branding cells untouched',()=>{
  function bake(){
    const data=new Uint8ClampedArray(1024*1024*4).fill(100)
    const map=weatherAtlas({getContext:()=>({getImageData:()=>({data}),putImageData(){}})})
    assert.equal(map.image.width,512)
    const result={data,packed:map.image.data}
    map.dispose()
    return result
  }
  const first=bake(),second=bake()
  assert.deepEqual(first,second)
  const {packed,data}=first
  assert.ok(data.slice(512,1024).some(v=>v!==100))
  assert.ok(data.subarray(256*4096,384*4096).every(v=>v===100))
  assert.ok(packed.subarray(320*2048,384*2048).every(v=>v===0))
  const slopes=new Set(),roughness=new Set()
  for(let i=64;i<128;i++){
    const p=(500*512+i)*4
    slopes.add(packed[p]);roughness.add(packed[p+2])
    assert.equal(packed[p+3],255)
  }
  assert.ok(slopes.size>10&&roughness.size>10)
})
