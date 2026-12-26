import {test} from 'node:test'
import assert from 'node:assert/strict'
import {displayTick,preview,Motion,hallTransition,blend} from '../app/public/jetpackjumble/motion.js'
import {runner,speed,fly,HZ,END,MAX,rearView} from '../app/public/jetpackjumble/rules.js'
import {signals} from '../app/public/jetpackjumble/audio.js'
import {collect,collide,race,tick} from '../app/games/jetpackjumble/race.mjs'

test('only collected coin indices disappear, including simultaneous rows, jumps and reconnects',()=>{
  const g=race([{id:'ground'},{id:'magnet'}],17,'classic')
  g.tick=0;g.hazards=[]
  const [a,b]=g.players
  b.magnet=600
  g.items=[0,5,11].map(y=>({kind:'coin',x:.2,y}))
  g.items.push({kind:'warp',x:.4,y:0},{kind:'coin',x:3,y:0})
  const was=structuredClone(a)
  tick(g)
  assert.deepEqual(a.picked,[[0,1]])
  assert.deepEqual(b.picked,[[0,1],[1,1]])
  assert.deepEqual(signals(was,a,1),['coin'])
  tick(g)
  assert.equal(a.next,5)
  assert.equal(a.coins,1)
  assert.equal(b.coins,2)
  assert.deepEqual(JSON.parse(JSON.stringify(b)).picked,[[0,1],[1,1]])
  for(let n=0;n<100;n++)tick(g)
  assert.ok(a.x>rearView+3)
  assert.deepEqual(a.picked,[])
  assert.deepEqual(b.picked,[])
})

test('shield pop stores the collision point once and marks the entire grace period',()=>{
  const g=race([{id:'pilot'}],9,'classic')
  const p=g.players[0]
  g.tick=0;g.items=[];g.hazards=[{kind:'bar',x:1,y:3,phase:0,slope:0}]
  p.shield=true
  const before=structuredClone(p)
  tick(g)
  const impact={x:p.x,y:p.y,at:1}
  assert.deepEqual(p.shieldPop,impact)
  assert.deepEqual(signals(before,p,1),['pop'])
  assert.equal(p.shield,false)
  for(let n=0;n<12;n++)tick(g)
  assert.deepEqual(p.shieldPop,impact)
  assert.ok(p.x>impact.x)
  assert.equal(p.hits,0)
  while(g.tick<p.guard-1)tick(g)
  assert.deepEqual(p.shieldPop,impact)
  tick(g)
  assert.equal(p.shieldPop,undefined)
  assert.equal(p.guard,g.tick)
})

test('progressive pace matches prediction, including stacked boosts and late obstacle contacts',()=>{
  assert.equal(speed(-180),18)
  assert.equal(speed(0),18)
  assert.equal(speed(END),24)
  const p=runner({},0)
  p.boost=p.drive=p.turbo=END*2+1
  let last=0
  for(let t=1;t<=END*2;t++){
    const x=p.x
    const predicted=preview(p,t-1,t)
    fly(p,t)
    assert.equal(predicted.x,p.x)
    const actual=(p.x-x)*HZ
    assert.ok(actual>last&&actual-last<.001||t===1)
    last=actual
  }
  assert.ok(last>MAX)
  const g=race([{id:'fast'}],88,'classic')
  const pilot=g.players[0]
  g.tick=END-20
  pilot.boost=pilot.drive=END
  g.hazards=[{kind:'bar',x:3.25,y:3,slope:0,phase:0}]
  g.items=[{kind:'coin',x:.4,y:0},{kind:'coin',x:.4,y:6}]
  for(let i=0;i<20;i++)tick(g)
  assert.equal(pilot.coins,1)
  assert.equal(pilot.hits,1)
})

