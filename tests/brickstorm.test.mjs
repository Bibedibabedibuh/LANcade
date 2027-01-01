import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {padActions} from '../app/public/brickstorm/gamepad.js'
import {Board,collapse} from '../app/games/brickstorm/board.mjs'
import {CORE,powers,TRAIL_MS,CLEAR_MS,PERFECT_FX_MS,COMBO_FX_MS,COUNTER_FX_MS,LAND_MS,LOCK_MS,shapes} from '../app/public/brickstorm/pieces.js'
import {Match,defaults,configure} from '../app/games/brickstorm/match.mjs'
import {createGame} from '../app/games/brickstorm/index.mjs'
import {PartySeries} from '../app/series.mjs'
import {standings,awardRound,closestDuel} from '../app/public/brickstorm/standings.js'

const roster=Array.from({length:12},(_,i)=>({id:'p'+i,team:i%2,name:'User '+i}))
function match(n=2,options={}){
  const m=new Match(roster.slice(0,n),{...defaults,...options})
  m.elapsed=0
  return m
}
function advance(m,ms){
  for(let i=0;i<ms;i+=40)m.step(40)
}
function use(m,item,index=0){
  const p=m.players[index]
  p.board.inventory[0]=item
  m.input(p,'slot1')
}
test('10×20, deterministic sequence, optional pieces and hold once per placement',()=>{
  const b=new Board(defaults,53),other=new Board(defaults,53)
  assert.equal(b.grid.length,200)
  assert.equal(b.view().next.length,5)
  const first=b.type
  b.input('hold');b.input('hold')
  assert.equal(b.hold,first)
  other.input('hold')
  for(let i=0;i<80;i++){
    assert.deepEqual(b.view().next,other.view().next)
    assert.ok(b.type<=7)
    b.input('drop');other.input('drop')
    b.grid.fill(0);other.grid.fill(0)
  }
  b.input('hold')
  assert.equal(b.type,first)
  const extended=new Board({...defaults,extra:true},12)
  assert.ok([extended.type,...extended.queue].some(n=>n>7))
})
test('500 ms lock, only 15 successful extensions, no delay on hard drop',()=>{
  const b=new Board(defaults,17)
  b.spawn(2)
  while(b.fits(0,1))b.input('down')
  for(let i=0;i<15;i++){
    b.tick(499,0)
    assert.equal(b.view().lock,499)
    b.input(i===0?'up':i%2?'left':'right')
    assert.equal(b.lock,0)
    assert.equal(b.resets,i+1)
  }
  b.tick(499,0)
  b.input('right')
  assert.equal(b.lock,499)
  assert.equal(b.pieces,0)
  b.tick(1,0)
  assert.equal(b.pieces,1)
  assert.equal(b.resets,0)
  b.input('drop')
  assert.equal(b.pieces,2)
})
test('blocked moves do not extend, only a new lowest row renews the move budget',()=>{
  for(const manual of [true,false]){
    const b=new Board({...defaults,speed:1},17)
    b.spawn(2)
    b.grid.fill(3,190,198)
    while(b.fits(0,1))b.input('down')
    while(b.x)b.input('left')
    b.tick(130,0)
    b.input('left')
    assert.equal(b.lock,130)
    assert.equal(b.resets,4)
    while(b.x<8)b.input('right')
    assert.equal(b.resets,12)
    if(manual)b.input('down')
    else b.tick(780,0)
    assert.equal(b.y,18)
    assert.equal(b.resets,0)
    assert.equal(b.lock,manual?0:10)
    b.input('up')
    assert.equal(b.resets,1)
    b.garbage(1,true)
    assert.equal(b.y,17)
    b.grid.fill(0,190)
    b.floor=0
    b.input('down')
    assert.equal(b.resets,1)
  }
})
test('gamepad uses deliberate drop buttons, stick dead zone and all power slots',()=>{
  const actions=(pressed,axes=[],prior=[])=>[...padActions({
    buttons:Array.from({length:16},(_,i)=>({pressed:pressed.includes(i)})),axes
  },new Set(prior))]
  assert.deepEqual(actions([],[-.2,-1]),[])
  assert.deepEqual(actions([],[-.7,.8]),['left','down'])
  assert.deepEqual(actions([],[.45,0],['right']),['right'])
  assert.deepEqual(actions([14,15]),[])
  assert.deepEqual(actions([6,12]),['drop'])
  assert.deepEqual(actions([0,1,2,3,4,5,7,8,13,15]),['up','ccw','hold','target','slot1','slot2','slot3','ranks','right','down'])
})
test('custom pad actions replace defaults and leave menu navigation intact',()=>{
  const pad={buttons:Array.from({length:16},(_,i)=>({pressed:i===0})),axes:[0,0,-.8,0]}
  const custom={hold:[0],up:[2],target:[36],drop:[10,39]}
  assert.deepEqual([...padActions(pad,new Set(),false,custom)],['hold','target'])
  assert.deepEqual([...padActions(pad,new Set(),true,custom)],['up'])
  pad.buttons[0].pressed=false
  pad.axes=[0,0,0,.9]
  assert.deepEqual([...padActions(pad,new Set(),false,custom)],['drop'])
})
test('one magic square every 10–15 fresh pieces, same sequence, no starting or passive rewards',()=>{
  const b=new Board(defaults,52),other=new Board(defaults,52)
  const classic=new Board({...defaults,rules:'classic'},52)
  const battle=new Board({...defaults,rules:'battle'},52)
  let last=0
  const intervals=new Set()
  for(let n=1;n<=400;n++){
    assert.equal(b.type,classic.type)
    assert.equal(b.core,other.core)
    assert.equal(b.untilCore,other.untilCore)
    assert.equal(classic.core,-1)
    assert.equal(battle.core,-1)
    if(b.core>=0){
      assert.ok(b.core<b.shape.cells.length)
      assert.ok(n-last>=10&&n-last<=15)
      intervals.add(n-last)
      last=n
    }
    const preview=b.view()
    b.input('drop')
    assert.equal(b.grid.filter(v=>v&CORE).length,Number(last===n))
    assert.ok(b.inventory.every(v=>v===null))
    if(preview.untilCore===1)assert.equal(preview.nextCore,b.core)
    b.grid.fill(0)
    for(const board of [other,classic,battle])board.spawn()
  }
  assert.equal(intervals.size,6)
  for(let i=0;i<8;i++){b.grid.fill(2,190);b.resolve()}
  assert.ok(b.inventory.every(v=>v===null))
})
test('core stays with one cell through mutation, hold and rotation, and pays only when removed',()=>{
  const b=new Board(defaults,135)
  while(b.untilCore>1)b.spawn()
  b.queue[0]=8
  const next=b.view().nextCore
  b.spawn()
  assert.equal(b.core,next)
  b.input('hold')
  assert.equal(b.view().holdCore,next)
  assert.equal(b.core,-1)
  b.input('drop')
  b.grid.fill(0)
  const left=b.untilCore
  b.input('hold')
  assert.equal(b.untilCore,left)
  assert.equal(b.core,next)
  b.input('up')
  const [x,y]=b.shape.cells[next]
  const offset=(b.ghost+y)*10+b.x+x
  b.input('drop')
  const wire=Buffer.from(b.view().grid,'base64')
  assert.equal(wire.length,200)
  assert.equal(wire[offset],8|CORE)
  assert.ok(b.inventory.every(v=>v===null))
  const start=offset-offset%10
  for(let i=start;i<start+10;i++)b.grid[i]||=1
  b.resolve()
  assert.ok(b.inventory[0])
  assert.deepEqual(b.pickup.items,[b.inventory[0]])
  assert.deepEqual(b.pickup.cells,[offset])
  assert.deepEqual(b.pickup.slots,[0])
  b.resolve()
  assert.equal(b.inventory[1],null)
})
test('a clear keeps the old tiles for painting only, even across separated rows',()=>{
  const b=new Board(defaults,14)
  b.grid.fill(3,160,170)
  b.grid.fill(4,180,190)
  b.grid[170]=5
  b.grid[193]=2
  b.grid[150]=7
  b.resolve()
  const {flash}=b.view()
  assert.deepEqual(flash.rows,[16,18])
  assert.equal(flash.time,CLEAR_MS)
  assert.deepEqual([...Buffer.from(flash.tiles,'base64')],[...Array(10).fill(3),...Array(10).fill(4)])
  assert.deepEqual([b.lines,b.grid[170],b.grid[180],b.grid[193]],[2,7,5,2])
  b.input('left')
  assert.equal(b.view().flash.tiles,flash.tiles)
  b.input('drop')
  assert.equal(b.pieces,1,'no waiting for animation')
  assert.equal(b.view().flash.tiles,undefined,'never move a later piece with the previous stack')
  b.tick(CLEAR_MS,CLEAR_MS)
  assert.equal(b.view().flash,null)
})
test('chain reactions pay per core and a full inventory is preserved',()=>{
  const b=new Board({...defaults,chain:true},12)
  b.grid.fill(1,190)
  for(let x=0;x<10;x++)b.grid[180+x-10*(x%2)]=2
  b.grid[190]|=CORE
  b.grid[171]|=CORE
  b.resolve()
  assert.equal(b.flash.waves,2)
  assert.deepEqual(b.view().flash.cascades,[[19]])
  assert.deepEqual([...Buffer.from(b.view().flash.tiles,'base64')],[...Array(10).fill(1),...Array(10).fill(2)])
  assert.deepEqual(b.pickup.cells,[171,190])
  assert.equal(b.flash.magic,true)
  assert.deepEqual(b.pickup.slots,[0,1])
  const first=b.pickup.n
  assert.equal(b.inventory.filter(Boolean).length,2)
  b.inventory[2]='Schild'
  const full=b.inventory.slice()
  b.grid.fill(1,190)
  b.grid[190]|=CORE
  b.resolve()
  assert.deepEqual(b.inventory,full)
  assert.deepEqual(b.pickup.items,[])
  assert.deepEqual(b.pickup.slots,[])
  assert.deepEqual(b.pickup.cells,[190])
  assert.equal(b.pickup.n,first+1)
})
test('moving and trading cores gives no reward, destruction pays once even after rewind',()=>{
  const m=match(),[p,q]=m.players
  const a=p.board,b=q.board
  a.spawn(2,0)
  a.input('drop')
  a.transform('Reinigung')
  a.transform('Magnet')
  assert.ok(a.grid[180]&CORE)
  assert.ok(a.inventory.every(v=>v===null))
  a.remember(40);a.remember(5080)
  m.impact(p,q,'Tausch')
  a.rewind()
  assert.ok(!a.grid.some(v=>v&CORE))
  assert.ok(b.grid[180]&CORE)
  b.remember(40);b.remember(5080)
  b.rewind()
  assert.ok(b.grid[180]&CORE)
  b.transform('Laser',0)
  assert.ok(b.inventory[0])
  assert.deepEqual(b.pickup.cells,[180])
  b.rewind()
  assert.equal(b.grid[180],2)
  b.transform('Dynamit')
  assert.equal(b.inventory[1],null)
})
test('only destroyed cores emit a pickup, using the actual free slot and original cell',()=>{
  const b=new Board(defaults,34)
  b.inventory=['Schild',null,'Bombe']
  b.spawn(2,0)
  b.input('drop')
  b.spawn(2,1)
  b.input('drop')
  assert.equal(b.pickup,undefined)
  b.transform('Laser',4)
  assert.deepEqual(b.pickup.cells,[184])
  assert.deepEqual(b.pickup.slots,[1])
  assert.equal(b.pickup.items[0],b.inventory[1])
  b.tick(1600,1600)
  assert.equal(b.pickup,null)
  b.anchor=true
  b.grid[24]=CORE|3
  b.rescue()
  assert.deepEqual(b.pickup.cells,[24])
  assert.deepEqual(b.pickup.slots,[])
})
test('wall rotation, shadow, line score, combo and reset',()=>{
  const b=new Board(defaults,10)
  b.spawn(1)
  for(let i=0;i<9;i++)b.input('left')
  b.input('up')
  assert.equal(b.shape.h,4)
  assert.equal(b.ghost,16)
  assert.ok(b.fits())
  for(let i=0;i<2;i++){
    b.spawn(2)
    b.grid.fill(3,180)
    for(const j of [184,185,194,195])b.grid[j]=0
    b.input('drop')
  }
  assert.equal(b.combo,2);assert.equal(b.lines,4)
  assert.ok(b.score>1200)
  b.input('drop')
  assert.equal(b.combo,0)
})
test('chain gravity resolves a second wave only when enabled',()=>{
  const grid=new Uint8Array(200)
  grid.fill(1,190)
  for(let x=0;x<10;x++)grid[180+x-10*(x%2)]=2
  assert.deepEqual(collapse(grid.slice(),false),[[19]])
  assert.deepEqual(collapse(grid,true),[[19],[19]])
  assert.ok(!grid.some(Boolean))
})
test('battle attacks, multiplier, hit cooldown, classic has no attacks',()=>{
  for(const rules of ['battle','classic']){
    const m=match(2,{rules,strength:2}),[a,b]=m.players
    assert.ok(a.board.inventory.every(v=>v===null))
    a.board.attack=2
    m.step(40)
    const blocks=()=>b.board.grid.filter(n=>n===13).length
    assert.equal(blocks(),0)
    assert.equal(b.board.incoming?.rows??0,rules==='classic'?0:4)
    a.board.attack=1
    m.step(40)
    for(let i=0;i<74;i++)m.step(40)
    assert.equal(blocks(),rules==='classic'?0:36)
    for(let i=0;i<75;i++)m.step(40)
    a.board.attack=1;m.step(40)
    for(let i=0;i<75;i++)m.step(40)
    assert.equal(blocks(),rules==='classic'?0:54)
  }
})
test('bomb radius 3, loose radius 6, left alignment and magnetic gravity',()=>{
  const m=match(),b=m.players[0].board
  b.spawn(2)
  b.grid[125]=1
  b.grid[128]=2
  b.grid[129]=3
  b.grid[80]=4
  use(m,'Bombe')
  assert.deepEqual(b.blast,{x:5,y:12,time:420})
  assert.equal(b.grid[125],0);assert.equal(b.grid[128],0)
  assert.equal(b.grid[199],3);assert.equal(b.grid[80],4)
  use(m,'Reinigung')
  assert.equal(b.grid[190],3)
  use(m,'Magnet')
  assert.equal(b.grid[180],4)
})
test('shield, garbage and blocked attacks preserve the unspent slot',()=>{
  const m=match(),[a,b]=m.players
  use(m,'Schild',1);use(m,'Müll')
  assert.equal(b.board.effects.Schild,undefined)
  assert.equal(b.board.effects.Schutz,3000)
  use(m,'Müll')
  assert.equal(a.board.inventory[0],'Müll')
  assert.ok(!b.board.grid.some(Boolean))
  for(let i=0;i<75;i++)m.step(40)
  m.input(a,'slot1')
  assert.equal(a.board.inventory[0],null)
  assert.equal(b.board.incoming.rows,2)
  for(let i=0;i<75;i++)m.step(40)
  assert.equal(b.board.grid.filter(Boolean).length,18)
})
test('swap keeps personal score, boulder overrides next piece',()=>{
  const m=match(),[a,b]=m.players
  a.board.grid[190]=3;a.board.score=88
  use(m,'Tausch')
  advance(m,1200)
  assert.equal(b.board.grid[190],3);assert.equal(a.board.score,88)
  for(let i=0;i<75;i++)m.step(40)
  use(m,'Brocken')
  advance(m,1200)
  assert.equal(b.board.view().next[0],12)
  m.input(b,'drop')
  assert.equal(b.board.type,12)
})
test('timed effects affect input and expire',()=>{
  for(const item of ['Turbo','Spiegel','Frost','Nebel']){
    const m=match(),p=m.players[1],b=p.board,x=b.x
    use(m,item)
  advance(m,1200)
    assert.ok(b.effects[item])
    m.input(p,'left')
    assert.equal(b.x,x+(item==='Frost'?0:item==='Spiegel'?1:-1))
    for(let i=0;i<10;i++)m.step(40)
    assert.equal(b.y,item==='Turbo'?3:item==='Frost'?1:2)
    for(let i=0;i<180;i++)m.step(40)
    assert.equal(b.effects[item],undefined)
  }
})
test('manual targeting excludes allies and switches after elimination',()=>{
  const m=match(4,{goal:'team'}),[a,b,c,d]=m.players
  assert.equal(a.target,b)
  m.input(a,'target',c.id)
  assert.notEqual(a.target,c)
  m.input(a,'target',d.id)
  assert.equal(a.target,d);assert.equal(a.manual,true)
  d.board.out=true;m.step(40)
  assert.equal(a.target,b);assert.equal(a.manual,false)
  b.board.out=true;m.step(40)
  assert.deepEqual(m.places,[[a.id,c.id],[b.id,d.id]])
})
test('score ties, first to two and only one party award',()=>{
  const m=match(3,{goal:'score',wins:2}),[a,b,c]=m.players
  for(let round=1;round<=2;round++){
    a.board.score=b.board.score=2000
    c.board.out=true
    m.step(40)
    assert.equal(m.phase,'running')
    m.elapsed=180000;m.step(40)
    if(round===1){assert.equal(m.phase,'break');m.step(5000);m.elapsed=0}
  }
  assert.equal(m.phase,'finished')
  assert.deepEqual(m.places[0],[a.id,b.id]);assert.equal(m.places[2][0],c.id)
  const session=new PartySeries(['brickstorm','brickstorm'],new Set(['brickstorm']),a.id)
  for(const p of m.players)session.choose(p,0)
  session.start(new Set([a.id]))
  const result={places:m.places,participants:[a.id,b.id,c.id]}
  assert.ok(session.finish(result))
  assert.equal(session.finish(result),false)
  assert.deepEqual(session.history[0].awards.map(x=>x.points),[10,10,2])
})
test('three bot levels finish with twelve players in each ruleset',()=>{
  for(const rules of ['classic','battle','storm']){
    const m=new Match(roster.map((p,i)=>({...p,level:i%3})),{...defaults,rules,minutes:1,extra:true,chain:true})
    for(let i=0;i<1600&&m.phase==='running';i++)m.step(40)
    assert.equal(m.phase,'finished')
    assert.equal(m.places.flat().length,12)
    assert.ok(m.players.every(p=>p.total>0))
  }
})
test('handicap rows start at the bottom with one gap each and reset every round',()=>{
  const players=[0,1,4,4,15].map((handicap,i)=>({...roster[i],handicap,level:i===3?1:undefined}))
  for(const rules of ['classic','battle','storm']){
    const m=new Match(players,{...defaults,rules,wins:2,extra:true,chain:true,strength:3})
    for(let round=1;round<=2;round++){
      assert.equal(m.round,round)
      const standard=m.players[0].board
      for(const {board:b,handicap} of m.players){
        assert.equal(b.out,false)
        assert.equal(b.score+b.lines+b.attack,0)
        assert.ok(b.inventory.every(v=>v===null))
        assert.equal(b.type,standard.type)
        assert.deepEqual(b.queue,standard.queue)
        let last
        for(let i=0;i<20;i++){
          const row=b.grid.slice(190-10*i,200-10*i)
          if(i>=handicap){assert.ok(!row.some(Boolean));continue}
          assert.equal(row.filter(v=>v===13).length,9)
          const gap=row.indexOf(0)
          assert.ok(gap>=0)
          assert.notEqual(gap,last)
          last=gap
        }
      }
      assert.deepEqual(m.players[2].board.grid,m.players[3].board.grid)
      if(round===1){
        standard.grid.fill(1)
        m.finishRound()
        m.step(5000)
      }
    }
  }
})

