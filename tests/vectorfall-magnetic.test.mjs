import test from 'node:test'
import assert from 'node:assert/strict'
import {suspension,glide,impact,ionWake,span} from '../app/public/vectorfall/magnetic.js'
import {JUMP,GLIDE,course} from '../app/public/vectorfall/rules.js'
import {synthesize,sampleRate} from '../app/public/vectorfall/sfx.js'

const block=course(31415,{tempo:100,sector:1,mode:'standard',protect:15,events:false})(22)
const jump=(air,n=GLIDE)=>Object.freeze({air,jumpTicks:n})
test('Predicted jump selects the long cue before assignment of jumpTicks',()=>{
  assert.equal(span(jump(1,0),15986,block),GLIDE)
  assert.equal(span(jump(1,0),15874,block),JUMP)
})
test('Normal and chasm envelopes, camera travel and touchdown at both refresh rates',()=>{
  for(const n of [JUMP,GLIDE])for(const stride of [1,2]){
    const update=suspension()
    const long=n===GLIDE
    let peak=0
    for(let i=2;i<n;i+=stride){
      const p=jump(i,n),fx=update(p,i,block,i===2,true)
      peak=Math.max(peak,fx.fov)
      assert.ok(fx.rise>=0&&fx.rise<=2.52&&fx.back<=.85)
      assert.ok(fx.shadow===0||i>n*.48)
      assert.ok(fx.pre===0||i>n-9)
      assert.ok(glide(p,i,block)<=(long?1:.35))
    }
    assert.ok(peak>(long?4:1)&&peak<=(long?5:2))
    const deck=jump(0,0)
    assert.ok(update(deck,n,block,false,true).pulse>0)
    assert.ok(update(deck,n+5,block,false,true).settle<0)
    assert.ok(update(deck,n+12,block,false,true).settle>0)
    assert.equal(update(deck,n+21,block,false,true),null)
    assert.ok(impact(n,true)>impact(n,false))
  }
})
test('Cuts and deaths do not simulate a touchdown. Reduced motion keeps the camera still',()=>{
  const update=suspension()
  for(let i=4;i<GLIDE;i+=4){
    const fx=update(jump(i),i,block,false,false)
    for(const key of ['fov','back','rise','camera','settle'])assert.ok(!fx[key])
  }
  assert.equal(update(jump(0),GLIDE,block,true,true),null)
  update(jump(37),61,block,false,true)
  assert.equal(update({...jump(39),exit:62},62,block,false,true),null)
  assert.equal(update(jump(0),63,block,false,true),null)
})
test('Wake stays within the sprite pool and uses fewer particles on handhelds',()=>{
  const update=suspension()
  let totals=[0,0]
  for(let t=2;t<GLIDE+21;t++){
    const fx=update(jump(t<GLIDE?t:0),t,block,false,true)
    for(const small of [false,true]){
      let count=0
      const record=(...args)=>{assert.ok(args.every(Number.isFinite));count++}
      ionWake(fx,{spread:record,deck:record,spark:record,mist:record,beam:record},33,0,1,t,0,small,true)
      assert.ok(count<40)
      totals[+small]+=count
    }
  }
  assert.ok(totals[1]>0&&totals[0]>totals[1])
})
test('Launch and landing one-shots remain bounded, stereo and click-free at the tail',()=>{
  for(const k of ['jump','jumpGap','land','landGap','landHard']){
    const [left,right]=synthesize(k)
    assert.ok(left.length>.3*sampleRate)
    assert.ok(left.every(x=>Math.abs(x)<=1)&&right.every(x=>Math.abs(x)<=1))
    assert.ok(left.some((x,i)=>Math.abs(x-right[i])>.015))
    assert.ok(Math.abs(left.at(-1))<.001&&Math.abs(right.at(-1))<.001)
  }
})
