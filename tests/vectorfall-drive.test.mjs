import test from 'node:test'
import assert from 'node:assert/strict'
import {pickupValue} from '../app/public/vectorfall/audio.js'
import {drivePulse} from '../app/public/vectorfall/drive.js'
import {PAD} from '../app/public/vectorfall/rules.js'
import {lengths,sampleRate,synthesize} from '../app/public/vectorfall/sfx.js'

test('boost and brake are opposite, instantaneous and confined to the pad window',()=>{
  const p={pad:1,padAt:148}
  assert.equal(drivePulse(p,147),0)
  assert.ok(drivePulse(p,148)>0)
  assert.equal(drivePulse(p,160),1)
  assert.equal(drivePulse({...p,exit:153},160),0)
  assert.equal(drivePulse(p,148+PAD),0)
  for(let i=0;i<PAD;i+=.25){
    const value=drivePulse(p,148+i)
    assert.ok(value>0&&value<=1)
    assert.equal(drivePulse({...p,pad:-1},148+i),-value)
  }
  assert.ok(drivePulse(p,147+PAD)<.03)
})

test('only collected energy triggers the item sound, even with concurrent awards',()=>{
  const prev={total:10,near:1,perfect:0}
  for(const reward of [0,2,5,10])for(const extra of [0,1]){
    assert.equal(pickupValue({total:10+reward+extra*7,near:1+extra,perfect:extra},prev),reward)
  }
  assert.equal(pickupValue(null,prev),0)
})

test('explosion retains a centred pressure wave and low tail after mono downmix',()=>{
  const [left,right]=synthesize('blast')
  // Difference of two single-pole low passes. Guard the relative energy of
  // both impacts and the roll-off separately from the master volume.
  const power=[0,0,0,0]
  let fast=0,slow=0
  for(let i=0;i<sampleRate;i++){
    const mono=(left[i]+right[i])*.5
    fast+=.035*(mono-fast);slow+=.008*(mono-slow)
    power[Math.floor(i*4/sampleRate)]+=(fast-slow)**2
  }
  assert.ok(power[0]>500&&power[1]>310&&power[2]>130&&power[3]>45)
  assert.ok(power.every((v,i)=>!i||v<power[i-1]))
})

test('all cue buffers are stereo and reproducible, end silently and survive mono playback',()=>{
  for(const name in lengths){
    const [a,b]=synthesize(name)
    assert.deepEqual(a,synthesize(name)[0])
    assert.equal(a.length,b.length)
    let energy=0,stereo=0
    for(let i=0;i<a.length;i++){
      energy+=(a[i]+b[i])**2*.25;stereo+=Math.abs(a[i]-b[i])
      assert.ok(Math.max(Math.abs(a[i]),Math.abs(b[i]))<=1)
    }
    assert.ok(energy/a.length>.01&&stereo>10,name)
    assert.ok(Math.abs(a.at(-1))<.001&&Math.abs(b.at(-1))<.001)
  }
})
