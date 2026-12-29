// LC_MOTOCROSS_STRESS=1 runs the full 100 replays. LC_MOTOCROSS_LOG saves
// the ordered input trace and timings, separately from any production data.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter,once} from 'node:events'
import {Worker} from 'node:worker_threads'
import {setTimeout as sleep} from 'node:timers/promises'
import WebSocket,{WebSocketServer} from '../app/node_modules/ws/wrapper.mjs'
import {createGame} from '../app/games/motocross/index.mjs'
import {HZ} from '../app/public/motocross/physics.js'
import diagnostics from './motocross-timing.cjs'

const seats=Array.from({length:12},(_,i)=>({id:'s'+i,name:'Test '+i,avatar:i}))
const drive={type:'input',gas:true,brake:false,back:false,forward:false,nitro:false}
const stress=process.env.LC_MOTOCROSS_STRESS==='1'
const repetitions=stress?100:2

function trace(){
  const events=[]
  const add=(ms,seat,action,keys)=>events.push({ms,seat,action,keys,tick:Math.floor(ms*HZ/1000)})
  // Different starting positions in time. Keep every socket's messages ordered.
  for(let i=0;i<12;i++){
    const start=i===1?117:i===2?0:i*11
    for(let ms=start;ms<70000;ms+=500){
      if(i===2&&ms>6500&&ms<6900)continue
      add(ms,i,'input',{back:i===2&&ms>=2484&&ms<3151||i===1&&ms>=6917&&ms<7584})
    }
  }
  add(6434,1,'input',{nitro:true})
  add(6439,1,'input')
  add(6917,1,'input',{back:true})
  add(7584,1,'input')
  add(2484,2,'input',{back:true})
  add(3151,2,'input')
  add(6501,2,'input',{nitro:true})
  add(6502,2,'disconnect')
  add(6802,2,'rejoin')
  add(6803,2,'stale')
  add(9000,3,'block')
  add(9300,3,'unblock')
  // Observe 25 Hz through the jump. Sample coarsely on the rest of the track.
  for(let ms=0;ms<=70000;ms+=ms<10000?40:500)add(ms,null,'frame')
  return events.sort((a,b)=>a.ms-b.ms)
}

class Peer extends EventEmitter{
  readyState=1
  bufferedAmount=0
  send(raw){this.last=raw}
  post(message){this.emit('message',Buffer.from(JSON.stringify(message)))}
  close(){this.readyState=3;this.emit('close')}
}

function setup(t){
  let now=0,latest
  const results=[]
  const game=createGame({host:seats[0],clock:()=>now,onResult:r=>results.push(r),broadcastView:s=>{latest=s}})
  const join=i=>{
    const peer=new Peer()
    game.connect(peer,seats[i])
    return peer
  }
  const peers=seats.map((_,i)=>join(i))
  function at(ms,frame=false){
    now=ms
    if(frame)t.mock.timers.tick(40)
  }
  return {game,peers,join,at,results,publicState:()=>latest}
}

test('12 Fahrer mit identischen Ankunftsticks, Abbruch, Rückstau und Zieleinlauf',t=>{
  t.mock.timers.enable({apis:['setInterval']})
  const log=diagnostics.timing('replay'),events=trace(),reference=[]
  let expectedResult
  t.after(()=>log.save())
  log.stage('trace')
  for(const event of events)if(event.action!=='frame')log.mark('arrival',event)
  for(let run=0;run<=repetitions;run++){
    const {game,peers,join,at,results,publicState}=setup(t)
    try{
      log.stage('run.'+run)
      peers[0].post({type:'start'})
      let old,blocked,fuel,frame=0,last,restored=false
      for(const {ms,seat,action,keys,tick} of events){
        at(3000+ms,action==='frame')
        const peer=peers[seat]
        switch(action){
          case 'input':peer.post({...drive,round:1,...keys});break
          case 'disconnect':
            old=peer
            old.close()
            fuel=JSON.parse(publicState()).state.players[2].nitro
            assert.ok(fuel>=30)
            break
          case 'rejoin':peers[seat]=join(seat);break
          case 'stale':
            old.post({...drive,round:1,nitro:true})
            peer.post({...drive,round:0,nitro:true})
            break
          case 'block':blocked=peer.last;peer.bufferedAmount=65536;break
          case 'unblock':peer.bufferedAmount=0;break
          case 'frame':{
            const raw=publicState()
            // The final report has a wall-clock animation and private tips.
            if(results.length){
              last=JSON.parse(raw).state
              break
            }
            if(run===0)reference.push(raw)
            else if(raw!==reference[frame])assert.fail('Public state differs at tick '+tick+' in run '+run)
            frame++
            for(const p of peers)if(p.readyState===1){
              assert.ok(p.last===(p.bufferedAmount?blocked:raw),'peer snapshot at tick '+tick)
            }
            if(ms===6520||ms===6840||ms===9280||ms===9320){
              const state=JSON.parse(raw).state
              const rider=state.players[2]
              assert.equal(rider.online,ms!==6520)
              assert.equal(rider.boost,0)
              assert.ok(rider.nitro>=fuel)
              if(ms===6520)assert.ok(state.players[1].boost>0)
              if(ms===9320){
                assert.equal(Math.round(state.elapsed*HZ),tick)
                assert.notEqual(peers[3].last,blocked)
                restored=true
              }
            }
            break
          }
        }
        if(last)break
      }
      assert.ok(restored)
      assert.equal(frame,reference.length)
      assert.equal(results.length,1)
      assert.equal(last.phase,'finished')
      assert.equal(last.players.length,12)
      assert.ok(last.players.every(p=>p.finish!=null&&!p.dnf))
      assert.equal(last.players[1].flips,1)
      const final={players:last.players,awards:last.report.awards,result:results[0]}
      if(!run)expectedResult=final
      else assert.deepEqual(final,expectedResult)
      for(const peer of peers)assert.deepEqual(JSON.parse(peer.last).state.players,last.players)
      log.mark('scored',{run,frame,finish:last.players.map(p=>p.finish),places:results[0].places})
    }finally{game.close()}
  }
  console.log(repetitions,'identical replays,',reference.length,'running snapshots per race')
})

