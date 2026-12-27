import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {tacticalMatch,tacticalTick} from '../app/games/triggerfriends/tactics.mjs'
import {Dashboard} from '../app/dashboard.mjs'
import {PartySeries} from '../app/series.mjs'
import {Match} from '../app/games/bugbusters/match.mjs'
import {defaults,choices,coop} from '../app/public/bugbusters/rules.js'

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')
const lobby=[...read('app/public/index.html').matchAll(/<article\b[^>]*\bdata-game="([^"]+)"/g)].map(m=>m[1])
const soloOnly=new Set(['castle','thronewars'])
const schema=JSON.parse(read('docs/landashboard/session-v1.schema.json'))
const single=schema.$defs.round.properties.gameId.enum
const party=schema.allOf.find(rule=>rule.if?.properties?.mode?.const==='single').else.properties.rounds.items.properties.gameId.enum

for(const mode of choices.mode)test('Pixel Plague '+mode+' exports only human places and no automatic cup grant',async()=>{
  const people=[1,2].map(n=>({id:randomUUID(),name:'Test '+n,dashboardProfile:{profileId:String(n).repeat(32)}}))
  const match=new Match([...people,{id:'bugbot0',level:1}],{...defaults,mode},1,123)
  match.time=match.end-10
  for(const [i,p] of match.players.entries()){
    p.board.left=[3,5,4][i]
    p.board.kills=[7,5,6][i]
    if(coop(mode)){
      p.board.damage=defaults.bugs*3
      p.finished=true
      p.board.left=0
    }
    for(const cell of p.board.targets?.slice(0,[2,0,1][i])??[])p.board.grid[cell]=0
  }
  if(match.arena)match.arena.left=0
  match.step()
  assert.equal(match.phase,'finished')
  const sent=[]
  const api=new Dashboard({store:{load(){},save(){}},request:async body=>{
    sent.push(body)
    return {sessionId:body.sessionId,storedRevision:body.revision,result:'accepted'}
  }})
  api.schedule=()=>{}
  api.data.event={connectionId:'test'}
  const report=api.begin(['bugbusters'],people,null)
  const ids=people.map(p=>p.id)
  report.start(0,0,ids)
  report.finish({participants:ids,places:match.places,dnfIds:[]})
  await api.flush()
  const body=sent.at(-1)
  assert.equal(body.grantId,null)
  assert.equal(body.rounds[0].gameId,'bugbusters')
  assert.deepEqual(body.rounds[0].participantIds,ids)
  assert.deepEqual(body.players.map(p=>p.profileId),people.map(p=>p.dashboardProfile.profileId))
  assert.deepEqual(body.rounds[0].awards.map(a=>a.place),coop(mode)?[1,1]:[1,3])
  assert.deepEqual(body.players.map(p=>p.totalPoints),coop(mode)?[5,5]:[5,1])
})

for(const mode of [3,4])test('Trigger Squad '+(mode===3?'DE':'CS')+' exports one match with tied teammates and no Cup grant',async()=>{
  const people=Array.from({length:4},(_,i)=>({id:randomUUID(),name:'Test '+i,team:i%2,dashboardProfile:{profileId:String(i+1).repeat(32)}}))
  const game=tacticalMatch([...people,{id:'htf-bot-1',level:1,team:0,name:'Bot'}],42,0,{mode,winTarget:2,switchAt:1})
  while(game.phase!=='finished'){
    if(game.stage==='live')for(const p of game.players)if(p.team===1)p.alive=false
    tacticalTick(game)
  }
  assert.equal(game.round,2)
  const sent=[]
  const api=new Dashboard({store:{load(){},save(){}},request:async body=>{
    sent.push(body)
    return {sessionId:body.sessionId,storedRevision:body.revision,result:'accepted'}
  }})
  api.schedule=()=>{}
  api.data.event={connectionId:'test'}
  const ids=people.map(p=>p.id),report=api.begin(['triggerfriends'],people,null)
  report.start(0,0,ids)
  report.finish({participants:ids,places:game.places,dnfIds:[]})
  await api.flush()
  const body=sent.at(-1)
  assert.equal(body.grantId,null)
  assert.equal(body.rounds.length,1)
  assert.equal(body.rounds[0].gameId,'triggerfriends')
  assert.deepEqual(body.rounds[0].participantIds,ids)
  assert.deepEqual(body.players.map(p=>p.profileId),people.map(p=>p.dashboardProfile.profileId))
  // Three winners including a bot leave fourth place outside the podium.
  assert.deepEqual(game.places[3],[ids[1],ids[3]])
  assert.deepEqual(body.rounds[0].awards.map(a=>a.place),[1,1])
  assert.deepEqual(body.players.map(p=>p.totalPoints),[5,0,5,0])
})

test('LANdash contract covers every lobby card once and only supported party games',()=>{
  assert.ok(lobby.length)
  assert.equal(new Set(lobby).size,lobby.length)
  assert.deepEqual(single.toSorted(),lobby.toSorted())
  assert.deepEqual(party.toSorted(),lobby.filter(id=>!soloOnly.has(id)).sort())
  const row=read('docs/LANDashboard.md').split('\n').find(line=>line.startsWith('| Spiele |'))
  assert.deepEqual([...row.matchAll(/`([a-z0-9]+)`/g)].map(m=>m[1]).sort(),single.toSorted())
})

test('LANdash receives each single game and the full party plan, including priorities',async()=>{
  const users=[0,1].map(i=>({id:randomUUID(),name:'Test '+i,priority:i}))
  const ids=users.map(p=>p.id),result={participants:ids,places:ids.map(id=>[id])}
  const sent=[]
  const api=new Dashboard({store:{load(){},save(){}},request:async body=>{
    sent.push(body)
    return {sessionId:body.sessionId,storedRevision:body.revision,result:'accepted'}
  }})
  api.schedule=()=>{}
  api.data.event={connectionId:'test'}
  for(const game of lobby){
    const report=api.begin([game],users)
    report.start(0,0,ids)
    await api.flush()
    report.finish(result)
    await api.flush()
    assert.equal(sent.at(-1).rounds[0].gameId,game)
    assert.deepEqual(sent.at(-1).players.map(p=>p.totalPoints),[5,3])
  }
  const series=new PartySeries(party,new Set(party),ids[0])
  users.forEach(p=>series.choose(p,p.priority))
  const report=api.begin(party,users,null,series.id)
  for(const i of party.keys()){
    series.start()
    report.open(i)
    await api.flush()
    report.start(i,0,ids)
    await api.flush()
    assert.ok(series.finish(result))
    report.finish(result,series.history.at(-1).awards)
    series.settle()
    await api.flush()
  }
  const last=sent.at(-1)
  assert.equal(sent.length,2*single.length+3*party.length)
  assert.equal(last.status,'completed')
  assert.deepEqual(last.rounds.map(r=>r.gameId),party)
  assert.deepEqual(last.players.map(p=>p.totalPoints),[5,3].map(n=>n*(party.length+1)))
  assert.ok(sent.every(s=>s.grantId===null))
  assert.deepEqual(api.data.outbox,{})
})
