import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {EventEmitter} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import {createGame} from '../app/games/jumpprix/index.mjs'
import {merge,gains,competition,rankWorld,position,createWorld} from '../app/games/jumpprix/world.mjs'
import {localWorld,packet} from '../app/games/jumpprix/snes.mjs'
import {inputTiming} from '../app/public/jumpprix/timing.js'

test('Shared map keeps exits and late return paths, never midway flags or level data',()=>{
  const map=Buffer.alloc(115),r=Buffer.alloc(179)
  r[0]=14;r[1]=4;r[40]=0xf2;r[136]=0x20;r[154]=1
  assert.equal(merge(map,r),false)
  r[1]=3
  assert.ok(merge(map,r))
  assert.equal(map[0],0x82)
  assert.equal(map[96],32)
  assert.equal(map[114],1)
  r[40]=4
  assert.ok(merge(map,r))
  assert.equal(map[0],0x86)
  assert.equal(merge(map,r),false)
})
test('SNES events use changes within the same level, including coin rollover',()=>{
  const a=Buffer.alloc(179)
  a[0]=20;a[20]=99;a[21]=4;a[24]=80;a[25]=2
  const b=Buffer.from(a)
  b[20]=0;b[21]++;b[25]++;b[23]=1;b[26]++;b[7]=2;b[32]=255
  assert.deepEqual(gains(a,b),{coins:1,sprint:1,lives:1,yoshi:1,feather:1,star:1,dragons:1,exit:1})
  assert.ok(Object.values(gains(b,b)).every(x=>x===0))
  b[7]=3;b[22]=4
  assert.equal(gains(a,b).feather,0)
  a[24]=b[24]=0
  assert.equal(gains(a,b).star,0)
  b[32]=0;b[35]=1
  assert.equal(gains(a,b).exit,1)
  const queued=Buffer.from(a)
  queued[34]=3
  assert.equal(gains(a,queued).lives,3)
  const paid=Buffer.from(queued)
  paid[34]--;paid[21]++
  assert.equal(gains(queued,paid).lives,0)
  b[3]=3
  assert.deepEqual(gains(a,b),{})
  b[3]=0;b[0]=14
  assert.deepEqual(gains(a,b),{})
})
test('Simultaneous winners, new objective, no carryover and final ties',()=>{
  const ps=['a','b','c'].map(id=>({id,points:0,progress:0}))
  const {match,score}=competition('sprint',2,()=>0)
  score(ps,ps.map(p=>[p,{sprint:9}]))
  assert.equal(match.number,1)
  score(ps,ps.slice(0,2).map(p=>[p,{sprint:1,yoshi:1}]))
  assert.equal(match.goal,'yoshi')
  assert.ok(ps.every(p=>!p.progress))
  score(ps,[[ps[2],{yoshi:1}]])
  assert.ok(match.done)
  score(ps,[[ps[1],{yoshi:1}]])
  assert.deepEqual(rankWorld(ps).places,[['a','b','c'],[],[]])
})
test('Room accepts late entries, scores only emulator events and ends exactly once',async()=>{
  const host={id:'a',name:'A'},guest={id:'b',name:'B'},joined=[],results=[]
  const worldCore=()=>{
    const ram=Buffer.alloc(179);ram[0]=20
    return {async checkpoint(){return Buffer.of(1)},async step(mask){
      if(mask===1)ram[23]=1
      return {ram:Buffer.from(ram),rate:32040,pcm:Buffer.alloc(4),video:Buffer.alloc(114688)}
    },close(){}}
  }
  const game=createGame({host,worldCore,onJoin:id=>joined.push(id),onResult:r=>results.push(r)})
  function connect(user){
    const s=new EventEmitter()
    Object.assign(s,{readyState:1,bufferedAmount:0,send(d){if(typeof d==='string')this.snap=JSON.parse(d).state},close(){this.readyState=3;this.emit('close')}})
    game.connect(s,user)
    return {message:m=>s.emit('message',JSON.stringify(m)),s}
  }
  try{
    const a=connect(host)
    a.message({type:'goals',total:1,first:'feather'})
    a.message({type:'start'})
    const b=connect(guest)
    b.message({type:'goals',total:20,first:'coins'})
    b.message({type:'pad',mask:1,round:0})
    b.message({type:'score',points:99})
    a.message({type:'copy',epoch:1,round:1})
    b.message({type:'copy',epoch:2,round:1})
    await wait(60)
    assert.equal(a.s.snap.match.total,1)
    assert.deepEqual(joined,['b'])
    assert.equal(results.length,0)
    assert.equal(a.s.snap.match.goal,'yoshi')
    a.message({type:'loaded',epoch:1,round:1})
    b.message({type:'loaded',epoch:2,round:1})
    b.message({type:'steps',epoch:2,round:1,seq:0,v:0,masks:[1]})
    for(let i=0;i<50&&!results.length;i++)await wait(10)
    assert.equal(results.length,1)
    assert.deepEqual(results[0].places,[['b'],['a']])
    assert.equal(a.s.snap.phase,'finished')
  }finally{game.close()}
})

