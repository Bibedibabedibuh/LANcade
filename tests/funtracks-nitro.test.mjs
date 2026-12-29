import test from 'node:test'
import assert from 'node:assert/strict'
import {available,launch} from '../app/games/funtracks/engine.mjs'
import {nitroField} from '../app/games/funtracks/nitro.mjs'
import {bottleId} from '../app/public/funtracks/nitro.js'

test('One shared pickup, nearest eligible car, eight seconds until respawn',()=>{
  const field=nitroField([[0,0,0]]),cars=[{charge:30},{charge:85}]
  const poses=Buffer.alloc(384),keys=Buffer.alloc(12)
  poses.writeInt32LE(24,4)
  poses.writeInt32LE(10,164)
  poses.fill(77,320)
  const tick=(ms,green=true)=>field.tick(cars,poses,ms,green,keys)
  const base=tick(-1,false)
  assert.equal(base.readInt32LE(320),bottleId)
  assert.deepEqual(base.subarray(352),poses.subarray(320))
  assert.equal(tick(200).readInt32LE(320),-1)
  assert.equal(cars[1].nitroGain,15)
  assert.deepEqual(cars.map(c=>c.nitro),[0,1])
  assert.deepEqual([...field.awards.slice(0,2)],[0,35])
  assert.equal(tick(8199).readInt32LE(320),-1)
  assert.equal(field.awards[1],0)
  cars[1].charge=100
  keys[1]=16 // retired cars cannot compete for a reserve pickup
  keys[0]=16
  assert.equal(tick(8200).readInt32LE(320),bottleId)
  keys[0]=0
  poses.writeInt32LE(120,8)
  assert.equal(tick(8300).readInt32LE(320),bottleId)
  poses.writeInt32LE(20,8)
  poses.writeInt32LE(2,124)
  assert.equal(tick(8400).readInt32LE(320),bottleId)
  poses.writeInt32LE(0,124)
  cars[0].turbo=1
  assert.equal(tick(8500).readInt32LE(320),-1)
  assert.equal(field.awards[0],0)
  cars[0].turbo=0
  tick(8600)
  assert.equal(field.awards[0],35)
  tick(8700)
  assert.equal(field.awards[0],0)
  assert.deepEqual(cars.map(c=>c.nitro),[1,1])
})

test('A full tank banks up to 100%, holds through boost and credits only once',()=>{
  const field=nitroField([[0,0,0]]),car={charge:100,turbo:0}
  const poses=Buffer.alloc(192),keys=Buffer.alloc(12)
  const tick=ms=>field.tick([car],poses,ms,true,keys).readInt32LE(160)
  for(const [i,reserve] of [35,70,100].entries()){
    assert.equal(tick(i*8000),-1)
    assert.equal(car.nitroReserve,reserve)
    assert.equal(car.nitroGain,i===2?30:35)
    assert.equal(field.awards[0],0)
  }
  assert.equal(tick(24000),bottleId)
  assert.equal(car.nitro,3)
  poses.writeInt32LE(101,4)
  car.turbo=1
  for(const charge of [100,61,0]){
    car.charge=charge
    tick(25000-charge)
    assert.equal(car.nitroReserve,100)
    assert.equal(field.awards[0],0)
  }
  car.turbo=0
  tick(25028)
  assert.equal(field.awards[0],100)
  car.charge=100
  tick(25056)
  assert.equal(field.awards[0],0)
  assert.equal(car.nitroReserve,0)
  assert.equal(car.nitro,3)
})

function sprint(track,boostMode,ignite=15){
  return new Promise((resolve,reject)=>{
    const samples=[]
    const stop=launch({models:[0],total:1,difficulty:1,obstacles:true,track,boostMode},s=>{
      if(s.start<0)samples.push(s.cars[0])
      if(samples.length===131){stop();resolve(samples);return}
      return ()=>{
        const keys=Buffer.alloc(12)
        keys[0]=samples.length>=ignite&&samples.length<ignite+5?68:4
        return keys
      }
    },reject,0)
  })
}
for(const track of [2,7])test('Full tank stores the first bottle on track '+track,{skip:!available},async()=>{
  const samples=await sprint(track,'expanded',Infinity)
  const first=samples.findIndex(p=>p.nitro>0)
  assert.ok(first>0&&first<120)
  for(const p of samples.slice(first)){
    assert.equal(p.charge,100)
    assert.equal(p.nitroReserve,35)
    assert.equal(p.nitroTank,0)
  }
})
for(const track of [2,7])test('Turbo on track '+track+' gets a pickup and half passive recharge',{skip:!available},async()=>{
  const classic=await sprint(track,'classic'),expanded=await sprint(track,'expanded')
  assert.equal(classic[20].turbo,1)
  assert.equal(expanded[20].turbo,1)
  assert.equal(classic[130].nitro,undefined)
  // The bottle is banked until the native turbo has finished.
  const afterPickup=track===7?70:60
  assert.equal(expanded[afterPickup].nitro,1)
  assert.equal(expanded[130].nitro,1)
  for(const n of [afterPickup,130])assert(Math.abs(expanded[n].charge-35-classic[n].charge/2)<=1)
})