test('only the host sets valid handicaps before start, tied to the player or bot',()=>{
  const room=createGame({host:roster[0],onChange(){}})
  function connect(i){
    const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,send(raw){this.frame=JSON.parse(raw)}})
    room.connect(ws,roster[i])
    ws.command=m=>ws.emit('message',JSON.stringify(m))
    return ws
  }
  try{
    const host=connect(0),guest=connect(1)
    const set=(id,value)=>host.command({type:'handicap',id,value})
    const values=()=>host.frame.players.map(p=>p.handicap)
    host.command({type:'bot',level:2})
    set('p0',2);set('p1',4);set('bot1',15)
    guest.command({type:'handicap',id:'p1',value:0})
    for(const n of [-1,16,2.5,'1',null])set('p1',n)
    assert.deepEqual(values(),[2,4,15])
    guest.emit('close')
    connect(1)
    assert.deepEqual(values(),[2,4,15])
    host.command({type:'start'})
    set('p0',0)
    assert.deepEqual(values(),[2,4,15])
    assert.deepEqual(host.frame.players.map(p=>Buffer.from(p.grid,'base64').filter(Boolean).length),[18,36,135])
    host.command({type:'reset'})
    host.command({type:'remove',id:'bot1'})
    host.command({type:'bot',level:1})
    set('p0',0)
    assert.deepEqual(values(),[0,4,0])
  }finally{room.close()}
})

