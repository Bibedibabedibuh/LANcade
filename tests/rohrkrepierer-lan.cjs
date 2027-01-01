const {spawn}=require('node:child_process')
const path=require('node:path')
const {setTimeout:sleep}=require('node:timers/promises')
const assert=require('node:assert/strict')
const WebSocket=require('../app/node_modules/ws')
const readyPlayers=require('./ready-players.cjs')
const pair=process.argv.includes('--pair')
const turns=process.argv.includes('--turns')
const binary=process.argv.slice(2).find(arg=>!arg.startsWith('--'))
const exe=binary&&path.resolve(binary)
const game='rohrkrepierer'
// Use a monotonic clock for durations. Never record URLs, cookies or player IDs.
let phase='process',timeline
function begin(kind){
  phase=kind==='warm'?'room':'process'
  timeline={kind,started:new Date().toISOString(),origin:performance.now(),ms:{}}
}
function mark(name){
  timeline.ms[name]??=Math.round(performance.now()-timeline.origin)
}
function report(ok){
  const {kind,started,ms}=timeline
  console.log('START '+JSON.stringify({kind,started,ms,ok,phase:ok?'complete':phase}))
}
begin(pair?'cold':'lan')
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const sockets=[],errors=[]
let log=''
server.on('spawn',()=>{mark('process');phase='url'})
server.stdout.on('data',d=>{
  log+=d
  if(phase==='url'&&/http:\/\/127\.0\.0\.1:\d+\//.test(log))mark('url')
})
server.stderr.on('data',d=>errors.push(String(d)))
server.on('error',e=>errors.push(e.message))
server.on('exit',(code,signal)=>errors.push('Testserver beendet: '+(signal??code)))
async function until(test,attempts=500){
  for(let i=0;i<attempts;i++){
    if(errors.length)throw Error(errors.join('\n'))
    const v=test()
    if(v)return v
    await sleep(20)
  }
  throw Error('Timeout '+test)
}
async function join(origin,i){
  const res=await fetch(origin,{signal:AbortSignal.timeout(10000)})
  await res.text()
  const Cookie=res.headers.get('set-cookie').split(';')[0]
  function channel(key){
    const sock=new WebSocket(origin.replace('http','ws')+'/socket/'+key,{origin,headers:{Cookie}})
    sockets.push(sock)
    if(i===0)sock.once('open',()=>{
      mark(key==='party'?'partySocket':'gameSocket')
      if(phase==='gameSocket')phase='firstState'
      if(phase==='partySocket')phase='partyProfile'
    })
    const client={sock,frames:0,send:m=>sock.send(JSON.stringify(m))}
    sock.on('message',raw=>{
      const m=JSON.parse(raw)
      if(m.type==='error'||m.type==='denied')errors.push(m.message)
      if(m.state){
        const {columns,changes,base,rev}=m.state
        if(i===0&&key===game){
          mark('firstState')
          if(m.state.phase==='running'){
            mark('firstFrame')
            if(m.state.tick>=0)mark('firstTick')
          }
        }
        if(columns)client.columns=columns
        else if(changes){
          if(client.rev!==base||!client.columns){
            errors.push('Geländebasis '+client.rev+' statt '+base)
            return
          }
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
  if(i===0)phase='partySocket'
  const party=channel('party')
  await until(()=>party.me)
  const name='Pilot'+i
  party.send({type:'name',name})
  await until(()=>party.me.name===name)
  async function open(){
    if(i===0)phase='room'
    delete party.enter
    party.send({type:'open',game})
    await until(()=>party.enter)
    if(i===0)phase='gameSocket'
    const c=channel(game)
    await until(()=>c.latest)
    c.party=party
    c.reconnect=()=>channel(game)
    c.open=open
    return c
  }
  return open()
}
async function start(all){
  const h=all[0]
  phase='ready'
  if(pair)h.send({type:'bot',action:'add',level:0})
  await readyPlayers(game,all,until)
  const count=pair?2:12
  await until(()=>all.every(c=>c.latest.players.length===count))
  assert.equal(new Set(all.map(c=>c.welcome.id)).size,all.length)
  phase='firstFrame'
  mark('startRequest')
  h.send({type:'start',round:0})
  await until(()=>h.latest.phase==='running')
  phase='firstTick'
  await until(()=>all.every(c=>c.latest.tick>=0))
  mark('allLive')
}
async function run(){
  // Give the packaged server the same startup window as the browser test.
  // Once it is listening, all gameplay checks use the normal polling budget.
  const url=await until(()=>log.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0].slice(0,-1),exe?3000:500)
  console.log('Testserver bereit nach',timeline.ms.url,'ms')
  phase='http'
  const h=await join(url,0)
  if(pair){
    await start([h])
    phase='closeRoom'
    h.party.send({type:'close',game})
    await until(()=>!h.party.state.active[game]&&h.sock.readyState===WebSocket.CLOSED)
    report(true)
    begin('warm')
    await start([await h.open()])
    return
  }
  phase='guests'
  const guests=await Promise.all(Array.from({length:11},(_,i)=>join(url.replace('127.0.0.1','localhost'),i+1)))
  const all=[h,...guests]
  if(turns){
    h.send({type:'settings',combat:1,turnPreset:2,turnTime:0})
    await until(()=>all.every(c=>c.latest.settings.combat===1))
    guests[0].send({type:'settings',turnShots:2})
  }
  await start(all)
  if(turns){
    phase='turns'
    await until(()=>all.every(c=>c.latest.turn?.stage==='aim'))
    const u=h.latest.turn
    assert.equal(u.remaining,600);assert.equal(u.shots,1)
    const owner=all.find(c=>c.welcome.id===h.latest.players[u.slot].id)
    const wrong=all.find(c=>c!==owner)
    const m={type:'input',turn:u.id,round:1,dir:0,angle:50,power:25,adjust:true,weapon:0,tick:h.latest.tick}
    wrong.send({...m,seq:1,action:'pass'})
    wrong.send({...m,seq:2,action:'down'})
    wrong.send({...m,seq:3,action:'up'})
    owner.send({...m,seq:1,action:'down'})
    owner.send({...m,seq:2,action:'up'})
    await until(()=>all.every(c=>c.latest.turn.stage==='resolve'))
    const index=owner===h?2:all.indexOf(owner),lost=all[index]
    lost.sock.close()
    await until(()=>h.latest.players.some(p=>!p.online))
    all[index]=lost.reconnect()
    await until(()=>all[index].latest?.players.every(p=>p.online))
    await until(()=>all.every(c=>c.latest.turn.id===u.id+1&&c.latest.turn.stage==='aim'))
    for(const c of all){
      assert.equal(c.latest.turn.slot,u.order[1])
      assert.equal(c.latest.players.reduce((n,p)=>n+p.shots,0),1)
      assert.deepEqual(c.columns,h.columns)
    }
    console.log('OK · Turn order, 12 clients, out-of-turn rejection and reconnect')
    return
  }
  phase='shots'
  for(const [i,c] of all.entries()){
    const m={type:'input',dir:0,round:1,angle:i%2?128:52,weapon:i%3,adjust:true,power:i===0?12:68,tick:c.latest.tick}
    c.send({...m,seq:1,action:'down'})
    c.send({...m,seq:2,action:'up'})
  }
  await until(()=>all.every(c=>c.latest.players.every(p=>p.shots===1)))
  const repeat={type:'input',dir:0,round:1,angle:52,weapon:0,power:12,tick:h.latest.tick}
  h.send({...repeat,seq:3,action:'down'})
  h.send({...repeat,seq:4,action:'up'})
  await until(()=>all.every(c=>c.latest.players.find(p=>p.id===h.welcome.id).shots===2))
  await until(()=>h.latest.tick>245)
  assert.ok(h.rev>0)
  phase='reconnect'
  const lost=all[3]
  lost.sock.close()
  await until(()=>h.latest.players.some(p=>!p.online))
  all[3]=lost.reconnect()
  await until(()=>all[3].latest?.players.every(p=>p.online))
  assert.equal(all[3].welcome.id,lost.welcome.id)
  await until(()=>h.latest.tick>275&&all.every(c=>c.rev===h.rev))
  for(const c of all)assert.deepEqual(c.columns,h.columns)
  phase='teleport'
  const {teleportLanding,TELEPORT}=await import('../app/public/rohrkrepierer/rules.js')
  const g={...h.latest,columns:h.columns}
  const p=g.players.find(p=>!p.dead&&p.lock<=g.tick&&p.special===TELEPORT)
  const sender=all.find(c=>c.welcome.id===p.id)
  const targetX=Array.from({length:110},(_,i)=>100+i*20).find(x=>teleportLanding(g,p,x))
  assert.ok(targetX)
  sender.send({type:'input',round:g.round,seq:p.seq+1,dir:0,angle:p.angle,power:p.power,weapon:TELEPORT,tick:g.tick,action:'teleport',targetX})
  await until(()=>all.every(c=>c.latest.events.some(e=>e.type==='warp'&&e.i===p.slot&&e.x===targetX)))
  assert.ok(all.every(c=>c.latest.players[p.slot].special!==TELEPORT))
  assert.deepEqual(errors,[])
  console.log('OK · 12 unabhängige WebSockets, Sofortschuss, Wiedereinstieg, identisches Gelände und Teleportziel',h.rev)
}
run().then(()=>report(true)).catch(e=>{report(false);console.error(e);process.exitCode=1}).finally(()=>{
  for(const ws of sockets)ws.terminate()
  server.kill()
})
