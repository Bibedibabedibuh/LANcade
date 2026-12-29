import {test} from 'node:test'
import {EventEmitter} from 'node:events'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {createGame} from '../app/games/kart95/index.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {roomRules} from '../app/games/kart95/room-rules.mjs'
import {createRace,step as simulate} from '../app/games/kart95/simulation.mjs'
import {GAS,classicItems,setExpansions} from '../app/public/kart95/track.js'
import {cases,pad,sample,trace} from './kart95-replays/format.mjs'

const packs=new Map()
function load(c){
  if(!packs.has(c.pack)){
    const file=(process.env.LANCADE_KART95_PACKS||'app/kart95-packs')+'/'+c.pack+'.kart95'
    packs.set(c.pack,parsePack(readFileSync(file,'utf8')).pack)
  }
  const pack=packs.get(c.pack)
  assert.equal('0x'+pack.version,c.crc)
  setExpansions([pack])
}

function create(c,live=false){
  const roster=c.profiles.map((profile,id)=>({id,driver:profile+4*id,profile,online:true}))
  const settings={mode:'race',track:0,mirror:c.mirror,cc:1,laps:5,enabled:classicItems,driftTurbo:false}
  const r=live?makeRace(roster,{...roomRules(false).settings,mirror:c.mirror,laps:5}):createRace(roster,settings)
  while(r.tick< -1)(live?step:simulate)(r,new Map())
  r.itemRandom.seed=c.seed
  return r
}

// Two genuine peers and a watcher, virtual clock/transport. Compare every
// published frame against a replay pinned separately from the socket test.
function open(t,c){
  t.mock.timers.enable({apis:['setInterval']})
  t.mock.method(Math,'random',()=>c.seed/65536)
  let clock=0,report,view
  const users=[{id:'one',name:'P1'},{id:'two',name:'P2'}]
  const game=createGame({host:users[0],clock:()=>clock,session:true,
    onResult:v=>{assert.equal(report,undefined);report=v},broadcastView:s=>{view=s}})
  t.after(()=>game.close())
  function connect(i){
    const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,close(){this.emit('close')},
      send(s){this.latest=s},command(m){this.emit('message',JSON.stringify(m))}})
    game.connect(ws,users[i])
    return ws
  }
  const peers=[connect(0),connect(1)]
  const state=()=>JSON.parse(view).state
  game.watch({send(){}},{id:'spectator'})
  peers[1].command({type:'driver',value:c.profiles[1]+4})
  peers[0].command({type:'driver',value:c.profiles[0]})
  peers[0].command({type:'option',key:'laps',value:5})
  peers[0].command({type:'option',key:'mirror',value:c.mirror})
  peers[0].command({type:'start'})
  const {round,tick:start,settings}=state()
  assert.equal(start,-336)
  assert.equal(settings.preset,'custom')
  assert.equal(settings.mirror,c.mirror)
  assert.equal(settings.laps,5)
  let previous=view
  function move(tick,keys,rejoin){
    clock=(tick-start+.125)*1000/60
    if(keys)for(const i of tick%2?[1,0]:[0,1]){
      peers[i].command({type:'input',round,seq:tick*2+1,keys:keys[i]})
      if(tick%4===0)peers[i].command({type:'input',round,seq:tick*2,keys:keys[i]^GAS})
    }
    t.mock.timers.tick(20)
    if(rejoin){
      peers[c.first].close()
      peers[c.first]=connect(c.first)
      assert.equal(state().players[c.first].online,true)
    }
    if(view===previous)return
    previous=view
    assert.equal(peers[0].latest,view)
    assert.equal(peers[1].latest,view)
    const s=state()
    assert.equal(s.tick,tick)
    return s
  }
  for(let tick=start;tick<0;tick++)move(tick)
  return {move,state,report:()=>report}
}

function checkFrame(s,r){
  for(const [i,p] of s.players.entries()){
    const q=r.players[i]
    assert.ok(Math.abs(p.v-q.v)<=.00005+1e-9,'speed at tick '+s.tick+' seat '+i)
    // The host rounds world coordinates to four decimal places.
    assert.ok(Math.abs(p.x-q.x)<=.00005+1e-9&&Math.abs(p.y-q.y)<=.00005+1e-9,
      'position at tick '+s.tick+' seat '+i)
    assert.deepEqual([p.coins,p.rank,p.lap,p.finish],[q.coins,q.rank,q.lap,q.finish])
  }
}

