import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {tacticalMatch,tacticalTick} from '../app/games/triggerfriends/tactics.mjs'
import {settle as raceResult} from '../app/games/funtracks/index.mjs'
import {Dashboard} from '../app/dashboard.mjs'
import {PartySeries} from '../app/series.mjs'
import {createRound as cableRound,step as cableStep} from '../app/games/cableclash/simulation.mjs'
import {result as motocrossResult} from '../app/games/motocross/index.mjs'
import {Match} from '../app/games/bugbusters/match.mjs'
import {createMatch as galaxyMatch,finalScores as galaxyScores,tick as galaxyTick} from '../app/games/galaxy/engine.mjs'
import {defaults,choices,coop} from '../app/public/bugbusters/rules.js'

import {match as vectorMatch,tick as vectorTick,result as vectorResult} from '../app/games/vectorfall/engine.mjs'

test('VECTOR FALL transmits all four modes with stable identities and no unapproved Cup result',async()=>{
  for(const mode of ['solo','standard','hard','pure']){
    const people=Array.from({length:mode==='solo'?1:2},(_,i)=>({id:randomUUID(),name:'Test '+i,
      dashboardProfile:{profileId:String(i+1).repeat(32)}}))
    const g=vectorMatch(people,{mode,sector:0,tempo:100,protect:0,events:true},37)
    while(!g.done&&g.t<3600)vectorTick(g)
    assert.ok(g.done,mode)
    const sent=[]
    const api=new Dashboard({store:{load(){},save(){}},request:async body=>{
      sent.push(body)
      return {sessionId:body.sessionId,storedRevision:body.revision,result:'accepted'}
    }})
    api.schedule=()=>{}
    api.data.event={connectionId:'test'}
    const report=api.begin(['vectorfall'],people,null)
    report.start(0,0,people.map(p=>p.id))
    report.finish(vectorResult(g.players))
    await api.flush()
    const body=sent.at(-1)
    assert.equal(body.grantId,null)
    assert.equal(body.rounds[0].gameId,'vectorfall')
    assert.deepEqual(body.rounds[0].awards.map(a=>a.place),people.map(()=>1))
    assert.deepEqual(body.players.map(p=>p.totalPoints),people.map(()=>5))
  }
})

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')
const lobby=[...read('app/public/index.html').matchAll(/<article\b[^>]*\bdata-game="([^"]+)"/g)].map(m=>m[1])
const schema=JSON.parse(read('docs/landashboard/session-v1.schema.json'))
const single=schema.$defs.round.properties.gameId.enum
const party=schema.allOf.find(rule=>rule.if?.properties?.mode?.const==='single').else.properties.rounds.items.properties.gameId.enum

test('Cable Clash LMS reports eliminated humans and shared places without a Cup grant',async()=>{
  const people=[1,2,3].map(n=>({id:randomUUID(),name:'Test '+n,dashboardProfile:{profileId:String(n).repeat(32)}}))
  const ids=people.map(p=>p.id)
  const game=cableRound(people,{mode:'lms',lives:1})
  const [a,b]=game.players
  for(const p of [a,b])Object.assign(p,{body:[0],dir:2})
  cableStep(game,[a,b])
  assert.ok(game.finished)
  let body
  const api=new Dashboard({store:{load(){},save(){}},request:async data=>{
    body=data
    return {sessionId:body.sessionId,storedRevision:body.revision,result:'accepted'}
  }})
  api.schedule=()=>{}
  api.data.event={connectionId:'test'}
  const report=api.begin(['cableclash'],people,null)
  report.start(0,0,ids)
  report.finish({participants:ids,places:game.places,dnfIds:[]})
  await api.flush()
  assert.equal(body.grantId,null)
  assert.equal(body.rounds[0].gameId,'cableclash')
  assert.deepEqual(body.rounds[0].dnfIds??[],[])
  assert.deepEqual(body.rounds[0].awards.map(a=>a.place).sort(),[1,2,2])
})
test('Galaxy Survival reports elimination places once, including bot gaps, without a Cup grant',async()=>{
  const people=[1,2].map(n=>({id:randomUUID(),name:'Test '+n,dashboardProfile:{profileId:String(n).repeat(32)}}))
  const ids=people.map(p=>p.id)
  const game=galaxyMatch([...people,{id:'bot',bot:1}],{mode:'survival'},42)
  game.time=241
  for(const p of game.players)p.wave=20
  for(const p of [game.players[1],game.players[2]]){
    p.hp=1
    p.bullets.push({id:++p.uid,x:p.x,y:p.y,vx:0,vy:0,t:0})
    p.think=10
    p.aimX=p.x;p.aimY=p.y
    galaxyTick(game)
  }
  assert.ok(game.finished)
  const places=[]
  for(const p of galaxyScores(game))(places[p.rank-1]??=[]).push(p.id)
  const sent=[]
  const api=new Dashboard({store:{load(){},save(){}},request:async body=>{
    sent.push(body)
    return {sessionId:body.sessionId,storedRevision:body.revision,result:'accepted'}
  }})
  api.schedule=()=>{}
  api.data.event={connectionId:'test'}
  const report=api.begin(['galaxy'],people,null)
  report.start(0,0,ids)
  report.finish({participants:ids,places,dnfIds:[]})
  await api.flush()
  const body=sent.at(-1)
  assert.equal(body.grantId,null)
  assert.equal(body.rounds.length,1)
  assert.equal(body.rounds[0].gameId,'galaxy')
  assert.deepEqual(body.rounds[0].dnfIds??[],[])
  assert.deepEqual(body.rounds[0].awards.map(a=>a.place),[1,3])
  assert.deepEqual(body.players.map(p=>p.totalPoints),[5,1])
})

