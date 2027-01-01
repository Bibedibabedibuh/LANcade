import {createBotNames} from '../../bot-names.mjs'
import {Presentation} from '../../presentation.mjs'
import {match,tick,input,result,awards} from './engine.mjs'
import {VERSION,sectors} from '../../public/vectorfall/rules.js'

const online=c=>c.ws?.readyState===1
const seat=({id,name,avatar,profileColor})=>({id,name,avatar,profileColor})
export function createGame({host,session=false,broadcastView,onChange,beforeStart,onStart,onResult,clock=()=>performance.now()}){
  const show=new Presentation(session),clients=new Map([[host.id,seat(host)]]),bots=[]
  const botName = createBotNames(() => clients.values(), () => bots)
  const settings={mode:session?'standard':'solo',sector:-1,tempo:100,protect:15,events:true,repeat:false}
  let round=0,game,closed=false,epoch,previous,revision=0,closingAt,closingTicks
  const rider=id=>game?.players.find(p=>p.id===id)
  const lineup=()=>[...Array.from(clients.values(),c=>({...seat(c),ship:c.ship??0,online:online(c)})),...bots]
  function adjust(){
    revision++
    bots.splice(Math.max(0,12-clients.size))
    if(session||clients.size+bots.length>1){
      if(settings.mode==='solo')settings.mode='standard'
      settings.repeat=false
    }else settings.mode='solo'
  }
  function status(){
    const players=game?.players??lineup()
    return {phase:!game?'lobby':game.reported?'finished':'running',count:players.length,max:12,
      playerIds:players.filter(p=>p.bot==null).map(p=>p.id),names:players.map(p=>p.name),
      spectate:true,replaceable:!game&&bots.length>0}
  }
  const botsOnly=()=>game&&!game.done&&game.players.every(p=>p.exit!=null||p.bot!=null)
  function publish(frame=false){
    if(closed)return
    const state={phase:status().phase,round,session,hostId:host.id,players:game?.players??lineup(),
      settings,report:show.snapshot(),version:VERSION,previous}
    if(game)Object.assign(state,{tick:game.t,closing:game.done&&!game.reported?Math.max(0,closingTicks-(closingAt-clock())*.06):undefined,seed:game.seed,cursor:game.cursor,duel:game.duel,sudden:game.sudden})
    if(botsOnly())state.botFinish=game.skipping?'pending':'available'
    const data=JSON.stringify({type:'state',state})
    broadcastView?.(data,!!game?.done&&!frame,()=>data)
    for(const c of clients.values())if(online(c)&&(!frame||!(c.ws.bufferedAmount>65536)))c.ws.send(data)
    if(!frame)onChange?.()
  }
  // Run the same deterministic simulation in short chunks so other rooms,
  // reconnects and the party server can continue servicing their sockets.
  function finishBots(race){
    if(closed||game!==race||game.reported)return
    const end=game.t+180
    while(!game.done&&game.t<end)tick(game)
    if(!game.done)return setImmediate(finishBots,race)
    advance()
  }
  function advance(){
    if(!game||game.reported||game.skipping&&!game.done)return
    const target=Math.floor((clock()-epoch)*.06)
    while(game.t<target&&!game.done)tick(game)
    if(!game.done)return
    if(!game.skipping&&!closingAt){
      // A multiplayer winner gets a short victory shot after the last blast.
      // Keep game.t, awards and distances frozen while all screens watch.
      closingTicks=game.players.length>1&&game.players.some(p=>p.exit==null)?144:54
      closingAt=clock()+closingTicks/.06
    }
    if(!game.skipping&&clock()<closingAt)return
    game.reported=true
    previous=game.seed
    show.begin(game.players.length,awards(game.players),()=>publish(true))
    publish()
    onResult?.({...result(game.players),presentationDone:show.finished})
  }
  function start(ws,rev,expected){
    if(closed||clients.get(host.id)?.ws!==ws||round!==expected||rev!==revision||game&&(!game.done||session))return
    const roster=lineup().filter(p=>p.online)
    if(!roster.length||roster.length>12||new Set(roster.map(p=>p.id)).size!==roster.length||
      (settings.mode==='solo'?session||roster.length!==1:roster.length<2))return publish()
    show.stop()
    game=match(roster,{...settings},settings.repeat&&previous!=null?previous:Math.floor(Math.random()*4294967296))
    closingAt=null
    round++;epoch=clock()+3000
    onStart?.(roster.filter(p=>p.bot==null).map(p=>p.id),3000)
    publish()
  }
  function handle(c,m){
    const boss=c.id===host.id,p=rider(c.id)
    if(game?.reported)show.handle(m,boss,!!p)
    if(m.type==='input'&&p&&!game.done&&m.round===round){advance();input(game,p,m);return}
    if(!game&&m.type==='ship'&&Number.isInteger(m.ship)&&m.ship>=0&&m.ship<12&&m.ship!==c.ship){
      c.ship=m.ship;return publish()
    }
    if(!boss)return
    if(m.type==='skipBots'){
      if(m.round!==round||!botsOnly()||game.skipping)return
      game.skipping=true
      publish(true)
      setImmediate(finishBots,game)
      return
    }
    if(m.type==='start'&&m.round===round&&(!game||game.done&&!session&&show.done)){
      const ws=c.ws,rev=revision,run=()=>start(ws,rev,m.round)
      return beforeStart?beforeStart(ws,run):run()
    }
    if(m.type==='lobby'&&game?.reported&&!session&&show.done){
      return returnToLobby()
    }
    if(game)return
    if(m.type==='settings'){
      const allowed={mode:['standard','pure','hard','solo'],sector:[-1,...sectors.keys()],tempo:[85,100,115],protect:[0,15,30],events:[true,false],repeat:[true,false]}
      for(const [k,values] of Object.entries(allowed))if(values.includes(m[k]))settings[k]=m[k]
      if(settings.mode==='solo'&&(session||clients.size+bots.length>1))settings.mode='standard'
      if(settings.mode!=='solo'||previous==null)settings.repeat=false
      revision++;return publish()
    }
    if(m.type!=='bot')return
    const i=bots.findIndex(b=>b.id===m.id)
    if(m.action==='clear')bots.length=0
    if(m.action==='remove'&&i>=0)bots.splice(i,1)
    if(m.action==='level'&&i>=0&&[0,1,2].includes(m.level))bots[i].bot=m.level
    if(['add','fill'].includes(m.action)){
      while(clients.size+bots.length<12){
        let n=1
        while(bots.some(b=>b.id==='vf-'+n))n++
        bots.push({id:'vf-'+n,get name(){return botName(this.id)},
          bot:bots.at(-1)?.bot??1,online:true,ship:n,avatar:n})
        if(m.action==='add')break
      }
    }
    adjust();publish()
  }
  function drop(c){
    if(closed||online(c)||clients.get(c.id)!==c)return
    clients.delete(c.id)
    if(!game)adjust()
    publish()
  }
  function disconnect(c,explicit){
    c.ws=null;revision++
    const p=rider(c.id)
    if(p){p.low=false;p.queue=p.lift=-1;p.online=false}
    if(explicit)return drop(c)
    c.timeout=setTimeout(()=>drop(c),15000).unref()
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
    if(game&&!rider(user.id)||!clients.has(user.id)&&clients.size>=12)return ws.close(4004)
    const c=clients.get(user.id)??seat(user),old=c.ws,fresh=!clients.has(c.id)
    clearTimeout(c.timeout);c.ws=ws;clients.set(c.id,c)
    if(!game&&fresh)adjust()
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
    if(!closed&&game&&!game.reported&&!game.skipping){advance();if(!game.reported)publish(true)}
  },50).unref()
  function close(){
    closed=true;clearInterval(timer);show.stop()
    for(const c of clients.values()){clearTimeout(c.timeout);c.ws?.close(4001)}
    clients.clear()
  }
  function returnToLobby(){
    game=null;show.stop();adjust();publish()
  }
  return {returnToLobby,
    debugState:()=>game,
    status,watch,connect,leave,close,updateUser,presentationDone:show.finished}
}

