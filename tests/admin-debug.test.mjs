import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {fileURLToPath} from 'node:url'
import {readFileSync,existsSync} from 'node:fs'
import {createAdminDebug} from '../app/admin-debug.mjs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {localWorld} from '../app/games/jumpprix/snes.mjs'
import {partyClients} from './party-clients.mjs'
import readyPlayers from './ready-players.cjs'

class Socket extends EventEmitter{
  readyState=1
  bufferedAmount=0
  send(){}
  close(){}
}
const games=[...readFileSync(new URL('../app/public/index.html',import.meta.url),'utf8')
  .matchAll(/<article\b[^>]*\bdata-game="([a-z0-9]+)"/g)].map(m=>m[1])
const effects={
  aimgott:s=>s.players[0].buff.kind==='wall',
  brickstorm:s=>s.players[0].board.anchor&&s.players[0].board.reflect,
  bugbusters:s=>s.players[0].board.active.a!==s.players[0].board.active.b,
  cableclash:s=>s.players[0].firewall&&s.players[0].ghost===s.time+10000,
  castle:s=>s.teams.flatMap(t=>t.heroes).some(p=>p.gold>1000),
  chaosconquer:s=>s.sites.some(site=>site.progress>=600),
  dagebaem:s=>s.players[0].hp===1,
  funtracks:s=>s.end===s.elapsed+5000&&s.players[0].debugGasUntil===s.end,
  galaxy:s=>s.players[0].nova===5&&s.players[0].safe===10,
  galopp:s=>s.players[0].energy===100&&s.players[0].turboUntil>s.startAt,
  hoehenrausch:s=>s.players[0].triple===3&&s.players[0].uranium===10,
  jetpackjumble:s=>s.players[0].shield&&s.players[0].magnet>0,
  jumpprix:s=>s.state.players[0].points===10&&s.state.players[0].lastFinish,
  kart95:s=>s.players[0].coins===10&&s.players[0].item===19,
  kickring:s=>s.teams[0].pts===1&&s.teams[0].c===4,
  kronenkrawall:s=>s.players[0].mana===100&&['gold','wood','food'].every(key=>s.players[0][key]===500),
  motocross:s=>s.players[0].nitro===100&&s.players[0].boost===3,
  panic:s=>s.players[0].board.freeze===6000&&s.players[0].board.score===1000,
  rohrkrepierer:s=>s.players[0].absorb===50,
  rtminigolf:s=>s.players.every(p=>p.ghost>0),
  tauziehen:s=>Math.abs(s.target)===1,
  toyboxtnt:s=>s.players[0].cap===3&&s.players[0].remote,
  triggerfriends:s=>s.players[0].hp===1&&s.players[0].cash===16000,
  vectorfall:s=>s.players[0].energy===100
}

test('debug catalogue covers every game card',()=>{
  assert.deepEqual(games.sort(),[...Object.keys(effects),'jetoni'].sort())
})
for(const [game,check] of Object.entries(effects))test(game+' applies bounded operations to a running simulation',async t=>{
  const {createGame}=await import('../app/games/'+game+'/index.mjs')
  if(game==='kart95')installPacks(fileURLToPath(new URL('../app/kart95-packs/',import.meta.url)),new Map())
  const host={id:'a',name:'Alpha',host:true,avatar:0,portraitKey:'aa'}
  const room=createGame({host,onChange(){},broadcastView(){},onStart(){},onResult(){},
    engine:()=>()=>{},worldCore:game==='jumpprix'?localWorld():null})
  t.after(()=>room.close())
  const a=new Socket()
  room.connect(a,host)
  room.connect(new Socket(),{id:'b',name:'Beta',avatar:1,portraitKey:'bb'})
  const debug=createAdminDebug(game,room)
  const {id,actions,players}=await debug.request({op:'read'})
  assert.deepEqual(players,[])
  assert.ok(actions.length>=2)
  assert.equal((await debug.request({op:'enable',id:'stale'})).enabled,false)
  if(game==='chaosconquer')a.emit('message',JSON.stringify({type:'bot',action:'fill',round:0}))
  a.emit('message',JSON.stringify({type:'start',round:0}))
  assert.equal(room.status().phase,'running')
  assert.equal((await debug.request({op:'apply',id,index:0})).applied,false)
  const view=await debug.request({op:'enable',id})
  const target=view.players[0].key
  assert.ok(view.players.length>=2)
  assert.ok(Object.keys(view.players[0].stats).length>=2)
  for(const extra of [{target:'unknown'},{id:'stale'},{index:100},{index:'constructor'}]){
    assert.equal((await debug.request({op:'apply',id,index:0,target,...extra})).applied,false)
  }
  for(const index of actions.keys()){
    const response=await debug.request({op:'apply',id,index,target})
    assert.equal(response.applied,true,actions[index].de)
    assert.equal(response.uses,index+1)
  }
  assert.ok(check(room.debugState()))
})

