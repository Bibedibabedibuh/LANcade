import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/jetpackjumble/index.mjs'
import {race,tick} from '../app/games/jetpackjumble/race.mjs'
import {launch} from '../app/games/jetpackjumble/specials.mjs'
import {signals} from '../app/public/jetpackjumble/audio.js'
import {RocketFeedback} from '../app/public/jetpackjumble/guidance.js'
import {Motion} from '../app/public/jetpackjumble/motion.js'
import {effects} from '../app/public/jetpackjumble/effects.js'

function field(n=2){
  const g=race(Array.from({length:n},(_,avatar)=>({id:String(avatar),name:'Test '+avatar,online:true,avatar})),35)
  Object.assign(g,{items:[],events:[],hazards:[],tick:600})
  return g
}

test('releasing thrust clears the tail within 90 ms and does not interrupt vertical motion',()=>{
  const g=field(1),[p]=g.players,m=new Motion()
  p.down=true
  for(let i=0;i<24;i++){tick(g);m.sample({...p},g.tick)}
  assert.ok(m.states.get(p.id).power>.99)
  p.down=false
  const y=p.y
  for(let i=0;i<5;i++){tick(g);m.sample({...p},g.tick)}
  assert.ok(m.sample({...p},g.tick+.4).power<.06)
  assert.ok(p.y>y)
})

test('only actual coin boost starts sound, including delayed starts and double coins',()=>{
  for(const kind of ['coin','bag','rush']){
    const g=field(1),[p]=g.players
    const amount=kind==='coin'?1:kind==='bag'?5:2
    p.coins=10-amount;p.combo=9
    g.items=[{kind:kind==='bag'?kind:'coin',x:.1,y:0}]
    if(kind==='rush')g.events=[{kind:'rush',start:590,end:630}]
    const before={...p}
    tick(g)
    assert.equal(p.coins,10)
    assert.deepEqual(signals(before,p,g.tick),['boost'])
    assert.deepEqual(signals(p,p,g.tick),[])
    const shot={at:g.tick+98,y:0}
    assert.deepEqual(signals(before,{...p,shot},g.tick),['target'])
    assert.deepEqual(signals({...before,shot},{...p,shot},g.tick),[])
  }
  for(const lock of [{boost:611},{hit:551}]){
    const g=field(1),[p]=g.players
    Object.assign(p,{coins:9,...lock})
    g.items=[{x:.05,y:0,kind:'coin'}]
    const before={...p}
    tick(g)
    assert.equal(p.queued,1)
    assert.deepEqual(signals(before,p,g.tick),['coin'])
    const wait={...p}
    while(g.tick<611)tick(g)
    assert.deepEqual(signals(wait,p,611,601),['boost'])
    assert.equal(p.queued,0)
  }
})

test('homing outcomes are determined by that projectile, never another collision or a global storm',()=>{
  for(const [want,props] of [['hit',{}],['dodged',{y:8}],['shield',{shield:true}],
    ['vehicle',{ride:1,until:720}],['blocked',{guard:720}],['blocked',{deflect:true}]]){
    const g=field(8),[source,target]=g.players
    target.x=5
    launch(g.players,source,503)
    Object.assign(target,props)
    const events=[]
    g.onRocket=(p,q,at,outcome)=>events.push([p.slot,q.slot,at,outcome])
    if(want==='dodged')g.hazards=[{kind:'bar',x:5.3,y:8,slope:0,phase:0}]
    tick(g);tick(g)
    if(want==='dodged')assert.equal(target.hits,1)
    assert.deepEqual(events,[[0,1,601,want]])
  }
  for(const reason of ['storm','offline','dnf','retiredTarget','alone']){
    const g=field(),[source,target]=g.players
    if(reason!=='alone')target.x=5
    launch(g.players,source,503)
    if(reason==='storm')target.shot.source=-1
    if(reason==='offline')source.online=false
    if(reason==='dnf')source.dnf=true
    if(reason==='retiredTarget')target.dnf=true
    if(reason==='alone')assert.ok(source.deflect)
    g.onRocket=()=>assert.fail(reason)
    tick(g)
  }
})

test('private rocket notice expires on host time, cannot replay and yields to danger',()=>{
  const notice=new RocketFeedback(),g=field(),[p]=g.players
  g.round=1
  const report={source:0,target:1,at:600,outcome:'dodged',round:1}
  notice.receive(g,p,report)
  assert.equal(notice.badge(600).text,'Ausgewichen')
  assert.equal(notice.badge(633,true).text,'Dodged')
  assert.equal(notice.badge(636).alpha,.5)
  assert.equal(notice.badge(639),undefined)
  p.shot={at:690}
  notice.receive(g,p)
  p.shot=null
  notice.receive(g,p,report)
  assert.equal(notice.badge(602),undefined)
  g.tick=605
  for(const change of [{source:1},{round:0},{target:0},{outcome:'invalid'}]){
    notice.receive(g,p,{...report,at:605,...change})
    assert.equal(notice.badge(606),undefined)
  }
  notice.receive(g,p,{...report,at:605,outcome:'shield'})
  assert.equal(notice.badge(606).text,'Schild')
  g.players[1].dnf=true
  notice.receive(g,p)
  assert.equal(notice.badge(607),undefined)
})

test('effect budget reserves local bursts and caps foreign decoration',()=>{
  for(const reduced of [true,false]){
    const make=focus=>effects(null,600,{from:0,to:0,progress:0},reduced,227,focus)
    const normal=make({picked:[]})
    assert.equal(normal.take(40,false),8)
    assert.equal(normal.take(40,false),0)
    assert.equal(normal.take(40),reduced?4:24)
    const burst=make({picked:[[0,598]],shieldPop:{at:599},boost:720})
    assert.equal(burst.take(40),reduced?1:0)
  }
})

test('seed 35 sends one private result only to the sender on a confirmed state',t=>{
  let time=0
  const views=[]
  const users=['a','b'].map((id,avatar)=>({id,name:'Pilot '+id,avatar}))
  const game=createGame({host:users[0],clock:()=>time,broadcastView:data=>views.push(JSON.parse(data))})
  t.after(()=>game.close())
  class Peer extends EventEmitter{
    readyState=1
    bufferedAmount=0
    received=[]
    close(){this.readyState=3}
    send(data){this.received.push(JSON.parse(data))}
    message(data){this.emit('message',JSON.stringify(data))}
  }
  const peers=users.map(u=>{const ws=new Peer();game.connect(ws,u);return ws})
  const seed=t.mock.method(Math,'random',()=>35/2**32)
  peers[0].message({type:'start',round:0})
  seed.mock.restore()
  // Two deterministic control streams put B behind A at the homing pickup.
  for(let i=0;i<1430;i++){
    time=3000+(i+.25)*1000/60
    peers.forEach((ws,j)=>ws.message({type:'move',round:1,tick:i===0&&j===0?-180:i,seq:i+1,down:j?i%63<29:i%55<24}))
    if(i===1426)game.watch(new Peer(),{id:'viewer'})
  }
  game.watch(new Peer(),{id:'viewer2'})
  const receipts=peers[1].received.filter(m=>m.rocket)
  assert.equal(receipts.length,1)
  assert.deepEqual(receipts[0].rocket,{source:1,target:0,round:1,at:1426,outcome:'dodged'})
  assert.equal(receipts[0].state.tick,1426)
  assert.ok([...peers[0].received,...views].every(m=>!m.rocket))
})
