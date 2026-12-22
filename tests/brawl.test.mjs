import test from 'node:test'
import assert from 'node:assert/strict'
import {Brawl} from '../app/brawl.mjs'

const users=n=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'Party '+i,avatar:i%12,game:null}))
function lobby(n=2){
  const b=new Brawl()
  b.sync(users(n))
  const p=i=>b.frame().players.find(a=>a.id==='p'+i)
  let now=0
  function ticks(count=1){
    let changed=false
    for(let i=0;i<count;i++)changed=b.step(.04,now+=40)
    return changed
  }
  const input=(i,msg)=>b.input('p'+i,msg,now)
  return {b,p,ticks,input}
}

test('one shared drink per round, crawl after six, pizza restores normal movement',()=>{
  const {b,p,input,ticks}=lobby()
  assert.equal(input(9,{attack:'beer'}),false)
  input(0,{attack:'pizza',beers:6})
  assert.equal(b.frame().beers,0)
  for(let n=1;n<=6;n++){
    if(n===6){input(1,{jump:true});ticks(2);assert(p(1).y>0)}
    input(0,{attack:'beer'})
    input(1,{attack:'beer'})
    assert.equal(b.frame().beers,n)
    assert(b.frame().drinkCooling)
    ticks(40)
  }
  const x=p(0).x
  input(0,{dir:-1,jump:true})
  ticks(5)
  assert(p(0).walk)
  assert.equal(p(0).y,0)
  assert.equal(p(1).y,0)
  assert.equal(x-p(0).x,17)
  input(0,{attack:'pizza'})
  assert.equal(b.frame().beers,6)
  ticks(110)
  assert(!b.frame().drinkCooling)
  input(0,{attack:'beer'})
  assert.equal(b.frame().beers,6)
  input(1,{attack:'pizza'})
  input(0,{attack:'beer'})
  assert.equal(b.frame().beers,0)
  input(1,{jump:true})
  ticks(2)
  assert(p(1).y>0)
})

test('new arrivals share the lobby round, an empty party clears it',()=>{
  const {b,input}=lobby(1)
  input(0,{attack:'beer'})
  b.sync(users(5))
  assert.equal(b.frame().beers,1)
  b.sync([])
  b.sync(users(2))
  assert.equal(b.frame().beers,0)
  assert.equal(b.frame().drinkCooling,false)
})

test('twenty fast taps trigger a cosmetic blast per player with a cooldown',()=>{
  const {p,input,ticks}=lobby()
  const tap=()=>input(0,{attack:'fart'})
  assert(!input(0,{attack:'megaFart'}))
  for(let i=0;i<19;i++){tap();ticks(3)}
  input(1,{attack:'fart'})
  assert.notEqual(p(0).act,'megaFart')
  const neighbor=p(1)
  tap()
  assert.equal(p(0).act,'megaFart')
  assert.deepEqual(p(1),neighbor)
  ticks(45)
  assert.equal(p(0).act,'')
  for(let i=0;i<20;i++){tap();ticks(3)}
  assert.notEqual(p(0).act,'megaFart')
  ticks(95)
  for(let i=0;i<20;i++){tap();ticks(3)}
  assert.equal(p(0).act,'megaFart')
})

test('slow taps do not build up to a blast',()=>{
  const {p,input,ticks}=lobby()
  for(let i=0;i<40;i++){
    input(0,{attack:'fart'})
    assert.notEqual(p(0).act,'megaFart')
    ticks(5)
  }
})

test('only named users outside games appear, retaining their positions on roster updates',()=>{
  const {b,p,ticks,input}=lobby(1)
  assert(ticks())
  assert(!ticks())
  assert.equal(p(0).x,560)
  assert.equal(b.frame().item.x,517)
  const roster=users(4)
  roster[2].name=''
  roster[3].game='kickring'
  assert(b.sync(roster))
  assert.equal(p(0).x,560)
  assert.equal(p(1).x,646)
  assert.equal(b.frame().players.length,2)
  assert(!input(2,{dir:1}))
  assert(!input(3,{attack:'punch'}))
  assert(ticks())
  assert(!ticks())
  input(0,{dir:-1})
  ticks(15)
  const before=p(0)
  roster[0].name='Marie'
  roster[0].avatar=9
  assert(!b.sync(roster))
  assert.deepEqual(p(0),before)
  assert.deepEqual(Object.keys(before).sort(),['act','face','hit','id','seq','walk','x','y'])
  roster[1].game='jetoni'
  assert(b.sync(roster))
  assert(!p(1))
  assert.deepEqual(p(0),before)
  assert(ticks())
  assert(!ticks())
})

