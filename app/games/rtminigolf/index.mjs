import {createBotNames} from '../../bot-names.mjs'
import {Presentation,honors} from '../../presentation.mjs'
import {match,step,nextHole,shoot,place,giveUp,standings,result,botsOnly} from './match.mjs'
import {HZ,tours} from '../../public/rtminigolf/courses.js'

const send=(ws,data)=>{if(ws?.readyState===1)ws.send(JSON.stringify(data))}
const seat=({id,name,avatar})=>({id,name,avatar})
const validLevel=n=>Number.isInteger(n)&&n>=0&&n<3

export function createGame({host,session=false,beforePractice,onChange,beforeStart,onStart,onResult,broadcastView,clock=()=>performance.now(),random=Math.random}){
  const people=new Map([[host.id,seat(host)]]),bots=[],podium=new Presentation(session)
  const botName = createBotNames(() => people.values(), () => bots)
  let m,closed=false,round=0,seconds=80,tour=0,contacts=true,epoch=0,ticks=0,botId=0,training=false
  let scoring='strokes'
  const running=()=>m&&m.phase!=='finished'
  const player=id=>m?.players.find(p=>p.id===id)
  // Spectators have two transports. The room broadcasts ordinary views,
  // while late arrivals from a locked roster are sent directly here.
  const viewers=new Map(),deferred=new Map()
  function flushViews(){
    for(const [ws,payload] of deferred){
      if(ws.readyState===1&&ws.bufferedAmount>=65536)continue
      deferred.delete(ws)
      if(ws.readyState===1)ws.send(payload)
    }
  }
  function lineup(){
    const humans=[...people.values()].map(p=>({...seat(p),online:p.ws?.readyState===1}))
    const unused=Array.from({length:12},(_,i)=>i).filter(i=>!humans.some(p=>p.avatar===i))
    return humans.concat(bots.map((p,i)=>({...p,avatar:unused[i],online:true})))
  }
  function status(){
    const all=m?.players??lineup()
    return {phase:!m?'lobby':running()?'running':'finished',count:all.length,max:12,
      needsBot:!m&&(session||!tours[tour].solo)&&all.length<2,
      playerIds:all.filter(p=>p.level==null&&!p.dnf).map(p=>p.id),names:all.map(p=>p.name),
      spectate:true,replaceable:!m&&bots.length>0}
  }
  function broadcast(frame=false){
    if(closed)return
    const state={round,seconds,tour,contacts,index:m?.index,session,hostId:host.id,phase:m?.phase??'lobby',
      tick:m?.tick,hole:m?.hole,gate:m?.gate,events:m?.events,waters:m?.waters,
      scoring,speed:m?.speed??1,canSpeed:!!m&&botsOnly(m),
      players:m?.players??lineup(),report:podium.snapshot(),ranking:m&&standings(m.players,scoring,m.tick)}
    const payload=JSON.stringify({type:'state',state},(key,value)=>
      ['helper','hits','safe','botAt','landedAt','rim','slow','contact'].includes(key)?undefined:
        typeof value==='number'&&!Number.isInteger(value)?Math.round(value*100)/100:value)
    for(const [ws,local] of viewers){
      // Check before broadcastView fills the shared socket. Only retain the
      // latest non-frame update, since no new frames follow a break or result.
      deferred.delete(ws)
      if(ws.readyState!==1)continue
      if(ws.bufferedAmount>=(local?65536:131072)){
        if(!frame)deferred.set(ws,payload)
      }else if(local)ws.send(payload)
    }
    broadcastView?.(payload)
    for(const {ws} of people.values())if(ws?.readyState===1&&(!frame||ws.bufferedAmount<65536))ws.send(payload)
  }
  function changed(){broadcast();onChange?.()}
  function advance(){
    if(!running()||m.phase==='break')return
    const until=Math.floor((clock()-epoch)*HZ/1000)
    // Keep wall time separate from simulation time. Never multiply physics dt,
    // player scores, or the break and countdown of the following hole.
    while(ticks<until&&running()&&m.phase!=='break'){
      ticks++
      step(m)
      for(let extra=1;extra<m.speed;extra++)step(m)
    }
    if(m.phase==='break')broadcast()
    if(!running()){
      podium.begin(m.players.length,honors(m.players.filter(p=>!p.dnf),[
        ['banked','Bandenkönig','Über Bande eingelocht'],['assists','Ehren-Caddie','Fremde Kugeln versenkt'],
        ['ice','Kalt wie Eis','In den letzten fünf Sekunden eingelocht']
      ]),()=>broadcast())
      broadcast()
      if(!training)onResult?.(result(m.players,scoring))
      onChange?.()
    }
  }
  function remove(p){
    clearTimeout(p.timer)
    if(closed||p.ws||people.get(p.id)!==p||p.id===host.id)return
    people.delete(p.id)
    const ball=player(p.id)
    if(running()&&ball)ball.dnf=ball.done=true
    changed()
  }
  function disconnect(p,explicit){
    if(p.id===host.id&&m)m.speed=1
    p.ws=null
    if(player(p.id))player(p.id).online=false
    if(explicit&&p.id!==host.id)return remove(p)
    if(p.id!==host.id)p.timer=setTimeout(()=>remove(p),15000).unref()
    changed()
  }
  function leave(user){
    const p=people.get(user.id)
    if(!p||closed)return
    const ws=p.ws
    disconnect(p,true)
    ws?.close(4004)
  }
  function start(p,ws){
    if(closed||running()||p.ws!==ws||m&&session)return
    const roster=lineup().filter(q=>q.online)
    if(roster.length<2&&(session||!tours[tour].solo))return send(ws,{type:'error',message:'Lade jemanden ein oder füge einen Bot hinzu.'})
    podium.stop()
    m=match(roster,++round,seconds,random,{tour,contacts,scoring})
    epoch=clock();ticks=0
    const participants=roster.filter(q=>q.level==null).map(q=>q.id)
    training=!session&&participants.length===1
    if(!training)onStart?.(participants,3000)
    changed()
  }
  function handle(p,ws,msg){
    const owner=p.id===host.id
    if(msg.type==='leave')return leave(p)
    advance()
    if(owner&&msg.type==='start'&&msg.round===round&&!running()&&!(m&&session)){
      const previous=m
      const begin=()=>{if(previous===m)start(p,ws)}
      const gate=!session&&lineup().filter(q=>q.online&&q.level==null).length===1?beforePractice:beforeStart
      if(gate)gate(ws,begin)
      else begin()
      return
    }
    if(!m){
      if(!owner)return
      if(msg.type==='time'&&[60,80,100].includes(msg.seconds))seconds=msg.seconds
      else if(msg.type==='scoring'&&['strokes','time'].includes(msg.scoring))scoring=msg.scoring
      else if(msg.type==='tour'&&Number.isInteger(msg.tour)&&tours[msg.tour])tour=msg.tour
      else if(msg.type==='contacts'&&typeof msg.enabled==='boolean')contacts=msg.enabled
      else if(msg.type==='bot'){
        const i=bots.findIndex(b=>b.id===msg.id)
        if(msg.action==='clear')bots.length=0
        else if(msg.action==='remove'&&i>=0)bots.splice(i,1)
        else if(validLevel(msg.level)){
          if(msg.action==='level'&&i>=0)bots[i].level=msg.level
          if(msg.action==='fill'||msg.action==='add'){
            const n=Math.min(12-people.size-bots.length,msg.action==='fill'?11:1)
            for(let j=0;j<n;j++)bots.push({id:'rtminigolf-'+(++botId),get name(){return botName(this.id)},level:bots.at(-1)?.level??msg.level})
          }
        }
      }else return
      return changed()
    }
    if(!running()){
      if(owner&&!session&&msg.type==='lobby'&&msg.round===round){return returnToLobby()}
      return podium.handle(msg,owner,!!player(p.id)&&!player(p.id).dnf)
    }
    const ball=player(p.id)
    if(!ball||ball.dnf)return
    if(m.phase==='break'){
      if(owner&&msg.type==='nextHole'&&msg.round===m.round&&msg.hole===m.hole&&nextHole(m)){
        epoch=clock()
        ticks=0
        broadcast()
      }
      return
    }
    if(msg.type==='speed'){
      if(owner&&msg.round===m.round&&msg.hole===m.hole&&botsOnly(m)&&[1,8].includes(msg.speed)){
        m.speed=msg.speed
        broadcast()
      }
      return
    }
    if(msg.type==='clap'&&ball.done&&m.tick-(ball.clap??-400)>360){
      ball.clap=m.tick
      m.events.push({n:++m.serial,type:'clap',slot:ball.slot,t:m.tick})
    }
    if(msg.type==='place'){
      place(m,ball,msg)
      return // regular snapshots carry the selected position to the other players
    }
    if(!['shot','giveup'].includes(msg.type)||!Number.isSafeInteger(msg.seq)||msg.seq<=p.seq)return
    p.seq=msg.seq
    const accepted=msg.type==='shot'?shoot(m,ball,msg):giveUp(m,ball,msg)
    if(!accepted)send(ws,{type:'reject',seq:p.seq})
    else broadcast(true)
  }
  function updateUser(user){
    const p=people.get(user.id)
    if(!p)return
    Object.assign(p,seat(user))
    if(player(user.id))Object.assign(player(user.id),seat(user))
    changed()
  }
  function connect(ws,user){
    if(closed)return ws.close(4001)
    if((m&&(!player(user.id)||player(user.id).dnf))||(!people.has(user.id)&&people.size>=12)){
      // A late session participant may arrive after the host confirmed a missing seat.
      return watch(ws,user,true)
    }
    const p=people.get(user.id)??seat(user)
    clearTimeout(p.timer)
    const old=p.ws
    p.ws=ws;p.seq=0
    if(old&&old!==ws)old.close(4002)
    people.set(p.id,p)
    bots.splice(12-people.size)
    if(player(p.id))player(p.id).online=true
    ws.on('error',()=>{})
    ws.on('close',()=>{if(!closed&&p.ws===ws)disconnect(p,false)})
    ws.on('message',raw=>{
      if(closed||p.ws!==ws||raw.length>512)return
      let msg
      try{msg=JSON.parse(raw)}catch{return}
      if(msg&&typeof msg.type==='string')handle(p,ws,msg)
    })
    send(ws,{type:'welcome',id:p.id})
    updateUser(user)
  }
  function watch(ws,user,local=false){
    send(ws,{type:'welcome',id:user.id,watching:true})
    viewers.set(ws,local)
    ws.on('close',()=>{viewers.delete(ws);deferred.delete(ws)})
    broadcast()
  }
  const timer=setInterval(()=>{
    if(deferred.size)flushViews()
    if(!closed&&running()&&m.phase!=='break'){
      advance()
      if(running()&&m.phase!=='break')broadcast(true)
    }
  },40).unref()
  function close(){
    closed=true;clearInterval(timer);podium.stop()
    for(const p of people.values()){clearTimeout(p.timer);p.ws?.close(4001)}
    for(const [ws,local] of viewers)if(local)ws.close(4001)
    viewers.clear();deferred.clear()
    people.clear()
  }
  function returnToLobby(){
    podium.stop();m=null;changed()
  }
  return {returnToLobby,
    debugState:()=>m,
    connect,watch,close,status,updateUser,leave,presentationDone:podium.finished}
}