test('counter window cancels rows one for one, only actual hits count',()=>{
  for(const n of [1,2]){
    const m=match(),[a,b]=m.players
    assert.ok(m.hit(a,'Störreihen',n))
    for(let i=0;i<74;i++)m.step(40)
    assert.equal(b.board.incoming.ms,40)
    const id=b.board.incoming.n
    assert.equal(m.view().shots[0].result,undefined)
    b.board.grid.fill(4,190)
    b.board.resolve()
    assert.equal(b.board.countered,1)
    assert.equal(b.board.incoming.rows,n-1)
    m.step(40)
    assert.equal(b.board.incoming,null)
    assert.equal(b.board.view().partialCounter,n>1,'the result survives removal of the incoming shot')
    assert.equal(b.board.anim.counter,COUNTER_FX_MS-40)
    assert.equal(b.board.grid.filter(Boolean).length,9*(n-1))
    assert.equal(b.blocks,2-n)
    assert.equal(a.attacks,n-1)
    assert.equal(b.taken,n-1)
    const [shot]=m.view().shots
    assert.equal(shot.n,id)
    assert.equal(shot.ended,3000)
    assert.equal(shot.rows,n-1)
    assert.equal(shot.result,n===1?'counter':'hit')
  }
})

test('eight simultaneous drops keep the warning until each confirmed impact',()=>{
  const m=match(8)
  for(const p of m.players){
    const b=p.board
    b.spawn(2)
    for(let i=180;i<200;i++)if(![4,5].includes(i%10))b.grid[i]=1
    b.grid[170]=3
    m.input(p,'drop')
  }
  m.step(40)
  const ids=m.players.map(p=>p.board.incoming.n)
  assert.equal(new Set(ids).size,8)
  advance(m,2960)
  assert.equal(m.shots.length,8)
  assert.ok(m.shots.every(s=>!s.result&&s.ms===40))
  assert.ok(m.players.every(p=>!p.taken))
  m.step(40)
  assert.ok(m.players.every(p=>p.taken===1&&!p.board.incoming))
  assert.deepEqual(m.shots.map(s=>s.n),ids.sort((a,b)=>a-b))
  assert.ok(m.shots.every(s=>s.result==='hit'&&s.ended===3040&&s.rows===1))
  advance(m,1200)
  assert.equal(m.shots.length,0)
})

