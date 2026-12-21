// node tests/load.cjs [path/to/LANcade.exe]
// Local, disposable party. Keep one lobby identity for the host, with one
// controller in each game, and an individual session for each of 33 guests.
const { spawn } = require('node:child_process')
const assert = require('node:assert/strict')
const path = require('node:path')
const http = require('node:http')
const { setTimeout: sleep } = require('node:timers/promises')
const WebSocket = require('../app/node_modules/ws')
const readyPlayers = require('./ready-players.cjs')

const sizes = {kickring:12,dagebaem:12,jetoni:12}
const titles = Object.keys(sizes)
const controllers = Object.values(sizes).reduce((a,b)=>a+b)
const users = controllers - titles.length + 1
const runtime = process.env.LONG_TEST ? 90_000 : 20_000
const sockets = [], problems = [], pings = []
let port, output = '', stopping = false
const exe = process.argv[2] && path.resolve(process.argv[2])
const child = spawn(exe || process.execPath, exe ? ['--test'] :
  [path.resolve(__dirname,'../app/server.mjs'), '--test'], {windowsHide:true,stdio:['ignore','pipe','pipe']})
child.stdout.on('data',data=>{
  output += data.toString()
  port = Number(output.match(/Host\s+http:\/\/127\.0\.0\.1:(\d+)\//)?.[1]) || undefined
})
child.stderr.on('data',data=>problems.push(data.toString()))
child.on('error',e=>problems.push(e.message))
child.on('exit',(code,signal)=>{ if(!stopping) problems.push('Server exited: '+(code ?? signal)) })
function check() {
  if(problems.length) throw Error(problems.slice(0,6).join('\n'))
}
async function until(test,label,timeout=6000) {
  const end = performance.now() + timeout
  for(;;) {
    check()
    if(test()) return
    if(performance.now()>end) throw Error('Timeout: '+label)
    await sleep(12)
  }
}
function get(hostname,pathname) {
  return new Promise((resolve,reject)=>{
    const req=http.get({hostname,port,path:pathname,family:4,timeout:6000},res=>{
      res.resume()
      res.on('end',()=>res.statusCode===200 ? resolve(res.headers) :
        reject(Error(pathname+' returned '+res.statusCode)))
      res.on('error',reject)
    })
    req.on('timeout',()=>req.destroy(Error('HTTP timeout '+pathname)))
    req.on('error',reject)
  })
}
function socket(user,title) {
  const origin='http://'+user.hostname+':'+port
  const ws=new WebSocket('ws://'+user.hostname+':'+port+'/socket/'+title,{
    origin, headers:{Cookie:user.cookie}, family:4, handshakeTimeout:5000, perMessageDeflate:false
  })
  const c={ws,user,title,frames:0,bytes:0,events:{},enter:new Set(),
    send:data=>ws.send(JSON.stringify(data))}
  sockets.push(c)
  ws.on('error',e=>problems.push(user.name+' '+title+': '+e.message))
  ws.on('close',code=>{
    c.closed=code
    if(!stopping && !c.expected) problems.push('Unexpected close '+user.name+' '+title+' '+code)
  })
  ws.on('message',raw=>{
    const msg=JSON.parse(raw)
    c.bytes+=raw.length
    if(msg.type==='error'||msg.error) problems.push(user.name+' '+title+' '+(msg.message||msg.error))
    if(msg.type) c.events[msg.type]=msg
    if(title==='party') {
      if(msg.type==='state') c.state=msg
      if(msg.type==='enter') c.enter.add(msg.game)
      if(msg.type==='pong' && c.pingAt) {
        pings.push(performance.now()-c.pingAt)
        c.pingAt=0
      }
    } else if(title==='kickring' && msg.p) {
      c.frames++
      c.game=msg
      if(msg.teams.some(t=>t.cd>0)) c.tackle=true
    } else if(title==='dagebaem' && msg.type==='state') {
      c.frames++
      c.game=msg.state
      if(msg.state.players.some(p=>p.action==='normal')) c.punch=true
    } else if(title==='jetoni' && msg.players) {
      c.frames++
      c.game=msg
      if(msg.players[msg.me].name!==user.name || msg.key || msg.urls)problems.push('Invalid Jetoni user')
      if(msg.events.some(e=>e.type==='drop' && e.a===msg.me))c.drop=true
    }
  })
  return c
}
async function login(name,isHost=false) {
  const hostname=isHost?'127.0.0.1':'localhost'
  const headers=await get(hostname,'/')
  const cookie=headers['set-cookie'][0].split(';')[0]
  const user={hostname,cookie,name}
  const party=user.party=socket(user,'party')
  await until(()=>party.events.me,'session '+name)
  assert.equal(party.events.me.host,isHost)
  party.send({type:'name',name})
  await until(()=>party.events.me.name===name,'name '+name)
  return user
}
async function open(user,title) {
  user.party.send({type:'open',game:title})
  await until(()=>user.party.enter.has(title),title+' enter')
  await get(user.hostname,'/'+title+'/')
  const c=socket(user,title)
  await until(()=>c.ws.readyState===1,title+' connected')
  return c
}
async function run() {
  await until(()=>port,'child port',15000)
  console.log('Testing '+(exe||'server.mjs')+' on 127.0.0.1:'+port)
  const host=await login('Alex',true)
  const guests=await Promise.all(Array.from({length:users-1},(_,i)=>login('Gast-'+(i+1))))
  const party=[host,...guests]
  assert.equal(new Set(party.map(u=>u.cookie)).size,users)
  await until(()=>party.every(u=>u.party.events.brawl?.players.length===users),'full brawl platform')
  for(let n=0;n<28;n++){
    party.forEach((u,i)=>u.party.send({type:'brawl',dir:(n+i)%10<5?-1:1,
      jump:(n+i)%9===0,attack:['punch','push','burp','fart','throw'][Math.floor((i+n)/4)%5]}))
    await sleep(120)
    check()
  }
  party.forEach(u=>u.party.send({type:'brawl',dir:0}))
  await until(()=>party.every(({party:c})=>c.events.brawl.players.every(p=>!p.walk&&!p.hit&&!p.act&&!p.y)),'lobby came to rest')
  const arena=host.party.events.brawl
  assert.equal(arena.players.length,users)
  assert(arena.players.every(p=>p.seq>0))
  assert(arena.item&&(!arena.item.owner||arena.players.some(p=>p.id===arena.item.owner)))
  console.log('PASS lobby movement, brawl actions and shared item for '+users+' sessions')
  const room={}, roster={}
  let first=0
  for(const title of titles) {
    const head=await open(host,title)
    const people=guests.slice(first,first+sizes[title]-1)
    first+=people.length
    roster[title]=[host,...people].map(u=>u.name).sort()
    room[title]=[head,...await Promise.all(people.map(u=>open(u,title)))]
  }
  const ready=phase=>party.every(u=>{
    const s=u.party.events.state
    return s?.users.length===users && s.users.every(p=>p.game) && titles.every(t=>
      s.active[t]?.count===sizes[t] && s.active[t].phase===phase)
  })
  await until(()=>ready('lobby'),'all identities and seats occupied')
  for(const title of titles) {
    const status=host.party.events.state.active[title]
    assert.deepEqual([...status.names].sort(),roster[title])
    assert.equal(status.max,sizes[title])
  }
  const {kickring:k,dagebaem:d,jetoni:j}=room
  k.forEach((c,i)=>c.send({type:'join',f:i%3}))
  d.forEach((c,i)=>c.send({type:'select',fighterId:['mcgregor','bruce','khabib','terminator','karate','paddy','bear','chuck'][i%8]}))
  const seconds = runtime>40_000?120:60
  k[0].send({num:sizes.kickring,sec:seconds,size:2,obstacles:2,ballCount:3,fields:3,stunMs:1900})
  d[0].send({type:'settings',size:'large',bots:0})
  await until(()=>d[0].events.room?.room.players.every(p=>!p.bot),'Dagestan Octagon human fighters')
  for(const game of titles)await readyPlayers(game,room[game].map(c=>c.user),until)
  k[0].send({type:'start'})
  d[0].send({type:'start'})
  j[0].send({cmd:'start',minutes:5,startCash:50,round:j[0].game.round})
  await until(()=>ready('running') && [...k,...d].every(c=>c.frames>0)&&j.every(c=>c.game?.mode==='run'),'all controllers playing')
  j.forEach((c,i)=>c.send({cmd:'auto',lane:i%5,round:c.game.round}))
  assert.equal(k[0].game.fields,1) // even if an old client requested three
  assert(k.every(c=>c.game.stunMs===1900))
  assert.equal(k[0].game.p.length,2*sizes.kickring)
  assert.equal(k[0].game.balls.length,3)
  assert.equal(d[0].game.players.length,sizes.dagebaem)
  k[1].send({type:'pause'}) // A guest cannot pause.
  d[1].user.party.send({type:'close',game:'dagebaem'}) // Or close a game.
  let frame=0, pingAt=0
  const started=performance.now()
  const totalBytes=()=>sockets.reduce((sum,c)=>sum+c.bytes,0)
  const initial=totalBytes()
  while(performance.now()-started<runtime) {
    check()
    const now=performance.now()
    if(now-pingAt>500 && !host.party.pingAt) {
      pingAt=host.party.pingAt=now
      host.party.send({type:'ping'})
    }
    for(let i=0;i<k.length;i++) {
      const step=frame+i*7, x=Math.cos(step/11), y=Math.sin(step/11)
      k[i].send({type:'input',x,y,run:step%9<3,tackle:step%42===0,shoot:step%40<6,q:step%35===0})
      d[i].send({type:'input',x,y,normal:step%23<3,jump:step%71<4})
    }
    frame++
    await sleep(40)
  }
  check()
  const elapsed=(performance.now()-started)/1000
  assert(ready('running'))
  assert.equal(sockets.length,users+controllers)
  assert(k.every(c=>c.tackle && !c.game.paused && c.game.time<seconds-5))
  assert(d.every(c=>c.punch && c.game.phase==='fight' && c.game.time<146))
  assert(j.every(c=>c.drop && c.game.players.length===12 && c.game.mode==='run' && c.game.coins.length>0))
  assert(pings.length>10)
  pings.sort((a,b)=>a-b)
  const rates={}
  for(const title of titles) {
    const slowest=Math.min(...room[title].map(c=>c.frames))/elapsed
    assert(slowest>(title==='jetoni'?4:14),title+' stream rate '+slowest)
    rates[title]=Number(slowest.toFixed(1))
  }
  const result={seconds:+elapsed.toFixed(1),users:party.length,controllers,sockets:sockets.length,
    minMessagesPerSecond:rates,
    lobbyP95ms:+pings[Math.floor(pings.length*.95)].toFixed(1),
    payloadMiB:+((totalBytes()-initial)/1048576).toFixed(1)}
  k[0].send({type:'pause'})
  await until(()=>k.every(c=>c.game.paused),'host pause')
  k[0].send({type:'pause'})
  await until(()=>k.every(c=>!c.game.paused),'host resume')
  for(const game of titles) {
    room[game].forEach(c=>c.expected=true)
    host.party.send({type:'close',game})
  }
  await until(()=>[...k,...d,...j].every(c=>c.closed===4001) && party.every(u=>{
    const s=u.party.events.state
    return !Object.keys(s.active).length && s.users.length===users && s.users.every(p=>!p.game)
  }),'all rooms closed, party intact')
  await get(host.hostname,'/health')
  check()
  console.log('PASS '+JSON.stringify(result))
}
run().catch(error=>{
  console.error(error,output)
  process.exitCode=1
}).finally(()=>{
  stopping=true
  for(const {ws} of sockets) ws.terminate()
  if(child.exitCode===null) child.kill()
})
