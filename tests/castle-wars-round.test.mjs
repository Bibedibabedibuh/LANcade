import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/thronewars/index.mjs'
import {War} from '../app/games/thronewars/war.mjs'
import {formation} from '../app/public/thronewars/kingdoms.js'

const build={type:'build',kind:0,plot:0}
function match(t,configure,onResult){
  const game=createGame({host:{id:1,name:'Test'},onChange(){},onResult})
  t.after(()=>game.close())
  function join(id,watch=false){
    const ws=new EventEmitter()
    ws.readyState=1
    ws.send=raw=>{const m=JSON.parse(raw);ws[m.type]=m}
    ws.input=command=>ws.emit('message',JSON.stringify(command))
    game[watch?'watch':'connect'](ws,{id,name:'Test'+id})
    return ws
  }
  const host=join(1)
  if(configure)return configure(host,join)
  const foe=join(2),ally=join(3)
  host.input({type:'start'})
  return {host,foe,ally,join}
}

// Whitelist the public player shape so newly added team fields cannot leak silently.
function publicView(viewer,finished=false){
  assert.equal(viewer.room.watch,true)
  const {players,forts,cues,reserves}=viewer.state
  assert.equal(reserves,undefined)
  assert.ok(!cues?.some(([kind])=>kind==='bounty'))
  for(const p of players){
    const fields=['id','team','castle','race','buildings']
    if(finished)fields.push('damage','kills')
    assert.deepEqual(Object.keys(p).sort(),fields.sort())
    for(const b of p.buildings)assert.ok(Object.keys(b).every(k=>['kind','level','building','progress'].includes(k)))
  }
  for(const f of forts){
    assert.equal(f.shop,undefined)
    if(f.market)assert.ok(Object.keys(f.market).every(k=>['building','progress'].includes(k)))
    if(f.expansion)assert.deepEqual(Object.keys(f.expansion),['ready'])
  }
}

for(const mode of ['ffa','single','shared'])test('12 Plätze · Zuschauerrechte bei Rollenwechsel und Revanche · '+mode,t=>{
  t.mock.timers.enable({apis:['setInterval']})
  match(t,(host,join)=>{
    host.input({type:'size',count:12})
    host.input({type:'mode',mode,teams:3})
    const guests=Array.from({length:11},(_,i)=>join(i+2))
    const watch=join(13,true)
    host.input({type:'start'})
    host.input(build)
    guests[0].input({type:'shop'})
    guests[1].input({type:'fortify',level:2})
    watch.input({type:'target',to:0})
    watch.input({type:'spell',spell:'ward',to:0,seq:1})
    watch.input({type:'reset'})
    t.mock.timers.tick(100)
    assert.equal(watch.state.tick,1)
    publicView(watch)
    assert.equal(watch.commandResult,undefined)
    assert.equal(watch.orderResult,undefined)
    assert.equal(watch.state.forts[0].shield,0)
    assert.equal(watch.state.players[0].buildings[0].kind,0)
    assert.ok(watch.state.forts[1].market.building)
    assert.equal(watch.state.forts[2].expansion.ready,100)
    assert.equal(host.state.players[0].gold,50)
    const last=guests.at(-1)
    last.emit('close')
    watch.emit('close')
    host.input({type:'reset'})
    const seated=join(13),spectator=join(12,true)
    host.input({type:'start'})
    assert.equal(seated.room.round,2)
    assert.equal(seated.room.watch,false)
    assert.equal(seated.room.side,11)
    assert.equal(seated.state.players.filter(p=>'gold' in p).length,mode==='ffa'?1:4)
    assert.equal(seated.state.players[11].gold,150)
    publicView(spectator)
    last.input(build)
    t.mock.timers.tick(100)
    assert.equal(seated.state.players[11].gold,150)
    publicView(spectator)
  })
})

test('Zuschauer erhalten nach dem Zeitlimit nur öffentliche Statistik und genau eine Wertung',t=>{
  t.mock.timers.enable({apis:['setInterval','setTimeout']})
  let results=0
  match(t,(host,join)=>{
    host.input({type:'size',count:2})
    host.input({type:'speed',speed:2})
    host.input({type:'duration',value:360})
    const rival=join(2)
    host.input({type:'start'})
    rival.input({type:'shop'})
    t.mock.timers.tick(179900)
    const viewer=join(3,true)
    publicView(viewer)
    assert.equal(results,0)
    t.mock.timers.tick(100)
    publicView(viewer,true)
    assert.deepEqual(viewer.state.forts[1].market,{building:false})
    assert.deepEqual(viewer.state.places,[1,1])
    assert.deepEqual(viewer.state.places,host.state.places)
    viewer.emit('close')
    publicView(join(3,true),true)
    t.mock.timers.tick(500)
    assert.equal(results,1)
  },()=>results++)
})

test('Zuschauen und Wiederkehr zeigen öffentliche Baustellen ohne private Teamdaten',t=>{
  const {host,ally,foe,join}=match(t)
  host.input(build)
  foe.input({type:'shop'})
  for(let i=0;i<2;i++){
    const observer=join(10,true)
    assert.equal(observer.room.watch,true)
    assert.equal(ally.state.players[0].gold,50)
    assert.equal(foe.state.players[0].gold,undefined)
    assert.equal(observer.state.players[0].buildings?.[0]?.kind,0)
    assert.ok(observer.state.forts[1].market.building)
    for(const p of observer.state.players)for(const key of ['gold','plots','cooldowns','target','hero','full'])
      assert.equal(key in p,false,key)
    observer.input({type:'target',to:0})
    assert.equal(observer.orderResult,undefined)
    observer.emit('close')
  }
})

test('Alte Bau- und Zielaufträge erreichen die Revanche nicht, alte Clients bleiben kompatibel',t=>{
  const {host,join}=match(t)
  const first=host.room.round
  host.input({type:'reset'})
  host.input({type:'start'})
  host.input({...build,round:first})
  host.input({type:'target',to:0,round:first})
  join(10,true)
  assert.equal(host.state.players[0].gold,150)
  assert.equal(host.state.players[0].target,1)
  host.input({...build,round:host.room.round})
  host.input(build)
  join(11,true)
  assert.equal(host.state.players[0].gold,50)
  host.input({type:'target',to:0})
  assert.equal(host.orderResult.to,0)
})

test('Goldzahlung und Bau im selben Tick, letzte Zielwahl vor Produktion und Fall der Zielburg',()=>{
  const w=new War(7919,formation(3,3,false),{duration:360,land:0,grouped:true})
  const until=t=>{while(!w.order&&w.tick<t)w.step()}
  const p=w.players[0]
  p.gold=75
  until(149)
  assert.match(w.command(0,build),/Gold/)
  until(150)
  assert.equal(w.command(0,build),undefined)
  until(151)
  assert.ok(w.command(0,build))
  assert.equal(p.gold,0)
  until(349)
  w.command(0,{type:'target',to:2})
  until(350)
  assert.equal(w.units[0].to,2)
  w.hit(w.byId.get(2),2000,0)
  until(351)
  assert.equal(p.target,1)
  assert.equal(w.units[0].to,2)
  assert.ok(w.command(0,{type:'target',to:2}))
  assert.equal(p.target,1)
})
