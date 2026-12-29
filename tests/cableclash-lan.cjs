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
server.stderr.on('data',d=>console.log(String(d)))
server.on('error',e=>errors.push(e.message))
async function until(test){
  for(let i=0;i<1000;i++){
    if(errors.length)throw Error(errors.join('\n'))
    const value=test()
    if(value)return value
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
    const client={sock,send:m=>sock.send(JSON.stringify(m)),ticks:new Map()}
    sock.on('message',raw=>{
      const m=JSON.parse(raw)
      if(m.type==='error')errors.push(m.message)
      client[m.type]=m.state??m
      if(m.state?.tick>0)client.ticks.set(m.state.tick,m.state.players.map(p=>p.body))
    })
    sock.on('error',e=>errors.push(e.message))
    return client
  }
  const party=channel('party')
  await until(()=>party.me)
  const name='Kabel'+i
  party.send({type:'name',name})
  await until(()=>party.me.name===name)
  const game=i===1?'kabelsalat':'cableclash'
  party.send({type:'open',game})
  await until(()=>party.enter)
  assert.equal(party.enter.game,'cableclash')
  const c=channel(game)
  await until(()=>c.state)
  c.party=party
  c.reconnect=()=>channel('cableclash')
  return c
}
async function run(){
  const url=await until(()=>log.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0])
  for(const [old,current] of [['kabelsalat/','cableclash/'],['kabelArt.webp','cableclashArt.webp']]){
    const res=await fetch(url+'/'+current)
    assert.equal(res.status,200)
    const legacy=await fetch(url+'/'+old)
    assert.equal(legacy.status,200)
    assert.equal(legacy.headers.get('etag'),res.headers.get('etag'))
    await Promise.all([res.arrayBuffer(),legacy.arrayBuffer()])
  }
  const h=await join(url,0)
  const guests=await Promise.all(Array.from({length:11},(_,i)=>join(url.replace('127.0.0.1','localhost'),i+1)))
  const all=[h,...guests]
  await readyPlayers('cableclash',all,until)
  await until(()=>all.every(c=>c.state.players.length===12))
  assert.equal(new Set(all.map(c=>c.welcome.id)).size,12)
  h.send({type:'config',wrap:true,tunnels:true,obstacles:true})
  await until(()=>all.every(c=>c.state.options.wrap&&c.state.options.tunnels&&c.state.options.obstacles))
  h.send({type:'start',serial:0})
  await until(()=>all.every(c=>c.state.phase==='running'))
  assert.ok(h.state.portals.length===6&&h.state.blocks.length>0)
  for(const c of all){
    assert.deepEqual(c.state.portals,h.state.portals)
    assert.deepEqual(c.state.blocks,h.state.blocks)
  }
  const turn={type:'turn',round:1,tick:0,dir:1,seq:1}
  all.forEach(c=>c.send(turn))
  await until(()=>all.every(c=>c.ack?.accepted))
  await until(()=>all.every(c=>c.ticks.has(3)))
  for(const c of all)assert.deepEqual(c.ticks.get(3),h.ticks.get(3))
  const g=guests[0]
  g.send({...turn,seq:2})
  await until(()=>g.ack.accepted===false)
  assert.equal(g.ack.requestSeq,2)
  assert.equal(g.ack.seq,1)
  g.sock.terminate()
  await until(()=>h.state.players.some(p=>!p.online))
  const back=g.reconnect()
  await until(()=>back.state?.players.length===12)
  assert.equal(back.welcome.id,g.welcome.id)
  assert.deepEqual(back.state.portals,h.state.portals)
  assert.deepEqual(back.state.blocks,h.state.blocks)
  assert(back.state.players.every(p=>p.online))
  h.party.send({type:'series',action:'create',list:['kabelsalat','cableclash'],closeOpen:true})
  const plan=await until(()=>h.party.state?.series)
  assert.deepEqual(plan.list,['cableclash','cableclash'])
  assert.deepEqual(errors,[])
  console.log('PASS assets, 12 LAN sessions, legacy and new sockets, movement, late turn, reconnect, plan')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{
  for(const s of sockets)s.terminate()
  server.kill()
})
