import {spawn} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import WebSocket from '../app/node_modules/ws/wrapper.mjs'
import assert from 'node:assert/strict'

export async function partyClients(t,{exe,ratings=false}={}){
  const mocks=ratings?['--experimental-test-module-mocks','--disable-warning=ExperimentalWarning','--import','./tests/ratings-fixture.mjs']:[]
  const server=spawn(exe||process.execPath,exe?['--test']:[...mocks,'app/server.mjs','--test'],{
    cwd:new URL('../',import.meta.url),windowsHide:true
  })
  const sockets=[],errors=[]
  let log=''
  t.after(()=>{
    for(const ws of sockets)ws.terminate()
    server.kill()
  })
  server.stdout.on('data',data=>{log+=data})
  server.stderr.on('data',data=>errors.push(String(data)))
  server.on('error',e=>errors.push(e.message))
  async function until(check,attempts=500){
    for(let i=0;i<attempts;i++){
      assert.deepEqual(errors,[])
      const value=check()
      if(value)return value
      await wait(20)
    }
    assert.fail('Timeout '+check)
  }
  // A fresh Windows runner can spend several seconds scanning the packaged EXE.
  // Only extend the initial launch budget, not the in-game response checks.
  const url=await until(()=>log.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0],exe?3000:1000)
  async function join(name,priority){
    const origin=priority===0?url:url.replace('127.0.0.1','localhost')
    const res=await fetch(origin)
    await res.text()
    const Cookie=res.headers.get('set-cookie').split(';')[0]
    function connect(id,tab='lancade.test'+priority){
      const ws=new WebSocket(origin.replace('http','ws')+'/socket/'+id,tab,{origin,headers:{Cookie}})
      sockets.push(ws)
      const c={ws,frames:0,send:m=>ws.send(JSON.stringify(m))}
      ws.on('error',e=>errors.push(e.message))
      ws.on('message',(raw,binary)=>{
        if(binary&&id==='funtracks'){c.scene=raw;return}
        const m=JSON.parse(raw)
        if(m.type==='denied'||m.type==='error'&&!c.expectError)errors.push(m.message)
        if(m.type==='state')c.frames++
        c[m.type]=m
      })
      return c
    }
    const p=connect('party')
    await until(()=>p.me)
    p.send({type:'name',name})
    await until(()=>p.me.name===name&&p.state)
    p.series=(action,extra)=>p.send({type:'series',action,key:p.state.series?.key,...extra})
    return {connect,party:p,priority}
  }
  async function blocked(p,send){
    delete p.error
    p.expectError=true
    send()
    await until(()=>p.error)
    p.expectError=false
    assert.match(p.error.message,/nicht bereit/)
  }
  return {url,until,join,blocked}
}
