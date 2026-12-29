import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createViewBroadcast} from '../app/view-broadcast.mjs'
import {createGame} from '../app/games/rohrkrepierer/index.mjs'
import {match,resolve,result,tick} from '../app/games/rohrkrepierer/engine.mjs'
import {LIVES,NUKE,W} from '../app/public/rohrkrepierer/rules.js'

const seats=n=>Array.from({length:n},(_,i)=>({id:'s'+i,name:'Test '+i,online:true}))
class Peer extends EventEmitter{
  readyState=1
  bufferedAmount=0
  send(data){this.state=JSON.parse(data).state}
  issue(m){this.emit('message',JSON.stringify(m))}
  close(){this.readyState=3;this.emit('close')}
}
test('Bei Sendestau bekommt nur der betroffene Spieler eine neue Geländebasis',t=>{
  t.mock.timers.enable({apis:['setInterval']})
  const users=seats(3),peers=users.map(()=>new Peer()),[host,slow,guest]=peers
  let now=0,view
  const room=createGame({host:users[0],clock:()=>now,broadcastView:data=>view=JSON.parse(data).state})
  try{
    peers.forEach((ws,i)=>room.connect(ws,users[i]))
    host.issue({type:'start',round:0})
    const m={type:'input',round:1,tick:0,seq:1,angle:50,adjust:true,power:10,dir:0,weapon:0}
    now=3000
    host.issue({...m,action:'down'})
    host.issue({...m,seq:2,action:'up'})
    slow.bufferedAmount=65536
    now+=2000
    t.mock.timers.tick(50)
    assert.ok(host.state.columns)
    assert.equal(slow.state.tick,-180)
    const rev=guest.state.rev
    now+=50
    slow.bufferedAmount=65535
    t.mock.timers.tick(50)
    assert.equal(slow.state.columns.length,W/2)
    assert.equal(slow.state.rev,rev)
    assert.equal(slow.state.personal,undefined)
    assert.deepEqual([host,guest].map(p=>!!p.state.columns).concat(!!view.columns),[false,false,false])
    assert.equal(guest.state.base,rev)
    t.mock.timers.tick(50)
    assert.equal(slow.state.columns,undefined)
  }finally{room.close()}
})

test('Zuschauer holen nur ihre eigene Geländebasis im nächsten freien Sendetakt nach',t=>{
  t.mock.timers.enable({apis:['setInterval']})
  const users=seats(12),peers=users.map(()=>new Peer()),[host]=peers
  const slow=new Peer(),other=new Peer(),late=new Peer(),audience=new Map()
  let now=0
  const room=createGame({host:users[0],clock:()=>now,broadcastView:createViewBroadcast(audience)})
  const frame=()=>{now+=50;t.mock.timers.tick(50)}
  const watch=ws=>{audience.set(ws,true);room.watch(ws,{id:'view'+audience.size})}
  try{
    peers.forEach((ws,i)=>room.connect(ws,users[i]))
    host.issue({type:'start',round:0})
    watch(slow);watch(other)
    const columns=other.state.columns
    assert.ok(columns)
    const m={type:'input',round:1,tick:0,seq:1,angle:52,adjust:true,power:10,dir:0,weapon:0}
    now=3000
    host.issue({...m,action:'down'})
    host.issue({...m,seq:2,action:'up'})
    slow.bufferedAmount=131072
    now+=2000
    frame()
    assert.ok(other.state.rev>0)
    assert.equal(slow.state.tick,-180)
    assert.notDeepEqual(other.state.columns,columns)
    const terrain=other.state.columns
    for(let i=0;i<7;i++)frame()
    slow.bufferedAmount=131071
    frame()
    assert.deepEqual(slow.state.columns,terrain)
    assert.equal(slow.state.tick,host.state.tick)
    assert.equal(slow.state.rev,host.state.rev)
    assert.equal(slow.state.personal,undefined)
    assert.equal(slow.state.players[0].comparison,undefined)
    assert.equal(room.status().count,12)
    watch(late)
    assert.deepEqual(late.state.columns,terrain)
    for(const ws of [...peers,other,slow])assert.equal(ws.state.columns,undefined)
    const rev=slow.state.rev
    frame()
    assert.equal(slow.state.base,rev)
    assert.equal(slow.state.columns,undefined)
    slow.bufferedAmount=200000
    now=190000;frame()
    assert.equal(slow.state.phase,'finished')
    assert.ok(slow.state.columns)
  }finally{room.close()}
})

test('Zuschauer teilen einen Nachholstand, normale Spiele behalten ihr Sendeverhalten',()=>{
  const a=new Peer(),b=new Peer(),audience=new Map(),send=createViewBroadcast(audience)
  let snapshots=0
  const snapshot=()=>JSON.stringify({state:++snapshots})
  send(snapshot)
  assert.equal(snapshots,0)
  audience.set(a,1);audience.set(b,2)
  const data=JSON.stringify({state:'delta'})
  send(data,false,snapshot)
  assert.deepEqual([a.state,b.state],[1,1])
  send(data,false,snapshot)
  assert.deepEqual([a.state,b.state],['delta','delta'])
  a.bufferedAmount=b.bufferedAmount=131072
  send(data,false,snapshot)
  a.bufferedAmount=b.bufferedAmount=0
  send(data,false,snapshot)
  assert.deepEqual([a.state,b.state],[2,2])
  b.bufferedAmount=131072
  send(()=>data)
  assert.deepEqual([a.state,b.state],['delta',2])
  send(data,true)
  assert.equal(b.state,'delta')
})

test('Zeitgleiche Krater lesen dieselbe Materialschicht, spätere Treffer die neue',()=>{
  function run(map,n,reverse,delay){
    const g=match(seats(n),{map,mode:LIVES},4141)
    g.tick=60
    g.columns=g.columns.map((_,i)=>[i<604?420:480])
    g.original=g.columns.map(a=>a[0])
    const hits=[7,NUKE].map((w,i)=>({x:1196+i*2,y:420,id:reverse?2-i:i+1,w,owner:i+1}))
    if(delay){resolve(g,[hits[0]]);g.tick++;resolve(g,[hits[1]])}
    else resolve(g,hits)
    return g.columns
  }
  for(const map of [0,1,2])for(const n of [3,6,12]){
    const a=run(map,n,false,false),b=run(map,n,true,false)
    assert.equal(a[599][0],b[599][0])
    assert.deepEqual(a,b)
    assert.notDeepEqual(a,run(map,n,false,true))
  }
})

test('Letztes Leben vor, auf und nach der Zeitgrenze – wechselseitige Treffer zählen einmal',()=>{
  for(const offset of [-1,0,1]){
    const g=match(seats(2),{mode:LIVES,duration:120},4141),end=g.end
    g.tick=end-2
    for(const p of g.players){
      p.hp=10;p.lives=1
      // Above the hitbox until both fuses expire.
      g.shots.push({owner:1-p.slot,id:++g.serial,x:p.x,y:p.y-36,w:0,vx:0,vy:0,born:g.tick-10,fuse:end+offset})
    }
    for(let i=0;i<80;i++)tick(g)
    assert.ok(g.done)
    assert.deepEqual(g.players.map(p=>[p.exit,p.kills,p.losses,p.score]),Array(2).fill([end+offset,1,1,3]))
    assert.deepEqual(result(g.players).places,[['s0','s1']])
  }
})
