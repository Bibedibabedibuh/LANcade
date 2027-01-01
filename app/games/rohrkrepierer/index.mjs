import {createBotNames} from '../../bot-names.mjs'
import {Presentation} from '../../presentation.mjs'
import {roundAwards} from './awards.mjs'
import {HZ,lead,TEAMS} from '../../public/rohrkrepierer/rules.js'
import {rotation,teamPlan} from './lineup.mjs'
import {match,tick,input,result} from './engine.mjs'
import {defaults,changeRules} from '../../public/rohrkrepierer/turn-settings.js'

const online=c=>c.ws?.readyState===1
const seat=({id,name,avatar,profileColor})=>({id,name,avatar,profileColor})
export function createGame({host,session=false,broadcastView,onChange,beforeStart,onStart,onResult,clock=()=>performance.now()}){
  const show=new Presentation(session),clients=new Map([[host.id,seat(host)]]),bots=[]
  const botName = createBotNames(() => clients.values(), () => bots)
  const settings={map:0,duration:180,wind:5,bounty:2,mode:0,teams:2,tiebreak:0,...defaults}
  const rotate=rotation()
  let composition,revision=0,confirmed=-1
  function preview(roster=lineup().filter(p=>p.online)){
    const key=JSON.stringify([settings.mode,settings.teams,roster.map(p=>[p.id,p.bot])])
    if(key!==composition){composition=key;revision++}
    if(settings.mode!==TEAMS)return
    const plan=teamPlan(roster,settings.teams)
    return {...plan,revision,blocked:!!plan.missing&&!session&&confirmed!==revision,
      canAdd:!game&&!session&&clients.size+bots.length+plan.missing<=12,level:bots.at(-1)?.bot}
  }
  let version=-1,fullAt=-1
  let game,epoch,closed=false,round=0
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
    const full=game&&(!frame||version<0||game.tick-fullAt>=60||game.done)
    const changes=[]
    if(game&&!full&&game.rev!==version){
      game.changes.forEach((v,i)=>{if(v>version)changes.push([i,game.columns[i]])})
    }
    const players=game?game.players.map(({damage,records,hit,think,moveUntil,want,goal,last,profileColor,salvo,comparison,loss,lastKO,block,absorb,...p})=>p):lineup()
    const state={phase:status().phase,round,session,hostId:host.id,players,settings,report:show.snapshot()}
    if(!game||game.done)state.plan=preview()
    if(game){
      state.wanted=lead(players,game.bounty).wanted
      const {last,sudden,spinAt,roulette,nextRoll}=game
      Object.assign(state,{last,sudden,spinAt,roulette,nextRoll,turn:game.turn})
      const {tick,end,wind,rev,foam,shots,packs,zones,squads,events,L}=game
      Object.assign(state,{tick,end,wind,rev,foam,shots,packs,zones,squads,events,L,base:version,changes,columns:full?game.columns:undefined})
      if(full)fullAt=tick
      version=rev
    }
    const encode=state=>JSON.stringify({type:'state',state},(_,v)=>typeof v==='number'&&!Number.isInteger(v)?Math.round(v*100)/100:v)
    const shared=encode(state)
    let recovery
    // Both channels can reuse the same public baseline. Never cache personal data.
    const snapshot=()=>!game||full?shared:(recovery??=encode({...state,columns:game.columns,changes:[]}))
    broadcastView?.(shared,!!game?.done&&!frame,snapshot)
    for(const c of clients.values())if(online(c)){
      if(!frame||c.ws.bufferedAmount<65536){
        // A skipped delta invalidates only this socket's terrain baseline.
        const data=c.needsFull?snapshot():shared
        c.needsFull=false
        const p=rider(c.id)
        const comparison=!game?.done&&p?.comparison||undefined
        const lastKO=p?.lastKO
        const block=p?.block&&!game.done&&game.tick-p.block.t<39?p.block:undefined
        // Append private fields only to the owner's copy of the shared frame.
        c.ws.send(comparison||lastKO||block?data.slice(0,-2)+',"personal":'+JSON.stringify({comparison,lastKO,block})+'}}':data)
      }
      else c.needsFull=true
    }
    if(!frame)onChange?.()
  }
  function advance(){
    if(!game||game.done)return
    const now=clock()
    while(!game.done&&game.tick<Math.floor((now-epoch)*HZ/1000)){
      // Extend the match clock equally for all peers during impact slow motion.
      if(game.turn?.slowUntil>game.tick)epoch+=1000/HZ
      tick(game)
    }
    if(!game.done)return
    for(const p of game.players)if(!p.online&&p.bot==null)p.dnf=true
    const awards=roundAwards(game.players,game.seed)
    show.begin(game.players.length,awards,()=>publish(true))
    publish()
    onResult?.({...result(game.players),presentationDone:show.finished})
  }
  function start(ws,expected){
    if(closed||clients.get(host.id)?.ws!==ws||game&&(!game.done||session))return
    const roster=lineup().filter(p=>p.online)
    if(preview(roster)?.blocked||expected!==revision)return publish()
    if(roster.length<2)return ws.send(JSON.stringify({type:'error',message:'Lade jemanden ein oder füge einen Bot hinzu.'}))
    show.stop()
    game=match(roster,settings,Math.floor(Math.random()*4294967296),settings.mode===TEAMS?undefined:rotate(roster))
    round++
    epoch=clock()+3000
    onStart?.(roster.filter(p=>p.bot==null).map(p=>p.id),3000)
    publish()
  }
  function handle(c,msg){
    const boss=c.id===host.id,p=rider(c.id)
    if(game?.done)show.handle(msg,boss,!!p&&!p.dnf)
    if(msg.type==='input'&&p&&!game.done&&msg.round===round){
      advance()
      input(game,p,msg)
    }
    if(!boss)return
    if(msg.type==='acceptTeams'&&(!game||game.done)&&preview()?.blocked&&msg.revision===revision){
      confirmed=revision
      return publish()
    }
    if(!game&&msg.type==='settings'){
      changeRules(settings,msg)
      for(const [k,allowed] of Object.entries({map:[0,1,2],duration:[120,180,240,300],wind:[0,2,5,8],
        bounty:[0,1,2],mode:[0,1,2,3],teams:[2,3,4],tiebreak:[0,1]}))
        if(allowed.includes(msg[k]))settings[k]=msg[k]
      if(settings.combat&&settings.turnWind&&!settings.wind)settings.wind=5
      publish()
    }
    if(msg.type==='start'&&(!game||game.done&&!session)&&msg.round===round){
      if(preview()?.blocked)return publish()
      const ws=c.ws,expected=revision,run=()=>{if(round===msg.round)start(ws,expected)}
      return beforeStart?beforeStart(ws,run):run()
    }
    if(msg.type==='lobby'&&game?.done&&!session){
      return returnToLobby()
    }
    if(msg.type!=='bot'||game)return
    const i=bots.findIndex(b=>b.id===msg.id)
    if(msg.action==='clear')bots.length=0
    else if(msg.action==='remove'&&i>=0)bots.splice(i,1)
    else if([0,1,2].includes(msg.level)){
      if(msg.action==='level'&&i>=0)bots[i].bot=msg.level
      if(['add','fill','balance'].includes(msg.action)){
        const plan=msg.action==='balance'?preview():null
        if(msg.action==='balance'&&(!plan?.canAdd||!plan.missing||msg.revision!==revision))return publish()
        let remaining=plan?.missing??(msg.action==='add'?1:12)
        while(remaining-->0&&bots.length+clients.size<12){
          let n=1
          while(bots.some(b=>b.id==='rk-ki-'+n))n++
          bots.push({id:'rk-ki-'+n,get name(){return botName(this.id)},bot:bots.at(-1)?.bot??msg.level})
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
    c.ws=null
    const p=rider(c.id)
    if(p){p.dir=0;p.since=null;p.online=false}
    if(c.id!==host.id){
      if(explicit)return drop(c)
      c.timeout=setTimeout(()=>drop(c),15000).unref()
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
    const c=clients.get(user.id)??seat(user)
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
  return {returnToLobby,
    debugState:()=>game,
    status,watch,connect,leave,close,updateUser,presentationDone:show.finished}
}
