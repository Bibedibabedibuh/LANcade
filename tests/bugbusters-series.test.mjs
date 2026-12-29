import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/bugbusters/index.mjs'
import {Match} from '../app/games/bugbusters/match.mjs'
import {Series} from '../app/games/bugbusters/series.mjs'
import {defaults,choices,closingMs,coop} from '../app/public/bugbusters/rules.js'

function game(mode='short',n=3,opts={}){
 const seats=Array.from({length:n},(_,i)=>({id:i+1,name:'P'+(i+1)}))
 const m=new Match(seats,{...defaults,mode,seconds:0,bugs:9,...opts},1,235)
 m.time=0
 return m
}
function finish(m,i){
 const b=m.players[i].board
 b.grid.fill(0)
 Object.assign(b,{phase:'settled',left:0,finish:m.time,active:null})
 m.step()
}
test('Kurzschluss plays out every place past the original ten-second grace window',()=>{
 for(const seconds of [0,60]){
  const m=game('short',3,{seconds})
  finish(m,0)
  for(let i=0;i<1201;i++)m.step()
  assert.equal(m.phase,'running')
  assert.equal(m.end,seconds?60000:Infinity)
  assert.ok(m.players[1].target===m.players[2])
  finish(m,1)
  for(let i=0;i<1201;i++)m.step()
  assert.equal(m.phase,'running')
  assert.equal(m.players[2].target,null)
  finish(m,2)
  assert.deepEqual(m.places,[[1],[2],[3]])
 }
 const m=game('short',3,{seconds:60})
 finish(m,1);m.time=59990;m.step()
 assert.equal(m.phase,'finished')
 assert.equal(m.places.flat().length,3)
})
test('Reserve is opt-in. Old input IDs cannot drop a replacement. Swaps preserve deal, damage and attack timers',()=>{
 assert.equal(defaults.hold,false)
 assert.equal(defaults.wins,1)
 for(const mode of choices.mode){
  const off=game(mode),p0=off.players[0]
  off.input(p0,{pair:1,seq:1,round:1,action:'hold'})
  assert.equal(p0.queue.length,0)
  assert.equal(p0.board.act('hold',0),false)
  const m=game(mode,3,{hold:true}),p=m.players[0],b=p.board
  const get=()=>m.view().players[0]
  const first=[b.active.a,b.active.b],next=get().next
  b.inbox.push({x:1,c:3,at:0})
  b.act('cw',0)
  for(const [seq,action] of [[1,'hold'],[2,'drop']])m.input(p,{pair:1,seq,round:1,action})
  m.step();m.step()
  assert.deepEqual(get().reserve,first)
  assert.equal(get().canHold,false)
  assert.equal(b.act('hold',20),false)
  assert.equal(b.used,0)
  assert.deepEqual([b.active.a,b.active.b],next[0])
  assert.equal(b.active.d,0)
  assert.equal(b.inbox[0].at,0)
  assert.equal(b.damage,0)
  assert.ok(b.act('drop',20))
  for(let i=0;i<500&&!b.active;i++)m.step()
  assert.equal(get().canHold,true)
  const before=get()
  assert.ok(b.act('hold',m.time))
  assert.deepEqual([b.active.a,b.active.b],first)
  assert.deepEqual(get().reserve,next[1])
  assert.notEqual(get().pair,before.pair)
  assert.deepEqual(get().next,before.next)
  assert.equal(b.used,1)
  assert.equal(b.act('hold',m.time),false)
 }
})
test('Hold respects occupied entry cells and follows the field in Hot Swap',()=>{
 const s=game('shared',2,{hold:true}),[a,b]=s.players.map(p=>p.board)
 a.active.i-=s.arena.width
 b.active.i=a.active.i+s.arena.width
 assert.equal(a.act('hold',0),false)
 assert.equal(a.reserve,null)
 assert.equal(a.index,1)
 const m=game('swap',2,{hold:true}),p=m.players[0]
 assert.ok(p.board.act('hold',0))
 const before=m.view().players[0]
 m.time=14990;m.step()
 const recipient=m.view().players[1]
 assert.deepEqual(recipient.reserve,before.reserve)
 assert.equal(recipient.canHold,false)
 assert.equal(m.view().players[0].reserve,null)
})
test('Shared Memory returns a displaced reserve pair with the swap lock intact',()=>{
 const m=game('shared',2,{hold:true}),b=m.players[0].board
 b.reserve=[3,1]
 assert.ok(b.act('hold',0))
 const index=b.index
 b.grid.fill(5)
 m.arena.protect()
 assert.equal(b.phase,'waiting')
 b.grid.fill(0)
 b.advance(10)
 assert.deepEqual([b.active.a,b.active.b],[3,1])
 assert.equal(b.index,index)
 assert.equal(b.act('hold',10),false)
})
test('First to three: tie, lead change, DNF, new fields, accumulated stats and shared final rank',()=>{
 let m=game('short',4,{wins:3,hold:true})
 const series=new Series(m)
 for(const [i,winners] of [[1],[2],[1,2],[1,2]].entries()){
  m.players[3].quit=true
  m.players.forEach(p=>{p.rank=winners.includes(p.id)?1:3;p.board.used=3})
  assert.equal(series.settle(m),i===3)
  if(i===3)break
  const old=m
  m=series.next(m)
  assert.equal(m.round,i+2)
  assert.notEqual(m.seed,old.seed)
  assert.ok(m.players[3].quit)
  assert.equal(m.players[0].board.reserve,null)
 }
 assert.deepEqual(m.places.flat(),[1,2,3])
 assert.deepEqual(m.players.map(p=>p.rank),[1,1,3,null])
 assert.equal(series.scores[0].used,12)
})
test('Coop and solo count successful rounds against the infection and cannot loop forever on defeats',()=>{
 for(const mode of ['shared','swap','boss','sprint'])for(const success of [false,true]){
  let m=game(mode,coop(mode)?3:1,{wins:2})
  const s=new Series(m)
  for(const [i,won] of [true,false,success].entries()){
   m.won=won
   m.players[0].board.finish=won?80:null
   assert.equal(s.settle(m),i===2)
   if(i<2)m=s.next(m)
  }
  assert.equal(m.won,success)
  assert.equal(s.infection,success?1:2)
  assert.deepEqual(m.places,success?[m.players.map(p=>p.id)]:[])
 }
})
test('Host controls, break, reconnect, single official result and fresh rematch in a real room',t=>{
 let tick,now=0
 t.mock.method(globalThis,'setInterval',fn=>{tick=fn})
 t.mock.method(performance,'now',()=>now)
 const results=[],host={id:'a',name:'A'},guest={id:'b',name:'B'}
 const room=createGame({host,onResult:r=>results.push(r)})
 t.after(()=>room.close())
 function seat(user){
  const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,send:s=>{ws.view=JSON.parse(s)}})
  room.connect(ws,user)
  ws.cmd=m=>ws.emit('message',JSON.stringify(m))
  ws.set=(key,value)=>ws.cmd({type:'set',key,value})
  return ws
 }
 const a=seat(host)
 let b=seat(guest)
 b.set('wins',5);b.set('hold',true);a.set('wins',6);a.set('hold',1)
 assert.equal(a.view.options.wins,1);assert.equal(a.view.options.hold,false)
 a.set('mode','short');a.set('seconds',60);a.set('wins',3);a.set('hold',true)
 a.cmd({type:'start'})
 const advance=ms=>{while(ms>0){const d=Math.min(500,ms);now+=d;ms-=d;tick()}}
 for(let heat=1;heat<=3;heat++){
  assert.equal(a.view.round,heat)
  assert.equal(b.view.series.number,heat)
  advance(3000)
  if(heat===2){
   a.cmd({type:'input',round:1,pair:1,seq:9,action:'hold'})
   advance(100)
   assert.equal(a.view.players[0].reserve,null)
  }
  advance(60000)
  assert.equal(results.length,heat===3?1:0)
  if(heat<3){
   assert.ok(a.view.series.pause)
   assert.equal(room.status().phase,'running')
   b.emit('close');b=seat(guest)
   assert.deepEqual(a.view.players,b.view.players)
   assert.equal(b.view.players[0].wins,heat)
   advance(closingMs)
  }
 }
 assert.equal(a.view.phase,'finished')
 assert.deepEqual(a.view.players,b.view.players)
 assert.equal(a.view.report.round,3)
 assert.deepEqual(results[0].places,[['a','b']])
 advance(closingMs+30000)
 a.cmd({type:'start'})
 assert.equal(a.view.round,4)
 assert.equal(b.view.series.number,1)
 assert.equal(a.view.players[0].wins,0)
 assert.equal(results.length,1)
 advance(64000)
 assert.ok(a.view.series.pause)
 room.leave(guest)
 advance(closingMs)
 assert.equal(a.view.phase,'finished')
 assert.equal(a.view.round,4)
 assert.equal(a.view.players[0].wins,1)
 assert.equal(results.length,2)
 assert.deepEqual(results[1].places,[['a']])
 assert.deepEqual(results[1].dnfIds,['b'])
})