test('immediate and late shields resolve one shot and never produce a later hit',()=>{
  for(const delay of [0,200,2960]){
    const m=match(),[a,b]=m.players
    if(!delay)use(m,'Schild',1)
    m.hit(a,'Störreihen',1)
    if(delay){
      advance(m,delay)
      use(m,'Schild',1)
      m.step(40)
    }
    assert.equal(b.board.incoming,null)
    assert.deepEqual(m.shots.map(s=>[s.n,s.result,s.ended]),[[1,'block',delay?delay+40:0]])
    advance(m,3040)
    assert.equal(b.blocks,1)
    assert.equal(b.taken,0)
    assert.equal(m.shots.length,0)
  }
})

test('a swap cancelled because the sender left is not a hit',()=>{
  const m=match(3),[a,b]=m.players
  assert.ok(m.hit(a,'Tausch'))
  a.board.out=true
  advance(m,1200)
  assert.equal(m.shots[0].result,'cancel')
  assert.equal(b.taken,0)
})

test('combo, perfect clear and counter celebrations overlap without holding the next piece',()=>{
  const b=new Board(defaults,17)
  b.grid.fill(6,190)
  b.resolve()
  b.incoming={rows:1}
  b.grid.fill(3,190,196)
  b.spawn(1);b.x=6
  b.input('drop')
  assert.equal(b.combo,2)
  assert.equal(b.anim.streak,COMBO_FX_MS)
  assert.equal(b.anim.perfect,PERFECT_FX_MS)
  assert.equal(b.anim.counter,COUNTER_FX_MS)
  assert.equal(b.view().partialCounter,false)
  const x=b.x
  b.input('left')
  assert.equal(b.x,x-1)
  b.tick(40,40)
  b.input('drop')
  assert.equal(b.combo,0)
  assert.equal(b.anim.streak,undefined)
  assert.equal(b.view().flash.tiles,undefined)
  assert.equal(b.anim.counter,COUNTER_FX_MS-40,'a resolved shot cannot trigger again')
  b.tick(COUNTER_FX_MS,COUNTER_FX_MS+40)
  assert.equal(b.view().partialCounter,undefined)
  assert.equal(b.anim.perfect,PERFECT_FX_MS-COUNTER_FX_MS-40)
  b.tick(PERFECT_FX_MS,2000)
  assert.equal(b.anim.perfect,undefined)
})