test('only valid commands apply, stale movement stops and inputs cannot set state',()=>{
  const {b,p,input,ticks}=lobby(1)
  ticks()
  const original=b.frame()
  for(const payload of [null,{},[],{x:0,owner:'p0'},{dir:42},{dir:NaN},{dir:'-1'},
    {dir:1,jump:1},{dir:1,attack:['throw']},{jump:'true'},{attack:'kick'},{attack:'pickup'}]){
    assert(!input(0,payload))
  }
  assert(!ticks())
  assert.deepEqual(b.frame(),original)
  input(0,{dir:1,x:111,y:100,owner:'p0',seq:97,face:-1})
  ticks()
  assert.equal(p(0).x,570)
  assert.equal(p(0).y,0)
  assert.equal(p(0).seq,0)
  assert.equal(b.frame().item.owner,null)
  assert(p(0).walk)
  ticks(11)
  assert(!p(0).walk)
  assert.equal(p(0).x,674)
  assert(!ticks())
  for(let i=0;i<10;i++){input(0,{dir:1});ticks(8)}
  assert.equal(p(0).x,1080)
  ticks(20)
  assert(!ticks())
})

test('jump clears a neighbour, no double jump, both land without drift',()=>{
  const {p,input,ticks}=lobby()
  input(0,{dir:1,jump:true})
  ticks(6)
  assert.equal(p(0).y,48)
  assert(!p(0).walk)
  input(0,{jump:true})
  ticks(8)
  assert.equal(p(0).y,0)
  assert(p(0).x-p(1).x>=60)
  assert(!ticks())
})

test('short local punch, stronger shove, individual cooldown and animation expiry',()=>{
  for(const [attack,distance] of [['punch',55],['push',104]]){
    const {p,input,ticks}=lobby()
    const x=p(1).x
    input(0,{attack})
    for(let i=0;i<25;i++)input(0,{attack:'punch'})
    assert(ticks())
    assert.equal(p(0).act,attack)
    assert.equal(p(0).seq,1)
    assert.equal(p(1).hit,attack)
    assert.equal(p(1).seq,1)
    assert.equal(p(1).y>0,attack==='punch')
    ticks(5)
    assert.equal(p(0).act,attack==='push'?'push':'')
    assert(ticks())
    assert.equal(p(1).hit,'')
    assert.equal(p(1).x,x+distance)
    if(attack==='push'){
      ticks(4)
      assert.equal(p(0).act,'')
    }
    assert(!ticks())
    input(0,{attack:'burp'})
    input(0,{attack:'punch'})
    assert.equal(p(0).seq,1)
    ticks(15)
    input(0,{attack})
    assert.equal(p(0).seq,2)
    assert.equal(p(1).seq,1,'no remote hit out of reach')
  }
})

test('cannot target another player by id, repeated impacts from other senders are blocked',()=>{
  const {p,input,ticks}=lobby(3)
  input(0,{attack:'punch',target:'p2'})
  assert.equal(p(1).hit,'punch')
  assert.equal(p(2).hit,'')
  ticks(8)
  input(2,{attack:'push'})
  assert.equal(p(2).face,-1)
  assert.equal(p(1).seq,1)
  ticks(20)
  input(2,{attack:'push'})
  assert.equal(p(1).seq,2)
  assert.equal(p(1).hit,'push')
  const away=lobby()
  away.input(0,{dir:-1,attack:'punch'})
  assert.equal(away.p(0).face,-1)
  assert.equal(away.p(1).hit,'')
})

