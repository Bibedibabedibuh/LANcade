// No real helper is launched. The only stream receiving a key is in memory.
import test from 'node:test'
import assert from 'node:assert/strict'
import {once,EventEmitter} from 'node:events'
import {PassThrough} from 'node:stream'
import {createPartyWifi} from '../app/party-wifi.mjs'

function setup({accept=true,deadline=2000,enabled=true}={}){
  const events=new EventEmitter()
  const fake={runs:0,states:[],accept}
  fake.wifi=createPartyWifi({
    port:()=>8793,enabled,deadline,
    notify(s){fake.states.push(s);events.emit(s.phase,s)},
    hasAddress:()=>fake.accept,
    run(){
      fake.runs++
      const child=fake.child=new EventEmitter()
      child.stdout=new PassThrough()
      child.stdin=new PassThrough()
      child.stdin.on('data',data=>{
        const line=data.toString()
        if(line.startsWith('START '))fake.command=line.trim().split(' ')
        if(line==='STOP\n') {
          fake.stopCount=(fake.stopCount||0)+1
          child.stdout.end('STOPPED\n')
          setImmediate(()=>child.emit('close',0))
        }
      })
      return child
    }
  })
  fake.wait=phase=>once(events,phase).then(([s])=>s)
  fake.line=line=>fake.child.stdout.write(line+'\n')
  fake.start=()=>fake.wifi.start()
  fake.stop=()=>fake.wifi.stop()
  return fake
}

test('disabled mode has no subprocess',()=>{
  const f=setup({enabled:false})
  f.start()
  assert.equal(f.runs,0)
  assert.equal(f.wifi.status().error,'DISABLED')
})
test('concurrent starts create one temporary network and reset is idempotent',async()=>{
  const f=setup()
  f.start();f.start()
  assert.equal(f.runs,1)
  assert.equal(f.command.length,6)
  assert.equal(f.command[4],'8793')
  assert.equal(+f.command[5],process.pid)
  assert.equal(f.command.slice(1,3).join(' '),'LANCADE join')
  assert.match(f.command[3],/^[A-Za-z0-9]{16}$/)
  f.line('STARTING')
  assert.equal(f.wifi.status().stage,'filter')
  f.line('PROTECTED')
  assert.equal(f.wifi.status().stage,'address')
  f.line('READY 192.168.252.1')
  f.line('CLIENTS 3')
  assert.equal(f.wifi.status().clients,3)
  assert.equal(f.wifi.status().ssid,'LANCADE join')
  assert.equal(f.wifi.status().password,f.command[3])
  const ready=f.wait('off')
  f.stop();f.stop()
  assert.equal(f.stopCount,1)
  assert.deepEqual(await ready,{phase:'off'})
  assert(f.states.every(s=>s.phase==='on'||!s.password))
})
for(const [line,error] of [
  ['ERROR CANCELLED','CANCELLED'],['ERROR PROTECTION','PROTECTION'],
  ['READY 192.168.252.1','PROTECTION'],
  ['EXTERNAL 192.168.137.1','BUSY'],['ERROR UNKNOWN','FAILED'],
  ['READY 127.0.0.1','NO_IP'],['READY 8.8.8.8','NO_IP'],
  ['READY 192.168.299.1','NO_IP'],['READY ::1','NO_IP']
]){
  test('no QR after '+line,async()=>{
    const f=setup(),done=f.wait('failed')
    f.start()
    f.line(line)
    assert.equal((await done).error,error)
    assert(!f.states.some(s=>s.password||s.phase==='on'))
  })
}
test('timeout stops an unresponsive startup',async()=>{
  const f=setup({deadline:50}),done=f.wait('failed')
  f.start()
  assert.equal((await done).error,'TIMEOUT')
  assert.equal(f.stopCount,1)
})
test('loss of the helper invalidates the displayed key',async()=>{
  const f=setup()
  f.start()
  f.line('PROTECTED')
  f.line('READY 172.24.0.1')
  f.child.emit('close',1)
  assert.deepEqual(f.wifi.status(),{phase:'failed',error:'ABORTED'})
})
test('loss of the assigned IP shuts the AP down',async()=>{
  const f=setup(),done=f.wait('failed')
  f.start()
  f.line('PROTECTED')
  f.line('READY 192.168.181.1')
  f.accept=false
  assert.equal((await done).error,'IP_LOST')
  assert.equal(f.stopCount,1)
})

