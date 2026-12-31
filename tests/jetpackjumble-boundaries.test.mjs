import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/jetpackjumble/index.mjs'
import {race,tick,result} from '../app/games/jetpackjumble/race.mjs'
import {preview} from '../app/public/jetpackjumble/motion.js'
import {END,HZ,hallTicks} from '../app/public/jetpackjumble/rules.js'

const users=['host','guest'].map((id,avatar)=>({id,name:id,online:true,avatar}))
class Peer extends EventEmitter{
  readyState=1
  bufferedAmount=0
  send(data){this.state=JSON.parse(data).state}
  close(){this.readyState=3}
  message(msg){this.emit('message',JSON.stringify(msg))}
}

for(const offset of [-1,0,1])test('departure '+offset+' ms relative to finish respects server time',t=>{
  let time=0
  const results=[],[host,guest]=[new Peer(),new Peer()]
  const game=createGame({host:users[0],clock:()=>time,onResult:r=>results.push(r)})
  t.after(()=>game.close())
  game.connect(host,users[0]);game.connect(guest,users[1])
  t.mock.method(Math,'random',()=>35/2**32)
  host.message({type:'start',round:0})
  const finish=3000+END*1000/HZ
  time=finish-20
  // A move catches the server up to its last frame before the deadline.
  host.message({type:'move',round:1,tick:-180,seq:1,down:false})
  time=finish+offset
  game.leave(users[1])
  time=finish+20
  host.message({type:'move',round:1,tick:END-2,seq:2,down:false})
  assert.equal(results.length,1)
  assert.deepEqual(results[0].dnfIds,offset<0?['guest']:[])
  assert.equal(results[0].places.flat().includes('guest'),offset>=0)
})

for(const at of [hallTicks-1,hallTicks,hallTicks+1])test('simultaneous gate contact and shared rank on tick '+at,()=>{
  const g=race(users,35)
  Object.assign(g,{tick:at-1,hazards:[{kind:'gate',x:10}],items:[],events:[]})
  for(const p of g.players)Object.assign(p,{x:8.1,y:6,down:true})
  tick(g)
  assert.deepEqual(g.players.map(p=>p.hit),[at,at])
  tick(g)
  assert.deepEqual(g.players.map(p=>p.hits),[1,1])
  assert.deepEqual(result(g.players).places,[['host','guest']])
})

for(const high of [false,true])test('preview follows '+(high?'rising':'falling')+' vent through hall boundary',()=>{
  const g=race(users,35,'classic')
  Object.assign(g,{tick:hallTicks-3,hazards:[{kind:'vent',high,x:10}],items:[]})
  const [pilot]=g.players
  Object.assign(pilot,{x:10,y:11,down:true})
  const start={...pilot}
  for(let n=1;n<=6;n++){
    const before=pilot.y
    tick(g)
    const frame=preview(start,hallTicks-3,g.tick-.5,true,g.hazards)
    assert.ok(Math.abs(frame.y-(before+pilot.y)/2)<1e-10)
    const projected=preview(start,hallTicks-3,g.tick,true,g.hazards)
    for(const key of ['x','y','vy'])assert.equal(projected[key],pilot[key])
  }
})

for(const ride of [1,2,3,4,5,6,7])test('preview exits vehicle '+ride+' at its confirmed expiry',()=>{
  const g=race(users,35,'classic')
  Object.assign(g,{tick:1799,hazards:[],items:[]})
  const [pilot]=g.players
  Object.assign(pilot,{ride,until:1800,y:8,vy:16,down:true})
  const projected=preview(pilot,g.tick,1800)
  assert.equal(pilot.ride,ride)
  tick(g)
  for(const key of ['ride','guard','boom','vy','y'])assert.equal(projected[key],pilot[key])
})

test('slow socket resumes with the latest state, ignores an old peer and stale rounds',t=>{
  let time=0
  const frames=[],results=[]
  const game=createGame({host:users[0],clock:()=>time,broadcastView:data=>frames.push(JSON.parse(data).state),onResult:r=>results.push(r)})
  t.after(()=>game.close())
  const host=new Peer(),guest=new Peer(),next=new Peer(),viewer=new Peer()
  game.connect(host,users[0]);game.connect(guest,users[1])
  guest.message({type:'start',round:0})
  assert.equal(game.status().phase,'lobby')
  host.message({type:'start',round:0})
  guest.bufferedAmount=65536
  time=3001
  host.message({type:'move',round:1,tick:-180,seq:1,down:false})
  guest.message({type:'move',round:1,tick:0,seq:1,down:true})
  game.watch(viewer,{id:'watch'})
  assert.equal(guest.state.tick,-180)
  assert.equal(host.state.tick,0)
  guest.bufferedAmount=0
  game.watch(viewer,{id:'watch'})
  assert.equal(guest.state.players[1].down,true)
  game.connect(next,users[1])
  guest.message({type:'move',round:1,tick:0,seq:2,down:true})
  next.emit('message','{')
  next.message({type:'move',round:1,tick:0,seq:1,down:true})
  game.watch(viewer,{id:'watch'})
  assert.equal(next.state.players[1].down,false)
  for(let round=1;round<=3;round++){
    time+=123100
    host.message({type:'move',round,tick:frames.at(-1).tick,seq:5,down:true})
    assert.equal(results.length,round)
    host.message({type:'start',round,same:true})
    next.message({type:'move',round,tick:-180,seq:9,down:true})
    game.watch(viewer,{id:'watch'})
    assert.equal(next.state.round,round+1)
    assert.equal(next.state.players[1].seq,0)
  }
})
