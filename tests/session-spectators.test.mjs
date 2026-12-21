import {test} from 'node:test'
import assert from 'node:assert/strict'
import readyPlayers from './ready-players.cjs'
import {partyClients} from './party-clients.mjs'

test('a session seat missed at launch can watch, reconnect and play the next round',async t=>{
  const {join,until,blocked}=await partyClients(t)
  const list=['toyboxtnt','triggerfriends','rohrkrepierer','toyboxtnt']
  const [host,a,b]=await Promise.all([join('Host',0),join('Lena',1),join('Ben',2)])
  const h=host.party
  h.series('create',{list})
  for(const p of [host,a,b]){
    await until(()=>p.party.state?.series?.phase==='pick')
    p.party.series('pick',{priority:p.priority})
  }
  await until(()=>h.state.series.players.length===3)
  for(const [round,game] of list.entries()){
    h.series('start')
    await until(()=>h.state.series.round===round&&h.state.active[game])
    const [player,late]=round%2?[b,a]:[a,b]
    const owner=host.connect(game),peer=player.connect(game)
    await until(()=>owner.state?.state.players.length===2)
    await readyPlayers(game,[host,player],until)
    delete h.confirmStart
    owner.send({type:'start',round:0})
    await until(()=>h.confirmStart)
    assert.deepEqual(h.confirmStart.missing,[late.party.me.name])
    if(round===0){
      // Confirming a missing participant must not override a withdrawn vote.
      const {key}=h.state.active[game].ready
      player.party.send({type:'ready',game,key,ready:false})
      await until(()=>!h.state.active[game].ready.all)
      await blocked(h,()=>h.series('confirmStart',{request:h.confirmStart.request}))
      await readyPlayers(game,[host,player],until)
      delete h.confirmStart
      owner.send({type:'start',round:0})
      await until(()=>h.confirmStart)
    }
    h.series('confirmStart',{request:h.confirmStart.request})
    await until(()=>h.state.active[game]?.phase==='running')
    delete late.party.enter
    late.party.send({type:'open',game})
    await until(()=>late.party.enter)
    assert.equal(late.party.enter.watch,true,game)
    // Session auto-entry also connects directly without a watch query.
    const viewer=late.connect(game)
    await until(()=>viewer.frames>=2)
    assert.equal(viewer.state.state.players.some(p=>p.id===late.party.me.id),false)
    if(game==='rohrkrepierer')assert.equal(viewer.welcome.watch,true)
    peer.ws.close()
    await until(()=>peer.ws.readyState===WebSocket.CLOSED)
    const back=player.connect(game)
    await until(()=>back.frames>=2&&h.state.active[game]?.viewerKeys.length===1)
    assert.deepEqual(h.state.active[game].viewerKeys,[late.party.me.portraitKey])
    assert.ok(h.state.active[game].playerIds.includes(player.party.me.id))
    assert.equal(back.welcome.id,player.party.me.id)
    h.series('skip')
    await until(()=>!h.state.active[game])
  }
  assert.equal(h.state.series.phase,'done')
})
