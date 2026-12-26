import {test} from 'node:test'
import assert from 'node:assert/strict'
import {partyClients} from './party-clients.mjs'
import ready from './ready-players.cjs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {roomRules} from '../app/games/kart95/room-rules.mjs'
import {makeRace,step,botKeys} from '../app/games/kart95/race.mjs'
import {equip} from '../app/games/kart95/items.mjs'
import {classicItems,allItems,driverClass,tracks,cupFor} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())

test('Content packs preserve the corresponding stage, arena and cup independently of gameplay',()=>{
  const {settings:s,change}=roomRules(false)
  assert.equal(tracks.length,128)
  for(let i=0;i<24;i++){
    change('mode',tracks[i].arena?'arena':'race',1)
    assert.ok(change('track',i))
    assert.ok(change('pack','horizons'))
    assert.equal(s.track,i+24)
    assert.equal(cupFor(s.track).pack,'horizons')
    assert.ok(change('pack','classic'))
    assert.equal(s.track,i)
    if(!tracks[i].arena){
      change('mode','cup',1)
      change('pack','horizons')
      assert.equal(s.track,cupFor(i+24).first)
    }
  }
  const before={...s}
  for(const [key,value] of [['mode','trial'],['pack','missing'],['track',0],['preset','toString'],
    ['enabled',allItems+1],['mirror',1],['cc',4],['preset',['extended']]]){
    assert.equal(change(key,value,2),false)
    assert.deepEqual(s,before)
  }
  const party=roomRules(true)
  assert.equal(party.change('mode','cup',1),false)
  assert.ok(party.change('preset','extended'))
  assert.equal(party.settings.mode,'race')
  assert.equal(s.preset,'custom')
})

test('Extended races on every course and arena with eight or twelve karts',()=>{
  for(const [track,t] of tracks.entries())for(const count of [8,12]){
    const {settings,change}=roomRules(false)
    change('preset','extended')
    change('mirror',count===12)
    // Include later heats, which cannot be selected as the first race of a cup.
    Object.assign(settings,{mode:t.arena?'arena':'cup',track})
    const grid=Array.from({length:count},(_,i)=>({
      id:i,driver:i,profile:driverClass[i],online:true,bot:i>=2?1:null
    }))
    const r=makeRace(grid,settings)
    r.tick=-1
    for(let tick=0;tick<520;tick++){
      const inputs=new Map()
      for(const p of r.players.slice(0,2))inputs.set(p.id,{keys:botKeys({...p,bot:1},r)})
      if(tick===140)for(const p of r.players.slice(2))equip(p,4+(p.id+track)%13)
      step(r,inputs)
      assert.ok(r.players.every(p=>[p.x,p.y,p.v,p.dir,p.s].every(Number.isFinite)),t.key+' '+tick)
    }
  }
})

test('LAN room applies packs, profiles and driver restrictions to all clients and rejoins',async t=>{
  const {join,until}=await partyClients(t,{exe:process.env.KART95_TEST_EXE})
  const users=await Promise.all([0,1,2].map(i=>join('Module'+i,i)))
  const party=users[0].party
  party.send({type:'open',game:'kart95'})
  await until(()=>party.state.active.kart95)
  const [host,peer]=users.slice(0,2).map(u=>u.connect('kart95'))
  const watch=users[2].connect('kart95?watch=1')
  const view=()=>watch.state?.state
  const option=(key,value,c=host)=>c.send({type:'option',key,value})
  await until(()=>view()?.players.length===2&&peer.welcome&&host.welcome)
  assert.deepEqual(host.welcome.packs.map(p=>p.id),['classic','horizons','super-circuit','deluxe'])
  option('pack','horizons',peer)
  option('preset','extended',peer)
  peer.send({type:'driver',value:21,skin:'ken'})
  await until(()=>view().players.some(p=>p.skin==='ken'))
  assert.equal(view().settings.track,0)
  assert.equal(view().settings.preset,'custom')
  host.send({type:'bot',level:1,action:'fill'})
  await until(()=>view().players.length===12)
  option('extendedDrivers',false)
  await until(()=>view().max===8)
  assert.deepEqual(view().players.map(p=>p.driver).sort(),[0,1,2,3,4,5,6,7])
  assert.ok(view().players.every(p=>!p.skin&&p.profile===driverClass[p.driver]))
  peer.send({type:'driver',value:21})
  peer.send({type:'driver',value:3,skin:'aqua'})
  await until(()=>view().players.some(p=>p.id===peer.welcome.id&&p.driver===3))
  assert.ok(view().players.every(p=>!p.skin))
  option('mode','cup')
  option('pack','horizons')
  option('mirror',true)
  option('enabled',1<<7)
  option('preset','snes')
  await until(()=>view().settings.preset==='snes')
  assert.deepEqual(view().settings,{mode:'cup',track:24,preset:'snes',cc:1,laps:5,driftTurbo:false,
    enabled:classicItems,mirror:false,balloons:true,extendedDrivers:false})
  option('preset','extended')
  await until(()=>view().settings.preset==='extended')
  assert.equal(view().settings.enabled,allItems)
  assert.equal(view().settings.cc,3)
  option('preset','custom')
  await until(()=>view().settings.preset==='custom')
  assert.equal(view().settings.enabled,1<<7)
  assert.ok(view().settings.mirror)
  option('extendedDrivers',true)
  option('preset','extended')
  host.send({type:'bot',action:'fill',level:1})
  await until(()=>view().players.length===12)
  assert.equal(new Set(view().players.map(p=>p.driver)).size,12)
  await ready('kart95',users.slice(0,2),until)
  host.send({type:'start'})
  await until(()=>view().phase==='running')
  const settings=view().settings
  assert.equal(settings.track,24)
  assert.equal(settings.enabled,allItems)
  assert.ok(view().players.every(p=>p.driftTurbo))
  option('preset','snes')
  peer.ws.terminate()
  await until(()=>view().players.some(p=>!p.online))
  const back=users[1].connect('kart95')
  await until(()=>back.state?.state.phase==='running'&&view().players.every(p=>p.online))
  for(const c of [host,back,watch])assert.deepEqual(c.state.state.settings,settings)
  assert.equal(back.state.state.players.find(p=>p.id===peer.welcome.id).driver,3)
})
