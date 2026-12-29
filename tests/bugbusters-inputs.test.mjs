import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../app/games/bugbusters/match.mjs'
import {defaults,BUG,SIZE} from '../app/public/bugbusters/rules.js'
import {inputTracker} from '../app/public/bugbusters/inputs.js'

function shared(n=2){
 const match=new Match(Array.from({length:n},(_,i)=>({id:i+1,name:'Seat '+i})),{...defaults,mode:'shared'},1,235)
 match.time=12000
 match.arena.grid.fill(0)
 match.arena.grid[0]=BUG|3
 return match
}
function client(match,index){
 const sounds=[],player=match.players[index]
 const inputs=inputTracker(a=>sounds.push(a),()=>{})
 let seq=0
 function read(){
  const packet={...match.view(),options:match.opt,replies:match.takeReplies(player)}
  inputs.update(packet.players[index],packet,match.time)
  return packet
 }
 function send(action,repeat=false){
  const p=match.view().players[index]
  const m={round:1,pair:p.pair,seq:++seq,action}
  match.input(player,m)
  inputs.request(p,m,true,repeat,match.time)
  return p.intent
 }
 return {inputs,send,read,sounds}
}

test('Shared Memory: 20 blocked and 20 successful rotations, private results and no replayed tones',()=>{
 const m=shared(),[p,q]=m.players,c=client(m,0),w=m.arena.width
 for(let i=0;i<20;i++){
  p.board.active={i:8*w+4,d:0,a:1,b:2}
  q.board.active={i:9*w+4,d:0,a:3,b:1}
  assert.equal(c.send('cw').status,'sent')
  m.step()
  assert.equal(m.view().players[0].replies,undefined)
  assert.deepEqual(m.takeReplies(q),[])
  const blocked=c.read()
  assert.equal(blocked.players[0].ack,2*i+1)
  assert.equal(blocked.players[0].intent.status,'blocked')
  assert.equal(p.board.active.d,0)
  assert.equal(c.sounds.length,i)
  q.board.active.i++
  c.send('cw')
  m.step()
  const accepted=c.read()
  assert.equal(accepted.players[0].intent.status,'applied')
  assert.equal(p.board.active.d,1)
  c.inputs.update(accepted.players[0],accepted,m.time)
  assert.equal(c.sounds.length,i+1)
 }
})
test('Shared Memory: reject a drop through another player and handle several outcomes in one packet',()=>{
 const m=shared(),[p,q]=m.players,c=client(m,0),w=m.arena.width
 p.board.active={i:8*w+4,d:0,a:1,b:2}
 q.board.active={i:7*w+4,d:0,a:3,b:1}
 for(const a of ['drop','left','left','cw'])c.send(a)
 for(let i=0;i<4;i++)m.step()
 const packet=c.read()
 assert.deepEqual(packet.replies.map(r=>r.status),['blocked','applied','applied','applied'])
 assert.deepEqual(c.sounds,['left','cw'])
 assert.equal(p.board.used,0)
 assert.equal(p.board.active.d,1)
 assert.equal(p.board.active.i%w,2)
})
test('Eight simultaneous drops: wait at the head of the queue, discard a stale follow-up silently',()=>{
 const m=shared(8),w=m.arena.width,c=client(m,1)
 const [p,q]=m.players
 p.board.grid[2]=p.board.grid[2+w]=BUG|1
 p.board.active={i:10*w+2,d:3,a:1,b:1}
 for(let i=0;i<8;i++)(i===1?c:client(m,i)).send('drop')
 for(let i=0;i<5;i++)m.step()
 assert.equal(c.read().players[1].intent.status,'waiting')
 assert.equal(c.send('left').status,'waiting')
 for(let i=0;i<19;i++)m.step()
 assert.equal(c.read().players[1].intent.status,'waiting')
 assert.equal(q.board.used,0)
 m.step()
 assert.equal(q.board.used,1)
 assert.equal(q.board.lastLock,12250)
 assert.ok(!c.read().players[1].intent)
 const pos=q.board.active.i
 m.step()
 assert.equal(c.read().replies[0].status,'stale')
 assert.equal(q.board.active.i,pos)
 assert.deepEqual(c.sounds,[])
 assert.equal(q.board.events.filter(e=>e[1]==='drop').length,1)
})
test('Input feedback cannot migrate to a new field, piece, round or reconnected seat',()=>{
 for(const patch of [{field:2},{pair:2},{round:2},{rejoin:true}]){
  const m=shared(),c=client(m,0)
  c.send('cw')
  m.step()
  const packet={...m.view(),options:m.opt,replies:m.takeReplies(m.players[0])}
  if(patch.rejoin)c.inputs.reset()
  if(patch.round)packet.round=patch.round
  const p={...packet.players[0],...patch}
  c.inputs.update(p,packet)
  assert.ok(!p.intent)
  assert.deepEqual(c.sounds,[])
 }
})
test('A drop stays pending across earlier snapshots and never places a client-side chip',()=>{
 const inputs=inputTracker(()=>assert.fail('predicted drop sound'),()=>{})
 const player=()=>({pair:1,field:1,active:{i:121,d:0,a:1,b:2},grid:new Uint8Array(SIZE),ack:0})
 const state={options:defaults,round:1,time:1000,end:60000}
 const p=player()
 inputs.request(p,{round:1,pair:1,seq:1,action:'drop'},false)
 assert.equal(p.intent.status,'landing')
 for(let i=0;i<3;i++){
  const echo=player()
  inputs.update(echo,state)
  assert.equal(echo.intent.status,'landing')
  assert.equal(echo.active.i,121)
  assert.ok(!echo.grid.some(Boolean))
 }
 const next={...player(),pair:2,ack:1}
 inputs.update(next,state)
 assert.ok(!next.intent)
})
