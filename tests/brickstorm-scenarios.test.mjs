import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/brickstorm/index.mjs'
import {Match} from '../app/games/brickstorm/match.mjs'
import {random} from '../app/games/brickstorm/board.mjs'
import {OUTRO_MS} from '../app/public/brickstorm/pieces.js'
import {InputTimings} from '../app/public/brickstorm/latency.js'

// Only fixture placement and time are scripted. Messages, simulation steps,
// public snapshots, private replies and payouts use the production room.
function scene(t,prepare,options={}){
  let now=0,tick,publicFrame
  const results=[],next=Match.prototype.next
  t.mock.method(Math,'random',random(921))
  t.mock.method(performance,'now',()=>now)
  t.mock.method(globalThis,'setInterval',fn=>{tick=fn})
  t.mock.method(Match.prototype,'next',function(){
    next.call(this)
    prepare(this)
  })
  const room=createGame({host:{id:'a'},onChange(){},onResult:r=>results.push(r),broadcastView:data=>{publicFrame=data}})
  t.after(()=>room.close())
  function connect(id){
    const ws=Object.assign(new EventEmitter(),{
      readyState:1,bufferedAmount:0,
      send(data){this.raw=data},
      read(){return JSON.parse(this.raw)},
      command(type,data={}){this.emit('message',JSON.stringify({type,...data}))}
    })
    room.connect(ws,{id,name:id.toUpperCase()})
    return ws
  }
  const a=connect('a'),b=connect('b')
  for(const [key,value] of Object.entries(options))a.command('set',{key,value})
  function advance(ms=40){
    while(ms>0){
      const step=Math.min(ms,400)
      now+=step
      tick()
      ms-=step
    }
  }
  return {a,b,advance,connect,results,publicData:()=>publicFrame}
}

function soloScore(m){
  m.elapsed=3000
  const [host,guest]=m.players
  host.board.out=true
  host.board.score=100
  guest.board.score=5000
}
test('Score Attack pauses for the leading guest, validates the answer and settles exactly once',t=>{
  const {a,b,advance,results}=scene(t,soloScore,{goal:'score'})
  a.command('start')
  advance(920)
  assert.equal(a.read().scoreChoice,undefined)
  advance()
  const {gameNo,round,elapsed,scoreChoice}=b.read()
  assert.deepEqual(scoreChoice,{id:'b',win:true,ms:10000})
  const yes={gameNo,round,finish:true}
  a.command('scoreChoice',yes)
  b.command('scoreChoice',{...yes,gameNo:0})
  b.command('scoreChoice',{...yes,round:0})
  b.command('scoreChoice',{...yes,finish:1})
  b.command('input',{action:'drop'})
  advance(1000)
  assert.equal(b.read().elapsed,elapsed)
  assert.equal(b.read().players[1].pieces,0)
  assert.equal(b.read().scoreChoice.ms,9000)
  b.command('scoreChoice',yes)
  b.command('scoreChoice',yes)
  assert.deepEqual(results.map(r=>r.places),[[['b'],['a']]])
  assert.equal(b.read().report.elapsed,-OUTRO_MS)
  assert.equal(a.raw,b.raw)
  const winner=b.read().players[1]
  assert.equal(winner.total,winner.score+winner.totalBonus)
})
test('Score Attack offers once on overtaking, warns of bonus reversal and resumes for a high score',t=>{
  const {a,b,advance}=scene(t,m=>{
    soloScore(m)
    m.players[0].board.score=5000
    Object.assign(m.players[0].board,{lines:10,perfects:1,bestCombo:4,pieces:12,inputs:30})
  },{goal:'score'})
  a.command('start')
  advance(1200)
  assert.equal(b.read().scoreChoice,undefined,'no prompt for a tie')
  b.command('input',{action:'down'})
  advance()
  const {gameNo,round,scoreChoice}=b.read()
  assert.equal(scoreChoice.win,false)
  b.command('scoreChoice',{gameNo,round,finish:false})
  b.command('scoreChoice',{gameNo,round,finish:true})
  b.command('input',{action:'drop'})
  advance(2000)
  assert.equal(b.read().players[1].pieces,1)
  assert.equal(b.read().scoreChoice,undefined)
  assert.equal(b.read().phase,'running')
})
test('Score Attack resumes after ten seconds and a late answer cannot end the round',t=>{
  const {a,b,advance}=scene(t,soloScore,{goal:'score'})
  a.command('start')
  advance(960)
  const {elapsed,round,gameNo}=b.read()
  advance(10000)
  assert.equal(b.read().scoreChoice,undefined)
  b.command('scoreChoice',{gameNo,round,finish:true})
  advance()
  assert.equal(a.read().elapsed,elapsed+40)
  assert.equal(a.read().phase,'running')
})

