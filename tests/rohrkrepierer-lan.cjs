const {spawn}=require('node:child_process')
const path=require('node:path')
const {setTimeout:sleep}=require('node:timers/promises')
const assert=require('node:assert/strict')
const WebSocket=require('../app/node_modules/ws')
const readyPlayers=require('./ready-players.cjs')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const sockets=[],errors=[]
let log=''
server.stdout.on('data',d=>log+=d)
server.stderr.on('data',d=>errors.push(String(d)))
server.on('error',e=>errors.push(e.message))
async function until(test){
  for(let i=0;i<500;i++){
    if(errors.length)throw Error(errors.join('\n'))
    const v=test()
    if(v)return v
    await sleep(20)
  }
  throw Error('Timeout '+test)
}
async function join(origin,i){
  const res=await fetch(origin)
  await res.text()
  const Cookie=res.headers.get('set-cookie').split(';')[0]
  function channel(key){
    const sock=new WebSocket(origin.replace('http','ws')+'/socket/'+key,{origin,headers:{Cookie}})
    sockets.push(sock)
    const client={sock,frames:0,send:m=>sock.send(JSON.stringify(m))}
    sock.on('message',raw=>{
      const m=JSON.parse(raw)
      if(m.type==='error')errors.push(m.message)
      if(m.state){
        const {columns,changes,base,rev}=m.state
        if(columns)client.columns=columns
        else if(changes){
          assert.equal(client.rev,base)
          for(const [i,slice] of changes)client.columns[i]=slice
        }
        client.rev=rev
        client.latest=m.state
        client.frames++
      }
      if(m.type)client[m.type]=m
      else {client.latest=m;client.frames++}
    })
    sock.on('error',e=>errors.push(e.message))
    return client
  }
  const party=channel('party')
  await until(()=>party.me)
  const name='Pilot'+i
  party.send({type:'name',name})
  await until(()=>party.me.name===name)
  party.send({type:'open',game:'rohrkrepierer'})
  await until(()=>party.enter)
  const c=channel('rohrkrepierer')
  await until(()=>c.latest)
  c.party=party
  c.reconnect=()=>channel('rohrkrepierer')
  return c
}
async function run(){
  const url=await until(()=>log.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0])
  const h=await join(url,0)
  const guests=await Promise.all(Array.from({length:11},(_,i)=>join(url.replace('127.0.0.1','localhost'),i+1)))
  const all=[h,...guests]
  await readyPlayers('rohrkrepierer',all,until)
  await until(()=>all.every(c=>c.latest.players.length===12))
  assert.equal(new Set(all.map(c=>c.welcome.id)).size,12)
  h.send({type:'start',round:0})
  await until(()=>all.every(c=>c.latest.tick>=0))
  for(const [i,c] of all.entries()){
    const m={type:'input',dir:0,round:1,angle:i%2?128:52,weapon:i%3,adjust:true,power:i===0?12:68,tick:c.latest.tick}
    c.send({...m,seq:1,action:'down'})
    c.send({...m,seq:2,action:'up'})
  }
  await until(()=>all.every(c=>c.latest.players.every(p=>p.shots===1)))
  await until(()=>h.latest.tick>245)
  assert.ok(h.rev>0)
  const lost=all[3]
  lost.sock.close()
  await until(()=>h.latest.players.some(p=>!p.online))
  all[3]=lost.reconnect()
  await until(()=>all[3].latest?.players.every(p=>p.online))
  assert.equal(all[3].welcome.id,lost.welcome.id)
  await until(()=>h.latest.tick>275&&all.every(c=>c.rev===h.rev))
  for(const c of all)assert.deepEqual(c.columns,h.columns)
  assert.deepEqual(errors,[])
  console.log('OK · 12 unabhängige WebSockets, 12 Schüsse, Wiedereinstieg, identisches Gelände',h.rev)
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{
  for(const ws of sockets)ws.terminate()
  server.kill()
})
