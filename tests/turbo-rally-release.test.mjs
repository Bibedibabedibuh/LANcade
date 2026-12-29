import test from 'node:test'
import assert from 'node:assert/strict'
import {partyClients} from './party-clients.mjs'
import pack from '../build/turbo-rally.cjs'

test('Turbo Rally contains both native workers and all release data',()=>{
  const {files}=pack.verifyPack()
  assert.equal(files.length,297)
  assert.equal(files.filter(([name])=>name.startsWith('music/')).length,6)
})

const exe=process.env.LANCADE_TEST_EXE
test('Windows release delivers race geometry to host and guest',{skip:!exe},async t=>{
  const {join,until}=await partyClients(t,{exe})
  const host=await join('PilotOne',0),guest=await join('PilotTwo',1)
  const game='funtracks',party=host.party
  const room=()=>party.state.active[game]
  party.send({type:'open',game})
  await until(room)
  const a=host.connect(game),b=guest.connect(game)
  await until(()=>room().ready?.players.length===2)
  party.send({type:'readyAll',game,key:room().ready.key})
  await until(()=>room().ready?.all)
  a.send({type:'start',round:0,serial:0})
  await until(()=>a.scene?.length>1024&&b.scene?.length>1024)
  assert.equal(room().phase,'running')
  party.send({type:'close',game})
  await until(()=>!room())
})