test('100 room replays on either side of the Blitzduell deadline, simultaneous and duplicate drops',t=>{
  let at
  const {a,b,advance}=scene(t,m=>{
    m.chaos.name='Blitzduell'
    m.elapsed=29960
    m.step(40)
    m.elapsed=at-40
    m.step(40)
    for(const {board} of m.players){
      board.lines=3
      board.spawn(1)
      board.grid.fill(4,190,193)
      board.grid.fill(4,197)
    }
  },{chaos:true})
  let seq=0
  for(let i=0;i<100;i++)for(at of [49960,50000,50040]){
    a.command('start')
    const {gameNo,round}=a.read()
    const drop={gameNo,round,seq:++seq,action:'drop'}
    for(const ws of i%2?[a,b]:[b,a]){
      ws.command('input',drop)
      ws.command('input',drop)
    }
    advance()
    const expected=38+300+4500+(at<50000?1000:0)
    for(const p of a.read().players){
      assert.deepEqual([p.lines,p.pieces,p.inputs,p.score],[4,1,1,expected],'game '+gameNo+' at '+at)
    }
    advance(3200)
    assert.deepEqual(a.read().players.map(p=>p.score),[expected,expected])
    assert.equal(a.raw,b.raw)
    a.command('reset')
  }
})

test('100 rematches with two wins, last-tick Fever/Goldrausch and the exact 5% photo finish boundary',t=>{
  let gap
  const {a,b,advance,results}=scene(t,m=>{
    m.chaos.name='Goldrausch'
    m.elapsed=29960
    m.step(40)
    m.elapsed=59960
    m.chaos.end=60000
    const board=m.players[0].board
    board.score=8
    board.fever=40
    board.spawn(2)
    for(let i=180;i<200;i++)if(![4,5].includes(i%10))board.grid[i]=3
    m.players[1].board.score=10880-gap
  },{minutes:1,wins:2,goal:'score',chaos:true})
  let seq=0
  for(let i=1;i<=100;i++){
    gap=[543,544,545][i%3]
    a.command('start')
    let total=0
    for(const round of [1,2]){
      const gameNo=a.read().gameNo
      const drop={action:'drop',gameNo,round,seq:seq+=2}
      // Stale high sequences must not consume this round's valid input.
      a.command('input',{...drop,gameNo:gameNo-1,seq:seq+1})
      a.command('input',{...drop,round:round-1,seq:seq+1})
      a.command('input',drop)
      a.command('input',{...drop,seq:seq-1})
      a.command('input',drop)
      advance()
      const {players:[p],awards,phase,report}=a.read()
      assert.equal(phase,round===1?'break':'finished')
      assert.deepEqual([p.pieces,p.inputs,p.score,p.perfects],[1,1,10880,1])
      assert.equal(awards.filter(r=>r.key==='margin'&&r.id==='a').length,Number(gap<=544))
      const bonus=awards.filter(r=>r.id==='a').reduce((n,r)=>n+r.points,0)
      assert.ok(bonus>0)
      total+=10880+bonus
      assert.deepEqual([p.wins,p.total,p.totalBonus],[round,total,total-10880*round])
      a.command('input',{...drop,seq:++seq})
      advance(OUTRO_MS)
      a.command('skipReport',{round:report.round,step:report.step})
      const step=a.read().report.step
      for(let j=0;j<2;j++)a.command('finishReport',{round:report.round,step})
      assert.equal(a.raw,b.raw)
      assert.deepEqual(a.read().players[0],p)
      if(round===1)advance(5000)
    }
    assert.equal(results.length,i)
    assert.deepEqual(results.at(-1).places,[['a'],['b']])
    a.command('reset')
  }
})

