import {createBotNames} from '../../bot-names.mjs'
import {Presentation,honors} from '../../presentation.mjs'
import {match,tick,result} from './world.mjs'
import {startingOrder,capacity,endingMs,landscapes} from '../../public/chaosconquer/rules.js'
const connected=c=>c?.ws?.readyState===1
const profile=({id,name,avatar,profileColor})=>({id,name,avatar,profileColor})
export function view(g,seat=-1){
 const p=g.players[seat]
 const active=p&&!p.dnf&&p.out==null
 const own=o=>active&&o.owner===seat
 return {tick:g.tick,weatherSeed:g.weatherSeed,max:g.max,score:g.score,seconds:g.seconds,winner:g.winner,reason:g.reason,standings:g.standings,fallen:g.fallen,
  wrecks:g.wrecks,shots:g.shots.map(({by,...shot})=>shot),fx:g.fx,
  sites:g.sites.map(({queue,rally,version,attempt,...s})=>own(s)?{...s,queue,rally,version}:s),
  units:g.units.map(({path,last,ready,orders,by,...u})=>own(u)?{...u,orders}:u),
  pings:active?g.pings.filter(a=>a.team===p.team):[]}
}
export function createGame({host,session=false,broadcastView,onChange,beforeStart,onStart,onAbort,onEnd,onResult,clock=()=>performance.now()}){
 const show=new Presentation(session,clock),seats=new Map([[host.id,{...profile(host),team:0}]]),bots=[]
 const botName = createBotNames(() => seats.values(), () => bots)
 let g,round=0,revision=0,epoch,closed=false,minutes=8,mode="ffa",teams=2,rotate=false
 const environment={landscape:'desert',dayNight:false,weather:false}
 const allSeats=()=>[...seats.values(),...bots]
 const count=()=>Math.min(teams,Math.max(2,seats.size+bots.length-1))
 const lineup=()=>{
  const all=[...Array.from(seats.values(),c=>({...profile(c),team:c.team,online:connected(c)})),...bots.map(b=>({...b}))]
  return all.map((p,seat)=>({...p,seat,team:mode==='teams'&&all.length>=3?p.team:seat}))
 }
 const player=id=>g?.players.find(p=>p.id===id&&p.bot==null)
 const free=()=>{
  const sizes=Array.from({length:count()},(_,i)=>allSeats().filter(p=>p.team===i).length)
  return sizes.indexOf(Math.min(...sizes))
 }
 function balance(force=false){
  if(g)return
  const all=allSeats(),n=count()
  if(all.length<3){mode="ffa";teams=2}
  if(force||all.some(p=>p.team>=n)||new Set(all.map(p=>p.team)).size<Math.min(n,all.length))
   all.forEach((p,i)=>p.team=i%n)
 }
 function status(){
  const all=g?.players??lineup()
  return {phase:!g?'lobby':g.done?'finished':'running',count:all.length,max:capacity,spectate:true,readyRevision:revision,
   replaceable:!g&&!!bots.length,playerIds:all.filter(p=>p.bot==null&&!p.dnf).map(p=>p.id),names:all.map(p=>p.name),
   needsBot:!g&&all.length<2}
 }
 function publish(frame=false){
  if(closed)return
  balance()
  const state={phase:status().phase,session,hostId:host.id,minutes,mode:(g?.players.length??seats.size+bots.length)<3?'ffa':mode,teams:count(),rotate,round,report:show.snapshot(),players:g?g.players.map(({nextPing,...p})=>p):lineup(),
   ...environment,countdown:g?Math.max(0,Math.ceil((epoch-clock())/1000)):0}
  const cache=new Map()
  function packet(t){
   if(!cache.has(t))cache.set(t,JSON.stringify({type:'state',state:g?{...state,...view(g,t)}:state}))
   return cache.get(t)
  }
  broadcastView?.(packet(-1),!!g?.done)
  for(const c of seats.values())if(connected(c)&&(!frame||!(c.ws.bufferedAmount>131072)||g?.done)){
   const p=player(c.id)
   c.ws.send(packet(!p||p.dnf?-1:p.seat))
  }
  if(!frame)onChange?.()
 }
 function advance(){
  if(!g||g.done)return
  const end=Math.min(g.tick+20,Math.floor((clock()-epoch)/50))
  while(g.tick<end&&!g.done)tick(g)
  if(g.players.every(p=>p.bot!=null||p.dnf||!g.done&&p.out!=null)){onAbort?.();onEnd?.();return}
  if(!g.done)return
  const awards=honors(g.players.filter(p=>!p.dnf),[['kills','Schrottkönig','Meiste Abschüsse'],['caps','Hafenmeister','Meiste Eroberungen']])
  show.begin(g.players.length,awards,()=>publish(true),endingMs)
  publish()
  onResult?.({...result(g),presentationDone:show.finished})
 }
 function handle(c,m){
  const boss=c.id===host.id,p=player(c.id)
  if(g?.done&&show.handle(m,boss,!!p&&!p.dnf))return
  if(m.round!==round)return
  if(g&&!g.done){
   if(m.type!=='action'||!p||p.dnf||p.out!=null||clock()<epoch||!Number.isSafeInteger(m.seq)||m.seq<=c.seq||g.pending.length>=48)return
   advance()
   if(g.done)return
   c.seq=m.seq
   const ws=c.ws
   g.pending.push({p,m,reply:ack=>{if(c.ws===ws&&connected(c))ws.send(JSON.stringify({type:'ack',...ack}))}})
   return
  }
  if(!boss)return
  if(g){
   if(show.done&&m.type==='lobby'){return returnToLobby()}
   return
  }
  if(m.type==='start'){
   const snap=revision,ws=c.ws
   const begin=()=>{
    if(closed||g||revision!==snap||m.round!==round||seats.get(host.id)?.ws!==ws||!connected(c))return
    const list=lineup()
    if(list.length<2||list.length>capacity||list.some(p=>!p.online))return
    g=match(startingOrder(list,mode,rotate?round:0),minutes,round);round++;epoch=clock()+3000
    // Ten possible arrival offsets and eleven durations, shared across all clients.
    if(environment.weather)g.weatherSeed=Math.floor(Math.random()*110)
    for(const seat of seats.values())seat.seq=0
    onStart?.([...seats.keys()],3000);publish()
   }
   return beforeStart?beforeStart(ws,begin):begin()
  }
  if(m.type==='minutes'&&[4,8,12].includes(m.value))minutes=m.value
  else if(m.type==='mode'&&['ffa','teams'].includes(m.value)){mode=m.value;balance(true)}
  else if(m.type==='rotate'&&typeof m.value==='boolean')rotate=m.value
  else if(m.type==='landscape'&&landscapes.includes(m.value))environment.landscape=m.value
  else if((m.type==='dayNight'||m.type==='weather')&&typeof m.value==='boolean')environment[m.type]=m.value
  else if(m.type==='teams'&&Number.isInteger(m.value)&&m.value>=2&&m.value<allSeats().length){teams=m.value;balance(true)}
  else if(m.type==='balance')balance(true)
  else if(m.type==='team'&&mode==='teams'&&Number.isInteger(m.value)&&m.value>=0&&m.value<count()){
   const a=allSeats().find(p=>p.id===m.id)
   if(!a||allSeats().filter(p=>p.team===a.team).length<2)return
   a.team=m.value
  }
  else if(m.type==='swap'){
   const all=[...seats.values(),...bots],a=all.find(p=>p.id===m.id),b=all.find(p=>p.id===m.other)
   if(!a||!b||a.team===b.team)return
   const t=a.team;a.team=b.team;b.team=t
  }else if(m.type==='bot'){
   if(m.action==='clear')bots.length=0
   if(m.action==='level'&&[0,1,2].includes(m.level)){
    const b=bots.find(b=>b.id===m.id)
    if(b)b.bot=m.level
   }
   if(m.action==='remove'){
    const i=bots.findIndex(b=>b.id===m.id)
    if(i>=0)bots.splice(i,1)
   }
   if(['add','fill'].includes(m.action))while(bots.length+seats.size<capacity){
    const j=Array.from({length:11}).findIndex((_,i)=>!bots.some(b=>b.id==='scrap-'+i))
    bots.push({id:'scrap-'+j,avatar:j,get name(){return botName(this.id)},online:true,bot:bots.at(-1)?.bot??1,team:free()})
    if(m.action==='add')break
   }
  }else return
  revision++;publish()
 }
 function disconnect(c,explicit){
  clearTimeout(c.timer);c.ws=null;revision++
  const p=player(c.id)
  if(p){
   p.online=false;p.offline=g.tick
   g.pending=g.pending.filter(q=>q.p!==p)
  }
  const drop=()=>{
   if(closed||seats.get(c.id)!==c||connected(c))return
   if(p&&player(c.id)===p&&!g.done&&p.out==null){p.dnf=true;p.offline=g.tick-100}
   seats.delete(c.id);revision++;publish()
  }
  if(explicit)return drop()
  c.timer=setTimeout(drop,g?60000:10000).unref()
  publish()
 }
 function leave(user){
  const c=seats.get(user.id)
  if(!c||closed)return
  advance()
  const ws=c.ws;disconnect(c,true);ws?.close(4004)
 }
 function updateUser(user){
  const c=seats.get(user.id)
  if(!c)return
  Object.assign(c,profile(user))
  if(player(c.id))Object.assign(player(c.id),profile(user))
  publish()
 }
 function connect(ws,user){
  const p=player(user.id)
  if(closed||g&&(!p||p.dnf)||!seats.has(user.id)&&seats.size>=capacity)return ws.close(4004)
  if(!seats.has(user.id)&&seats.size+bots.length>=capacity)bots.pop()
  const c=seats.get(user.id)??{...profile(user),team:free()},old=c.ws
  clearTimeout(c.timer);c.ws=ws;seats.set(user.id,c);revision++
  if(old&&old!==ws)old.close(4002)
  if(p){p.online=true;g.pending=g.pending.filter(q=>q.p!==p)}
  ws.on('error',()=>{})
  ws.on('close',()=>{if(!closed&&c.ws===ws)disconnect(c,false)})
  ws.on('message',raw=>{
   if(closed||c.ws!==ws||raw.length>1024)return
   let msg
   try{msg=JSON.parse(raw)}catch{return}
   if(typeof msg?.type==='string')handle(c,msg)
  })
  ws.send(JSON.stringify({type:'welcome',id:user.id,seq:c.seq||0}))
  updateUser(user)
 }
 function watch(ws,user){
  ws.send(JSON.stringify({type:'welcome',id:user.id,watch:true}))
  publish(true)
 }
 const timer=setInterval(()=>{
  if(!g||g.done||closed)return
  advance()
  if(!g.done)publish(true)
 },100).unref()
 function close(){
  closed=true;clearInterval(timer);show.stop()
  for(const c of seats.values()){clearTimeout(c.timer);c.ws?.close(4001)}
  seats.clear()
 }
 function returnToLobby(){
  g=null;show.stop();revision++;publish()
 }
 return {returnToLobby,status,watch,connect,leave,close,updateUser,leaderChanged:()=>publish(),presentationDone:show.finished,debugState:()=>g}
}
