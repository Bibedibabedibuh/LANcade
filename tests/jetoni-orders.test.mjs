import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {EventEmitter,once} from 'node:events'
import {createGame} from '../app/games/jetoni/index.mjs'
import {partyClients} from './party-clients.mjs'
import readyPlayers from './ready-players.cjs'

const worker={skip:process.platform!=='win32'||!existsSync(new URL('../jetoni/JetoniEngine.exe',import.meta.url))}

// Short tray replies must neither replace regular frames nor consume events.
test('Jetoni tray acknowledgments keep the board stream and the legacy response intact',worker,async t=>{
  const {join,until}=await partyClients(t)
  const user=await join('Probe',0)
  user.party.send({type:'open',game:'jetoni'})
  await until(()=>user.party.state.active.jetoni)
  const peer=user.connect('jetoni')
  const replies=new Map(),frames=[]
  peer.ws.on('message',raw=>{
    const d=JSON.parse(raw)
    if(d.ack)replies.set(d.ack,d)
    else frames.push(d)
  })
  await until(()=>frames[0]?.players)
  const {round}=frames[0]
  peer.send({cmd:'drop',lane:2,round,idRequest:1,trayAck:true})
  await until(()=>replies.has(1))
  assert(replies.get(1).events.some(e=>e.type==='drop'))
  const before=frames.length
  let id=1
  const drag=setInterval(()=>peer.send({cmd:'tray',tray:0,trayAck:true,idRequest:++id,round}),50)
  try{
    await until(()=>replies.has(10)&&frames.slice(before).some(d=>d.coins&&d.trayAnchor===4.4))
  }finally{clearInterval(drag)}
  const ack=replies.get(10)
  assert.deepEqual(Object.keys(ack).sort(),['ack','clock','holdUntil','round','trayAck','trayAnchor'])
  assert.equal(ack.trayAnchor,4.4)
  assert.equal(ack.holdUntil-ack.clock,2500)
  peer.send({cmd:'tray',tray:700,round,idRequest:++id})
  await until(()=>replies.has(id))
  assert.equal(replies.get(id).trayAnchor,7)
  assert(replies.get(id).players)
  peer.send({cmd:'tray',tray:900,trayAck:true,round:round-1,idRequest:++id})
  await until(()=>replies.has(id))
  assert(replies.get(id).error)
  assert.equal(replies.get(id).trayAnchor,7)
})

test('Jetoni debits each request once and explains the delay between throws',worker,async t=>{
  const {join,until}=await partyClients(t)
  const people=[await join('Kasse',0),await join('Gast',1)]
  people[0].party.send({type:'open',game:'jetoni'})
  await until(()=>people[0].party.state.active.jetoni)
  function connect(person){
    const c=person.connect('jetoni')
    c.replies=[]
    c.ws.on('message',raw=>{
      c.frame=JSON.parse(raw)
      if(c.frame.ack)c.replies.push(c.frame)
    })
    c.order=(idRequest,cmd,data)=>c.send({cmd,idRequest,round:c.frame.round,...data})
    return c
  }
  const host=connect(people[0])
  await until(()=>host.frame?.mode==='demo')
  const guest=connect(people[1])
  await until(()=>guest.frame?.mode==='lobby'&&host.frame.mode==='lobby')
  await readyPlayers('jetoni',people,until)
  host.order(1,'start',{minutes:1,startCash:10,rubberBand:false})
  await until(()=>guest.frame.mode==='run'&&host.frame.mode==='run')
  host.order(2,'buy',{target:1,item:'beer'})
  await until(()=>guest.frame.fx.alcohol>0)
  guest.order(1,'drop',{lane:2})
  guest.order(2,'drop',{lane:2})
  await until(()=>guest.replies.length===2)
  host.order(30,'drop',{lane:2})
  host.order(30,'drop',{lane:2})
  await until(()=>host.replies.length===4)
  const [a,b]=host.replies.slice(-2)
  assert.deepEqual([a.players[0].cash,b.players[0].cash],[7,7])
  assert.equal(b.events.filter(e=>e.type==='drop').length,0)
  assert.match(b.error,/bereits verarbeitet/)
  assert.equal(guest.replies[0].players[1].cash,9)
  assert.equal(guest.replies[1].players[1].cash,9)
  assert.match(guest.replies[1].error,/warte/i)
  host.order(4,'drop',{lane:3})
  await until(()=>host.replies.length===5)
  assert.equal(host.replies.at(-1).players[0].cash,6)
})

test('Jetoni drops a blocked socket and restores the booked purchase on reconnect',{...worker,timeout:10000},async t=>{
  const host={id:'host-test',name:'Probe',portraitKey:'probe'}
  const game=createGame({host})
  t.after(()=>game.close())
  function connect(){
    const ws=new EventEmitter()
    ws.readyState=1
    ws.close=ws.terminate=()=>{ws.readyState=3;ws.emit('close')}
    ws.send=message=>ws.emit('frame',JSON.parse(message))
    game.connect(ws,host)
    return ws
  }
  const ws=connect(),[first]=await once(ws,'frame')
  const closed=once(ws,'close')
  ws.bufferedAmount=512*1024+1
  ws.emit('message',Buffer.from(JSON.stringify({cmd:'buy',target:0,item:'coffee',round:first.round,idRequest:1})))
  await closed
  const restored=connect(),[frame]=await once(restored,'frame')
  assert.equal(frame.players[0].cash,first.players[0].cash-2)
  assert.equal(frame.fx.cap,4)
  assert(!frame.events.some(e=>e.type==='shop'))
})
