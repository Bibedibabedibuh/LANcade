import {createBotNames} from '../../bot-names.mjs'
import {Presentation} from '../../presentation.mjs'
import {defaults,modes,lifeCounts} from './board.mjs'
import {arenaFlags,preset,extras,closingMs} from '../../public/cableclash/arena.js'
import {publicStyles,validStyle} from '../../public/cableclash/styles.js'
import {titles} from './events.mjs'
import {createRound,advance,input,interval,standings} from './simulation.mjs'

const online=c=>c.ws?.readyState===1
const seat=({id,name,avatar})=>({id,name,avatar})
const send=(ws,message)=>{if(ws?.readyState===1)ws.send(JSON.stringify(message))}
const botKeys=['Ping','Crimp','Patch','Switch','Proxy','Router','Byte','Port','Modem','Jitter','Loop']
export function createGame({host,session=false,beforePractice,beforeStart,onStart,onChange,onResult,broadcastView,clock=()=>performance.now()}){
  const show=new Presentation(session,clock),clients=new Map([[host.id,seat(host)]]),bots=[]
  const botName = createBotNames(() => clients.values(), () => bots)
  const options={...defaults}
  let game,startAt,closed=false,round=0,training=false,lastCountdown
  const player=id=>game?.players.find(p=>p.id===id)
  const humans=()=>[...clients.values()].filter(online)
  function lineup(){
    return [...clients.values(),...bots].map((c,slot)=>({...seat(c),...c.design,slot,botLevel:c.botLevel,online:c.botLevel!=null||online(c)}))
  }
  function status(){
    const roster=game?.players??lineup()
    return {phase:!game?'lobby':game.finished?'finished':'running',count:roster.length,max:12,
      names:roster.map(p=>p.name),playerIds:roster.filter(p=>p.botLevel==null&&!p.dnf).map(p=>p.id),
      spectate:true,replaceable:!game&&bots.length>0,needsBot:!game&&roster.filter(p=>p.online).length<2,training}
  }
  function broadcast(frame=false,resumeId){
    if(closed)return
    const state={phase:status().phase,options,
      session,round,training,hostId:host.id,report:show.snapshot()}
    if(game){
      const {time,w,h,tick,end,players,portals,blocks}=game
      Object.assign(state,{time,w,h,portals,blocks,tick,end,interval:interval(game),countdown:Math.max(0,startAt-clock()),
        players:players.map(({queue,pending,due,lastCrash,...p})=>p),food:[...game.food.keys()],
        values:Object.fromEntries([...game.food].filter(([,item])=>item.value>1).map(([c,item])=>[c,item.value])),
        active:game.active,upcoming:game.upcoming,powerCells:Object.fromEntries([...game.food].filter(([,v])=>v.power).map(([c,v])=>[c,v.power])),
        events:game.events})
    }else state.players=lineup()
    const data=JSON.stringify({type:'state',state})
    for(const c of clients.values()){
      if(!online(c)||frame&&c.ws.bufferedAmount>=65536)continue
      // Include the personal note on reconnect as well. Active players and
      // spectators still share the pre-serialized public snapshot.
      const p=player(c.id)
      const lastCrash=p?.lastCrash&&!p.dnf&&(game.finished||!p.body.length)?p.lastCrash:undefined
      const ownQueue=p&&c.id===resumeId&&!game.finished&&p.queue.length?p.queue:undefined
      if(lastCrash||ownQueue){
        send(c.ws,{type:'state',state:{...state,lastCrash,ownQueue}})
      }else c.ws.send(data)
    }
    broadcastView?.(data,state.phase==='finished')
    if(!frame)onChange?.()
  }
  function update(){
    if(!game||game.finished||closed)return
    const elapsed=clock()-startAt
    if(elapsed<0){
      const count=Math.ceil(-elapsed/1000)
      if(count!==lastCountdown){lastCountdown=count;broadcast(true)}
      return
    }
    if(!lastCountdown&&elapsed<Math.min(game.nextMove,game.end??Infinity))return
    lastCountdown=0
    advance(game,elapsed)
    if(!game.finished)return broadcast(true)
    finishRound()
  }
  function finishRound(){
    const people=game.players.filter(p=>p.botLevel==null)
    const awards=titles(game.players,game.rng)
    show.begin(game.players.length,awards,()=>broadcast(),closingMs)
    broadcast()
    if(!training)onResult?.({places:game.places,participants:people.map(p=>p.id),dnfIds:people.filter(p=>p.dnf).map(p=>p.id)})
  }
  function start(c,ws,serial){
    if(closed||c.ws!==ws||!online(c)||serial!==round||game&&(session||!game.finished))return
    const roster=lineup().filter(p=>p.online)
    if(roster.length<2)return send(ws,{type:'error',message:'Lade jemanden ein oder füge einen Bot hinzu.'})
    show.stop()
    game=createRound(roster,options)
    round++
    lastCountdown=3
    startAt=clock()+3000
    training=!session&&humans().length===1
    if(!training)onStart?.(humans().map(c=>c.id),3000)
    broadcast()
  }
  function handle(c,ws,m){
    const owner=c.id===host.id,p=player(c.id)
    if(m.type==='design'){
      if(game||!publicStyles.every(key=>validStyle(key,m[key])))return
      if(publicStyles.every(key=>c.design?.[key]===m[key]))return
      c.design={cableStyle:m.cableStyle,plugStyle:m.plugStyle}
      broadcast(true)
      return
    }
    if(m.type==='turn'){
      if(!game||game.finished||m.round!==round||!p||p.dnf)return
      update()
      const accepted=input(game,p,m)
      // A stale request leaves the processed sequence unchanged. Echo its own
      // number separately so the client can retire just that prediction.
      send(ws,{type:'ack',seq:p.ack,requestSeq:Number.isSafeInteger(m.seq)?m.seq:null,
        round,tick:game.tick,steps:p.steps,accepted,queue:p.queue})
      return
    }
    if(game?.finished)show.handle(m,owner,!!p&&!p.dnf)
    if(!owner)return
    if(m.type==='start'){
      if((m.serial??0)!==round||game&&(session||!game.finished))return
      const serial=round
      const gate=!session&&humans().length===1?beforePractice:beforeStart
      if(gate)gate(ws,()=>start(c,ws,serial))
      else start(c,ws,serial)
    }else if(m.type==='lobby'&&game?.finished&&!session){
      return returnToLobby()
    }else if(!game){
      const i=bots.findIndex(b=>b.id===m.id)
      if(m.type==='config'){
        if([60,90,120,180].includes(m.duration))options.duration=m.duration
        if([0,1,2].includes(m.speed))options.speed=m.speed
        if(modes.includes(m.mode))options.mode=m.mode
        if(lifeCounts.includes(m.lives))options.lives=m.lives
        if(m.arena!=null)Object.assign(options,preset(m.arena))
        for(const key of [...arenaFlags,...extras])if(typeof m[key]==='boolean')options[key]=m[key]
      }else if(m.type==='clearBots')bots.length=0
      else if(m.type==='remove'&&i>=0)bots.splice(i,1)
      else if([0,1,2].includes(m.level)){
        if(m.type==='level'&&i>=0)bots[i].botLevel=m.level
        else if(m.type==='add'||m.type==='fill'){
          do{
            if(clients.size+bots.length>=12)break
            const name=botKeys.find(n=>!bots.some(b=>b.id==='cableclash-'+n))
            bots.push({id:'cableclash-'+name,get name(){return botName(this.id)},botLevel:bots.at(-1)?.botLevel??m.level})
          }while(m.type==='fill')
        }else return
      }else return
      broadcast()
    }
  }
  function beforeLeave(){
    // The timer may not have processed the buzzer yet. Settle the round
    // before applying a leave or a reconnect timeout at or after the deadline.
    if(game&&!game.finished&&(game.end==null||clock()-startAt>=game.end))update()
  }
  function remove(c){
    if(closed||c.ws||c.id===host.id||clients.get(c.id)!==c)return
    beforeLeave()
    clients.delete(c.id)
    const p=player(c.id)
    if(p&&!game.finished&&p.lives!==0){
      p.dnf=true
      p.body=[]
      p.pending=0
      p.spawn=null
      p.queue=[]
      standings(game)
      if(game.finished)return finishRound()
    }
    broadcast()
  }
  function disconnect(c,explicit){
    c.ws=null
    const p=player(c.id)
    if(p)p.online=false
    clearTimeout(c.timer)
    if(explicit&&c.id!==host.id)return remove(c)
    if(c.id!==host.id)c.timer=setTimeout(()=>remove(c),15000).unref()
    broadcast()
  }
  function updateUser(user,resumeId){
    const c=clients.get(user.id)
    if(!c)return
    Object.assign(c,seat(user))
    const p=player(c.id)
    if(p)Object.assign(p,seat(user),{online:online(c)})
    broadcast(false,resumeId)
  }
  function connect(ws,user){
    if(closed||!clients.has(user.id)&&clients.size>=12)return ws.close(4001)
    const c=clients.get(user.id)??seat(user),old=c.ws
    clearTimeout(c.timer)
    c.ws=ws
    clients.set(c.id,c)
    if(!game)bots.splice(12-clients.size)
    if(old&&old!==ws)old.close(4002)
    ws.on('error',()=>{})
    ws.on('close',()=>{if(!closed&&c.ws===ws)disconnect(c,false)})
    ws.on('message',raw=>{
      if(closed||c.ws!==ws||raw.length>512)return
      let m
      try{m=JSON.parse(raw)}catch{return}
      if(typeof m?.type==='string')handle(c,ws,m)
    })
    send(ws,{type:'welcome',id:c.id})
    updateUser(user,c.id)
  }
  function watch(ws,user){
    send(ws,{type:'welcome',id:user.id,watch:true})
    broadcast(true)
  }
  function leave(user){
    const c=clients.get(user.id)
    if(!c)return
    const ws=c.ws
    disconnect(c,true)
    ws?.close(4004)
  }
  const timer=setInterval(update,15).unref()
  function close(){
    closed=true
    clearInterval(timer)
    show.stop()
    for(const c of clients.values()){clearTimeout(c.timer);c.ws?.close(4001)}
    clients.clear()
  }
  function returnToLobby(){
    show.stop()
    game=null
    training=false
    broadcast()
  }
  return {returnToLobby,
    debugState:()=>game,
    connect,watch,beforeLeave,leave,close,updateUser,status,presentationDone:show.finished}
}