test('Mini Motocross exports a Sudden Death round with no starters without a podium or cup grant',async()=>{
  const people=[1,2].map(n=>({id:randomUUID(),name:'Test '+n,dashboardProfile:{profileId:String(n).repeat(32)}}))
  const ids=people.map(p=>p.id)
  const result=motocrossResult(ids.map(id=>({id,dnf:true,noStart:true,x:0})), 'sudden')
  let body
  const api=new Dashboard({store:{load(){},save(){}},request:async data=>{
    body=data
    return {sessionId:data.sessionId,storedRevision:data.revision,result:'accepted'}
  }})
  api.schedule=()=>{}
  api.data.event={connectionId:'test'}
  const report=api.begin(['motocross'],people,null)
  report.start(0,0,ids)
  report.finish(result)
  await api.flush()
  assert.equal(body.grantId,null)
  assert.deepEqual(body.rounds[0].participantIds,ids)
  assert.deepEqual(body.rounds[0].dnfIds,ids)
  assert.deepEqual(body.rounds[0].awards,[])
})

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

test('Turbo Rally keeps a bot win, tied humans and a retirement without a Cup grant',async()=>{
  const people=[1,2,3].map(n=>({id:randomUUID(),name:'Test '+n,dashboardProfile:{profileId:String(n).repeat(32)}}))
  const ids=people.map(p=>p.id)
  const result=raceResult([{id:'bot',bot:0,finish:120000,slot:3},
    ...ids.map((id,slot)=>({id,slot,finish:slot===2?null:123456}))])
  let body
  const api=new Dashboard({store:{load(){},save(){}},request:async data=>{
    body=data
    return {sessionId:data.sessionId,storedRevision:data.revision,result:'accepted'}
  }})
  api.schedule=()=>{}
  api.data.event={connectionId:'test'}
  const report=api.begin(['funtracks'],people,null)
  report.start(0,0,ids)
  report.finish(result)
  await api.flush()
  assert.equal(body.grantId,null)
  assert.equal(body.rounds[0].gameId,'funtracks')
  assert.deepEqual(body.rounds[0].participantIds,ids)
  assert.deepEqual(body.rounds[0].awards.map(a=>a.place),[2,2])
  assert.deepEqual(body.players.map(p=>p.totalPoints),[3,3,0])
  assert.deepEqual(body.players.map(p=>p.profileId),people.map(p=>p.dashboardProfile.profileId))
})

