import {createBotNames} from '../../bot-names.mjs'
import {Presentation} from '../../presentation.mjs'
import {HZ,decodeCourse,defaults,durations,command,trialRates} from '../../public/hoehenrausch/rules.js'
import {race,tick,result,distinctions} from './race.mjs'

const online=c=>c.ws?.readyState===1
const seat=({id,name,avatar})=>({id,name,avatar})
export function createGame({host,session=false,broadcastView,onChange,beforeStart,onStart,onResult,clock=()=>performance.now()}){
  const show=new Presentation(session),clients=new Map([[host.id,seat(host)]]),bots=[]
  const botName = createBotNames(() => clients.values(), () => bots)
  let game,epoch,closed=false,round=0,course=''
  const settings={...defaults}
  // The host can only choose a rate on a separate offline, loopback test server.
  const flags=process.argv.slice(2)
  const trial=!session&&flags.includes('--test')&&flags.includes('--pogo-time-trial')&&!flags.includes('--handheld')
  if(trial)settings.timeRate=0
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
      spectate:true,replaceable:!game&&bots.length>0}
  }
  function publish(frame=false){
    if(closed)return
    const changes=[]
    if(game)for(const {id,hit,crack,sideUp,open} of game.pads){
      if(hit>=game.tick-48||crack>=game.tick-267||open>=game.tick-48)
        changes.push({id,hit,crack,sideUp,open})
    }
    const state={settings:game?.settings??settings,phase:status().phase,round,session,hostId:host.id,players:game?.players??lineup(),course,
      seed:game?.seed,tick:game?.tick,end:game?.end,comebacks:game?.comebacks,changes,report:show.snapshot()}
    const data=JSON.stringify({type:'state',state})
    broadcastView?.(data,!!game?.done&&!frame)
    for(const c of clients.values())if(online(c)&&(!frame||c.ws.bufferedAmount<65536))c.ws.send(data)
    if(!frame)onChange?.()
  }
  function advance(){
    if(!game||game.done)return
    const goal=Math.floor((clock()-epoch)*HZ/1000)
    while(!game.done&&game.tick<goal){
      for(const p of game.players)if(p.bot==null&&game.tick-p.inputAt>36)p.dir=0
      tick(game)
    }
    if(!game.done)return
    const {awards,comebacks}=distinctions(game)
    game.comebacks=comebacks
    show.begin(game.players.length,awards,()=>publish(true))
    publish()
    if(!trial)onResult?.({...result(game.players),presentationDone:show.finished})
  }
  function start(ws,same){
    if(closed||clients.get(host.id)?.ws!==ws||game&&(!game.done||session))return
    const roster=lineup().filter(p=>p.online)
    if(roster.length<2)return ws.send(JSON.stringify({type:'error',message:'Lade jemanden ein oder füge einen Bot hinzu.'}))
    show.stop()
    const seed=game?.done&&same&&!session?game.seed:game?null:decodeCourse(course)
    course=''
    game=race(roster,seed??Math.floor(Math.random()*4294967296),settings)
    round++
    epoch=clock()+3000
    onStart?.(trial?[]:roster.filter(p=>p.bot==null).map(p=>p.id),3000)
    publish()
  }
  function handle(c,msg){
    const boss=c.id===host.id,p=rider(c.id)
    if(game?.done)show.handle(msg,boss,!!p&&!p.dnf)
    if(msg.type==='move'&&p&&!p.dnf&&!game.done&&msg.round===round&&
       [-1,0,1].includes(msg.dir)&&Number.isSafeInteger(msg.seq)&&msg.seq>p.seq&&
       Number.isInteger(msg.tick)&&msg.tick<=game.tick+12&&msg.tick>=game.tick-30){
      advance()
      if(!game.done&&msg.tick>=game.tick-30){
        p.dir=msg.dir;p.seq=msg.seq;p.inputAt=game.tick
        const status=command(p,game.pads,game.tick,game.settings,msg.key)
        // A later steering packet can acknowledge several different jump attempts.
        if(msg.key==='jump'&&online(c))c.ws.send(JSON.stringify({
          type:'jumpResult',round,seq:p.seq,tick:game.tick,status
        }))
      }
    }
    if(!boss)return
    if(msg.type==='settings'&&!game&&msg.round===round&&typeof msg.key==='string'&&Object.hasOwn(settings,msg.key)){
      const allowed=msg.key==='timeRate'?trialRates:msg.key==='seconds'?durations:[0,1,2]
      if(allowed.includes(msg.value)){
        settings[msg.key]=msg.value
        if(trial&&settings.seconds<120)settings.timeRate=0
        publish()
      }
      return
    }
    // Scheduled party rounds always get a new course.
    if(msg.type==='course'&&!session&&!game&&msg.round===round){
      if(msg.code!==''&&decodeCourse(msg.code)==null)
        return c.ws.send(JSON.stringify({type:'error',message:'Ungültiger Turmcode.'}))
      course=msg.code.toUpperCase()
      return publish()
    }
    if(msg.type==='start'&&(!game||game.done&&!session)&&msg.round===round){
      const ws=c.ws,run=()=>{if(round===msg.round)start(ws,msg.same===true)}
      return beforeStart?beforeStart(ws,run):run()
    }
    if(msg.type==='lobby'&&game?.done&&!session&&msg.round===round){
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
          while(bots.some(b=>b.id==='hr-ki-'+n))n++
          bots.push({id:'hr-ki-'+n,get name(){return botName(this.id)},bot:bots.at(-1)?.bot??msg.level})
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
    if(p&&!game.done&&p.finish==null)p.dnf=true
    publish()
  }
  function disconnect(c,explicit){
    // Settle all ticks up to the disconnect before clearing the held
    // direction or marking a rider as withdrawn.
    advance()
    c.ws=null
    const p=rider(c.id)
    if(p){p.dir=0;p.online=false}
    if(explicit)return drop(c)
    // The party may hand leadership to a guest during this grace period.
    // Start the same 15 s deadline at socket loss for the outgoing host.
    c.timeout=setTimeout(()=>{
      if(c.id===host.id)return
      advance()
      drop(c)
    },15000).unref()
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
    const c=clients.get(user.id)??seat(user)
    if(game&&!online(c))advance()
    const old=c.ws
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
    if(rider(c.id))rider(c.id).online=true
    updateUser(user)
  }
  const timer=setInterval(()=>{
    if(!closed&&game&&!game.done){advance();if(!game.done)publish(true)}
  },50).unref()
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
  return {returnToLobby,debugState:()=>game,status,watch,connect,beforeLeave:advance,leave,close,updateUser,
    leaderChanged:()=>publish(),presentationDone:show.finished}
}
