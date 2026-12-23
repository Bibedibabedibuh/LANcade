// node --test tests/kart95-runtime-field.mjs
// Run a complete lap over real party sockets against the packaged server.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {partyClients} from './party-clients.mjs'
import ready from './ready-players.cjs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {botKeys} from '../app/games/kart95/race.mjs'
import {course,DRIFT,FIRE} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
const exe=resolve('runtime/LANcade.exe')
for(const track of [0,24])test('Packaged twelve-seat race and spectator '+track,{timeout:150000},async t=>{
  const {join,until}=await partyClients(t,{exe})
  const clients=await Promise.all(Array.from({length:13},(_,i)=>join('Kart'+i,i)))
  const host=clients[0].party,seats=clients.slice(0,12)
  host.send({type:'open',game:'kart95'})
  await until(()=>host.state.active.kart95)
  const rooms=seats.map(c=>c.connect('kart95'))
  await ready('kart95',seats,until)
  const watch=clients[12].connect('kart95?watch=1')
  const state=()=>watch.state?.state
  await until(()=>state()?.players.length===12&&rooms.every(r=>r.welcome))
  const ids=rooms.map(r=>r.welcome.id)
  assert.equal(new Set(ids).size,12)
  const settings={track,laps:1,cc:2,enabled:1<<18,mirror:track===24}
  for(const [key,value] of Object.entries(settings))rooms[0].send({type:'option',key,value})
  await until(()=>Object.entries(settings).every(([k,v])=>state().settings[k]===v))
  await ready('kart95',seats,until)
  const records=Array.from({length:13},()=>new Map())
  function observe(room,i){
    room.ws.on('message',raw=>{
      const {type,state:s}=JSON.parse(raw)
      if(type!=='state'||s.phase==='lobby')return
      records[i].set(s.revision,createHash('sha256').update(raw).digest('hex'))
    })
  }
  rooms.forEach(observe)
  observe(watch,12)
  rooms[0].send({type:'start'})
  await until(()=>state().phase==='running')
  const {round}=state(),road=course(track,settings.mirror,'race')
  assert.equal(new Set(state().players.map(p=>p.driver)).size,12)
  let serial=0,previous=-1
  const finishes=new Map(),resumed=new Set()
  function drive(){
    const s=state()
    if(s.revision===previous||s.phase!=='running')return
    previous=s.revision
    serial+=2
    for(const p of s.players){
      const i=ids.indexOf(p.id),room=rooms[i]
      if(!room.welcome||room.ws.readyState!==1||p.finish!=null)continue
      const keys=s.tick<0?0:botKeys({...p,bot:1},{road,tick:s.tick,settings:s.settings})|(p.item?FIRE:0)
      room.send({type:'input',round,seq:serial,keys})
      room.send({type:'input',round,seq:serial,keys:DRIFT})
      room.send({type:'input',round,seq:serial-1,keys:DRIFT})
      room.send({type:'input',round:round-1,seq:serial+100000,keys:DRIFT})
    }
  }
  const timer=setInterval(drive,10)
  t.after(()=>clearInterval(timer))
  async function reconnect(p,reason){
    const i=ids.indexOf(p.id)
    rooms[i].ws.close()
    await until(()=>state().players.some(q=>q.id===p.id&&!q.online))
    const room=rooms[i]=seats[i].connect('kart95')
    observe(room,i)
    await until(()=>room.state?.state.players.some(q=>q.id===p.id&&q.online))
    assert.equal(room.welcome.id,p.id)
    const q=room.state.state.players.find(v=>v.id===p.id)
    assert.equal(q.driver,p.driver)
    if(reason==='star')assert.ok(q.star>0&&q.star<=p.star)
    if(reason==='finish')assert.deepEqual([q.finish,q.rank,q.splits],[p.finish,p.rank,p.splits])
    resumed.add(reason)
  }
  await reconnect(state().players[1],'countdown')
  while(state().phase==='running'){
    const revision=state().revision
    await until(()=>state().revision>revision)
    const s=state()
    assert.equal(s.round,round)
    assert.equal(s.players.length,12)
    for(const p of s.players){
      assert.equal(p.seq%2,0)
      assert.ok(p.seq<=serial)
      assert.equal(p.lap,p.splits.length)
      if(p.finish==null)continue
      const result=[p.finish,p.rank,p.splits]
      if(finishes.has(p.id))assert.deepEqual(result,finishes.get(p.id))
      else finishes.set(p.id,result)
    }
    if(s.phase!=='running')break
    const star=s.players.find(p=>p.star>90&&p.finish==null)
    const finished=s.players.find(p=>p.finish!=null)
    if(star&&!resumed.has('star'))await reconnect(star,'star')
    else if(finished&&!resumed.has('finish'))await reconnect(finished,'finish')
  }
  clearInterval(timer)
  const end=state()
  assert.equal(end.phase,'finished')
  await until(()=>records.every(r=>r.has(end.revision)))
  assert.deepEqual(resumed,new Set(['countdown','star','finish']))
  assert.equal(new Set(end.players.map(p=>p.rank)).size,12)
  assert.ok(end.players.every(p=>p.online&&!p.dnf&&p.seq>0))
  assert.ok(finishes.size>0)
  if(finishes.size!==12)assert.equal(end.tick,end.end)
  const shared=[...records[12].keys()].filter(k=>k<=end.revision&&records.every(r=>r.has(k)))
  assert.ok(shared.length>100)
  for(const [i,rows] of records.entries())for(const [revision,hash] of rows){
    if(revision<=end.revision)assert.equal(hash,records[12].get(revision),'seat '+i+' revision '+revision)
  }
  t.diagnostic(JSON.stringify({track,shared:shared.length,tick:end.tick,finished:finishes.size,resumed:[...resumed]}))
})
