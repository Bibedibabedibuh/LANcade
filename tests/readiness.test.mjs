import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {partyClients} from './party-clients.mjs'
import readyPlayers from './ready-players.cjs'

const start={type:'start',round:0,serial:0}
const engine=new URL('../jetoni/JetoniEngine.exe',import.meta.url)
const games=readdirSync(new URL('../app/games/',import.meta.url),{withFileTypes:true})
  .filter(entry=>entry.isDirectory()).map(entry=>entry.name)

test('every game waits for all human players, including the host',async t=>{
  const {join,until,blocked}=await partyClients(t)
  const [host,guest]=await Promise.all([join('Host',0),join('Lena',1)])
  const h=host.party
  for(const game of games)await t.test(game,async sub=>{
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
    guest.party.send({type:'ready',game,key,ready:true})
    await until(()=>room().ready.all)
    launch()
    await until(()=>room().phase==='running')
    assert.equal(room().ready,null)
    if(game==='jetoni'||game==='thronewars'){
      owner.send(game==='jetoni'?{cmd:'restart'}:{type:'reset'})
      await until(()=>room().ready?.players.length===2)
      assert.notEqual(room().ready.key,key)
      assert.ok(room().ready.players.every(p=>!p.ready))
      await blocked(h,launch)
    }
  })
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
