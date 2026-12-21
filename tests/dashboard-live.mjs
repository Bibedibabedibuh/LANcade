// Opt-in live smoke test. Run only with an isolated Dashboard test binding.
// Supply {eventId,token,testKey,mode?,codes?,sessionId?} on stdin. No persistent user store.
// For pre-authorized tests supply cup:true and two synthetic profileTokens instead of codes.
// Optional partySeconds:96 exercises two weighted minutes with a real clock.
// Roster scenarios use three synthetic profiles A/B/C. Approve ABC for leave-* or AB for join-*.
import {EventEmitter} from 'node:events'
import {randomUUID} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import {Dashboard,postDashboard} from '../app/dashboard.mjs'
import {PartySeries} from '../app/series.mjs'
import {createGame as galopp} from '../app/games/galopp/index.mjs'

const requireTest=(condition,message)=>{if(!condition)throw Error(message)}
// Exercise the actual room's departure and spectator paths on a virtual race clock.
// The Dashboard exporter measures the short test interval on its own real clock.
function startRace(roster,third,leaving){
  let time=0,result,ids
  const game=galopp({host:roster[0],clock:()=>time,onStart:players=>{ids=players},onResult:r=>{result=r}})
  function connect(p){
    const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,
      send(raw){const msg=JSON.parse(raw);if(msg.type==='state')this.state=msg.state},
      close(){this.readyState=3;this.emit('close')},
      command(type){this.emit('message',JSON.stringify({type}))}})
    game.connect(ws,p)
    return ws
  }
  const seats=roster.map(connect),host=seats[0]
  host.command('start')
  requireTest(ids?.join()===roster.map(p=>p.id).join(),'race start')
  return ()=>{
    try{
      time=3500
      host.command('hit')
      if(leaving){
        seats[2].command('leave')
        requireTest(host.state.players.find(p=>p.id===third.id)?.dnf,'retirement')
      }else{
        const viewer=connect(third)
        requireTest(viewer.state.spectators===1&&!viewer.state.players.some(p=>p.id===third.id),'spectator')
      }
      time=119000
      host.command('hit')
      requireTest((result?.dnfIds??[]).join()===(leaving?third.id:'')&&result?.participants.join()===ids.join()&&result.places[0][0]===ids[0]&&
        result.places[1][0]===ids[1]&&!result.places[2].length,'race result')
      return result
    }finally{game.close()}
  }
}
let step='setup'
async function main(){
  let input=''
  for await(const chunk of process.stdin)input+=chunk
  const {token,eventId,testKey,codes,mode='single',sessionId=randomUUID(),cup=false,profileTokens,partySeconds,scenario}=JSON.parse(input)
  requireTest(scenario===undefined||(cup===true&&typeof scenario==='string'&&/^(leave|join)-(before|during|race)$/.test(scenario)
    &&mode===(scenario.endsWith('-during')?'party':'single')&&partySeconds===undefined),'scenario')
  const before=scenario?.endsWith('-before'),during=scenario?.endsWith('-during'),race=scenario?.endsWith('-race')
  const leaving=scenario?.startsWith('leave-'),count=scenario?3:2,approved=leaving?3:2
  requireTest(typeof cup==='boolean'&&(cup ? codes===undefined&&Array.isArray(profileTokens)&&
    profileTokens.length===count&&new Set(profileTokens).size===count&&profileTokens.every(t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t))
    : profileTokens===undefined),'profile credentials')
  requireTest(partySeconds===undefined||(cup&&mode==='party'&&partySeconds===96),'duration')
  requireTest(typeof testKey==='string'&&/^[a-zA-Z0-9._-]{32,128}$/.test(testKey),'test key')
  const dispatch=globalThis.fetch
  globalThis.fetch=(url,options)=>{
    requireTest(url==='https://lanparty.dg-media.com/?api&lancade=1'&&options.redirect==='error'&&options.method==='POST','endpoint')
    return dispatch(url,{...options,headers:{...options.headers,'X-LANcade-Test':testKey}})
  }
  requireTest(Number.isSafeInteger(eventId)&&['single','party'].includes(mode),'test parameters')
  requireTest(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(sessionId),'session')
  const players=Array.from({length:count},(_,i)=>({name:'Test-LC-'+(i+1),id:randomUUID(),device:randomUUID(),host:!i,priority:i?1:0}))
  const changedRoster=leaving?players.slice(0,2):players
  let roster=before?changedRoster:players.slice(0,approved)
  const acks=[]
  let lastError,status
  const api=new Dashboard({store:{load(){},save(){}},users:()=>players,request:async(data,key)=>{
    try{
      const answer=await postDashboard(data,key)
      if(data.action==='status')status=answer
      if(data.sessionId)acks.push({revision:answer.storedRevision,result:answer.result})
      return answer
    }catch(e){lastError=e;throw e}
  }})
  // Force a deterministic acknowledgement per test step.
  api.schedule=()=>{}
  step='status'
  await api.connect(token)
  requireTest(api.event.eventId===eventId,'unexpected event')
  const grantId=cup?api.grant?.grantId:null
  const matches=g=>g&&g.grantId===grantId&&g.mode===mode&&g.fun===false&&
    g.profileIds.length===approved&&new Set(g.profileIds).size===approved
  requireTest(cup?matches(api.grant):status.grant===null,'unexpected grant')
  if(cup){
    step='profiles'
    for(const [i,p] of players.entries()){
      api.data.links[p.device]=profileTokens[i]
      await api.profile(p)
      requireTest(p.dashboardProfile?.checkedIn===true&&api.grant.profileIds.includes(p.dashboardProfile.profileId)===(i<approved),'profile')
    }
    requireTest(new Set(players.map(p=>p.dashboardProfile.profileId)).size===count,'duplicate')
  }
  if(codes){
    step='pair'
    requireTest(codes.length===2&&codes.every(c=>/^\d{6}$/.test(c)),'test codes')
    for(const [i,p] of players.entries()){
      await api.profile(p,codes[i])
      await api.profile(p)
      requireTest(p.dashboardProfile?.profileId,'profile missing')
    }
    requireTest(players[0].dashboardProfile.profileId!==players[1].dashboardProfile.profileId,'duplicate')
  }
  step='preflight'
  const ticket=await api.prepare()
  requireTest(ticket&&ticket.event.eventId===eventId&&(cup?matches(ticket.grant):status.grant===null),'unexpected grant')
  if(cup)requireTest(players.slice(0,approved).every(p=>ticket.grant.profileIds.includes(p.dashboardProfile.profileId)),'roster')
  const plan=mode==='party'?['kickring','galopp']:[race?'galopp':'kickring']
  const series=mode==='party'?new PartySeries(plan,new Set(plan),roster[0].id):null
  if(series)roster.forEach(p=>series.choose(p,p.priority))
  const finishRace=race&&startRace(roster,players[2],leaving)
  const report=api.begin(plan,roster,ticket,series?.id)
  report.body.sessionId=sessionId
  requireTest(report.body.grantId===(before?null:grantId),'grant')
  async function checkGrant(){
    const current=await api.status(token)
    requireTest(status.eventId===eventId&&(before?matches(current.grant)&&players.slice(0,approved)
      .every(p=>current.grant.profileIds.includes(p.dashboardProfile.profileId)):status.grant===null),'grant state')
  }
  async function send(){
    await api.flush()
    if(lastError)throw lastError
    const ack=acks.at(-1)
    requireTest(!api.data.outbox[sessionId]&&ack?.revision===report.body.revision&&
      (ack.result==='accepted'||scenario&&ack.result==='review'),'missing receipt')
  }
  for(const [i,game] of plan.entries()){
    step=game+'-start'
    if(during&&i===1){
      roster=changedRoster
      if(!leaving){
        series.choose(players[2],1)
        report.sync(roster)
        report.publish()
        await send()
      }
    }
    const ids=roster.map(p=>p.id)
    series?.start(ids)
    if(during){report.open(i);await send()}
    report.start(i,0,ids)
    await send()
    if(cup&&i===0){
      step='bound'
      await checkGrant()
    }
    await wait(partySeconds?[24000,72000][i]:1200)
    step=game+'-result'
    const result=race?finishRace():{participants:ids,places:[[ids[0]],[ids[1]],ids.slice(2)]}
    series?.finish(result)
    report.finish(result,series?.history.at(-1).awards)
    series?.settle()
    await send()
  }
  step='duplicate'
  const replay=await postDashboard(report.body,token)
  requireTest(replay.sessionId===sessionId&&replay.result==='duplicate'&&replay.storedRevision===report.body.revision,'duplicate')
  if(cup){
    step='consumed'
    await checkGrant()
  }
  const points=report.body.players.map(p=>p.totalPoints)
  const dnfCounts=report.body.rounds.map(r=>r.dnfIds?.length??0)
  if(race)requireTest(dnfCounts[0]===(leaving?1:0)&&acks.at(-1).result===(leaving?'review':'accepted'),'retirement decision')
  if(!scenario)requireTest(points.join() === (series?'15,9':'5,3'),'unexpected points')
  console.log(JSON.stringify({mode,sessionId,paired:!!codes||cup,points,acks,replay:replay.result,
    ...cup&&{grantMatched:report.body.grantId===grantId,consumed:status.grant===null,seconds:report.body.rounds.map(r=>r.durationSeconds)},
    ...scenario&&{scenario,dnfCounts,participants:report.body.rounds.map(r=>r.participantIds.length)}}))
}
main().catch(e=>{
  console.error(JSON.stringify({failed:step,status:e.status??null,reason:e.cause?.code||'test_failed'}))
  process.exitCode=1
})
