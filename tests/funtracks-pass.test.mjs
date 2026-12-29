import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/funtracks/index.mjs'
import {crash,recover,recoveryPose} from '../app/games/funtracks/alpine-recovery.mjs'
import {count,sample} from '../app/public/funtracks/alpine.js'

function wreck(index,laps=0){
  const p={index,laps,...sample(index),crashes:0}
  crash(p,p.x,p.y,p.z)
  return p
}

for(const index of [45,2*count-.25])test('Blocked reset finds space behind the obstruction on this lap at '+index,()=>{
  const laps=Math.floor(index/count)
  const p=wreck(index,laps)
  const target=p.recovery.index,blocker=sample(target)
  for(let n=0;n<150&&p.recovery;n++){
    recover(p,[p,blocker])
    if(p.recovery)[p.x,p.y,p.z]=recoveryPose(p)
  }
  assert.ok(!p.recovery,'permanent reset lock')
  assert.equal(p.descent,1)
  assert.equal(p.laps,laps)
  assert.ok(p.index>=laps*count&&p.index<target)
  const q=sample(p.index)
  assert.ok(Math.hypot(q.x-blocker.x,q.z-blocker.z)>=120)
})

test('Cars recovering together cannot land on the same spot',()=>{
  const drivers=[wreck(45),wreck(45)]
  for(let n=0;n<80;n++)for(const p of drivers){
    recover(p,drivers)
    if(p.recovery)[p.x,p.y,p.z]=recoveryPose(p)
  }
  assert.equal(drivers.filter(p=>p.descent).length,1)
})

// Keep the first arrivals parked while the others search for a clear spot.
// Then release them at different times, including under a full start grid.
const pileups=[
  [0,0],[11.9,0],[43.66,0],[45,0],[71.9,0],[count-.25,0],
  [count+.1,1],[count+45,1],[2*count-.25,1]
]
for(let size=1;size<=12;size++)test('Alpine simultaneous recovery, grid size '+size,()=>{
  for(const [index,laps] of pileups){
    const drivers=Array.from({length:size},()=>wreck(index,laps))
    const target=drivers[0].recovery.index
    const scenario='grid '+size+' at '+index
    for(let tick=1;tick<=600;tick++){
      for(const [i,p] of drivers.entries()){
        if(p.out)continue
        if(p.recovery){
          recover(p,drivers)
          if(p.recovery){
            [p.x,p.y,p.z]=recoveryPose(p)
            assert.ok([p.x,p.y,p.z].every(Number.isFinite),scenario)
            continue
          }
          assert.equal(p.descent,1,scenario)
          assert.equal(p.laps,laps,scenario)
          assert.ok(p.index>=laps*count&&p.index<=target,scenario)
          assert.equal(p.charge,100,scenario)
          p.released=tick
        }else if(p.descent&&++p.descent>23)p.descent=0
        const road=sample(p.index)
        p.x=road.x
        p.y=road.y+(p.descent?Math.max(0,250-.5*p.descent**2):0)
        p.z=road.z
        if(tick>=Math.max(156,p.released+30)+i%5*7)p.out=true
      }
      const active=drivers.filter(p=>!p.out&&!p.recovery).map(p=>sample(p.index))
      for(const [i,a] of active.entries())for(const b of active.slice(i+1)){
        assert.ok(Math.max(Math.abs(a.x-b.x),Math.abs(a.z-b.z),Math.abs(a.y-b.y))>=120,
          scenario+' overlaps at tick '+tick)
      }
      if(drivers.every(p=>p.out))break
    }
    assert.ok(drivers.every(p=>p.released&&!p.recovery&&!p.descent),scenario)
    assert.equal(drivers[0].released,80,scenario)
  }
})

test('A reversing driver can reclaim a fallback spot during the slide',()=>{
  const p=wreck(45),blocker=sample(p.recovery.index)
  const drivers=[p,blocker]
  for(let i=0;i<97;i++)recover(p,drivers)
  assert.ok(p.recovery.slide)
  const claimed=p.recovery.index
  const reversing=sample(claimed+2)
  drivers.push(reversing)
  for(let i=1;i<=12;i++){
    Object.assign(reversing,sample(claimed+2-i/6))
    recover(p,drivers)
  }
  assert.ok(p.recovery,'must recheck the new arrival before descending')
  Object.assign(reversing,sample(claimed-5))
  recover(p,drivers)
  assert.equal(p.descent,1)
  assert.equal(p.index,claimed)
})

test('Backlogged spectators skip live updates, resync and receive the final result',t=>{
  let simulate
  const host={id:'a',name:'A'}
  const room=createGame({host,engine:(_,cb)=>{simulate=cb;return ()=>{}}})
  t.after(()=>room.close())
  function peer(){
    return Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,states:[],motion:0,
      send(data){
        if(typeof data==='string'){
          const m=JSON.parse(data)
          if(m.type==='state')this.states.push(m.state)
        }else if(data.readUInt32LE(8)===2)this.motion++
      },close(){this.readyState=3;this.emit('close')}})
  }
  const a=peer(),v=peer()
  room.connect(a,host)
  a.emit('message',Buffer.from(JSON.stringify({type:'start',round:0})))
  room.watch(v,{id:'v',name:'Viewer'})
  const step=i=>simulate({start:-1,elapsed:28*i,poses:Buffer.alloc(160),cameras:Buffer.alloc(32),
    pages:Buffer.alloc(0),meshes:Buffer.alloc(0),palette:Buffer.alloc(0),
    cars:[{model:0,charge:100,speed:120,rank:1,laps:0}]})
  step(0)
  const before=v.states.length
  v.bufferedAmount=131072
  for(let i=1;i<=12;i++)step(i)
  assert.equal(v.motion,1)
  assert.equal(v.states.length,before)
  v.bufferedAmount=0
  for(let i=13;i<=18;i++)step(i)
  assert.equal(v.motion,7)
  assert.deepEqual(v.states.at(-1),a.states.at(-1))
  v.bufferedAmount=131072
  a.emit('message',Buffer.from(JSON.stringify({type:'retire',round:1})))
  step(19)
  assert.equal(v.states.at(-1).phase,'finished')
  assert.deepEqual(v.states.at(-1).boards,a.states.at(-1).boards)
})