for(const load of stress?[false,true]:[false])test('10 Revanchen mit 12 Fahrern ergeben je eine Wertung '+(load?'mit':'ohne')+' Zusatzlast',async t=>{
  if(load){
    const worker=new Worker(new URL('./motocross-starts.cjs',import.meta.url))
    t.after(()=>worker.terminate())
    await once(worker,'message')
  }
  t.mock.timers.enable({apis:['setInterval']})
  const {game,peers,at,results,publicState}=setup(t)
  const log=diagnostics.timing(load?'rematches-load':'rematches')
  t.after(()=>{game.close();log.save()})
  let ms=0
  for(let round=1;round<=11;round++){
    log.stage('race.'+round)
    peers[0].post({type:'start',round:round-1})
    ms+=3000
    at(ms,true)
    for(let j=0;j<90&&results.length<round;j++){
      for(const p of peers)p.post({...drive,round})
      ms+=800
      at(ms,true)
    }
    const final=JSON.parse(publicState()).state
    assert.equal(final.phase,'finished')
    assert.equal(final.round,round)
    assert.equal(results.length,round)
    assert.deepEqual(results.at(-1).places,[seats.map(p=>p.id)])
    peers[0].post({type:'start',round})
    at(++ms,true)
    assert.equal(results.length,round)
    log.mark('scored',{round,ms,results:results.length})
    if(round<11){
      peers[0].post({type:'rematch',round})
      assert.equal(JSON.parse(publicState()).state.phase,'lobby')
    }
  }
})

// Reproduce even the jitter of a real capture. The game reads an integer tick,
// so place the replay clock safely inside the original tick, away from rounding.
function replayCapture(t,events){
  const {game,peers,join,at,publicState}=setup(t)
  try{
    peers[0].post({type:'start'})
    for(const {tick,seat,input,action,raw} of events){
      at(3000+(tick+.25)*1000/HZ,action==='snapshot')
      if(action==='input')peers[seat].post(input)
      if(action==='disconnect')peers[seat].close()
      if(action==='rejoin')peers[seat]=join(seat)
      if(action==='snapshot'&&raw!==publicState())assert.fail('Recorded state differs at tick '+tick)
    }
  }finally{game.close()}
}