test('Failure to boot a late SNES leaves the other seats running',async()=>{
  let created=0,aborted=false,closed=false
  const seats=new Map([['b',{ws:{close(){closed=true}}}]])
  const world=createWorld({
    seats,team:[{id:'a'}],round:1,total:2,first:'yoshi',
    core(){
      if(created++)throw Error('unavailable')
      return {async step(){return {ram:Buffer.alloc(179)}},close(){}}
    },
    notify(){},view(){},abort(){aborted=true}
  })
  try{
    await wait(35)
    const before=world.state.t
    world.join({id:'b'})
    await wait(50)
    assert.equal(world.state.t,before)
    assert.equal(world.state.players[1].online,false)
    assert.equal(aborted,false)
    assert.equal(closed,true)
  }finally{world.stop()}
})

const core=localWorld()
test('Browser NTSC replay, lossless frame packets and second independent console',async()=>{
  const a=core(),b=core(),map=Buffer.alloc(115)
  const video=createHash('sha256'),sound=createHash('sha256')
  const buttons='B Y SELECT START UP DOWN LEFT RIGHT A X L R'.split(' ')
  const script=new Map(readFileSync(new URL('./jumpprix-phase1/input.txt',import.meta.url),'utf8').trim().split(/\r?\n/).map(line=>{
    const [frame,k]=line.split(' ')
    return [+frame,k==='-'?0:k.split('+').reduce((m,key)=>m|(1<<buttons.indexOf(key)),0)]
  }))
  const events={}
  let keys=0,r,prev
  try{
    for(let t=1991;t<=6250;t++){
      if(script.has(t))keys=script.get(t)
      const frame=await a.step(keys,null,true)
      r=frame.ram
      video.update(frame.video);sound.update(frame.pcm)
      if(t%120===0)for(const compress of [true,false]){
        const wire=packet(frame,2,t,compress),end=16+wire.readUInt16LE(10)
        assert.deepEqual(wire.subarray(16,end),frame.pcm)
        const pixels=wire.subarray(end)
        assert.deepEqual(compress?inflateSync(pixels):pixels,frame.video)
      }
      for(const [k,v] of Object.entries(gains(prev,r)))if(v)events[k]=(events[k]||0)+v
      merge(map,r);prev=r
    }
    assert.notEqual(video.digest('hex'),sound.digest('hex'))
    assert.equal(events.yoshi,2)
    // The race no longer stops for Yoshi's message, so the recorded
    // inputs now take a different line through the coins.
    assert.equal(events.coins,9)
    assert.equal(events.dragons,2)
    assert.equal(events.halfway,1)
    assert.equal(events.exit,1)
    assert.equal(map[42],138);assert.equal(map[39],4)
    for(let t=0;t<380;t++){
      const mask=t>=130&&t<190?128:t>=230&&t<290?16:0
      r=(await b.step(mask,t?null:map)).ram
    }
    const p=position(r)
    assert.deepEqual([p.scene,p.x,p.y,r[31],r[20],r[21],p.power],['map',152,104,1,0,4,0])
  }finally{a.close();b.close()}
})
test('Local input replay rejects forged goals, stale batches, impossible pads and future maps',async()=>{
  let result,hello,steps=0
  const p={id:'a',name:'A'}
  const ws={readyState:1,send(d){hello=d}}
  const core=()=>({
    async checkpoint(){return 'ready'},
    async step(k){
      const ram=Buffer.alloc(188)
      ram[0]=20
      if(k===1)ram[7]=3
      steps++
      return {ram}
    },close(){}
  })
  core.local=true
  const w=createWorld({team:[p],round:7,core,first:'fire',total:1,seats:new Map([['a',{ws}]]),
    notify(){},view(){},finish(data){result=data},abort(){assert.fail('abort')}})
  try{
    const send=(type,m={})=>w.replay('a',{type,round:7,epoch:1,...m})
    const inputs=(m={})=>send('steps',{seq:0,v:0,masks:[1],...m})
    send('copy')
    for(let i=0;i<60&&!hello;i++)await wait(5)
    assert.equal(hello,'ready')
    send('loaded')
    send('score',{points:77})
    for(const bad of [{seq:-1},{seq:1},{epoch:2},{round:8},{v:1},{masks:[4096]},{masks:[193]},
      {masks:[49]},{masks:[true]},{masks:[1,1,1,1,1,1,1]}])inputs(bad)
    await wait(60)
    assert.equal(steps,1)
    assert.equal(result,undefined)
    inputs({masks:[0,0]});inputs()
    await wait(80)
    assert.equal(result,undefined)
    inputs({seq:2})
    for(let i=0;i<50&&!result;i++)await wait(10)
    assert.deepEqual(result?.places,[['a']])
    assert.equal(steps,4)
  }finally{w.stop()}
})