test('Turbo Rally reports all twelve synthetic profiles and the podium in finishing order',async()=>{
  const people=Array.from({length:12},(_,i)=>({id:randomUUID(),name:'Test '+i,dashboardProfile:{profileId:(i+1).toString(16).repeat(32)}}))
  const ids=people.map(p=>p.id)
  const result=raceResult(ids.map((id,slot)=>({id,slot,finish:120000-slot*1000})))
  let body
  const api=new Dashboard({store:{load(){},save(){}},request:async data=>{
    body=data
    return {sessionId:data.sessionId,storedRevision:data.revision,result:'accepted'}
  }})
  api.schedule=()=>{}
  api.data.event={connectionId:'test'}
  const report=api.begin(['funtracks'],people,null)
  report.start(0,0,ids)
  report.finish(result)
  await api.flush()
  assert.equal(body.grantId,null)
  assert.equal(body.rounds[0].gameId,'funtracks')
  assert.deepEqual(body.rounds[0].participantIds,ids.toReversed())
  assert.deepEqual(body.rounds[0].awards.map(a=>a.playerId),ids.toReversed().slice(0,3))
  assert.deepEqual(body.players.map(p=>p.totalPoints),[0,0,0,0,0,0,0,0,0,1,3,5])
  assert.deepEqual(body.players.map(p=>p.profileId),people.map(p=>p.dashboardProfile.profileId))
})

