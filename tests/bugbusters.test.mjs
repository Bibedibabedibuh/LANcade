import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Board,lines,erase,settle} from '../app/games/bugbusters/board.mjs'
import {Match,rank,awards} from '../app/games/bugbusters/match.mjs'
import {deal,layout} from '../app/games/bugbusters/layouts.mjs'
import {plan} from '../app/games/bugbusters/cpu.mjs'
import {W,SIZE,defaults,land,move,partner,BUG,LINK,GREEN,COLOR,hues,remaining,place} from '../app/public/bugbusters/rules.js'
import {PartySeries} from '../app/series.mjs'
import {example as exercise,preview} from '../app/public/bugbusters/practice.js'
import {counterWindow} from '../app/public/bugbusters/hud.js'

const grid=()=>new Uint8Array(SIZE)
const board=(g=grid(),bugs=8)=>new Board({grid:g,pairs:Array(200).fill([1,2])},{...defaults,bugs})
const seats=['a','b','c'].map(id=>({id,name:id}))
const match=()=>new Match(seats,{...defaults,mode:'short'},1,43)
const resolve=b=>{for(let i=0;b.phase!=='settled'&&i<1000;i++)b.advance(i*10);assert.equal(b.phase,'settled')}
test('practice: every displayed clear and falling row agrees with the live Board',()=>{
 for(const bridge of [false,true]){
  const {grid,pair}=exercise(bridge)
  assert.equal(preview(grid,pair).at(-1).stage,'retry')
  const b=board(grid,bridge?6:2)
  b.active=pair
  for(const key of bridge?['left','cw','cw']:['left','ccw'])b.act(key,0)
  const frames=preview(grid,b.active)
  assert.deepEqual(exercise(bridge).grid,grid)
  assert.equal(frames.at(-1).stage,'done')
  assert.equal(frames.filter(f=>f.stage==='fall').length,bridge?3:0)
  b.act('drop',0)
  const clears=[],falls=[]
  for(let i=0;i<200&&b.phase!=='settled';i++){
   if(b.phase==='flash'&&b.delay===150)clears.push(b.hits.slice())
   const before=b.grid.slice(),phase=b.phase
   b.advance(10*i)
   if(phase==='gravity'&&before.some((c,j)=>c!==b.grid[j]))falls.push(b.grid.slice())
  }
  assert.deepEqual(frames.filter(f=>f.stage==='match').map(f=>f.cells),clears)
  assert.deepEqual(frames.filter(f=>f.stage==='fall').map(f=>f.grid),falls)
  assert.deepEqual(frames.at(-1).grid,b.grid)
  assert.equal(b.wave,bridge?2:1)
  assert.equal(b.left,0)
 }
})
test('counter window: shield boundary, next pair, staggered packets and later placement',()=>{
 const t=de=>de,p={inbox:[]},label=ms=>counterWindow(p,ms,t)?.label
 assert.match(label(9990),/Startschutz/)
 assert.equal(label(10000),undefined)
 p.inbox=[{at:null}]
 assert.match(label(13000),/nächstem Chip/)
 p.inbox=[{at:10000},{at:10000},{at:10500}]
 assert.match(label(12499),/2 von 3.*0,1 s/)
 assert.match(label(12500),/bei Ablage/)
})
test('counter: only delivered chips count, even with partial capacity or protection',()=>{
 for(const [time,capacity,sent,reason] of [[9990,6,0,'shield'],[10000,6,2,undefined],[10000,1,1,'space'],[10000,0,0,'space']]){
  const m=match(),p=m.players[0],b=p.board,dest=p.target.board
  m.time=time-10
  Object.assign(b,{active:null,own:true,phase:'settled',wave:3,multi:0,cleared:1,inbox:[{x:0,c:1},{x:1,c:2}]})
  dest.inbox=[0,1,2,3,6,7].slice(0,6-capacity).map(x=>({x,c:1,at:0}))
  m.step()
  assert.deepEqual(b.balance,{at:time,wave:3,total:4,blocked:2,to:p.target.id,sent,reason})
  assert.equal(dest.inbox.length,6-capacity+sent)
  assert.equal(b.sent,sent)
  assert.equal(m.view().players[0].lastBlock,undefined)
  const previous=b.balance
  b.balance=null
  m.phase='finished'
  assert.deepEqual(m.view().players[0].lastBlock,previous)
 }
})
function example(){
 const g=grid()
 for(const [x,y,v] of [[2,5,5],[3,2,6],[4,8,7],[7,3,5],[8,6,6],
  [1,1,3],[1,2,1],[2,1,2],[2,2,3],[2,3,1],[3,1,1],[4,1,2],[4,2,3],[4,3,1],[7,1,2],[8,1,3],[8,2,1],[9,1,2],[9,2,2],[9,3,3],
  [5,4,6],[5,5,2],[5,6,2|8],[6,1,7],[6,2,7],[6,3,3],[6,6,3|16]])g[(y-1)*W+x-1]=v
 const b=board(g)
 b.active.i=11*W+3;b.inbox=[{x:0,c:1,at:1}]
 return b
}
test('one end supports the whole pair over a ledge, including on hard drop',()=>{
 const b=example()
 assert.deepEqual(land(b.grid,b.active),[75,76])
 assert.ok(b.act('drop',3000));resolve(b)
 assert.equal(b.left,8);assert.equal(b.wave,0)
 assert.equal(partner(b.grid[75]),1);assert.equal(partner(b.grid[76]),-1)
 assert.equal(b.grid[58],0)
 assert.equal(b.counter(),0);assert.equal(b.inbox.length,1)
})
test('a half released by a match still drops and chains into a counter',()=>{
 const b=example()
 b.active=null
 b.grid[75]=1;b.grid[58]=2
 b.resolve(true);resolve(b)
 assert.equal(b.left,5);assert.equal(b.wave,2)
 assert.equal(b.counter(),1);assert.equal(b.inbox.length,0)
})
test('turns keep a fixed footprint, reversing colours after two turns',()=>{
 for(const a of ['cw','ccw']){
  const g=grid(),p={i:3+W*6,d:0,a:1,b:2}
  const first=move(g,p,a),second=move(g,first,a)
  assert.equal(first.i,p.i+(a==='cw'?W:0))
  assert.deepEqual(second,{...p,i:p.i+1,d:2})
  assert.deepEqual(move(g,move(g,second,a),a),p)
  assert.deepEqual(move(g,first,a==='cw'?'ccw':'cw'),p)
  g[p.i+W]=5;assert.equal(move(g,p,a),p)
 }
})
test('airborne pairs never hard drop after sliding off a ledge',()=>{
 const b=board()
 b.active.i=5*W+2;b.grid[4*W+2]=5
 for(let i=0;i<36;i++)b.advance(i*10)
 assert.equal(b.touched,true)
 b.act('right',360)
 for(let i=0;i<155;i++)b.advance(370+i*10)
 assert.equal(b.active.i,3*W+3);assert.equal(b.used,0)
 assert.equal(b.lock,0)
})
test('wall kicks and bounded contact deadline',()=>{
 const b=board(),p={i:9,d:1,a:2,b:3}
 assert.deepEqual(move(b.grid,p,'cw'),{...p,i:1,d:2})
 assert.deepEqual(move(b.grid,{...p,i:17},'cw'),{...p,i:8,d:2})
 assert.equal(move(b.grid,p,'left'),p)
 b.active.i=4
 for(let i=0;i<165;i++){
  if(i%15===0)b.act(i%2?'right':'left',i*10)
  b.advance(i*10)
  if(!b.active)break
 }
 assert.equal(b.resets,6);assert.equal(b.active,null)
})
test('loose pieces fall one row per 100 ms and bridges stop together',()=>{
 const b=board()
 b.active=null;b.grid.fill(5,0,4);b.grid[4*W]=9;b.grid[4*W+1]=18
 b.grid[5*W+3]=3;b.grid[4*W+4]=2;b.grid[2*W+4]=6
 b.resolve(true)
 for(let i=1;i<=15;i++)b.advance(i*10)
 for(let i=0;i<60;i++){
  const rows=Math.floor(i/10)
  assert.equal(b.phase,'gravity')
  assert.equal(b.grid.indexOf(9),Math.max(0,4-rows)*W)
  assert.equal(b.grid.indexOf(18),Math.max(0,4-rows)*W+1)
  assert.equal(b.grid.indexOf(3),(5-rows)*W+3)
  assert.equal(b.grid.indexOf(2),Math.max(3,4-rows)*W+4)
  b.advance(160+i*10)
 }
 assert.equal(b.phase,'settled')
})
test('endless has no initial timeout, wraps the deal and retains the sprint grace period',()=>{
 const m=new Match(seats,{...defaults,seconds:0},1,42)
 m.time=700000
 const b=m.players[0].board
 b.index=b.pairs.length;b.spawn()
 assert.equal(b.active.a,b.pairs[0][0]);assert.equal(m.view().end,null)
 assert.equal(m.view().players[0].next.length,2)
 m.step();assert.equal(m.end,Infinity)
 b.finish=m.time;b.phase='settled';b.active=null;m.step()
 assert.equal(m.view().end,b.finish+10000)
})
test('crosses count two lines but erase each cell once, dangling connectors fall',()=>{
 const g=grid()
 for(const i of [9,10,11,12,13,2,20,29])g[i]=5
 assert.equal(lines(g).count,2);assert.equal(erase(g,lines(g).cells),8)
 g[0]=5;g[9]=10;g[10]=17;g[18]=11;g[19]=18
 settle(g);assert.equal(g[19],18)
 erase(g,[9]);settle(g);assert.equal(g[1],1);assert.equal(g[10],18)
})
test('shared sequences, legal openings, full deterministic solutions for both orientations of every layout',()=>{
 const samples=[[1992,2241,0,83,332,498,747,913,1162,1328,1577,1826],[2074,2196,2440,122,305,488,732,976,1159,1342,1647,1830]]
 for(const bugs of [9,15,24]){
  const seen=new Set()
  for(let i=0;i<12;i++){
   for(const colors of [[1,2,3],[1,3,2],[2,1,3],[2,3,1],[3,1,2],[3,2,1]]){
    const g=layout(bugs,i,false,colors)
    assert.equal(lines(g).count,0)
    for(const c of colors)assert.equal(g.filter(v=>v===(c|BUG)).length,bugs/3)
   }
   for(const seeds of samples){
    const start=deal(seeds[i],bugs)
    assert.equal(start.index,i);seen.add(i+':'+start.mirror)
    assert.equal(new Set(start.pairs.slice(0,9).map(String)).size,9)
    const b=new Board(start,{...defaults,bugs}),x=start.mirror?7-i%7:1+i%7
    const direction=x<4?'left':'right'
    // Rotate before shifting to allow either outside column.
    b.act('cw',0)
    for(let n=0;n<Math.abs(x-4);n++)b.act(direction,0)
    b.act('drop',0);resolve(b);assert.ok(b.left<bugs)
    let solved=false
    for(const method of [1,2,3,4]){
     const sim=new Board(start,{...defaults,bugs})
     while(sim.left&&sim.used<185&&!sim.faults){
      const level=method>=3?(sim.used?method-2:0):method
      for(const action of plan(sim,level,()=>.93))assert.ok(sim.act(action,0))
      resolve(sim)
      for(const [idx,v] of sim.grid.entries())if(v&LINK)
       assert.equal(partner(sim.grid[idx+partner(v)]),-partner(v))
      if(sim.left)sim.spawn()
     }
     if(!sim.left){solved=true;break}
    }
    assert.ok(solved,'solution '+bugs+' / '+seeds[i])
   }
  }
  assert.equal(seen.size,24)
 }
})
test('fuse preserves targets, clears top four rows and uses no extra pair',()=>{
 const b=board()
 b.grid[121]=1;b.grid[0]=6;b.spawn()
 assert.equal(b.phase,'fuse')
 resolve(b);b.spawn();assert.equal(b.index,2);assert.equal(b.grid[0],6)
})
test('chains send two, four or six chips after defence, even on a chip-only chain',()=>{
 for(const [wave,power] of [[1,0],[2,2],[3,4],[4,6],[8,6]]){
  const b=board()
  Object.assign(b,{own:true,wave,cleared:0,multi:0})
  assert.equal(b.counter(),power)
  b.inbox=[{},{}]
  assert.equal(b.counter(),Math.max(0,power-2))
  assert.equal(b.blocked,Math.min(2,power))
 }
})
test('attack ring, warning, cap, counter priority, withdrawal and no reflected garbage',()=>{
 const m=match(),p=m.players[0],target=p.target,b=target.board
 m.attack(p,3);assert.equal(b.inbox.length,0)
 m.time=10000;m.attack(p,3);m.attack(p,3)
 m.attack(p,2)
 assert.equal(b.inbox.length,6)
 const cols=b.inbox.map(v=>v.x)
 assert.equal(new Set(cols).size,6)
 assert.ok(!cols.includes(4)&&!cols.includes(5))
 b.lastLock=9999;assert.equal(b.receive(14000),false)
 b.lastLock=11000;assert.equal(b.receive(12490),false)
 assert.ok(b.receive(12500));assert.equal(b.inbox.length,0)
 for(const x of cols)assert.ok(b.grid[13*W+x]&128)
 for(let i=1;i<=10;i++)b.advance(12500+10*i)
 for(const x of cols)assert.ok(b.grid[12*W+x]&128)
 resolve(b);assert.equal(b.counter(),0)
 b.inbox=[{},{}]
 Object.assign(b,{own:true,wave:4,cleared:1,multi:1})
 assert.equal(b.counter(),4);assert.equal(b.blocked,2)
 target.quit=true;m.targets();assert.notEqual(p.target,target);assert.equal(p.target.target,p)
})
test('same-tick deadline, stale inputs, ranks with gaps, DNF and honorary titles',()=>{
 const m=match(),[p,q,r]=m.players
 m.time=1000
 for(const [round,pair,seq] of [[0,1,1],[1,0,2],[1,1,3],[1,1,3]])m.input(p,{round,pair,seq,action:'drop'})
 assert.equal(p.queue.length,1);m.step();assert.equal(p.board.used,1)
 p.board.finish=q.board.finish=1550;r.board.left=2
 assert.deepEqual(rank(m.players).map(e=>e||[]).flat(),['a','b','c'])
 assert.equal(r.rank,3);r.quit=true;rank(m.players);assert.equal(r.rank,null)
 p.board.best=4;assert.ok(awards(m.players).every(a=>a.honor&&a.points===0))
 const last=match()
 last.time=last.end-10
 const b=last.players[0].board
 b.grid.fill(0);b.grid.fill(5,0,4);b.left=4;b.active=null;b.resolve(true)
 last.step();assert.equal(last.phase,'running')
 for(let i=0;i<30;i++)last.step()
 assert.equal(last.phase,'finished');assert.equal(b.left,0);assert.ok(b.finish>last.end)
})
test('all modes settle with 12 seats and compatible party result groups',()=>{
 for(const mode of ['short','sprint','focus']){
  const roster=Array.from({length:12},(_,i)=>({id:String(i),name:'Test '+i,level:i<2?undefined:2}))
  const m=new Match(roster,{...defaults,mode,bugs:9,four:mode==='focus'},1,747)
  while(m.phase==='running'&&m.time<125000)m.step()
  assert.equal(m.phase,'finished');assert.equal(m.places.flat().length,12)
  const series=new PartySeries(['bugbusters','bugbusters'],new Set(['bugbusters']),'0')
  for(const p of roster.slice(0,2))series.choose(p,0)
  series.start()
  assert.ok(series.finish({participants:['0','1'],places:m.places}))
  assert.equal(series.history[0].awards.length,0)
 }
})
test('green survives rotation, separation, falling and clearing in all four orientations',()=>{
 for(let d=0;d<4;d++){
  const g=grid(),p={i:100,a:GREEN,b:GREEN,d}
  assert.ok(place(g,p))
  const [a,b]=land(grid(),p)
  assert.equal(partner(g[a]),b-a)
  assert.equal(partner(g[b]),a-b)
  erase(g,[a]);settle(g)
  assert.equal(g[b%W],GREEN)
 }
 const g=grid()
 g.fill(GREEN,0,3);g[3]=GREEN|BUG
 assert.equal(erase(g,lines(g).cells),1)
 assert.ok(g.every(v=>!v))
})
test('four-colour boards keep balanced colours, valid targets, identical starts and all 16 pairs',()=>{
 for(const bugs of [9,15,24])for(let n=0;n<12;n++){
  const m=new Match(seats,{...defaults,bugs,mode:'focus',four:true},1,n*498)
  const [a,b]=m.players.map(p=>p.board)
  assert.equal(lines(a.grid).count,0)
  assert.deepEqual(a.grid,b.grid)
  assert.deepEqual(a.targets,b.targets)
  assert.equal(new Set(a.targets.map(i=>i%W)).size,3)
  assert.equal(remaining(a),3)
  assert.equal(new Set(a.pairs.slice(0,16).map(String)).size,16)
  for(const c of hues(true))assert.ok(Math.abs(a.grid.filter(v=>(v&COLOR)===c).length-bugs/4)<1)
 }
})
test('hotspots finish with unrelated viruses left and decide ties before overloads',()=>{
 const m=new Match(seats,{...defaults,mode:'focus'},1,321)
 const [a,b,c]=m.players.map(p=>p.board)
 for(const p of [b,c])p.grid[p.targets[0]]=0
 b.left=6;c.left=12;b.faults=1
 a.grid.fill(0);a.grid.fill(5,0,4);a.grid[5]=6
 a.targets=[0,2,3];a.left=5;a.active=null;a.resolve(true)
 m.time=0
 while(m.phase==='running'&&m.time<11000)m.step()
 assert.equal(a.finish,150);assert.equal(a.left,1)
 assert.deepEqual(m.places,[['a'],['c'],['b']])
})
test('a warning received during a cascade waits for control to return',()=>{
 const m=new Match(seats,{...defaults,mode:'short',four:true},1,22)
 const p=m.players[0],b=p.target.board
 b.active=null;m.time=12000;m.attack(p,4)
 assert.deepEqual(new Set(b.inbox.map(v=>v.c)),new Set(hues(true)))
 assert.ok(b.inbox.every(v=>v.at===null&&v.from===p.id))
 b.lastLock=14000;assert.equal(b.receive(18000),false)
 b.spawn(18000);b.lastLock=19000
 assert.equal(b.receive(20490),false);assert.equal(b.receive(20500),true)
})
test('retired commands cannot move a pair or restore player bonuses',()=>{
 const m=match(),p=m.players[0],b=p.board
 const before={...b.active}
 m.time=10
 m.input(p,{pair:b.index,round:m.round,seq:1,action:'split'})
 assert.equal(p.queue.length,0)
 assert.equal(b.act('split',0),false)
 assert.deepEqual(b.active,before)
 assert.ok(!('split' in defaults))
 for(const q of m.view().players)for(const key of ['charge','reserve','bonus'])assert.ok(!(key in q))
})