test('100 last chances to counter before impact and the first bonus step above 500',t=>{
  const {a,b,advance}=scene(t,m=>{
    m.elapsed=117960
    const [defender,attacker]=m.players
    assert.ok(m.hit(attacker,'Störreihen',1,defender))
    for(let i=0;i<74;i++)m.step(40)
    const board=defender.board
    board.spawn(1)
    board.grid.fill(4,190,193)
    board.grid.fill(4,197)
    // Dropping the attacker's square here blocks the next spawn.
    attacker.board.spawn(2)
    attacker.board.grid.fill(2,20,29)
    attacker.board.queue[0]=2
  })
  let seq=0
  for(let i=0;i<100;i++)for(const late of [false,true]){
    a.command('start')
    assert.equal(a.read().shots[0].ms,40)
    if(late)advance()
    const drop={action:'drop',seq:++seq,round:1,gameNo:a.read().gameNo}
    a.command('input',drop)
    b.command('input',drop)
    advance()
    const {players:[p,q],shots,elapsed,awards,phase}=a.read()
    assert.equal(phase,'finished')
    assert.equal(elapsed,late?121000:120960)
    assert.equal(shots[0].result,late?'hit':'counter')
    assert.deepEqual([p.countered,p.blocks,q.attacks,p.taken],late?[0,0,1,1]:[1,1,0,0])
    assert.ok(awards.length&&awards.every(r=>r.points===(late?504:500)))
    assert.equal(b.raw,a.raw)
    const {round}=a.read().report
    advance(OUTRO_MS)
    a.command('skipReport',{round,step:a.read().report.step})
    a.command('finishReport',{round,step:a.read().report.step})
    a.command('reset')
    assert.equal(a.read().phase,'waiting')
  }
})

test('100 measured moves share the usual frames, private timing payload stays below 1% in a duel',t=>{
  const {a,b,advance,publicData}=scene(t,m=>{m.elapsed=0})
  a.command('start')
  const timings=new InputTimings()
  let baseline=0,extra=0
  for(let i=0;i<100;i++){
    const seq=10001+i,start=i*40
    const move={action:i%2?'left':'right',seq,round:1,gameNo:1}
    timings.sent(seq,start,start+2)
    const raw=a.raw
    a.command('input',{...move,d:1})
    assert.equal(a.raw,raw)
    advance()
    const {d,...snapshot}=a.read()
    assert.deepEqual(d,[seq,40])
    assert.equal(snapshot.players[0].inputs,i+1)
    assert.equal(b.raw,publicData())
    assert.deepEqual(snapshot,b.read())
    const network=8+i%10,received=start+2+40+network
    const batch=timings.receive(d,received)
    timings.frame(batch,received+5)
    assert.deepEqual(timings.samples.at(-1),{seq,start,received,input:2,host:40,network,display:5,total:47+network})
    baseline+=Buffer.byteLength(publicData())+Buffer.byteLength(JSON.stringify({type:'input',...move}))
    extra+=Buffer.byteLength(a.raw)-Buffer.byteLength(publicData())+Buffer.byteLength(',"d":1')
  }
  assert.equal(timings.samples.length,100)
  assert.deepEqual(timings.stats('network'),[17,12,17])
  t.diagnostic('Added JSON bytes: '+extra+' / '+baseline+' ('+(100*extra/baseline).toFixed(2)+'%)')
  assert.ok(extra/baseline<.01)
})

test('blocked, duplicate, skipped and stale timing replies never become measured moves',t=>{
  const {a,b,advance,connect}=scene(t,m=>{m.elapsed=0})
  const timings=new InputTimings()
  a.command('start')
  a.bufferedAmount=65536
  const hold={action:'hold',d:1,seq:1}
  timings.sent(1,0,1)
  a.command('input',hold)
  a.command('input',hold)
  advance()
  timings.sent(2,40,41)
  a.command('input',{...hold,seq:2})
  a.bufferedAmount=0
  advance()
  const {d}=a.read()
  assert.deepEqual(d,[1,80,-2,40])
  assert.equal(b.read().d,undefined)
  const batch=timings.receive(d,87)
  assert.deepEqual(timings.receive(d,88),[])
  timings.frame(batch,92)
  assert.equal(timings.blocked,1)
  assert.equal(timings.samples.length,1)
  assert.equal(timings.samples[0].network,6)
  timings.sent(3,92,93)
  assert.deepEqual(timings.receive([3,5],5093),[])
  assert.equal(timings.missing,1)
  a.command('input',{...hold,seq:3})
  const back=connect('a')
  back.command('input',{action:'drop',seq:1,d:1})
  advance()
  assert.deepEqual(back.read().d,[1,40])
  back.command('input',{action:'drop',seq:2,d:1})
  back.command('reset')
  back.command('start')
  advance()
  assert.equal(back.read().d,undefined)
  assert.equal(back.read().players[0].pieces,0)
})
