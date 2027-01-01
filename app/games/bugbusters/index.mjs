import {createBotNames} from '../../bot-names.mjs'
import {Presentation} from '../../presentation.mjs'
import {defaults,choices,closingMs} from '../../public/bugbusters/rules.js'
import {Match} from './match.mjs'
import {localTrace} from './input-trace.mjs'
import {Series} from './series.mjs'

export function createGame({host,session,beforeStart,onStart,onChange,onAbort,onResult,broadcastView}){
 const options={...defaults},clients=new Map(),bots=[],show=new Presentation(session)
 const botName = createBotNames(() => clients.values(), () => bots)
 const trace=localTrace()
 let match,series,round=0,closed=false,previous=0,carry=0,frame=0,resumeAt=0
 const seats=()=>[...clients.values()].sort((a,b)=>Number(b.id===host.id)-Number(a.id===host.id)).concat(bots).slice(0,12)
 const find=id=>match?.players.find(p=>p.id===id)
 function trim(){
  bots.splice(Math.max(0,12-clients.size-Number(!clients.has(host.id))))
 }
 function snapshot(){
  const state=match?.view()??{phase:'waiting',players:seats().map(({id,name,level})=>({id,name,level}))}
  if(series)series.decorate(state,resumeAt?Math.max(1,Math.ceil(resumeAt-performance.now())):0)
  return {...state,options,session,report:show.snapshot()}
 }
 function publish(change=false){
  if(closed)return
  const view=snapshot()
  const data=JSON.stringify(view)
  for(const c of clients.values()){
   const {ws,id}=c
   if(ws.readyState!==1)continue
   c.pending=ws.bufferedAmount>65536
   if(c.pending)continue
   const p=match?.phase==='running'?find(id):null
   if(p?.replies||p?.queue.length){
    const replies=match.takeReplies(p)
    if(replies.length){ws.send(JSON.stringify({...view,replies}));continue}
   }
   ws.send(data)
  }
  broadcastView?.(data)
  if(change)onChange?.()
 }
 function command(c,m){
  const leader=c.id===host.id,p=find(c.id)
  if(show.handle(m,leader,!!p&&!p.quit))return
  if(m.type==='input'){
   match?.input(p,m)
   return
  }
  if(m.type==='speed'){
   if(leader&&match?.botsOnly&&m.round===match.round&&[1,8].includes(m.speed)){
    match.rate=m.speed;publish()
   }
   return
  }
  if(!leader||match&&(!show.done||session))return
  if(m.type==='start'){
   const roster=seats()
   if(!roster.length||options.mode!=='sprint'&&roster.length<2)return
   show.stop()
   match=new Match(roster,options,++round,options.repeat?(series?.seed??match?.seed):undefined)
   series=options.wins>1?new Series(match):null
   match.trace=trace
   previous=performance.now();carry=frame=0
   onStart?.([...clients.keys()],3000)
  }else if(m.type==='lobby'&&match){
   onAbort?.();return returnToLobby()
  }else if(match)return
  else if(m.type==='set'&&Object.hasOwn(choices,m.key)&&choices[m.key].includes(m.value)){
   options[m.key]=m.value
   if(options.mode==='rush'&&!options.seconds)options.seconds=120
  }
  else if(m.type==='bot'){
   if(m.action==='remove'){
     const i=m.id===undefined?bots.length-1:bots.findIndex(b=>b.id===m.id)
     if(i<0)return
     bots.splice(i,1)
   }
   else if(m.action==='clear')bots.length=0
   else if(['add','fill'].includes(m.action)&&[0,1,2].includes(m.level)){
    const max=m.action==='fill'?12:Math.min(12,seats().length+1)
    while(seats().length<max){
     let i=0
     while(bots.some(b=>b.id==='bugbot'+i))i++
     bots.push({id:'bugbot'+i,get name(){return botName(this.id)},level:bots.at(-1)?.level??m.level})
    }
   }else if(m.action==='level'&&[0,1,2].includes(m.level)){
    const b=bots.find(b=>b.id===m.id)
    if(b)b.level=m.level
   }else return
  }else return
  publish(true)
 }
 function present(){
  show.begin(match.players.length,match.awards,publish,closingMs,{round:match.round})
  const humans=match.players.filter(p=>p.level==null)
  onResult?.({participants:humans.map(p=>p.id),places:match.places,dnfIds:humans.filter(p=>p.quit).map(p=>p.id),presentationDone:show.finished})
  publish(true)
 }
 const timer=setInterval(()=>{
  if(resumeAt){
   if(performance.now()<resumeAt)return
   resumeAt=0
   // A player may have left during the intermission.
   if(series.finishIfDecided(match))return present()
   match=series.next(match)
   round=match.round
   previous=performance.now();carry=frame=0
   publish();return
  }
  if(match?.phase!=='running'){
   // Idle lobbies and podiums have no periodic snapshots. Catch up only
   // the affected socket, with the current presentation clock.
   let data
   for(const c of clients.values())if(c.pending&&c.ws.readyState===1&&c.ws.bufferedAmount<=65536){
    c.ws.send(data??=JSON.stringify(snapshot()))
    c.pending=false
   }
   return
  }
  const now=performance.now(),delta=Math.min(500,now-previous)
  previous=now;carry+=delta;frame+=delta
  for(const p of match.players)if(p.level==null&&!clients.has(p.id)&&(series||p.outAt==null&&(!p.finished||options.mode==='swap'))&&(p.offline+=delta)>=15000)p.quit=true
  // Keep the 10 ms simulation steps. Network, reconnect and podium use real time.
  while(carry>=10/match.rate){
   carry-=10/match.rate;match.step()
   if(match.phase==='finished'){
    trace?.flush()
    if(series&&!series.settle(match)){
     resumeAt=performance.now()+closingMs
     publish();return
    }
    return present()
   }
  }
  if(frame>=50){frame%=50;publish()}
 },20)
 function remove(id,quit){
  clients.delete(id)
  const p=find(id)
  if(p){
   match.discardInputs(p,quit?'left':'disconnect')
   p.replies=undefined
   if(quit&&(resumeAt||match.phase==='running'&&(series||p.outAt==null&&(!p.finished||options.mode==='swap'))))p.quit=true
  }
  publish(true)
 }
 function returnToLobby(){
  show.stop();resumeAt=0;match=null;series=null;trim()
  publish(true)
 }
 return {returnToLobby,
   debugState:()=>match,
  presentationDone:show.finished,leaderChanged:()=>publish(true),
  connect(ws,user){
   const c={id:user.id,name:user.name,ws}
   clients.set(c.id,c)
   if(!match)trim()
   const p=find(c.id)
   if(p)p.offline=0
   ws.send(JSON.stringify({you:c.id}))
   ws.on('message',raw=>{
    if(closed||clients.get(c.id)!==c)return
    let m
    try{m=JSON.parse(raw)}catch{return}
    if(!m||typeof m!=='object')return
    if(m.type==='start'&&c.id===host.id&&beforeStart)return beforeStart(ws,()=>command(c,m))
    command(c,m)
   })
   ws.on('close',()=>{if(!closed&&clients.get(c.id)===c)remove(c.id,false)})
   publish(true)
  },
  watch(ws,user){ws.send(JSON.stringify({you:user.id}));publish()},
  leave(user){remove(user.id,true)},
  updateUser(user){
   for(const p of [clients.get(user.id),find(user.id)])if(p)p.name=user.name
   publish(true)
  },
  status(){
   const list=match?.players??seats(),people=list.filter(p=>p.level==null)
   return {phase:resumeAt?'running':match?.phase??'waiting',count:list.length,max:12,names:people.map(p=>p.name),
    playerIds:people.map(p=>p.id),spectate:true,replaceable:!match&&bots.length>0}
  },
  close(){
   closed=true;clearInterval(timer);show.stop();clients.clear()
   if(trace&&match)for(const p of match.players)match.discardInputs(p,'closed')
   trace?.flush()
  }
 }
}
