// Opt-in only. Supply {testKey,token,eventId,mode,profileTokens} via stdin.
// Only use synthetic credentials for an isolated Dashboard test LAN.
// expect422:true checks rejection of all revisions on an older handler.
import {randomUUID} from 'node:crypto'
import {EventEmitter} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import {Dashboard,postDashboard} from '../app/dashboard.mjs'
import {PartySeries} from '../app/series.mjs'
import {createGame} from '../app/games/toyboxtnt/index.mjs'

let step='input',http=null
const check=ok=>{if(!ok)throw Error()}

// Drive two seats through the normal room input path. In each heat the
// second player stays beside a bomb. The game itself determines the places.
async function play(players,series,report,index,send){
  let result,starts=0,finishes=0
  const room=createGame({host:players[0],session:!!series,
    onStart(ids,delay){starts++;report.start(index,delay,ids)},
    onResult(value){finishes++;result=value}})
  try{
    const [host,guest]=players.map(p=>{
      const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,close(){},
        send(raw){this.state=JSON.parse(raw).state},
        command(m){this.emit('message',JSON.stringify(m))}})
      room.connect(ws,p)
      return ws
    })
    host.command({type:'start'})
    check(starts===1)
    await send()
    step='play-'+(index+1)
    const deadline=performance.now()+45000
    let seq=0
    while(!result){
      check(performance.now()<deadline)
      const {phase,round,seed,t}=guest.state
      if(phase==='play'&&t>=0&&round>seq){
        guest.command({type:'input',seq:++seq,round,seed,tick:t,dir:-1,bomb:true})
      }
      await wait(40)
    }
    check(finishes===1&&seq===3&&host.state.phase==='finished'&&host.state.round===3)
    check(host.state.players.every(p=>p.rounds.length===3))
    check(result.participants.length===2&&!result.dnfIds.length)
    check(players.every((p,i)=>result.places[i]?.includes(p.id)))
    if(series)check(series.finish(result))
    report.finish(result,series?.history.at(-1).awards)
    series?.settle()
    const round=report.body.rounds[index]
    check(round.status==='completed'&&round.awards.length===2&&round.durationSeconds>0)
    await send()
    return host.state.round
  }finally{room.close()}
}

async function main(){
  let input=''
  for await(const chunk of process.stdin){input+=chunk;check(input.length<4096)}
  const {testKey,token,eventId,mode,profileTokens,expect422=false}=JSON.parse(input)
  check(typeof expect422==='boolean')
  check(typeof testKey==='string'&&/^[a-zA-Z0-9._-]{32,128}$/.test(testKey))
  check(typeof token==='string'&&/^[a-f0-9]{32}\.[a-f0-9]{64}$/.test(token))
  check(Number.isSafeInteger(eventId)&&['single','party'].includes(mode))
  check(Array.isArray(profileTokens)&&profileTokens.length===2&&new Set(profileTokens).size===2)
  check(profileTokens.every(t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t)))
  const plan=mode==='party'?['toyboxtnt','toyboxtnt']:['toyboxtnt']
  const players=profileTokens.map((_,i)=>({id:randomUUID(),name:'Test TNT '+(i+1),
    host:i===0,avatar:i,priority:i,device:randomUUID()}))
  const ids=players.map(p=>p.id)
  const dispatch=globalThis.fetch
  let verified=false,sessionId
  globalThis.fetch=async (url,options)=>{
    check(url==='https://lanparty.dg-media.com/?api&lancade=1'&&options.method==='POST'&&options.redirect==='error')
    const data=JSON.parse(options.body)
    const bearer=options.headers.Authorization
    if(data.action==='profile'){
      check(verified&&profileTokens.some(t=>bearer==='Bearer '+t))
    }else{
      check(bearer==='Bearer '+token)
      if(data.action!=='status'){
        check(verified&&sessionId&&data.sessionId===sessionId&&data.grantId===null&&data.mode===mode)
        check(data.rounds.length===plan.length&&data.rounds.every(r=>r.gameId==='toyboxtnt'))
        check(data.players.length===2&&data.players.every((p,i)=>p.playerId===ids[i]&&
          p.profileId===players[i].dashboardProfile.profileId))
      }
    }
    http=null
    const response=await dispatch(url,{...options,headers:{...options.headers,'X-LANcade-Test':testKey}})
    http=response.status
    return response
  }
  const acks=[]
  const api=new Dashboard({store:{load(){},save(){}},users:()=>players,request:async(data,key)=>{
    const answer=await postDashboard(data,key)
    if(data.action==='status'){
      verified=answer.eventId===eventId&&answer.grant===null
      check(verified)
    }
    if(data.sessionId)acks.push({revision:answer.storedRevision,result:answer.result,http})
    return answer
  }})
  api.schedule=()=>{}
  step='status'
  await api.connect(token)
  check(verified&&api.event.eventId===eventId)
  step='profiles'
  for(const [i,p] of players.entries()){
    api.data.links[p.device]=profileTokens[i]
    await api.profile(p)
    check(p.dashboardProfile?.profileId)
  }
  check(new Set(players.map(p=>p.dashboardProfile.profileId)).size===2)
  step='preflight'
  const ticket=await api.prepare()
  check(verified&&ticket?.event.eventId===eventId&&ticket.grant===null)
  const series=mode==='party'?new PartySeries(plan,new Set(plan),ids[0]):null
  if(series)for(const p of players)series.choose(p,p.priority)
  const report=api.begin(plan,players,ticket,series?.id)
  sessionId=report.body.sessionId
  async function send(){
    step='revision-'+report.body.revision
    await api.flush()
    if(expect422){
      check(http===422&&api.data.outbox[sessionId]?.blocked)
      acks.push({revision:report.body.revision,result:'rejected',http})
      return
    }
    const ack=acks.at(-1)
    check(!api.data.outbox[sessionId]&&ack?.revision===report.body.revision&&ack.result==='accepted')
  }
  const heats=[]
  for(const i of plan.keys()){
    if(series){
      series.start(ids)
      report.open(i)
      await send()
    }
    heats.push(await play(players,series,report,i,send))
  }
  step='totals'
  const points=report.body.players.map(p=>p.totalPoints)
  check(report.body.status==='completed'&&points.join()===(series?'15,9':'5,3'))
  check(acks.length===(series?6:2))
  step='replay'
  const replay=await postDashboard(report.body,token).catch(e=>{
    if(expect422&&e.status===422)return {result:'rejected'}
    throw e
  })
  if(expect422)check(http===422&&replay.result==='rejected')
  else check(replay.sessionId===sessionId&&replay.result==='duplicate'&&replay.storedRevision===report.body.revision)
  console.log(JSON.stringify({mode,sessionId,plan,heats,points,acks,replay:replay.result,
    seconds:report.body.rounds.map(r=>r.durationSeconds)}))
}
main().catch(()=>{
  console.error(JSON.stringify({failed:step,http}))
  process.exitCode=1
})