for(const c of cases()){
  test('v2 identical input, SNES vs LAN room: '+c.title,t=>{
    load(c)
    const room=open(t,c)
    const snes=create(c),pulseOnly=create(c),live=create(c,true)
    const rom=trace(),lan=trace()
    let shared=0,firstForce,firstSpeed,firstPosition
    for(let tick=0;tick<c.original.length+336;tick++){
      const keys=c.original[tick]
      simulate(snes,pad(keys??[0,0]))
      const frame=snes.players.map(sample)
      rom.add(frame)
      if(!keys)continue // Only the ROM has 336 recorded post-finish fields.
      // On these no-fire tapes all positive deltas are single track coins.
      // Model just the pickup pulse on the original engine. Keep its fixed
      // coin cap, contact rules and all other cartridge behaviour.
      const before=pulseOnly.players.map(p=>p.coins)
      simulate(pulseOnly,pad(keys))
      for(const [i,p] of pulseOnly.players.entries())if(p.coins>before[i]){
        assert.equal(p.coins-before[i],1)
        p.coinPulse=12
      }
      step(live,pad(keys))
      const actual=live.players.map(sample)
      lan.add(actual)
      assert.deepEqual(actual,pulseOnly.players.map(sample),'unexplained LAN difference at tick '+tick)
      for(const [i,p] of actual.entries()){
        if(p[6]!==frame[i][6]&&firstForce==null){
          firstForce=tick
          const kart=live.players[i]
          assert.ok(kart.coinPulse>0)
          assert.equal(kart.coinPulse,12-(tick-kart.coinPickup))
          assert.ok(Math.abs((p[6]-frame[i][6])/65536-kart.coinPulse/6)<.00002)
        }
        if(p[2]!==frame[i][2])firstSpeed??=tick
        if(p[0]!==frame[i][0]||p[1]!==frame[i][1])firstPosition??=tick
      }
      const s=room.move(tick,keys)
      if(s){checkFrame(s,live);shared++}
      if(tick===c.original.length-1){
        assert.deepEqual(frame.map(p=>[p[7],p[9]]),c.snesResult)
        assert.deepEqual(live.players.map(p=>[p.lap,p.rank,p.finish]),c.lanResult)
      }
    }
    assert.ok(shared>c.original.length/4)
    assert.deepEqual([firstForce,firstSpeed,firstPosition],c.divergence)
    assert.equal(rom.end(),c.snes,'ROM trajectory including coast')
    assert.equal(lan.end(),c.lan,'SNES plus pickup pulse only')
  })

  test('v2 LAN finish, late packets, watcher and rejoin: '+c.title,t=>{
    load(c)
    const room=open(t,c),r=create(c,true),digest=trace()
    const finish=c.live.length-1,first=c.first
    let shared=0
    for(let tick=0;tick<=finish+390;tick++){
      const keys=c.live[tick]??[0,0]
      step(r,pad(keys))
      digest.add(r.players.map(sample))
      if(tick===finish){
        const contact=c.kind==='contact'
        assert.equal(r.players[first].duelAge,0)
        assert.equal(r.players.every(p=>p.contactLock===8),contact)
        assert.deepEqual(r.players.map(p=>p.finish),c.stamps)
        assert.equal(Math.round(c.stamps[first]*10),finish*166-(contact?0:100))
        assert.equal(c.stamps[1-first],contact?null:finish*166/10)
      }
      const s=room.move(tick,keys,tick===finish+3)
      if(!s)continue
      checkFrame(s,r)
      if(tick<finish)continue
      shared++
      const a=s.players[first],b=s.players[1-first]
      assert.equal(a.rank,1)
      assert.equal(b.rank,2)
      assert.equal(a.winnerDriver,a.driver)
      assert.equal(b.winnerDriver,a.driver)
      assert.equal(a.duelTime,a.finish)
      assert.equal(b.duelTime,a.finish)
      assert.equal(a.duelAge,tick-finish)
      assert.equal(b.duelAge,tick-finish)
    }
    assert.ok(shared>=120)
    assert.equal(digest.end(),c.room,'LAN trajectory including coast')
    assert.equal(room.state().phase,'finished')
    const ids=['one','two']
    assert.deepEqual(room.report().places,[[ids[first]],[ids[1-first]]])
    assert.deepEqual(room.report().dnfIds,[])
  })

  test('v2 LAN without coin extras reproduces ROM: '+c.title,()=>{
    load(c)
    const r=create(c,true)
    delete r.looseCoins
    for(const p of r.players)delete p.coinBoostLimit
    const digest=trace()
    for(let tick=0;tick<c.original.length+336;tick++){
      step(r,pad(c.original[tick]??[0,0]))
      digest.add(r.players.map(sample))
    }
    assert.equal(digest.end(),c.snes)
  })
}
