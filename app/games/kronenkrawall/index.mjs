import {validBotLevel} from '../../public/bot-levels.js'
import {createBotNames} from '../../bot-names.mjs'
import {Presentation,honors} from '../../presentation.mjs'
import {match,tick,act,quit,result,raidSnapshots} from './engine.mjs'
import {MAX,modes,defaults} from '../../public/kronenkrawall/rules.js'

const profile=({id,name,avatar,profileColor})=>({id,name,avatar,profileColor})
const connected=c=>c?.ws?.readyState===1
const allowed={mode:Object.keys(modes),theme:[0,1,2,3],wealth:[.7,1,1.5],speed:[.75,1,1.5],protect:[0,1,1.5],
 minutes:Array.from({length:51},(_,i)=>10+i),heroes:[true,false],magic:[true,false],events:[true,false],assist:[true,false]}

export function createGame({host,session=false,broadcastView,onChange,beforeStart,onStart,onResult,clock=()=>performance.now()}){
 const show=new Presentation(session,clock),seats=new Map([[host.id,profile(host)]]),bots=[],settings={...defaults}
 const botName = createBotNames(() => seats.values(), () => bots)
 let g,round=0,revision=0,epoch,closed=false
 const lineup=()=>[...Array.from(seats.values(),c=>({...profile(c),hero:c.hero??0,online:connected(c)})),...bots]
 const player=id=>g?.players.find(p=>p.id===id&&p.bot==null)
 function status(){
  const all=g?.players??lineup(),humans=all.filter(p=>p.bot==null&&!p.dnf)
  return {phase:!g?'lobby':g.done?'finished':'running',count:all.length,max:MAX,spectate:true,
   replaceable:!g&&!!bots.length,playerIds:humans.map(p=>p.id),names:all.map(p=>p.name),
   needsBot:!g&&all.filter(p=>p.online).length<2}
 }
 function publish(frame=false){
  if(closed)return
  const state={phase:status().phase,session,hostId:host.id,settings,round,report:show.snapshot(),players:g?.players??lineup()}
  if(g){
   if(g.done)state.history=g.history
   const {t,speed,sites,news,event,wave,fx}=g
   const pack=u=>[u.id,u.i,u.to,u.k,u.n,+u.x.toFixed(2),+u.y.toFixed(2),u.start,u.eta,+!!u.back,u.ice,u.edge,u.winding?u.pose:null,u.hidden>t?3:u.tome>t?1:u.vial>t||u.fury>t?2:0,
    ...(u.stats?[u.hero,Math.ceil(u.hp),u.stats.max,+!!u.assist,u.stats.level]:u.summon?[null,null,null,+!!u.assist,null,1]:[])]
   Object.assign(state,{t,speed,sites,raids:raidSnapshots(g),fires:g.fires.map(({to,x,y})=>({to,x,y})),fields:g.fields.map(({stats,count,next,depths,...f})=>f),news,event,wave,fx,shells:g.shells,countdown:Math.max(0,Math.ceil((epoch-clock())/1000)),
    groups:g.groups.map(pack),guards:g.champions.filter(u=>u?.n&&u.i===u.to).map(pack)})
   state.players=g.players.map(p=>({...p,base:p.base.map(b=>[b.k,b.x,b.y,b.l,Math.ceil(b.hp),b.until,+!!b.repair,b.batch,b.job,b.ice])}))
  }
  const packet=JSON.stringify({type:'state',state})
  broadcastView?.(packet,!!g?.done)
  for(const c of seats.values())if(connected(c)&&(!frame||!(c.ws.bufferedAmount>65536)||g?.done))c.ws.send(packet)
  if(!frame)onChange?.()
 }
 function advance(){
  if(!g||g.done)return
  const time=(clock()-epoch)/1000
  while(g.t+.25<=time&&!g.done)tick(g)
  if(!g.done)return
  const awards=honors(g.players.filter(p=>!p.dnf),[['kills','Feldherr','Meiste besiegte Truppen'],
   ['raids','Burgenbrecher','Meiste eroberte Burgen'],['loot','Goldfinger','Meiste Beute'],['conquests','Entdecker','Meiste Inseleroberungen']])
  show.begin(g.players.length,awards,()=>publish(true))
  publish()
  onResult?.({...result(g),presentationDone:show.finished})
 }
 function handle(c,m){
  const boss=c.id===host.id,p=player(c.id)
  if(g?.done&&show.handle(m,boss,!!p&&!p.dnf))return
  if(m.round!==round)return
  if(g&&!g.done){
   if(m.type!=='action'||!p||clock()<epoch||!Number.isSafeInteger(m.seq)||m.seq<=c.seq)return
   advance()
   if(g.done)return
   c.seq=m.seq
   if(!act(g,p,m))c.ws.send(JSON.stringify({type:'denied',seq:m.seq}))
   return
  }
  if(!g&&m.type==='hero'&&Number.isInteger(m.hero)&&m.hero>=0&&m.hero<8&&c.hero!==m.hero){
   c.hero=m.hero;revision++;return publish()
  }
  if(!boss||g&&(session||!show.done))return
  if(m.type==='start'){
   const snap=revision,ws=c.ws
   const begin=()=>{
    if(closed||revision!==snap||m.round!==round||seats.get(host.id)?.ws!==ws||!connected(c))return
    const list=lineup().filter(p=>p.online)
    if(list.length<2||list.length>MAX||new Set(list.map(p=>p.id)).size!==list.length)return
    show.stop()
    g=match(list,settings,Math.floor(Math.random()*4294967296))
    round++;epoch=clock()+3000
    for(const seat of seats.values())seat.seq=0
    onStart?.(list.filter(p=>p.bot==null).map(p=>p.id),3000)
    publish()
   }
   return beforeStart?beforeStart(ws,begin):begin()
  }
  if(g){
   if(m.type==='lobby'){return returnToLobby()}
   return
  }
  if(m.type==='settings'){
   for(const [key,values] of Object.entries(allowed))if(values.includes(m[key]))settings[key]=m[key]
  }else if(m.type==='bot'){
   const i=bots.findIndex(b=>b.id===m.id)
   if(m.action==='clear')bots.length=0
   if(m.action==='level'&&i>=0&&validBotLevel(m.level))bots[i].bot=m.level
   if(m.action==='remove'&&i>=0)bots.splice(i,1)
   if(['add','fill'].includes(m.action))while(seats.size+bots.length<MAX){
    const j=Array.from({length:11}).findIndex((_,n)=>!bots.some(b=>b.avatar===n))
    bots.push({id:'crown-'+j,get name(){return botName(this.id)},avatar:j,bot:bots.at(-1)?.bot??1,online:true})
    if(m.action==='add')break
   }
  }else return
  revision++;publish()
 }
 function disconnect(c,explicit){
  clearTimeout(c.timer);c.ws=null;revision++
  const p=player(c.id)
  if(p)p.online=false
  const drop=()=>{
   if(closed||seats.get(c.id)!==c||connected(c))return
   if(p&&player(c.id)===p&&!g.done)quit(g,p)
   seats.delete(c.id);revision++;publish()
  }
  if(explicit)return drop()
  c.timer=setTimeout(drop,30000).unref()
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
  if(closed||g&&(!p||p.dnf)||!seats.has(user.id)&&seats.size>=MAX)return ws.close(4004)
  const c=seats.get(user.id)??profile(user),old=c.ws
  clearTimeout(c.timer);c.ws=ws;seats.set(user.id,c);revision++
  bots.splice(MAX-seats.size)
  if(old&&old!==ws)old.close(4002)
  if(p)p.online=true
  ws.on('error',()=>{})
  ws.on('close',()=>{if(!closed&&c.ws===ws)disconnect(c,false)})
  ws.on('message',raw=>{
   if(closed||c.ws!==ws||raw.length>768)return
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
  g.fx.length=0
 },250).unref()
 function close(){
  closed=true;clearInterval(timer);show.stop()
  for(const c of seats.values()){clearTimeout(c.timer);c.ws?.close(4001)}
  seats.clear()
 }
 function returnToLobby(){
  g=null;show.stop();revision++;publish()
 }
 return {returnToLobby,
   debugState:()=>g,
   status,watch,connect,leave,close,updateUser,presentationDone:show.finished}
}
