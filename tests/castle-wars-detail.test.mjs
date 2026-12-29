import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DetailLevel} from '../app/public/thronewars/war-detail.js'

test('Castle Wars · Automatik ignoriert Ausreißer und inaktive Fenster',()=>{
  const q=new DetailLevel()
  for(let i=0;i<180;i++)q.sample(0,i%20===0?180:16,true)
  for(let i=0;i<180;i++)q.sample(0,100,false)
  assert.equal(q.level,3)
})

test('Castle Wars · Abstieg erst bei anhaltender Last, Erholung schrittweise',()=>{
  const q=new DetailLevel()
  const run=(n,ms)=>{for(let i=0;i<n;i++)q.sample(0,ms,true)}
  run(119,33);assert.equal(q.level,3)
  run(1,33);assert.equal(q.level,2)
  run(120,33);assert.equal(q.level,1)
  run(719,16);assert.equal(q.level,1)
  run(1,16);assert.equal(q.level,2)
  run(720,16);assert.equal(q.level,3)
  run(6,125);assert.equal(q.level,1)
})

test('Castle Wars · manuelle Grafikstufe hat Vorrang',()=>{
  const q=new DetailLevel()
  for(const mode of [1,2,3]){
    for(let i=0;i<1500;i++)q.sample(mode,i<500?127:16,true)
    assert.equal(q.level,mode)
  }
  q.sample(0,16,true)
  assert.equal(q.level,3)
})
