import {test} from 'node:test'
import assert from 'node:assert/strict'
import {flyingCoinScale,coinSparkles} from '../app/public/kart95/race-effects.js'

test('Compact glints are reduced only during a cluster of visible airborne coins',()=>{
  const list=[{kind:'kart'},{kind:'drop',o:{land:10}},{kind:'drop',o:{}}]
  for(let i=0;i<4;i++){
    assert.equal(coinSparkles(list,10,true,false),3)
    list.push({kind:'drop',o:{land:11+i}})
  }
  assert.equal(coinSparkles(list,10,true,false),1)
  assert.equal(coinSparkles(list,10,false,false),3)
  assert.equal(coinSparkles(list,10,true,true),0)
  assert.equal(coinSparkles(list,11,true,false),3)
})

test('Airborne coin artwork cannot fill the chase camera and returns to world size on landing',()=>{
  for(const height of [224,360,720,1080]){
    const scale=height/3
    assert.ok(1.6*scale*flyingCoinScale(scale,height,16)<=height*.09+1e-8)
    assert.equal(flyingCoinScale(2,height,12),1)
    assert.equal(flyingCoinScale(scale,height,NaN),1)
    let prev=0
    for(let i=12;i>=0;i--){
      const factor=flyingCoinScale(scale,height,i/2)
      assert.ok(factor>=prev&&factor<=1)
      prev=factor
    }
    assert.equal(prev,1)
  }
})
