import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {available as funTracksAvailable} from '../app/games/funtracks/engine.mjs'
import {partyClients} from './party-clients.mjs'
import readyPlayers from './ready-players.cjs'

const start={type:'start',round:0,serial:0}
const engine=new URL('../jetoni/JetoniEngine.exe',import.meta.url)
const games=readdirSync(new URL('../app/games/',import.meta.url),{withFileTypes:true})
  .filter(entry=>entry.isDirectory()).map(entry=>entry.name)

test('every game waits for all human players, including the host',async t=>{
  const {join,until,blocked}=await partyClients(t,{exe:process.env.LC_RUNTIME})
  const [host,guest]=await Promise.all([join('Host',0),join('Lena',1)])
  const h=host.party
  for(const game of games)await t.test(game,async sub=>{
    if(game==='funtracks'&&!funTracksAvailable)return sub.skip('Local Turbo Rally package required')
    if(game==='jetoni'&&(process.platform!=='win32'||!existsSync(engine)))return sub.skip('Build JetoniEngine first')
    const room=()=>h.state.active[game]
    h.send({type:'open',game})
    await until(room)
    sub.after(async()=>{
      h.send({type:'close',game})
      await until(()=>!room())
    })
    const owner=host.connect(game)
    guest.connect(game)
    await until(()=>room().ready?.players.length===2)
    const {key,players}=room().ready
    assert.ok(players.every(p=>!p.ready))
    const launch=()=>owner.send(game==='jetoni'?{cmd:'start',minutes:1}:start)
    guest.party.send({type:'ready',game,key,ready:true})
    await until(()=>room().ready.players.some(p=>p.id===guest.party.me.id&&p.ready))
    await blocked(h,launch)
    assert.match(h.error.message,/Host/)
    guest.party.send({type:'ready',game,key,ready:false})
    h.send({type:'ready',game,key,ready:true})
    await until(()=>room().ready.players.every(p=>p.ready===(p.id===h.me.id)))
    await blocked(h,launch)
    assert.match(h.error.message,/Lena/)
    h.send({type:'readyAll',game,key})
    await until(()=>room().ready?.all)
    assert.ok(room().ready.players.every(p=>p.ready))
    guest.party.send({type:'ready',game,key,ready:false})
    await until(()=>!room().ready.all)
    await blocked(h,launch)
    assert.match(h.error.message,/Lena/)
    guest.party.send({type:'ready',game,key,ready:true})
    await until(()=>room().ready.all)
    launch()
    await until(()=>room().phase==='running')
    assert.equal(room().ready,null)
    const back={type:'backToRoom',game,key:room().returnKey}
    assert.ok(back.key,game)
    for(const [client,msg] of [[guest.party,back],[h,{...back,key:'stale'}]]){
      delete client.pong
      client.send(msg)
      client.send({type:'ping'})
      await until(()=>client.pong)
      assert.equal(room().phase,'running')
    }
    h.send(back)
    await until(()=>room()?.ready?.players.length===2)
    assert.equal(room().returnKey,undefined)
    assert.equal(room().leaderId,h.me.id)
    assert.notEqual(room().ready.key,key)
    assert.ok(room().ready.players.every(p=>!p.ready))
    if(game==='jetoni'){
      h.send({type:'readyAll',game,key:room().ready.key})
      await until(()=>room().ready.all)
      launch()
      await until(()=>room().phase==='running')
      assert.notEqual(room().returnKey,back.key)
      h.send(back)
      delete h.pong
      h.send({type:'ping'})
      await until(()=>h.pong)
      assert.equal(room().phase,'running')
      owner.send({cmd:'restart'})
      await until(()=>room().ready?.players.length===2)
      assert.notEqual(room().ready.key,key)
      assert.ok(room().ready.players.every(p=>!p.ready))
      await blocked(h,launch)
    }
  })
})

