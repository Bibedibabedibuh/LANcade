import {createBotNames} from '../../bot-names.mjs'
import {Presentation} from '../../presentation.mjs'
import {HZ,modes,finishMs,rocketReportTicks} from '../../public/jetpackjumble/rules.js'
import {awardsFor} from './specials.mjs'
import {race,tick,result} from './race.mjs'

const online=c=>c.ws?.readyState===1
const seat=({id,name,avatar})=>({id,name,avatar})
export function createGame({host,session=false,broadcastView,onChange,beforeStart,onStart,onResult,clock=()=>performance.now()}){
  const show=new Presentation(session),clients=new Map([[host.id,seat(host)]]),bots=[]
  const botName = createBotNames(() => clients.values(), () => bots)
  let game,epoch,closed=false,round=0,mode='party',repeat=false
  const rider=id=>game?.players.find(p=>p.id===id)
  const trim=()=>bots.splice(Math.max(0,12-clients.size))
  function lineup(){
    const users=[...clients.values()].map(c=>({...seat(c),online:online(c)}))
    const free=Array.from({length:12},(_,i)=>i).filter(i=>!users.some(u=>u.avatar===i))
    return users.concat(bots.map((b,i)=>({...b,avatar:free[i],online:true})))
  }
  function status(){
    const all=game?.players??lineup()
    return {phase:!game?'lobby':game.done?'finished':'running',count:all.length,max:12,
      playerIds:all.filter(p=>p.bot==null&&!p.dnf).map(p=>p.id),names:all.map(p=>p.name),
      soloStart:true,spectate:true,replaceable:!game&&bots.length>0}
  }
  function publish(frame=false){
    if(closed)return
    const state={phase:status().phase,round,session,hostId:host.id,players:game?.players??lineup(),
      seed:game?.seed,tick:game?.tick,mode,repeat,report:show.snapshot()}
    const data=JSON.stringify({type:'state',state})
    broadcastView?.(data)
    for(const c of clients.values()){
      if(!online(c)||frame&&c.ws.bufferedAmount>=65536)continue
      // One private result on the same packet as the confirmed world state.
      // Spectators and opponents always receive the shared snapshot.
      const report=c.rocket
      c.rocket=null
      if(report&&report.round===round&&state.phase==='running'&&state.tick-report.at<rocketReportTicks)
        c.ws.send(JSON.stringify({type:'state',state,rocket:report}))
      else c.ws.send(data)
    }
    if(!frame)onChange?.()
  }
  function advance(){
    if(!game||game.done)return
    const goal=Math.floor((clock()-epoch)*HZ/1000)
    while(!game.done&&game.tick<goal){
      for(const p of game.players)if(p.bot==null&&game.tick-p.inputAt>36)p.down=false
      tick(game)
    }
    if(!game.done)return
    show.begin(game.players.length,awardsFor(game.players),()=>publish(true),finishMs)
    publish()
    onResult?.({...result(game.players),presentationDone:show.finished})
  }
  function start(ws,same){
    if(closed||clients.get(host.id)?.ws!==ws||game&&(!game.done||session))return
    const roster=lineup().filter(p=>p.online)
    if(!roster.length)return
    show.stop()
    game=race(roster,same&&game?game.seed:Math.floor(Math.random()*4294967296),mode)
    round++
    game.onRocket=(source,target,at,outcome)=>{
      const c=clients.get(source.id)
      if(c&&online(c))c.rocket={round,source:source.slot,target:target.slot,at,outcome}
    }
    epoch=clock()+3000
    onStart?.(roster.filter(p=>p.bot==null).map(p=>p.id),3000)
    publish()
  }
  function handle(c,msg){
    const boss=c.id===host.id,p=rider(c.id)
    if(game?.done)show.handle(msg,boss,!!p&&!p.dnf)
    if(msg.type==='move'&&p&&!p.dnf&&!game.done&&msg.round===round&&
       typeof msg.down==='boolean'&&Number.isSafeInteger(msg.seq)&&msg.seq>p.seq&&
       Number.isInteger(msg.tick)&&msg.tick<=game.tick+12&&msg.tick>=game.tick-30){
      advance()
      if(!game.done&&msg.tick>=game.tick-30){
        // A complete tap between two simulation steps still gets one thrust tick.
        if(msg.down&&!p.down&&game.tick>=0)p.tap=true
        p.down=msg.down;p.seq=msg.seq;p.inputAt=game.tick
      }
    }
    if(!boss)return
    if(!game&&msg.type==='repeat'&&typeof msg.value==='boolean'){
      repeat=msg.value
      return publish()
    }
    if(!game&&msg.type==='mode'&&typeof msg.mode==='string'&&Object.hasOwn(modes,msg.mode)){
      mode=msg.mode
      return publish()
    }
    if(msg.type==='start'&&(!game||game.done&&!session)&&msg.round===round){
      const ws=c.ws,run=()=>{if(round===msg.round)start(ws,msg.same===true)}
      return beforeStart?beforeStart(ws,run):run()
    }
    if(msg.type==='lobby'&&msg.round===round&&game?.done&&!session){
      return returnToLobby()
    }
    if(msg.type!=='bot'||game)return
    const i=bots.findIndex(b=>b.id===msg.id)
    if(msg.action==='clear')bots.length=0
    else if(msg.action==='remove'&&i>=0)bots.splice(i,1)
    else if([0,1,2].includes(msg.level)){
      if(msg.action==='level'&&i>=0)bots[i].bot=msg.level
      if(['add','fill'].includes(msg.action)){
        while(bots.length+clients.size<12){
          let n=1
          while(bots.some(b=>b.id==='jj-ki-'+n))n++
          bots.push({id:'jj-ki-'+n,get name(){return botName(this.id)},bot:bots.at(-1)?.bot??msg.level})
          if(msg.action==='add')break
        }
      }
    }
    publish()
  }
  function drop(c){
    if(closed||online(c)||clients.get(c.id)!==c)return
    clients.delete(c.id)
    const p=rider(c.id)
    if(p&&!game.done)p.dnf=true
    publish()
  }
  function disconnect(c,explicit){
    // Settle elapsed ticks with the controls and roster valid at that time.
    advance()
    c.rocket=null
    c.ws=null
    const p=rider(c.id)
    if(p){p.tap=p.down=false;p.online=false}
    if(c.id!==host.id){
      if(explicit)return drop(c)
      c.timeout=setTimeout(()=>{
        if(closed||online(c)||clients.get(c.id)!==c)return
        advance()
        drop(c)
      },15000).unref()
    }
    publish()
  }
  function leave(user){
    const c=clients.get(user.id)
    if(!c)return
    const ws=c.ws
    disconnect(c,true)
    ws?.close(4004)
  }
  function updateUser(user){
    const c=clients.get(user.id)
    if(!c)return
    Object.assign(c,seat(user))
    if(rider(c.id))Object.assign(rider(c.id),seat(user))
    publish()
  }
  function watch(ws,user){
    ws.send(JSON.stringify({type:'welcome',id:user.id,watch:true}))
    publish(true)
  }
  function connect(ws,user){
    if(rider(user.id))advance()
    const c=clients.get(user.id)??seat(user)
    const old=c.ws
    c.rocket=null
    clearTimeout(c.timeout)
    c.ws=ws
    clients.set(c.id,c)
    if(!game)trim()
    if(old&&old!==ws)old.close(4002)
    ws.on('error',()=>{})
    ws.on('close',()=>{if(!closed&&c.ws===ws)disconnect(c,false)})
    ws.on('message',raw=>{
      if(closed||c.ws!==ws||raw.length>512)return
      let msg
      try{msg=JSON.parse(raw)}catch{return}
      if(msg&&typeof msg.type==='string')handle(c,msg)
    })
    ws.send(JSON.stringify({type:'welcome',id:c.id}))
    if(rider(c.id)){rider(c.id).online=true;rider(c.id).tap=rider(c.id).down=false}
    updateUser(user)
  }
  const timer=setInterval(()=>{
    if(!closed&&game&&!game.done){advance();if(!game.done)publish(true)}
  },40).unref()
  function close(){
    closed=true
    clearInterval(timer)
    show.stop()
    for(const c of clients.values()){clearTimeout(c.timeout);c.ws?.close(4001)}
    clients.clear()
  }
  function returnToLobby(){
    game=null
    show.stop()
    trim()
    publish()
  }
  return {returnToLobby,
    debugState:()=>game,
    status,watch,connect,leave,close,updateUser,presentationDone:show.finished}
}
