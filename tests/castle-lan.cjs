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
  h.send({type:'choose',id:h.room.id,k:1})
  h.send({type:'set',key:'mode',value:2})
  h.send({type:'set',key:'wait',value:5})
  h.send({type:'set',key:'speed',value:300})
  h.send({type:'set',key:'gold',value:300})
  h.send({type:'set',key:'xp',value:300})
  all.forEach((c,i)=>h.send({type:'team',id:c.room.id,team:i%3+1}))
  h.send({type:'start'})
  await until(()=>all.every(c=>c.state))
  all.forEach((c,i)=>{
    assert.equal(c.state.scores.length,3)
    assert.equal(c.state.team.heroes.length,4)
    assert.equal(c.state.team.id,i%3+1)
    c.send({type:'move',x:730+i*18,y:2860})
  })
  h.send({type:'ping',x:580,y:412})
  await until(()=>all.every((c,i)=>i%3!==0||c.state.team.signals[0]?.x===580))
  for(const [i,c] of all.entries()){
    if(i%3!==0)assert.deepEqual(c.state.team.signals,[])
    else assert.equal(c.state.team.signals[0].y,412)
  }
  const rival=all[1],helper=all[3],slot=h.room.seats.find(s=>s.id===h.room.id).slot
  const marker=c=>c.state.team.signals.find(p=>p.kind==='help')
  h.send({type:'call',kind:'help',x:580,y:412})
  await until(()=>marker(helper))
  const id=marker(helper).id
  rival.send({type:'view',slot})
  await until(()=>rival.state.view===h.room.id)
  assert.deepEqual(rival.state.team.signals,[])
  rival.send({type:'acceptCall',slot,id})
  rival.send({type:'view',slot:rival.room.seats.find(s=>s.id===rival.room.id).slot})
  await until(()=>rival.state.view==null)
  assert.equal(marker(h).helper,undefined)
  helper.send({type:'acceptCall',slot,id})
  await until(()=>marker(h)?.helper===h.room.seats.find(s=>s.id===helper.room.id).slot)
  h.send({type:'cancelCall',slot,id})
  await until(()=>!marker(helper))
  await until(()=>all.every(c=>c.state.wave===1))
  assert.equal(new Set(all.map(c=>c.state.team.mobs[0].skin)).size,1)
  const tick=h.state.tick
  guests[0].send({type:'tempo',value:16})
  h.send({type:'tempo',value:3})
  await until(()=>h.state.tick>tick+1)
  assert.ok(all.every(c=>c.state.tempo===1))
  for(const value of [2,4,8,16,1]){
    h.send({type:'tempo',value})
    await until(()=>all.every(c=>c.state.tempo===value))
    const start=h.state.tick
    await until(()=>h.state.tick>start)
    assert.equal((h.state.tick-start)%value,0)
  }
  h.send({type:'curse',i:0,team:2})
  for(let i=0;i<100&&!h.error;i++)await sleep(20)
  assert.match(h.error.message,/Spellbringer/)
  assert.equal(errors.shift(),h.error.message)
  assert.equal(all[1].state.team.rush,0)
  assert.equal(h.state.team.castle,0)
  h.send({type:'tempo',value:4})
  const payer=all[3]
  for(let i=0;i<1250&&payer.state.team.stone<4;i++)await sleep(100)
  payer.send({type:'expand',i:1})
  await until(()=>all.every((c,i)=>i%3||c.state.team.castle===1&&c.state.team.expansionCD>0))
  assert.equal(all[1].state.team.castle,0)
  h.send({type:'build',i:0,x:672,y:2784})
  await until(()=>h.state.team.buildings.some(b=>!b.time))
  // Early tower kills and damage can tie across teams. Make one award
  // deterministic by having only the host cast a spell before the report.
  const mage=()=>h.state.team.heroes.find(hero=>hero.id===h.room.id)
  for(let i=0;i<600&&(!mage().skills[0]||mage().dead);i++)await sleep(100)
  h.send({type:'tempo',value:1})
  await until(()=>h.state.tempo===1)
  h.send({type:'cast',i:0,x:mage().x,y:mage().y})
  await until(()=>mage().cd[0]>0)
  assert.ok(h.state.team.kills)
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
  assert.ok(h.report.awards.some(a=>a.title==='Runenmeister'&&a.slot===mage().slot&&a.value===1))
  h.send({type:'skipReport',round:1,step:0})
  assert.ok(h.report.awards.length>0)
  back.send({type:'nextAward',round:1,step:0})
  h.send({type:'nextAward',round:1,step:0})
  await until(()=>active.every(c=>c.report.step===c.report.awards.length))
  const rejoined=guests[1].reconnect()
  await until(()=>rejoined.report)
  assert.equal(rejoined.report.step,h.report.awards.length)
  assert.deepEqual(rejoined.report.awards,h.report.awards)
  h.send({type:'reset'})
  await until(()=>back.room.phase==='setup')
  h.send({type:'set',key:'mode',value:1})
  h.send({type:'set',key:'layout',value:9})
  await until(()=>back.room.config.layout===9&&back.room.config.land===1)
  back.send({type:'set',key:'layout',value:8})
  await readyPlayers('castle',all,until)
  h.send({type:'start'})
  await until(()=>back.state.scores.length===12)
  assert.equal(back.state.team.heroes.length,1)
  assert.equal(back.room.config.layout,9)
  assert.equal(back.state.team.heroes[0].home.y>92*32,true)
  h.send({type:'finish'})
  await until(()=>back.report.round===2)
  assert.equal(back.report.entries.length,12)
  assert.equal(back.report.layout,9)
  assert.equal(back.report.step,0)
  h.send({type:'reset'})
  await until(()=>back.room.phase==='setup')
  h.send({type:'set',key:'layout',value:10})
  await until(()=>back.room.config.layout===10&&back.room.config.land===0)
  await readyPlayers('castle',all,until)
  h.send({type:'start'})
  await until(()=>back.room.config.layout===10&&Math.abs(back.state.team.heroes[0].home.y-101*32)<140)
  h.send({type:'finish'})
  await until(()=>back.report.round===3)
  assert.equal(back.report.layout,10)
  assert.deepEqual(errors,[])
  console.log('PASS 12 clients, 3 teams, identical horde, spell lock, shared awards, reconnect and 12 castles')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{
  for(const s of sockets)s.terminate()
  server.kill()
})
