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
  for(let i=0;i<1050;i++){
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
  party.send({type:'open',game:'thronewars'})
  await until(()=>party.enter)
  const c=channel('thronewars')
  await until(()=>c.room)
  c.party=party
  c.reconnect=()=>channel('thronewars')
  return c
}
async function run(){
  const url=await until(()=>log.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0])
  const h=await join(url,0)
  h.send({type:'size',count:2})
  await until(()=>h.room.seats.length===2)
  h.send({type:'size',count:12})
  await until(()=>h.room.seats.length===12)
  const guests=await Promise.all(Array.from({length:11},(_,i)=>join(url.replace('127.0.0.1','localhost'),i+1)))
  const all=[h,...guests]
  await readyPlayers('thronewars',all,until)
  await until(()=>all.every(c=>c.room.seats.filter(Boolean).length===12))
  assert.equal(new Set(all.map(c=>c.room.side)).size,12)
  guests[0].send({type:'size',count:2})
  h.send({type:'speed',speed:2})
  h.send({type:'start'})
  await until(()=>all.every(c=>c.state))
  for(const c of all){
    assert.equal(c.state.forts.length,12)
    assert.equal(c.state.posts.length,12)
    assert.equal(c.state.units.length,144)
    assert.equal(c.room.seed,h.room.seed)
    c.send({type:'build',k:4})
    c.send({type:'march',to:12+c.room.side,counts:[3,0,0]})
  }
  await until(()=>all.every(c=>c.state.forts[c.room.side].build?.k===4))
  for(const c of all)assert.ok(c.state.forts.every((f,i)=>i===c.room.side||!('stock' in f||'build' in f||'queue' in f)))
  await until(()=>all.every(c=>c.state.posts.every((p,i)=>p.owner===i)))
  const back=guests[0].reconnect()
  await until(()=>back.state)
  assert.equal(back.room.side,guests[0].room.side)
  const active=[h,back,...guests.slice(1)]
  await until(()=>active.every(c=>c.state.carts.length>0||c.state.forts.some(f=>f.delivered)))
  await until(()=>active.every(c=>c.state.forts.every(f=>f.level===1)&&c.state.forts[c.room.side].delivered>0))
  active.forEach(c=>{
    c.send({type:'build',k:5})
    c.send({type:'research',branch:c.room.side%3})
  })
  await until(()=>active.every(c=>c.state.forts[c.room.side].hall))
  active.forEach(c=>c.send({type:'hire',role:c.room.side%4}))
  await until(()=>active.every(c=>c.state.heroes.length===12))
  active.forEach(c=>{
    const side=c.room.side,h=c.state.heroes.find(v=>v.side===side)
    const {x,y}=c.state.posts[side]
    c.send({type:'moveHero',id:h.id,x,y})
  })
  await until(()=>active.every(c=>c.state.heroes.every(v=>v.side===c.room.side?v.goal?.x===c.state.posts[v.side].x&&v.goal?.y===c.state.posts[v.side].y:!('goal' in v))))
  const rejoin=guests[1].reconnect()
  await until(()=>rejoin.state)
  for(const c of [...active,rejoin]){
    const side=c.room.side
    assert.equal(c.state.forts[side].tech[side%3],1)
    assert.ok(c.state.forts.every((f,i)=>i===side||!('research' in f||'tech' in f||'facilities' in f)))
  }
  const own=rejoin.state.heroes.find(v=>v.side===rejoin.room.side)
  assert.equal(own.id,h.state.heroes.find(v=>v.side===rejoin.room.side).id)
  assert.ok(own.goal)
  active[2]=rejoin
  assert.deepEqual(back.state.posts.map(p=>p.owner),h.state.posts.map(p=>p.owner))
  h.send({type:'reset'})
  await until(()=>active.every(c=>c.room.phase==='setup'))
  h.send({type:'vision',value:'explore'})
  await until(()=>active.every(c=>c.room.options.vision==='explore'))
  back.send({type:'vision',value:'open'})
  await readyPlayers('thronewars',all,until)
  h.send({type:'start'})
  await until(()=>active.every(c=>c.state.explored>0))
  for(const c of active){
    assert.equal(c.room.seed,undefined)
    assert.equal(c.room.roads,undefined)
    assert.equal(c.state.units.length,12)
    assert.equal(c.state.forts.filter(f=>!f.hidden).length,1)
    assert.ok(c.state.units.every(u=>u[1]===c.room.side))
  }
  assert.deepEqual(errors,[])
  console.log('Throne Wars OK · 12 Clients, gleichzeitiger Ausbau, 12 Außenposten, Lieferungen, zwölf Heldenbefehle, Wiedereinstieg und zwölf getrennte Sichtbereiche')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{
  for(const s of sockets)s.terminate()
  server.kill()
})
