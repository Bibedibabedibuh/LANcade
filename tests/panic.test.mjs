import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {Board,STEP,GRACE,hint,matches} from '../app/games/panic/board.mjs'
import {dangerMusic,createMusic} from '../app/public/panic/music.js'
import {MAX_START,attackDelay,popAt,popTiming,SWAP,hoverMs,riseMs,speedAt,chainRows,comboBars} from '../app/public/panic/rules.js'
import {createGame,ranking} from '../app/games/panic/index.mjs'
import {createGamepad,direction} from '../app/public/panic/gamepad.js'
import {createCPU} from '../app/games/panic/cpu.mjs'
import {awardRound,standings} from '../app/public/panic/standings.js'

function board(rows){
  const b=new Board(42,'training')
  b.cells.fill(0)
  b.cells.splice(72-rows.length*6,Infinity,...rows.flat())
  return b
}
function run(b,ms){
  let sent=0
  for(let t=0;t<ms;t+=STEP)sent+=b.tick(t)
  return sent
}

test('Starting boards are stable, equal and have a working first move',()=>{
  for(const mode of ['time','endless','royale','training'])for(let seed=1;seed<=200;seed++){
    const a=new Board(seed,mode),b=new Board(seed,mode)
    assert.deepEqual(a.cells,b.cells)
    assert.equal(a.cells.filter(c=>c===7).length,['training','royale'].includes(mode)?3:0)
    assert.equal(matches(a.cells).size,0)
    assert.equal(a.cells.filter(Boolean).length,36)
    const i=hint(a.cells)
    assert.ok(i>=0)
    a.input({action:'swap',x:i%6,y:Math.floor(i/6)})
    run(a,1000)
    assert.ok(a.score>=30)
  }
})
test('Horizontal and vertical runs overlap once, no wrapping at the edge',()=>{
  const b=board([[0,0,1,0,0,0],[0,1,1,1,0,3],[3,3,1,2,0,4]])
  assert.equal(matches(b.cells).size,5)
  assert.equal(b.resolve(),4)
  assert.equal(b.score,150)
})
test('Swap, fall, chain and attack strength',()=>{
  const b=board([[3,4,2,0,0,0],[1,1,2,1,2,3]])
  b.input({action:'swap',x:2,y:11})
  assert.equal(run(b,1800),6)
  assert.equal(b.clears,6)
  assert.equal(b.score,90)
  assert.equal(b.best,2)
  assert.equal(b.chain,0)
  assert.equal(b.stats.chains,1)
  assert.equal(b.stats.swaps,1)
  assert.deepEqual(b.cells.slice(-6),[3,4,0,0,0,3])
})
test('Junk is delayed, falls, cannot swap and breaks beside a match',()=>{
  const b=board([[1,1,2,1,2,3]])
  b.incoming.push({delay:1400,start:0,w:2,h:1,type:6})
  run(b,1360)
  assert.ok(!b.cells.includes(6))
  run(b,1400)
  assert.deepEqual(b.cells.slice(60,62),[6,6])
  b.input({action:'swap',x:1,y:10})
  run(b,120)
  assert.deepEqual(b.cells.slice(60,62),[6,6])
  b.input({action:'swap',x:2,y:11})
  run(b,STEP+SWAP)
  run(b,b.motion.duration)
  assert.ok(!b.cells.includes(6))
  assert.equal(b.score,30)
  assert.equal(b.stats.received,2)
  assert.equal(b.stats.opened,2)
})
test('Invalid coordinates and gaps do not break the grid',()=>{
  const b=board([[2,0,0,0,0,3]])
  for(const x of [NaN,{},-1,5,6,1.5,'1',null])b.input({action:'swap',x,y:11})
  assert.equal(b.pending,null)
  b.input({action:'swap',x:0,y:11})
  run(b,200)
  assert.deepEqual(b.cells.slice(-6),[0,2,0,0,0,3])
})
test('A second swap during a pop works without counting an unrelated match as a chain',()=>{
  const b=board([[1,1,1,2,3,4]])
  b.resolve()
  b.input({action:'swap',x:3,y:11})
  run(b,STEP)
  assert.deepEqual(b.cells.slice(-3),[3,2,4])
  assert.equal(b.motion.kind,'pop')
  assert.ok(b.motions.some(m=>m.kind==='swap'))
  run(b,b.motion.left)
  assert.equal(b.motions.length,0)
  assert.equal(b.best,1)
})
test('A group pops one panel per beat and only then releases the unsupported stack',()=>{
  const b=board([[4,0,0,0,0,0],[1,1,1,1,0,0]])
  b.resolve()
  const pop=b.motion
  run(b,popAt(pop,0))
  for(let n=0;n<4;n++){
    assert.equal(b.cells.filter(id=>id===1).length,4-n)
    assert.equal(b.cells[60],4)
    run(b,popAt(pop,n+1)-popAt(pop,n))
  }
  assert.equal(b.motion.kind,'hover')
  assert.equal(b.cells[60],4)
  run(b,hoverMs(1))
  assert.equal(b.cells[66],4)
  assert.equal(b.motion.duration,20)
})
test('An independent swap can start a second clear during a chain without stealing the link',()=>{
  const b=board([[0,0,0,0,0,5],[0,0,0,0,0,5],[4,3,2,0,5,4],[1,1,1,2,2,4]])
  b.mode='royale'
  b.resolve()
  b.input({action:'swap',x:4,y:10})
  run(b,STEP+SWAP)
  assert.deepEqual(b.motions.map(m=>[m.kind,m.chain]),[['pop',1],['pop',1]])
  assert.equal(b.score,60)
  run(b,b.motion.left)
  assert.ok(b.motions.some(m=>m.kind==='hover'))
  assert.ok(b.motions.some(m=>m.kind==='pop'))
  run(b,1100)
  assert.equal(b.best,2)
  assert.equal(b.score,120)
  assert.equal(b.attacks.length,1)
  assert.equal(b.attacks[0].h,1)
})
test('An unrelated manual drop during a clear has no inherited chain multiplier',()=>{
  const b=board([[1,0,0,0,0,0],[1,0,0,0,2,0],[1,0,0,0,2,2]])
  b.resolve()
  b.input({action:'swap',x:3,y:10})
  run(b,900)
  assert.equal(b.score,60)
  assert.equal(b.best,1)
  assert.equal(b.chain,0)
})
test('A swap on a flashing tile is discarded instead of moving a neighbour into the gap',()=>{
  const b=board([[1,1,1,2,3,4]])
  b.resolve()
  b.input({action:'swap',x:2,y:11})
  run(b,700)
  assert.deepEqual(b.cells.slice(-6),[0,0,0,2,3,4])
})
test('A connected strip converts to coloured tiles without consuming future rows',()=>{
  const b=board([[6,6,6,6,6,6],[1,1,1,3,4,5]])
  b.blocks.push({i:60,w:6,h:1,type:6})
  const seed=b.seed
  b.resolve()
  run(b,b.motion.duration)
  assert.equal(b.seed,seed)
  assert.equal(b.cells.filter(Boolean).length,9)
  assert.ok(!b.cells.includes(6))
  assert.equal(b.score,30)
})
test('A swap in the gap before gravity or during descent sets up the second link',()=>{
  for(const delay of [0,hoverMs(1)]){
    const b=board([[4,5,2,0,0,0],[1,1,1,2,3,2]])
    b.resolve()
    run(b,b.motion.duration+delay)
    assert.equal(b.motion.kind,delay?'fall':'hover')
    b.input({action:'swap',x:4,y:11})
    run(b,STEP)
    assert.ok(b.motions.some(m=>m.kind==='swap'))
    run(b,1000)
    assert.equal(b.best,2)
    assert.equal(b.score,90)
  }
})
test('A three-link chain sends a single two-layer rigid block. One hit opens one layer',()=>{
  const b=board([[4,5,2,3,3,0],[1,1,1,2,2,3]])
  b.mode='royale'
  b.resolve()
  run(b,1800)
  assert.equal(b.freeze,2400)
  run(b,700)
  assert.equal(b.best,3)
  assert.deepEqual(b.attacks,[{w:6,h:2,type:6,start:0,delay:560,chain:true}])
  const target=board([[1,1,2,1,0,0],[3,4,3,4,0,0]])
  target.incoming.push(...b.attacks)
  run(target,2400)
  assert.deepEqual(target.blocks,[{i:54,w:6,h:2,type:6}])
  assert.deepEqual(target.cells.slice(48,60),Array(12).fill(6))
  target.input({action:'swap',x:2,y:10})
  run(target,STEP+SWAP)
  assert.equal(target.motion.kind,'pop')
  run(target,target.motion.duration)
  assert.deepEqual(target.blocks,[{i:48,w:6,h:1,type:6}])
  assert.ok(target.cells.slice(54,60).every(c=>c>=1&&c<=5))
})
test('Matching lightning sends metal. Only direct contact opens a metal bar',()=>{
  const b=board([[7,7,3,7,1,2]])
  b.mode='royale'
  b.input({action:'swap',x:2,y:11})
  run(b,500)
  assert.deepEqual(b.attacks,[{w:6,h:1,type:8,start:0,delay:620,chain:false}])
  const target=board([[8,8,8,8,8,8],[6,6,6,6,6,6],[1,1,1,2,3,4]])
  target.blocks.push({i:54,w:6,h:1,type:8},{i:60,w:6,h:1,type:6})
  target.resolve()
  run(target,target.motion.duration)
  assert.equal(target.blocks.length,1)
  assert.equal(target.blocks[0].type,8)
  const direct=board([[8,8,8,8,8,8],[1,1,1,2,3,4]])
  direct.blocks.push({i:60,w:6,h:1,type:8})
  direct.resolve()
  run(direct,direct.motion.duration)
  assert.equal(direct.blocks.length,0)
  assert.ok(!direct.cells.includes(8))
})
test('Big combos split into bars, lightning scales separately and chains reach twelve layers',()=>{
  for(let n=4;n<=72;n++){
    const widths=comboBars(n)
    assert.ok(widths.every(w=>w>=3&&w<=6))
    assert.equal(widths.reduce((a,b)=>a+b,0),n-1)
  }
  const b=board([[1,1,1,1,0,0],[2,2,2,2,0,0]])
  b.mode='royale'
  b.resolve()
  assert.deepEqual(b.attacks.map(a=>a.w),[4,3])
  const lightning=board([[7,7,7,7,7,0]])
  lightning.mode='royale'
  lightning.resolve()
  assert.deepEqual(lightning.attacks.map(a=>[a.type,a.w]),[[8,6],[8,6],[8,6]])
  assert.deepEqual([2,6,9,13,16].map(chainRows),[1,5,8,12,12])
})
test('The 99 speeds accelerate continuously between levels and stay bounded',()=>{
  assert.equal(MAX_START,99)
  assert.equal(riseMs(1),5900)
  assert.ok(Math.abs(riseMs(99)-300)<.001)
  for(let i=1;i<99;i++){
    const next=riseMs(i+1)
    assert.ok(next<riseMs(i)&&next>riseMs(i)*.96)
  }
  assert.equal(speedAt(10,'endless',1800),10.5)
  assert.equal(speedAt(10,'royale',1800),10.9)
  assert.equal(speedAt(98,'time',120000),99)
  assert.equal(speedAt(99,'training',120000),1)
})
test('Combo stop protects the danger countdown and rise. Manual raise ends the stop',()=>{
  for(const danger of [0,200]){
    const b=board([[0,0,1,0,0,0],[0,0,2,1,0,0],[0,0,1,2,0,0],[0,0,1,3,0,3]])
    b.mode='time'
    if(danger)for(let y=0;y<11;y++)b.cells[6*y+5]=1+y%2
    b.danger=danger
    b.input({action:'swap',x:2,y:9})
    run(b,STEP+SWAP)
    assert.equal(b.freeze,danger?2000:1000)
    const {rise,danger:before}=b
    run(b,900)
    assert.equal(b.rise,rise)
    assert.equal(b.danger,before)
    assert.ok(b.freeze>0)
    if(!danger)b.input({action:'raise'})
    else run(b,b.freeze)
    assert.equal(b.freeze,0)
    run(b,STEP)
    assert.ok(danger?b.danger>before:b.rise>rise)
  }
})
test('A second combo adds only the remaining time up to six seconds',()=>{
  const b=board([[1,1,1,1,1,3]])
  b.mode='endless'
  b.freeze=5500
  b.resolve()
  assert.equal(b.bonus,500)
  assert.equal(b.freeze,6000)
})
test('Training waits for manual raise. Endless accelerates and overflow can be rescued',()=>{
  const b=new Board(1,'training')
  run(b,150000)
  assert.equal(b.rise,0)
  b.input({action:'raise'})
  run(b,320)
  assert.equal(b.cells.filter(Boolean).length,42)
  b.mode='endless'
  b.tick(90000)
  assert.ok(b.level>1)
  b.cells[0]=1
  run(b,GRACE-STEP)
  assert.equal(b.out,false)
  b.cells[0]=0
  b.tick(91000)
  assert.equal(b.danger,0)
  assert.equal(b.stats.saves,1)
  run(b,120000)
  assert.equal(b.out,true)
})
test('Repeating swaps cannot stop a board rising',()=>{
  const b=board([[1,2,0,0,0,0]])
  b.mode='royale'
  for(let i=0;i<7200/STEP;i++){
    b.input({action:'swap',x:0,y:11})
    b.tick(i*STEP)
  }
  assert.equal(b.cells.filter(Boolean).length,8)
})
test('Time scores, shared places, survival order, quitters',()=>{
  const players=[5,5,2,8].map((score,id)=>({board:{score},id,eliminated:[5,6,6,null][id]}))
  players[3].quit=true
  const result=ranking(players,false)
  assert.deepEqual(result[0],[0,1])
  assert.equal(result[1],undefined)
  assert.deepEqual(result[2],[2])
  players[3].quit=false
  assert.deepEqual(ranking(players,true),[[3],[1,2],,[0]])
})

