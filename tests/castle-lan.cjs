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
    const client={frames:0,send:m=>sock.send(JSON.stringify(m))}
    sock.on('message',raw=>{
      const m=JSON.parse(raw)
      if(m.type==='error')errors.push(m.message)
      client[m.type]=m
      if(m.type==='state')client.frames++
    })
    sock.on('error',e=>errors.push(e.message))
    return client
  }
  const party=channel('party')
  await until(()=>party.me)
  const name='Spieler'+i
  party.send({type:'name',name})
  await until(()=>party.me.name===name)
  party.send({type:'open',game:'castle'})
  await until(()=>party.enter)
  const c=channel('castle')
  await until(()=>c.room)
  c.party=party
  c.reconnect=()=>channel('castle')
  return c
}
async function run(){
  const url=await until(()=>log.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0])
  const h=await join(url,0)
  const guests=await Promise.all(Array.from({length:11},(_,i)=>join(url.replace('127.0.0.1','localhost'),i+1)))
  const all=[h,...guests]
  await readyPlayers('castle',all,until)
  await until(()=>all.every(c=>c.room.seats.length===12))
  assert.equal(new Set(all.map(c=>c.room.id)).size,12)
  h.send({type:'set',key:'mode',value:2})
  h.send({type:'set',key:'wait',value:5})
  all.forEach((c,i)=>h.send({type:'team',id:c.room.id,team:i%3+1}))
  h.send({type:'start'})
  await until(()=>all.every(c=>c.state))
  all.forEach((c,i)=>{
    assert.equal(c.state.scores.length,3)
    assert.equal(c.state.team.heroes.length,4)
    assert.equal(c.state.team.id,i%3+1)
    c.send({type:'move',x:700+i*5,y:620})
  })
  await until(()=>all.every(c=>c.state.wave===1))
  assert.equal(new Set(all.map(c=>c.state.team.mobs[0].skin)).size,1)
  h.send({type:'curse',i:0,team:2})
  await until(()=>all[1].state.team.rush>0)
  assert.equal(all[2].state.team.rush,0)
  const back=guests[0].reconnect()
  await until(()=>back.state)
  assert.equal(back.room.id,guests[0].room.id)
  assert.equal(back.state.team.id,2)
  assert.ok(all.every(c=>c.frames>=45))
  const active=[h,back,...guests.slice(1)]
  h.send({type:'finish'})
  await until(()=>active.every(c=>c.report))
  assert.equal(h.report.entries.length,3)
  assert.equal(h.report.players.length,12)
  assert.ok(h.report.awards.some(a=>a.title==='Fluchweber'))
  h.send({type:'skipReport',round:1,step:0})
  await until(()=>active.every(c=>c.report.elapsed>=3600))
  back.send({type:'nextAward',round:1,step:0})
  h.send({type:'nextAward',round:1,step:0})
  await until(()=>active.every(c=>c.report.step===1))
  const rejoined=guests[1].reconnect()
  await until(()=>rejoined.report)
  assert.equal(rejoined.report.step,1)
  assert.deepEqual(rejoined.report.awards,h.report.awards)
  h.send({type:'reset'})
  await until(()=>back.room.phase==='setup')
  h.send({type:'set',key:'mode',value:1})
  await readyPlayers('castle',all,until)
  h.send({type:'start'})
  await until(()=>back.state.scores.length===12)
  assert.equal(back.state.team.heroes.length,1)
  h.send({type:'finish'})
  await until(()=>back.report.round===2)
  assert.equal(back.report.entries.length,12)
  assert.equal(back.report.step,0)
  assert.deepEqual(errors,[])
  console.log('PASS 12 clients, 3 teams, identical horde, sabotage, shared awards, reconnect and 12 castles')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{
  for(const s of sockets)s.terminate()
  server.kill()
})
