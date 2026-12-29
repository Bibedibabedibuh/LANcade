import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/funtracks/index.mjs'

const host={id:'host',name:'Pilot A'},guest={id:'guest',name:'Pilot B'}
function client(room,user){
  const messages=[]
  const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,
    send(packet){if(typeof packet==='string')messages.push(JSON.parse(packet))},
    close(){this.readyState=3;this.emit('close')},
    command(data){this.emit('message',Buffer.from(JSON.stringify({round:1,...data})))},
    replies(){return messages.filter(m=>m.type==='turboReply')},
    snapshot(){return messages.findLast(m=>m.type==='state')?.state}
  })
  room.connect(ws,user)
  return ws
}
function match(t){
  let frame
  const room=createGame({host,clock:()=>100,engine:(_,fn)=>{frame=fn;return ()=>{}}})
  t.after(()=>room.close())
  const a=client(room,host),b=client(room,guest)
  a.command({type:'start',round:0})
  const empty=Buffer.alloc(0)
  const step=()=>frame({elapsed:84,start:-1,poses:Buffer.alloc(320),cameras:Buffer.alloc(64),pages:empty,meshes:empty,palette:empty,
    cars:[0,1].map(i=>({charge:100,model:i,laps:0,speed:0,turbo:0,rank:i+1}))})()
  return {a,b,room,step}
}
test('An already consumed turbo press must not fire a second time after release',t=>{
  const {a,b,step}=match(t)
  const press={type:'input',mask:64,seq:7}
  b.command(press)
  b.command({type:'input',mask:0})
  assert.equal(step()[1],64)
  assert.equal(step()[1],0)
  b.command(press)
  assert.equal(step()[1],0)
  b.command({...press,seq:6})
  assert.equal(step()[1],0)
  assert.equal(b.replies().length,1)
  assert.deepEqual(a.replies(),[])
  b.command({...press,seq:8})
  assert.equal(step()[1],64)
})
test('Replacement tab keeps the seat, clears held input and can restart its sequence',t=>{
  const {b,room,step}=match(t)
  b.command({type:'input',mask:68,seq:9})
  assert.equal(step()[1],68)
  const replacement=client(room,guest)
  assert.equal(replacement.snapshot().players.find(p=>p.id===guest.id).slot,1)
  b.command({type:'retire'})
  b.command({type:'input',mask:8})
  assert.equal(step()[1],0)
  replacement.command({type:'input',mask:64,seq:1})
  assert.equal(step()[1],64)
  step()
  assert.deepEqual(replacement.replies().map(m=>m.seq),[1])
})
