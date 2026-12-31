import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {EventEmitter} from 'node:events'
import {partyClients} from './party-clients.mjs'
import readyPlayers from './ready-players.cjs'

class Socket extends EventEmitter {
  readyState=1
  bufferedAmount=0
  input(message){this.emit('message',JSON.stringify(message))}
  send(raw){
    const frame=JSON.parse(raw)
    this.roster=frame.seats??frame.rows??frame.state?.players??this.roster
  }
  close(){this.readyState=3;this.emit('close')}
}

for(const name of ['aimgott','castle','galaxy','galopp','rtminigolf']){
  test(name+' fills up to capacity, lets guests replace bots and reserves bot controls for the host',async t=>{
    const {createGame}=await import('../app/games/'+name+'/index.mjs')
    const host={id:'host',name:'Host',avatar:0},guest={id:'guest',name:'Gast',avatar:1}
    const game=createGame({host,onChange(){}})
    t.after(()=>game.close())
    const owner=new Socket(),peer=new Socket()
    const byAction=name==='galopp'||name==='rtminigolf'
    const fill=byAction?{type:'bot',action:'fill',level:1}:{type:'bot',fill:true,level:1}
    const remove=id=>byAction?{type:'bot',action:'remove',id}:{type:'remove',id}
    game.connect(owner,host)
    owner.input(fill)
    owner.input(fill)
    assert.equal(game.status().count,12)
    assert.equal(game.status().replaceable,true)
    assert.deepEqual(game.status().playerIds,[host.id])
    game.connect(peer,guest)
    assert.equal(game.status().count,12)
    assert.deepEqual(game.status().playerIds,[host.id,guest.id])
    const bots=owner.roster.filter(p=>/^BOT [A-Za-z][A-Za-z0-9]+$/.test(p.name))
    assert.equal(bots.length,10)
    assert.equal(new Set(bots.map(b=>b.name)).size,10)
    guest.name=bots[0].name.slice(4).toUpperCase()
    game.updateUser?.(guest)
    if(game.updateUser)assert.notEqual(owner.roster.find(p=>p.id===bots[0].id).name,bots[0].name)
    const drop=remove(bots.at(-1).id)
    peer.input(drop)
    owner.input(remove(guest.id))
    assert.equal(game.status().count,12)
    owner.input(drop)
    peer.input(fill)
    assert.equal(game.status().count,11)
    assert.deepEqual(game.status().playerIds,[host.id,guest.id])
  })
}

const engine=new URL('../jetoni/JetoniEngine.exe',import.meta.url)
test('one host can open both formerly blocked session rooms and start with a bot',
  {skip:process.platform!=='win32'||!existsSync(engine)},async t=>{
  const {join,until}=await partyClients(t)
  const host=await join('Host',0),party=host.party
  const list=['tauziehen','jetoni']
  party.series('create',{list})
  await until(()=>party.state.series?.phase==='pick')
  party.series('pick',{priority:1})
  await until(()=>party.state.series.players.length===1)
  for(const game of list){
    party.series('start')
    const room=()=>party.state.active[game]
    await until(room)
    const peer=host.connect(game)
    let frame
    peer.ws.on('message',raw=>{frame=JSON.parse(raw)})
    await until(()=>room().needsBot&&room().ready?.players.length===1&&frame)
    const round=game==='jetoni'?frame.round:0
    peer.send(game==='jetoni'?{cmd:'addBot',round}:{type:'bot',action:'add',round})
    await until(()=>!room().needsBot)
    assert.equal(room().ready.players.length,1)
    await readyPlayers(game,[host],until)
    peer.send(game==='jetoni'?{cmd:'start',round,minutes:1}:{type:'start',round})
    await until(()=>room().phase==='running')
    assert.equal(party.state.series.players.length,1)
    party.series('skip')
    await until(()=>!room())
  }
  assert.equal(party.state.series.phase,'done')
})
