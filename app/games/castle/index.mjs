import {advanceReport} from '../../presentation.mjs'
import {standings} from '../../public/castle/results.js'
import {Battle} from './battle.mjs'
import {showDuration} from '../../public/reveal.js'
import {defaults,valid,heroes,botLevels,defaultBotLevel} from '../../public/castle/rules.js'

export function createGame({broadcastView,beforeStart,onStart,onResult,onAbort,host,onChange}){
 const peers=new Map(), seats=[], config={...defaults}
 let closed=false
 let battle,botNo=0,round=0,reveal
 const phase=()=>!battle?'setup':battle.winners?'finished':'running'
 const seat=id=>seats.find(s=>s.id===id)
 const send=(ws,data)=>{if(ws.readyState===1&&ws.bufferedAmount<131072)ws.send(typeof data==='string'?data:JSON.stringify(data))}
 function viewerRoom(){
  return {type:'room',watch:true,id:seats[0]?.id,host:false,phase:phase(),config,seats}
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
 function publish(){
  if(battle.report&&!reveal){
   const places=[],participants=[]
   const ranks=new Map(standings(battle.report).map(row=>[row.key,row.rank]))
   for(const p of battle.report.players){
    const s=seats.find(s=>!s.bot&&s.slot===p.slot)
    if(!s)continue
    participants.push(s.id)
    ;(places[ranks.get(p.key)-1]??=[]).push(s.id)
   }
   if(battle.report.early)onAbort?.()
   else onResult?.({places,dnfIds:participants.filter(id=>!peers.has(id)),participants})
   reveal={start:performance.now(),step:0,unlock:0}
   announce()
  }
  for(const t of battle.teams){
   const json=JSON.stringify({type:'state',...battle.snapshot(t)})
   if(t.heroes.some(h=>h.id===seats[0].id))broadcastView?.(json)
   for(const h of t.heroes)if(peers.has(h.id))send(peers.get(h.id),json)
   t.fx=[]
  }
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
  if(admin&&m.type==='reset'){
   onAbort?.();battle=null;reveal=null
   for(const a of [...seats])if(!a.bot&&!peers.has(a.id))seats.splice(seats.indexOf(a),1)
  }else if(battle){
   if(reveal)return advance(admin,m)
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
   else if(m.type==='set'&&typeof m.key==='string'&&valid(m.key,m.value))config[m.key]=m.value
   else if(m.type==='bot'&&seats.length<12)add('bot'+(++botNo),'KI '+botNo,true)
   else if(m.type==='remove'&&a?.bot)seats.splice(seats.indexOf(a),1)
   else if(m.type==='start'){
    if(config.mode&&new Set(seats.map(p=>config.mode===1?p.slot:p.team)).size<2)return error('Zwei Parteien erforderlich. Füge eine KI hinzu oder ändere die Teams.')
    battle=new Battle(config,seats);round++
    onStart?.(seats.filter(s=>!s.bot).map(s=>s.id))
   }else return
  }
  announce()
 }
 const timer=setInterval(()=>{
  if(!battle||battle.winners)return
  battle.step()
  publish()
 },100)
 return {
  status:()=>({count:seats.length,max:12,phase:phase(),names:seats.map(s=>s.name),playerIds:seats.map(s=>s.id)}),
  watch(ws){
   send(ws,viewerRoom())
   if(battle)send(ws,{type:'state',...battle.snapshot(battle.team(seats[0].id))})
   if(reveal)send(ws,reportFrame())
  },
  connect(ws,u){
   if(!seat(u.id)){
    if(battle||seats.length>=12)return ws.close(4001,'Kein Platz')
    add(u.id,u.name)
   }
   peers.set(u.id,ws)
   ws.on('message',raw=>{
    if(peers.get(u.id)!==ws)return
    let m
    try{m=JSON.parse(raw)}catch{return}
    if(u.id===host.id&&m?.type==='start'&&beforeStart)return beforeStart(ws,()=>handle(u.id,m,ws))
    handle(u.id,m,ws)
   })
   ws.on('close',()=>{
    if(peers.get(u.id)!==ws)return
    peers.delete(u.id)
    const s=seat(u.id)
    if(s&&!battle&&!u.host)setTimeout(()=>{
     if(!closed&&!battle&&!peers.has(u.id)&&seat(u.id)===s){seats.splice(seats.indexOf(s),1);announce()}
    },16000).unref()
   })
   announce()
   if(battle)send(ws,{type:'state',...battle.snapshot(battle.team(u.id))})
   if(reveal)send(ws,reportFrame())
  },
  leave(u){
   const s=seat(u.id)
   if(!battle&&s&&!u.host){seats.splice(seats.indexOf(s),1);announce()}
  },
  updateUser(u){
   const s=seat(u.id)
   if(!s)return
   s.name=u.name
   if(battle)battle.team(u.id).heroes.find(h=>h.id===u.id).name=u.name
   announce()
  },
  close(){closed=true;clearInterval(timer);peers.clear()}
 }
}
