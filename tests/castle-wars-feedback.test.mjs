import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/thronewars/index.mjs'
import {CommandFeedback} from '../app/public/thronewars/command-feedback.js'

test('Schutz und Fluch im selben Schritt: private Zusage, freie Zauber bei Absage',t=>{
  const host={id:1,name:'Test'},room=createGame({host,onChange(){}})
  t.after(()=>room.close())
  function join(id){
    const ws=new EventEmitter()
    ws.readyState=1
    ws.receipts=[]
    ws.send=raw=>{
      const m=JSON.parse(raw)
      if(m.type==='commandResult')ws.receipts.push(m)
      if(m.type==='state')ws.state=m
    }
    room.connect(ws,{id,name:'Test'+id})
    ws.command=m=>ws.emit('message',JSON.stringify(m))
    return ws
  }
  const a=join(1)
  a.command({type:'size',count:8})
  const peers=[a,...Array.from({length:7},(_,i)=>join(i+2))]
  a.command({type:'start'})
  peers.forEach((ws,i)=>ws.command(i===1?{type:'spell',spell:'exhaust',to:0}:
    {type:'spell',spell:'ward',to:i%2,seq:101+i}))
  assert.equal(peers[1].receipts.length,0)
  for(const [i,ws] of peers.entries())if(i!==1){
    assert.equal(ws.receipts.length,1)
    const receipt=ws.receipts[0]
    assert.equal(receipt.seq,101+i)
    assert.equal(receipt.blocked,i!==0&&i!==3)
    assert.equal(!!receipt.message,receipt.blocked)
  }
  // Watching forces a shared frame without advancing simulation time.
  const spectator=new EventEmitter()
  spectator.readyState=1
  spectator.send=()=>{}
  room.watch(spectator,{id:20})
  assert.equal(a.state.forts[0].shield,100)
  assert.equal(a.state.forts[0].exhaustUntil,150)
  assert.equal(a.state.players[2].cooldowns.ward,0)
  assert.equal(a.state.players[0].cooldowns.ward,900)
})

test('Nur das jüngste Ziel gilt, auch bei verzögerten Quittungen und Halt',()=>{
  const f=new CommandFeedback(),hero={goal:{x:1,y:2}}
  const move=x=>f.begin({type:'hero',action:'move',x,y:2},{x,y:2},x)
  const first=move(10),second=move(20),last=move(30)
  assert.equal(f.receive({seq:second.seq,goal:hero.goal,tick:1},35),undefined)
  assert.deepEqual(f.destination(hero,2),{x:30,y:2})
  const goal={x:29,y:5}
  assert.equal(f.receive({seq:last.seq,tick:2,goal},40),'route')
  assert.equal(f.destination(hero,2),goal)
  assert.equal(f.destination({goal:null},3),null)
  const stop=f.begin({type:'hero',action:'stop'},null,50)
  assert.equal(f.destination(hero,2),null)
  f.receive({seq:stop.seq,tick:2,goal:null},51)
  assert.equal(f.receive({seq:first.seq,tick:1,goal},52),undefined)
  assert.equal(f.receive({seq:last.seq,tick:2,goal},53),undefined)
  assert.equal(f.destination(hero,2),null)
  const attack=f.begin({type:'hero',action:'attack',unit:5},goal,55)
  assert.equal(f.target(hero,2).unit,5)
  f.receive({seq:attack.seq,tick:2,goal},57)
  assert.equal(f.target({foe:null},3).unit,null)
})

test('Fehler und Reichweite verschwinden beim nächsten Auftrag, Schutz bleibt unabhängig',()=>{
  const f=new CommandFeedback()
  const ward=f.begin({type:'spell',spell:'ward',to:0},null,1)
  const cast=()=>f.begin({type:'hero',action:'skill'},null,2)
  const skill=cast()
  assert.equal(cast(),null)
  f.receive({seq:skill.seq,message:'Keine Feinde in Reichweite.',range:true},10)
  assert.equal(f.skill.range,true)
  f.begin({type:'hero',action:'castle',to:1},{x:12,y:18},11)
  assert.equal(f.skill,null)
  const later=cast()
  f.clearHero()
  assert.equal(f.receive({seq:later.seq,message:'alt'},12),undefined)
  assert.equal(f.receive({seq:ward.seq,blocked:true,message:'Schon geschützt'},13),'ward')
  assert.equal(f.ward.blocked,true)
  f.reset()
  assert.equal(f.ward,null)
  assert.notEqual(cast().seq,skill.seq)
})
