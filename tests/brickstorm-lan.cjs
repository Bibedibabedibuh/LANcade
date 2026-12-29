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
    const client={frames:0,timings:[],send:m=>sock.send(JSON.stringify(m))}
    sock.on('message',raw=>{
      const m=JSON.parse(raw)
      if(m.d)client.timings.push(...m.d)
      if(m.type==='error')errors.push(m.message)
      if(m.you)client.id=m.you
      else if(m.type)client[m.type]=m
      else {client.latest=m;client.frames++}
    })
    sock.on('error',e=>errors.push(e.message))
    return client
  }
  const party=channel('party')
  await until(()=>party.me)
  const name='Spieler'+i
  party.send({type:'name',name})
  await until(()=>party.me.name===name)
  party.send({type:'open',game:'brickstorm'})
  await until(()=>party.enter)
  const c=channel('brickstorm')
  await until(()=>c.latest)
  c.party=party
  c.reconnect=()=>channel('brickstorm')
  return c
}
async function run(){
  const url=await until(()=>log.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0])
  const h=await join(url,0)
  const guests=await Promise.all(Array.from({length:11},(_,i)=>join(url.replace('127.0.0.1','localhost'),i+1)))
  const all=[h,...guests]
  await readyPlayers('brickstorm',all,until)
  await until(()=>all.every(c=>c.latest.players?.length===12))
  assert.equal(new Set(all.map(c=>c.id)).size,12)
  h.send({type:'set',key:'goal',value:'score'})
  h.send({type:'set',key:'chaos',value:true})
  h.send({type:'set',key:'extra',value:true})
  h.send({type:'set',key:'power:Laser',value:false})
  await until(()=>all.every(c=>c.latest.options.disabledPowers.includes('Laser')))
  guests[0].send({type:'set',key:'power:Laser',value:true})
  const rules=['fever','comeback','finale','chaosGoldrausch','chaosBlitzduell']
  for(const key of rules)h.send({type:'set',key,value:false})
  await until(()=>all.every(c=>rules.every(key=>c.latest.options[key]===false)))
  for(const key of rules)guests[0].send({type:'set',key,value:true})
  h.send({type:'start'})
  await until(()=>all.every(c=>c.latest.phase==='running'&&c.latest.elapsed>=0))
  assert.equal(new Set(h.latest.players.map(p=>p.target)).size,12)
  assert.ok(all.every(c=>c.latest.options.chaos&&c.latest.nextEvent>20000&&c.latest.nextEvent<=30000))
  assert.ok(all.every(c=>rules.every(key=>c.latest.options[key]===false)))
  assert.ok(all.every(c=>c.latest.options.disabledPowers.join()==='Laser'))
  assert.equal(new Set(h.latest.players.map(p=>p.next.join())).size,1)
  assert.equal(new Set(h.latest.players.map(p=>p.untilCore)).size,1)
  assert.ok(h.latest.players.every(p=>p.untilCore>=9&&p.untilCore<=14&&p.inventory.every(v=>v===null)))
  all.forEach((c,i)=>{
    c.send({type:'input',action:i%2?'left':'right'})
    const drop={type:'input',action:'drop',seq:i+1,gameNo:c.latest.gameNo,round:c.latest.round}
    if(i%2===0)drop.d=1
    c.send(drop)
    c.send(drop)
  })
  await until(()=>all.every(c=>c.latest.players.every(p=>p.score>0)))
  all.forEach((c,i)=>{
    assert.ok(c.latest.players.every(p=>p.pieces===1))
    if(i%2)assert.deepEqual(c.timings,[])
    else{
      assert.equal(c.timings.length,2)
      assert.equal(c.timings[0],i+1)
      assert.ok(c.timings[1]>=0)
    }
  })
  const original=guests[0]
  const before=h.latest.players.find(p=>p.id===original.id)
  const back=original.reconnect()
  await until(()=>back.latest?.players?.length===12)
  assert.equal(back.id,original.id)
  assert.equal(back.latest.players.find(p=>p.id===back.id).grid,before.grid)
  back.send({type:'input',action:'hold'})
  await until(()=>h.latest.players.find(p=>p.id===back.id).held)
  // Spread the guest's pieces over both edges, everyone else stacks in the middle.
  const connected=[h,back,...guests.slice(1)]
  for(let i=0;i<14;i++){
    for(let n=0;n<6;n++)back.send({type:'input',action:i%2?'left':'right'})
    back.send({type:'input',action:'drop'})
  }
  for(const c of connected)if(c!==back)for(let i=0;i<20;i++)c.send({type:'input',action:'drop'})
  await until(()=>connected.every(c=>c.latest.scoreChoice?.id===back.id))
  const {gameNo,round,elapsed}=back.latest
  back.send({type:'scoreChoice',gameNo,round,finish:true})
  await until(()=>connected.every(c=>c.latest.phase==='finished'))
  for(const c of connected){
    assert.equal(c.latest.elapsed,elapsed)
    assert.deepEqual(c.latest.places,back.latest.places)
    assert.ok(c.latest.report)
  }
  assert.deepEqual(errors,[])
  console.log('PASS 12 clients, chaos schedule, target assignment, identical sequence, inputs, reconnect, hold, Score Attack finish')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{
  for(const s of sockets)s.terminate()
  server.kill()
})