test('all three hall wipes follow race time and never wrap at the finish',()=>{
  assert.deepEqual(hallTransition(-180),{from:0,to:0,progress:0})
  for(const to of [1,2,3]){
    const t=1800*to
    assert.deepEqual(hallTransition(t),{from:to-1,to,progress:.5})
    let last=to-1
    for(let n=t-60;n<=t+60;n+=.5){
      const {from,to:next,progress}=hallTransition(n)
      const position=from+(next-from)*progress
      assert.ok(position>=last&&position-last<.01)
      last=position
    }
    assert.equal(last,to)
  }
  assert.deepEqual(hallTransition(7200),{from:3,to:3,progress:0})
  assert.equal(blend('#ff0000','#00ffff',.5),'#808080')
})

test('display clock never rewinds and limits motion during packet loss',()=>{
  let t=null,last=0
  for(const [now,tick,arrival] of [[0,0,0],[16,0,0],[32,0,0],[48,2,47],[64,2,47],[80,5,80],[250,5,80],[340,20,339]]){
    const frame=displayTick(tick,arrival,now,t,last)
    assert.ok(frame>=t&&frame>=tick&&frame<=tick+6)
    t=frame;last=now
  }
  const p=Object.freeze(runner({id:'a'},0))
  const half=preview(p,0,.5,true)
  const next=preview(p,0,1,true)
  assert.equal(half.x,next.x/2)
  assert.equal(half.y,next.y/2)
  assert.equal(p.x,0)
})
test('one burst per event, independent histories and no stale events on reconnect',()=>{
  const m=new Motion(),p=runner({id:'a'},0)
  m.sample({...p},1)
  collect(p,{kind:'coin'},2)
  m.sample({...p},2);m.sample({...p},2.5)
  assert.deepEqual(m.states.get('a').events.map(e=>e.kind),['coin'])
  assert.deepEqual(m.sample({...p,id:'b'},2).events,[])
  assert.deepEqual(m.sample({...p},40).events,[])
  assert.deepEqual(m.sample({...p},-180).events,[])
  assert.ok(Number.isFinite(m.states.get('a').flip))
})
test('weight transfer follows contact and inversion finishes even with skipped frames',()=>{
  const m=new Motion(),p=runner({id:'a'},0)
  m.sample({...p,y:1,vy:-15},10)
  assert.equal(m.sample({...p},12).contact,12)
  const board={...p,ride:4}
  m.sample(board,13)
  m.sample({...board,invert:true},15)
  assert.equal(m.sample({...board,invert:true},21).flip,.5)
  assert.equal(m.sample({...board,invert:true},28).flip,1)
})
test('separate audio for coin, bag, shield, wreck, ejection and damage',()=>{
  const p=runner({id:'a'},0)
  function change(t,fn,want){
    const was={...p}
    fn()
    assert.deepEqual(signals(was,p,t),want)
    assert.deepEqual(signals(p,p,t),[])
  }
  change(10,()=>collect(p,{kind:'coin'},10),['coin'])
  change(20,()=>collect(p,{kind:'bag'},20),['bag'])
  assert.equal(p.streak,6)
  change(50,()=>collect(p,{kind:'coin'},50),['coin'])
  assert.equal(p.streak,1)
  change(60,()=>collect(p,{kind:'shield'},60),['shield'])
  change(70,()=>collide(p,70),['pop'])
  change(170,()=>collect(p,{kind:'car',ride:2},170),['car'])
  change(250,()=>collide(p,250),['wreck'])
  change(350,()=>collide(p,350),['hit'])
  const g=race([{id:'b'}],5)
  g.tick=900;g.items=[];g.hazards=[]
  const q=g.players[0]
  collect(q,{kind:'car',ride:1},1)
  const was={...q}
  tick(g)
  assert.deepEqual(signals(was,q,901),['exit'])
})
test('near miss only on a tight clean pass, never after impact or in protection',()=>{
  for(const [y,guard,kind] of [[7,0,'near'],[6,0,'hit'],[9,0,'none'],[7,150,'none']]){
    const g=race([{id:'a'}],0)
    g.items=[];g.tick=0
    g.hazards=[{kind:'bar',x:10,y,slope:0,phase:0}]
    const p=g.players[0]
    p.guard=guard
    for(let n=0;n<75;n++)tick(g)
    assert.equal(p.nearAt>0,kind==='near')
    assert.equal(p.hits>0,kind==='hit')
    assert.equal(p.coins,0)
  }
})