test('Perfect Clear requires a placement, pays at the level of that drop and ignores solid floor',()=>{
  const b=new Board(defaults,17)
  b.garbage(1,true)
  b.lines=9
  b.grid.fill(3,180,186)
  b.spawn(1);b.x=6
  b.input('drop')
  b.tick(40,40)
  assert.equal(b.level,3)
  assert.equal(b.flash.bonus,3000)
  assert.equal(b.score,36+200+3000)
  assert.equal(b.perfects,1)
  b.grid.fill(4,180,190)
  b.resolve()
  assert.equal(b.perfects,1)
})

test('Bumerang returns one attack without recursion, Mutation replaces exactly three pieces',()=>{
  const m=match(),[a,b]=m.players
  const next=a.board.queue.slice(3)
  use(m,'Bumerang');use(m,'Bumerang',1);use(m,'Mutation')
  assert.equal(m.shots.length,2)
  assert.deepEqual(m.shots.map(s=>[s.n,s.result]),[[1,'reflect'],[2,undefined]])
  assert.equal(a.board.warning.n,2)
  advance(m,1200)
  assert.deepEqual(m.shots.map(s=>[s.n,s.result]),[[2,'hit']])
  assert.equal(b.board.reflect,false)
  assert.equal(a.board.reflect,true)
  assert.equal(b.blocks,1);assert.equal(b.attacks,1)
  assert.ok(a.board.queue.slice(0,3).every(n=>n>=8&&n<=11))
  assert.deepEqual(a.board.queue.slice(3),next)
})

test('Laser validates the column, Dynamit removes three playable rows, Jackpot fills free slots',()=>{
  const m=match(),p=m.players[0],b=p.board
  b.garbage(2,true)
  b.grid[142]=5;b.grid[144]=1;b.grid[167]=1;b.grid[174]=5
  use(m,'Laser')
  for(const x of [-1,10,0.5,'4'])m.input(p,'slot1',undefined,x)
  assert.equal(b.inventory[0],'Laser')
  m.input(p,'slot1',undefined,4)
  assert.equal(b.inventory[0],null)
  assert.equal(b.beam.column,4)
  assert.equal(b.grid[144]+b.grid[174],0)
  assert.equal(b.grid[142],5)
  use(m,'Dynamit')
  assert.equal(b.grid[172],5)
  assert.equal(b.grid[167],0)
  assert.ok(b.grid.slice(180).every(v=>v===14))
  b.inventory[2]='Magnet'
  use(m,'Jackpot')
  assert.ok(b.inventory.every(Boolean))
  assert.equal(b.inventory[2],'Magnet')
})

test('Virus drops five blocks, Rettungsanker rescues only once and keeps the lower field',()=>{
  const m=match(),b=m.players[1].board
  use(m,'Virus')
  advance(m,1200)
  for(let i=0;i<125;i++)m.step(40)
  assert.equal(b.grid.filter(Boolean).length,5)
  assert.equal(b.effects.Virus,undefined)
  use(m,'Rettungsanker',1)
  b.grid.fill(2,0,50);b.grid[50]=3
  b.spawn(2)
  assert.equal(b.out,false)
  assert.equal(b.anchor,false)
  assert.equal(b.grid[50],3)
  assert.ok(!b.grid.slice(0,50).some(Boolean))
  b.grid.fill(2,0,50);b.spawn(2)
  assert.equal(b.out,true)
})

test('Sudden Death raises an indestructible floor every 3 s, except in Score Attack',()=>{
  for(const goal of ['score','team','last']){
    const m=match(2,{minutes:1,sudden:true,goal})
    m.elapsed=59960;m.step(40)
    if(goal==='score'){assert.equal(m.phase,'finished');continue}
    assert.ok(m.sudden)
    const b=m.players[0].board
    for(let i=0;i<74;i++)m.step(40)
    assert.equal(b.floor,0)
    m.step(40)
    for(const power of ['Bombe','Dynamit','Reinigung','Magnet','Laser']){
      b.transform(power,4)
      assert.ok(b.grid.slice(190).every(v=>v===14))
    }
    b.grid[0]=1
    for(let i=0;i<75;i++)m.step(40)
    assert.equal(m.phase,'finished')
    assert.equal(m.places[0][0],'p1')
  }
})

test('award changes the round winner, handicap, next board and final party result',()=>{
  const m=match(2,{goal:'score',auto:true,wins:2}),[a,b]=m.players
  a.handicap=2
  for(let i=0;i<2;i++){
    a.board.score=400;b.board.score=200;b.board.lines=1
    m.elapsed=60000;m.finishRound()
    const rows=m.view().players
    assert.equal(standings(rows,'score',m.awards,0)[0].id,a.id)
    assert.equal(standings(rows,'score',m.awards,1)[0].id,b.id)
    assert.equal(m.awards[0].points,500)
    assert.equal(m.places[0][0],b.id)
    assert.equal(a.nextHandicap,1-i)
    assert.equal(b.nextHandicap,1+i)
    if(!i){m.step(5000);assert.equal(b.board.grid.filter(Boolean).length,9)}
  }
  assert.equal(m.phase,'finished')
  assert.equal(b.total,1400)
  assert.equal(b.wins,2)
  const party=new PartySeries(['brickstorm','brickstorm'],new Set(['brickstorm']),a.id)
  for(const p of m.players)party.choose(p,0)
  party.start(new Set([a.id]))
  party.finish({places:m.places,participants:[a.id,b.id]})
  assert.equal(party.history[0].awards.find(r=>r.id===b.id).points,10)
})

