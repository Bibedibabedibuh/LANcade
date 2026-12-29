import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/galaxy/index.mjs'
import {createMatch,tick,standings,finalScores,dt} from '../app/games/galaxy/engine.mjs'
import {livesLeft,modes} from '../app/public/galaxy/rules.js'
import {scoreAt} from '../app/public/galaxy/results.js'

const roster=Array.from({length:4},(_,slot)=>({id:'s'+slot,name:'Pilot '+slot}))
function match(n=4){
  const g=createMatch(roster.slice(0,n),{mode:'survival',minutes:1,respawn:1},42)
  g.time=0
  for(const p of g.players)p.wave=20
  return g
}
function lethal(p){
  p.safe=0
  p.hp=1
  p.bullets.push({id:++p.uid,x:p.x,y:p.y,vx:0,vy:0,t:0})
}
function run(g,n){for(let i=0;i<n;i++)tick(g)}

test('solo gets three ships, two real restarts and no time limit',()=>{
  const g=match(1),[p]=g.players
  for(const remaining of [2,1]){
    lethal(p)
    tick(g)
    assert.equal(p.dead,1)
    assert.equal(livesLeft(p,g.time),remaining)
    run(g,60)
    assert.equal(p.hp,100)
  }
  g.time=300
  tick(g)
  assert.equal(g.finished,false)
  lethal(p)
  tick(g)
  assert.equal(g.finished,true)
  assert.equal(finalScores(g)[0].lives,0)
  assert.equal(p.outAt,g.time)
})

test('each 120 seconds removes only unused reserves, never the current or respawning ship',()=>{
  const g=match(),[p,q]=g.players
  g.time=120-2*dt
  lethal(q)
  tick(g)
  assert.equal(livesLeft(p,g.time),3)
  assert.equal(livesLeft(q,g.time),2)
  tick(g)
  assert.equal(livesLeft(p,g.time),2)
  assert.equal(livesLeft(q,g.time),1)
  run(g,60)
  assert.equal(q.hp,100)
  g.time=240-dt
  tick(g)
  assert.ok(standings(g).every(a=>a.lives===1))
  assert.equal(g.finished,false)
})

test('survivor outranks all points and a simultaneous knockout uses scores including awards',()=>{
  const g=match(),[a,b,c,d]=g.players
  g.time=241
  d.score=999999
  b.score=100
  c.groundKills=1
  lethal(d)
  tick(g)
  assert.equal(g.finished,false)
  lethal(b);lethal(c)
  tick(g)
  assert.equal(g.finished,true)
  const result=finalScores(g)
  assert.deepEqual(result.map(p=>p.id),[a.id,c.id,b.id,d.id])
  assert.deepEqual(scoreAt(result,g.mode,g.awards,0).map(p=>p.id),[a.id,b.id,c.id,d.id])
  assert.equal(result[1].outAt,result[2].outAt)
  assert.ok(result[2].outAt>result[3].outAt)
})

test('simultaneous final deaths are independent of seat order, including a full draw',()=>{
  for(const points of [0,5000]){
    const g=match(2)
    g.time=241
    g.players[1].score=points
    g.players.forEach(lethal)
    tick(g)
    assert.equal(g.finished,true)
    assert.deepEqual(finalScores(g).map(p=>p.rank),points?[1,2]:[1,1])
    if(points)assert.equal(finalScores(g)[0].slot,1)
  }
})

test('knocked-out pilot cannot fly or receive sabotage, can launch once per 30 s at unlocked rivals',()=>{
  const g=match(),[p,q,r]=g.players
  g.time=241
  p.attack=100
  lethal(p)
  tick(g)
  const x=p.x
  p.keys={right:true,fire:true}
  q.attack=100
  q.actions={sabotage:true,target:p.id}
  run(g,1799)
  assert.equal(p.x,x)
  assert.equal(p.pending,undefined)
  assert.equal(q.attack,100)
  assert.ok(p.attack<100)
  tick(g)
  assert.equal(p.attack,100)
  q.lockUntil=g.time+5
  p.actions={sabotage:true,target:q.id}
  tick(g)
  assert.equal(p.attack,100)
  p.actions={sabotage:true,target:r.id}
  tick(g)
  assert.equal(p.attack,0)
  assert.equal(r.pending.slot,p.slot)
  run(g,61)
  assert.ok(r.lockUntil>g.time)
  assert.ok(p.attack<5)
})

test('room rejects removed mode and premature scoring, spectators follow the remaining pilots',t=>{
  assert.equal(Object.hasOwn(modes,'endless'),false)
  t.mock.timers.enable({apis:['setInterval']})
  let now=0,result,count=0,viewer
  const room=createGame({host:roster[0],clock:()=>now,onResult:r=>{result=r;count++},
    broadcastView:get=>viewer=JSON.parse(get())})
  t.after(()=>room.close())
  function join(user){
    const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,close(){},
      send(data){this.frame=JSON.parse(data)},command(m){this.emit('message',Buffer.from(JSON.stringify(m)))}})
    room.connect(ws,user)
    return ws
  }
  const [host]=roster.map(join)
  host.command({type:'config',key:'mode',value:'survival'})
  host.command({type:'config',key:'mode',value:'endless'})
  host.command({type:'start'})
  const advance=()=>{now+=500;t.mock.timers.tick(34)}
  for(let i=0;i<8;i++)advance()
  host.command({type:'stop'})
  assert.equal(host.frame.settings.mode,'survival')
  assert.equal(host.frame.phase,'running')
  room.leave(roster[1])
  const watcher=join(roster[1])
  watcher.command({type:'input',target:'s2',keys:['fire','special']})
  advance()
  assert.equal(watcher.frame.world.slot,2)
  assert.ok(watcher.frame.world.observer)
  assert.equal(viewer.world.observer,undefined)
  room.leave(roster[2])
  advance()
  assert.notEqual(watcher.frame.world.slot,2)
  room.leave(roster[3])
  for(let i=0;i<5;i++)advance()
  assert.equal(count,1)
  assert.deepEqual(result.places[0],['s0'])
  assert.equal(host.frame.phase,'finished')
})