test('Ten browser missions use game transitions, not standing inventory or pause',()=>{
  const a=Buffer.alloc(188);a[0]=20;a[26]=4;a[183]=9
  const b=Buffer.from(a)
  b[20]++;b[26]++;b[23]=1;b[179]=1;b[180]=176;b[182]=1;b[28]=1
  b[183]=0;b[7]=3;b[24]=255;b[35]=1
  const d=gains(a,b)
  for(const k of ['switch','halfway','spinCoins','saddle','set','key','fire','superstar','berries']){
    assert.equal(d[k],1,k)
    assert.equal(gains(b,b)[k],0,k)
  }
  b[7]=2;b[37]=3;b[35]=0
  assert.equal(gains(a,b).fly,1)
  b[38]=1
  assert.equal(gains(a,b).fly,0)
})

test('A blocked socket receives only the latest deferred frame once the queue drains',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  let now=0
  t.mock.method(performance,'now',()=>now)
  const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,close(){}})
  const snapshots=[],durations=[],view=[]
  ws.send=data=>{
    if(typeof data==='string')durations.push(...(JSON.parse(data).timings||[]))
    const state=typeof data==='string'&&JSON.parse(data).state
    if(state)snapshots.push(state.players[0].seq)
  }
  const host={id:'a',name:'A'}
  const game=createGame({host,broadcastView:data=>view.push(JSON.parse(data)),worldCore:()=>({
    async checkpoint(){return Buffer.of(1)},
    async step(){const ram=Buffer.alloc(199);ram[0]=20;return {ram}},
    close(){}
  })})
  t.after(()=>game.close())
  game.connect(ws,host)
  const send=(type,data={})=>ws.emit('message',JSON.stringify({type,round:1,epoch:1,...data}))
  const advance=async ms=>{now+=ms;t.mock.timers.tick(ms);await new Promise(r=>setImmediate(r))}
  send('start')
  await advance(0)
  send('copy')
  await advance(10)
  send('loaded')
  ws.bufferedAmount=65536
  send('steps',{seq:0,v:0,masks:[1,0,1,0,1],trace:true})
  for(let i=0;i<5;i++)await advance(100)
  assert.equal(snapshots.at(-1),0)
  ws.bufferedAmount=0
  await advance(41)
  assert.deepEqual(snapshots.filter(Boolean),[5])
  assert.deepEqual(durations.map(row=>row[0]),[1,2,3,4,5])
  for(let seq=5;seq<105;seq+=5){
    send('steps',{seq,v:0,masks:[0,1,0,1,0].map(v=>v^(seq%2?0:1)),trace:true})
    for(let i=0;i<5;i++)await advance(45)
  }
  await advance(100)
  assert.deepEqual(durations.map(row=>row[0]),Array.from({length:105},(_,i)=>i+1))
  assert.ok(durations.every(row=>row.length===4&&row.every(n=>n>=0)))
  assert.ok(view.length&&view.every(m=>!m.timings&&!m.state.timings))
})

