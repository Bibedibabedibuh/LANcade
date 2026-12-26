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
  const name='Springer'+i
  party.send({type:'name',name})
  await until(()=>party.me.name===name)
  party.send({type:'open',game:'hoehenrausch'})
  await until(()=>party.enter)
  const c=channel('hoehenrausch')
  await until(()=>c.latest)
  c.party=party
  c.reconnect=()=>channel('hoehenrausch')
  return c
}
async function run(n){
  const url=await startServer()
  const h=await join(url,0)
  const guests=await Promise.all(Array.from({length:n-1},(_,i)=>join(url.replace('127.0.0.1','localhost'),i+1)))
  const all=[h,...guests]
  await readyPlayers('hoehenrausch',all,until)

  await until(()=>all.every(c=>c.latest.players.length===n))
  const ids=all.map(c=>c.welcome.id)
  assert.equal(new Set(ids).size,n)
  const seconds=matrix?[120,150,180][(n-2)%3]:120
  if(matrix){
    h.send({type:'settings',round:0,key:'seconds',value:seconds})
    await until(()=>all.every(c=>c.latest.settings.seconds===seconds))
  }
  h.send({type:'start',round:0})
  await until(()=>all.every(c=>c.latest.phase==='running'&&c.latest.tick>=8))
  all.forEach((c,i)=>{
    const msg={type:'move',dir:i%2?1:-1,seq:7,round:1,tick:c.latest.tick}
    c.send(msg)
    c.send({...msg,seq:6,dir:0})
  })
  await until(()=>all.every(c=>c.latest.tick>24))
  for(const c of all){
    assert.equal(c.latest.seed,h.latest.seed)
    assert.equal(c.latest.players.length,n)
    for(const [i,id] of ids.entries()){
      const p=c.latest.players.find(p=>p.id===id)
      assert.equal(p.dir,i%2?1:-1)
      assert.equal(p.seq,7)
      assert.equal(p.bot,undefined)
    }
  }
  const guest=guests.at(-1)
  guest.sock.terminate()
  const current=()=>h.latest.players.find(p=>p.id===guest.welcome.id)
  await until(()=>!current().online)
  const before=current().best
  const resumed=guest.reconnect()
  await until(()=>resumed.latest&&current().online)
  assert.equal(resumed.welcome.id,guest.welcome.id)
  assert.ok(current().best>=before)
  assert.equal(h.latest.players.length,n)
  assert.deepEqual(errors,[])
  if(!matrix)return console.log('OK · 12 unabhängige WebSockets, 12 Eingaben, gleicher Turm, Wiederverbindung')
  // Drive public inputs from each client's own snapshots, in real time.
  // Stagger the first move to exercise charges and overtaking.
  all[n-1]=resumed
  const {tower,delta,stable,canDouble,FINAL,HZ,goal}=await import('../app/public/hoehenrausch/rules.js')
  let route=tower(h.latest.seed,h.latest.settings).filter(stable),dock=goal(h.latest.settings)
  all.forEach((c,i)=>{
    let seq=7,last=-1,previous=0
    c.drive=s=>{
      if(s.phase!=='running'||s.tick===last)return
      if(goal(s.settings)!==dock){
        dock=goal(s.settings)
        route=tower(s.seed,s.settings).filter(stable)
      }
      if(s.end-s.tick<=FINAL)c.finale=true
      last=s.tick
      const p=s.players.find(p=>p.id===ids[i])
      if(p.finish!=null||s.tick<60+i*13)return
      if(p.best<previous)errors.push('Besthöhe gesunken')
      previous=p.best
      const height=p.y+Math.max(0,p.vy)**2/40
      const a=route.findLast(a=>a.y<=height+.001)
      const dx=a?delta(a.x,p.x)-p.vx*Math.abs(p.vx)/96:0
      const key=p.cannon||p.stock?'action':canDouble(p,s.tick)&&p.vy<=1&&p.vy>=-3?'jump':undefined
      const dir=Math.abs(dx)<.3?0:Math.sign(dx)
      c.send({type:'move',dir,key,seq:++seq,round:s.round,tick:s.tick})
    }
  })
  await until(()=>all.every(c=>c.latest.phase==='finished'),(seconds+12)*1000)
  const final=h.latest.players
  for(const c of all){
    assert.deepEqual(c.latest.players,final)
    assert.equal(c.latest.settings.target,dock)
    assert.deepEqual(c.latest.report.awards,h.latest.report.awards)
    assert.ok(c.frames>500)
  }
  assert.ok(final.every(p=>p.online&&!p.dnf&&p.best>12000))
  assert.ok(final.some(p=>p.best>=dock*90))
  assert.ok(final.some(p=>p.boosts>0))
  assert.ok(final.some(p=>p.uranium>0))
  console.log(n+' Plätze · '+seconds+' s · '+all.filter(c=>c.finale).length+' im Finale · '+goal(h.latest.settings)+' m · '+final.filter(p=>p.finish).length+' im Ziel · '+final.reduce((s,p)=>s+p.uranium,0)+' Uran · '+(h.latest.tick/HZ).toFixed(2)+' s · identischer Endstand')
  assert.ok(all.every(c=>c.finale),'Finale fehlt bei '+n+' Spielern')
}
async function test(){
  if(!matrix)return run(12)
  await Promise.all(Array.from({length:11},(_,i)=>run(i+2)))
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{
  for(const s of sockets)s.terminate()
  for(const server of servers)server.kill()
})