// Keep real scheduling out of the deterministic assertions above. The same
// inputs travel over 12 independent loopback sockets at their target times.
if(stress)test('12 WebSockets liefern nach Rückstau ein neu erzeugtes Bild',{timeout:30000},async t=>{
  const log=diagnostics.timing('loopback')
  const server=new WebSocketServer({host:'127.0.0.1',port:0})
  const peers=[],clients=[],history=new Map(),samples=[],errors=[],capture=[]
  const counts=seats.map(()=>0),waiting=new Set()
  let epoch,lastClock,blockedAt,released,returnStart,returned,pending
  const started=Promise.withResolvers()
  const game=createGame({
    host:seats[0],
    clock(){
      const now=performance.now()
      if(pending){
        const event={...pending,tick:Math.floor((now-epoch)*HZ/1000)}
        capture.push(event)
        log.mark('arrival',event)
        pending=null
      }
      lastClock=now
      return now
    },
    onStart(ids,delay){
      epoch=lastClock+delay
      started.resolve()
    },
    broadcastView(raw){
      history.set(raw,performance.now())
      if(history.size>128)history.delete(history.keys().next().value)
      const s=JSON.parse(raw).state
      if(s.phase==='running'){
        const tick=Math.round(s.elapsed*HZ)
        capture.push({action:'snapshot',tick,raw})
        log.mark('published',{tick})
      }
    }})
  t.after(()=>{
    game.close()
    for(const ws of [...clients,...server.clients])ws?.terminate()
    server.close()
    log.save()
  })
  await once(server,'listening')
  server.on('connection',(ws,request)=>{
    const seat=Number(request.url.slice(1))
    peers[seat]=ws
    // Queue only our own synthetic actions. createGame reads its clock
    // synchronously before advancing on each of these events.
    if(epoch)pending={seat,action:'rejoin'}
    ws.on('message',raw=>{
      const input=JSON.parse(raw)
      if(input.type==='input'&&input.round===1)pending={seat,action:'input',input}
    })
    ws.on('close',()=>{pending={seat,action:'disconnect'}})
    game.connect(ws,seats[seat])
  })
  async function connect(seat){
    const ws=clients[seat]=new WebSocket('ws://127.0.0.1:'+server.address().port+'/'+seat)
    ws.on('error',e=>errors.push(e.name))
    ws.on('message',data=>{
      if(clients[seat]!==ws)return
      const raw=String(data),s=JSON.parse(raw).state
      if(s?.phase!=='running')return
      const sent=history.get(raw),now=performance.now()
      if(sent===undefined){errors.push('unexpected public state');return}
      if(seat>0&&blockedAt&&sent>=blockedAt)errors.push('state during backpressure')
      counts[seat]++
      if(seat===2&&returnStart&&!returned&&s.players[2].online){
        returned=now-returnStart
        log.mark('returned',{delayMs:returned})
      }
      if(waiting.has(seat)&&sent>released){
        waiting.delete(seat)
        samples.push(now-released)
        log.mark('fresh',{seat,tick:Math.round(s.elapsed*HZ),delayMs:now-released})
      }
    })
    await once(ws,'open')
  }
  log.stage('connect')
  for(let i=0;i<seats.length;i++)await connect(i)
  clients[0].send(JSON.stringify({type:'start'}))
  await started.promise
  log.stage('drive')
  const events=trace().filter(e=>e.ms<=10000&&e.action!=='frame')
  events.push({ms:3600,action:'block'},{ms:3900,action:'unblock'})
  let seq=0
  for(const {ms,action,seat,keys} of events.sort((a,b)=>a.ms-b.ms)){
    while(performance.now()<epoch+ms)await sleep(Math.max(1,epoch+ms-performance.now()))
    if(action==='input'||action==='stale'){
      const round=action==='input'?1:0
      log.mark('send',{seat,seq:++seq,targetMs:ms,round})
      clients[seat].send(JSON.stringify({...drive,round,seq,nitro:action==='stale',...keys}))
    }else if(action==='disconnect'){
      clients[seat].close()
      await once(peers[seat],'close')
      log.mark('offline',{seat})
    }else if(action==='rejoin'){
      returnStart=performance.now()
      await connect(seat)
    }else if(action==='block'){
      assert.equal(waiting.size,0)
      blockedAt=performance.now()
      for(const ws of peers.slice(1))Object.defineProperty(ws,'bufferedAmount',{configurable:true,value:65536})
      log.mark('block')
    }else if(action==='unblock'){
      assert.ok(blockedAt)
      blockedAt=0
      for(let i=1;i<peers.length;i++){
        delete peers[i].bufferedAmount
        waiting.add(i)
      }
      released=performance.now()
      log.mark('release')
    }
  }
  // An ordered ping after the last input flushes each connection before replay.
  await Promise.all(clients.map(ws=>{
    const pong=once(ws,'pong')
    ws.ping()
    return pong
  }))
  game.close()
  assert.deepEqual(errors,[])
  assert.equal(capture.filter(e=>e.action==='input').length,seq-1)
  assert.equal(capture.filter(e=>e.action==='rejoin').length,1)
  assert.equal(capture.filter(e=>e.action==='disconnect').length,1)
  assert.ok(counts.every(n=>n>0)&&returned!=null)
  assert.equal(samples.length,22)
  samples.sort((a,b)=>a-b)
  const p95=samples[Math.ceil(samples.length*.95)-1]
  log.mark('summary',{counts,p95,returned})
  console.log('Loopback fresh p95 (ms)',p95,'after reconnect (ms)',returned)
  assert.ok(p95<100)
  log.stage('recorded-replay')
  t.mock.timers.enable({apis:['setInterval']})
  for(let i=0;i<repetitions;i++)replayCapture(t,capture)
  log.mark('matched',{repetitions,snapshots:capture.filter(e=>e.action==='snapshot').length})
})
