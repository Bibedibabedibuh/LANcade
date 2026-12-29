import test from 'node:test'
import assert from 'node:assert/strict'
import {HeldControls} from '../app/public/rtminigolf/controls.js'
import {placeTag,accents} from '../app/public/rtminigolf/feedback.js'
import {match,shoot,step} from '../app/games/rtminigolf/match.mjs'

function sequence(fps,changes){
  const steps=[]
  const keys=new HeldControls((...args)=>steps.push(args))
  let frame=1
  for(const [ms,key,op='press'] of changes){
    while(frame*1000/fps<ms)keys.advance(frame++*1000/fps)
    if(op==='reset')keys.reset()
    else keys[op](key,ms)
  }
  return steps
}

test('held controls yield identical steps at 15, 30, 60 and 120 Hz, including modifier edges',()=>{
  const mix=[[0,'left'],[71,'up'],[280,'fine'],[350,'place'],[405,'fine','release'],
    [451,'up','release'],[502,'place','release'],[600,'left','release']]
  const reference=sequence(120,mix)
  assert(reference.some(([,fine,place])=>fine&&place))
  for(const fps of [15,30,60,120]){
    assert.deepEqual(sequence(fps,mix),reference)
    for(const key of ['up','left','right','down']){
      assert.equal(sequence(fps,[[0,key],[240,key,'release']]).length,1)
      assert.equal(sequence(fps,[[0,key],[600,key,'release']]).length,13)
      assert.equal(sequence(fps,[[0,key],[130,null,'reset'],[600,key,'release']]).length,1)
    }
  }
  let steps=0
  const paused=new HeldControls(()=>steps++)
  paused.press('up',0);paused.advance(251);paused.advance(450)
  assert.equal(steps,1)
})

test('identical timed commands start and finish on the same physics ticks',()=>{
  function run(fps){
    const m=match([{id:'P'}],1)
    while(m.phase==='countdown')step(m)
    const player=m.players[0],events=[]
    const angle=-2*sequence(fps,[[0,'left'],[600,'left','release']]).length
    assert.equal(angle,-26)
    assert(shoot(m,player,{round:1,hole:0,version:player.version,angle,power:68}))
    while(player.rolling&&m.tick<2400){
      for(const e of m.events)if(e.t===m.tick)events.push([e.type,e.t])
      step(m)
    }
    assert(!player.rolling)
    return {events,tick:m.tick,x:player.x,y:player.y}
  }
  const reference=run(120)
  for(const fps of [15,30,60])assert.deepEqual(run(fps),reference)
})

test('tags stay on the safe side until obstructed and respect protected circles',()=>{
  const origin={x:100,y:100,r:20},bounds={left:0,right:200,top:0,bottom:200}
  const at=(circles,side)=>placeTag(origin,40,20,bounds,[origin,...circles],[],side)?.side
  const right={x:150,y:100,r:20},left={x:50,y:100,r:20}
  assert.equal(at([right]),'left')
  assert.equal(at([],'left'),'left')
  assert.equal(at([left],'left'),'right')
  assert.equal(at([right,left]),'above')
  assert.equal(at([{...origin,r:80}]),undefined)
})

test('own impact takes priority, merges nearby events, expires and obeys particle limits',()=>{
  const events=Array.from({length:8},(_,slot)=>({slot,x:0,y:0,t:100+slot,type:'cup'}))
  const single=accents(events,110,0,false)
  assert.equal(single.length,1)
  assert.equal(single[0].slot,0)
  assert.equal(single[0].count,8)
  events.forEach((e,i)=>{if(i){e.x=i*100;e.type='water'}})
  const visible=accents(events,110,0,false)
  assert.deepEqual(visible.map(e=>e.slot),[0,7,6])
  assert.equal(visible.reduce((sum,e)=>sum+e.count,0),12)
  assert(accents(events,110,0,true).every(e=>!e.count))
  assert.deepEqual(accents(events,155,0,false),[])
})
