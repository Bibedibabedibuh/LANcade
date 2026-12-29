import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {golfClock,recordEvents} from './rtminigolf-clock.mjs'
import {createGame} from '../app/games/rtminigolf/index.mjs'
import {match,nextHole,step,shoot,standings} from '../app/games/rtminigolf/match.mjs'
import {courses} from '../app/public/rtminigolf/courses.js'
import {pose,within} from '../app/public/rtminigolf/blue-motion.js'
import {closing} from '../app/public/rtminigolf/closing.js'

class Peer extends EventEmitter{
  readyState=1
  bufferedAmount=0
  states=[]
  send(raw){const {state}=JSON.parse(raw);if(state)this.states.push(state)}
  close(){this.readyState=3;this.emit('close')}
  command(data){this.emit('message',JSON.stringify(data))}
}
test('30 identical multiplayer runs across countdown, 8x, scorecard and restart',t=>{
  t.mock.timers.enable({apis:['setInterval']})
  const run=()=>{
    const clock=golfClock(),host={id:'a'},a=new Peer(),b=new Peer()
    const room=clock.room({host}),state=()=>a.states.at(-1)
    const advance=ms=>{clock.advance(ms);t.mock.timers.tick(40)}
    try{
      room.connect(a,host);room.connect(b,{id:'b'})
      a.command({type:'scoring',scoring:'time'})
      a.command({type:'bot',action:'add',level:1})
      a.command({type:'start',round:0})
      advance(2999);assert.equal(state().tick,-1)
      advance(1);assert.equal(state().tick,0)
      for(const p of [a,b])p.command({type:'giveup',round:1,hole:0,version:1,seq:1})
      a.command({type:'speed',speed:8,round:1,hole:0})
      advance(125);assert.equal(state().tick,120)
      for(let i=0;i<250&&state().phase==='playing';i++)advance(40)
      const end=state()
      assert.equal(end.phase,'break')
      assert.equal(end.speed,1)
      assert(end.players[2].cards[0].holed)
      assert.deepEqual(end,b.states.at(-1))
      advance(6500);assert.equal(state(),end)
      a.command({type:'nextHole',round:1,hole:0})
      assert.equal(state().tick,-360)
      advance(3000);assert.equal(state().tick,0)
      assert.equal(state().index,1)
      const trace=[]
      for(const s of a.states)recordEvents(trace,s)
      assert.deepEqual(trace.map(e=>e[0]),trace.map((_,i)=>i+1))
      assert.equal(trace.at(-1)[1],'cup')
      return {trace,frames:a.states.map(s=>[s.phase,s.tick,s.speed,s.events,s.ranking])}
    }finally{room.close()}
  }
  const baseline=run()
  t.diagnostic(JSON.stringify(baseline.trace))
  for(let i=1;i<30;i++)assert.deepEqual(run(),baseline)
})
for(const late of [true,false])test('paused scorecard catches up once after congestion, late='+late,t=>{
  t.mock.timers.enable({apis:['setInterval']})
  const a=new Peer(),b=new Peer(),c=new Peer(),host={id:'a'}
  let ms=0
  const room=createGame({host,clock:()=>ms,broadcastView:data=>{
    if(!late&&c.bufferedAmount<131072)c.send(data)
  }})
  t.after(()=>room.close())
  room.connect(a,host);room.connect(b,{id:'b'})
  a.command({type:'start',round:0})
  ms=3000
  if(late)room.connect(c,{id:'c'})
  else room.watch(c,{id:'c'})
  const shot={type:'shot',seq:1,angle:.5,power:92,hole:0,round:1,version:1}
  a.command(shot);b.command(shot)
  c.bufferedAmount=late?65536:131072
  ms=7000;t.mock.timers.tick(80)
  assert.equal(a.states.at(-1).phase,'break')
  assert.equal(c.states.at(-1).phase,'playing')
  c.bufferedAmount=0;t.mock.timers.tick(120)
  assert.equal(c.states.at(-1).phase,'break')
  assert.equal(c.states.filter(s=>s.phase==='break').length,1)
  assert.deepEqual(c.states.at(-1),a.states.at(-1))
  a.command({type:'nextHole',round:1,hole:0});ms+=3000
  b.command({...shot,seq:2});t.mock.timers.tick(40)
  assert.equal(b.states.at(-1).players[1].shots,0)
  b.command({...shot,seq:3,hole:1,version:3})
  assert.equal(c.states.at(-1).players[1].shots,1)
})

