import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import WebSocket from '../app/node_modules/ws/wrapper.mjs'
import {programme,television} from '../app/tv.mjs'
import {shots} from '../app/public/tv-director.js'
import {partyClients} from './party-clients.mjs'

test('TV follows occupied rooms, respects the pin and yields to the session',()=>{
  const state={active:{a:{phase:'waiting'},b:{phase:'running'},c:{phase:'running'}},
    users:[{game:'a'},{game:'b'},{game:'c',watching:true}]}
  assert.equal(programme(state,'','c'),'b')
  assert.equal(programme(state,'a','b'),'a')
  state.series={phase:'playing',list:['b','c'],round:1}
  assert.equal(programme(state,'a','b'),'c')
  state.series.phase='break'
  assert.equal(programme(state,'a','b'),'')
})

test('TV discovery follows host settings and free screens',()=>{
  const tv=television(new Map())
  const enabled=on=>tv.configure({enabled:on,game:'',delay:0})
  assert(tv.accepting())
  enabled(false)
  assert(!tv.accepting())
  enabled(true)
  const screens=Array.from({length:12},()=>Object.assign(new EventEmitter(),{readyState:1,send(){}}))
  for(const screen of screens)tv.connect(screen,()=>{},()=>({}))
  assert(!tv.accepting())
  screens[0].emit('close')
  assert(tv.accepting())
})

test('camera holds, follows a lead change, skips eliminations and cycles',()=>{
  const choose=shots('kart95')
  const s={players:[{id:'one',rank:1},{id:'two',rank:2},{id:'three',rank:3}]}
  const camera=time=>choose(s,time).p.id
  assert.equal(camera(0),'one')
  assert.equal(camera(3400),'one')
  s.players[0].rank=2
  s.players[1].rank=1
  assert.equal(camera(4500),'two')
  s.players[1].eliminated=true
  assert.equal(camera(4700),'three')
  assert.equal(camera(16000),'one')
  assert.equal(choose(s,16100).ranked[0].id,'two')
})

test('TV preserves binary frames and programme cuts across same-game restarts and clears pending data on disconnect',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  let time=0
  t.mock.method(performance,'now',()=>time)
  const frames=[]
  const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,send:m=>frames.push(m)})
  const room=()=>({audience:new Map(),watch(peer){peer.send(Buffer.from([3,5]))}})
  const rooms=new Map([['test',room()]])
  const tv=television(rooms)
  tv.configure({game:'',delay:5,enabled:true})
  const state={users:[{game:'test'}],active:{test:{phase:'running'}}}
  tv.connect(ws,()=>tv.update(state),()=>({}))
  time=500
  t.mock.timers.tick(500)
  tv.remove(rooms.get('test'))
  rooms.set('test',room())
  tv.update(state)
  assert.equal(frames.length,1)
  time=5000
  t.mock.timers.tick(4500)
  assert.equal(frames.length,3)
  assert.equal(JSON.parse(frames[1].slice(1)).cut,true)
  assert.deepEqual(frames[2],Buffer.from([3,5]))
  time=5500
  t.mock.timers.tick(500)
  assert.deepEqual(frames.slice(3),frames.slice(1,3))
  const peer=[...rooms.get('test').audience.keys()][0]
  peer.send('last')
  ws.emit('close')
  assert.equal(rooms.get('test').audience.size,0)
  time=12000
  t.mock.timers.tick(6000)
  assert.equal(frames.length,5)
})

test('mobile TV may load game renderers, but not enter the player lobby or open a game socket',async t=>{
  const {url}=await partyClients(t)
  const origin=url.replace('127.0.0.1','localhost')
  const headers={'User-Agent':'Mozilla/5.0 (Linux; Android 13) Chrome/130 Mobile'}
  const res=await fetch(origin+'/tv/',{headers})
  assert.equal(res.status,200)
  await res.text()
  const cookie=res.headers.get('set-cookie').split(';')[0]
  assert.match(cookie,/^lcTV=/)
  for(const [path,Cookie,status] of [
    ['/brickstorm/?tv=1','',403],['/brickstorm/?tv=1',cookie,200],
    ['/brickstorm/',cookie,403],['/?spiel=brickstorm',cookie,403],['/',cookie,403]
  ]){
    const page=await fetch(origin+path,{headers:{...headers,Cookie}})
    await page.text()
    assert.equal(page.status,status,path)
  }
  for(const [id,Cookie] of [['tv',''],['brickstorm',cookie],['brickstorm?watch=1',cookie]]){
    const ws=new WebSocket(origin.replace('http','ws')+'/socket/'+id,{origin,headers:{...headers,Cookie}})
    t.after(()=>ws.terminate())
    await new Promise((resolve,reject)=>{
      ws.once('open',()=>reject(Error('unexpected socket upgrade: '+id)))
      ws.once('error',resolve)
    })
  }
})

test('real host, guest and two screens keep TV separate from seats and host permissions',async t=>{
  const {join,until,url}=await partyClients(t)
  const host=await join('Mika',0),guest=await join('Emil',1)
  const origin=url.replace('127.0.0.1','localhost')
  async function screen(mobile=false){
    const headers=mobile?{'User-Agent':'Mozilla/5.0 (Linux; Android 13) Chrome/130 Mobile'}:{}
    const res=await fetch(origin+'/tv',{headers})
    assert.equal(res.status,200)
    await res.text()
    const Cookie=res.headers.get('set-cookie').split(';')[0]
    assert.match(Cookie,/^lcTV=/)
    const ws=new WebSocket(origin.replace('http','ws')+'/socket/tv',{origin,headers:{...headers,Cookie}})
    t.after(()=>ws.terminate())
    ws.on('message',raw=>{
      if(raw[0]!==64)return
      const msg=JSON.parse(raw.toString().slice(1))
      if(msg.type==='programme')ws.current=msg.data
    })
    await until(()=>ws.current)
    return ws
  }
  const a=await screen(),b=await screen(true)
  await until(()=>host.party.state.tv.screens===2)
  assert.equal(a.current.users.length,2)
  assert.equal(guest.party.state.tv,undefined)
  assert.equal(a.current.origins,undefined)
  guest.party.send({type:'tv',enabled:false,game:'',delay:0})
  a.send(JSON.stringify({type:'open',game:'kickring'}))
  host.party.send({type:'open',game:'brickstorm'})
  await until(()=>host.party.enter)
  host.connect('brickstorm')
  await until(()=>a.current.game==='brickstorm'&&b.current.game==='brickstorm')
  assert.equal(host.party.state.active.kickring,undefined)
  assert.deepEqual(host.party.state.active.brickstorm.viewerKeys,[])
  assert.equal(host.party.state.active.brickstorm.ready.players.length,1)
  guest.party.send({type:'open',game:'galopp'})
  await until(()=>guest.party.enter)
  guest.connect('galopp')
  await until(()=>host.party.state.active.galopp)
  host.party.send({type:'tv',enabled:true,game:'galopp',delay:0})
  await until(()=>a.current.game==='galopp'&&b.current.game==='galopp')
  assert.equal(host.party.state.users.length,2)
  host.party.send({type:'tv',enabled:false,game:'',delay:0})
  await until(()=>a.readyState===3&&b.readyState===3)
})
