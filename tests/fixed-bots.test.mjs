import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame as kickring} from '../app/games/kickring/index.mjs'

function setup(t) {
  const starts=[]
  const game=kickring({host:{id:'host',name:'Host'},onChange(){},
    onStart:ids=>starts.push(ids),onResult(){}})
  t.after(()=>game.close())
  function join(id) {
    const ws=new EventEmitter()
    ws.readyState=1
    ws.bufferedAmount=0
    ws.close=()=>{ws.readyState=3;ws.emit('close')}
    ws.send=frame=>{
      const {teams}=JSON.parse(frame)
      if(Array.isArray(teams)){
        ws.names=teams.filter(p=>p.id===-1).map(p=>p.name)
        ws.bots=ws.names.length
      }
    }
    ws.command=m=>ws.emit('message',Buffer.from(JSON.stringify(m)))
    ws.edit=action=>ws.command({type:'bot',action})
    game.connect(ws,{id,name:id})
    return ws
  }
  return {game,starts,join,host:join('host')}
}

test('Kickring host adjusts CPU seats without losing people or changing a live round',t=>{
    const {game,host,join,starts}=setup(t)
    assert.equal(host.bots,1)
    host.edit('remove')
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
    join('third')
    host.edit('remove')
    assert.deepEqual(game.status().playerIds,['host','guest','third'])
    host.edit('add')
    host.command({type:'start'})
    assert.equal(game.status().phase,'running')
    host.edit('fill')
    assert.equal(join('guest').bots,1)
    assert.deepEqual(starts,[['host','guest','third']])
  })

test('Kickring removes the selected opponent and only clears optional seats',t=>{
  const {host,join}=setup(t)
  host.edit('fill')
  host.edit('clear')
  assert.equal(host.bots,1)
  const guest=join('guest')
  host.edit('fill')
  const original=guest.names.slice()
  const remove={type:'bot',action:'remove',name:original[2]}
  guest.command(remove)
  guest.edit('clear')
  assert.deepEqual(host.names,original)
  host.command(remove)
  host.command(remove)
  assert.deepEqual(guest.names,original.filter(name=>name!==remove.name))
  host.edit('clear')
  assert.equal(guest.bots,0)
})
