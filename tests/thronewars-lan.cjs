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
  h.send({type:'assign',index:1,key:'difficulty',value:2})
  await until(()=>h.room.slots[1].difficulty===2)
  h.send({type:'assign',index:1,key:'difficulty',value:4})
  h.send({type:'assign',index:0,key:'difficulty',value:0})
  h.send({type:'size',count:12})
  await until(()=>h.room.seats.length===12)
  assert.equal(h.room.slots[1].difficulty,2)
  assert.equal(h.room.slots[0].difficulty,undefined)
  h.send({type:'mode',mode:'ffa'})
  await until(()=>h.room.mode==='ffa')
  assert.equal(new Set(h.room.slots.map(s=>s.team)).size,12)
  h.send({type:'size',count:6})
  await until(()=>h.room.slots.length===6)
  h.send({type:'size',count:12})
  await until(()=>h.room.slots.length===12)
  assert.equal(new Set(h.room.slots.map(s=>s.team)).size,12)
  h.send({type:'mode',mode:'shared',teams:3})
  await until(()=>h.room.mode==='shared')
  assert.equal(new Set(h.room.slots.map(s=>s.castle)).size,3)
  assert.equal(h.room.slots[1].difficulty,2)
  const guests=await Promise.all(Array.from({length:11},(_,i)=>join(url.replace('127.0.0.1','localhost'),i+1)))
  const all=[h,...guests]
  await readyPlayers('thronewars',all,until)
  await until(()=>all.every(c=>c.room.seats.filter(Boolean).length===12))
  assert.equal(new Set(all.map(c=>c.room.side)).size,12)
  const ready=()=>h.party.state.active.thronewars.ready
  const oldKey=ready().key
  h.send({type:'mode',mode:'single',teams:2})
  h.send({type:'assign',index:0,key:'team',value:1})
  await until(()=>h.room.mode==='custom')
  const revision=h.room.revision
  guests[0].send({type:'balance',revision})
  h.send({type:'speed',speed:2})
  await until(()=>h.room.speed===2)
  assert.equal(h.room.slots.filter(s=>s.team===1).length,7)
  h.send({type:'balance',revision:h.room.revision})
  await until(()=>ready()?.key!==oldKey&&ready()?.players.length===12)
  assert.ok(ready().players.every(p=>!p.ready))
  assert.equal(h.room.slots.filter(s=>s.team===1).length,6)
  await readyPlayers('thronewars',all,until)
  h.send({type:'speed',speed:1})
  guests[0].send({type:'size',count:2})
  guests[0].send({type:'assign',index:0,key:'team',value:11})
  h.send({type:'mode',mode:'single',teams:3})
  h.send({type:'assign',index:3,key:'castle',value:0})
  h.send({type:'land',value:4})
  h.send({type:'gore',value:2})
  h.send({type:'grouped',value:false})
  h.send({type:'speed',speed:2})
  await until(()=>all.every(c=>c.room.speed===2&&c.room.slots[3].castle===0))
  h.send({type:'start'})
  await until(()=>all.every(c=>c.state))
  for(const c of all){
    assert.equal(c.state.forts.length,11)
    assert.equal(c.state.players.length,12)
    assert.equal(c.room.seed,h.room.seed)
    assert.equal(c.room.options.land,4)
    assert.equal(c.room.options.gore,2)
    assert.equal(c.room.options.grouped,false)
    assert.equal(c.room.slots[0].team,0)
    assert.deepEqual(c.room.slots,h.room.slots)
    c.send({type:'build',kind:0,plot:0})
  }
  await until(()=>all.every(c=>c.state.players[c.room.side].gold===50))
  for(const c of all){
    const p=c.state.players[c.room.side]
    assert.ok(c.state.players.every(v=>v.team===p.team?v.plots[0]?.kind===0:!('plots' in v||'gold' in v)))
    assert.ok(c.state.players.filter(v=>v.team!==p.team).every(v=>v.buildings[0]?.kind===0&&
      v.buildings[0].progress>=0&&v.buildings[0].progress<1&&!('ready' in v.buildings[0])&&!('bounty' in v)))
  }
  const back=guests[0].reconnect()
  await until(()=>back.state)
  assert.equal(back.room.side,guests[0].room.side)
  const active=[h,back,...guests.slice(1)]
  await until(()=>active.every(c=>c.state.units.length===12))
  assert.ok(active.every(c=>c.state.players[c.room.side].firstTrained>0))
  const old=h.state.units.find(u=>u[1]===0)
  h.send({type:'target',to:0})
  await until(()=>h.state.players[0].target===0)
  assert.equal(h.state.units.find(u=>u[0]===old[0])[9],old[9])
  h.send({type:'spell',spell:'rush'})
  h.send({type:'spell',spell:'exhaust',to:1})
  await until(()=>active.every(c=>c.state.forts.find(f=>f.id===1).exhaustUntil>c.state.tick&&c.state.units.find(u=>u[0]===old[0])?.[19]==='rush'))
  h.send({type:'spell',spell:'courier',to:0})
  h.send({type:'spell',spell:'ward',to:0})
  await until(()=>active.every(c=>c.state.forts[0].shield>c.state.tick&&c.state.units.find(u=>u[0]===old[0])?.[9]===0))
  assert.deepEqual(h.orderResult,{type:'orderResult',flag:false,to:0,affected:1})
  assert.ok(active.slice(1).every(c=>!c.orderResult))
  assert.ok(h.state.players[0].cooldowns.courier>0)
  assert.ok(h.state.players[0].cooldowns.ward>0)
  await until(()=>h.state.players[0].gold>=100)
  for(const c of active)c.send({type:'upgrade',plot:0})
  await until(()=>active.every(c=>c.state.players[c.room.side].heroUnlocked))
  assert.ok(active.every(c=>c.room.slots[c.room.side].team===0||!('cooldowns' in c.state.players[0])))
  for(const c of active){
    const side=c.room.side
    c.send({type:'hero',action:'recruit',kind:3*c.room.slots[side].race+Math.floor(side/3)%3})
  }
  await until(()=>active.every(c=>c.state.units.filter(u=>u[10]===5).length===12))
  const hero=h.state.players[0].hero.id
  const origin=h.state.units.find(u=>u[0]===hero)
  h.send({type:'hero',action:'castle',to:1})
  h.send({type:'hero',action:'skill'})
  await until(()=>active.every(c=>{
    const unit=c.state.units.find(u=>u[0]===hero)
    return unit&&Math.hypot(unit[3]-origin[3],unit[4]-origin[4])>55
  }))
  assert.ok(h.state.players[0].hero.ready>h.state.tick)
  assert.equal(h.state.players[0].target,0)
  assert.ok(active.every(c=>!c.room.slots[c.room.side].team||!('hero' in c.state.players[0])))
  const seat=back.room.side
  back.send({type:'target',to:back.room.slots[seat].castle})
  await until(()=>back.state.players[seat].hero.level>=2)
  back.send({type:'hero',action:'specialize',branch:1})
  await until(()=>back.state.players[seat].hero.ranks[1]===1)
  await until(()=>back.state.players[seat].gold>=50)
  const castle=back.room.slots[seat].castle
  assert.equal(back.state.players[seat].hero.shop,null)
  back.send({type:'shop'})
  await until(()=>active.every(c=>{
    const {shop,market}=c.state.forts.find(f=>f.id===castle)
    return c.room.slots[c.room.side].team===back.room.slots[seat].team?shop?.builder===seat:!shop&&market?.building
  }))
  await until(()=>back.state.players[seat].hero.shop===castle&&back.state.players[seat].gold>=50)
  back.send({type:'hero',action:'buy',item:0})
  await until(()=>back.state.players[seat].hero.inventory[0]===0)
  const current=back.state.players[seat].hero
  await until(()=>active.every(c=>c.state.units.some(u=>u[0]===current.id&&u[11]>=2)))
  assert.ok(active.every(c=>c.room.slots[c.room.side].team===back.room.slots[seat].team||!c.state.players[seat].hero))
  await until(()=>h.state.players[0].gold>=75)
  h.send({type:'fortify',level:2})
  await until(()=>active.every(c=>c.state.forts.find(f=>f.id===0)?.level===2))
  await until(()=>active.every(c=>c.state.chest?.at===1200))
  assert.ok(active.every(c=>c.state.chest.x===h.state.chest.x&&c.state.chest.y===h.state.chest.y))
  const again=guests[0].reconnect()
  await until(()=>again.state)
  assert.deepEqual(again.state.chest,h.state.chest)
  assert.equal(again.state.players[again.room.side].hero.id,back.state.players[back.room.side].hero.id)
  assert.equal(again.state.forts.find(f=>f.id===castle).shop.builder,seat)
  assert.equal(again.state.forts.find(f=>f.id===0).max,3300)
  assert.equal(again.state.players[seat].hero.ranks[1],1)
  assert.deepEqual(again.state.players[seat].hero.inventory,[0,null,null,null,null,null])
  assert.ok(again.state.players[seat].hero.xp>=current.xp)
  active[active.indexOf(back)]=again
  h.send({type:'reset'})
  await until(()=>active.every(c=>c.room.phase==='setup'))
  assert.deepEqual(errors,[])
  console.log('Castle Wars OK · 12 Clients, 3 Teams, 11 Burgen, Wellen, Flagge, vier Zauber, Schatzkiste, Stufe II, 12 Helden, Wiedereinstieg')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{
  for(const s of sockets)s.terminate()
  server.kill()
})
