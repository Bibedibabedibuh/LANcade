import {createBotNames} from '../../bot-names.mjs'
import {tempos,lastFlag} from '../../public/castle/rules.js'
import {Presentation} from '../../presentation.mjs'
import {standings} from '../../public/castle/results.js'
import {Battle} from './battle.mjs'
import {defaults,valid,heroes,botLevels,defaultBotLevel,mapLand} from '../../public/castle/rules.js'

export function createGame({broadcastView,beforeStart,onStart,onResult,onAbort,host,onChange}){
 const peers=new Map(), seats=[], config={...defaults}
 const botName=createBotNames(()=>seats.filter(s=>!s.bot),()=>seats)
 const audience=new Set(),views=new Map(),lastCommand=new WeakMap()
 const podium=new Presentation()
 let closed=false
 let customLand=false
 let battle,botNo=0,round=0,ending
 const phase=()=>!battle?'setup':podium.active?'finished':'running'
 const seat=id=>seats.find(s=>s.id===id)
 function syncName(u){
  const s=seat(u.id)
  if(!s||!u.name||s.name===u.name)return false
  s.name=u.name
  if(battle)battle.team(u.id).heroes.find(h=>h.id===u.id).name=u.name
  return true
 }
 const send=(ws,data,force=false)=>{if(ws.readyState===1&&(force||ws.bufferedAmount<131072))ws.send(typeof data==='string'?data:JSON.stringify(data))}
 function viewerRoom(){
  return {type:'room',watch:true,id:host.id,host:false,phase:phase(),config,seats}
 }
 function announce(){
  if(!battle)for(const s of seats)if(s.bot)s.name=botName(s.id)
  broadcastView?.(()=>JSON.stringify(viewerRoom()))
  for(const [id,ws] of peers)send(ws,{type:'room',id,host:host.id===id,phase:phase(),config,seats},true)
  onChange()
 }
 function add(id,name,bot=false){
  const slot=Array.from({length:12},(_,i)=>i).find(i=>!seats.some(s=>s.slot===i))
  if(slot===undefined)return
  const previous=bot?seats.findLast(s=>s.bot):undefined
  const team=previous&&config.mode===2?previous.team:slot%2+1
  seats.push({id,name,slot,k:previous?.k??slot%heroes.length,team,bot,botLevel:bot?(previous?.botLevel??defaultBotLevel):undefined})
 }
 function reportFrame(id){
  const rescues=id==null?[]:battle.team(id).calls.forPlayer(seat(id).slot)
  return {type:'report',...battle.report,...podium.snapshot(),rescues}
 }
 function publishReport(){
  const json=JSON.stringify(reportFrame())
  broadcastView?.(json)
  for(const [id,ws] of peers)send(ws,reportFrame(id),true)
 }
 function beginReport(){
  podium.begin(battle.report.entries.length,battle.report.awards,publishReport,0,{round})
  announce()
 }
 function requestDecision(){
  ending.ready=true
  const json=JSON.stringify({type:'decision',round})
  broadcastView?.(json)
  for(const ws of peers.values())send(ws,json,true)
 }
 function changeView(ws,m,id){
  if(!battle||battle.report||!Number.isInteger(m.slot))return
  const target=seats.find(s=>s.slot===m.slot)
  if(!target)return
  if(target.id===id)views.delete(ws)
  else views.set(ws,target.id)
 }
 function publish(){
  if(battle.report&&!podium.active&&!ending){
   views.clear()
   // Freeze participation at the final tick, even if a player reconnects later.
   const places=[],participants=[]
   const ranks=new Map(standings(battle.report).map(row=>[row.key,row.rank]))
   for(const p of battle.report.players){
    const s=seats.find(s=>!s.bot&&s.slot===p.slot)
    if(!s)continue
    participants.push(s.id)
    ;(places[ranks.get(p.key)-1]??=[]).push(s.id)
   }
   if(battle.report.early){
    onAbort?.()
    beginReport()
   }else{
    ending={result:{places,dnfIds:participants.filter(id=>!peers.has(id)),participants},
     ready:false,timer:setTimeout(requestDecision,5000)}
   }
  }
  // One filtered team snapshot per perspective, including that team's fog.
  const frames=new Map()
  function sendView(ws,id){
   const view=views.get(ws),team=battle.team(view??id)
   const own=view==null&&!audience.has(ws)
   const key=own?team:view??null
   if(!frames.has(key))frames.set(key,JSON.stringify({type:'state',round,view,...battle.snapshot(team,own)}))
   // Paused and final frames have no periodic successor to recover from a skip.
   send(ws,frames.get(key),!!battle.pausedBy||!!battle.winners)
  }
  for(const [id,ws] of peers)sendView(ws,id)
  for(const ws of audience)sendView(ws,host.id)
  for(const t of battle.teams)t.fx=[]
  if(podium.active)publishReport()
 }
 function handle(id,m,ws){
  const s=seat(id),admin=id===host.id
  if(!s||!m||typeof m!=='object')return
  const error=message=>send(ws,{type:'error',message})
  if(ending){
   if(!admin||!ending.ready||m.round!==round||!['showReport','discard'].includes(m.type))return
   const {result}=ending
   ending=null
   if(m.type==='showReport'){
    beginReport()
    onResult?.(result)
    publish()
    return
   }
  }else if(m.type==='discard'||m.type==='showReport')return
  if(admin&&(m.type==='reset'||m.type==='discard')){
   if(!podium.active)onAbort?.()
   return returnToLobby()
  }else if(battle){
   if(podium.active)return podium.handle(m,admin,!s.bot)
   // Separate pause and resume commands make simultaneous clicks idempotent.
   // Only seated players reach this handler, even while viewing a rival.
   if(m.type==='pause'||m.type==='resume'){
    if(battle.winners||!!battle.pausedBy===(m.type==='pause'))return
    battle.pausedBy=m.type==='pause'?s.name||'Spieler '+(s.slot+1):null
    publish()
    return
   }
   if(m.type==='tempo'){
    if(admin&&tempos.includes(m.value))battle.tempo=m.value
    return
   }
   if(m.type==='view'&&battle.pausedBy&&m.slot===s.slot){views.delete(ws);publish();return}
   // Only the issuing socket gets feedback. The simulation snapshots stay
   // shared per team and reconnecting never replays old acknowledgements.
   if(m.seq!=null&&['move','patrol','follow','attack','revive','cast','stop','build'].includes(m.type)){
    // WebSocket preserves order. A gap is valid, a replay is not a new order.
    if(!Number.isSafeInteger(m.seq)||m.seq<=0||m.round!=null&&m.round!==round)return
    const last=lastCommand.get(ws)
    if(last?.round===round&&m.seq<=last.seq)return
    const seq=m.seq
    lastCommand.set(ws,{round,seq})
    const reply=(status,message,position)=>{
     if(peers.get(id)===ws)send(ws,{type:'receipt',round,seq,status,message,position,tick:m.trace===true?battle.tick:undefined},true)
    }
    const team=battle.team(id),hero=team?.heroes.find(a=>a.id===id)
    if(battle.pausedBy||views.has(ws)||!hero||!team.hp||battle.winners)
     return reply('failed',battle.pausedBy?'Spiel pausiert':'Befehl nicht verfügbar')
    const count=hero.orders.length,casts=hero.record.casts
    const reason=battle.command(id,m,reply)
    if(reason)return reply('failed',reason)
    if(hero.orders.length>count)return reply('queued',undefined,hero.orders.length)
    reply(m.type==='cast'?(hero.record.casts===casts?'approach':'cast'):'accepted')
    return
   }
   if(battle.pausedBy)return
   if(m.type==='view')return changeView(ws,m,id)
   if(m.type==='champion'&&m.targetSlot!=null){
    const target=seats.find(a=>a.slot===m.targetSlot)
    if(!target||target.id!==views.get(ws))return
    const reason=battle.command(id,m)
    views.delete(ws)
    if(reason)error(reason)
    return
   }
   if(views.has(ws))return
   if(admin&&m.type==='finish'){battle.finish(true);publish();return}
   const reason=battle.command(id,m)
   if(reason)error(reason)
   return
  }else{
   const a=seat(m.id)
   if(m.type==='choose'&&a&&(a===s||admin&&a.bot)&&Number.isInteger(m.k)&&heroes[m.k])a.k=m.k
   else if(!admin)return
   else if(m.type==='botLevel'&&a?.bot&&Number.isInteger(m.level)&&m.level>=0&&m.level<botLevels.length)a.botLevel=m.level
   else if(m.type==='team'&&a&&Number.isInteger(m.team)&&m.team>=1&&m.team<=12)a.team=m.team
   else if(m.type==='set'&&typeof m.key==='string'&&valid(m.key,m.value)){
    if(m.key==='waves'&&m.value===lastFlag&&!config.mode)return error('Letzte Fahne benötigt mindestens zwei Parteien.')
    if(m.key==='mode'&&!m.value&&config.waves===lastFlag)config.waves=0
    if(m.key==='land')customLand=true
    if(m.key==='layout'&&!customLand)config.land=mapLand(m.value)
    config[m.key]=m.value
   }
   else if(m.type==='bot'&&seats.length<12){
    do { add('bot'+(++botNo),botName('bot'+botNo),true) } while(m.fill===true&&seats.length<12)
   }
   else if(m.type==='clearBots'){for(let i=seats.length-1;i>=0;i--)if(seats[i].bot)seats.splice(i,1)}
   else if(m.type==='remove'&&a?.bot)seats.splice(seats.indexOf(a),1)
   else if(m.type==='start'){
    if(config.mode&&new Set(seats.map(p=>config.mode===1?p.slot:p.team)).size<2)return error('Zwei Parteien erforderlich. Füge einen Bot hinzu oder ändere die Teams.')
    battle=new Battle(config,seats);round++
    onStart?.(seats.filter(s=>!s.bot).map(s=>s.id))
   }else return
  }
  announce()
 }
 const timer=setInterval(()=>{
  if(!battle||battle.winners||battle.pausedBy)return
  // Keep the 100 ms wire cadence and the fixed simulation step.
  const steps=battle.tempo??1
  if(steps===1)battle.step()
  else{
   const frames=battle.teams.map(()=>[])
   for(let i=0;i<steps&&!battle.winners;i++){
    battle.step()
    battle.teams.forEach((t,j)=>frames[j].push(...(t.numbers??[])))
   }
   battle.teams.forEach((t,j)=>{t.numbers=frames[j]})
  }
  publish()
 },100)
 function returnToLobby(){
  clearTimeout(ending?.timer);ending=null
  views.clear();battle=null;podium.stop()
  for(const a of [...seats])if(!a.bot&&!peers.has(a.id))seats.splice(seats.indexOf(a),1)
  announce()
 }
 return {returnToLobby,
  debugState:()=>battle,
  status:()=>({count:seats.length,max:12,phase:phase(),names:seats.map(s=>s.name),
   playerIds:seats.filter(s=>!s.bot).map(s=>s.id),replaceable:!battle&&seats.some(s=>s.bot),
   needsBot:!battle&&!!config.mode&&seats.length<2}),
  watch(ws){
   audience.add(ws)
   ws.on('message',raw=>{
    let m
    try{m=JSON.parse(raw)}catch{return}
    if(m?.type==='view')changeView(ws,m,host.id)
   })
   ws.on('close',()=>{audience.delete(ws);views.delete(ws)})
   send(ws,viewerRoom())
   if(battle)send(ws,{type:'state',round,...battle.snapshot(battle.team(host.id),false)})
   if(podium.active)send(ws,reportFrame(),true)
   if(ending?.ready)send(ws,{type:'decision',round},true)
  },
  connect(ws,u){
   if(!seat(u.id)){
    if(!battle&&seats.length>=12){
     const index=seats.findLastIndex(s=>s.bot)
     if(index>=0)seats.splice(index,1)
    }
    if(battle||seats.length>=12)return ws.close(4001,'Kein Platz')
    add(u.id,u.name)
   }else syncName(u)
   peers.set(u.id,ws)
   ws.on('message',raw=>{
    if(peers.get(u.id)!==ws)return
    let m
    try{m=JSON.parse(raw)}catch{return}
    if(u.id===host.id&&m?.type==='start'&&beforeStart)return beforeStart(ws,()=>handle(u.id,m,ws))
    handle(u.id,m,ws)
   })
   ws.on('close',()=>{
    views.delete(ws)
    if(peers.get(u.id)!==ws)return
    peers.delete(u.id)
    const s=seat(u.id)
    if(s&&!battle&&u.id!==host.id)setTimeout(()=>{
     if(!closed&&!battle&&!peers.has(u.id)&&seat(u.id)===s){seats.splice(seats.indexOf(s),1);announce()}
    },16000).unref()
   })
   announce()
   if(battle)send(ws,{type:'state',round,...battle.snapshot(battle.team(u.id))})
   if(podium.active)send(ws,reportFrame(u.id),true)
   if(ending?.ready)send(ws,{type:'decision',round},true)
  },
  leaderChanged(){
   announce()
   if(podium.active)publishReport()
   if(ending?.ready)requestDecision()
  },
  leave(u){
   const s=seat(u.id)
   if(!battle&&s&&u.id!==host.id){seats.splice(seats.indexOf(s),1);announce()}
  },
  updateUser(u){
   if(syncName(u))announce()
  },
  close(){closed=true;podium.stop();clearInterval(timer);clearTimeout(ending?.timer);peers.clear();views.clear();audience.clear()}
 }
}
