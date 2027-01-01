import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/kart95/index.mjs'
import {step} from '../app/games/kart95/race.mjs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {cupBoardMs,victoryMs} from '../app/public/kart95/track.js'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())

function room(t,options={},humans=1,enableTimers=true){
  if(enableTimers)t.mock.timers.enable({apis:['setInterval','setTimeout']})
  const host={id:'host',name:'Host'},reports=[],sockets=[]
  let now=0,state
  const game=createGame({host,clock:()=>now,onResult:r=>reports.push(r),broadcastView:raw=>{state=JSON.parse(raw).state}})
  t.after(()=>game.close())
  for(let i=0;i<humans;i++){
    const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,send(){},close(){this.readyState=3;this.emit('close')}})
    game.connect(ws,i?{id:'p'+i,name:'Test '+i}:host)
    sockets.push(ws)
  }
  const send=(msg,i=0)=>sockets[i].emit('message',JSON.stringify(msg))
  for(const [key,value] of Object.entries({laps:1,enabled:0,bonusAwards:false,...options}))send({type:'option',key,value})
  for(let i=0;i<3;i++)send({type:'bot',action:'add'})
  send({type:'start'})
  function advance(ms){now+=ms;t.mock.timers.tick(ms)}
  function skip(i=0,round=state.round){send({type:'skipBots',round},i)}
  const race=game.debugState()
  assert.equal(race.players.length,humans+3)
  return {game,race,skip,advance,reports,sockets,get state(){return state}}
}

test('Last Kart Driving lets an eliminated guest skip once only after the final human is out',t=>{
  const g=room(t,{format:1},2)
  g.skip()
  assert.ok(!g.race.fastForward)
  for(let i=0;i<36&&!g.state.players.some(p=>p.eliminated);i++)g.advance(1000)
  const out=g.state.players.findIndex(p=>p.eliminated)
  assert.ok(out===0||out===1)
  g.skip(out)
  assert.ok(!g.race.fastForward&&!g.state.botFinish)
  for(let i=0;i<19&&!g.state.botFinish;i++)g.advance(1000)
  assert.equal(g.state.botFinish,'available')
  const places=g.state.players.slice(0,2).map(p=>p.rank)
  g.skip(1,0)
  assert.equal(g.state.botFinish,'available')
  g.skip(1)
  assert.equal(g.state.botFinish,'running')
  const revision=g.state.revision
  g.skip(0)
  assert.equal(g.state.revision,revision)
  g.advance(3000)
  assert.equal(g.state.phase,'finished')
  assert.equal(g.state.botFinish,undefined)
  assert.deepEqual(g.state.players.slice(0,2).map(p=>p.rank),places)
  assert.equal(new Set(g.state.players.map(p=>p.rank)).size,5)
  assert.ok(g.state.players.some(p=>p.survived))
  g.skip()
  assert.equal(g.reports.length,1)
})

for(const mode of ['race','series','cup'])test(mode+' finishes bots with regular simulation and never skips the next heat',t=>{
  // Keep the track draw reproducible and replay the same random choices
  // on both sides of the comparison, including draws outside race state.
  let seed
  t.mock.method(Math,'random',()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32))
  // The collision map is mutable. A shared road lets the reference run
  // remove coins and panels from the fast-forward run.
  function checkpoint(enableTimers){
    seed=95
    const g=room(t,{mode,seriesPick:'random',seriesCount:2},1,enableTimers)
    g.advance(8000)
    const r=g.race,p=r.players[0]
    Object.assign(p,{finish:1100,finishTick:r.tick,lap:1,rank:1})
    r.end=r.tick+1200
    g.advance(100)
    assert.equal(g.state.botFinish,'available')
    return g
  }
  const reference=checkpoint(true),control=reference.race
  const inputs=new Map()
  while(!control.done&&control.tick<=control.end)step(control,inputs)
  reference.game.close()
  const g=checkpoint(false),r=g.race
  assert.ok(control.done&&control.tick>r.tick)
  assert.notEqual(r.road,control.road)
  assert.equal(r.settings.track,control.settings.track)
  g.skip()
  assert.equal(g.state.botFinish,'running')
  g.advance(3000)
  assert.equal(r.done,true)
  assert.equal(r.tick,control.tick)
  const result=p=>[p.rank,p.finish,p.coins,p.hits,p.x,p.y]
  assert.deepEqual(r.players.map(result),control.players.map(result))
  assert.equal(g.state.players[0].finish,1100)
  assert.equal(g.state.players[0].rank,1)
  assert.equal(g.state.botFinish,undefined)
  if(mode==='race'){
    assert.equal(g.reports.length,1)
    assert.equal(g.state.phase,'finished')
    return
  }
  assert.equal(g.state.next,true)
  const cup=g.state.cup
  assert.deepEqual(cup.map(row=>row.points).sort((a,b)=>b-a),[15,12,10,9])
  g.skip()
  g.advance(cupBoardMs)
  assert.equal(g.state.round,2)
  assert.deepEqual(g.state.cup,cup)
  g.skip(0,1)
  assert.ok(!g.game.debugState().fastForward)
  assert.equal(g.reports.length,0)
})

for(const format of [0,1,2,3])test('Race format '+format+' reserves the closing shot before bonus points',t=>{
  const g=room(t,{format,bonusAwards:true},format===3?3:1)
  g.advance(8000)
  g.race.players[0].drifts=999
  if(format!==1)g.race.end=g.race.tick+120
  for(let i=0;i<60&&g.state.phase==='running';i++)g.advance(1000)
  assert.equal(g.state.phase,'finished')
  if(format===1)assert.ok(g.state.players.find(p=>p.survived)?.rank===1)
  if(format>=2)assert.equal(g.state.teams.length,format)
  assert.ok(g.state.baseResult?.length)
  assert.ok(g.state.report.elapsed< -victoryMs+200)
  assert.equal(g.state.report.step,0)
})

test('A disconnected racer blocks skipping until the reconnect window expires',t=>{
  const g=room(t,{},2)
  g.advance(8000)
  Object.assign(g.race.players[0],{finish:1100,finishTick:g.race.tick,lap:1})
  g.sockets[1].close()
  g.advance(14000)
  g.skip()
  assert.ok(!g.state.botFinish&&!g.race.fastForward)
  g.advance(1100)
  assert.equal(g.state.botFinish,'available')
  g.skip()
  assert.equal(g.state.botFinish,'running')
})
