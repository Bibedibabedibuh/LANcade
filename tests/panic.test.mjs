import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {Board,STEP,GRACE,hint,matches,moves} from '../app/games/panic/board.mjs'
import {dangerMusic,createMusic,playlist} from '../app/public/panic/music.js'
import {remixes} from '../app/public/panic/remixes.js'
import {remixScore} from '../app/public/panic/soundtrack.js'
import {MAX_START,points,stopBonus,attackDelay,popAt,popTiming,SWAP,hoverMs,riseMs,speedAt,chainRows,comboBars} from '../app/public/panic/rules.js'
import {createGame,ranking,finishStats} from '../app/games/panic/index.mjs'
import {createGamepad,direction} from '../app/public/panic/gamepad.js'
import {rivalryNews,shortFinale} from '../app/public/panic/rivalry.js'
import {Practice,canPractice} from '../app/public/panic/practice.js'
import {SwapFeedback,rescueAtClock,roomForCaption,matchBadges,popSounds} from '../app/public/panic/feedback.js'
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
    assert.equal(a.cells.filter(c=>c===7).length,['training','royale'].includes(mode)?1:0)
    assert.equal(matches(a.cells).size,0)
    assert.equal(a.cells.filter(Boolean).length,30)
    const i=hint(a.cells)
    assert.ok(i>=0)
    a.input({action:'swap',x:i%6,y:Math.floor(i/6)})
    run(a,1000)
    assert.ok(a.score>=30)
  }
})
test('PAL openings are supported, and shock rows vary independently of incoming junk',()=>{
  for(const mode of ['endless','royale']){
    const b=new Board(123,mode),other=new Board(123,mode)
    const heights=Array.from({length:6},(_,x)=>b.cells.filter((v,i)=>i%6===x&&v).length)
    assert.deepEqual(heights.sort(),mode==='royale'?[2,3,6,6,6,7]:[4,5,5,5,5,6])
    for(let i=0;i<66;i++)if(b.cells[i])assert.ok(b.cells[i+6])
    assert.deepEqual([b.x,b.y],[2,6])
    let last=0
    const gaps=new Set()
    for(let i=1;i<=80;i++){
      other.junkSeed+=37
      assert.deepEqual(b.next,other.next)
      if(b.next.includes(7)){gaps.add(i-last);last=i}
      for(const field of [b,other]){
        field.lift(field.next)
        assert.equal(matches(field.cells).size,0)
        field.next=field.row()
      }
    }
    assert.deepEqual([...gaps].sort(),mode==='royale'?[2,3,4]:[])
  }
})
test('PAL scores add the link bonus once, including a combo within a chain',()=>{
  assert.deepEqual([3,4,5,6,10,12,20,30,36].map(n=>points(n)),[30,60,80,110,200,290,750,1630,1690])
  assert.deepEqual([2,3,4,5,6,7,8,9,10,11,12,13,14].map(n=>points(3,n)-30),
    [50,80,150,300,400,500,700,900,1100,1300,1500,1800,0])
  const b=board([[0,2,2,0,0,0],[1,1,1,2,2,4]])
  b.resolve()
  run(b,83*STEP)
  assert.deepEqual([b.combo,b.best,b.score],[4,2,140])
})
test('Horizontal and vertical runs overlap once, no wrapping at the edge',()=>{
  const b=board([[0,0,1,0,0,0],[0,1,1,1,0,3],[3,3,1,2,0,4]])
  assert.equal(matches(b.cells).size,5)
  assert.equal(b.resolve(),4)
  assert.equal(b.score,80)
})
test('Swap, fall, chain and attack strength',()=>{
  const b=board([[3,4,2,0,0,0],[1,1,2,1,2,3]])
  b.input({action:'swap',x:2,y:11})
  assert.equal(run(b,3200),6)
  assert.equal(b.clears,6)
  assert.equal(b.score,110)
  assert.equal(b.best,2)
  assert.equal(b.chain,0)
  assert.equal(b.stats.chains,1)
  assert.equal(b.stats.swaps,1)
  assert.equal(b.stats.directHits,1)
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
  run(b,2000)
  assert.equal(b.best,2)
  assert.equal(b.score,140)
  assert.equal(b.attacks.length,1)
  assert.equal(b.attacks[0].h,1)
})
test('An unrelated manual drop during a clear has no inherited chain multiplier',()=>{
  const b=board([[1,0,0,0,0,0],[1,0,0,0,2,0],[1,0,0,0,2,2]])
  b.resolve()
  b.input({action:'swap',x:3,y:10})
  run(b,2000)
  assert.equal(b.score,60)
  assert.equal(b.best,1)
  assert.equal(b.chain,0)
})
test('A swap on a flashing tile is discarded instead of moving a neighbour into the gap',()=>{
  const b=board([[1,1,1,2,3,4]])
  b.resolve()
  b.input({action:'swap',x:2,y:11})
  run(b,b.motion.duration)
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
    assert.equal(b.score,110)
  }
})
test('A three-link chain sends a single two-layer rigid block. One hit opens one layer',()=>{
  const b=board([[4,5,2,3,3,0],[1,1,1,2,2,3]])
  b.mode='royale'
  b.resolve()
  run(b,1700)
  assert.equal(b.freeze,1520)
  run(b,1700)
  assert.equal(b.freeze,1720)
  run(b,1480)
  assert.equal(b.best,3)
  assert.deepEqual(b.attacks.map(a=>[a.w,a.h,a.type,a.chain]),[[6,2,6,true]])
  const target=board([[1,1,2,1,0,0],[3,4,3,4,0,0]])
  b.sendTo(target)
  assert.equal(target.view().arrival,1660)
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
test('Matching lightning sends metal. Normal blocks do not pass a hit to metal',()=>{
  const b=board([[7,7,3,7,1,2]])
  b.mode='royale'
  b.input({action:'swap',x:2,y:11})
  run(b,500)
  assert.deepEqual(b.attacks.map(a=>[a.w,a.h,a.type,a.line.due]),[[6,1,8,3280]])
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
test('PAL combo table, including large clears, in landing order',()=>{
  assert.deepEqual(Array.from({length:10},(_,i)=>comboBars(i+3)),
    [[],[3],[4],[5],[6],[3,4],[4,4],[5,5],[5,6],[6,6]])
  for(const [low,high,count] of [[13,13,3],[14,19,4],[20,26,6],[27,72,8]]){
    for(let n=low;n<=high;n++)assert.deepEqual(comboBars(n),Array(count).fill(6))
  }
  const b=board([[1,1,1,1,0,0],[2,2,2,2,0,0]])
  b.mode='royale'
  b.resolve()
  assert.deepEqual(b.attacks.map(a=>a.w),[3,4])
  const nine=board([[1,1,1,0,0,0],[2,2,2,2,2,2]])
  nine.mode='royale'
  nine.resolve()
  assert.deepEqual(nine.attacks.map(a=>[a.w,a.start]),[[4,0],[4,1]])
  assert.deepEqual([2,6,9,13,16].map(chainRows),[1,5,8,12,12])
})
test('Shock panels contribute to the combo before sending their own metal bars',()=>{
  for(const [row,normal,metal] of [['777000',[],1],['777700',[3],2],['777770',[4],3],
      ['777777',[5],4],['777111',[5],1]]){
    const b=board([Array.from(row,Number)]),target=board([])
    b.mode='royale'
    b.resolve()
    const expected=[...normal.map(w=>[6,w]),...Array(metal).fill([8,6])]
    assert.deepEqual(b.attacks.map(a=>[a.type,a.w]),expected)
    const duration=b.motion.duration
    for(let t=0;t<=duration;t+=STEP){b.sendTo(target,'p');b.tick(t)}
    assert.deepEqual(target.incoming.map(a=>[a.type,a.w]),expected)
    assert.equal(b.stats.sent,normal.reduce((sum,w)=>sum+w,0)+metal*6)
    run(target,4500)
    assert.deepEqual(target.blocks.map(a=>[a.type,a.w]),expected)
  }
  const setup=board([[7,2,0,0,0,0],[7,3,0,0,0,0],[1,7,0,0,0,0],[7,4,0,0,0,0]])
  const plan=[...moves(setup.cells)].find(m=>m.i===60)
  assert.equal(plan.garbage,3)
  assert.equal(plan.metal,2)
})
test('Touching bars open by material, and only the bottom of each block becomes playable',()=>{
  // Bottom first. C represents one two-layer chain block.
  for(const [stack,remaining,opened,metals,ms] of [
    ['N','',6,0,2760],['NN','',12,0,3720],['MM','',12,2,3720],
    ['NMN','MN',6,0,2760],['MMN','N',12,2,3720],['NNN','',18,0,4680],
    ['C','N',6,0,3740],['CNN','N',18,0,5660]
  ]){
    const b=board([[1,1,1,2,3,4]])
    b.mode='royale'
    let i=60
    for(const letter of stack){
      const type=letter==='M'?8:6,h=letter==='C'?2:1
      b.blocks.unshift({i,w:6,h,type})
      b.cells.fill(type,i-6*(h-1),i+6)
      i-=6*h
    }
    b.resolve()
    const m=b.motion
    assert.equal(m.duration,ms,stack)
    const total=opened+(stack.includes('C')?6:0)
    assert.deepEqual(m.indices.slice(3),Array.from({length:total},(_,n)=>65-n),stack)
    run(b,ms-STEP)
    assert.equal(m.revealed.length,total-1)
    assert.equal(b.blocks.length,stack.length)
    assert.equal(b.stats.opened,0)
    run(b,STEP)
    assert.equal(b.stats.opened,opened,stack)
    assert.equal(b.stats.metalCleared,metals,stack)
    assert.equal(b.blocks.map(r=>r.type===8?'M':'N').reverse().join(''),remaining)
    assert.equal(b.cells.filter(v=>v===6||v===8).length,remaining.length*6)
    if(stack.includes('C')){
      assert.equal(m.revealed.slice(6,12),'000000')
      assert.deepEqual(b.cells.slice(54,60),Array(6).fill(6))
      assert.equal(b.blocks[0].i,54)
      assert.equal(b.blocks[0].h,1)
    }
  }
})
test('Staggered bars sweep right to left, diagonal contact alone does not open a bar',()=>{
  const b=board([[0,6,6,6,6,0],[6,6,6,6,0,0],[1,1,1,2,3,4]])
  b.blocks.push({i:55,w:4,h:1,type:6},{i:60,w:4,h:1,type:6})
  b.resolve()
  assert.deepEqual(b.motion.indices.slice(3),[63,62,61,60,58,57,56,55])
  const diagonal=board([[6,6,6,0,0,0],[2,3,4,1,1,1]])
  diagonal.blocks.push({i:60,w:3,h:1,type:6})
  diagonal.resolve()
  assert.equal(diagonal.motion.indices.length,3)
})
test('A queued third bar cannot join a ceiling clear and arrives after space opens',()=>{
  const b=board([])
  b.mode='royale'
  b.cells.fill(6,0,12)
  b.blocks=[{i:0,w:6,h:1,type:6},{i:6,w:6,h:1,type:6}]
  b.cells.splice(12,6,1,1,1,2,2,2)
  for(let i=18;i<72;i++)b.cells[i]=1+i%5
  b.incoming.push({w:6,h:1,type:6,start:0,delay:0})
  assert.equal(b.drop(),false)
  b.resolve()
  run(b,b.motion.duration)
  assert.equal(b.stats.opened,12)
  assert.equal(b.incoming.length,1)
  assert.equal(b.blocks.length,0)
  for(let t=0;t<10000&&b.incoming.length;t+=STEP)b.tick(t)
  assert.equal(b.incoming.length,0)
  assert.equal(b.stats.received,6)
  assert.equal(b.blocks.length,1)
  assert.equal(b.grace,3000)
})
test('PAL row periods, high speed plateau and independent Battle Royale progression',()=>{
  assert.equal(MAX_START,99)
  assert.deepEqual([1,10,20,30,40,50,99].map(n=>riseMs(n)),[19080,8660,4310,2340,1260,860,860])
  assert.equal(riseMs(1,'royale'),19080)
  assert.equal(riseMs(33,'royale'),5140)
  for(let i=1;i<99;i++){
    assert.ok(i<50?riseMs(i+1)<riseMs(i):riseMs(i+1)===860)
    assert.ok(riseMs(i+1,'royale')<riseMs(i,'royale'))
  }
  assert.equal(speedAt(10,'endless',1800),10)
  assert.equal(speedAt(10,'endless',1800,0,15),10)
  assert.equal(speedAt(10,'endless',1800,0,16),11)
  assert.equal(speedAt(10,'royale',14999),10)
  assert.equal(speedAt(10,'royale',15000),12)
  assert.equal(speedAt(98,'time',120000,0,45),99)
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
    assert.equal(b.freeze,danger?7000:1500)
    const {rise,danger:before}=b
    run(b,900)
    assert.equal(b.rise,rise)
    assert.equal(b.danger,before)
    assert.ok(b.freeze>0)
    run(b,b.motion.left)
    if(!danger)b.input({action:'raise'})
    else run(b,b.freeze)
    assert.equal(b.freeze,0)
    run(b,STEP)
    assert.ok(danger?b.danger>before:b.rise>rise)
  }
})
test('A weaker second combo never shortens or accumulates an existing stop',()=>{
  const b=board([[1,1,1,1,1,3]])
  b.mode='endless'
  b.freeze=5500
  b.resolve()
  assert.equal(b.bonus,0)
  assert.equal(b.freeze,5500)
})
test('Training waits for manual raise. Endless accelerates and overflow can be rescued',()=>{
  const b=new Board(1,'training')
  run(b,150000)
  assert.equal(b.rise,0)
  b.input({action:'raise'})
  run(b,380)
  assert.equal(b.cells.filter(Boolean).length,36)
  b.mode='endless'
  b.clears=9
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
test('A last-quarter rescue freezes only the stack, with a 15 s cooldown and a six-second cap',()=>{
  for(const mode of ['time','endless','royale']){
    const b=board([])
    b.mode=mode
    const save=ms=>{
      b.danger=ms
      run(b,STEP)
      return b.view().rescue
    }
    const late=b.grace*.75
    assert.equal(save(late-STEP).close,false)
    assert.equal(b.freeze,0)
    assert.equal(save(late).bonus,1000)
    assert.equal(b.freeze,1000)
    assert.equal(b.stats.stopTime,1000)
    run(b,1100)
    assert.equal(b.view().rescue,null)
    assert.equal(save(late).bonus,0)
    run(b,15000)
    b.freeze=5800
    assert.equal(save(late).bonus,220)
    assert.equal(b.freeze,6000)
    assert.equal(b.stats.saves,4)
    assert.equal(b.stats.stopTime,1220)
  }
})
test('A real last-second swap clears the ceiling and awards a rescue only once',()=>{
  const b=board([])
  b.mode='endless'
  for(let i=0;i<12;i++)b.cells[i*6]=1+i%2
  run(b,GRACE-200)
  assert.equal(b.danger,GRACE-200)
  b.input({action:'swap',x:0,y:0})
  run(b,600)
  assert.equal(b.out,false)
  assert.equal(b.stats.saves,1)
  assert.equal(b.rescue.close,true)
  assert.equal(b.rescue.bonus,1000)
})
test('Only a successful clear within 2.5 seconds of manually adding rows earns risk points',()=>{
  const lift=(b,count)=>{
    for(let i=0;i<count;i++){
      b.input({action:'raise'})
      run(b,b.mode==='royale'?400:380)
    }
  }
  for(const [mode,rows,age,height,extra] of [
    ['endless',1,0,6,13],['time',2,0,3,26],['royale',4,0,1,39],
    ['training',1,0,6,0],['time',1,2500,6,0],['time',0,0,6,0]
  ]){
    const b=board([])
    b.mode=mode
    lift(b,rows)
    assert.equal(b.score,0)
    run(b,age)
    b.cells.fill(0)
    for(let i=height;i<12;i++)b.cells[i*6+5]=2+i%2
    b.cells.fill(1,66,69)
    b.resolve()
    assert.equal(b.motion.risk,extra)
    assert.equal(b.score,30+extra)
    assert.equal(b.riskRows,0)
    assert.equal(b.riskLeft,0)
  }
})
test('Repeating swaps cannot stop a board rising',()=>{
  const b=board([[1,2,0,0,0,0]])
  b.mode='royale'
  for(let i=0;i<20000/STEP;i++){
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
test('All six rivalry achievements pay for unique eligible results and skip ties',()=>{
  for(const [key,name,value] of [['best','Kettenkönig',2],['comeback','Comeback Kid',250],
    ['knockouts','Abrissbirne',2],['finishPoints','Überraschungsgast',330],
    ['precision','Präzisionsarbeit',62.5],['metalCleared','Blitzableiter',1]]){
    const players=[{id:'a',score:900,[key]:value},{id:'b',score:1100}]
    const [award]=awardRound(players,120000)
    assert.equal(award.name,name)
    assert.equal(award.id,'a')
    assert.equal(award.points,500)
    if(key==='precision')assert.equal(award.result,'62,5 %')
    players[1][key]=value
    assert.deepEqual(awardRound(players,120000),[])
  }
})
test('Comeback and final sprint use simultaneous base scores without players who quit',()=>{
  const players=['a','b','c'].map((id,i)=>({id,board:board([]),quit:i===2}))
  const [a,b,c]=players.map(p=>p.board)
  a.score=920;b.score=1000;c.score=18000
  a.stats.swaps=10;a.stats.directHits=6
  b.stats.swaps=9;b.stats.directHits=8
  b.knockedOutBy='a';c.knockedOutBy='a'
  const history=[{at:1000,scores:[0,700,14000]},{at:102000,scores:[600,900,18000]},
    {at:105000,scores:[830,900,18000]},{at:115000,scores:[920,1000,18000]}]
  finishStats(players,history,120000)
  assert.equal(a.stats.comeback,620)
  assert.equal(a.stats.finishPoints,320)
  assert.equal(b.stats.finishPoints,100)
  assert.equal(a.stats.precision,60)
  assert.equal(b.stats.precision,null)
  assert.equal(a.stats.knockouts,1)
  assert.equal(b.stats.comeback,0)
  finishStats(players,history.map(e=>({...e,at:e.at/4})),30000)
  assert.equal(a.stats.finishPoints,920)
})
test('Lightning rod counts a metal block when the final layer opens, not individual tiles',()=>{
  const b=board([[8,8,8,8,8,8],[1,1,1,3,4,5]])
  b.blocks.push({i:60,w:6,h:1,type:8})
  b.resolve()
  assert.equal(b.stats.metalCleared,0)
  run(b,b.motion.duration)
  assert.equal(b.stats.metalCleared,1)
  assert.equal(b.stats.opened,6)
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
test('Only the requesting socket receives a single swap result, including under snapshot backpressure',t=>{
  const {peers:[a,b],users,advance,join}=room(t,2)
  const receipts=[]
  function listen(ws){
    const send=ws.send.bind(ws)
    ws.send=data=>{
      const m=JSON.parse(data)
      if(m.type==='swapResult')receipts.push([ws===a,m])
      else send(data)
    }
  }
  listen(a);listen(b)
  a.command('start')
  advance(3000)
  const {round,players}=a.state
  const cells=players[0].cells
  const x=[0,1,2,3,4].find(x=>cells[66+x]!==cells[67+x])
  const swap=(swapId,y=11)=>a.command('input',{action:'swap',round,swapId,x,y})
  a.bufferedAmount=70000
  swap(1,1);swap(1,1);advance(STEP)
  swap(2);swap(3);advance(STEP)
  swap(4);advance(STEP)
  assert.deepEqual(receipts.map(([own,m])=>[own,m.round,m.swapId,m.status,m.index,m.at]),[
    [true,round,1,'blocked',6+x,20],[true,round,2,'replaced',66+x,20],[true,round,3,'swapped',66+x,40]
  ])
  const back=join(users[0]);listen(back)
  advance(250)
  assert.equal(receipts.length,3)
  back.command('input',{action:'swap',round:round-1,swapId:1,x,y:1})
  advance(STEP)
  assert.equal(receipts.length,3)
  back.command('input',{action:'swap',round,swapId:1,x,y:1})
  advance(STEP)
  assert.equal(receipts.length,4)
  assert.equal(receipts[3][1].status,'blocked')
})
test('Accepted, empty, reserved and buffered pairs each resolve once without changing timing',()=>{
  for(let n=0;n<20;n++){
    const b=board([[1,2,3,4,5,1]])
    const got=[]
    const swap=(x,y)=>b.input({action:'swap',x,y},(status,i)=>got.push([status,i]))
    swap(1,2);run(b,STEP)
    swap(1,11);run(b,STEP)
    assert.equal(b.motion.left,SWAP)
    swap(2,11);swap(3,11)
    run(b,SWAP)
    assert.equal(b.stats.swaps,1)
    run(b,STEP+SWAP)
    assert.deepEqual(got,[['blocked',13],['swapped',67],['replaced',68],['swapped',69]])
    assert.equal(b.score,0)
    assert.equal(b.stats.swaps,2)
    const locked=board([[1,1,2,1,2,3]])
    locked.input({action:'swap',x:2,y:11})
    run(locked,STEP+SWAP)
    locked.input({action:'swap',x:2,y:11},(status,i)=>got.push([status,i]))
    run(locked,STEP)
    assert.deepEqual(got.at(-1),['blocked',68])
    assert.equal(got.length,5)
    assert.equal(locked.stats.swaps,1)
  }
})
test('Swap markers stay with the submitted pair, clear on release and never replay a click',()=>{
  const f=new SwapFeedback(),b=board([[1,2,3,4,5,1]])
  const id=f.request({x:1,y:11},0)
  assert.equal(f.current(500).status,'pending')
  const second=f.request({x:2,y:11},501)
  assert.ok(f.result({swapId:id,index:67,status:'swapped'},502))
  assert.equal(f.current(503).index,68)
  assert.equal(f.result({swapId:id,status:'swapped'},504),false)
  assert.equal(f.result({swapId:second,status:'blocked',index:68,at:120},505),false)
  assert.equal(f.current(508,b,120).status,'blocked')
  assert.equal(f.current(520,b,140),null)
  const next=f.request(b,530)
  assert.ok(f.result({swapId:next,status:'swapped',index:60},560))
  assert.equal(f.current(699).index,60)
  assert.equal(f.current(700),null)
  const last=f.request(b,750)
  f.reset()
  assert.equal(f.result({swapId:last,status:'swapped'},760),false)
  assert.equal(f.current(761),null)
})
test('A pending marker and a receipt track the same visible row, even ahead of a snapshot',()=>{
  const f=new SwapFeedback(),id=f.request({x:0,y:3,rowSeq:5},0)
  assert.equal(f.current(10,{rowSeq:6}).index,12)
  f.result({swapId:id,index:12,rowSeq:6,status:'swapped'},20)
  assert.equal(f.current(22,{rowSeq:5}).index,18)
  assert.equal(f.current(25,{rowSeq:6}).index,12)
  assert.equal(f.current(26,{rowSeq:9}),null)
})
test('Clock carries the rescue only if both caption positions are occupied',()=>{
  const p={...board([]).view(),online:true,warnings:[{w:3}],rescue:{close:true,left:1100,bonus:1000}}
  assert.ok(roomForCaption(p))
  assert.equal(rescueAtClock(p,0),'')
  p.cells='1'+p.cells.slice(1)
  assert.equal(rescueAtClock(p,0),'Gerettet! +1 s')
  assert.equal(rescueAtClock({...p,warnings:[]},0),'')
  assert.equal(rescueAtClock({...p,danger:20},0),'')
  assert.equal(rescueAtClock({...p,out:true},0),'')
  assert.equal(rescueAtClock(p,1100),'')
  p.rescue.bonus=0
  assert.equal(rescueAtClock(p,200),'Gerettet!')
  p.rescue.close=false
  assert.equal(rescueAtClock(p,200),'')
})
test('Dragging the same pair across a lift gives the keyboard chain, attack and rescue window',()=>{
  function play(delay,pointer){
    const b=new Board(4,'royale',99),other=new Board(10,'royale')
    for(let t=-1980;t<=0;t+=STEP){
      if((t+1980)%400===0)b.input({action:'raise'})
      b.tick(t)
    }
    b.input({action:'select',x:4,y:10})
    const events=[]
    for(let t=20;t<=6200;t+=STEP){
      if(t===delay+STEP)b.input({action:'swap',...pointer&&{x:4,y:10,rowSeq:5}},
        (status,i)=>events.push([t,status,i]))
      b.tick(t);other.tick(t);b.sendTo(other,'p0')
    }
    return {events,best:b.best,score:b.score,out:b.out,sent:b.stats.sent,received:other.stats.received,
      grid:b.view().cells,target:other.view().cells}
  }
  for(const t of [820,840,860,880]){
    const keys=play(t,false)
    if(t===860)assert.deepEqual([keys.score,keys.best,keys.received,keys.out],[149,2,6,false])
    assert.deepEqual(play(t,true),keys,'release at '+t+' ms')
  }
})
test('An absolute selection follows lifts once and never targets a lost row or a future row',()=>{
  const b=new Board(10,'training')
  b.input({action:'raise'});run(b,380)
  b.input({action:'select',x:1,y:5,rowSeq:0})
  assert.equal(b.y,4)
  for(const [rowSeq,y] of [[0,0],[2,8],[-1,8],[.5,8],[null,8]]){
    b.input({action:'swap',x:1,y,rowSeq})
    assert.equal(b.pending,null)
    assert.equal(b.y,4)
  }
  b.input({action:'select',x:3,y:9})
  assert.equal(b.y,9)
})
test('A duplicated directional input cannot move twice, even if an older step arrives later',t=>{
  const {peers:[a],advance}=room(t,2)
  a.command('start');advance(3000)
  for(const seq of [2,2,1])a.command('input',{action:'right',seq,round:1})
  advance(STEP)
  assert.equal(a.state.players[0].x,3)
  assert.equal(a.state.players[0].cursorSeq,2)
})
test('Explicit round tags protect cursor, manual lift and release, legacy inputs remain supported',t=>{
  const {peers:[a],advance}=room(t,2)
  a.command('start');advance(3000)
  a.command('input',{action:'raise',held:true,round:0})
  a.command('input',{action:'right',seq:7,round:0})
  advance(STEP)
  assert.equal(a.state.players[0].raising,false)
  assert.equal(a.state.players[0].x,2)
  a.command('input',{action:'raise',held:true})
  a.command('input',{action:'raiseEnd',round:0})
  advance(STEP)
  assert.equal(a.state.players[0].raising,true)
})
for(const offset of [-STEP,0,STEP])test('Time Attack settles a second link at 120000 ms '+offset,t=>{
  const {peers:[a],results,advance}=room(t,1)
  // Hold a known two-link puzzle until the last second. The actual board
  // simulation, round clock and result delivery then run normally.
  const tick=Board.prototype.tick,start=120000-1740+offset
  t.mock.method(Board.prototype,'tick',function(now,...args){
    if(now<start)return 0
    if(now===start){
      this.cells.fill(0)
      this.cells.splice(60,12,3,4,2,0,0,0,1,1,2,1,2,3)
      this.input({action:'swap',x:2,y:11})
    }
    return tick.call(this,now,...args)
  })
  a.command('start')
  advance(3000+120000+STEP)
  assert.equal(a.state.phase,'finished')
  const p=a.state.players[0]
  assert.deepEqual([p.score,p.best,results.length],offset<=0?[110,2,1]:[30,1,1])
})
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
  assert.ok(host.state.players.every(p=>p.level===60&&p.rise>.3&&p.grace===3000))
})
test('A four-tile swap sends junk to another player after a warning',t=>{
  t.mock.method(Math,'random',()=>4/4294967296)
  const {peers:[host],advance}=room(t,3)
  host.command('mode',{mode:'royale'})
  host.command('start')
  advance(3000)
  host.command('input',{action:'swap',x:4,y:8})
  advance(200)
  assert.deepEqual(host.state.players.map(p=>p.incoming),[0,3,0])
  advance(3400)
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
test('Only host can set a fixed public handicap for each participant, including bots',t=>{
  const {peers:[host,guest],advance}=room(t,2)
  host.command('mode',{mode:'royale'})
  host.command('bot',{action:'add',level:1})
  const set=(id,percent)=>host.command('handicap',{id,percent})
  set('0',20);set('1',-15);set('cpu-1',-10)
  set('1',-100);set('1','10');set('other',10)
  guest.command('handicap',{id:'0',percent:-10})
  const values=()=>guest.state.players.map(p=>p.handicap)
  assert.deepEqual(values(),[20,-15,-10])
  host.command('handicap',{reset:true,percent:0})
  assert.deepEqual(values(),[0,0,0])
  set('0',20);set('1',-15)
  host.command('start')
  set('0',-10)
  advance(4400)
  assert.deepEqual(values(),[20,-15,0])
  const [a,b]=guest.state.players
  assert.equal(a.level,b.level)
  assert.equal(a.grace,b.grace)
  assert.ok(Math.abs(a.rise/b.rise-1.2/.85)<.02)
})
test('All five handicaps change only automatic rise, including in an accelerated final',()=>{
  const normal=new Board(123,'royale')
  run(normal,600)
  for(const percent of [-15,-10,0,10,20]){
    const b=new Board(123,'royale',1,1,percent)
    run(b,600)
    assert.ok(Math.abs(b.rise-normal.rise*(1+percent/100))<1e-8)
    b.rise=0;b.input({action:'raise'})
    run(b,100)
    assert.equal(b.rise,100/400)
  }
  assert.equal(speedAt(1,'royale',60000,59980),9)
  assert.equal(speedAt(1,'royale',60000,60000),10)
  assert.equal(speedAt(1,'royale',63000,63000),11)
  assert.equal(speedAt(98,'royale',80000,80000),99)
  assert.equal(speedAt(1,'time',72000,72000,21),3)
})
test('Knockout follows the actual ceiling block, never an announced or waiting attack',()=>{
  const source=board([]),target=board([])
  source.mode=target.mode='royale'
  source.attack(6,2,6,true)
  source.sendTo(target,'a')
  run(target,2500)
  assert.equal(target.view().flights[0].from,'a')
  assert.equal(target.view().flights[0].delay,target.view().flights[0].flight)
  for(let i=2;i<12;i++)target.cells[6*i]=1+i%2
  run(target,800)
  assert.equal(target.view().flights,undefined)
  assert.equal(target.blocks[0].from,'a')
  source.attack(6,1)
  source.sendTo(target,'b')
  run(target,GRACE)
  assert.equal(target.out,true)
  assert.equal(target.view().knockedOutBy,'a')
  const other=board([])
  other.mode='royale'
  other.cells[0]=1
  source.attack(6,1)
  source.sendTo(other,'a')
  run(other,GRACE)
  assert.equal(other.out,true)
  assert.equal(other.view().knockedOutBy,undefined)
})
test('Rival messages distinguish a target change, a quit and the last knockout',()=>{
  const before={mode:'royale',round:2,phase:'running',players:[{id:'a',target:'b'},{id:'b',name:'Max'},{id:'c',name:'Mika'}]}
  const after={...before,players:[{id:'a',target:'c'},{id:'b',name:'Max',out:true,knockedOutBy:'a'},before.players[2]]}
  assert.deepEqual(rivalryNews(before,after,'a'),['Du hast Max ausgeschaltet!','Neues Ziel · Mika'])
  assert.deepEqual(rivalryNews(after,after,'a'),[])
  assert.deepEqual(rivalryNews(undefined,after,'a'),[])
  after.players[1].quit=true
  assert.deepEqual(rivalryNews(before,after,'a'),['Neues Ziel · Mika'])
  const end={...after,phase:'finished',players:[{id:'a'},after.players[1],{id:'c',name:'Mika',out:true,knockedOutBy:'a'}]}
  assert.deepEqual(rivalryNews(after,end,'a'),['Du hast Mika ausgeschaltet!'])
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
  assert.equal(host.state.duelAt,null)
  game.leave(users[3])
  ring(['0','4'])
  assert.equal(host.state.duelAt,100)
  game.leave(users[4])
  assert.ok(host.state.players.every(p=>!p.target))
  assert.deepEqual(host.state.duelIds,['0','4'])
  const end={...host.state,elapsed:820}
  assert.equal(shortFinale(end),'Finale · '+end.players[0].name+' gegen '+end.players[4].name+' · 0,72 s')
  assert.equal(shortFinale({...end,elapsed:5500}),'')
  assert.equal(shortFinale({...end,duelAt:null}),'')
})
test('Practice needs an eliminated participant in a live group, never a spectator or a quitter',()=>{
  const players=[{id:'a',out:true},{id:'b'},{id:'c'}]
  for(const mode of ['time','royale']){
    const state={players,mode,phase:'running'}
    assert.ok(canPractice(state,'a'))
    for(const id of ['b','c','spectator'])assert.ok(!canPractice(state,id))
    for(const patch of [{phase:'finished'},{phase:'waiting'},{mode:'training'},{players:players.slice(0,2)},
      {players:[{id:'a',out:true,quit:true},...players.slice(1)]}])assert.ok(!canPractice({...state,...patch},'a'))
  }
})
test('Local puzzles have a verified chain, no lift or attack, and count only legal swaps',()=>{
  function swap(p,i){
    p.input('swap',{x:i%6,y:Math.floor(i/6)})
    for(let n=0;n<65;n++)p.advance(100)
  }
  for(const [index,solution] of [[56],[62,63],[60,55]].entries()){
    const p=new Practice(index)
    const initial=p.view().cells
    assert.equal(matches(p.board.cells).size,0)
    p.input('raise')
    swap(p,0)
    assert.equal(p.left,3+index)
    assert.equal(p.view().cells,initial)
    assert.equal(p.view().next,'000000')
    for(const i of solution)swap(p,i)
    assert.ok(p.done&&p.solved)
    assert.equal(p.left,3+index-solution.length)
    assert.equal(p.board.attacks.length,0)
    assert.equal(new Practice(index).view().cells,initial)
  }
  const p=new Practice()
  for(let j=0;j<5;j++)swap(p,36)
  assert.ok(p.done&&!p.solved)
  assert.equal(p.left,0)
})
test('Only host configures bots, new guests replace bots, CPU never takes a human award',t=>{
  t.mock.method(Math,'random',()=>.5)
  const {game,peers:[host,guest],users,join,advance,results}=room(t,2)
  host.command('mode',{mode:'royale'})
  guest.command('bot',{action:'fill',level:2})
  host.command('bot',{action:'add',level:3})
  assert.equal(game.status().count,2)
  host.command('bot',{action:'fill',level:1})
  host.command('bot',{action:'add',level:0})
  assert.equal(game.status().count,12)
  host.command('bot',{action:'level',id:'cpu-1',level:2})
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
  assert.equal(cpu.cpuLevel,2)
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
  t.mock.method(Math,'random',()=>4/4294967296)
  const {peers:[host,guest],users,join,advance,results}=room(t,2)
  host.command('mode',{mode:'royale'})
  host.command('start')
  advance(3000)
  host.command('input',{action:'swap',x:4,y:8})
  for(let i=0;i<1800&&!results.length;i++)advance(100)
  assert.ok(host.state.awards.length>=2)
  assert.equal(host.state.players[0].sent,3)
  const {round,awards}=host.state
  let done=false
  results[0].presentationDone.then(()=>done=true)
  const next=(c,step)=>c.command('nextAward',{round,step})
  host.command('skipReport',{round})
  next(guest,0)
  assert.equal(host.state.report.step,0)
  const spectator=join({id:'extra',name:'Extra',avatar:0})
  next(spectator,0)
  assert.equal(host.state.report.step,0)
  advance(Math.ceil(Math.max(0,-host.state.report.elapsed))+host.state.report.unlock+50)
  next(guest,0);next(host,0);next(guest,awards.length)
  assert.equal(host.state.report.step,awards.length)
  guest.emit('close')
  const back=join(users[1])
  assert.equal(back.state.report.step,awards.length)
  advance(back.state.report.unlock-back.state.report.elapsed+50)
  await Promise.resolve()
  assert.equal(done,false)
  next(back,awards.length)
  assert.equal(host.state.report.step,awards.length+1)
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
  run(b,b.motion.duration+hoverMs(1)+4*STEP)
  assert.equal(b.chain,2)
  run(b,STEP)
  assert.equal(b.chain,3)
  assert.equal(b.attacks.length,0)
  run(b,1480)
  assert.deepEqual(b.attacks.map(a=>[a.w,a.h]),[[6,2]])
  assert.equal(b.stats.chains,1)
})
test('A popped gap is locked until the last panel, then accepts a swap before the fall',()=>{
  const b=board([[0,5,0,0,0,0],[4,1,1,1,2,3]])
  b.resolve()
  run(b,popAt(b.motion,1))
  b.input({action:'swap',x:0,y:11})
  run(b,STEP)
  assert.equal(b.cells[67],0)
  assert.equal(b.stats.swaps,0)
  run(b,b.motion.left)
  b.input({action:'swap',x:0,y:11})
  run(b,STEP+SWAP)
  assert.equal(b.motion.kind,'hover')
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
    for(let t=0;t<=1660;t+=STEP){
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
test('Held raise carries across rows, finishes the started row and keeps a tap to advance one row',()=>{
  const b=board([])
  b.input({action:'raise',held:true})
  run(b,900)
  b.input({action:'raiseEnd'})
  const rise=b.rise
  assert.ok(Math.abs(rise-140/380)<.001)
  assert.equal(b.y,4)
  run(b,600)
  assert.equal(b.rise,0)
  assert.equal(b.y,3)
  b.input({action:'raise',held:true})
  b.input({action:'raiseEnd'})
  run(b,380)
  assert.equal(b.rise,0)
  assert.equal(b.y,2)
})
test('Every level allows three seconds at the ceiling and training never times out',()=>{
  for(const mode of ['time','endless','royale','training']){
    for(const level of [0,1,2]){
      const b=new Board(42,mode,99,level)
      b.cells[0]=1
      assert.equal(b.view().grace,3000)
      run(b,3000-STEP)
      assert.equal(b.out,false)
      assert.equal(b.danger,mode==='training'?0:3000-STEP)
      run(b,STEP)
      assert.equal(b.out,mode!=='training')
    }
  }
})
test('The game profile determines stop time, colours and pop speed independently of rise',()=>{
  for(const level of [0,1,2]){
    for(const mode of ['time','royale']){
      const b=new Board(42,mode,99,level)
      assert.equal(b.cells.includes(9),level===2)
    }
    for(const speed of [1,99]){
      const b=new Board(42,'endless',speed,level)
      b.cells.fill(0);b.cells.fill(1,68)
      b.resolve()
      assert.equal(b.freeze,[2000,1500,1000][level])
      assert.equal(b.motion.duration,[1920,1600,1280][level])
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
  assert.equal(attackDelay(3),3180)
  assert.equal(attackDelay(6),3160)
  const b=board([[6,6,6,0,0,0],[1,1,1,0,0,0]])
  b.blocks.push({i:60,w:3,h:1,type:6})
  b.resolve()
  const m=b.motion
  run(b,popAt(m,3))
  assert.equal(m.revealed,'')
  run(b,m.interval*3-STEP)
  assert.equal(m.revealed,'')
  run(b,STEP)
  assert.equal(m.revealed.length,1)
  assert.equal(b.blocks.length,1)
  run(b,m.interval*2)
  assert.equal(m.revealed,b.cells.slice(60,63).reverse().join(''))
  assert.equal(b.blocks.length,0)
})
test('Seven personal MIDI tracks rotate without repeats across rounds, pauses and lobby visits',()=>{
  for(const random of [()=>0,()=>.999]){
    const list=playlist(random)
    let last
    for(let i=0;i<5;i++){
      const titles=new Set()
      for(let j=0;j<7;j++){
        const preview=list.prepare(),round=7*i+j+1
        assert.equal(list.prepare(),preview)
        const song=list.start(round)
        assert.equal(song,preview)
        assert.notEqual(song,last)
        assert.equal(list.start(round),song)
        last=song;titles.add(song.id)
      }
      assert.equal(titles.size,7)
    }
    list.select('lakitu-s-stage')
    for(const i of [36,37])assert.equal(list.start(i).id,'lakitu-s-stage')
    list.select('random')
    assert.notEqual(list.start(38).id,'lakitu-s-stage')
  }
})
function roomNodes(){
  const param=()=>({setTargetAtTime(){},linearRampToValueAtTime(){}})
  return {
    createBiquadFilter:()=>({connect(){},frequency:param(),Q:{}}),
    createConvolver:()=>({connect(){}}),
    createDelay:()=>({connect(){},delayTime:param()}),
    createStereoPanner:()=>({connect(){},pan:{setValueAtTime(){},linearRampToValueAtTime(){}}})
  }
}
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
  const ctx={...roomNodes(),sampleRate:100,currentTime:0,createBuffer:()=>({getChannelData:()=>new Float32Array(100)}),
    createGain:()=>({connect(){},gain:{cancelScheduledValues(){},setTargetAtTime(v){if(v===0)muted=true},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}}}),
    createBufferSource:()=>({connect(){},playbackRate:{setValueAtTime(){},exponentialRampToValueAtTime(){}},start(t){starts.push(t)},stop(){}})}
  const music=createMusic(ctx)
  music(b.view())
  ctx.currentTime=.25;music(b.view())
  b.cells[6]=1
  ctx.currentTime=.58;music(b.view())
  assert.ok(starts.length>3)
  // The actual MIDI can have rests. Check the beat interval directly.
  const score=remixScore(ctx,remixes[0])
  const normal=score.step(0)
  assert.ok(score.step(normal,{urgent:true})<normal)
  music(null)
  assert.equal(muted,true)
})
test('Music layers respond to tempo, chains, a duel and a single rescue cue per escape',()=>{
  const b=board([]).view(),notes=[]
  const ctx={...roomNodes(),sampleRate:100,currentTime:0,createBuffer:(_,n)=>({getChannelData:()=>new Float32Array(n)}),
    createGain:()=>({connect(){},gain:{setTargetAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}}}),
    createBufferSource:()=>({connect(){},playbackRate:{setValueAtTime(){},exponentialRampToValueAtTime(){}},start(t){notes.push([this.playbackRate.value,t])},stop(){}})}
  const phrase=(changes,finale=false)=>{
    notes.length=0
    createMusic(ctx,remixes.find(s=>s.id==='lunge-fish-s-stage'))({...b,...changes},finale)
    return notes.slice()
  }
  const base=phrase({})
  assert.equal(phrase({level:35}).length,base.length+2)
  const chain=phrase({chain:2})
  assert.ok(chain.length>base.length)
  assert.ok(phrase({chain:5}).length>chain.length)
  assert.notDeepEqual(phrase({},true),phrase({level:35}))
  const music=createMusic(ctx)
  notes.length=0
  music({...b,danger:600})
  assert.ok(notes.some(([rate,t])=>rate<.4&&t===.103))
  const safe={...b,rescue:{id:1,close:true}}
  notes.length=0
  ctx.currentTime=.12
  music(safe)
  assert.equal(notes.length,4)
  music(safe)
  assert.equal(notes.length,4)
})
test('Two setups combine on simultaneous landing, staggered follow-ups join the running chain',()=>{
  for(const stagger of [false,true]){
    const b=board([[3,0,0,0,0,4],[1,0,0,0,0,2],[1,0,0,0,0,2],
      stagger?[1,3,3,4,2,4]:[1,3,3,4,4,2]])
    b.mode='royale'
    b.resolve()
    if(stagger)b.input({action:'swap',x:4,y:11})
    run(b,4400)
    assert.equal(b.best,stagger?3:2)
    assert.equal(b.stats.chains,1)
    assert.deepEqual(b.attacks.filter(a=>a.w===6).map(a=>a.h),[stagger?2:1])
  }
})
test('Normal allows a late setup 600 ms into a three-panel clear',()=>{
  const b=board([[4,5,2,0,0,0],[1,1,1,2,3,2]])
  b.resolve()
  assert.equal(b.motion.duration,1440)
  run(b,600)
  assert.deepEqual(b.cells.slice(66,69),[1,1,1])
  b.input({action:'swap',x:4,y:11})
  run(b,STEP+SWAP)
  assert.equal(b.motion.kind,'pop')
  run(b,1000)
  assert.equal(b.best,2)
  assert.equal(b.score,110)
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
  tick(first,1700)
  assert.deepEqual(first.view().warnings,[{w:6,h:1,type:6,chain:true,building:true}])
  assert.equal(first.incoming.length,0)
  tick(next,1700)
  assert.deepEqual(next.view().warnings,[{w:6,h:2,type:6,chain:true,building:true}])
  assert.equal(b.stats.sent,0)
  assert.equal(next.stats.received,0)
  tick(next,1480)
  assert.equal(b.chain,0)
  assert.equal(next.view().warnings.length,1)
  assert.equal(next.view().warnings[0].building,false)
  assert.ok(next.view().arrival>0)
  assert.equal(b.stats.sent,12)
  tick(next,1660)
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
  assert.deepEqual(target.view().warnings.map(a=>a.w),[3])
  tick(160)
  assert.deepEqual(target.view().warnings.map(a=>a.w),[3,4])
  assert.equal(target.incoming.length,0)
  tick(b.motion.left)
  assert.equal(target.incoming.length,2)
  assert.equal(target.stats.received,0)
  target.animate('hover',[],1000)
  tick(1000)
  assert.equal(target.stats.received,0)
  tick(STEP)
  assert.equal(target.stats.received,3)
  assert.ok(target.view().arrival>=240)
  tick(600)
  assert.equal(target.stats.received,7)
  assert.equal(target.incoming.length,0)
})
test('PAL clear frames for each difficulty, VS adjustment and garbage cadence',()=>{
  assert.deepEqual([3,4,5,6].map(n=>popTiming(n,1).duration),[1440,1600,1760,1920])
  for(const [level,[flash,first,interval]] of [[44,69,9],[36,56,8],[28,43,7]].entries()){
    for(let n=3;n<=72;n++){
      const timing=popTiming(n,level,0)
      assert.equal(popAt(timing,0),flash*STEP)
      assert.equal(popAt(timing,1),first*STEP)
      assert.equal(timing.duration,(first+(n-1)*interval)*STEP)
      assert.equal(popAt(timing,n),timing.duration)
      assert.equal(popTiming(n,level,0,'royale').duration,timing.duration+(level===1?40:0))
      assert.equal(popTiming(n,level,6).duration,timing.duration+8*interval*STEP)
    }
  }
})
test('PAL solo quotas count surplus panels and change at the later speed bands',()=>{
  for(const [level,quota] of [[1,9],[2,12],[7,14],[10,16],[11,24],[16,22],[17,20],
    [18,18],[19,16],[21,36],[31,39],[41,45],[70,45]]){
    assert.equal(speedAt(level,'endless',0,0,quota-1),level)
    assert.equal(speedAt(level,'endless',0,0,quota),level+1)
  }
  assert.equal(speedAt(1,'time',0,0,33),4)
})
test('PAL stop profiles distinguish duel, solo, danger tiers and overlap',()=>{
  for(const [mode,high,combos,links] of [
    ['endless',false,[75,175,200,250,375],[187,237,287,337]],
    ['endless',true,[350,350,450,550,650],[350,450,550,650]],
    ['royale',false,[38,78,88,108,158],[76,86,96,106]],
    ['royale',true,[77,77,87,97,107],[116,126,136,156]]
  ]){
    assert.deepEqual([4,8,9,11,16].map(n=>stopBonus(n,1,1,high,mode)/STEP),combos)
    assert.deepEqual([2,3,4,5].map(n=>stopBonus(3,n,1,high,mode)/STEP),links)
  }
  const b=board([[1,1,1,1,1,0]])
  b.mode='time'
  b.freeze=1100
  b.resolve()
  assert.deepEqual([b.freeze,b.bonus,b.stats.stopTime],[2000,900,900])
})
test('PAL duel renews the attack on each link and keeps a single final rectangle',()=>{
  for(const depth of [2,3]){
    const b=board(['000002','219509','354412','943529','245449',depth===2?'973232':'953232'].map(s=>Array.from(s,Number)))
    b.mode='royale'
    const target=board([[1,2,3,4,5,1]])
    b.input({action:'swap',x:1,y:10})
    const starts=[],arrivals=[]
    for(let frame=0;frame<400;frame++){
      const prev=b.serial,before=target.stats.received
      b.tick(frame*STEP);target.tick(frame*STEP);b.sendTo(target,'a')
      if(b.serial!==prev)starts.push(frame)
      if(target.stats.received!==before)arrivals.push(frame)
    }
    assert.deepEqual(starts,[4,89,174].slice(0,depth))
    assert.deepEqual(arrivals,[depth===2?245:331])
    assert.deepEqual(target.blocks.map(a=>[a.w,a.h,a.from]),[[6,depth-1,'a']])
  }
})
test('PAL shock links keep the growing chain ahead of both separate metal bars',()=>{
  const b=board(['000002','219509','357712','973529','275779','953232'].map(s=>Array.from(s,Number)))
  b.mode='royale'
  const target=board([[1,2,3,4,5,1]])
  b.input({action:'swap',x:1,y:10})
  const drops=[]
  for(let frame=0;frame<400;frame++){
    const count=target.blocks.length
    b.tick(frame*STEP);target.tick(frame*STEP);b.sendTo(target,'a')
    if(target.blocks.length>count){
      const {type,h}=target.blocks.at(-1)
      drops.push([frame,type,h])
    }
  }
  assert.deepEqual(drops,[[331,6,2],[342,8,1],[351,8,1]])
  assert.equal(b.stats.sent,24)
})
test('PAL garbage deadlines start at recognition even when a large combo is still popping',()=>{
  for(const [count,expected] of [
    [4,[158]],[8,[157,169]],[15,[156,168,179,189]],
    [20,[155,167,178,188,197,205]],[27,[155,167,178,188,197,205,212,218]]
  ]){
    const b=board([]),target=board([[1,2,3,4,5,1]])
    b.mode='royale'
    b.cells.fill(1,72-count)
    if(count===8){b.cells.fill(0);b.cells.fill(1,60,64);b.cells.fill(2,66,70)}
    b.resolve();b.sendTo(target,'a')
    const frames=[]
    for(let i=1;i<=280;i++){
      const prev=target.stats.received
      b.tick(i*STEP);target.tick(i*STEP);b.sendTo(target,'a')
      if(prev!==target.stats.received)frames.push(i)
    }
    assert.deepEqual(frames,expected)
    assert.equal(b.stats.sent,target.stats.received)
  }
})
test('Both columns above a sideways gap fall on frame 12 and land on frame 13',()=>{
  const b=board(['003000','004000','002000','003320'].map(s=>Array.from(s,Number)))
  b.input({action:'swap',x:2,y:9})
  run(b,12*STEP)
  assert.equal(b.cells[50],3)
  assert.equal(b.cells[57],4)
  run(b,STEP)
  assert.deepEqual(b.motion.indices,[63,56])
  assert.equal(b.motion.kind,'fall')
  run(b,STEP)
  assert.equal(b.motion.kind,'land')
  run(b,STEP)
  assert.equal(b.motion,null)
  assert.ok(b.view().impact.left>0)
  assert.equal(b.tags.size,0)
})
test('Held duel rise takes 20 frames and completes only the started row unless cancelled',()=>{
  for(const frames of [9,20,29]){
    for(const cancel of [true,false]){
      const b=board([])
      b.mode='royale'
      b.input({action:'raise',held:true})
      run(b,frames*STEP)
      assert.equal(b.rowSeq,Math.floor(frames/20))
      b.input({action:'raiseEnd',held:!cancel})
      run(b,500)
      assert.equal(b.rowSeq,cancel?Math.floor(frames/20):Math.ceil(frames/20))
    }
  }
})
test('Garbage sweep and impact cues keep their beats across repeated snapshots',()=>{
  const b=board([[6,6,6,0,0,0],[1,1,1,0,0,0]])
  b.blocks.push({i:60,w:3,h:1,type:6})
  b.resolve()
  const notes=[],played=new Map()
  for(let t=0;t<=3000;t+=STEP){
    for(let n=0;n<2;n++)popSounds(played,b.motions,0,(hz,delay,duration,volume)=>{
      if(volume===.065||volume===.035)notes.push(t+1000*delay)
    },b.impact)
    b.tick(t)
  }
  assert.deepEqual(notes,[1920,2080,2240,2440])
})
test('PAL three-link replay keeps the recognition, removal and gravity frames at each link',()=>{
  // The sixth ordinary colour is 9 in Panel Panic. 6 is reserved for junk.
  for(const [level,links,release,falls] of [
    [1,[4,87,170],[76,159,242],[85,168,251,252,253]],
    [2,[4,69,134],[61,126,191],[67,132,197,198,199]]
  ]){
    const b=board(['000002','219509','354412','943529','245449','953232'].map(s=>Array.from(s,Number)))
    b.gameLevel=level
    b.input({action:'swap',x:1,y:10})
    const starts=[],ends=[],drops=[]
    for(let frame=0;frame<260;frame++){
      const prev=b.motion?.kind,serial=b.serial
      b.tick(frame*STEP)
      if(b.serial!==serial)starts.push(frame)
      if(prev==='pop'&&b.motion?.kind!=='pop')ends.push(frame)
      if(b.motion?.kind==='fall')drops.push(frame)
    }
    assert.deepEqual(starts,links)
    assert.deepEqual(ends,release)
    assert.deepEqual(drops,falls)
    assert.equal(b.best,3)
  }
})
test('Simultaneous runs, L, T and cross combos count every intersection once',()=>{
  for(const [rows,total] of [
    [['111234','222451'],6], [['100000','100000','111000'],5],
    [['111000','010000','010000'],5], [['212000','111000','313000'],5],
    [['111111'],6], [['111111','222222'],12]
  ]){
    const b=board(rows.map(s=>Array.from(s,Number)))
    assert.equal(matches(b.cells).size,total)
  }
  const b=board([[1,1,1,3,4,5],[2,2,2,4,5,1]])
  b.resolve()
  assert.equal(b.stats.combos,1)
  assert.deepEqual(matchBadges(b.motion),['6'])
  assert.deepEqual(matchBadges({...b.motion,chain:3}),['6','×3'])
  assert.deepEqual(matchBadges({count:3,chain:2}),['×2'])
  assert.deepEqual(matchBadges({count:3,chain:1}),[])
})
test('Audio cues separate combo, chain and individual pops without replay on duplicate views',()=>{
  const timing=popTiming(4,1),played=new Map(),notes=[]
  const m={...timing,kind:'pop',chain:2,serial:1,count:4,left:timing.duration}
  const hear=t=>{
    m.left=timing.duration-t
    for(let i=0;i<2;i++)popSounds(played,[m],0,(hz,delay,duration,volume,end)=>notes.push([t+delay*1000,hz,end,volume]))
  }
  hear(0)
  assert.equal(notes.length,3)
  assert.ok(notes[0][1]>notes[0][2]&&notes[1][1]<notes[1][2])
  for(let t=20;t<timing.duration;t+=20)hear(t)
  const hits=notes.filter(n=>n[3]===.12)
  assert.deepEqual(hits.map(n=>n[0]),[1120,1280,1440,1600])
  assert.ok(hits.every((n,i)=>!i||n[1]>hits[i-1][1]))
  popSounds(played,[],0,()=>assert.fail())
  assert.equal(played.size,0)
  hear(1000)
  assert.equal(notes.length,8)
})
test('A setup begun 1.56 seconds after the match can still catch the landing on Normal',()=>{
  const b=board([[4,5,2,0,0,0],[1,1,1,2,3,2]])
  b.resolve()
  run(b,1560)
  assert.equal(b.motion.kind,'hover')
  b.input({action:'swap',x:4,y:11})
  run(b,100)
  assert.equal(b.best,2)
  assert.equal(b.score,110)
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
    host.command('bot',{action:'fill',level:2})
    const names=new Map(host.state.players.map(p=>[p.id,p.name]))
    assert.equal(names.size,12)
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
    // Each room draws its own aliases. Verify them within the match, then compare play by ID.
    for(const p of players)assert.equal(p.name,names.get(p.id))
    return {elapsed,players:players.map(({name,...player})=>player),places,awards}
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
  step(199,[0,4,12])
  step(200,[0,5,12])
  step(220,[0,5,12])
  assert.deepEqual(events,['connected','up','a','raise','up','up'])
  update(225,[],'play')
  assert.deepEqual(events.slice(-4),['cancel up','cancel a','cancel raise','lost'])
  step(230,[])
  step(235,[1,5,15],'paused')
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
