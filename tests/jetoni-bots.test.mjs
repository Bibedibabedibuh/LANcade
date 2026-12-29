import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {createGame} from '../app/games/jetoni/index.mjs'
import {partyClients} from './party-clients.mjs'
import readyPlayers from './ready-players.cjs'

const engine=new URL('../jetoni/JetoniEngine.exe',import.meta.url)
const worker={skip:process.platform!=='win32'||!existsSync(engine)}

test('Jetoni solo starts from the setup screen, waits for the host and retains active bots on rematch',worker,async t=>{
  const {join,until,blocked}=await partyClients(t)
  const host=await join('Host',0),party=host.party,game='jetoni'
  const room=()=>party.state.active[game]
  party.send({type:'open',game})
  await until(room)
  const peer=host.connect(game)
  let frame
  peer.ws.on('message',raw=>{frame=JSON.parse(raw)})
  await until(()=>frame?.mode==='demo')
  assert.equal(frame.players.filter(p=>p.bot).length,3)
  peer.send({cmd:'addBot',round:frame.round})
  await until(()=>frame.mode==='lobby'&&room().count===2&&room().ready)
  assert.equal(frame.training,false)
  assert.equal(frame.players.filter(p=>p.bot).length,1)
  assert.equal(room().ready.players.length,1)
  assert.equal(room().needsBot,false)
  const send=cmd=>peer.send({cmd,round:frame.round,minutes:1,startCash:10})
  send('removeBot')
  await until(()=>room().needsBot&&frame.players.length===1)
  send('addBot')
  await until(()=>!room().needsBot&&frame.players.length===2)
  await blocked(party,()=>send('start'))
  await readyPlayers(game,[host],until)
  send('start')
  await until(()=>frame.mode==='run'&&frame.players[1].cash<10)
  assert.equal(frame.players[1].bot,true)
  send('restart')
  await until(()=>frame.mode==='lobby'&&room().ready)
  assert.equal(room().ready.all,false)
  assert.equal(frame.players.filter(p=>p.bot).length,1)
})

test('Jetoni seats belong to humans first and bots never enter session IDs',worker,async t=>{
  const host={id:'host-id',name:'Anne',portraitKey:'anna'}
  const starts=[],results=[]
  const game=createGame({host,session:true,onStart:ids=>starts.push(ids),onResult:r=>results.push(r),
    beforeStart:(_ws,launch)=>launch(['host-id','guest-id'])})
  t.after(()=>game.close())
  let serial=0
  async function until(fn){
    for(let i=0;i<500;i++){
      if(fn())return
      await wait(15)
    }
    assert.fail(String(fn))
  }
  async function join(profile){
    const ws=new EventEmitter()
    ws.readyState=1
    ws.bufferedAmount=0
    ws.close=()=>{ws.readyState=3;ws.emit('close')}
    ws.send=message=>{
      ws.view=JSON.parse(message)
      if(ws.view.ack)ws.reply=ws.view
    }
    ws.command=async(cmd,data={})=>{
      const idRequest=++serial
      ws.emit('message',Buffer.from(JSON.stringify({cmd,round:ws.view.round,idRequest,...data})))
      await until(()=>ws.reply?.ack===idRequest)
      return ws.reply
    }
    game.connect(ws,profile)
    await until(()=>ws.view)
    return ws
  }
  const owner=await join(host)
  assert.ok((await owner.command('addBot',{round:0})).error)
  assert.ok((await owner.command('addBot',{round:undefined})).error)
  assert.equal((await owner.command('fillBots')).players.length,12)
  assert.equal((await owner.command('addBot')).players.length,12)
  assert.equal(game.status().replaceable,true)
  assert.ok((await owner.command('remove',{target:1,name:'Bot 1'})).error)
  const guest={id:'guest-id',name:'Bot 1',portraitKey:'guest'}
  let peer=await join(guest)
  assert.equal(peer.view.me,1)
  assert.equal(peer.view.players.length,12)
  assert.deepEqual(peer.view.players.slice(0,2).map(p=>p.bot),[false,false])
  assert.equal(new Set(peer.view.players.map(p=>p.name)).size,12)
  assert.deepEqual(game.status().portraitKeys,['anna','guest'])
  for(const cmd of ['removeBot','fillBots','addBot'])assert.ok((await peer.command(cmd)).error)
  assert.equal(peer.view.players.length,12)
  await owner.command('remove',{target:1,name:guest.name})
  await owner.command('fillBots')
  await until(()=>!peer.view.players&&peer.view.count===1&&game.status().count===12)
  assert.equal((await peer.command('join')).me,1)
  assert.equal(peer.view.players.length,12)
  for(let i=0;i<9;i++)await owner.command('removeBot')
  const start=await owner.command('start',{minutes:1,startCash:5})
  assert.equal(start.mode,'run')
  assert.equal(start.training,false)
  assert.deepEqual(starts,[['host-id','guest-id']])
  assert.ok((await owner.command('removeBot')).error)
  peer.close()
  peer=await join(guest)
  assert.equal(peer.view.me,1)
  assert.equal(peer.view.players.length,3)
  assert.equal(peer.view.players[2].bot,true)
  for(const [target,player] of [owner,peer].entries()){
    assert.match((await player.command('give',{target:2,sum:5})).error,/letzte Jetoni/)
    assert.equal((await player.command('give',{target:2,sum:3})).players[target].cash,2)
    await player.command('buy',{item:'coffee',target})
  }
  await until(()=>results.length)
  assert.deepEqual(results,[{participants:['host-id','guest-id'],places:[[],['host-id','guest-id'],[]]}])
  assert.doesNotMatch(JSON.stringify([owner.view,game.status()]),/host-id|guest-id/)
})