test('only the seated host tab can ready the current roster, without starting or persisting votes',async t=>{
  const {join,until}=await partyClients(t)
  const [host,guest,viewer]=await Promise.all([join('Host',0),join('Lena',1),join('Ben',2)])
  const game='galopp',h=host.party,room=()=>h.state.active[game]
  const ready=()=>room()?.ready
  const all=key=>({type:'readyAll',game,key})
  const flushed=async peer=>{
    delete peer.pong
    peer.send({type:'ping'})
    await until(()=>peer.pong)
  }
  h.send({type:'open',game})
  await until(room)
  guest.connect(game)
  viewer.connect(game+'?watch=1')
  await until(()=>ready()?.players.length===1&&room().viewerKeys.length===1)
  h.send(all(ready().key))
  await flushed(h)
  assert.equal(ready().players[0].ready,false)

  host.connect(game)
  const other=host.connect('party','lancade.other')
  await until(()=>ready()?.players.length===2&&other.me)
  const {key}=ready()
  for(const peer of [guest.party,viewer.party,other]){
    peer.send({...all(key),host:true,id:h.me.id})
    await flushed(peer)
  }
  h.send(all('wrong'))
  h.send(all(undefined))
  await flushed(h)
  assert.ok(ready().players.every(p=>!p.ready))
  h.send(all(key))
  await until(()=>ready()?.all&&guest.party.state.active[game]?.ready?.all)
  assert.deepEqual(new Set(ready().players.map(p=>p.id)),new Set([h.me.id,guest.party.me.id]))
  assert.equal(room().phase,'lobby')

  // A new game socket using the same identity replaces its own seat.
  guest.connect(game)
  await until(()=>ready()?.key!==key&&ready()?.players.length===2)
  const replacement=ready().key
  h.send(all(key))
  await flushed(h)
  assert.equal(ready().players.find(p=>p.id===guest.party.me.id).ready,false)
  assert.equal(ready().players.find(p=>p.id===h.me.id).ready,true)
  h.send(all(replacement))
  await until(()=>ready()?.all)

  h.send({type:'close',game})
  await until(()=>!room())
  h.send({type:'open',game})
  await until(room)
  const next=host.connect(game)
  guest.connect(game)
  await until(()=>ready()?.players.length===2)
  assert.notEqual(ready().key,replacement)
  h.send(all(replacement))
  await flushed(h)
  assert.ok(ready().players.every(p=>!p.ready))
  h.send(all(ready().key))
  await until(()=>ready()?.all)
  next.send(start)
  await until(()=>room().phase==='running')
  assert.equal(ready(),null)
})

test('practice with bots still requires the solo player to opt in',async t=>{
  const {join,until,blocked}=await partyClients(t)
  const host=await join('Host',0),h=host.party
  for(const game of ['toyboxtnt','triggerfriends','cableclash','rtminigolf','panic']){
    const room=()=>h.state.active[game]
    h.send({type:'open',game})
    await until(room)
    const owner=host.connect(game)
    await until(()=>room().ready?.players.length===1)
    if(game==='panic')owner.send({type:'mode',mode:'royale'})
    else owner.send(game==='rtminigolf'?{type:'bot',action:'add',level:1}:{type:'add',level:1})
    if(game!=='panic')await until(()=>room().count===2)
    assert.equal(room().ready.players.length,1)
    const launch=()=>owner.send(game==='panic'?{type:'duel',level:1}:start)
    await blocked(h,launch)
    await readyPlayers(game,[host],until)
    launch()
    await until(()=>room().phase==='running')
    assert.equal(room().ready,null)
    h.send({type:'close',game})
    await until(()=>!room())
  }
})

test('votes are bound to an active seat, current room and matching tab',async t=>{
  const {join,until,blocked}=await partyClients(t)
  const [host,guest,viewer]=await Promise.all([join('Host',0),join('Lena',1),join('Ben',2)])
  const game='galopp',h=host.party,room=()=>h.state.active[game]
  h.send({type:'open',game})
  await until(room)
  const owner=host.connect(game)
  await readyPlayers(game,[host],until)
  const first=room().ready.key
  const peer=guest.connect(game)
  viewer.connect(game+'?watch=1')
  await until(()=>room().ready.players.length===2&&room().viewerKeys.length===1)
  const {key}=room().ready
  assert.notEqual(key,first)
  assert.deepEqual(room().ready.players.map(p=>p.ready),[true,false])
  const stale=guest.connect('party','lancade.other')
  await until(()=>stale.me)
  stale.send({type:'ready',game,key,ready:true})
  viewer.party.send({type:'ready',game,key,id:guest.party.me.id,ready:true})
  guest.party.send({type:'ready',game,key:first,ready:true})
  guest.party.send({type:'ready',game,key,ready:1})
  h.send({type:'ready',game,key,id:guest.party.me.id,ready:true})
  await blocked(h,()=>owner.send(start))
  assert.match(h.error.message,/Lena/)
  await readyPlayers(game,[host,guest],until)
  peer.ws.close()
  await until(()=>room().ready.players.length===1)
  assert.equal(room().ready.all,true)
  guest.connect(game)
  await until(()=>room().ready.players.length===2)
  assert.deepEqual(room().ready.players.map(p=>p.ready),[true,false])
  guest.party.send({type:'leave',game})
  await until(()=>room().ready.players.length===1)
  owner.send(start)
  await until(()=>room().phase==='running')
})