test('LANdash contract covers every lobby card once and only supported party games',()=>{
  assert.equal(lobby.length,25)
  assert.equal(new Set(lobby).size,lobby.length)
  assert.deepEqual(single.toSorted(),lobby.toSorted())
  assert.deepEqual(party.toSorted(),lobby.filter(id=>!['castle','chaosconquer'].includes(id)).sort())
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

test('Turbo Rally shares team ranks, sends no extra award fields and keeps DNF outside the podium',async()=>{
  const people=Array.from({length:6},(_,i)=>({id:randomUUID(),name:'Pair '+i,dashboardProfile:{profileId:String(i+1).repeat(32)}}))
  const drivers=people.map(({id},slot)=>({id,slot,team:1+slot%3,finish:slot===5?null:60000+slot*800,
    splits:[21100+slot*320,41500+slot*375],peak:120+slot,firstRank:6-slot}))
  const result=raceResult(drivers)
  let body
  const api=new Dashboard({store:{load(){},save(){}},request:async data=>{
    body=data
    return {sessionId:data.sessionId,storedRevision:data.revision,result:'accepted'}
  }})
  api.schedule=()=>{}
  api.data.event={connectionId:'test'}
  const report=api.begin(['funtracks'],people,null)
  report.start(0,0,people.map(p=>p.id))
  report.finish(result)
  await api.flush()
  const round=body.rounds[0]
  assert.equal(body.grantId,null)
  assert.deepEqual(round.dnfIds,[people[5].id])
  assert.equal(round.awards.length,5)
  for(const a of round.awards){
    assert.equal(a.place,drivers.find(p=>p.id===a.playerId).rank)
    assert.equal(a.awardedPoints,[0,5,3,1][a.place])
  }
})


import {cupStage,lastStanding,sprintResult} from '../app/games/funtracks/formats.mjs'
for(const pairs of [false,true])for(const mode of (pairs?['cup','last']:['cup','last','sprint']))test('Turbo Rally '+mode+(pairs?' pairs':' solo')+' exports one podium with normal LANdash points',async()=>{
  const people=Array.from({length:4},(_,i)=>({id:randomUUID(),name:'Test '+i,dashboardProfile:{profileId:String(i+1).repeat(32)}}))
  let drivers=people.map(({id},slot)=>({id,slot,team:pairs?1+slot%2:undefined,rank:slot+1,history:[]}))
  let result
  if(mode==='cup'){
    for(let i=0;i<8;i++){
      drivers=drivers.map(({id,slot,team,history,cupPoints,cupWins,cupFinishes})=>({
        id,slot,team,history,cupPoints,cupWins,cupFinishes,finish:slot===3||slot===0&&i===7?null:60000+slot*800
      }))
      result=cupStage(drivers).result
    }
    assert.equal(drivers[0].rank,1)
  }else if(mode==='sprint'){
    for(const p of drivers)if(p.slot!==3)p.bestLap=20000+p.slot*28
    result=sprintResult(drivers).result
    assert.equal(drivers[0].rank,1)
  }else{
    drivers[1].outAt=28000
    drivers[2].outAt=20000
    drivers[3].dnf=true
    result=lastStanding(drivers,28000).result
  }
  let body
  const api=new Dashboard({store:{load(){},save(){}},request:async data=>{
    body=data
    return {sessionId:data.sessionId,storedRevision:data.revision,result:'accepted'}
  }})
  api.schedule=()=>{}
  api.data.event={connectionId:'test'}
  const report=api.begin(['funtracks'],people,null)
  report.start(0,0,people.map(p=>p.id))
  report.finish(result)
  await api.flush()
  assert.equal(body.grantId,null)
  assert.equal(body.rounds.length,1)
  const [round]=body.rounds
  assert.deepEqual(round.dnfIds,[people[3].id])
  assert.equal(round.awards.length,3)
  if(pairs)assert.deepEqual(drivers.map(p=>p.rank),[1,2,1,null])
  for(const a of round.awards){
    assert.equal(a.place,drivers.find(p=>p.id===a.playerId).rank)
    assert.equal(a.awardedPoints,[0,5,3,1][a.place])
  }
})


import {match as scrapMatch,tick as scrapTick,result as scrapResult} from '../app/games/chaosconquer/world.mjs'
for(const teams of [true,false])for(const seats of [3,4,12])test(`Chaos & Conquer · ${teams?'teams':'ffa'} ${seats} synthetic seats share ranks without a Cup grant`,async()=>{
 const people=Array.from({length:seats},(_,i)=>({id:randomUUID(),name:'Test '+i,team:i%2,online:true,
  dashboardProfile:{profileId:(i+1).toString(16).repeat(32)}}))
 if(!teams)people.forEach((p,i)=>p.team=i)
 const g=scrapMatch(people),sent=[]
 for(const h of g.homes)if(h.team)h.hp=0
 g.sites[1].hp=0
 scrapTick(g)
 const api=new Dashboard({store:{load(){},save(){}},request:async body=>{
  sent.push(body)
  return {sessionId:body.sessionId,storedRevision:body.revision,result:'accepted'}
 }})
 api.schedule=()=>{}
 api.data.event={connectionId:'test'}
 const report=api.begin(['chaosconquer'],people,null)
 report.start(0,0,people.map(p=>p.id))
 report.finish(scrapResult(g))
 await api.flush()
 const body=sent.at(-1),round=body.rounds[0]
 assert.equal(body.grantId,null)
 assert.equal(round.gameId,'chaosconquer')
 assert.deepEqual(round.participantIds,people.map(p=>p.id))
 for(const p of people){
  const u=body.players.find(u=>u.playerId===p.id)
  assert.equal(u.profileId,p.dashboardProfile.profileId)
  assert.equal(u.totalPoints,p.team?3:5)
  assert.equal(round.awards.find(a=>a.playerId===p.id).place,p.team?2:1)
 }
})

import {match as crownMatch,tick as crownTick,result as crownResult} from '../app/games/kronenkrawall/engine.mjs'
import {modes as crownModes} from '../app/public/kronenkrawall/rules.js'
for(const mode of Object.keys(crownModes))test('Clan Wars · '+mode+' exports exactly one synthetic result without a grant',async()=>{
 const people=Array.from({length:3},(_,i)=>({id:randomUUID(),name:'Test '+i,dashboardProfile:{profileId:String(i+1).repeat(32)}}))
 const g=crownMatch([...people,{id:'bot',name:'Test bot',bot:2}],{minutes:10,mode})
 while(!g.done)crownTick(g)
 const result=crownResult(g),sent=[]
 const api=new Dashboard({store:{load(){},save(){}},request:async body=>{
  sent.push(body)
  return {sessionId:body.sessionId,storedRevision:body.revision,result:'accepted'}
 }})
 api.schedule=()=>{}
 api.data.event={connectionId:'test'}
 const report=api.begin(['kronenkrawall'],people,null)
 report.start(0,0,people.map(p=>p.id))
 report.finish(result)
 await api.flush()
 const body=sent.at(-1),round=body.rounds[0]
 assert.equal(body.grantId,null)
 assert.equal(body.rounds.length,1)
 assert.equal(round.gameId,'kronenkrawall')
 assert.deepEqual(round.participantIds,people.map(p=>p.id))
 assert.deepEqual(body.players.map(p=>p.profileId),people.map(p=>p.dashboardProfile.profileId))
 for(const p of people){
  const rank=result.places.findIndex(group=>group.includes(p.id))+1
  const score=[0,5,3,1][rank]??0
  assert.equal(body.players.find(v=>v.playerId===p.id).totalPoints,score)
  if(score)assert.equal(round.awards.find(a=>a.playerId===p.id).place,rank)
 }
})
