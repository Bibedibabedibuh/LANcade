import test from 'node:test'
import assert from 'node:assert/strict'
import {advanceReport,honors,Presentation} from '../app/presentation.mjs'
import {showDuration,showStep} from '../app/public/reveal.js'
import {PartySeries} from '../app/series.mjs'

test('only positive unique records earn non-scoring titles',()=>{
  const metric=[['wins','Rundensieger','Meiste Siege']]
  const a={id:'a',wins:3}, b={id:'b',wins:2}
  assert.deepEqual(honors([a],metric),[])
  assert.deepEqual(honors([a,{...b,wins:3}],metric),[])
  assert.deepEqual(honors([{...a,wins:0},{...b,wins:0}],metric),[])
  assert.deepEqual(honors([b,a],metric),[{id:'a',name:'Rundensieger',goal:'Meiste Siege',result:'3',points:0,honor:true}])
})

test('places, titles and final result are synchronised, including duplicate clicks',()=>{
  const duration=showDuration(3), state={start:0,step:0,unlock:0}
  const move=(type,step,extra={})=>advanceReport(state,{type,step,round:2},
    {duration,awards:2,round:2,participant:true,session:true,now:duration,...extra})
  assert.equal(showStep(3,2,0).from,3)
  assert.equal(showStep(3,2,duration-1).from,0)
  assert.equal(move('nextAward',0,{now:duration-1}),false)
  assert.equal(move('skipReport',0,{host:true,now:10}),false)
  assert.equal(move('finishReport',0,{host:true}),false)
  assert.equal(move('nextAward',0,{participant:false}),false)
  assert.equal(move('nextAward',0,{round:3}),false)
  assert.equal(move('nextAward',0),true)
  assert.equal(move('nextAward',0),false)
  assert.equal(move('nextAward',1),false)
  assert.equal(move('nextAward',1,{now:duration+450}),true)
  assert.deepEqual(showStep(3,2,duration+450,state.step),{from:0,paid:2,done:false})
  assert.equal(move('nextAward',2,{now:duration+900}),true)
  assert.deepEqual(showStep(3,2,duration+900,state.step),{from:0,paid:2,done:true})
  assert.equal(showStep(3,0,duration).done,true)
})

test('standalone host can skip without losing the last bonus',()=>{
  const state={start:0,step:0,unlock:0}
  const access={duration:3000,awards:2,host:true,session:false,now:100}
  assert.equal(advanceReport(state,{type:'skipReport'},access),true)
  assert.equal(advanceReport(state,{type:'finishReport',step:0},access),true)
  assert.deepEqual(showStep(2,2,access.now-state.start,state.step),{from:0,paid:2,done:true})
})

test('shared report honours the outro and rejects a command from a prior match',()=>{
  let now=0,calls=0
  const report=new Presentation(false,()=>now)
  const award={id:'a',points:42}
  const begin=()=>report.begin(2,[award],()=>calls++,1600)
  begin()
  const first=report.snapshot()
  const skip=round=>report.handle({type:'skipReport',round,step:0},true)
  assert.equal(first.elapsed,-1600)
  assert.equal(skip(first.round),false)
  now+=1600
  assert.equal(skip(first.round),true)
  assert.equal(report.handle({type:'finishReport',round:first.round,step:0},true),true)
  assert.equal(report.done,true)
  assert.deepEqual(report.snapshot().awards,[award])
  begin()
  now+=1600
  assert.equal(skip(first.round),false)
  assert.equal(skip(report.snapshot().round),true)
  assert.equal(calls,3)
})

test('a session waits for the closing scene and only settles the final report',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  let now=0,calls=0,settled=false
  const report=new Presentation(true,()=>now)
  report.finished.then(()=>settled=true)
  function tick(ms){now+=ms;t.mock.timers.tick(ms)}
  const title={id:'a',points:5}
  report.begin(2,[title],()=>calls++,900,{settle:false})
  tick(showDuration(2)+900+14999)
  assert.equal(report.done,false)
  tick(1)
  assert.equal(report.done,true)
  await Promise.resolve()
  assert.equal(settled,false)

  report.begin(1,[],()=>calls++,900,{duration:0})
  tick(899)
  assert.equal(report.done,false)
  tick(1)
  assert.equal(report.done,true)
  await Promise.resolve()
  assert.equal(settled,true)
  assert.equal(calls,1)
})

test('party hides only the pending awards and settles ties and priority once',()=>{
  const plan=new PartySeries(['aimgott','aimgott'],new Set(['aimgott']),'a')
  const ids=['a','b','c']
  for(const id of ids)plan.choose({id},1)
  for(let i=0;i<2;i++){
    plan.start(ids)
    const result={participants:ids,places:[['b','a'],[],['c']]}
    assert.equal(plan.finish(result),true)
    assert.equal(plan.finish(result),false)
    const pending=plan.snapshot()
    assert.equal(pending.history.length,i)
    assert.deepEqual(pending.players.map(p=>p.points),i?[5,5,1]:[0,0,0])
    plan.settle()
  }
  assert.deepEqual(plan.snapshot().players.map(p=>p.points),[15,15,3])
})
