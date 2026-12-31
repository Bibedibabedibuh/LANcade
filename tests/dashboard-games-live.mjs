// Opt in only with isolated LANdash test tables and synthetic credentials.
// stdin JSON: {testKey,token,eventId,mode,profileTokens:[a,b]}. No local store.
// Synthetic placements exercise the actual exporter, not the game simulations.
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import {Dashboard,postDashboard} from '../app/dashboard.mjs'
import {PartySeries} from '../app/series.mjs'

let step='input',http=null
const check=ok=>{if(!ok)throw Error()}
async function main(){
  let input=''
  for await(const chunk of process.stdin){input+=chunk;check(input.length<4096)}
  const {testKey,token,eventId,mode,profileTokens}=JSON.parse(input)
  check(typeof testKey==='string'&&/^[a-zA-Z0-9._-]{32,128}$/.test(testKey))
  check(typeof token==='string'&&/^[a-f0-9]{32}\.[a-f0-9]{64}$/.test(token))
  check(Number.isSafeInteger(eventId)&&['single','party'].includes(mode))
  check(Array.isArray(profileTokens)&&profileTokens.length===2&&new Set(profileTokens).size===2)
  check(profileTokens.every(t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t)))
  const schema=JSON.parse(readFileSync(new URL('../docs/landashboard/session-v1.schema.json',import.meta.url)))
  const party=mode==='party'
  const games=party?schema.allOf.find(rule=>rule.if?.properties?.mode?.const==='single').else.properties.rounds.items.properties.gameId.enum
    :schema.$defs.round.properties.gameId.enum
  check(games.length===(party?23:25)&&new Set(games).size===games.length)
  const players=profileTokens.map((_,i)=>({id:randomUUID(),device:randomUUID(),
    name:'Test '+(i+1),host:i===0,priority:i}))
  const ids=players.map(p=>p.id),sessions=[]
  const dispatch=globalThis.fetch
  let verified=false,report,plan,accepted=0
  globalThis.fetch=async (url,options)=>{
    check(url==='https://landash.dg-media.com/?api&lancade=1'&&options.method==='POST'&&options.redirect==='error')
    const data=JSON.parse(options.body),bearer=options.headers.Authorization
    if(data.action==='profile'){
      check(verified&&profileTokens.some(t=>bearer==='Bearer '+t))
    }else{
      check(bearer==='Bearer '+token)
      if(data.action!=='status'){
        check(verified&&report&&data.sessionId===report.body.sessionId&&data.mode===mode&&data.grantId===null)
        check(data.rounds.length===plan.length&&data.rounds.every((r,i)=>r.gameId===plan[i]))
        check(data.players.length===2&&data.players.every((p,i)=>p.playerId===ids[i]&&
          p.profileId===players[i].dashboardProfile.profileId))
      }
    }
    http=null
    const res=await dispatch(url,{...options,headers:{...options.headers,'X-LANcade-Test':testKey}})
    http=res.status
    return res
  }
  const api=new Dashboard({store:{load(){},save(){}},users:()=>players,request:async(data,key)=>{
    const reply=await postDashboard(data,key)
    if(data.action==='status'){
      verified=reply.eventId===eventId&&reply.grant===null
      check(verified)
    }
    if(data.sessionId){
      check(reply.result==='accepted'&&reply.storedRevision===data.revision&&reply.sessionId===data.sessionId)
      accepted++
    }
    return reply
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
  async function send(){
    step=report.round.gameId+'-'+report.body.revision
    const before=accepted
    await api.flush()
    check(accepted===before+1&&!api.data.outbox[report.body.sessionId])
  }
  for(const list of party?[games]:games.map(id=>[id])){
    plan=list
    step='preflight'
    verified=false
    const ticket=await api.prepare()
    check(verified&&ticket?.event.eventId===eventId&&ticket.grant===null)
    const series=party?new PartySeries(plan,new Set(games),ids[0]):null
    if(series)for(const p of players)series.choose(p,p.priority)
    report=api.begin(plan,players,ticket,series?.id)
    for(const i of plan.keys()){
      if(series){
        series.start()
        report.open(i)
        await send()
      }
      report.start(i,0,ids)
      await send()
      await wait(1100)
      const result={participants:ids,places:ids.map(id=>[id])}
      if(series)check(series.finish(result))
      report.finish(result,series?.history.at(-1).awards)
      series?.settle()
      await send()
    }
    const {sessionId,revision,players:rows,status}=report.body
    const points=rows.map(p=>p.totalPoints)
    check(status==='completed'&&points.join()===[5,3].map(p=>p*(party?games.length+1:1)).join())
    step='replay'
    const replay=await postDashboard(report.body,token)
    check(replay.sessionId===sessionId&&replay.result==='duplicate'&&replay.storedRevision===revision)
    sessions.push({sessionId,plan,revision,points,replay:replay.result})
  }
  check(accepted===games.length*(party?3:2))
  console.log(JSON.stringify({mode,accepted,sessions}))
}
main().catch(()=>{
  console.error(JSON.stringify({failed:step,http}))
  process.exitCode=1
})
