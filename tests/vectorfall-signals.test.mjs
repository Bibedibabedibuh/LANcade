import test from 'node:test'
import assert from 'node:assert/strict'
import {laneWarning,movingGate} from '../app/public/vectorfall/hazards.js'
import {tile} from '../app/public/vectorfall/art.js'
import {signature,warningLevels,lengths,warningTicks,sampleRate,synthesize} from '../app/public/vectorfall/sfx.js'

test('two converging rails follow only the threatened lane, including on either fork',()=>{
  const gap=z=>5+z*.016
  for(const mid of [-10,0,10])for(const hazard of ['traffic','drone','cargo','convoy','collapse',undefined]){
    const gate={tick:100,d:130,closed:[-.5],hazard}
    const draw=(dt,compact=false)=>{
      const spans=[]
      laneWarning(gate,mid,gate.tick-dt,{deck:(...a)=>spans.push(a)},gap,false,compact)
      for(const [z,x,end,y,w1,w2] of spans){
        for(const [at,lateral,w] of [[z,x,w1],[end,y,w2]]){
          const relative=lateral-gap(at)*Math.sign(mid)+2
          assert.ok(Math.abs(relative)+w/2<2&&Math.abs(relative)-w/2>1)
        }
      }
      return spans
    }
    assert.equal(draw(80).length,10)
    assert.equal(draw(30,true).length,6)
    assert.ok(draw(5)[0][7]>draw(70)[0][7])
    assert.equal(draw(-1).length,0)
    assert.equal(draw(95).length,0)
  }
})
test('moving hazards never place a billboard or a stop, lift or duck plate over the model',()=>{
  const fx={beam(){},sprite(){},deck(){},spread(){}}
  for(const [hazard,k] of [['traffic',0],['convoy',1],['collapse',2],['cargo',3],
    ['drone',4],['wave',8],['rotor',6],['rotor',14],['girder',10]]){
    const g={hazard,k,n:5,d:182,tick:100,closed:[-2,0,2]}
    assert.ok(signature(g) in warningLevels)
    for(const t of [18,52,81,100]){
      const emitted=[]
      movingGate(g,0,t,(...a)=>emitted.push(a),fx,()=>0,true,true)
      assert.ok(emitted.length)
      for(const part of emitted){
        assert.ok(![tile.stop,tile.jump,tile.duck].includes(part[7]),hazard)
        assert.notEqual(part[11],'Billboard')
        assert.ok(part.slice(0,6).every(Number.isFinite))
      }
    }
  }
})
test('approach cues have independent PCM and survive through the crossing',()=>{
  const unique=new Set()
  for(const id of Object.keys(warningLevels)){
    assert.ok(lengths[id]>warningTicks/60)
    const [left]=synthesize(id)
    const cross=Math.floor(sampleRate*warningTicks/60)
    const peak=left.subarray(cross-2400,cross).reduce((a,v)=>Math.max(a,Math.abs(v)),0)
    assert.ok(peak>.025,id)
    unique.add(left.slice(7000,7010).join(','))
  }
  assert.equal(unique.size,Object.keys(warningLevels).length)
})
