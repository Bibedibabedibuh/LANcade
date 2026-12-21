import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/galaxy/index.mjs'
import {colors,pilotColor} from '../app/public/galaxy/rules.js'

function hangar(t){
  const game=createGame({host:{id:'host'},clock:()=>0})
  t.after(()=>game.close())
  function connect(id,profileColor=null){
    const socket=new EventEmitter()
    Object.assign(socket,{
      readyState:1,bufferedAmount:0,
      send(data){this.state=JSON.parse(data)},
      close(){this.readyState=3;this.emit('close')},
      command(type,value){this.emit('message',JSON.stringify({type,value}))},
      paint(id){return pilotColor(this.state.rows.find(row=>row.id===id))}
    })
    game.connect(socket,{id,name:id,profileColor})
    return socket
  }
  return {game,connect}
}

test('Galaxy uses the selected Dashboard RGB across ships, launch, refresh and reconnect',t=>{
  const {game,connect}=hangar(t)
  const host=connect('host','#953dc8'),guest=connect('guest','#aff5ff')
  host.command('ship',2)
  guest.command('color',4)
  host.command('color','#ffbd27')
  for(const socket of [host,guest]){
    assert.equal(socket.paint('host'),'#953dc8')
    assert.equal(socket.paint('guest'),'#aff5ff')
  }
  game.updateUser({id:'host',name:'A',profileColor:'#23dc93'})
  host.command('start')
  assert.equal(guest.state.phase,'running')
  assert.equal(guest.paint('host'),'#23dc93')
  game.updateUser({id:'guest',name:'B',profileColor:'#ffbd27'})
  assert.equal(host.paint('guest'),'#ffbd27')
  guest.close()
  const again=connect('guest','#ffbd27')
  assert.equal(again.paint('guest'),'#ffbd27')
  game.updateUser({id:'guest',name:'B',profileColor:null})
  assert.ok(colors.includes(host.paint('guest')))
  assert.equal(host.paint('host'),'#23dc93')
})

test('Galaxy allocates free colors for guests and bots around profile colors',t=>{
  const {game,connect}=hangar(t)
  const host=connect('host')
  host.command('bot')
  const taken=host.paint('host')
  const guest=connect('guest',taken)
  for(let i=0;i<9;i++)host.command('bot')
  assert.equal(host.paint('guest'),taken)
  assert.notEqual(guest.paint('host'),taken)
  assert.equal(new Set(host.state.rows.map(row=>row.color)).size,12)
  const botColor=host.paint('bot1')
  host.command('start')
  game.updateUser({id:'host',name:'A',profileColor:botColor})
  assert.equal(guest.paint('host'),botColor)
  assert.equal(new Set(host.state.rows.map(row=>row.color)).size,12)
  assert.equal(pilotColor({color:0}),colors[0])
})