test('every unique title pays, including the fourth, ties are excluded',()=>{
  const rows=match(3).view().players
  rows[1].score=rows[2].score=3000
  rows[1].lines=rows[2].lines=4
  Object.assign(rows[0],{attacks:4,blocks:4,taken:3,bestCombo:3})
  const awards=awardRound(rows,'score',180000)
  assert.deepEqual(awards.map(a=>a.points),[750,750,750,750])
  for(let i=0;i<=4;i++){
    const r=standings(rows,'score',awards,i).find(r=>r.id===rows[0].id)
    assert.equal(r.bonus,750*i)
    assert.equal(r.points,r.bonus+rows[0].score)
  }
  assert.ok(!awards.some(a=>a.key==='lines'))
})

test('all bonuses count once in each round and across the series',()=>{
  const m=match(2,{goal:'score',wins:2}),p=m.players[0]
  for(let i=1;i<=2;i++){
    m.elapsed=60000
    Object.assign(p.board,{score:100,lines:4,perfects:1,bestCombo:2,destroyed:40})
    m.players[1].board.score=1700
    m.finishRound()
    assert.equal(m.awards.length,4)
    assert.equal(p.totalBonus,2000*i)
    assert.equal(p.total,2100*i)
    assert.equal(m.places[0][0],p.id)
    if(i===1)m.next()
  }
})

test('individual power settings filter every draw including Jackpot and exclude cores for an empty pool',()=>{
  for(const name of Object.keys(powers)){
    const o={...defaults}
    configure(o,'power:'+name,false)
    configure(o,'power:'+name,'true')
    configure(o,'disabledPowers',[])
    const b=new Board(o,42)
    assert.equal(b.pool.length,23)
    for(let i=0;i<60;i++)assert.notEqual(b.reward(0),name)
    configure(o,'power:'+name,true)
    assert.deepEqual(o.disabledPowers,[])
    const m=match()
    const p=m.players[0]
    p.board.inventory[2]=name
    m.input(p,'slot3',null,7)
    assert.equal(p.board.activation?.item,name)
  }
  const o={...defaults,chaos:true}
  for(const name of Object.keys(powers))configure(o,'power:'+name,false)
  const empty=match(2,o)
  assert.equal(empty.players[0].board.untilCore,undefined)
  assert.ok(!empty.chaos.pool.includes('Kernschmelze'))
  configure(o,'power:Jackpot',true)
  const m=match(2,o)
  use(m,'Jackpot')
  assert.deepEqual(m.players[0].board.inventory,Array(3).fill('Jackpot'))
})

test('hard drop carries its actual path until the trail expires',()=>{
  const b=new Board(defaults,9)
  b.input('left')
  const {type,rotation,x,y,ghost:end}=b.view()
  b.input('drop')
  assert.deepEqual(b.view().trail,{type,rotation,x,y,end})
  b.tick(TRAIL_MS,TRAIL_MS)
  assert.equal(b.view().trail,undefined)
})

test('placement cues follow every orientation and expire on a changed stack',()=>{
  for(let type=1;type<shapes.length;type++)for(let r=0;r<4;r++){
    const b=new Board(defaults,9)
    b.spawn(type)
    b.rotation=r
    b.x=10-b.shape.w
    const expected=b.shape.cells.map(([x,y])=>(b.ghost+y)*10+b.x+x)
    b.input('drop')
    assert.deepEqual(b.view().landed,{type,cells:expected})
    assert.equal(b.view().anim.land,LAND_MS)
    assert.equal(b.view().anim.drop,TRAIL_MS)
    b.garbage(1)
    assert.equal(b.view().landed,undefined)
    assert.equal(b.view().trail,undefined)
  }
})

test('locking, gravity and instant repeat drops cannot leave a stale silhouette',()=>{
  const b=new Board(defaults,9)
  b.spawn(2)
  b.y=b.ghost
  b.tick(LOCK_MS-1,LOCK_MS-1)
  assert.equal(b.view().landed,undefined)
  b.tick(1,LOCK_MS)
  assert.equal(b.view().trail,undefined)
  assert.deepEqual(b.view().landed.cells,[184,185,194,195])
  b.tick(LAND_MS,LOCK_MS+LAND_MS)
  assert.equal(b.view().landed,undefined)
  b.effects.Schwerkraft=900
  b.spawn(1)
  b.input('drop')
  assert.deepEqual(b.view().landed.cells,[193,174,175,196])
  b.spawn(3)
  b.y=b.ghost
  b.input('drop')
  assert.equal(b.view().trail,undefined)
  assert.equal(b.view().landed.type,3)
  const c=new Board(defaults,8)
  c.grid.fill(6,190,196)
  c.spawn(1)
  c.x=6
  c.input('drop')
  assert.ok(c.view().flash.perfect)
  assert.equal(c.view().landed,undefined)
  assert.ok(c.view().trail)
})

test('live teams with equal survivors compare points including awards, duel excludes teammates',()=>{
  const rows=match(4,{goal:'team'}).view().players
  const [a,b,c,d]=rows
  a.score=200;b.score=300
  c.out=d.out=true;c.eliminated=12000;d.eliminated=10000
  assert.equal(standings(rows,'team')[0].key,1)
  assert.equal(standings(rows,'team',[{id:c.id,points:500}])[0].key,0)
  c.out=d.out=false
  a.target=c.id;c.target=a.id;b.target=a.id
  assert.deepEqual(closestDuel(rows,true),[a,b])
})