test('Only unique positive achievements pay, and a bonus can change the winner',()=>{
  const rows=[
    {id:'a',score:1250,best:1,clears:10,largest:0},
    {id:'b',score:1000,best:2,clears:10,largest:0},
    {id:'c',score:5000,best:8,clears:15,quit:true}
  ]
  const awards=awardRound(rows,120000)
  assert.deepEqual(awards.map(a=>[a.id,a.key,a.points]),[['b','best',500]])
  assert.equal(standings(rows,false,awards,0)[0].id,'a')
  assert.equal(standings(rows,false,awards)[0].id,'b')
  assert.equal(standings(rows,false,awards)[2].rank,0)
  assert.deepEqual(awardRound(rows.slice(0,1),120000),[])
  assert.equal(rows[1].score,1000)
})
test('Catch-up limits use the original median and further titles remain visible',()=>{
  const rows=[{id:'a',score:0,first:500,clears:70,largest:6,best:4,saves:2},
    {id:'b',score:2000,first:600},{id:'c',score:2500}]
  assert.deepEqual(awardRound(rows,180000).map(a=>a.points),[750,750,750,0,0])
  rows[0].score=1250
  assert.deepEqual(awardRound(rows,180000).map(a=>a.points),[750,750,0,0,0])
  rows[0].score=1400
  assert.deepEqual(awardRound(rows,180000).map(a=>a.points),[750,0,0,0,0])
})
test('Royale time bonuses can reorder eliminated players but never displace a survivor',()=>{
  const players=[{id:1,score:0},{id:2,score:500,eliminated:59000},{id:3,score:300,eliminated:56000,best:4}]
  const awards=awardRound(players,60000)
  assert.deepEqual(standings(players,true,awards,0).map(p=>p.id),[1,2,3])
  assert.deepEqual(standings(players,true,awards).map(p=>p.id),[1,3,2])
  assert.equal(players[2].eliminated,56000)
})
function room(t,count){
  let clock=0,loop
  t.mock.method(performance,'now',()=>clock)
  t.mock.method(global,'setInterval',fn=>{loop=fn;return 0})
  const users=Array.from({length:count},(_,i)=>({id:i+'',name:'P'+i,host:i===0,avatar:i}))
  const results=[]
  const game=createGame({host:users[0],session:true,onChange(){},onResult:r=>results.push(r)})
  t.after(()=>game.close())
  function join(user){
    const ws=new EventEmitter()
    Object.assign(ws,{bufferedAmount:0,readyState:1,send(json){this.state=JSON.parse(json)},
      command(type,data={}){this.emit('message',JSON.stringify({type,...data}))}})
    game.connect(ws,user)
    return ws
  }
  const peers=users.map(join)
  return {game,users,peers,results,join,advance(ms){
    for(let i=0;i<ms;i+=STEP){clock+=STEP;loop()}
  }}
}
test('Time Attack ends at two minutes and reports once even after a reset attempt',t=>{
  t.mock.method(Math,'random',()=>8/4294967296)
  const {peers:[host],results,advance}=room(t,1)
  host.command('mode',{mode:'training'})
  host.command('start')
  assert.equal(host.state.mode,'time')
  advance(3000)
  // Play the entire time limit. Clear whenever a match is available.
  for(let i=0;i<120000-STEP;i+=STEP){
    const p=host.state.players[0]
    if(!p.motions.length&&i%400===0){
      const index=hint([...p.cells].map(Number))
      if(index>=0)host.command('input',{action:'swap',x:index%6,y:Math.floor(index/6)})
    }
    advance(STEP)
  }
  assert.equal(host.state.phase,'running')
  advance(STEP)
  assert.equal(host.state.phase,'finished')
  host.command('reset');host.command('start')
  advance(1000)
  assert.equal(results.length,1)
  assert.deepEqual(results[0].places,[['0']])
})
test('Only the host can choose a valid starting rise speed before play, including bots',t=>{
  const {peers:[host,guest],advance}=room(t,2)
  host.command('gameLevel',{level:0})
  guest.command('gameLevel',{level:2})
  assert.equal(guest.state.gameLevel,0)
  host.command('speed',{level:60})
  guest.command('speed',{level:3})
  for(const level of [0,MAX_START+1,2.5,'1',null])host.command('speed',{level})
  host.command('bot',{action:'add',level:0})
  host.command('start')
  host.command('speed',{level:1})
  advance(3400)
  assert.equal(guest.state.startLevel,60)
  assert.ok(host.state.players.every(p=>p.level===60&&p.rise>.3&&p.grace===1800))
})
test('A four-tile swap sends junk to another player after a warning',t=>{
  t.mock.method(Math,'random',()=>1/4294967296)
  const {peers:[host],advance}=room(t,3)
  host.command('mode',{mode:'royale'})
  host.command('start')
  advance(3000)
  host.command('input',{action:'swap',x:4,y:7})
  advance(200)
  assert.deepEqual(host.state.players.map(p=>p.incoming),[0,3,0])
  advance(2400)
  assert.deepEqual(host.state.players.map(p=>p.cells.split('6').length-1),[0,3,0])
})
test('12 seats, session limits, guest permissions, reconnect and spectators',t=>{
  const {game,peers,results,users,join,advance}=room(t,12)
  const [host,guest]=peers
  guest.command('start')
  assert.equal(game.status().phase,'waiting')
  host.command('mode',{mode:'versus'})
  assert.equal(game.status().phase,'waiting')
  assert.equal(guest.state.mode,'time')
  host.command('mode',{mode:'royale'});host.command('start')
  advance(3200)
  assert.equal(new Set(host.state.players.map(p=>p.cells)).size,1)
  const spectator=join({id:'extra',name:'Extra',avatar:1})
  spectator.command('input',{action:'left'})
  guest.command('input',{action:'right'})
  guest.emit('close')
  advance(800)
  const back=join(users[1])
  assert.equal(back.state.players[1].x,3)
  assert.equal(back.state.players[0].x,2)
  assert.equal(back.state.spectators,1)
  for(const user of users.slice(2))game.leave(user)
  back.emit('close')
  advance(14800)
  assert.equal(results.length,0)
  advance(400)
  assert.equal(results.length,1)
  assert.deepEqual(results[0].places,[['0']])
  assert.equal(results[0].participants.length,12)
})
test('Fixed unique targets survive consecutive departures and the final duel',t=>{
  const {game,users,peers:[host],advance}=room(t,6)
  host.command('mode',{mode:'royale'})
  host.command('start')
  advance(3100)
  const ring=ids=>{
    const active=host.state.players.filter(p=>!p.out)
    assert.deepEqual(active.map(p=>p.id),ids)
    assert.deepEqual(active.map(p=>p.target),[...ids.slice(1),ids[0]])
    assert.ok(host.state.players.filter(p=>p.out).every(p=>!p.target))
  }
  ring(['0','1','2','3','4','5'])
  game.leave(users[1]);game.leave(users[2])
  ring(['0','3','4','5'])
  game.leave(users[5])
  ring(['0','3','4'])
  game.leave(users[3])
  ring(['0','4'])
  game.leave(users[4])
  assert.ok(host.state.players.every(p=>!p.target))
})
test('Only host configures bots, new guests replace bots, CPU never takes a human award',t=>{
  t.mock.method(Math,'random',()=>.5)
  const {game,peers:[host,guest],users,join,advance,results}=room(t,2)
  host.command('mode',{mode:'royale'})
  guest.command('bot',{action:'fill',level:3})
  host.command('bot',{action:'add',level:4})
  assert.equal(game.status().count,2)
  host.command('bot',{action:'fill',level:1})
  host.command('bot',{action:'add',level:0})
  assert.equal(game.status().count,12)
  host.command('bot',{action:'level',id:'cpu-1',level:3})
  const late={id:'late',name:'Late',avatar:2}
  join(late)
  assert.equal(game.status().count,12)
  assert.equal(host.state.players.filter(p=>p.cpuLevel!==undefined).length,9)
  game.leave(late);game.leave(users[1])
  for(let i=2;i<=9;i++)host.command('bot',{action:'remove',id:'cpu-'+i})
  host.command('start')
  host.command('bot',{action:'remove',id:'cpu-1'})
  advance(3200)
  host.command('pause')
  const paused=host.state.elapsed
  advance(5000)
  assert.equal(host.state.elapsed,paused)
  host.command('pause')
  advance(17000)
  const cpu=host.state.players[1]
  assert.equal(cpu.cpuLevel,3)
  assert.ok(cpu.online&&!cpu.quit&&cpu.score>0)
  advance(60000)
  assert.equal(results.length,1)
  assert.deepEqual(results[0].places,[['cpu-1'],['0']])
  assert.deepEqual(results[0].participants,['0'])
  assert.ok(results[0].presentationDone)
})
test('Time Attack bots play for points without sending attacks, never earning session points',t=>{
  t.mock.method(Math,'random',()=>.5)
  const {peers:[host],advance,results}=room(t,1)
  host.command('bot',{action:'fill',level:2})
  assert.equal(host.state.players.length,12)
  host.command('bot',{action:'clear'})
  assert.equal(host.state.players.length,1)
  for(let level=0;level<4;level++)host.command('bot',{action:'add',level})
  host.command('start')
  assert.equal(host.state.mode,'time')
  for(let i=0;i<123&&!results.length;i++){
    advance(1000)
    assert.ok(host.state.players.every(p=>!p.target&&!p.incoming&&!p.cells.includes('6')))
  }
  assert.equal(results.length,1)
  assert.deepEqual(results[0].participants,['0'])
  assert.ok(host.state.players.slice(1).every(p=>p.score>0))
  const final=standings(host.state.players,false,host.state.awards)
  const scores=results[0].places.flat().map(id=>final.find(p=>p.id===id).total)
  assert.deepEqual(scores,[...scores].sort((a,b)=>b-a))
})
test('The session waits for shared reveals, rejects spectators and duplicate clicks and restores the step',async t=>{
  t.mock.method(Math,'random',()=>1/4294967296)
  const {peers:[host,guest],users,join,advance,results}=room(t,2)
  host.command('mode',{mode:'royale'})
  host.command('start')
  advance(3000)
  host.command('input',{action:'swap',x:4,y:7})
  for(let i=0;i<1000&&!results.length;i++)advance(100)
  assert.ok(host.state.awards.length>=2)
  assert.equal(host.state.players[0].sent,3)
  const {round,awards}=host.state
  let done=false
  results[0].presentationDone.then(()=>done=true)
  const next=(c,step)=>c.command('nextAward',{round,step})
  host.command('skipReport',{round})
  next(host,0)
  assert.equal(host.state.report.step,0)
  advance(5000)
  const spectator=join({id:'extra',name:'Extra',avatar:0})
  next(spectator,0)
  assert.equal(host.state.report.step,0)
  next(guest,0);next(host,0);next(host,1)
  assert.equal(host.state.report.step,1)
  guest.emit('close')
  const back=join(users[1])
  assert.equal(back.state.report.step,1)
  for(let i=1;i<=awards.length;i++){
    advance(500)
    await Promise.resolve()
    assert.equal(done,false)
    next(back,i)
    assert.equal(host.state.report.step,i+1)
  }
  await Promise.resolve()
  assert.equal(done,true)
  assert.equal(results.length,1)
})
test('Quick duel respects mode, host role, difficulty and newly joined humans',t=>{
  const {peers:[host],game,join}=room(t,1)
  host.command('duel',{level:1})
  assert.equal(game.status().phase,'waiting')
  host.command('mode',{mode:'royale'})
  host.command('duel',{level:4})
  const user={id:'late',name:'Gast',avatar:2}
  const guest=join(user)
  guest.command('duel',{level:2})
  host.command('duel',{level:2})
  assert.equal(game.status().phase,'waiting')
  game.leave(user)
  host.command('duel',{level:0})
  assert.equal(game.status().phase,'running')
  assert.equal(host.state.players.length,2)
  assert.equal(host.state.players[1].cpuLevel,0)
})
test('All four CPU profiles clear tiles via normal controls at different speeds',()=>{
  const times=[]
  for(let level=0;level<4;level++){
    const b=new Board(1,'royale'),cpu=createCPU(level,31)
    let t=0
    for(;t<10000&&!b.score;t+=STEP){
      const before=b.view()
      cpu(b,t)
      assert.equal(b.cells.join(''),before.cells)
      assert.equal(b.score,before.score)
      assert.ok(Math.abs(before.x-b.x)+Math.abs(before.y-b.y)<=1)
      b.tick(t)
    }
    assert.ok(b.score>0)
    times.push(t)
  }
  assert.deepEqual(times,[...times].sort((a,b)=>b-a))
  assert.equal(new Set(times).size,4)
})
test('A full solo battle keeps one attacker per target through automatic eliminations',t=>{
  t.mock.method(Math,'random',()=>.5)
  const {peers:[host],advance,results}=room(t,1)
  host.command('mode',{mode:'royale'})
  host.command('bot',{action:'fill',level:1})
  host.command('start')
  host.command('fast')
  advance(3000)
  assert.equal(host.state.fast,false)
  assert.equal(host.state.players.length,12)
  let attacks=0,previous=new Map(),fast=false
  for(let i=0;i<1200&&!results.length;i++){
    const live=host.state.players.filter(p=>!p.out)
    const ids=new Set(live.map(p=>p.id))
    assert.deepEqual(new Set(live.map(p=>p.target)),ids)
    for(const p of live){
      assert.notEqual(p.target,p.id)
      const last=previous.get(p.id)
      if(last&&ids.has(last.target))assert.equal(p.target,last.target)
      if(p.incoming>(last?.incoming??0))attacks++
    }
    previous=new Map(live.map(p=>[p.id,p]))
    if(!fast&&host.state.players[0].out){
      host.command('fast')
      assert.equal(host.state.fast,true)
      fast=true
    }
    advance(200)
  }
  assert.ok(fast&&attacks>2)
  assert.equal(results.length,1)
  assert.deepEqual(results[0].participants,['0'])
  assert.equal(results[0].places.flat().length,12)
})

