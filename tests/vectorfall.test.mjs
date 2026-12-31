import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {match,tick,input,result,rank,awards} from '../app/games/vectorfall/engine.mjs'
import {createGame} from '../app/games/vectorfall/index.mjs'
import {sideGate,courseTime,flight,fall,course,patterns,move,step,height,crossed,travel,BLOCK,lanes,action,pilot} from '../app/public/vectorfall/rules.js'
import {director,cameraFade,feedback,tip} from '../app/public/vectorfall/broadcast.js'
import {recordRun} from '../app/public/vectorfall/progress.js'
import {PartySeries} from '../app/series.mjs'

const settings={mode:'standard',sector:-1,protect:15,tempo:100,events:true}
const users=n=>Array.from({length:n},(_,i)=>({id:'user'+i,name:'Synthetic '+i,online:true,avatar:i}))
const advance=(g,t)=>{while(!g.done&&g.t<t)tick(g)}
test('three profiles × 1,000 seeds, through sudden death including seams',()=>{
  const seen=new Set(),types=new Set(),events=new Set()
  for(const mode of ['standard','hard','pure']){
    for(let seed=0;seed<1000;seed++){
      const r={...settings,mode,tempo:[85,100,115][seed%3]}
      const track=course(seed,r)
      // Keep posture across every gate and seam. The runtime checks each
      // lane in isolation as well. This route needs neither shield nor items.
      const probe=pilot({},0,r)
      let end=0
      for(let i=0;i<32;i++){
        const b=track(i)
        assert.ok(!b.backup,mode+' seed '+seed+' failed at block '+i)
        assert.ok(b.gates[0].tick-end>=100)
        seen.add(b.pattern);if(b.event>=0)events.add(b.event)
        for(const h of b.gates){
          assert.ok(h.tick-end>=50&&h.d>=travel(h.tick-1,r).d&&h.d<=travel(h.tick,r).d)
          types.add(h.k)
          for(let t=end+1;t<=h.tick;t++){
            if(t===end+1)move(probe,'up',probe.n,t)
            const dt=h.tick-t
            if(dt<=48&&probe.x===probe.to&&probe.x!==h.target)
              move(probe,probe.x<h.target?'right':'left',b.n,t)
            if(dt===18&&action(h.k)==='J')move(probe,'jump',b.n,t)
            if(dt===12&&action(h.k)==='C')move(probe,'down',b.n,t)
            const x=probe.x,y=height(probe)
            step(probe,t,t<b.base?probe.n:b.n,travel(t,r).v,b)
            if(t===h.tick)assert.ok(!crossed(h,probe,x,y).collision,mode+' seed '+seed+' gate '+i+'/'+h.j)
          }
          end=h.tick
        }
      }
    }
  }
  assert.equal(new Set(patterns.map(x=>JSON.stringify(x))).size,80)
  assert.deepEqual([seen.size,types.size,events.size],[80,18,6])
})
test('input replay is independent of 30/60/120 Hz drawing and client array order',()=>{
  function play(fps,reverse){
    const people=users(4),g=match(people,settings,38)
    const p=g.players[0]
    if(reverse)g.players.reverse()
    for(let f=0;!g.done&&f<fps*400;f++){
      const goal=Math.floor(f*60/fps)
      while(!g.done&&g.t<goal){
        tick(g)
        const cmd=new Map([[10,'right'],[25,'left'],[394,'jump'],[634,'down'],[665,'up']]).get(g.t)
        if(cmd)input(g,p,{seq:p.seq+1,cmd,tick:g.t})
      }
    }
    assert.ok(g.done&&p.moves>=3)
    return g.players.map(q=>[q.id,q.rank,q.exit,q.clean]).sort()
  }
  assert.deepEqual(play(30,false),play(60,true))
  assert.deepEqual(play(120,false),play(60,false))
})
test('client interpolation leaves position and jump buffers untouched during countdown',()=>{
  const p=pilot({},0,settings),start={...p}
  for(let t=-180;t<=0;t++)step(p,t,3,180)
  assert.deepEqual(p,start)
})
test('solo is not an instant win, no double lift, queued input and compressed landing',()=>{
  const g=match(users(1),{...settings,mode:'solo'},11),p=g.players[0]
  advance(g,10);assert.ok(!g.done)
  input(g,p,{cmd:'jump',seq:1,tick:8})
  input(g,p,{cmd:'left',seq:1,tick:8})
  input(g,p,{cmd:'left',seq:2,tick:-52})
  assert.equal(p.to,0)
  advance(g,25);const a=p.air
  input(g,p,{cmd:'jump',seq:2,tick:25});assert.equal(p.air,a)
  input(g,p,{cmd:'down',seq:3,tick:25})
  advance(g,34);assert.equal(height(p),0)
  advance(g,18000);assert.ok(g.done&&p.exit>900&&p.rank===1)
})
test('an ideal pilot can clear 7 minutes, including profile and lane changes',()=>{
  for(const mode of ['standard','pure','hard','solo']){
    const g=match(users(mode==='solo'?1:2),{...settings,mode},46)
    advance(g,0)
    while(!g.done&&g.t<25200){
      for(const p of g.players){
        const time=courseTime(p,g.t),b=g.track(Math.floor(time/BLOCK)),h=sideGate(b.gates.find(h=>h.tick>time),p.branch)
        if(p.low)move(p,'up',b.n,g.t)
        if(!h)continue
        const dt=h.tick-g.t-(p.shift||0)
        if(dt<50&&p.x===p.to&&p.x!==h.target)move(p,p.x<h.target?'right':'left',b.n,g.t)
        if(dt===17&&action(h.k)==='J')move(p,'jump',b.n,g.t)
        if(dt<14&&action(h.k)==='C')move(p,'down',b.n,g.t)
      }
      tick(g)
    }
    assert.equal(g.done,false,mode+' tick '+g.t)
    assert.equal(g.players[0].hits,0)
    assert.equal(Boolean(g.sudden),mode!=='solo')
  }
})
test('drone is refused on unsafe approaches, defender blocks pulse, entering duel cancels attacks',()=>{
  const g=match(users(3),{...settings,protect:0},7)
  const [a,b,c]=g.players
  advance(g,75)
  const use=(p,k)=>{p.ability=k;input(g,p,{cmd:'use',seq:p.seq+1,tick:g.t})}
  a.energy=100;b.energy=99
  use(a,4);assert.equal(a.energy,100)
  use(a,3);assert.equal(b.threat.at,171);assert.equal(a.energy,50)
  use(b,2);assert.equal(b.threat,null);assert.equal(b.blocks,1)
  assert.equal(a.strike.outcome,'blocked')
  assert.equal(b.defence.outcome,'blocked')
  const last=a.strike
  c.energy=100;use(a,3);assert.ok(c.threat)
  b.exit=g.t;tick(g);assert.ok(g.duel);assert.equal(c.threat,null)
  assert.equal(a.strike,last)
  assert.equal(c.defence,undefined)
  assert.equal(g.origins.size,0)
  a.energy=100;a.shield=0;use(a,0);assert.equal(a.energy,100)
})
test('a validated drone costs 60, has 1.6s warning and leaves eight seconds of protection',()=>{
  const g=match(users(3),{...settings,protect:0},28)
  advance(g,230)
  const [a,b]=g.players
  a.energy=100;b.energy=95;a.ability=4
  input(g,a,{cmd:'use',seq:1,tick:g.t})
  assert.equal(a.energy,40)
  assert.equal(b.threat.at,326)
  const start=b.hits
  input(g,b,{cmd:'left',seq:1,tick:g.t})
  advance(g,326)
  assert.equal(b.hits,start)
  assert.equal(b.threat,null)
  assert.equal(b.safe,806)
  assert.equal(a.strike.outcome,'dodged')
  assert.equal(b.defence.outcome,'dodged')
})
test('simultaneous crashes share place, priorities paid once per occurrence',()=>{
  const list=users(2),group=new PartySeries(['vectorfall','vectorfall'],new Set(['vectorfall']),list[0].id)
  list.forEach((p,i)=>group.choose(p,i))
  for(let i=0;i<2;i++){
    group.start()
    const g=match(list,settings,35)
    advance(g,5000)
    assert.ok(g.done)
    assert.deepEqual(rank(g.players).map(p=>p.rank),[1,1])
    assert.equal(group.finish(result(g.players)),true)
    assert.equal(group.finish(result(g.players)),false)
    group.settle()
  }
  assert.equal(group.phase,'done')
  assert.deepEqual(group.snapshot().players.map(p=>p.points),[15,15])
  assert.deepEqual(awards(list.map((p,i)=>pilot(p,i,settings))),[])
})
test('spectators stay on active pilots across elimination, manual cuts, duel and rematch',()=>{
  const cam=director(),track=course(514,settings)
  const players=users(3).map((u,i)=>pilot(u,i,settings)),[a,b,c]=players
  const s={players,settings}
  const frame=t=>cam.program(s,track,players.filter(p=>p.exit==null),t)
  assert.equal(frame(0).id,a.id)
  assert.equal(frame(120).id,a.id)
  assert.equal(frame(360).id,b.id)
  cam.choose(players,362,1)
  assert.equal(frame(1200).id,c.id)
  c.exit=1210;c.cause=1;s.duel=true
  assert.equal(frame(1210).kind,'crash')
  assert.equal(frame(1260).id,a.id)
  assert.ok(cam.manual)
  cam.toggle(1261)
  assert.equal(frame(1270).id,a.id)
  assert.equal(frame(1740).id,b.id)
  b.exit=1742;b.cause=7;s.closing=1
  assert.equal(frame(1743).id,b.id)
  s.closing=63
  assert.equal(frame(1805).kind,'crash')
  s.closing=65
  assert.equal(frame(1807).kind,'hero')
  assert.equal(frame(1808).id,a.id)
  cam.reset()
  assert.equal(cam.manual,false)
  assert.equal(cam.program(s,track,[],0),null)
  s.closing=null
  assert.equal(frame(-60).id,a.id)
})
test('broadcast holds through jumps, highlights a pass, cycles lenses and respects external TV targets',()=>{
  const cam=director(),track=course(816,settings)
  const players=users(2).map((u,i)=>pilot(u,i,settings)),[a,b]=players
  const frame=(t,id)=>cam.program({players,settings,duel:true},track,players,t,id)
  a.shift=4
  const first=frame(600)
  a.air=14
  assert.equal(frame(1100),first)
  a.air=0;b.shift=8
  const pass=frame(1110)
  assert.equal(pass.kind,'pass');assert.equal(pass.id,b.id)
  const angles=new Set()
  for(let i=0;i<8;i++){
    cam.angle(1120+i,1)
    angles.add(frame(1120+i).mode)
  }
  assert.equal(angles.size,8);assert.ok(cam.manual)
  a.flash=1160
  cam.highlight()
  assert.equal(frame(1140).id,a.id);assert.ok(!cam.manual)
  assert.equal(frame(1145,b.id).id,b.id)
})
test('broadcast prepares both fork roads and waits for the full jump before the next cut',()=>{
  const cam=director(),track=course(31415,settings),players=[pilot(users(1)[0],0,settings)]
  const frame=t=>cam.program({players,settings},track,players,t)
  const fork=frame(2180)
  assert.equal(fork.kind,'fork');assert.equal(fork.mode,5)
  players[0].air=36
  assert.equal(frame(2650),fork)
  players[0].air=0
  assert.notEqual(frame(2670),fork)
})
test('camera fades on the live canvas and uses the latest target at blackout',()=>{
  const canvas={style:{}},fade=cameraFade(canvas),players=users(3),[a,b,c]=players
  let pilot=a
  const show=(target,t,reduced=false)=>pilot=fade.select(players,pilot,target,t,reduced)
  assert.equal(show(a,0),a)
  assert.equal(canvas.style.opacity,undefined)
  assert.equal(show(b,10),a)
  assert.equal(show(b,70),a)
  assert.equal(canvas.style.opacity,'0.5')
  assert.equal(show(c,130),c)
  assert.equal(canvas.style.opacity,'0')
  assert.equal(show(c,210),c)
  assert.equal(canvas.style.opacity,'0.5')
  assert.equal(show(a,240),c)
  assert.equal(show(c,280),c)
  assert.equal(canvas.style.opacity,'0.5')
  assert.equal(show(c,360),c)
  assert.equal(canvas.style.opacity,'')
  assert.equal(show(b,900,true),c)
  assert.equal(show(b,960,true),b)
  assert.equal(canvas.style.opacity,'0')
  assert.equal(show(b,1040,true),b)
  assert.equal(canvas.style.opacity,'')
  show(a,1050);show(a,1100)
  fade.reset()
  assert.equal(canvas.style.opacity,'')
  assert.equal(fade.select(players,null,c,1200),c)
})
test('actual damage, pulse, near misses and blocked attacks have different feedback',()=>{
  const tr=(de,en)=>en
  const g=match(users(3),{...settings,protect:0},28)
  advance(g,230)
  const [a,b]=g.players
  a.ability=4;a.energy=100;b.energy=95;b.shield=0
  input(g,a,{cmd:'use',seq:1,tick:g.t})
  advance(g,326)
  assert.equal(b.reason,'drone')
  assert.equal(a.strike.outcome,'hit')
  assert.match(tip(b,tr),/drone/)
  assert.match(feedback(a,g.t,tr),/hit/)
  const pulse=match(users(3),{...settings,protect:0},7)
  advance(pulse,42)
  const [x,y]=pulse.players
  x.ability=3;x.energy=100;y.energy=13
  input(pulse,x,{cmd:'use',seq:1,tick:pulse.t})
  advance(pulse,138)
  assert.equal(y.energy,0)
  assert.equal(y.defence.amount,13)
  assert.match(feedback(y,138,tr),/13/)
  assert.equal(feedback(y,230,tr),'')
  assert.equal(feedback({immune:0},-10,tr),'')
  assert.equal(feedback({nearAt:120},126,tr),'Close call!')
  assert.equal(feedback({nearAt:120,threat:{}},126,tr),'')
  assert.equal(feedback({nearAt:120},190,tr),'')
})
test('gate feedback reflects the crossing, without inventing a key press',()=>{
  const g=match(users(3),{...settings,protect:0,mode:'hard'},7)
  for(const p of g.players){p.x=1;p.to=1}
  advance(g,418)
  for(const p of g.players)assert.equal(p.reason,p.cause===0?'lane':'height')
  const jump=match(users(5),{...settings,protect:0,mode:'hard'},7)
  jump.t=410
  jump.players[0].air=1
  jump.players[1].air=37
  jump.players[2].low=true
  tick(jump)
  assert.deepEqual(jump.players.map(p=>p.reason),['late','early','release','height','height'])
  const beam=match(users(2),{...settings,protect:0,mode:'hard'},7)
  beam.t=650
  Object.assign(beam.players[0],{air:15,low:true})
  tick(beam)
  assert.deepEqual(beam.players.map(p=>p.reason),['airborne','compress'])
  for(const reason of ['lane','height','airborne','compress','drone','early','late','release']){
    assert.ok(tip({reason},de=>de))
    assert.ok(tip({reason},(de,en)=>en))
  }
})
test('local best, previous distance and head-to-head are idempotent and do not alter ranks',()=>{
  function memory(){
    const items=new Map()
    return {getItem:k=>items.get(k),setItem:(k,v)=>items.set(k,v)}
  }
  const store=memory(),tab=memory()
  const players=users(3).map((p,i)=>({...p,rank:i+1,metres:100-i,clean:5-i}))
  const s={settings,players,round:1,seed:7,phase:'finished'}
  const run=(profile='A')=>recordRun(s,'user0',profile,store,tab)
  const snapshot=JSON.stringify(s)
  assert.equal(recordRun(s,'guest','A',store,tab),undefined)
  const first=run()
  assert.equal(first.delta,null)
  assert.equal(first.record,false)
  assert.deepEqual(run(),first)
  assert.equal(JSON.stringify(s),snapshot)
  assert.deepEqual(first.pairs.map(p=>p.score),[[1,0,0],[1,0,0]])
  s.round++;s.seed++
  Object.assign(players[0],{rank:2,metres:120,clean:9})
  players[1].rank=1;players[2].rank=2
  const next=run()
  assert.ok(next.record)
  assert.equal(next.cleanDelta,4)
  assert.equal(next.delta,20)
  assert.equal(next.places,-1)
  assert.deepEqual(next.pairs.map(p=>p.score),[[1,1,0],[1,0,1]])
  assert.equal(run('B').delta,null)
  s.round++;players.pop();players[0].metres=95
  assert.equal(run().places,null)
  assert.equal(run().best,120)
  assert.equal(run().delta,-25)
  s.settings={...settings,mode:'pure'}
  assert.equal(run().best,95)
  assert.equal(run().delta,null)
  assert.equal(recordRun(s,'user0','A',null,null).best,95)
  const broken={getItem:()=>'{"history":[4],"best":"bad data"}'}
  assert.equal(recordRun(s,'user0','A',broken,broken).best,95)
})
test('green and red pads separate pilots and keep a common race clock',()=>{
  const g=match(users(3),settings,21),gate=g.track(0).gates[0]
  const [a,b,c]=g.players
  a.x=a.to=gate.target;b.x=b.to=-gate.target
  advance(g,171)
  assert.equal(a.pad,1);assert.equal(b.pad,-1)
  assert.equal(c.pad,undefined)
  assert.equal(flight(a,171,settings).d,gate.d)
  advance(g,192)
  assert.ok(flight(a,g.t,settings).v>180&&flight(b,g.t,settings).v<180)
  advance(g,214)
  assert.equal(flight(a,g.t,settings).v,180)
  assert.equal(courseTime(a,g.t)-courseTime(b,g.t),12)
  advance(g,420)
  assert.equal(a.flash,425);assert.equal(b.flash,437)
})
test('broken deck checks takeoff and landing, including an early forced landing',()=>{
  const g=match(users(3),{...settings,protect:0},23)
  const gate=g.track(0).gates[1]
  Object.assign(gate,{k:7,start:gate.d-8,end:gate.d+8})
  g.t=gate.tick-19
  const [a,b,c]=g.players
  for(const p of [a,b])move(p,'jump',3,g.t)
  advance(g,gate.tick)
  assert.ok(c.exit<g.t)
  move(b,'down',3,g.t);advance(g,gate.tick+9)
  assert.ok(b.exit>gate.tick&&fall(b.cause))
  assert.equal(a.exit,null)
})
test('lane change accelerates and decelerates without overshoot',()=>{
  const p=pilot({},0,settings),dx=[]
  move(p,'right',3,0)
  for(let i=1;i<=11;i++){const prev=p.x;step(p,i,3,180);dx.push(p.x-prev)}
  assert.equal(p.x,1)
  assert.ok(dx.every(d=>d>0)&&dx[5]>dx[0]*2&&dx[5]>dx[10]*2)
})
class Socket extends EventEmitter{
  readyState=1
  send(data){const m=JSON.parse(data);if(m.state)this.state=m.state}
  act(type,args={}){this.emit('message',JSON.stringify({type,...args}))}
  close(){this.readyState=3;this.emit('close')}
}
test('Only the host can skip a bots-only finish, preserving exact results and one ceremony',async t=>{
  let time=0,count=0,last
  const [host,guest]=users(2),a=new Socket(),b=new Socket()
  const room=createGame({host,clock:()=>time,onResult:r=>{count++;last=r}})
  t.after(()=>room.close())
  room.connect(a,host);room.connect(b,guest)
  for(let i=0;i<4;i++)a.act('bot',{action:'add'})
  a.act('settings',{mode:'hard',protect:0})
  a.act('start',{round:0})
  const game=room.debugState()
  a.act('skipBots',{round:1})
  assert.ok(!game.skipping)
  game.players[0].exit=0;game.players[0].rank=6
  a.act('skipBots',{round:1})
  assert.ok(!game.skipping)
  game.players[1].exit=1;game.players[1].rank=5
  game.t=1
  const expected=match(game.players.map(p=>({...p})),game.r,game.seed)
  expected.t=1
  expected.players=structuredClone(game.players)
  b.act('skipBots',{round:1})
  a.act('skipBots',{round:0})
  assert.ok(!game.skipping)
  a.act('skipBots',{round:1})
  a.act('skipBots',{round:1})
  assert.equal(b.state.botFinish,'pending')
  advance(expected,250000)
  assert.ok(expected.done)
  for(let i=0;i<200&&!count;i++)await new Promise(r=>setTimeout(r,10))
  assert.equal(count,1)
  assert.equal(game.t,expected.t)
  assert.deepEqual(game.players,expected.players)
  assert.deepEqual(last.places,result(expected.players).places)
  assert.equal(a.state.phase,'finished')
  assert.deepEqual(a.state,b.state)
})
test('closing clock keeps the standings frozen through the winner camera and reports once',async t=>{
  // Seed 1 starts with a blocked centre lane and a safe right lane.
  // Other courses can eliminate the chosen winner or delay the first crash.
  t.mock.method(Math,'random',()=>1/2**32)
  let time=0,count=0
  const [host,guest]=users(2),a=new Socket(),b=new Socket()
  const room=createGame({host,clock:()=>time,onResult:()=>count++})
  t.after(()=>room.close())
  room.connect(a,host);room.connect(b,guest)
  a.act('settings',{mode:'hard',protect:0})
  a.act('start',{round:0})
  const game=room.debugState()
  game.players[1].x=game.players[1].to=1
  time=6000
  const wait=()=>new Promise(resolve=>setTimeout(resolve,85))
  await wait()
  assert.equal(a.state.closing,0)
  const {tick,players}=a.state
  assert.equal(players[1].rank,1)
  time+=1200
  await wait()
  assert.equal(a.state.closing,72)
  assert.equal(b.state.tick,tick)
  assert.deepEqual(b.state.players,players)
  assert.equal(count,0)
  time+=1201
  await wait()
  assert.equal(a.state.phase,'finished')
  assert.equal(count,1)
})
for(const size of [2,4,8,12])test(size+' seats with spectator, host switch, recovery and 10 rematches',async t=>{
  let time=0,count=0,view
  const list=users(size),host={...list[0]},room=createGame({host,clock:()=>time,broadcastView:data=>view=JSON.parse(data).state,
    onResult:()=>count++,beforeStart:(_,start)=>start()})
  t.after(()=>room.close())
  const sockets=list.map(u=>{const ws=new Socket();room.connect(ws,u);return ws})
  const [a,b]=sockets,watch=new Socket()
  room.watch(watch,{id:'spectator'})
  watch.act('start',{round:0})
  b.act('settings',{mode:'hard'})
  assert.equal(a.state.settings.mode,'standard')
  Object.assign(host,list[1])
  a.act('start',{round:0})
  assert.equal(room.status().phase,'lobby')
  b.act('settings',{mode:'hard',protect:0})
  for(let round=0;round<=10;round++){
    b.act('start',{round})
    assert.equal(room.status().phase,'running')
    time+=6500
    await new Promise(resolve=>setTimeout(resolve,70))
    if(!round){
      a.close()
      sockets[0]=new Socket()
      room.connect(sockets[0],list[0])
      assert.equal(sockets[0].state.players.length,size)
      assert.equal(sockets[0].state.players[0].exit,b.state.players[0].exit)
    }
    time+=30000
    await new Promise(resolve=>setTimeout(resolve,75))
    time+=1000
    await new Promise(resolve=>setTimeout(resolve,75))
    assert.equal(count,round+1)
    assert.equal(view.phase,'finished')
    assert.deepEqual(sockets[0].state,view)
    b.act('skipReport',{round:b.state.report.round})
    b.act('finishReport',{round:b.state.report.round,step:0})
  }
})

