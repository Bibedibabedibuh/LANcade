import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame as kickring} from '../app/games/kickring/index.mjs'
import {createGame as thronewars} from '../app/games/thronewars/index.mjs'
import {War} from '../app/games/thronewars/war.mjs'

function setup(t, createGame) {
  const starts=[], results=[]
  const game=createGame({host:{id:'host',name:'Host'},onChange(){},
    onStart:ids=>starts.push(ids),onResult:r=>results.push(r)})
  t.after(()=>game.close())
  function join(id) {
    const ws=new EventEmitter()
    ws.readyState=1
    ws.bufferedAmount=0
    ws.close=()=>{ws.readyState=3;ws.emit('close')}
    ws.send=frame=>{
      const {teams,seats}=JSON.parse(frame)
      if(Array.isArray(teams))ws.bots=teams.filter(p=>p.id===-1).length
      if(seats)ws.bots=seats.filter(p=>!p).length
    }
    ws.command=m=>ws.emit('message',Buffer.from(JSON.stringify(m)))
    ws.edit=action=>ws.command({type:'bot',action})
    game.connect(ws,{id,name:id})
    return ws
  }
  return {game,starts,results,join,host:join('host')}
}

for(const [name,createGame,initial] of [['Kickring',kickring,1],['Throne Wars',thronewars,3]]) {
  test(name+' host adjusts CPU seats without losing people or changing a live round',t=>{
    const {game,host,join,starts}=setup(t,createGame)
    assert.equal(host.bots,initial)
    for(let i=0;i<initial;i++)host.edit('remove')
    assert.equal(host.bots,1,'a solo host keeps an opponent')
    host.edit('add')
    host.edit('add')
    assert.equal(host.bots,3)
    host.edit('fill')
    host.edit('add')
    assert.equal(host.bots,11)
    const guest=join('guest')
    assert.equal(guest.bots,10)
    guest.edit('remove')
    host.edit(['remove'])
    assert.equal(host.bots,10)
    for(let i=0;i<11;i++)host.edit('remove')
    assert.equal(guest.bots,0)
    const third=join('third')
    // A two-castle map is full until the host adds another castle.
    if(createGame===thronewars){
      assert.equal(third.readyState,3)
      host.edit('add')
      join('third')
    }
    host.edit('remove')
    assert.deepEqual(game.status().playerIds,['host','guest','third'])
    host.edit('add')
    host.command({type:'start'})
    assert.equal(game.status().phase,'running')
    host.edit('fill')
    assert.equal(join('guest').bots,1)
    assert.deepEqual(starts,[['host','guest','third']])
  })
}

test('Throne Wars runs the castle AI and only reports human IDs when bots win',t=>{
  t.mock.timers.enable({apis:['setInterval']})
  const step=War.prototype.step
  t.mock.method(War.prototype,'step',function(bots){
    this.end=5
    this.forts[0].hp--
    step.call(this,bots)
  })
  const ai=t.mock.method(War.prototype,'bot')
  const {host,results}=setup(t,thronewars)
  host.edit('add')
  host.command({type:'mode',mode:'ffa'})
  host.command({type:'start'})
  t.mock.timers.tick(1000)
  assert.deepEqual(ai.mock.calls.map(call=>call.arguments[0].id),[1,2,3,4])
  assert.equal(results.length,1)
  assert.deepEqual(results[0].participants,['host'])
  assert.deepEqual(results[0].places.flat(),['host'])
  assert.deepEqual(results[0].places,[['host']]) // Bot-only ranks are omitted from party scoring.
  assert.equal(ai.mock.calls[0].this.order.at(-1),0)
})
