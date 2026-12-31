const {spawn}=require('node:child_process')
const path=require('node:path')
const {setTimeout:sleep}=require('node:timers/promises')
const assert=require('node:assert/strict')
const WebSocket=require('../app/node_modules/ws')
const readyPlayers=require('./ready-players.cjs')
const matrix=process.argv.includes('--matrix')
const binary=process.argv.slice(2).find(arg=>arg!=='--matrix')
const exe=binary&&path.resolve(binary)
const servers=[]
function startServer(){
  const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
  servers.push(server)
  let log=''
  server.stdout.on('data',d=>log+=d)
  server.stderr.on('data',d=>errors.push(String(d)))
  server.on('error',e=>errors.push(e.message))
  return until(()=>log.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0])
}
const sockets=[],errors=[]
async function until(test,ms=15000){
  const end=Date.now()+ms
  while(Date.now()<end){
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
      if(m.type==='state'&&m.state){client.latest=m.state;client.frames++;client.drive?.(m.state)}
      else if(m.type)client[m.type]=m
      else {client.latest=m;client.frames++}
    })
    sock.on('error',e=>errors.push(e.message))
    return client
  }
  const party=channel('party')
  await until(()=>party.me)
  const name='Flieger'+i
  party.send({type:'name',name})
  await until(()=>party.me.name===name)
  const game=i===1?'duesenchaos':'jetpackjumble'
  party.send({type:'open',game})
  await until(()=>party.enter)
  assert.equal(party.enter.game,'jetpackjumble')
  const c=channel(game)
  await until(()=>c.latest)
  c.party=party
  c.reconnect=()=>channel('jetpackjumble')
  return c
}
async function run(n){
  const url=await startServer()
  const h=await join(url,0)
  const guests=await Promise.all(Array.from({length:n-1},(_,i)=>join(url.replace('127.0.0.1','localhost'),i+1)))
  const all=[h,...guests]
  await readyPlayers('jetpackjumble',all,until)

  await until(()=>all.every(c=>c.latest.players.length===n))
  const ids=all.map(c=>c.welcome.id)
  assert.equal(new Set(ids).size,n)
  assert.ok(all.every(c=>c.latest.mode==='party'))
  const mode=n%2?'classic':'party'
  h.send({type:'mode',mode:'classic'})
  await until(()=>all.every(c=>c.latest.mode==='classic'))
  guests[0].send({type:'mode',mode:'party'})
  h.send({type:'mode',mode:'invalid'})
  if(mode==='party')h.send({type:'mode',mode})
  await until(()=>all.every(c=>c.latest.mode===mode))
  h.send({type:'start',round:0})
  await until(()=>all.every(c=>c.latest.phase==='running'&&c.latest.tick>=8))
  h.send({type:'mode',mode:mode==='classic'?'party':'classic'})
  all.forEach((c,i)=>{
    const msg={type:'move',down:i%2===1,seq:7,round:1,tick:c.latest.tick}
    c.send(msg)
    c.send({...msg,seq:6,down:i%2===0})
  })
  await until(()=>all.every(c=>c.latest.tick>24))
  for(const c of all){
    assert.equal(c.latest.seed,h.latest.seed)
    assert.equal(c.latest.mode,mode)
    assert.equal(c.latest.players.length,n)
    for(const [i,id] of ids.entries()){
      const p=c.latest.players.find(p=>p.id===id)
      assert.equal(p.down,i%2===1)
      assert.equal(p.seq,7)
      assert.equal(p.bot,undefined)
    }
  }
  // The host stays on the runway through the first four coins. Compare
  // their authoritative timestamps independently of packet arrival time.
  const opening=c=>c.latest.players.find(p=>p.id===ids[0]).picked.filter(([i])=>i<4)
  await until(()=>all.every(c=>opening(c).length===4))
  const first=opening(h)
  assert.deepEqual(first.map(([i])=>i),[0,1,2,3])
  for(const c of guests)assert.deepEqual(opening(c),first)
  const guest=guests.at(-1)
  guest.sock.terminate()
  const current=()=>h.latest.players.find(p=>p.id===guest.welcome.id)
  await until(()=>!current().online)
  const before=current().x
  const resumed=guest.reconnect()
  await until(()=>resumed.latest&&current().online)
  assert.equal(resumed.welcome.id,guest.welcome.id)
  assert.equal(resumed.latest.mode,mode)
  assert.ok(current().x>=before)
  assert.equal(h.latest.players.length,n)
  assert.deepEqual(errors,[])
  resumed.send({type:'move',down:true,seq:8,round:1,tick:resumed.latest.tick})
  await until(()=>current().seq===8)
  resumed.send({type:'move',down:false,seq:9,round:1,tick:-180})
  resumed.send({type:'move',down:false,seq:10,round:0,tick:resumed.latest.tick})
  const at=h.latest.tick
  await until(()=>h.latest.tick>at+5)
  assert.equal(current().seq,8)
  console.log('OK · '+n+' WebSockets, gleiche Strecke, Sammelzeitpunkte, Eingaben, Wiederverbindung, verspätete Pakete')
}
async function test(){
  if(!matrix)return run(12)
  // A matrix tests the player counts on independent servers. Keep at most
  // three desktop bundles in memory at once and close each completed batch.
  for(let n=2;n<=12;n+=3){
    await Promise.all(Array.from({length:Math.min(3,13-n)},(_,i)=>run(n+i)))
    for(const s of sockets.splice(0))s.terminate()
    for(const server of servers.splice(0))server.kill()
  }
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{
  for(const s of sockets)s.terminate()
  for(const server of servers)server.kill()
})
