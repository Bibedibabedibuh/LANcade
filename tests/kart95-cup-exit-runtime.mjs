import {test} from 'node:test'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {partyClients} from './party-clients.mjs'
import ready from './ready-players.cjs'

for(const track of [0,24])test('Windows cup exit '+track,{timeout:240000},async t=>{
  const {join,until}=await partyClients(t,{exe:resolve('runtime/LANcade.exe')})
  const [host,guest,viewer]=await Promise.all(['Host','Gast','Publikum'].map((name,i)=>join(name,i)))
  host.party.send({type:'open',game:'kart95'})
  await until(()=>host.party.state.active.kart95)
  const rooms=[host,guest].map(c=>c.connect('kart95'))
  await until(()=>rooms.every(c=>c.welcome))
  const audience=viewer.connect('kart95?watch=1')
  const view=()=>audience.state?.state
  await until(()=>view()?.players.length===2)
  const options={mode:'cup',track,mirror:track===24,laps:1,cc:2,enabled:0}
  for(const [key,value] of Object.entries(options))rooms[0].send({type:'option',key,value})
  rooms[0].send({type:'bot',action:'fill',level:1})
  await until(()=>view()?.players.length===12&&Object.entries(options).every(([k,v])=>view().settings[k]===v))
  await ready('kart95',[host,guest],until)
  rooms[0].send({type:'start'})
  await until(()=>view().phase==='running')
  while(!view().next){
    const revision=view().revision
    await until(()=>view().revision>revision)
    assert.equal(view().phase,'running')
  }
  const awarded=view().cup
  assert.ok(awarded.some(row=>row.points===15))
  await until(()=>rooms.every(c=>c.state.state.next))
  for(const c of rooms)assert.deepEqual(c.state.state.cup,awarded)
  // Rejoin inside the intermission, before another heat can supply a snapshot.
  const guestId=rooms[1].welcome.id,completed=view()
  rooms[1].ws.close()
  await until(()=>view().players.find(p=>p.id===guestId)?.online===false)
  assert.ok(view().next)
  rooms[1]=guest.connect('kart95')
  await until(()=>rooms[1].welcome&&rooms[1].state&&view().players.find(p=>p.id===guestId)?.online)
  await until(()=>rooms.every(c=>c.state.state.revision===view().revision))
  assert.equal(rooms[1].welcome.id,guestId)
  assert.ok(view().next)
  assert.equal(view().round,completed.round)
  assert.deepEqual(view().players,completed.players)
  assert.deepEqual(view().cup,awarded)
  for(const c of rooms)assert.deepEqual(c.state.state,view())
  for(const [i,user] of [[1,guest],[0,host]]){
    user.party.send({type:'leave',game:'kart95'})
    await until(()=>view().players.find(p=>p.id===rooms[i].welcome.id)?.dnf)
    assert.deepEqual(view().cup,awarded)
  }
  await until(()=>view().phase==='finished'||view().round>1)
  const final=view()
  assert.equal(final.round,1)
  assert.equal(final.phase,'finished')
  assert.equal(final.next,false)
  assert.deepEqual(final.cup,awarded)
  assert.equal(final.players.filter(p=>p.dnf).length,2)
  const bots=final.players.filter(p=>p.bot!=null)
  for(const p of final.players){
    assert.equal(p.points,awarded.find(row=>row.id===p.id).points)
    assert.equal(p.rank,p.bot==null?null:1+bots.filter(q=>q.points>p.points).length)
  }
  t.diagnostic(JSON.stringify({track,revision:final.revision,points:awarded.map(row=>row.points)}))
})
