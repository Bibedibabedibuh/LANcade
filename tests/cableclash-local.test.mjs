import {test} from 'node:test'
import assert from 'node:assert/strict'
import {TurnTiming} from '../app/public/cableclash/timing.js'
import {Motion} from '../app/public/cableclash/renderer.js'
import {MazePractice} from '../app/public/cableclash/practice.js'
import {nameBadges,displayName} from '../app/public/cableclash/names.js'

test('100 turns with jitter and early frames use the first drawn step, timing p95 < 1 ms',()=>{
  const log=new TurnTiming(),motion=new Motion(),cost=[]
  log.enabled=true
  motion.set({round:0,tick:0,interval:160},0)
  for(let i=1;i<=100;i++){
    const arrival=160*i+(i%5-2)*7
    const send=arrival-100,dir=i%4
    const ack={requestSeq:i,steps:i-1,queue:[dir],accepted:true}
    const p={steps:i,dir}
    const before=performance.now()
    log.press(i,dir,send)
    log.ack(ack,send+i%30)
    log.sync(p,false,arrival)
    let duration=performance.now()-before
    motion.set({round:0,tick:i,interval:160},arrival)
    let drawn
    for(let frame=arrival;frame<=arrival+90;frame+=8){
      const {state,t}=motion.sample(frame)
      const now=performance.now()
      if(t>0)log.drawn(state.tick,frame)
      duration+=performance.now()-now
      if(state.tick===i&&t>0){drawn=frame;break}
    }
    cost.push(duration)
    const r=log.samples.at(-1)
    assert.equal(r.reply,i%30)
    assert.equal(r.step,100)
    assert.equal(r.draw,drawn-send)
  }
  assert.equal(log.samples.filter(r=>r.status==='drawn').length,100)
  const p95=cost.sort((a,b)=>a-b)[94]
  console.log('Timing bookkeeping p95 (ms)',p95)
  assert.ok(p95<1)
})

test('Bounded, opt-in and anonymous even across rejections, double turns, missed frames and disconnect',()=>{
  const log=new TurnTiming()
  log.press(1,1,1)
  assert.equal(log.samples.length,0)
  log.enabled=true
  for(let i=1;i<=3;i++){
    log.press(i,i,0)
    log.ack({requestSeq:i,seq:2,steps:0,queue:[1,2].slice(0,i),accepted:i<=2},4)
  }
  log.sync({steps:1,dir:1,name:'secret'},false,10)
  log.sync({steps:2,dir:2},false,15)
  log.drawn(2,20)
  assert.deepEqual(log.samples.map(r=>r.status),['missed','drawn','rejected'])
  assert.ok(!JSON.stringify(log.samples).includes('secret'))
  log.press(4,1,20)
  log.ack({seq:4,steps:2,accepted:true,queue:[1]},25)
  log.sync({steps:3,dir:1},true,30)
  assert.equal(log.samples.at(-1).status,'interrupted')
  for(let i=5;i<300;i++)log.press(i,1,30)
  assert.equal(log.samples.length,128)
  assert.equal(log.pending.size,128)
  log.interrupt()
  assert.equal(log.pending.size,0)
  log.clear()
  assert.deepEqual(log.samples,[])
})

test('Timing includes gaps between frames and excludes downtime between matches',()=>{
  const log=new TurnTiming()
  for(const time of [1,17,33,241,257])log.frame(time)
  log.interrupt()
  log.frame(2500)
  assert.deepEqual(log.maxGap,{at:33,ms:208})
  log.clear()
  assert.equal(log.maxGap,null)
})

test('20 independent Maze tile 63 attempts, both exits, exact clock, preview and first move',()=>{
  for(let i=0;i<20;i++){
    const dir=i%2?1:3,preview=[400,700,1200][i%3]
    const run=new MazePractice(preview,dir)
    assert.deepEqual(run.frame(i).players[0].spawn.body,[63,62,61,60])
    run.turn(2,50)
    run.turn(dir,100)
    run.move(preview-1)
    assert.equal(run.state.time,28551)
    run.move(preview)
    assert.equal(run.frame(i).players[0].spawn,null)
    run.move(preview+152)
    assert.equal(run.player.body[0],63)
    run.move(preview+153)
    assert.deepEqual(run.result,{dir,correct:true,ms:100})
    assert.equal(run.player.body[0],dir===1?105:21)
    run.move(preview+3000)
    assert.ok(run.done)
  }
})
test('Late, missed and wrong practice inputs do not get credit even after a long frame',()=>{
  const missed=new MazePractice(400,3)
  missed.turn(3,554)
  assert.equal(missed.result.correct,false)
  const wrong=new MazePractice(700,1)
  wrong.turn(3,750)
  wrong.move(2700)
  assert.deepEqual(wrong.result,{dir:3,correct:false,ms:750})
})
test('Similar names retain their own letters across all 12 ranks, original names stay intact',()=>{
  const assign=nameBadges()
  const players=Array.from({length:12},(_,slot)=>({slot,name:'PíxelHero'+slot}))
  assign(players)
  players.reverse()
  assign(players)
  assert.deepEqual(players.map(p=>p.badge).join(''),'LKJIHGFEDCBA')
  assert.equal(displayName(players[0]),'L · PíxelHero11')
  assert.equal(players[0].name,'PíxelHero11')
  const roster=['Max1','Max_2','Felix','Phélix','Aim','Solo'].map((name,slot)=>({name,slot}))
  assign(roster)
  assert.deepEqual(roster.map(p=>p.badge),['A','B','C','D',undefined,undefined])
})
