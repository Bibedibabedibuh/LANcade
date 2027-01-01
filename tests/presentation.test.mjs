import test from 'node:test'
import assert from 'node:assert/strict'
import {honors,Presentation} from '../app/presentation.mjs'
import {baseMs,bonusMs,baseReadMs,bonusReadMs,placementDuration,bonusDuration,showStep} from '../app/public/reveal.js'
import {PartySeries} from '../app/series.mjs'

test('only positive unique records earn non-scoring titles',()=>{
  const metric=[['wins','Rundensieger','Meiste Siege']]
  const a={id:'a',wins:3}, b={id:'b',wins:2}
  assert.deepEqual(honors([a],metric),[])
  assert.deepEqual(honors([a,{...b,wins:3}],metric),[])
  assert.deepEqual(honors([{...a,wins:0},{...b,wins:0}],metric),[])
  assert.deepEqual(honors([b,a],metric),[{id:'a',name:'Rundensieger',goal:'Meiste Siege',result:'3',points:0,honor:true}])
})

test('all base places appear together and honor-only games show the final result directly',()=>{
  const honor={id:'a',points:0,honor:true}
  assert.deepEqual(showStep(12,[honor],-1),{from:12,paid:0,done:false})
  assert.deepEqual(showStep(12,[honor],0),{from:0,paid:1,done:true})
  const awards=[honor,{id:'b',points:5},{id:'a',points:0}]
  assert.deepEqual(showStep(12,awards,0),{from:0,paid:0,done:false})
  assert.deepEqual(showStep(12,awards,0,3),{from:0,paid:3,done:false})
  assert.deepEqual(showStep(12,awards,0,4),{from:0,paid:3,done:true})
})

test('only seated players can advance a session and duplicates cannot skip a phase',async t=>{
  let now=0,calls=0
  const report=new Presentation(true,()=>now)
  t.after(()=>report.stop())
  report.begin(12,[{id:'a',points:5},{id:'b',points:0,honor:true}],()=>calls++)
  function move(type,step,host=false,participant=true,round=1){
    return report.handle({type,step,round},host,participant)
  }
  assert.equal(move('nextAward',0),false)
  assert.equal(report.snapshot().nextAt,placementDuration(12))
  now=baseReadMs
  assert.equal(move('skipReport',0,true),false)
  assert.equal(move('nextAward',0,false,false),false)
  assert.equal(move('nextAward',0,false,true,2),false)
  assert.equal(move('nextAward',0),true)
  assert.equal(report.snapshot().phaseAt,now)
  assert.equal(report.snapshot().nextAt,now+bonusDuration(1))
  assert.equal(report.snapshot().step,2)
  assert.equal(move('nextAward',0),false)
  assert.equal(move('nextAward',2),false)
  now+=bonusReadMs
  assert.equal(move('finishReport',2,true),false)
  assert.equal(move('nextAward',2),true)
  assert.equal(report.done,true)
  await report.finished
  assert.equal(calls,2)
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
  assert.equal(report.handle({type:'finishReport',round:first.round,step:1},true),true)
  assert.equal(report.done,true)
  assert.deepEqual(report.snapshot().awards,[award])
  begin()
  now+=1600
  assert.equal(skip(first.round),false)
  assert.equal(skip(report.snapshot().round),true)
  assert.equal(calls,3)
  report.stop()
})

test('the room leader can continue immediately through both scoring phases',async t=>{
  let now=0
  const report=new Presentation(true,()=>now)
  t.after(()=>report.stop())
  report.begin(2,[{id:'a',points:10}],()=>{},100)
  const next=(step,host)=>report.handle({type:'nextAward',round:1,step},host,true)
  assert.equal(next(0,true),false)
  now=100
  assert.equal(next(0,false),false)
  assert.equal(next(0,true),true)
  assert.equal(report.snapshot().step,1)
  assert.equal(next(0,true),false)
  assert.equal(next(1,false),false)
  assert.equal(next(1,true),true)
  await report.finished
  assert.equal(report.done,true)
})

test('a session waits for the closing scene and only settles the final report',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  let now=0,calls=0,settled=false
  const report=new Presentation(true,()=>now)
  report.finished.then(()=>settled=true)
  function tick(ms){now+=ms;t.mock.timers.tick(ms)}
  const title={id:'a',points:5}
  report.begin(2,[title],()=>calls++,900,{settle:false})
  tick(baseMs+900)
  assert.equal(report.snapshot().step,1)
  tick(bonusMs-1)
  assert.equal(report.done,false)
  tick(1)
  assert.equal(report.done,true)
  await Promise.resolve()
  assert.equal(settled,false)

  report.begin(1,[],()=>calls++,900)
  tick(899)
  assert.equal(report.done,false)
  tick(1)
  assert.equal(report.done,true)
  await Promise.resolve()
  assert.equal(settled,true)
  assert.equal(calls,2)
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
    assert.equal(pending.roundResult,undefined)
    assert.equal(pending.canSettle,false)
    assert.deepEqual(pending.players.map(p=>p.points),i?[5,5,1]:[0,0,0])
    plan.resultVisible=true
    assert.equal(plan.snapshot().roundResult[0].points,i?10:5)
    assert.equal(plan.snapshot().canSettle,true)
    plan.settle()
  }
  assert.deepEqual(plan.snapshot().players.map(p=>p.points),[15,15,3])
})