test('preview before impact allows a late shield or a reflection without doubling strength',()=>{
  const m=match(2,{strength:2}),[a,b]=m.players
  use(m,'Frost')
  assert.equal(b.board.view().warning.item,'Frost')
  advance(m,1160)
  assert.equal(b.board.warning.ms,40)
  assert.ok(!b.board.effects.Frost)
  use(m,'Schild',1);m.step(40)
  assert.equal(b.board.warning,null)
  assert.equal(b.blocks,1)
  assert.equal(a.attacks,0)
  advance(m,3000)
  use(m,'Müll')
  use(m,'Bumerang',1)
  m.step(40)
  assert.equal(a.board.incoming.rows,4)
  assert.equal(b.board.incoming,null)
  assert.ok(!b.board.effects.Frost)
})
test('meteor shower only hits available opponents, never allies or eliminated players',()=>{
  const m=match(8,{goal:'team'}),[a,b,c,d,e,f,g,h]=m.players
  d.board.out=true
  f.board.effects.Schutz=3000
  use(m,'Meteoritenschauer')
  assert.deepEqual(m.shots.map(s=>s.to),[b.id,h.id])
  advance(m,1200+1280)
  assert.deepEqual(m.players.map(p=>p.board.grid.filter(Boolean).length),[0,4,0,0,0,0,0,4])
  assert.equal(a.attacks,2)
  use(m,'Meteoritenschauer')
  assert.equal(a.board.inventory[0],'Meteoritenschauer')
})
test('time machine restores only the 5 s old pile and respects the new floor',()=>{
  const m=match(),b=m.players[0].board
  b.grid[191]=3;advance(m,40)
  b.grid[192]=4;advance(m,4960)
  b.garbage(1,true)
  advance(m,40)
  const next=b.queue.slice()
  b.score=400
  use(m,'Zeitmaschine')
  assert.equal(b.grid[181],3)
  assert.equal(b.grid[182],0)
  assert.ok(b.grid.slice(190).every(x=>x===14))
  assert.deepEqual(b.queue,next)
  assert.equal(b.score,400)
  assert.equal(b.inventory[0],null)
  assert.equal(b.floor,1)
  assert.ok(b.fits())
  assert.equal(b.view().history,undefined)
})
test('time machine falls back to initial handicap, cosmetic arena selection is validated',()=>{
  const m=new Match([{...roster[0],handicap:2},roster[1]],defaults)
  m.elapsed=0
  const b=m.players[0].board,start=b.grid.slice()
  b.input('drop');advance(m,1000);use(m,'Zeitmaschine')
  assert.deepEqual(b.grid,start)
  const o={...defaults}
  configure(o,'arena',7)
  for(const n of [8,-1,'0',null,2.1])configure(o,'arena',n)
  assert.equal(o.arena,7)
})
test('Messi uses the longest uninterrupted full inventory and resets on the next round',()=>{
  const m=match(),[p]=m.players
  use(m,'Jackpot')
  advance(m,1200)
  use(m,'Schild')
  advance(m,400)
  use(m,'Jackpot')
  advance(m,800)
  assert.equal(m.stats(p).fullTime,1200)
  m.finishRound()
  assert.equal(m.awards.find(a=>a.name==='Messi').result,'1,2 s')
  m.next()
  assert.equal(m.stats(p).fullTime,0)
})

test('Abrissbirne counts physical removals and chain waves once, never the floor or a swap',()=>{
  const m=match(2,{chain:true}),[p]=m.players,b=p.board
  b.grid.fill(3,190)
  for(let i=0;i<10;i++)b.grid[180+i-10*(i%2)]=2
  b.resolve()
  assert.equal(b.destroyed,20)
  for(const p of m.players)p.board.garbage(2,true)
  b.grid[170]=b.grid[172]=b.grid[160]=3
  b.transform('Laser',0)
  b.transform('Dynamit')
  assert.equal(b.destroyed,23)
  b.grid[175]=4;b.spawn(2);use(m,'Bombe')
  assert.equal(b.destroyed,24)
  b.grid[171]=4
  use(m,'Tausch');advance(m,1200)
  assert.equal(b.destroyed,24)
  m.finishRound()
  assert.equal(m.awards.find(a=>a.name==='Abrissbirne').result,'24')
})

test('Panikspieler counts valid actions per active minute only',()=>{
  const m=match(3),[p]=m.players
  m.input(p,'left');m.input(p,'hold');m.input(p,'hold')
  m.input(p,'wrong');m.input(p,'target','absent')
  m.input(p,'drop')
  use(m,'Schild')
  p.board.effects.Frost=200
  m.input(p,'right')
  assert.equal(p.board.inputs,4)
  p.board.out=true
  m.elapsed=29960;m.step(40)
  m.input(p,'drop')
  m.elapsed=60000
  assert.equal(m.stats(p).inputRate,8)
  m.finishRound()
  assert.equal(m.awards.find(a=>a.name==='Panikspieler').id,p.id)
})

test('Phönix needs a critical peak and recovery beyond the top five rows',()=>{
  const m=match(),b=m.players[0].board
  b.grid[55]=3;m.step(40);b.grid[55]=0;m.step(40)
  assert.equal(b.recovery,0)
  b.grid[21]=3;b.grid[45]=2;b.grid[118]=1;m.step(40)
  b.grid[21]=0;m.step(40)
  assert.equal(b.recovery,0)
  b.grid[45]=0;m.step(40)
  assert.equal(b.recovery,9)
  m.finishRound()
  assert.equal(m.awards.find(a=>a.name==='Phönix').result,'9 Reihen')
})

test('Pazifist accepts zero attacks, excludes idle seats, draws and Classic',()=>{
  const m=match(3),[a,b,c]=m.players
  const winner=()=>awardRound(m.view().players,'last',m.elapsed).find(a=>a.name==='Pazifist')?.id
  m.input(a,'drop');m.input(b,'drop')
  assert.equal(winner(),undefined)
  use(m,'Meteoritenschauer')
  assert.equal(a.sent,1)
  assert.equal(winner(),b.id)
  m.input(c,'drop')
  assert.equal(winner(),undefined)
  c.board.attack=2
  c.target=a;c.manual=true;m.step(40)
  assert.equal(c.sent,1)
  assert.equal(winner(),b.id)
  m.options.rules='classic'
  assert.equal(winner(),undefined)
})

test('Dauerbrenner measures the first through last clear without idle time',()=>{
  const m=match(),[a,b]=m.players
  function clear(p){p.board.grid.fill(1,190);p.board.resolve(true)}
  clear(a);clear(b)
  advance(m,200);clear(b)
  advance(m,200);clear(b)
  b.board.resolve(true)
  advance(m,400);clear(a)
  advance(m,800);clear(b)
  advance(m,1200)
  assert.equal(a.board.comboTime,800)
  assert.equal(b.board.comboTime,400)
  m.finishRound()
  assert.equal(m.awards.find(a=>a.name==='Dauerbrenner').id,a.id)
  assert.equal(m.awards.find(a=>a.name==='Combomeister').id,b.id)
})

