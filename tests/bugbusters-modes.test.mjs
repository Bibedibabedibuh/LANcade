import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../app/games/bugbusters/match.mjs'
import {example} from '../app/public/bugbusters/practice.js'
import {lines,settle} from '../app/games/bugbusters/board.mjs'
import {faces} from '../app/public/bugbusters/effects.js'
import {ending} from '../app/public/bugbusters/finale.js'
import {BUG,H,W,defaults,delta,coop,newModes} from '../app/public/bugbusters/rules.js'

function game(mode,n=3,opt={}){
 const seats=Array.from({length:n},(_,i)=>({id:String(i),name:'Test '+i}))
 const m=new Match(seats,{...defaults,mode,bugs:9,...opt},1,4345)
 m.time=0
 return m
}
function step(m,n=1){while(n-->0)m.step()}

function lastBridge(time){
 const m=game('swap'),[actor,...rest]=m.players
 for(const p of rest){
  p.board.grid.fill(0)
  Object.assign(p.board,{active:null,left:0,finish:13000,phase:'settled'})
  p.finished=true
 }
 Object.assign(actor.board,{grid:example(true).grid,left:6,active:{i:93,d:0,a:1,b:2}})
 m.time=time
 m.input(actor,{round:1,seq:1,pair:m.view().players[0].pair,action:'drop'})
 step(m)
 return m
}
test('Hot Swap credits both waves to the placement across the handover',()=>{
 for(const time of [14590,14980,14990]){
  const m=lastBridge(time)
  step(m,100)
  assert.equal(m.won,true)
  assert.deepEqual(m.places,[['0','1','2']])
  assert.deepEqual(m.view().players.map(p=>[p.field,p.used,p.kills,p.best]),[[2,1,6,2],[3,0,0,0],[1,0,0,0]])
 }
})
test('Hot Swap finishes the last chain after departure, including at the deadline',()=>{
 for(const end of [15000,60000]){
  const m=lastBridge(14590)
  m.end=end
  m.players[0].quit=true
  step(m,100)
  assert.equal(m.won,true)
  assert.deepEqual(m.places,[['1','2']])
  assert.equal(m.view().progress.left,0)
  assert.equal(m.players[0].rank,null)
 }
})

test('Bot speed requires only bots left and resets at the end of the round',()=>{
 const m=game('last',4),[a,b,c,d]=m.players
 c.level=0;d.level=2
 a.outAt=0;b.offline=14000
 assert.equal(m.view().canSpeed,false)
 b.quit=true
 assert.equal(m.view().canSpeed,true)
 m.rate=8;step(m)
 assert.equal(m.view().rate,8)
 c.outAt=m.time;step(m)
 assert.equal(m.phase,'finished')
 assert.equal(m.view().rate,1)
 assert.equal(m.view().canSpeed,false)
})
test('Hot Swap restores normal speed on the exact step a human receives a playable board',()=>{
 const m=game('swap',2),[human,cpu]=m.players
 cpu.level=0
 Object.assign(human.board,{left:0,finish:1,active:null,phase:'settled'})
 step(m)
 assert.equal(m.view().canSpeed,true)
 m.rate=8;m.time=14980;step(m)
 assert.equal(m.rate,8)
 step(m)
 assert.equal(m.time,15000)
 assert.equal(m.rate,1)
 assert.equal(m.view().canSpeed,false)
 assert.ok(human.board.active)
})

test('Finale respects solo timeout, shared victory, defeat and personal rank after spectating',()=>{
 const player={left:1,rank:1,finish:null},state={options:{...defaults},players:[player],closingStart:320}
 const result=()=>ending(state,player,false,de=>de)
 assert.equal(result().won,false)
 state.players.push({rank:2})
 assert.equal(result().won,true)
 Object.assign(player,{rank:2,finish:15000,left:0})
 assert.equal(result().won,false)
 for(const mode of ['boss','shared','swap']){
  state.options.mode=mode
  state.progress={won:false,left:1,total:18}
  assert.equal(result().won,false)
  state.progress={won:true,left:0,total:18}
  assert.equal(result().won,true)
  assert.equal(result().start,320)
 }
})

test('Boss Infection previews each mutation without changing the volley or consuming RNG',()=>{
 for(const tier of [1,2,3]){
  const m=game('boss',2)
  const b=m.players[0].board
  b.damage=(tier-1)*m.maxHp/3
  step(m)
  m.time=m.nextEvent-100
  const aim=m.view().players[0].aim
  assert.equal(aim.length,tier)
  assert.deepEqual(m.view().players[0].aim,aim)
  step(m,10)
  assert.deepEqual(b.inbox.map(v=>v.x),aim)
  b.own=true;b.wave=4;b.counter()
  assert.deepEqual(b.events.at(-1).slice(1),['block',tier,{columns:aim,full:true}])
 }
})

test('Shared Memory tracks both contributors and preserves ownership during a cascade',()=>{
 const m=game('shared',2),[a,b]=m.players.map(p=>p.board)
 const {grid,owners}=m.arena
 grid.fill(0)
 Object.assign(a.active,{a:1,b:1,i:13*12+4})
 Object.assign(b.active,{a:1,b:1,i:13*12+6})
 a.act('drop',0);b.act('drop',0)
 step(m,16)
 assert.deepEqual(b.events.find(e=>e[1]==='clear')[3].team,[1,2])
 assert.equal(owners.some(Boolean),false)
 grid[24]=1|32;grid[36]=2|24;owners[24]=owners[36]=2
 settle(grid,true,owners)
 assert.deepEqual([owners[12],owners[24],owners[36]],[2,2,0])
})

