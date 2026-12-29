const {spawn}=require('node:child_process')
const path=require('node:path')
const {setTimeout:sleep}=require('node:timers/promises')
const assert=require('node:assert/strict')
const WebSocket=require('../app/node_modules/ws')
const readyPlayers=require('./ready-players.cjs')
const matrix=process.argv.includes('--matrix')||process.argv.includes('--sprint')
const sprint=process.argv.includes('--sprint')
const noPowers=process.argv.includes('--no-powers')
const handover=process.argv.includes('--handover')
const binary=process.argv.slice(2).find(arg=>!arg.startsWith('--'))
const exe=binary&&path.resolve(binary)
const servers=[]
function startServer(){
  const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
  servers.push(server)
  let log=''
  server.stdout.on('data',d=>log+=d)
  server.stderr.on('data',d=>errors.push(String(d)))
  server.on('error',e=>errors.push(e.message))
  return until(()=>log.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0],exe?90000:15000)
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
  const durations=sprint?[60,90]:[120,150,180]
  const seconds=matrix?durations[(n-2)%durations.length]:120
  if(matrix){
    h.send({type:'course',round:0,code:'0012345'})
    h.send({type:'settings',round:0,key:'seconds',value:seconds})
    if(noPowers)h.send({type:'settings',round:0,key:'powers',value:0})
    await until(()=>all.every(c=>c.latest.course==='0012345'&&c.latest.settings.seconds===seconds&&
      (!noPowers||c.latest.settings.powers===0)))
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
  const {tower,delta,stable,canDouble,FINAL,HZ,goal,score,ranked}=await import('../app/public/hoehenrausch/rules.js')
  let uses=0
  let route=tower(h.latest.seed,h.latest.settings).filter(stable),dock=goal(h.latest.settings)
  all.forEach((c,i)=>{
    let seq=7,last=-1,previous=0,ready
    c.drive=s=>{
      if(s.phase!=='running'||s.tick===last)return
      if(goal(s.settings)!==dock){
        dock=goal(s.settings)
        route=tower(s.seed,s.settings).filter(stable)
      }
      if(s.end-s.tick<=FINAL)c.finale=true
      last=s.tick
      const p=s.players.find(p=>p.id===ids[i])
      if(p.powerReady!=null&&p.powerReady!==ready){
        if(ready!=null&&p.powerReady-ready<3*HZ)errors.push('Power-up vor Ablauf der Sperre eingesetzt')
        ready=p.powerReady
        uses++
      }
      if(p.finish!=null||s.tick<60+i*13)return
      if(p.best<previous)errors.push('Besthöhe gesunken')
      previous=p.best
      const height=p.y+Math.max(0,p.vy)**2/40
      const a=route.findLast(a=>a.y<=height+.001)
      const dx=a?delta(a.x,p.x)-p.vx*Math.abs(p.vx)/96:0
      const use=p.cannon||p.stock&&s.tick>=(p.powerReady??0)
      const key=use?'action':canDouble(p,s.tick)&&p.vy<=1&&p.vy>=-3?'jump':undefined
      const dir=Math.abs(dx)<.3?0:Math.sign(dx)
      c.send({type:'move',dir,key,seq:++seq,round:s.round,tick:s.tick})
    }
  })
  await until(()=>all.every(c=>c.latest.phase==='finished'),(seconds+12)*1000)
  const final=h.latest.players
  const perMetre=seconds>=120?10:noPowers?40:35
  for(const p of final){
    const expected=p.finish==null?0:Math.round((seconds*HZ-p.finish)*125/HZ)
    if(sprint)assert.equal(p.finish,null)
    assert.equal(p.heightRate,perMetre)
    assert.equal(p.timeBonus??0,expected)
    assert.equal(score(p),Math.round(p.best*perMetre/100)+p.uranium*25+expected)
  }
  const places=players=>ranked(players).map(p=>[p.id,p.rank,score(p)])
  for(const c of all){
    assert.deepEqual(c.latest.players,final)
    assert.deepEqual(places(c.latest.players),places(final))
    assert.equal(c.latest.settings.target,sprint?undefined:dock)
    assert.deepEqual(c.latest.report.awards,h.latest.report.awards)
    assert.ok(c.frames>500)
  }
  assert.ok(final.every(p=>p.online&&!p.dnf&&p.best>12000))
  if(!sprint)assert.ok(final.some(p=>p.best>=dock*90))
  assert.ok(final.some(p=>p.boosts>0))
  assert.ok(final.some(p=>p.uranium>0))
  console.log(n+' Plätze · '+seconds+' s · '+all.filter(c=>c.finale).length+' im Finale · '+(sprint?perMetre+' Punkte/m':dock+' m · '+final.filter(p=>p.finish).length+' im Ziel')+' · '+final.reduce((s,p)=>s+p.uranium,0)+' Uran · '+(h.latest.tick/HZ).toFixed(2)+' s · identischer Endstand')
  assert.ok(all.every(c=>c.finale),'Finale fehlt bei '+n+' Spielern')
  console.log(n+' Plätze · '+uses+' Power-up-Einsätze · '+final.reduce((sum,p)=>sum+(p.timeBonus??0),0)+' Zeitpunkte · Rangfolge identisch')
}
async function transfer(){
  const url=await startServer()
  const h=await join(url,0),a=await join(url.replace('127.0.0.1','localhost'),1)
  const b=await join(url.replace('127.0.0.1','localhost'),2)
  const host=h.welcome.id
  h.send({type:'course',round:0,code:'0012345'})
  h.send({type:'bot',action:'add',level:2})
  await until(()=>a.latest.players.length===4&&a.latest.course==='0012345')
  await readyPlayers('hoehenrausch',[h,a,b],until)
  h.send({type:'start',round:0})
  await until(()=>a.latest.tick>60)
  h.sock.terminate()
  const old=()=>a.latest.players.find(p=>p.id===host)
  await until(()=>!old().online)
  const best=old().best
  await until(()=>a.latest.hostId===a.welcome.id&&b.latest.hostId===a.welcome.id)
  const back=h.reconnect()
  back.party=h.party
  await until(()=>back.latest&&old().online)
  assert.equal(back.welcome.id,host)
  assert.ok(old().best>=best&&!old().dnf)
  assert.equal(back.latest.hostId,a.welcome.id)
  assert.equal(back.latest.round,1)
  const players=[a,b,back]
  await until(()=>players.every(c=>c.latest.phase==='finished'),130000)
  const end=a.latest
  for(const c of players)assert.deepEqual(c.latest.players,end.players)
  const bot=end.players.find(p=>p.bot!=null)
  assert.ok(bot.finish>0&&bot.timeBonus>0)
  assert.equal(bot.timeBonus,Math.round((end.end-bot.finish)*125/60))
  await readyPlayers('hoehenrausch',players,until)
  // The old host has no authority. A following message on the same socket
  // would otherwise start a fresh tower before the new leader can repeat it.
  back.send({type:'start',round:1})
  await sleep(150)
  assert.equal(back.latest.phase,'finished')
  a.send({type:'start',round:1,same:true})
  await until(()=>players.every(c=>c.latest.round===2))
  for(const c of players){
    assert.equal(c.latest.seed,end.seed)
    assert.equal(c.latest.hostId,a.welcome.id)
    assert.ok(c.latest.players.every(p=>p.timeBonus==null&&p.best===0))
  }
  console.log('OK · Hostwechsel, Rückkehr, Ende bei Tick '+end.tick+', Bonus '+bot.timeBonus+', Revanche durch neue Leitung')
}
async function test(){
  if(handover)return transfer()
  if(!matrix)return run(12)
  await Promise.all(Array.from({length:11},(_,i)=>run(i+2)))
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{
  for(const s of sockets)s.terminate()
  for(const server of servers)server.kill()
})
