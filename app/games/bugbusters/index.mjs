import {Presentation} from '../../presentation.mjs'
import {defaults,choices} from '../../public/bugbusters/rules.js'
import {Match} from './match.mjs'

export function createGame({host,session,hasDashboardEvent=()=>false,beforeStart,onStart,onChange,onAbort,onResult,broadcastView}){
 const options={...defaults},clients=new Map(),bots=[],show=new Presentation(session)
 let match,round=0,closed=false,previous=0,carry=0,frame=0
 const assisted=new Set()
 const canAssist=()=>!session&&!hasDashboardEvent()&&options.split
 const seats=()=>[...clients.values()].sort((a,b)=>Number(b.id===host.id)-Number(a.id===host.id)).concat(bots).slice(0,12)
 const find=id=>match?.players.find(p=>p.id===id)
 function trim(){
  bots.splice(Math.max(0,12-clients.size-Number(!clients.has(host.id))))
 }
 function publish(change=false){
  if(closed)return
  const state=match?.view()??{phase:'waiting',players:seats().map(({id,name,level})=>({id,name,level,bonus:canAssist()&&assisted.has(id)}))}
  const data=JSON.stringify({...state,options,session,canAssist:canAssist(),report:show.snapshot()})
  for(const {ws} of clients.values())if(ws.readyState===1&&!(ws.bufferedAmount>65536))ws.send(data)
  broadcastView?.(data)
  if(change)onChange?.()
 }
 function command(c,m){
  const leader=c.id===host.id,p=find(c.id)
  if(show.handle(m,leader,!!p&&!p.quit))return
  if(m.type==='input'){
   if(match?.phase==='running')match.input(p,m)
   return
  }
  if(!leader||match&&(!show.done||session))return
  if(m.type==='start'){
   const roster=seats().map(p=>({...p,bonus:canAssist()&&assisted.has(p.id)}))
   if(!roster.length||options.mode!=='sprint'&&roster.length<2)return
   show.stop()
   match=new Match(roster,options,++round,options.repeat?match?.seed:undefined)
   previous=performance.now();carry=frame=0
   onStart?.([...clients.keys()],3000)
  }else if(m.type==='lobby'&&match){
   show.stop();match=null;trim();onAbort?.()
  }else if(match)return
  else if(m.type==='set'&&Object.hasOwn(choices,m.key)&&choices[m.key].includes(m.value)){
   options[m.key]=m.value
   if(options.mode==='rush'&&!options.seconds)options.seconds=120
  }
  else if(m.type==='assist'&&canAssist()&&clients.has(m.id)&&typeof m.value==='boolean'){
   if(m.value)assisted.add(m.id)
   else assisted.delete(m.id)
  }else if(m.type==='bot'){
   if(m.action==='remove')bots.pop()
   else if(['add','fill'].includes(m.action)&&[0,1,2].includes(m.level)){
    const max=m.action==='fill'?12:Math.min(12,seats().length+1)
    while(seats().length<max)bots.push({id:'bugbot'+bots.length,name:'Bot '+(bots.length+1),level:m.level})
   }else if(m.action==='level'&&[0,1,2].includes(m.level)){
    const b=bots.find(b=>b.id===m.id)
    if(b)b.level=m.level
   }else return
  }else return
  publish(true)
 }
 const timer=setInterval(()=>{
  if(match?.phase!=='running')return
  const now=performance.now(),delta=Math.min(500,now-previous)
  previous=now;carry+=delta;frame+=delta
  for(const p of match.players)if(p.level==null&&!clients.has(p.id)&&p.outAt==null&&(!p.finished||options.mode==='swap')&&(p.offline+=delta)>=15000)p.quit=true
  while(carry>=10){
   carry-=10;match.step()
   if(match.phase==='finished'){
    show.begin(match.players.length,match.awards,publish,950)
    const humans=match.players.filter(p=>p.level==null)
    onResult?.({participants:humans.map(p=>p.id),places:match.places,dnfIds:humans.filter(p=>p.quit).map(p=>p.id),presentationDone:show.finished})
    publish(true);return
   }
  }
  if(frame>=50){frame%=50;publish()}
 },20)
 function remove(id,quit){
  clients.delete(id)
  if(quit)assisted.delete(id)
  const p=find(id)
  if(p){
   p.queue.length=0
   if(quit&&match.phase==='running'&&p.outAt==null&&(!p.finished||options.mode==='swap'))p.quit=true
  }
  publish(true)
 }
 return {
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
   return {phase:match?.phase??'waiting',count:list.length,max:12,names:people.map(p=>p.name),
    playerIds:people.map(p=>p.id),spectate:true,replaceable:!match&&bots.length>0}
  },
  close(){closed=true;clearInterval(timer);show.stop();clients.clear()}
 }
}
