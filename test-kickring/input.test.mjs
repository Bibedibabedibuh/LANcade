import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import {createGame} from '../app/games/kickring/index.mjs'
import {Match} from '../app/public/kickring/game.js'

class Client extends EventEmitter {
 readyState=1
 bufferedAmount=0
 send(raw){this.view=JSON.parse(raw)}
 close(){this.readyState=3;this.emit('close')}
 command(msg){this.emit('message',Buffer.from(JSON.stringify(msg)))}
}
async function setup(t){
 const host={id:'synthetic',name:'Test'}
 const room=createGame({host})
 t.after(()=>room.close())
 let match
 const update=Match.prototype.update
 t.mock.method(Match.prototype,'update',function(dt,inputs){
  if(!match){match=this;match.delay=0;match.b.owner=0;match.b.last=0}
  update.call(this,dt,inputs)
 })
 const connect=()=>{const c=new Client();room.connect(c,host);return c}
 const client=connect()
 const until=async fn=>{
  for(let i=0;i<400;i++){if(fn())return;await wait(5)}
  assert.fail('match did not reach expected state')
 }
 client.command({type:'start'})
 await until(()=>match?.step>0)
 return {client,connect,match,until}
}
test('tab replacement cannot release a held power shot',async t=>{
 const {client,connect,match,until}=await setup(t)
 client.command({type:'input',shoot:true})
 await until(()=>match.teams[0].charge>=.55)
 const step=match.step
 connect()
 await until(()=>match.step>step+2)
 assert.equal(match.b.owner,0)
 assert.equal(match.teams[0].charge,0)
 assert(!match.ev.some(e=>e[1]==='kick'))
})
test('old round and duplicate inputs cannot trigger a new tackle',async t=>{
 const {client,match,until}=await setup(t)
 Object.assign(match.b,{owner:-1,x:0,y:150})
 const command={type:'input',round:1,seq:1,tackle:true,x:1}
 client.command({...command,round:0,seq:99})
 const step=match.step
 await until(()=>match.step>step)
 assert.equal(match.teams[0].cd,0)
 client.command(command)
 await until(()=>match.teams[0].cd>0)
 match.teams[0].cd=0
 const next=match.step
 client.command(command)
 await until(()=>match.step>next)
 assert.equal(match.teams[0].cd,0)
 client.command({...command,seq:2})
 await until(()=>match.teams[0].cd>0)
})
