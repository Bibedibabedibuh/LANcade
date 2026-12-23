import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createReadiness} from '../app/readiness.mjs'

function setup(game,session=false){
  function user(id,host=false,watch=false){
    return {id,host,name:id,gameTabs:new Map([[game,{watch}]]),
      playing:new Map([[game,{protocol:'tab.'+id,readyState:1}]])}
  }
  const host=user('owner',true),guest=user('guest'),viewer=user('viewer',false,true)
  const room=createReadiness(game,session)
  const snapshot=(phase,others=[],training=false)=>room.snapshot(
    {phase,playerIds:[host.id,guest.id,viewer.id],training},[host,...others])
  const vote=(who,key,ready)=>room.vote(who,who.playing.get(game),{type:'ready',key,ready})
  return {host,guest,viewer,snapshot,vote}
}

for(const [game,phase] of [['galopp','lobby'],['brickstorm','waiting'],['castle','setup']]){
  test(game+' requires explicit votes in setup',()=>{
    const {snapshot,guest,viewer,host,vote}=setup(game,true)
    const first=snapshot(phase)
    assert.equal(first.all,false)
    assert.ok(!('autoAt' in first||'autoDue' in first))
    assert.ok(vote(host,first.key,true))
    const joined=snapshot(phase,[guest,viewer])
    assert.equal(joined.all,false)
    assert.ok(vote(guest,joined.key,true))
    assert.equal(snapshot(phase,[guest,viewer]).all,true)
    assert.ok(vote(host,joined.key,false))
    assert.equal(snapshot(phase,[guest,viewer]).all,false)
  })
}

test('only the current room leader can ready everyone, independently of server rights',()=>{
  const game='galopp'
  const make=(id,host)=>({id,name:id,host,gameTabs:new Map([[game,{}]]),
    playing:new Map([[game,{protocol:'tab.'+id,readyState:1}]])})
  const admin=make('admin',true),guest=make('guest',false)
  let leader=guest
  const room=createReadiness(game,false,u=>u===leader)
  const snapshot=()=>room.snapshot({phase:'lobby',playerIds:[admin.id,guest.id]},[admin,guest])
  const ready=u=>room.vote(u,u.playing.get(game),{type:'readyAll',key:snapshot().key})
  assert.equal(ready(admin),false)
  assert.equal(ready(guest),true)
  assert.equal(snapshot().all,true)
  room.reset()
  leader=admin
  assert.equal(ready(guest),false)
  assert.equal(ready(admin),true)
})