const exe=process.env.LANCADE_TEST_EXE
async function ask(peer,game,msg={}){
  delete peer.party.adminDebug
  peer.party.send({type:'adminDebug',game,op:'read',...msg})
}
test('only the party host can enable and apply, even when a guest leads the room',async t=>{
  const {join,until}=await partyClients(t,{exe})
  const host=await join('Admin',0),guest=await join('Guest',1),game='tauziehen'
  guest.party.send({type:'open',game})
  await until(()=>guest.party.state.active[game])
  const player=guest.connect(game)
  await until(()=>player.welcome)
  const owner=host.connect(game)
  await until(()=>owner.welcome)
  await ask(host,game)
  const {id}=await until(()=>host.party.adminDebug)
  const assertIgnored=async msg=>{
    await ask(guest,game,msg)
    delete guest.party.pong
    guest.party.send({type:'ping'})
    await until(()=>guest.party.pong)
    assert.equal(guest.party.adminDebug,undefined)
  }
  await assertIgnored({op:'enable',id})
  assert.equal(guest.party.state.active[game].debug,undefined)
  await readyPlayers(game,[guest,host],until)
  player.send({type:'start',round:0})
  await until(()=>player.state?.state.phase==='running')
  await ask(host,game,{op:'enable',id})
  const view=await until(()=>host.party.adminDebug?.enabled&&host.party.adminDebug)
  await until(()=>guest.party.state.active[game].debug)
  const target=view.players.find(p=>p.name==='Guest').key
  const msg={op:'apply',index:0,id,target}
  await assertIgnored(msg)
  await ask(host,game,msg)
  await until(()=>host.party.adminDebug?.applied)
  await until(()=>player.state.state.players.find(p=>p.name==='Guest').hits===5)
  assert.equal(owner.state.state.players.find(p=>p.name==='Admin').hits,0)
  host.party.send({type:'close',game})
  await until(()=>!host.party.state.active[game])
  host.party.send({type:'open',game})
  await until(()=>host.party.state.active[game])
  assert.equal(host.party.state.active[game].debug,undefined)
  const next=host.connect(game)
  await until(()=>next.welcome)
  await ask(host,game,{op:'enable',id})
  assert.equal((await until(()=>host.party.adminDebug)).enabled,false)
})
test('party sessions refuse debug commands',async t=>{
  const {join,until}=await partyClients(t,{exe})
  const host=await join('Admin',0),game='tauziehen'
  host.party.series('create',{list:[game,game]})
  await until(()=>host.party.state.series?.phase==='pick')
  host.party.series('pick',{priority:1})
  await until(()=>host.party.state.series.players.length===1)
  host.party.series('start')
  await until(()=>host.party.state.active[game])
  const player=host.connect(game)
  await until(()=>player.welcome)
  await ask(host,game,{op:'enable'})
  assert.equal((await until(()=>host.party.adminDebug)).blocked,true)
})
test('Jetoni worker handles private debug operations and rejects stale rounds',{
  skip:!exe&&!existsSync(new URL('../jetoni/JetoniEngine.exe',import.meta.url))
},async t=>{
  const {join,until}=await partyClients(t,{exe})
  const host=await join('Admin',0),guest=await join('Guest',1),game='jetoni'
  function connect(user){
    const peer=user.connect(game)
    peer.ws.on('message',raw=>{peer.frame=JSON.parse(raw)})
    return peer
  }
  host.party.send({type:'open',game})
  await until(()=>host.party.state.active[game])
  const a=connect(host)
  await until(()=>a.frame?.mode==='demo')
  await ask(host,game)
  const {id}=await until(()=>host.party.adminDebug)
  await ask(host,game,{op:'enable',id})
  const demo=await until(()=>host.party.adminDebug?.players[0])
  const b=connect(guest)
  await until(()=>a.frame?.mode==='lobby'&&b.frame?.mode==='lobby')
  await readyPlayers(game,[host,guest],until)
  a.send({cmd:'start',round:a.frame.round,minutes:1,startCash:10,rubberBand:false})
  await until(()=>b.frame?.mode==='run')
  await ask(host,game,{op:'apply',id,target:demo.key,index:0})
  const live=await until(()=>host.party.adminDebug)
  assert.equal(live.applied,false)
  const target=live.players.find(p=>p.name==='Guest').key
  for(const index of [0,1]){
    await ask(host,game,{op:'apply',id,target,index})
    assert.equal((await until(()=>host.party.adminDebug)).applied,true)
  }
  await until(()=>b.frame.players.find(p=>p.name==='Guest').cash===60&&b.frame.fx.magnet>0)
})

test('connecting a synthetic LANdash event locks cheats and never scores an existing test room',async t=>{
  const {join,until}=await partyClients(t,{ratings:true})
  const host=await join('Admin',0),guest=await join('Guest',1),game='tauziehen'
  host.party.send({type:'open',game})
  await until(()=>host.party.state.active[game])
  const player=host.connect(game)
  guest.connect(game)
  await readyPlayers(game,[host,guest],until)
  await ask(host,game)
  const {id}=await until(()=>host.party.adminDebug)
  await ask(host,game,{op:'enable',id})
  await until(()=>host.party.adminDebug?.enabled)
  host.party.send({type:'dashboard',action:'connect',token:'a'.repeat(32)+'.'+'b'.repeat(64)})
  await until(()=>host.party.dashboard?.connected)
  player.send({type:'start',round:0})
  await until(()=>player.state?.state.phase==='running')
  await ask(host,game,{op:'apply',id,index:0})
  assert.equal((await until(()=>host.party.adminDebug)).blocked,true)
  assert.deepEqual(host.party.dashboard.playing,[])
  assert.equal(host.party.dashboard.waiting,0)
  host.party.send({type:'dashboard',action:'disconnect'})
  await until(()=>!host.party.dashboard.connected)
  await ask(host,game)
  const view=await until(()=>host.party.adminDebug)
  assert.equal(view.uses,0)
  assert.equal(view.enabled,true)
})