test('Time-lag landings a tick apart advance a shared chain and send one rectangle',()=>{
  const b=board([[0,0,0,3,0,0],[0,0,2,1,0,0],[0,0,1,1,0,0],[0,0,1,1,0,0],[2,2,1,1,3,3]])
  b.mode='royale'
  b.resolve()
  b.attacks.length=0
  run(b,b.motion.duration+hoverMs(1)+3*STEP)
  assert.equal(b.chain,2)
  run(b,STEP)
  assert.equal(b.chain,3)
  assert.equal(b.attacks.length,0)
  run(b,1000)
  assert.deepEqual(b.attacks.map(a=>[a.w,a.h]),[[6,2]])
  assert.equal(b.stats.chains,1)
})
test('Popped gaps accept a swap as soon as the first beat and never erase the replacement',()=>{
  const b=board([[0,5,0,0,0,0],[4,1,1,1,2,3]])
  b.resolve()
  run(b,popAt(b.motion,1))
  b.input({action:'swap',x:0,y:11})
  run(b,STEP+SWAP)
  assert.equal(b.motion.kind,'pop')
  assert.equal(b.cells[67],4)
  run(b,500)
  assert.deepEqual(b.cells.slice(66),[0,4,0,0,2,3])
  assert.equal(b.cells[61],5)
  assert.equal(b.best,1)
})
test('Intercepting a falling panel over empty space preserves its link',()=>{
  const b=board([[0,0,2,0,0,0],[0,0,1,0,2,2],[0,0,1,0,3,4],[0,0,1,0,4,3]])
  b.resolve()
  run(b,b.motion.duration+hoverMs(1))
  assert.equal(b.motion.kind,'fall')
  b.input({action:'swap',x:2,y:9})
  run(b,STEP+SWAP)
  assert.equal(b.best,2)
  assert.deepEqual(b.motion.indices,[57,58,59])
  run(b,1200)
  assert.equal(b.tags.size,0)
})
test('An active CPU setup only uses reachable cursor moves while the first group flashes',()=>{
  for(const level of [0,3]){
    const b=board([[4,5,2,0,0,0],[1,1,1,2,3,2]])
    b.x=3;b.y=11
    b.resolve()
    const cpu=createCPU(level,3)
    for(let t=0;t<900;t+=STEP){
      cpu(b,t);b.tick(t)
      if(t===200&&level===3){
        assert.equal(b.motion.kind,'pop')
        assert.equal(b.stats.swaps,1)
        assert.equal(b.x,4)
      }
    }
    assert.equal(b.best,level?2:1)
  }
})
test('Held raise carries across rows, can stop mid-row and keeps a tap to advance one row',()=>{
  const b=board([])
  b.input({action:'raise',held:true})
  run(b,480)
  b.input({action:'raiseEnd'})
  const rise=b.rise
  assert.ok(Math.abs(rise-.4)<.001)
  assert.equal(b.y,7)
  run(b,600)
  assert.equal(b.rise,rise)
  b.input({action:'raise',held:true})
  b.input({action:'raiseEnd'})
  run(b,300)
  assert.equal(b.rise,0)
  assert.equal(b.y,6)
})
test('The game profile determines rescue, stop time, colours and pop speed independently of rise',()=>{
  for(const level of [0,1,2]){
    for(const mode of ['time','royale']){
      const b=new Board(42,mode,99,level)
      assert.equal(b.cells.includes(9),level===2)
      b.cells[0]=1
      const grace=(mode==='time'?[1800,800,400]:[2200,1200,800])[level]
      run(b,grace-STEP)
      assert.equal(b.out,false)
      run(b,STEP)
      assert.equal(b.out,true)
    }
    for(const speed of [1,99]){
      const b=new Board(42,'endless',speed,level)
      b.cells.fill(0);b.cells.fill(1,68)
      b.resolve()
      assert.equal(b.freeze,[1400,1000,700][level])
      assert.equal(b.motion.duration,[1020,800,500][level])
    }
  }
})
test('Host chooses a shared game profile and raising stops on pause or disconnect',t=>{
  const {peers:[host],advance,join,users}=room(t,1)
  host.command('gameLevel',{level:2})
  for(const level of [-1,3,1.1,'1'])host.command('gameLevel',{level})
  host.command('start')
  host.command('gameLevel',{level:0})
  advance(3000)
  assert.equal(host.state.gameLevel,2)
  const lift=()=>host.command('input',{action:'raise',held:true})
  lift();advance(120)
  assert.ok(host.state.players[0].raising)
  host.command('pause')
  assert.equal(host.state.players[0].raising,false)
  host.command('pause')
  lift();advance(120)
  host.emit('close')
  const rise=host.state.players[0].rise
  advance(100)
  const reconnect=join(users[0])
  assert.equal(reconnect.state.players[0].raising,false)
  assert.ok(reconnect.state.players[0].rise-rise<.03)
})
test('Attack warnings scale and the lower layer reveals exactly one colour per beat',()=>{
  assert.ok(attackDelay(3,1,6,1)<attackDelay(6,1,6,1))
  assert.ok(attackDelay(6,1,6,0)>attackDelay(6,1,6,2))
  const b=board([[6,6,6,0,0,0],[1,1,1,0,0,0]])
  b.blocks.push({i:60,w:3,h:1,type:6})
  b.resolve()
  const m=b.motion
  run(b,popAt(m,3))
  assert.equal(m.revealed,'')
  run(b,m.beat)
  assert.equal(m.revealed.length,1)
  assert.equal(b.blocks.length,1)
  run(b,m.beat*2)
  assert.equal(m.revealed,b.cells.slice(60,63).join(''))
  assert.equal(b.blocks.length,0)
})
test('Music uses headroom hysteresis, ignores flying blocks and stops during pause',()=>{
  const b=board([])
  b.cells[6]=6
  b.animate('drop',[6],120)
  assert.equal(dangerMusic(b.view(),false),false)
  b.motions=[]
  assert.equal(dangerMusic(b.view(),false),true)
  b.cells[6]=0;b.cells[12]=1
  assert.equal(dangerMusic(b.view(),true),true)
  assert.equal(dangerMusic(b.view(),false),false)
  const starts=[]
  let muted=false
  const ctx={sampleRate:100,currentTime:0,createBuffer:()=>({getChannelData:()=>new Float32Array(100)}),
    createGain:()=>({connect(){},gain:{setTargetAtTime(){muted=true},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}}}),
    createBufferSource:()=>({connect(){},playbackRate:{},start(t){starts.push(t)},stop(){}})}
  const music=createMusic(ctx)
  music(b.view())
  ctx.currentTime=.23;music(b.view())
  b.cells[6]=1
  ctx.currentTime=.5;music(b.view())
  ctx.currentTime=.69;music(b.view())
  const times=[...new Set(starts)]
  assert.ok(times[3]-times[2]<times[1]-times[0])
  music(null)
  assert.equal(muted,true)
})
test('Two setups combine on simultaneous landing, staggered follow-ups join the running chain',()=>{
  for(const stagger of [false,true]){
    const b=board([[3,0,0,0,0,4],[1,0,0,0,0,2],[1,0,0,0,0,2],
      stagger?[1,3,3,4,2,4]:[1,3,3,4,4,2]])
    b.mode='royale'
    b.resolve()
    if(stagger)b.input({action:'swap',x:4,y:11})
    run(b,2400)
    assert.equal(b.best,stagger?3:2)
    assert.equal(b.stats.chains,1)
    assert.deepEqual(b.attacks.filter(a=>a.w===6).map(a=>a.h),[stagger?2:1])
  }
})
test('Normal allows a late setup 600 ms into a three-panel clear',()=>{
  const b=board([[4,5,2,0,0,0],[1,1,1,2,3,2]])
  b.resolve()
  assert.equal(b.motion.duration,700)
  run(b,600)
  assert.deepEqual(b.cells.slice(66,69),[0,0,1])
  b.input({action:'swap',x:4,y:11})
  run(b,STEP+SWAP)
  assert.equal(b.motion.kind,'pop')
  run(b,1000)
  assert.equal(b.best,2)
  assert.equal(b.score,90)
})
test('The target sees the chain grow before one final attack, including a target change',()=>{
  const b=board([[4,5,2,3,3,0],[1,1,1,2,2,3]])
  b.mode='royale'
  const first=board([]),next=board([])
  b.resolve()
  const tick=(target,ms)=>{
    for(let i=0;i<ms;i+=STEP){
      b.tick(i);target.tick(i);b.sendTo(target)
    }
  }
  tick(first,900)
  assert.deepEqual(first.view().warnings,[{w:6,h:1,type:6,chain:true,building:true}])
  assert.equal(first.incoming.length,0)
  tick(next,900)
  assert.deepEqual(next.view().warnings,[{w:6,h:2,type:6,chain:true,building:true}])
  assert.equal(b.stats.sent,0)
  assert.equal(next.stats.received,0)
  tick(next,600)
  assert.equal(b.chain,0)
  assert.equal(next.view().warnings.length,1)
  assert.equal(next.view().warnings[0].building,false)
  assert.ok(next.view().arrival>0)
  assert.equal(b.stats.sent,12)
  tick(next,1200)
  assert.equal(next.stats.received,12)
  assert.equal(next.view().warnings.length,0)
  assert.equal(first.stats.received,0)
  assert.equal(b.stats.sent,12)
})
test('Split bars build one at a time and keep their spacing after a long defender clear',()=>{
  const b=board([[1,1,1,1,0,0],[2,2,2,2,0,0]])
  b.mode='royale'
  const target=board([])
  b.resolve()
  const tick=ms=>{
    for(let i=0;i<ms;i+=STEP){
      b.tick(i);target.tick(i);b.sendTo(target)
    }
  }
  b.sendTo(target)
  assert.deepEqual(target.view().warnings.map(a=>a.w),[4])
  tick(160)
  assert.deepEqual(target.view().warnings.map(a=>a.w),[4,3])
  assert.equal(target.incoming.length,0)
  tick(b.motion.left)
  assert.equal(target.incoming.length,2)
  assert.equal(target.stats.received,0)
  target.animate('hover',[],1000)
  tick(1000)
  assert.equal(target.stats.received,0)
  tick(STEP)
  assert.equal(target.stats.received,4)
  assert.ok(target.view().arrival>=240)
  tick(600)
  assert.equal(target.stats.received,7)
  assert.equal(target.incoming.length,0)
})
test('Every pop stays within half a tick of a 15% longer sequence without slowing garbage',()=>{
  for(const [level,[flash,beat]] of [[400,120],[300,100],[200,60]].entries()){
    for(let n=3;n<=72;n++){
      const timing=popTiming(n,level,0)
      assert.equal(timing.duration%STEP,0)
      assert.ok(Math.abs(timing.duration-(flash+n*beat)*1.15)<=STEP/2+.001)
      assert.equal(popTiming(n,level,6).duration,timing.duration+6*beat)
    }
  }
})
test('A setup begun 760 ms after the match can still catch the landing on Normal',()=>{
  const b=board([[4,5,2,0,0,0],[1,1,1,2,3,2]])
  b.resolve()
  run(b,760)
  assert.equal(b.motion.kind,'hover')
  b.input({action:'swap',x:4,y:11})
  run(b,STEP+SWAP)
  assert.equal(b.best,2)
  assert.equal(b.score,90)
})
test('A quick second sideways swap can bridge a gap while an unassisted panel falls',()=>{
  for(const bridge of [false,true]){
    const b=board([[2,0,0,0,0,0],[1,0,3,0,0,0]])
    b.input({action:'swap',x:0,y:10})
    run(b,STEP+SWAP+60)
    assert.equal(b.cells[61],2)
    if(bridge)b.input({action:'swap',x:1,y:10})
    run(b,400)
    assert.equal(b.cells[bridge?62:67],2)
    assert.equal(b.tags.size,0)
    assert.equal(b.motion,null)
  }
})
test('64x CPU finale preserves simulation, pause, final scores and awards for twelve seats',t=>{
  t.mock.method(Math,'random',()=>.5)
  function finish(fast){
    const {peers:[host],advance,results}=room(t,1)
    host.command('mode',{mode:'time'})
    host.command('bot',{action:'fill',level:3})
    host.command('start')
    advance(3000)
    while(!host.state.players[0].out&&host.state.phase==='running')advance(100)
    assert.equal(host.state.phase,'running')
    const start=host.state.elapsed
    if(fast){
      host.command('fast')
      advance(STEP)
      assert.equal(host.state.elapsed,start+64*STEP)
      host.command('pause')
      advance(100)
      assert.equal(host.state.elapsed,start+64*STEP)
      host.command('pause')
      host.command('fast')
      advance(STEP)
      assert.equal(host.state.elapsed,start+65*STEP)
      host.command('fast')
    }
    advance(fast?2000:120000-start)
    assert.equal(host.state.phase,'finished')
    assert.equal(host.state.fast,false)
    assert.equal(results.length,1)
    const {elapsed,players,places,awards}=host.state
    return {elapsed,players,places,awards}
  }
  assert.deepEqual(finish(true),finish(false))
})
test('The analog stick has a dead zone and keeps its dominant direction on small changes',()=>{
  const pad={buttons:[],axes:[.4,0]}
  assert.equal(direction(pad,null),null)
  assert.equal(direction(pad,'right'),'right')
  pad.axes=[.76,-.8]
  assert.equal(direction(pad,'right'),'right')
  assert.equal(direction(pad,'up'),'up')
  pad.buttons[14]={pressed:true}
  assert.equal(direction(pad,'up'),'left')
})
test('Gamepad repeats movement only, cancels lifting on disconnect and waits for release after pause',()=>{
  const events=[]
  const update=createGamepad({
    connected:on=>events.push(on?'connected':'lost'),
    press:key=>events.push(key),
    release:(key,cancel)=>events.push((cancel?'cancel ':'release ')+key)
  })
  const pad={index:2,axes:[0,0],buttons:[],connected:true}
  function step(now,keys,mode='play'){
    pad.buttons=Array.from({length:16},(_,i)=>({pressed:keys.includes(i)}))
    update(now,[null,null,pad],mode)
  }
  step(0,[0,4,12])
  step(119,[0,4,12])
  step(120,[0,5,12])
  step(165,[0,5,12])
  assert.deepEqual(events,['connected','up','a','raise','up','up'])
  update(180,[],'play')
  assert.deepEqual(events.slice(-4),['cancel up','cancel a','cancel raise','lost'])
  step(200,[])
  step(210,[1,5,15],'paused')
  events.length=0
  step(240,[1,5,15]);step(500,[1,5,15])
  assert.ok(events.every(e=>e.startsWith('cancel ')))
  step(520,[])
  step(540,[1,5,15])
  assert.deepEqual(events.slice(-3),['right','b','raise'])
})
test('Custom pad layouts move on the right stick and keep held inputs out of the round',()=>{
  const pressed=[]
  const update=createGamepad({press:id=>pressed.push(id),release(){},connected(){}})
  const layout={left:[14,36],right:[15,37],up:[12,38],down:[13,39],swap:[7,32],raise:[4,0]}
  const pad={index:0,buttons:[],axes:[0,0,0,0]}
  function read(mode,buttons,axes){
    pad.buttons=Array.from({length:16},(_,i)=>({pressed:buttons.includes(i)}))
    pad.axes=axes
    update(0,[pad],mode,mode==='play'?layout:undefined)
  }
  read('',[7],[0,0,0,0])
  read('play',[7],[0,0,0,0])
  assert.deepEqual(pressed,[])
  read('play',[],[0,0,-1,0])
  read('play',[],[-1,0,0,0])
  read('play',[0],[0,0,0,0])
  read('play',[7],[0,0,0,0])
  read('waiting',[],[0,0,0,0])
  read('waiting',[0],[0,0,0,0])
  assert.deepEqual(pressed,['left','swap','raise','swap','a'])
})
test('Spectator bindings support horizontal-only layouts and release between play, preview and results',()=>{
  const pressed=[]
  const update=createGamepad({press:id=>pressed.push(id),release(){},connected(){}})
  const pad={index:0,buttons:[],axes:[]}
  const watch={left:[14,36],right:[15,37],preview:[7],pause:[10],fast:[6],back:[8]}
  const menu={a:[7],b:[6],x:[10]}
  const read=(mode,button,x=0)=>{
    pad.buttons=Array.from({length:16},(_,i)=>({pressed:i===button}))
    pad.axes=[0,0,x,0]
    update(0,[pad],mode,mode==='watch'?watch:mode==='play'?{swap:[7]}:menu)
  }
  read('play',7)
  read('watch',7)
  read('watch',0)
  read('watch',null,1)
  read('watch',14)
  read('watch',7)
  read('preview',7)
  read('preview',6)
  read('watch',6)
  read('watch',10)
  read('watch',6)
  read('watch',8)
  read('finished',10)
  assert.deepEqual(pressed,['swap','right','left','preview','b','pause','fast','back','x'])
})
