import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {Dashboard} from '../app/dashboard.mjs'
import {PartySeries} from '../app/series.mjs'

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')
const lobby=[...read('app/public/index.html').matchAll(/<article\b[^>]*\bdata-game="([^"]+)"/g)].map(m=>m[1])
const soloOnly=new Set(['castle','thronewars'])
const schema=JSON.parse(read('docs/landashboard/session-v1.schema.json'))
const single=schema.$defs.round.properties.gameId.enum
const party=schema.allOf.find(rule=>rule.if?.properties?.mode?.const==='single').else.properties.rounds.items.properties.gameId.enum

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
