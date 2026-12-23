import {advanceReport} from '../../presentation.mjs'
import {standings} from '../../public/castle/results.js'
import {Battle} from './battle.mjs'
import {showDuration} from '../../public/reveal.js'
import {defaults,valid,heroes,botLevels,defaultBotLevel,mapLand} from '../../public/castle/rules.js'

export function createGame({broadcastView,beforeStart,onStart,onResult,onAbort,host,onChange}){
 const peers=new Map(), seats=[], config={...defaults}
 const audience=new Set(),views=new Map()
 let closed=false
 let customLand=false
 let battle,botNo=0,round=0,reveal,ending
 const phase=()=>!battle?'setup':reveal?'finished':'running'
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
  broadcastView?.(()=>JSON.stringify(viewerRoom()))
  for(const [id,ws] of peers)send(ws,{type:'room',id,host:host.id===id,phase:phase(),config,seats})
  onChange()
 }
 function add(id,name,bot=false){
  const slot=Array.from({length:12},(_,i)=>i).find(i=>!seats.some(s=>s.slot===i))
  if(slot!==undefined)seats.push({id,name,slot,k:slot%heroes.length,team:slot%2+1,bot,botLevel:bot?defaultBotLevel:undefined})
 }
 function reportFrame(){
  const {start,step,unlock}=reveal
  return {type:'report',round,step,unlock,elapsed:performance.now()-start,...battle.report}
 }
 function advance(admin,m){
  if(!advanceReport(reveal,m,{duration:showDuration(battle.report.entries.length),
    awards:battle.report.awards.length,round,host:admin,participant:true}))return
  const json=JSON.stringify(reportFrame())
  broadcastView?.(json)
  for(const ws of peers.values())send(ws,json)
 }
 function requestDecision(){
  ending.ready=true
  const json=JSON.stringify({type:'decision',round})
  broadcastView?.(json)
  for(const ws of peers.values())send(ws,json)
 }
 function changeView(ws,m,id){
  if(!battle||battle.report||!Number.isInteger(m.slot))return
  const target=seats.find(s=>s.slot===m.slot)
  if(!target)return
  if(target.id===id)views.delete(ws)
  else views.set(ws,target.id)
 }
 function publish(){
  if(battle.report&&!reveal&&!ending){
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
    reveal={start:performance.now(),step:0,unlock:0}
    announce()
   }else{
    ending={result:{places,dnfIds:participants.filter(id=>!peers.has(id)),participants},
     ready:false,timer:setTimeout(requestDecision,5000)}
   }
  }
  // One filtered team snapshot per perspective, including that team's fog.
  const frames=new Map()
  function sendView(ws,id){
   const view=views.get(ws),team=battle.team(view??id)
   const key=view??team
   if(!frames.has(key))frames.set(key,JSON.stringify({type:'state',view,...battle.snapshot(team)}))
   // The pause frame is the last one before the timer stops publishing.
   send(ws,frames.get(key),!!battle.pausedBy)
  }
  for(const [id,ws] of peers)sendView(ws,id)
  for(const ws of audience)sendView(ws,host.id)
  for(const t of battle.teams)t.fx=[]
  if(reveal){
   const json=JSON.stringify(reportFrame())
   broadcastView?.(json)
   for(const ws of peers.values())send(ws,json)
  }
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
    reveal={start:performance.now(),step:0,unlock:0}
    onResult?.(result)
    announce()
    publish()
    return
   }
  }else if(m.type==='discard'||m.type==='showReport')return
  if(admin&&(m.type==='reset'||m.type==='discard')){
   if(!reveal)onAbort?.()
   views.clear();battle=null;reveal=null
   for(const a of [...seats])if(!a.bot&&!peers.has(a.id))seats.splice(seats.indexOf(a),1)
  }else if(battle){
   if(reveal)return advance(admin,m)
   // Separate pause and resume commands make simultaneous clicks idempotent.
   // Only seated players reach this handler, even while viewing a rival.
   if(m.type==='pause'||m.type==='resume'){
    if(battle.winners||!!battle.pausedBy===(m.type==='pause'))return
    battle.pausedBy=m.type==='pause'?s.name||'Spieler '+(s.slot+1):null
    publish()
    return
   }
   if(battle.pausedBy)return
   if(m.type==='view')return changeView(ws,m,id)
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
    if(m.key==='land')customLand=true
    if(m.key==='layout'&&!customLand)config.land=mapLand(m.value)
    config[m.key]=m.value
   }
   else if(m.type==='bot'&&seats.length<12){
    do { add('bot'+(++botNo),'Bot '+botNo,true) } while(m.fill===true&&seats.length<12)
   }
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
  battle.step()
  publish()
 },100)
 return {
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
   if(battle)send(ws,{type:'state',...battle.snapshot(battle.team(host.id))})
   if(reveal)send(ws,reportFrame())
   if(ending?.ready)send(ws,{type:'decision',round})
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
   if(battle)send(ws,{type:'state',...battle.snapshot(battle.team(u.id))})
   if(reveal)send(ws,reportFrame())
   if(ending?.ready)send(ws,{type:'decision',round})
  },
  leaderChanged:announce,
  leave(u){
   const s=seat(u.id)
   if(!battle&&s&&u.id!==host.id){seats.splice(seats.indexOf(s),1);announce()}
  },
  updateUser(u){
   if(syncName(u))announce()
  },
  close(){closed=true;clearInterval(timer);clearTimeout(ending?.timer);peers.clear();views.clear();audience.clear()}
 }
}