function hole(h,players){
  const m=match(players,1,60,()=>.5,{contacts:false})
  m.phase='break';m.index=h-1;nextHole(m)
  m.tick=-1;step(m)
  return m
}
function putt(m,p,angle,power){
  return shoot(m,p,{round:1,hole:m.hole,version:p.version,angle,power})
}
test('training warnings follow the closing edge for exactly 54 ticks',()=>{
  for(const [plan,kind,side,firstBlocked] of [
    [2,'m',-1,222],[2,'m',1,438],[41,'m',-1,201],[48,'m',1,401],
    [45,'m',-1,191],[50,'T',0,432],[20,'c',0,240],[25,'q',0,180]
  ]){
    const c=courses.find(c=>c.plan===plan),o=c.parts.find(o=>o.k===kind)
    for(let d=-55;d<=1;d++){
      const cue=closing(c,o,firstBlocked+d)
      if(d<0&&d>=-54)assert.equal(cue?.side,side,'plan '+plan+' at '+d)
      else assert.equal(cue,null)
    }
  }
  for(const [plan,kind] of [[47,'T'],[17,'m']]){
    const c=courses.find(c=>c.plan===plan),o=c.parts.find(o=>o.k===kind)
    for(let t=0;t<=432;t++)assert.equal(closing(c,o,t),null)
  }
})
test('Pförtner: identical cards and tie break independent of player order',()=>{
  for(const swap of [false,true]){
    const m=hole(1,[{id:'straight'},{id:'bank'}])
    for(const p of m.players){
      if(swap)p.id=p.slot?'straight':'bank'
      assert(putt(m,p,...(p.id==='bank'?[-9,83]:[0,82])))
    }
    while(m.phase==='playing')step(m)
    for(const p of m.players)assert.deepEqual(p.cards,[{shots:1,ticks:p.id==='bank'?334:348,rest:0,holed:true}])
    for(const mode of ['time','strokes'])assert.equal(standings(m.players,mode)[0].id,'bank')
  }
})
test('Pförtner: moving shutter wakes a resting ball and invalidates the old aim',()=>{
  const m=hole(1,[{id:'a'}]),p=m.players[0]
  while(m.tick<55)step(m)
  assert(putt(m,p,0,59))
  while(m.tick<338)step(m)
  assert(!p.rolling)
  const version=p.version
  while(m.tick<397)step(m)
  assert(!within(pose(courses[1].parts[2],m.tick),p),'shutter overlaps ball')
  assert(p.rolling&&p.version>version)
  assert(!shoot(m,p,{version,round:1,hole:1,angle:0,power:80}))
  while(m.tick<1200){
    const {x,y}=p
    step(m)
    assert(Math.hypot(p.x-x,p.y-y)<10,'ball teleported through closing shutter')
  }
  assert(!p.rolling)
  assert.equal(p.shots,1)
})
for(const [plan,seeds] of [[45,[66,74]],[40,[211,213]]])
test('bots escape the slider or pendulum pocket on plan '+plan,()=>{
  for(const seed of seeds){
    let s=(Math.imul(seed,2654435761)+plan*137)>>>0
    const random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)
    const m=match([0,1,2].map(level=>({id:'b'+level,level})),1,60,random,{contacts:seed%2===0})
    m.phase='break';m.index=courses.findIndex(c=>c.plan===plan)-1;nextHole(m)
    m.tick=-1
    do step(m);while(m.phase==='playing')
    assert(m.players.every(p=>p.holed),'seed '+seed)
  }
})