test('Timing is optional, bounded and compares only durations across clocks',()=>{
  let t=10
  const probe=inputTiming(()=>t)
  probe.sample(1);probe.receive([[1,1,1,1]],1)
  assert.equal(probe.report().history.length,0)
  probe.enable(true)
  probe.change();t+=2;probe.change();t+=3;probe.sample(1)
  t+=4;probe.sent(1,1);t+=31
  probe.receive([[1,5,6,7]],1)
  assert.deepEqual(probe.report().history[0],{seq:1,changed:true,wait:5,local:4,queue:5,worker:6,send:7,transport:13,total:40})
  for(let i=2;i<302;i++){
    probe.sample(i);probe.sent(i,i);probe.receive([[i,0,0,0]],i)
  }
  assert.equal(probe.report().history.length,256)
  probe.sample(302);probe.sent(302,302);probe.receive([],302)
  assert.equal(probe.report().missing,1)
  probe.enable(false)
  assert.equal(probe.report().history.length,0)
})

test('Confirmed frame survives a transient disconnect during verification exactly once',async t=>{
  for(const territory of [false,true]){
    const seat={id:'a',online:true}
    let accept,started,finishCount=0
    const began=new Promise(resolve=>{started=resolve})
    const core=()=>({
      close(){},async checkpoint(){return Buffer.of(1)},
      async step(mask){
        const ram=Buffer.alloc(199)
        ram[0]=20;ram[3]=42
        if(mask===5){
          started()
          await new Promise(resolve=>{accept=resolve})
          ram[23]=1;ram[32]=1
        }
        return {ram}
      }
    })
    let ready,committed
    const loaded=new Promise(r=>{ready=r}),copy=new Promise(r=>{committed=r})
    const world=createWorld({team:[seat],round:1,total:1,core,
      seats:new Map([['a',{ws:{readyState:1,send:committed}}]]),
      domination:territory?{mode:'speed',minutes:3,events:false}:null,
      notify:()=>ready(),finish:()=>finishCount++,abort:assert.fail})
    t.after(()=>world.stop())
    const p=world.state.players[0]
    const submit=(type,data={})=>world.replay('a',{type,round:1,epoch:p.epoch,...data})
    await readyWithin(loaded)
    submit('copy');await readyWithin(copy);submit('loaded')
    submit('steps',{seq:0,v:0,masks:[0,5]})
    await readyWithin(began)
    const during=p.seq
    world.leave('a')
    accept()
    await new Promise(resolve=>setImmediate(resolve))
    assert.deepEqual([p.seq,p.mounted,p.points,finishCount,during],[2,true,territory?20:1,territory?0:1,1])
    if(territory){
      assert.equal(world.state.match.sites[42].owner,'a')
      world.join(seat)
      assert.equal(world.state.match.history.length,1)
      assert.equal(p.seq,2)
    }
    world.stop()
  }
  async function readyWithin(promise){
    let timer
    try{return await Promise.race([promise,new Promise((_,fail)=>{timer=setTimeout(()=>fail(Error('missing verification step')),3000)})])}
    finally{clearTimeout(timer)}
  }
})