test('The green face reacts to a projected four and never wraps across a row',()=>{
 const grid=new Uint8Array(W*(H+2)),p={grid,active:{a:64,b:2,i:13*W+3,d:0}}
 grid[0]=BUG|64;grid[1]=grid[2]=64
 assert.equal(faces(p,0,true)(0,64),2)
 grid[2]=0;grid[W-1]=64
 assert.equal(faces(p,0,true)(0,64),0)
})

test('Shared Memory joins two players in one cross-boundary clear and counts the team once',()=>{
 const m=game('shared',2),[a,b]=m.players.map(p=>p.board)
 const g=a.grid
 assert.equal(g,b.grid);assert.equal(a.width,12)
 g.fill(0);g[4]=g[7]=BUG|1
 a.left=b.left=m.arena.left=2
 Object.assign(a.active,{a:1,b:1,i:13*12+5})
 a.act('drop',0)
 assert.equal(a.hits.length,4)
 step(m,30)
 assert.equal(m.won,true)
 assert.deepEqual(m.places,[['0','1']])
 assert.equal(a.kills,2);assert.equal(b.kills,0)
})
test('Shared Memory prevents overlap, tunnelling through a teammate and row wrapping',()=>{
 const m=game('shared',2),[a,b]=m.players.map(p=>p.board)
 a.grid.fill(0)
 b.active.i=a.active.i+2
 assert.equal(a.act('right',0),false)
 b.active.i=a.active.i-12
 assert.equal(a.act('drop',0),false)
 assert.equal(a.act('down',0),false)
 a.grid.fill(1,10,14);assert.equal(lines(a.grid).count,0)
})
test('Hot Swap transfers unfinished pairs and rejects old commands even with identical pair indices',()=>{
 const m=game('swap'),[p,q]=m.players
 const first=p.board,second=q.board
 q.board.act('right',0)
 const prev=m.view().players[0].pair
 m.time=14990;step(m)
 assert.equal(p.board,second);assert.equal(p.board.active.i,122)
 assert.equal(m.view().progress.turn,1)
 m.input(p,{pair:prev,seq:1,round:1,action:'drop'})
 assert.equal(p.queue.length,0)
 m.time=29990;step(m);m.time=44990;step(m)
 assert.equal(p.board,first)
})
test('Hot Swap has no sprint grace deadline and clean boards travel with the rotation',()=>{
 const m=game('swap')
 const b=m.players[0].board
 b.left=0;b.finish=1;b.active=null;b.phase='settled'
 step(m);assert.equal(m.end,120000)
 m.time=14990;step(m)
 assert.ok(m.players[2].finished)
 assert.ok(!m.players[0].finished)
 assert.equal(m.phase,'running')
})
test('Boss Infection takes damage from matches, varies its attacks and awards a team win',()=>{
 const m=game('boss',2),[a,b]=m.players.map(p=>p.board)
 a.grid.fill(0);a.grid.fill(BUG|1,0,4);a.active=null;a.resolve(true)
 step(m,28);assert.equal(a.damage,9)
 a.damage=20;m.time=11990;step(m)
 assert.equal(m.tier,2);assert.equal(b.inbox.length,2)
 a.damage=45;step(m);assert.equal(m.tier,3)
 b.damage=9;step(m);assert.equal(m.won,true)
 assert.deepEqual(m.places,[['0','1']])
})
test('Virus Rush has a clock, injects new viruses, replenishes cleared boards and scores total kills',()=>{
 const m=game('rush',3,{seconds:0})
 assert.equal(m.end,120000)
 m.time=6990;step(m)
 const [a,b,c]=m.players.map(p=>p.board)
 a.act('drop',m.time);step(m,200)
 assert.equal(a.left+a.kills,11)
 b.left=0;b.finish=m.time;b.active=null;b.phase='settled'
 step(m);assert.equal(b.stage,1);assert.equal(b.left,9)
 assert.ok(b.active)
 a.kills=9;b.kills=9;c.kills=8
 a.faults=1;m.time=m.end-10;step(m)
 assert.deepEqual(m.places,[['1'],['0'],['2']])
})
for(const mode of ['last','royale'])test(mode+' eliminates on overflow, preserves spectator status and settles ties',()=>{
 const m=game(mode,4)
 const eliminate=p=>{
  p.board.grid[121]=1;p.board.phase='settled';p.board.active=null
 }
 eliminate(m.players[2]);step(m)
 assert.equal(m.players[2].outAt,10)
 assert.equal(m.players[2].quit,undefined)
 assert.equal(m.tier,mode==='royale'?2:1)
 assert.equal(m.players[0].board.pressure,mode==='royale'?60:0)
 eliminate(m.players[0]);eliminate(m.players[3]);step(m)
 assert.equal(m.phase,'finished')
 assert.deepEqual(m.places[0],['1'])
 assert.deepEqual(m.places[1],['0','3'])
 assert.deepEqual(m.places[3],['2'])
})
for(const mode of Object.keys(newModes)){
 test(mode+' supports a full room, a replay and no false team victory at the deadline',()=>{
  const m=game(mode,12,{four:true}),copy=game(mode,12,{four:true})
  assert.deepEqual(m.view(),copy.view())
  for(const p of m.players){
   assert.equal(lines(p.board.grid).count,0)
   assert.equal(p.board.grid.length,(H+2)*(mode==='shared'?72:W))
   const a=p.board.active
   assert.equal(p.board.grid[a.i+delta(a.d,p.board.width)],0)
  }
  m.time=m.end-10;step(m)
  assert.equal(m.phase,'finished')
  if(coop(mode)){assert.equal(m.won,false);assert.deepEqual(m.places,[])}
  else assert.equal(m.places[0].length,12)
 })
}