test('Fotofinish checks the 5% boundary, not a tie, survival advantage or team result',()=>{
  const m=match(2,{goal:'score'}),[a,b]=m.players
  const title=goal=>awardRound(m.view().players,goal,60000).find(a=>a.name==='Fotofinish')
  a.board.score=1000;b.board.score=949
  assert.equal(title('score'),undefined)
  b.board.score=950
  assert.equal(title('score').result,'+50 Punkte')
  assert.equal(title('last').id,a.id)
  assert.equal(title('team'),undefined)
  b.board.out=true;b.eliminated=42000
  assert.equal(title('last'),undefined)
  b.board.score=1000
  assert.equal(title('score'),undefined)
  b.board.score=950
  m.finishRound()
  assert.equal(m.awards.find(a=>a.name==='Fotofinish').points,500)
  assert.equal(a.total,1500)
})

test('room rejects repeated and stale tagged drops and restores the current state after backpressure',t=>{
  let now=0,tick
  t.mock.method(performance,'now',()=>now)
  t.mock.method(globalThis,'setInterval',fn=>{tick=fn})
  const room=createGame({host:roster[0],onChange(){}})
  const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,send(raw){this.frame=JSON.parse(raw)}})
  const send=msg=>ws.emit('message',JSON.stringify(msg))
  const advance=()=>{now+=40;tick()}
  function start(){
    send({type:'start'})
    for(let i=0;i<75;i++)advance()
  }
  try{
    room.connect(ws,roster[0])
    send({type:'bot',level:1})
    start()
    const drop={type:'input',action:'drop',seq:1,round:1,gameNo:ws.frame.gameNo}
    ws.bufferedAmount=65536
    send(drop);send(drop);send({...drop,round:0,seq:2});advance()
    assert.equal(ws.frame.players[0].pieces,0)
    ws.bufferedAmount=0;advance()
    assert.equal(ws.frame.players[0].pieces,1)
    send({...drop,seq:3});send({...drop,seq:2});advance()
    assert.equal(ws.frame.players[0].pieces,2)
    send({type:'reset'});start()
    send({...drop,seq:4});advance()
    assert.equal(ws.frame.players[0].pieces,0)
    send({type:'input',action:'drop'});advance()
    assert.equal(ws.frame.players[0].pieces,1)
  }finally{room.close()}
})

test('host can toggle 60× speed only after humans are out',t=>{
  let now=0,tick
  t.mock.method(performance,'now',()=>now)
  t.mock.method(globalThis,'setInterval',fn=>{tick=fn})
  const room=createGame({host:roster[0],onChange(){}})
  const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,send(raw){this.frame=JSON.parse(raw)}})
  const send=msg=>ws.emit('message',JSON.stringify(msg))
  const advance=()=>{now+=40;tick()}
  try{
    room.connect(ws,roster[0])
    send({type:'set',key:'rules',value:'classic'})
    send({type:'bot',level:1})
    send({type:'bot',level:1})
    send({type:'start'})
    for(let i=0;i<75;i++)advance()
    send({type:'fast'})
    advance()
    assert.equal(ws.frame.elapsed,40)
    for(let i=0;i<20;i++)send({type:'input',action:'drop'})
    advance()
    assert.ok(ws.frame.players[0].out)
    send({type:'fast'})
    const start=ws.frame.elapsed
    advance()
    assert.equal(ws.frame.elapsed-start,2400)
    send({type:'fast'})
    advance()
    assert.equal(ws.frame.elapsed-start,2440)
    send({type:'fast'})
    send({type:'reset'})
    send({type:'start'})
    advance()
    assert.equal(ws.frame.fast,false)
    assert.equal(ws.frame.elapsed,-2960)
  }finally{room.close()}
})

test('Team Battle fills the smaller side each time without reassigning existing seats',()=>{
  for(const teams of [[0],[0,1],[1,1,1],[0,0,0,0,0,0,0]]){
    const room=createGame({host:roster[0],onChange(){}})
    const clients=teams.map((_,i)=>{
      const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,send(raw){this.frame=JSON.parse(raw)}})
      room.connect(ws,roster[i])
      return ws
    })
    const host=clients[0],send=m=>host.emit('message',JSON.stringify(m))
    try{
      send({type:'set',key:'goal',value:'team'})
      teams.forEach((team,i)=>send({type:'team',id:roster[i].id,team}))
      if(teams.length>2){
        send({type:'bot',level:2})
        send({type:'team',id:'bot1',team:1})
        send({type:'handicap',id:'bot1',value:4})
      }
      const before=host.frame.players
      send({type:'bot',level:0,fill:true})
      const players=host.frame.players
      assert.equal(players.length,12)
      assert.deepEqual(players.slice(0,before.length),before)
      assert.equal(players.filter(p=>p.team===0).length,Math.max(6,teams.filter(t=>t===0).length))
      for(const p of players.slice(before.length)){
        assert.equal(p.cpu,teams.length>2?2:0)
        assert.equal(p.handicap,teams.length>2?4:0)
      }
      send({type:'bot',level:1,fill:true})
      assert.deepEqual(host.frame.players,players)
    }finally{room.close()}
  }
})

test('room validates host options, reserves seats, reconnects and replaces bots',()=>{
  const opts={...defaults}
  configure(opts,'speed',2000);configure(opts,'same','false');configure(opts,'__proto__',{})
  assert.deepEqual(opts,defaults)
  const room=createGame({host:roster[0],onChange(){}})
  function connect(i){
    const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,send(raw){this.frame=JSON.parse(raw)}})
    room.connect(ws,roster[i])
    return m=>ws.emit('message',JSON.stringify(m))
  }
  try{
    const host=connect(0)
    host({type:'start'})
    assert.equal(room.status().phase,'waiting')
    host({type:'bot',fill:true,level:2})
    assert.equal(room.status().count,12)
    const guest=connect(1)
    guest({type:'start'})
    assert.equal(room.status().phase,'waiting')
    assert.equal(room.status().names.length,2)
    host({type:'start'})
    connect(1)
    assert.equal(room.status().phase,'running')
    assert.equal(room.status().count,12)
  }finally{room.close()}
})