test('burp and fart share a two-second cooldown without affecting neighbours',()=>{
  const {p,input,ticks}=lobby()
  const neighbour=p(1)
  input(0,{attack:'burp'})
  assert.equal(p(0).act,'burp')
  ticks(17)
  assert.equal(p(0).act,'burp')
  assert(ticks())
  assert.equal(p(0).act,'')
  input(0,{attack:'fart'})
  assert(!ticks())
  assert.equal(p(0).seq,1)
  ticks(31)
  input(0,{attack:'fart'})
  assert.equal(p(0).act,'fart')
  assert.equal(p(0).seq,2)
  ticks(18)
  assert.deepEqual(p(1),neighbour)
  assert(!ticks())
})

test('the first claimant gets the single prize and a close throw is visible before impact',()=>{
  const {b,p,input,ticks}=lobby()
  const item=()=>b.frame().item
  assert.equal(item().x,560)
  input(0,{attack:'throw'})
  input(1,{attack:'throw'})
  assert.equal(item().owner,'p0')
  assert.equal(p(0).act,'pickup')
  assert.equal(p(1).act,'')
  input(0,{attack:'throw'})
  assert(!item().flight)
  ticks(7)
  input(0,{attack:'throw'})
  assert(ticks())
  assert.equal(p(0).act,'throw')
  assert.equal(item().owner,null)
  assert(item().flight)
  input(1,{attack:'throw'})
  assert(ticks())
  assert.equal(p(1).hit,'throw')
  assert.equal(item().owner,null)
  assert(!item().flight)
  assert.equal(item().y,16)
  ticks(10)
  assert(!ticks())
  input(0,{attack:'throw'})
  assert.equal(item().owner,null,'out of reach')
})

test('the prize follows its holder, drops on game entry, flies and lands even without a target',()=>{
  const {b,p,input,ticks}=lobby()
  input(0,{attack:'throw'})
  input(0,{jump:true,dir:-1})
  ticks(7)
  assert.equal(b.frame().item.y,p(0).y+32)
  const next=users(2)
  next[0].game='dagebaem'
  b.sync(next)
  assert.equal(b.frame().item.owner,null)
  assert.equal(b.frame().item.y,16)
  assert(!p(0))
  const solo=lobby(1)
  solo.input(0,{attack:'throw'})
  solo.ticks(7)
  solo.input(0,{attack:'throw',dir:-1})
  solo.ticks(4)
  const flying=solo.b.frame().item
  assert(flying.flight&&flying.x<500&&flying.y>40&&flying.angle<0)
  solo.ticks(20)
  const landing=solo.b.frame().item
  assert(landing.x>16&&landing.x<flying.x&&!landing.flight)
  assert.equal(landing.y,16)
  assert(!solo.ticks())
})

test('crowds remain on the platform and settle at rest after resizing and concurrent input',()=>{
  const {b,input,ticks}=lobby(1)
  let seed=12345
  const random=()=>(seed=seed*16807%2147483647)/2147483647
  for(let i=2;i<=36;i++)b.sync(users(i))
  assert.equal(b.frame().width,36*90+40)
  for(let i=0;i<1000;i++){
    const count=i<500?36:8
    if(i===500)b.sync(users(count))
    for(let j=0;j<count;j++){
      if(i<220)input(j,{dir:-1})
      else if(random()<.15)input(j,{dir:Math.floor(random()*3)-1,jump:random()<.1,
        attack:['push','punch','burp','fart','throw',''][Math.floor(random()*6)]})
    }
    const old=b.frame()
    const changed=ticks()
    const frame=b.frame()
    if(!changed)assert.deepEqual(frame,old)
    const ps=frame.players
    assert.equal(ps.length,count)
    for(const a of ps)assert(a.x>=40&&a.x<=frame.width-40&&a.y>=0&&a.y<=49)
    const feet=ps.filter(a=>a.y===0).sort((a,b)=>a.x-b.x)
    for(let k=1;k<feet.length;k++)assert(feet[k].x-feet[k-1].x>=60)
    assert(frame.item.x>=16&&frame.item.x<=frame.width-16)
    if(frame.item.owner!==null)assert(ps.some(a=>a.id===frame.item.owner))
  }
  ticks(50)
  assert(!ticks())
  b.sync([])
  assert(ticks())
  assert(!ticks())
  assert.deepEqual(b.frame().players,[])
})
