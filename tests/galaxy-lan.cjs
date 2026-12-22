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
  party.send({type:'open',game:'galaxy'})
  await until(()=>party.enter)
  const c=channel('galaxy')
  await until(()=>c.latest)
  c.party=party
  c.reconnect=()=>channel('galaxy')
  return c
}
async function run(){
  const url=await until(()=>log.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0])
  const h=await join(url,0)
  const guests=await Promise.all(Array.from({length:11},(_,i)=>join(url.replace('127.0.0.1','localhost'),i+1)))
  const all=[h,...guests]
  await readyPlayers('galaxy',all,until)
  await until(()=>all.every(c=>c.latest.rows.length===12))
  assert.equal(new Set(h.latest.rows.map(p=>p.color)).size,12)
  if(process.argv.includes('--bonus')){
    h.send({type:'start'})
    await until(()=>h.latest.phase==='running'&&h.latest.time>=2.2)
    h.send({type:'input',keys:['nova']})
    const rewards=c=>c.latest.world.fx.filter(f=>f.type==='formation')
    await until(()=>rewards(h).length)
    assert.deepEqual(rewards(h).map(f=>f.points),[250])
    const score=h.latest.rows.find(p=>p.id===h.latest.id).score
    assert.ok(score>=650)
    await until(()=>guests.every(c=>c.latest.rows.find(p=>p.id===h.latest.id).score===score))
    assert.ok(guests.every(c=>!rewards(c).length))
    console.log('PASS 12 pilots see the score, only the shooter sees the formation reward')
    return
  }
  if(process.argv.includes('--crossing')){
    h.send({type:'config',key:'stage',value:5})
    h.send({type:'start'})
    const falcons=c=>c.latest.world?.enemies.filter(e=>e[1]==='falcon')||[]
    await until(()=>all.every(c=>falcons(c).length===4))
    for(const c of all){
      const flock=falcons(c)
      assert.equal(flock.filter(e=>e[2]<0&&e[9]>0).length,2)
      assert.equal(flock.filter(e=>e[2]>464&&e[9]<0).length,2)
    }
    await until(()=>all.every(c=>falcons(c).length===4&&falcons(c).every(e=>e[2]>0&&e[2]<464)))
    await until(()=>all.every(c=>falcons(c).length===0))
    console.log('PASS 12 pilots received both inbound flights, crossing and exit')
    return
  }
  // Legacy paint commands cannot override the automatic assignment.
  const automatic=new Map(h.latest.rows.map(p=>[p.id,p.color]))
  h.send({type:'color',value:8})
  guests[0].send({type:'color',value:'#ffbd27'})
  all.forEach((c,i)=>c.send({type:'ship',value:(i+2)%3}))
  await until(()=>all.every((c,i)=>h.latest.rows.find(a=>a.id===c.latest.id).ship===(i+2)%3))
  for(const p of h.latest.rows){
    assert.equal(p.color,automatic.get(p.id))
    assert.equal('chosen' in p,false)
  }
  h.send({type:'config',key:'mode',value:'boss'})
  h.send({type:'config',key:'difficulty',value:3})
  h.send({type:'start'})
  await until(()=>all.every(c=>c.latest.phase==='running'))
  assert.ok(all.every(c=>c.latest.rows.every(p=>p.color===automatic.get(p.id))))
  all.forEach((c,i)=>c.send({type:'input',keys:i===0?[]:['fire',i%2?'right':'left']}))
  await until(()=>all.every(c=>c.latest.time>2.2))
  assert.equal(new Set(all.map(c=>c.latest.world.slot)).size,12)
  for(const [i,c] of all.entries()){
    const m=c.latest
    assert.equal(m.world.slot,m.rows.find(a=>a.id===m.id).slot)
    assert.equal(m.world.weapon,(i+2)%3)
    assert.ok(m.world.shots.every(s=>s[1]===m.world.weapon))
    assert.equal(m.world.shots.length>0,!!i)
    assert.ok(c.frames>90)
  }
  h.send({type:'stop'})
  await until(()=>all.every(c=>c.latest.phase==='finished'))
  for(const c of all){
    assert.deepEqual(c.latest.rows,h.latest.rows)
    assert.deepEqual(c.latest.report.awards,h.latest.report.awards)
  }
  await sleep(900)
  const resumed=guests[0].reconnect()
  await until(()=>resumed.latest?.phase==='finished')
  assert.ok(resumed.latest.report.elapsed>=850)
  assert.deepEqual(resumed.latest.rows,h.latest.rows)
  assert.deepEqual(resumed.latest.report.awards,h.latest.report.awards)
  console.log('PASS 12 independent loopback clients, Bullet Hell, Boss Rush and shared results')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{
  for(const s of sockets)s.terminate()
  server.kill()
})
