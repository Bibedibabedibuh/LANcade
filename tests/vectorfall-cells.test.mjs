import test from 'node:test'
import assert from 'node:assert/strict'
import {charges,cellSurface,powerCell,absorb,receipts} from '../app/public/vectorfall/cells.js'

test('Energy cells use four bounded detail levels, finite UVs and valid geometry',()=>{
  for(const charge of Object.values(charges)){
    assert.equal(charge.parts.length,charge.bars+1)
    for(const [lod,[lo,hi]] of [[20,80],[150,350],[500,1200],[1500,3000]].entries()){
      let count=0
      for(let layer=0;layer<=charge.bars;layer++){
        const a=cellSurface(charge,layer,lod)
        assert.ok(a.index.every(i=>i>=0&&3*i<a.pos.length))
        assert.ok(a.detail.every(Number.isFinite)&&a.pos.every(Number.isFinite))
        assert.equal(a.pos.length*2,a.detail.length*3)
        count+=a.index.length/3
      }
      assert.ok(count>=lo&&count<=hi,'LOD '+lod+' has '+count+' triangles')
    }
  }
})
function pose(value,t,motion,y=.74){
  const parts=[],lights={spark(){},cell(){}}
  powerCell((...a)=>parts.push(a),lights,value,4,0,y,0,t,motion)
  return parts
}
test('Cartridge terminals clear the shutter. Charge bands and bolt remain upright',()=>{
  for(const value of [2,5,10]){
    const charge=charges[value],geos=charge.parts.map((_,i)=>cellSurface(charge,i,3).pos)
    assert.deepEqual(pose(value,0,false),pose(value,120,false))
    for(let t=0;t<380;t+=5){
      const parts=pose(value,t,true)
      assert.equal(parts[0][8],0)
      assert.equal(parts[0][10],0)
      for(const [i,p] of geos.entries()){
        const [,,y,w,h,d,,,a,,b]=parts[i]
        for(let j=0;j<p.length;j+=3){
          const x=w*p[j]*Math.cos(b)+d*p[j+2]*Math.sin(b)
          const height=y+x*Math.sin(a)+h*p[j+1]*Math.cos(a)
          assert.ok(height>0&&height<1.29,value+' height '+height)
        }
      }
    }
  }
})
test('Only a confirmed collection triggers the half-second effect, including at the cap',()=>{
  const receive=receipts(),p={energy:100,total:30,near:0,perfect:0}
  assert.equal(receive(p,0,true),null)
  p.total+=5;p.perfect++
  assert.equal(receive(p,1,false),null)
  p.total+=2;p.near++
  assert.equal(receive(p,2,false),null)
  p.total+=12;p.near++
  assert.deepEqual(receive(p,3,false),{value:10,age:0})
  assert.deepEqual(receive(p,32,false),{value:10,age:29})
  assert.equal(receive(p,33,false),null)
  p.total+=5
  assert.equal(receive(p,34,false).value,5)
  assert.equal(receive(p,35,true),null)
  p.total+=2;p.exit=36
  assert.equal(receive(p,36,false),null)
})
test('Absorption has separate pulse, fragment, engine and reduced-motion cues',()=>{
  for(const value of [2,5,10]){
    const calls=[]
    const fx=Object.fromEntries(['amount','flash','spark','spread','transfer'].map(key=>[key,(...args)=>calls.push(key)]))
    const sample=(age,motion=true)=>{calls.length=0;absorb({value,age},fx,20,0,1,false,motion);return calls}
    assert.deepEqual(sample(2,false),['amount'])
    assert.ok(sample(2).includes('flash'))
    assert.ok(sample(7).filter(x=>x==='spark').length>=12)
    assert.ok(sample(24).includes('transfer'))
  }
})
