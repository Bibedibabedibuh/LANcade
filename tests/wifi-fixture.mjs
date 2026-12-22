// Only wifi-browser.cjs launches this isolated server. No AP, no elevation,
// no external listening address and no changes to the host network.
import {syncBuiltinESMExports} from 'node:module'
import cp from 'node:child_process'
import os from 'node:os'
import http from 'node:http'
import {EventEmitter} from 'node:events'
import {PassThrough} from 'node:stream'
import {createInterface} from 'node:readline'
import assert from 'node:assert/strict'

assert(process.send && process.permission && !process.permission.has('child'),
  'Launch this mock from wifi-browser.cjs with the Node permission model enabled.')
process.on('disconnect',()=>process.exit(0))
const listen = http.Server.prototype.listen
let port
http.Server.prototype.listen = function(requested) {
  port = requested
  assert(Number.isInteger(port))
  if(!this.hasFixtureListener)this.once('listening',()=>{
    assert.equal(this.address().address,'127.0.0.1')
    process.send({event:'listening',port})
  })
  // Existing sessions use the prior LAN. New guest sessions during the
  // simulation enter through the mock Wi-Fi interface.
  if(!this.hasFixtureListener)for(const event of ['request','upgrade'])this.prependListener(event,req=>{
    if(req.headers.host==='localhost:'+port)
      Object.defineProperty(req.socket,'localAddress',{value:enabled?testIp:'127.0.0.1',configurable:true})
  })
  this.hasFixtureListener = true
  return listen.call(this,port,'127.0.0.1')
}

const ipv4 = address => [{address,family:'IPv4',internal:false,netmask:'255.255.255.0'}]
const testIp = '192.168.221.1'
let enabled = false, next = 'ok'
os.networkInterfaces = () => ({
  Ethernet:ipv4('192.168.10.15'),'Ethernet 2':ipv4('10.77.0.23'),
  ...(enabled ? {'Wi-Fi Direct':ipv4(testIp)} : {})
})
process.on('message',({mode})=>{
  assert(['ok','stall','protection','unconfirmed','delayed'].includes(mode))
  next = mode
  process.send({event:'mode',mode})
})

cp.spawn = exe => {
  assert.match(exe,/[\\/]PartyWifi\.exe$/i)
  const child = new EventEmitter()
  child.stdin = new PassThrough()
  child.stdout = new PassThrough()
  let closed = false
  function finish(reason) {
    if(closed)return
    closed = true
    enabled = false
    child.stdout.end(next==='unconfirmed'?'ERROR STOP_UNCONFIRMED\n':'STOPPED\n')
    process.send({event:'closed',reason,time:Date.now()})
    setImmediate(()=>child.emit('close',0))
  }
  child.kill = ()=>finish('killed')
  createInterface({input:child.stdin}).on('line',line=>{
    if(line==='STOP')return finish('stop')
    const [,ssid,password,requestedPort,pid] = /^START (LANCADE join) (\w+) (\d+) (\d+)$/.exec(line)
    assert.equal(ssid,'LANCADE join')
    assert.match(password,/^[A-Za-z0-9]{16}$/)
    assert.equal(Number(requestedPort),port)
    assert.equal(Number(pid),process.pid)
    assert(!enabled)
    process.send({event:'start',ssid,password})
    child.stdout.write('STARTING\n')
    if(next==='stall')return
    if(next==='protection'){
      child.stdout.write('ERROR PROTECTION\n')
      return finish('protection')
    }
    enabled = true
    child.stdout.write('PROTECTED\n')
    if(next==='delayed')return
    child.stdout.write('READY '+testIp+'\nCLIENTS 0\n')
  })
  child.stdin.once('end',()=>finish('eof'))
  return child
}
syncBuiltinESMExports()
process.argv.push('--no-browser')
await import('../app/server.mjs')
