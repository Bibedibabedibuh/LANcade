import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {EventEmitter} from 'node:events'
import {readFileSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Dashboard,postDashboard,profileColor} from '../app/dashboard.mjs'
import {dashboardStore} from '../app/dashboard-store.mjs'
import {PartySeries} from '../app/series.mjs'
import {createGame as toybox} from '../app/games/toyboxtnt/index.mjs'

const connectionId='a'.repeat(32),token=connectionId+'.'+'b'.repeat(64)
const grantId='e'.repeat(32)
test('only RGB profile colours reach the lobby, independent of the avatar',()=>{
  assert.equal(profileColor('#A5b6C7'),'#a5b6c7')
  assert.equal(profileColor('#000000'),'#000000')
  for(const value of [null,undefined,123,['#00ff00'],'#abc','red','url(x)','#000000;display:none']){
    assert.equal(profileColor(value),null)
  }
  const [user]=users()
  const party=new PartySeries(['galopp','galopp'],new Set(['galopp']),user.id)
  party.choose({...user,profileColor:'#110033'},0)
  assert.equal(party.snapshot().players[0].profileColor,'#110033')
  party.profile({...user,profileColor:'#a5b6c7'})
  assert.equal(party.snapshot().players[0].profileColor,'#a5b6c7')
  party.profile(user)
  assert.equal(party.snapshot().players[0].profileColor,undefined)
})
const users=()=>[1,2].map(n=>({id:randomUUID(),device:'test'+n,host:n===1,name:'P'+n,priority:n-1}))
const ack=s=>({result:'accepted',storedRevision:s.revision,sessionId:s.sessionId})
async function setup(t,mode='single'){
  const people=users()
  const grant={grantId,mode,profileIds:['1'.repeat(32),'2'.repeat(32)],fun:false}
  let saved,time=0
  const store={load:()=>structuredClone(saved),save:s=>{saved=structuredClone(s)}}
  const request=async (data,secret)=>{
    if(data.action==='status')return {title:'Test LAN',eventId:1,connectionId:secret.slice(0,32),grant}
    if(data.action){
      const digit=data.code?.slice(-1)||secret[0]
      return {profileToken:digit.repeat(64),profile:{profileId:digit.repeat(32),nickname:'P'+digit,checkedIn:true}}
    }
    assert.equal(secret,token)
    return ack(data)
  }
  const restart=()=>{
    const api=new Dashboard({store,request,users:()=>people,clock:()=>time})
    api.schedule=()=>{}
    clearTimeout(api.timer)
    return api
  }
  const api=restart()
  await api.connect(token)
  for(const [i,p] of people.entries())await api.profile(p,'00000'+(i+1))
  const ids=people.map(p=>p.id)
  return {api,grant,ids,people,request,advance:n=>{time+=n},restart}
}
test('single binds once to verified players and excludes pauses and bots',async t=>{
  const {api,people,ids,advance,restart}=await setup(t)
  const ticket=await api.prepare()
  const r=api.begin(['kickring'],people,ticket)
  r.start(0,3000)
  advance(13000);r.pause(true);advance(8000);r.pause(false);advance(5000)
  r.finish({participants:[...ids,'ai'],places:[[ids[1]],['ai'],[ids[0]]]})
  assert.equal(r.body.grantId,grantId)
  assert.deepEqual(r.body.players.map(p=>p.totalPoints),[1,5])
  assert.deepEqual(r.body.rounds[0].participantIds,ids)
  assert.equal(r.body.rounds[0].durationSeconds,15)
  assert.ok(r.body.players.every(p=>p.priorityRound===null))
  assert.equal(api.begin(['kickring'],people,ticket).body.grantId,null)
  const again=restart()
  assert.equal(again.begin(['kickring'],people,await again.prepare()).body.grantId,null)
  assert.ok(!JSON.stringify(r.body).includes('1'.repeat(64)))
  assert.ok(!JSON.stringify(api.state(people[1])).includes(connectionId))
  await again.flush()
  assert.deepEqual(again.data.outbox,{})
})
test('unmatched players, wrong mode, missing start permission and revoked links cannot score',async t=>{
  const {api,people,grant,request}=await setup(t)
  const ticket=await api.prepare()
  assert.equal(api.begin(['galopp'],people,null).body.grantId,null)
  assert.equal(api.begin(['galopp'],people.slice(0,1),ticket).body.grantId,null)
  assert.equal(api.begin(['galopp','galopp'],people,ticket,randomUUID()).body.grantId,null)
  grant.profileIds.reverse()
  api.request=(data,secret)=>data.action==='profile'&&secret.startsWith('2')?
    Promise.reject(Object.assign(Error(),{status:401})):request(data,secret)
  const rechecked=await api.prepare()
  assert.equal(api.state(people[1]).linked,false)
  assert.equal(api.begin(['galopp'],people,rechecked).body.grantId,null)
})
test('Toybox TNT submits three heats as one party round with the series awards',async t=>{
  const {api,people,ids,request,advance}=await setup(t,'party')
  const plan=['toyboxtnt','galopp']
  const series=new PartySeries(plan,new Set(plan),ids[0])
  for(const p of people)series.choose(p,p.priority)
  series.start(ids)
  const report=api.begin(series.list,people,await api.prepare(),series.id)
  const sent=[]
  api.request=(body,token)=>{sent.push(body);return request(body,token)}
  report.open(series.round)
  await api.flush()
  const room=toybox({host:people[0],session:true,clock:api.clock,
    onStart:(starters,delay)=>report.start(series.round,delay,starters),
    onResult:result=>{
      assert.ok(series.finish(result))
      report.finish(result,series.history.at(-1).awards)
    }})
  t.after(()=>room.close())
  const [host]=people.map(p=>{
    const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,close(){},
      send(raw){this.state=JSON.parse(raw).state}})
    room.connect(ws,p)
    return ws
  })
  host.emit('message','{"type":"start"}')
  await api.flush()
  advance(420000)
  host.emit('message','{"type":"input"}')
  assert.equal(host.state.round,3)
  assert.ok(host.state.players.every(p=>p.rounds.length===3))
  assert.equal(series.history.length,1)
  await api.flush()
  const result=sent.at(-1)
  assert.equal(result.mode,'party')
  assert.equal(result.grantId,grantId)
  assert.equal(result.sessionId,series.id)
  assert.deepEqual(result.rounds.map(r=>r.gameId),plan)
  assert.deepEqual(result.rounds.map(r=>r.status),['completed','planned'])
  assert.deepEqual(result.rounds[0].participantIds,ids)
  assert.equal(result.rounds[0].awards.length,2)
  for(const a of result.rounds[0].awards){
    const p=series.players.get(a.playerId)
    assert.equal(a.awardedPoints,[0,5,3,1][a.place]*(p.priority===0?2:1))
    assert.equal(a.awardedPoints,p.points)
  }
  series.settle()
  series.start(ids,true)
  series.settle()
  report.skip(series.round)
  await api.flush()
  assert.deepEqual(sent.map(s=>s.revision),[1,2,3,4])
  assert.equal(sent.at(-1).status,'completed')
  assert.deepEqual(sent.at(-1).rounds[0],result.rounds[0])
  assert.deepEqual(sent.at(-1).players.map(p=>p.totalPoints),ids.map(id=>series.players.get(id).points))
  assert.deepEqual(api.data.outbox,{})
})
test('party keeps dashboard priority and points aligned on skip and DNF',async t=>{
  const {api,people,ids}=await setup(t,'party')
  const s=new PartySeries(['kickring','kickring','galopp'],new Set(['kickring','galopp']),ids[0])
  people.forEach(p=>s.choose(p,p.priority))
  const r=api.begin(s.list,people,await api.prepare(),s.id)
  s.start(ids,true);s.settle();r.sync([...s.players.values()]);r.skip(0)
  assert.equal(r.body.players[0].priorityRound,2)
  s.choose(people[0],2);r.sync([...s.players.values()])
  assert.equal(r.body.players[0].priorityRound,3)
  s.start(ids);r.open(1);r.start(1,0,ids)
  const result={participants:ids,places:[[ids[1]],[ids[0]]],dnfIds:[ids[1]]}
  s.finish(result);r.finish(result,s.history[1].awards);s.settle()
  assert.deepEqual(r.body.players.map(p=>p.totalPoints),[3,0])
  assert.deepEqual([...s.players.values()].map(p=>p.points),[3,0])
  assert.deepEqual(r.body.rounds[1].dnfIds,[ids[1]])
})
test('party uses PartySeries awards, zero points, late join, repeated game and skip',async t=>{
  const {api,people,ids}=await setup(t,'party')
  const s=new PartySeries(['kickring','kickring','galopp'],new Set(['kickring','galopp']),ids[0])
  people.forEach(p=>s.choose(p,p.priority))
  const r=api.begin(s.list,people,await api.prepare(),s.id)
  s.start(ids);r.open(0);r.start(0)
  const result={participants:ids,places:[ids]}
  s.finish(result);r.finish(result,s.history[0].awards);s.settle()
  const late={id:randomUUID(),name:'Cem',priority:2}
  s.choose(late,late.priority);r.sync([late]);r.skip(1)
  r.open(2);r.start(2)
  r.finish({participants:[ids[0],late.id],places:[]},[])
  assert.equal(r.body.status,'completed')
  assert.equal(r.body.grantId,grantId)
  assert.deepEqual(r.body.players.map(p=>p.totalPoints),[10,5,0])
  assert.deepEqual(r.body.rounds[2].participantIds,[ids[0],late.id])
  assert.deepEqual(r.body.rounds.map(r=>r.status),['completed','skipped','completed'])
})
test('a late receipt never clears a newer revision, reconnects stay bound to the event',async t=>{
  const {api,people,request,restart}=await setup(t)
  const r=api.begin(['thronewars'],people,null)
  r.start()
  let resolve
  api.request=s=>new Promise(done=>{resolve=()=>done(ack(s))})
  const pending=api.flush()
  r.abort()
  resolve()
  await pending
  assert.equal(api.data.outbox[r.body.sessionId].snapshot.status,'aborted')
  const restored=restart()
  await restored.connect('f'.repeat(32)+'.'+'b'.repeat(64))
  restored.request=async()=>assert.fail('cross-event send')
  await restored.flush()
  assert.equal(restored.state(people[0]).waiting,1)
  restored.request=request
  await restored.connect(token)
  await restored.flush()
  assert.equal(restored.state(people[0]).waiting,0)
})
test('invalid acknowledgement, timeout and conflict preserve pending results',async t=>{
  const {api,people}=await setup(t)
  api.begin(['castle'],people,null).start()
  for(const result of [async()=>({}),async()=>{throw Error()},async()=>{throw Object.assign(Error(),{status:409})}]){
    api.request=result
    await api.flush()
    assert.equal(api.state(people[0]).waiting,1)
  }
  assert.equal(Object.values(api.data.outbox)[0].blocked,true)
})
test('Windows store protects secrets and detects altered files', {skip:process.platform!=='win32'},t=>{
  const dir=mkdtempSync(join(tmpdir(),'lancade-dashboard-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const store=dashboardStore(dir)
  store.save({token})
  assert.deepEqual(dashboardStore(dir).load(),{token})
  const file=join(dir,'state.bin'),s=readFileSync(file,'utf8')
  assert.ok(!s.includes(token))
  writeFileSync(file,s.slice(0,-6)+'@@@@@@')
  assert.throws(()=>dashboardStore(dir).load())
})
test('requests use fixed HTTPS URL, no redirect and no auth on pair',async t=>{
  const called=[]
  t.mock.method(globalThis,'fetch',async(url,params)=>{called.push({url,...params});return Response.json({})})
  await postDashboard({action:'pair',code:'000001'})
  await postDashboard({action:'status'},token)
  assert.equal(called[0].headers.Authorization,undefined)
  assert.equal(called[1].headers.Authorization,'Bearer '+token)
  assert.ok(called.every(r=>r.url==='https://lanparty.dg-media.com/?api&lancade=1'&&r.method==='POST'&&r.redirect==='error'))
})

test('DNF is preserved without podium points, including a seat removed from the final roster',async t=>{
  for(const removed of [false,true]){
    const {api,ids,people,advance}=await setup(t)
    const report=api.begin(['galopp'],people,await api.prepare())
    report.start(0,0,ids)
    advance(30000)
    report.finish({participants:removed?[ids[0]]:ids,places:[[ids[0]],[ids[1]],[]],
      dnfIds:removed?[]:[ids[1],ids[1],'spectator']})
    const [round]=report.body.rounds
    assert.deepEqual(round.participantIds,ids)
    assert.deepEqual(round.dnfIds,[ids[1]])
    assert.deepEqual(round.awards,[{playerId:ids[0],place:1,awardedPoints:5}])
    assert.deepEqual(report.body.players.map(p=>p.totalPoints),[5,0])
    api.request=async snapshot=>({...ack(snapshot),result:'review'})
    await api.flush()
    assert.match(api.warning,/Prüfung/)
    assert.deepEqual(api.data.outbox,{})
  }
})
const approval={verificationUrl:'https://lanparty.dg-media.com/?login#lancade='+'a'.repeat(32),
  deviceToken:'d'.repeat(64),userCode:'A0B1C2D3',expiresIn:300,interval:3}
test('failed pairing save restores both unlinked and previously linked devices',async t=>{
  const {api,people:[linked,guest],restart}=await setup(t)
  api.unlink(guest)
  const original=structuredClone(api.data.links)
  const fail=t.mock.method(api.store,'save',()=>{throw Error('Disk full')})
  for(const user of [guest,linked]){
    const before=api.state(user)
    await assert.rejects(api.profile(user,'000003'),/Kopplung fehlgeschlagen/)
    assert.deepEqual(api.data.links,original)
    const after=api.state(user)
    assert.equal(after.linked,before.linked)
    assert.deepEqual(after.profile,before.profile)
    assert.equal(after.busy,false)
  }
  fail.mock.restore()
  assert.ok(api.save())
  assert.deepEqual(restart().data.links,original)
})
test('device approval stays private and only stores the profile credential',async t=>{
  const {api,people,restart}=await setup(t)
  const [user,other]=people
  api.unlink(user)
  let polls=0
  api.request=async(data,key)=>{
    if(data.action==='loginStart')return approval
    assert.equal(data.action,'loginPoll')
    assert.equal(key,approval.deviceToken)
    if(!polls++)return {status:'pending'}
    return {status:'approved',profileToken:'c'.repeat(64),profile:{profileId:'a'.repeat(32),nickname:'Jo',realName:'Private Name'}}
  }
  await api.startLogin(user)
  assert.equal(api.state(user).login.code,approval.userCode)
  assert.equal(api.state(other).login,undefined)
  assert.ok(!JSON.stringify(api.state(user)).includes(approval.deviceToken))
  await api.pollLogin(user)
  assert.equal(polls,0)
  user.login.next=0
  await api.pollLogin(user)
  assert.equal(api.state(user).linked,false)
  user.login.next=0
  await api.pollLogin(user)
  assert.equal(api.state(user).profile.realName,'Private Name')
  assert.equal(api.state(user).login,undefined)
  assert.equal(restart().data.links[user.device],'c'.repeat(64))
  const report=api.begin(['galopp'],people,null)
  for(const obj of [report.body,api.state(other),restart().data]){
    assert.ok(!JSON.stringify(obj).includes('Private Name'))
    assert.ok(!JSON.stringify(obj).includes(approval.deviceToken))
  }
})
test('untrusted destinations, cancellation, rejection and expiry cannot link an account',async t=>{
  const {api,people:[u]}=await setup(t)
  api.unlink(u)
  api.request=async()=>({...approval,verificationUrl:approval.verificationUrl.replace('.com/','.com.example/')})
  await assert.rejects(api.startLogin(u))
  assert.equal(u.login,undefined)
  for(const status of [403,410]){
    api.request=async data=>{
      if(data.action==='loginStart')return approval
      throw Object.assign(Error(),{status})
    }
    await api.startLogin(u)
    u.login.next=0
    await assert.rejects(api.pollLogin(u),status===403?/abgelehnt/:/abgelaufen/)
    assert.equal(u.login,undefined)
  }
  api.request=async()=>approval
  await api.startLogin(u)
  u.login.next=0
  let done
  api.request=()=>new Promise(resolve=>{done=resolve})
  const pending=api.pollLogin(u)
  api.cancelLogin(u)
  done({status:'approved',profileToken:'1'.repeat(64),profile:{profileId:'1'.repeat(32),nickname:'X'}})
  await pending
  assert.equal(api.state(u).linked,false)
})
