import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setTimeout as wait } from 'node:timers/promises'
import { WebSocket, WebSocketServer } from '../app/node_modules/ws/wrapper.mjs'
import { createGame } from '../app/games/kickring/index.mjs'
const user=i=>({id:'player'+i,name:'Spieler '+i,host:i===0})
const game=createGame({host:user(0)})
const server=new WebSocketServer({host:'127.0.0.1',port:0})
await once(server,'listening')
server.on('connection',(ws,req)=>game.connect(ws,user(Number(req.url.slice(1)))))
async function until(test,msg='timeout') {
  for(let i=0;i<500;i++) {
    if(test()) return
    await wait(10)
  }
  assert.fail(msg)
}
async function connect(i) {
 const c={ws:new WebSocket('ws://127.0.0.1:'+server.address().port+'/'+i)}
 c.ws.on('message',raw=>{
  const m=JSON.parse(raw)
  if(m.id!=null)c.id=m.id
  else c.view=m
 })
 c.send=m=>c.ws.send(JSON.stringify(m))
 await once(c.ws,'open')
 c.send({type:'join',f:i%3})
 await until(()=>c.view)
 return c
}
try {
 assert.deepEqual(game.status().names,['Spieler 0'])
 assert.equal(game.status().max,12)
 const phones=await Promise.all(Array.from({length:12},(_,i)=>connect(i)))
 const host=phones[0], guest=phones[1]
 const team=()=>host.view.teams.find(t=>t.id===guest.id)
 await until(()=>host.view.teams.length===12 && team()?.name===user(1).name)
 assert.equal(host.view.fields,1)
 assert.equal(host.view.stunMs,820)
 guest.send({num:2,sec:300,ballCount:3,fields:2,stunMs:1300,goalMs:1050})
 guest.send({type:'start'})
 await wait(100)
 assert.equal(host.view.ballCount,1)
 assert.equal(host.view.sec,120)
 assert.equal(host.view.num,12)
 assert.equal(host.view.stunMs,820)
 assert.equal(game.status().phase,'lobby')
 assert.equal(host.view.goalMs,2050)
 for(const goalMs of [1050,2050,1050]){
  host.send({goalMs})
  await until(()=>phones.every(c=>c.view.goalMs===goalMs),'goal timing not broadcast')
 }
 host.send({goalMs:0})
 host.send({goalMs:'2050'})
 for(const stunMs of [1300,820,1900]){
  host.send({stunMs})
  await until(()=>phones.every(c=>c.view.stunMs===stunMs),'stun setting not broadcast')
 }
 for(const stunMs of [0,1000,2000,1300.5,'1300',null]){
  // A separate valid setting confirms receipt of the preceding invalid value.
  const sec=host.view.sec===120?180:120
  host.send({stunMs})
  host.send({sec})
  await until(()=>host.view.sec===sec)
  assert.equal(host.view.stunMs,1900)
 }
 host.send({num:99,fields:3,sec:60,size:2,obstacles:2,ballCount:3})
 host.send({type:'start'})
 await until(()=>host.view.p)
 assert.equal(game.status().phase,'running')
 assert.equal(host.view.goalMs,1050)
 host.send({goalMs:2050})
 assert.equal(host.view.fields,1)
 assert.equal(host.view.p.length,24)
 assert(host.view.teams.every(t=>t.a===0 && t.f===0))
 assert.equal(host.view.size,2)
 assert.equal(host.view.obstacles,2)
 assert.equal(host.view.balls.length,3)
 assert.equal(host.view.stunMs,1900)
 const watcher=await connect(12)
 assert.equal(watcher.view.stunMs,1900)
 assert(!watcher.view.teams.some(t=>t.id===watcher.id))
 assert.equal(game.status().count,12)
 guest.send({type:'pause'})
 await until(()=>host.view.delay<=0)
 assert.equal(host.view.paused,false)
 // Deliberately malformed axes cannot throw or poison the physics engine.
 guest.send({type:'input',x:{toString:null},y:'bad'})
 guest.send({type:'input',tackle:true,x:1,press:42})
 guest.send({type:'input'})
 await until(()=>team().cd>0)
 assert.equal(team().ack[0],42)
 assert(host.view.ev.some(e=>e[0]===team().ack[1]&&e[1]==='dash'&&host.view.teams[e[4]].id===guest.id))
 assert(team().block)
 assert(host.view.p.flat().every(Number.isFinite))
 const guestSeat=guest.id
 guest.ws.terminate()
 await once(guest.ws,'close')
 const resumed=await connect(1)
 assert.equal(resumed.id,guestSeat)
 assert.equal(resumed.view.goalMs,1050)
 assert.equal(resumed.view.stunMs,1900)
 assert(resumed.view.teams.some(t=>t.id===guestSeat))
 host.send({stunMs:820})
 host.send({type:'pause'})
 await until(()=>resumed.view.paused)
 assert.equal(resumed.view.stunMs,1900)
 host.send({stunMs:1300})
 const clock=resumed.view.time
 await wait(150)
 assert.equal(resumed.view.time,clock)
 const oldClosed=once(resumed.ws,'close')
 const replacement=await connect(1)
 assert.equal((await oldClosed)[0],4002)
 assert.equal(replacement.id,guestSeat)
 game.leave(user(1))
 await until(()=>game.status().count===11)
 host.send({type:'lobby'})
 await until(()=>!watcher.view.p && watcher.view.teams.some(t=>t.id===watcher.id))
 assert.equal(watcher.view.stunMs,1900)
 assert.equal(game.status().count,12)
 game.leave(user(0))
 assert.equal(game.status().count,12)
 const hostAgain=await connect(0)
 assert.equal(hostAgain.id,0)
 hostAgain.send({type:'start',fields:2,f:2})
 await until(()=>hostAgain.view.p)
 assert.equal(hostAgain.view.fields,1)
 assert.equal(hostAgain.view.stunMs,1900)
 assert.equal(hostAgain.view.p.length,24)
 const before=hostAgain.view.delay
 hostAgain.ws.terminate()
 await until(()=>watcher.view.delay<before)
 const standby=await connect(0)
 assert.equal(standby.id,0)
 assert(standby.view.p)
 console.log('PASS one fielder + keeper, 12 seats + spectator, permissions, tap latching, controls, pause, reconnect, duplicate tabs, host migration back to the lobby, continuing server-side play')
} finally {
 game.close()
 server.close()
}
