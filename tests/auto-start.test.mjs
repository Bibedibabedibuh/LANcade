import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createReadiness} from '../app/readiness.mjs'

function setup(game,session=false){
  let now=1000
  function user(id,host=false,watch=false){
    return {id,host,name:id,gameTabs:new Map([[game,{watch}]]),
      playing:new Map([[game,{protocol:'tab.'+id,readyState:1}]])}
  }
  const host=user('owner',true),guest=user('guest'),viewer=user('viewer',false,true)
  const room=createReadiness(game,session,()=>now)
  const snapshot=(phase,others=[],training=false)=>room.snapshot(
    {phase,playerIds:[host.id,guest.id,viewer.id],training},[host,...others])
  const vote=(who,key,ready)=>room.vote(who,who.playing.get(game),{type:'ready',key,ready})
  return {host,guest,viewer,snapshot,vote,advance(ms){now+=ms}}
}

for(const [game,phase] of [['galopp','lobby'],['brickstorm','waiting'],['castle','setup']]){
  test(game+' gives the room 60 seconds, including late arrivals and changes of mind',()=>{
    const {snapshot,advance,guest,viewer,host,vote}=setup(game,true)
    const first=snapshot(phase)
    assert.equal(first.autoAt,61000)
    assert.equal(first.autoDue,false)
    assert.ok(vote(host,first.key,true))
    advance(30000)
    const joined=snapshot(phase,[guest,viewer])
    assert.equal(joined.autoAt,first.autoAt)
    assert.notEqual(first.key,joined.key)
    assert.ok(vote(host,joined.key,false))
    advance(29999)
    const waiting=snapshot(phase,[guest,viewer])
    assert.equal(waiting.autoDue,false)
    assert.equal(waiting.all,false)
    advance(1)
    const due=snapshot(phase,[guest,viewer])
    assert.equal(due.autoDue,true)
    assert.equal(due.all,true)
    assert.deepEqual(due.players.map(p=>p.id),[host.id,guest.id])
    assert.ok(vote(guest,due.key,false))
    advance(1000)
    assert.equal(snapshot(phase,[guest]).all,false,'expiry cannot keep granting votes')
    assert.equal(snapshot(phase).autoDue,false,'expiry cannot apply to another roster')
    assert.equal(snapshot('running'),null)
    assert.equal(snapshot('finished'),null)
    assert.equal(snapshot(phase).autoAt,122000)
  })
}

test('no delayed start in results, during training or after leaving the room',()=>{
  const {snapshot,host,advance}=setup('galopp')
  const original=host.playing.get('galopp')
  original.readyState=3
  assert.equal(snapshot('lobby').autoAt,null)
  advance(90000)
  original.readyState=1
  assert.equal(snapshot('lobby').autoAt,151000)
  advance(55000)
  host.playing.set('galopp',{protocol:'tab.new',readyState:1})
  assert.equal(snapshot('lobby').autoAt,206000)
  advance(5000)
  assert.equal(snapshot('lobby').autoDue,false)
  assert.equal(snapshot('running'),null)
  assert.equal(snapshot('finished').autoAt,null)
  advance(100000)
  assert.equal(snapshot('finished').autoDue,false)
  const jetoni=setup('jetoni')
  assert.equal(jetoni.snapshot('lobby',[],true),null)
  assert.equal(jetoni.snapshot('lobby').autoAt,61000)
})
