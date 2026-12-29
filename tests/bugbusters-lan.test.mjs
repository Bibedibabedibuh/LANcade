import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {partyClients} from './party-clients.mjs'
import readyPlayers from './ready-players.cjs'
import {plan} from '../app/games/bugbusters/cpu.mjs'
import {closingMs} from '../app/public/bugbusters/rules.js'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/bugbusters/index.mjs'

for(const phase of ['lobby','result'])test('Pixel Plague recovers '+phase+' once after backpressure',t=>{
 let tick,now=0,results=0
 t.mock.method(globalThis,'setInterval',fn=>{tick=fn})
 t.mock.method(performance,'now',()=>now)
 const host={id:'a',name:'A'},guest={id:'b',name:'B'}
 const game=createGame({host,onResult(){results++}})
 t.after(()=>game.close())
 function seat(user){
  const frames=[]
  const ws=Object.assign(new EventEmitter(),{readyState:1,frames,send:s=>frames.push(JSON.parse(s))})
  game.connect(ws,user)
  return ws
 }
 const a=seat(host),b=seat(guest)
 const send=m=>a.emit('message',JSON.stringify(m))
 if(phase==='lobby')b.bufferedAmount=70000
 send({type:'set',key:'mode',value:'swap'})
 send({type:'set',key:'seconds',value:60})
 b.bufferedAmount=0
 tick()
 assert.equal(b.frames.at(-1).options.mode,'swap')
 assert.equal(b.frames.at(-1).options.seconds,60)
 if(phase==='lobby')return
 send({type:'start'})
 b.bufferedAmount=70000
 for(let i=0;i<130;i++){now+=500;tick()}
 assert.equal(results,1)
 assert.equal(b.frames.at(-1).phase,'running')
 b.bufferedAmount=0
 tick();tick()
 assert.equal(b.frames.filter(f=>f.phase==='finished').length,1)
 assert.deepEqual(b.frames.at(-1).players,a.frames.at(-1).players)
 assert.equal(b.frames.at(-1).report.elapsed,a.frames.at(-1).report.elapsed+2000)
 assert.equal(results,1)
})

test('Pixel Plague session: simultaneous starts, rejoin, podium and automatic transition',async t=>{
 const {join,until}=await partyClients(t,{exe:process.env.BUG_EXE})
 const host=await join('Test A',0),guest=await join('Test B',1),party=host.party
 const game='bugbusters'
 party.series('create',{list:[game,game]})
 for(const player of [host,guest]){
  await until(()=>player.party.state.series?.phase==='pick')
  player.party.series('pick',{priority:player.priority})
 }
 await until(()=>party.state.series.players.length===2)
 party.series('start')
 await until(()=>party.state.active[game])
 function seat(person){
  const c=person.connect(game)
  c.ws.on('message',raw=>{
   const msg=JSON.parse(raw)
   if(msg.you)c.id=msg.you
   if(msg.phase)c.latest=msg
  })
  return c
 }
 const a=seat(host)
 let b=seat(guest)
 await until(()=>a.latest?.players.length===2&&b.id)
 a.send({type:'set',key:'bugs',value:9})
 await until(()=>b.latest?.options.bugs===9)
 await readyPlayers(game,[host,guest],until)
 a.send({type:'start'})
 await until(()=>a.latest.phase==='running'&&b.latest.phase==='running')
 const [first,second]=a.latest.players
 assert.equal(first.grid,second.grid)
 assert.deepEqual(first.next,second.next)
 const old=b.id
 b.ws.terminate()
 await wait(120)
 b=seat(guest)
 await until(()=>b.latest?.phase==='running')
 assert.equal(b.id,old)
 assert.equal(b.latest.round,a.latest.round)
 let seq=0,pair=0
 const deadline=Date.now()+50000
 while(a.latest.phase==='running'&&Date.now()<deadline){
  const s=a.latest,p=s.players.find(p=>p.id===a.id)
  if(s.time>=0&&p.active&&p.pair!==pair){
   pair=p.pair
   // Like the client and Board, use value-copying Uint8Array.slice for each candidate.
   const board={grid:new Uint8Array(Buffer.from(p.grid,'base64')),active:p.active,opt:s.options,pairs:p.next,index:0}
   for(const action of plan(board,2,()=>0))a.send({type:'input',action,pair,round:s.round,seq:++seq})
  }
  await wait(25)
 }
 assert.equal(a.latest.phase,'finished')
 await until(()=>b.latest?.phase==='finished'&&party.state.series?.phase==='result')
 assert.equal(a.latest.players.find(p=>p.id===a.id).left,0)
 assert.deepEqual(a.latest.players.map(p=>p.rank),b.latest.players.map(p=>p.rank))
 assert.deepEqual(a.latest.report.awards,b.latest.report.awards)
 assert.equal(a.latest.session,true)
 assert.ok(a.latest.report.elapsed<0&&a.latest.report.elapsed>=-closingMs)
 assert.ok(Math.abs(a.latest.report.elapsed-b.latest.report.elapsed)<200)
 await wait(a.latest.report.duration-a.latest.report.elapsed+150)
 for(let i=0;i<5&&party.state.series?.phase==='result';i++){
  const {step,round}=a.latest.report
  a.send({type:'nextAward',step,round})
  await wait(510)
 }
 await until(()=>party.state.series?.phase==='break')
 assert.equal(party.state.series.round,0)
})
