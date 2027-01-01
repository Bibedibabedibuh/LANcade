import {validBotLevel} from '../../public/bot-levels.js'
import {createBotNames} from '../../bot-names.mjs'
import {Presentation} from '../../presentation.mjs'
import {Board,STEP,hint} from './board.mjs'
import {createCPU} from './cpu.mjs'
import {MAX_START,LOSS_MS,difficulties,FAST_FORWARD,handicaps} from '../../public/panic/rules.js'
import {awardRound,standings} from '../../public/panic/standings.js'

const modes={
  endless:[1,1],time:[1,12],royale:[2,12],training:[1,1]
}
// Keep the initial seating order. Removing any number of eliminated players
// connects each survivor to the next surviving seat, never to themselves.
function linkTargets(players){
  const live=players.filter(p=>!p.board.out)
  for(const p of players){
    p.target=null
    if(p.board.out)p.board.preview=[]
  }
  if(live.length>1)live.forEach((p,i)=>p.target=live[(i+1)%live.length])
}
export function ranking(players,battle,awards=[]){
  const rows=players.map(p=>({id:p.id,quit:p.quit,score:p.board.score,eliminated:p.eliminated}))
  const places=[]
  for(const p of standings(rows,battle,awards))if(p.rank)(places[p.rank-1]??=[]).push(p.id)
  return places
}
// Record only score changes. Comparing simultaneous scores after the round
// excludes quitters and avoids a transient lead due to seat order.
export function finishStats(players,history,elapsed){
  const active=players.flatMap((p,i)=>p.quit?[]:[i])
  const gaps=players.map(()=>0),before=players.map(()=>0)
  const cutoff=elapsed-Math.min(elapsed/5,15000)
  for(const {at,scores} of history){
    const lead=Math.max(0,...active.map(i=>scores[i]))
    for(const i of active){
      gaps[i]=Math.max(gaps[i],lead-scores[i])
      if(at<cutoff)before[i]=scores[i]
    }
  }
  const lead=Math.max(0,...active.map(i=>players[i].board.score))
  for(const [i,{board,id}] of players.entries()){
    const s=board.stats
    s.comeback=Math.max(0,gaps[i]-(lead-board.score))
    s.finishPoints=board.score-before[i]
    s.precision=s.swaps>=10?Math.round(10000*s.directHits/s.swaps)/100:null
    s.knockouts=players.filter(p=>!p.quit&&p.board.knockedOutBy===id).length
  }
}
export function createGame({broadcastView,beforeStart,onStart,onPause,onAbort,host,session,onChange,onResult}){
  const clients=new Map()
  const botName = createBotNames(() => clients.values(), () => bots)
  const bots=[]
  const scoreHistory=[]
  let phase='waiting',mode='time',players=[],elapsed=0,places=[],round=0,startLevel=1,gameLevel=1
  let paused=false,fast=false,closed=false,previous=performance.now(),carry=0
  const podium=new Presentation(session)
  let duelAt=null,duelIds
  function retarget(){
    linkTargets(players)
    const live=players.filter(p=>!p.board.out)
    if(live.length===2&&duelAt===null){
      duelAt=Math.max(0,elapsed)
      duelIds=live.map(p=>p.id)
    }
  }
  const seats=()=>[...clients.values()].sort((a,b)=>Number(b.host)-Number(a.host))
  const battle=()=>mode==='royale'
  const allowsBots=()=>battle()||mode==='time'
  const canBalance=count=>battle()||mode==='time'&&count>1
  const playing=()=>phase==='waiting'?seats().concat(allowsBots()?bots:[]).slice(0,modes[mode][1]):players
  const solo=()=>players.filter(p=>!p.cpu).length===1
  function trimBots(){
    const humanCount=clients.size+Number(!clients.has(host.id))
    bots.splice(Math.max(0,12-humanCount))
  }
  function configureBot(msg){
    const valid=validBotLevel(msg.level)
    const i=bots.findIndex(b=>b.id===msg.id)
    if(msg.action==='clear')bots.length=0
    if(msg.action==='remove'&&i>=0)bots.splice(i,1)
    if(!valid)return
    if(msg.action==='level'&&i>=0)bots[i].level=msg.level
    if(msg.action==='add'||msg.action==='fill'){
      const max=msg.action==='fill'?12:Math.min(12,clients.size+bots.length+1)
      while(clients.size+bots.length<max){
        let n=1
        while(bots.some(b=>b.id==='cpu-'+n))n++
        const previous=bots.at(-1)
        bots.push({id:'cpu-'+n,get name(){return botName(this.id)},level:previous?.level??msg.level,handicap:previous?.handicap??0,avatar:n%5})
      }
    }
  }
  function snapshot(){
    const roster=playing()
    const report=podium.snapshot()
    return JSON.stringify({phase,mode,session,elapsed,paused,fast,round,places,startLevel,gameLevel,
      awards:report?.awards,duelAt:phase==='waiting'?undefined:duelAt,report,
      duelIds:report?duelIds:undefined,
      spectators:clients.size-roster.filter(p=>clients.has(p.id)).length,
      players:roster.map(({id,name,avatar,board,quit,level,target,eliminated,handicap})=>({
        handicap:canBalance(roster.length)?handicap||0:0,
        id,name,avatar,cpuLevel:level,target:target?.id,online:level!==undefined||clients.has(id),quit,...board?.view(),
        ...(report?board.stats:null),eliminated:report?eliminated:undefined
      }))})
  }
  function send(ws,data){
    if(ws.readyState===1&&(podium.active||ws.bufferedAmount<65536))ws.send(data)
  }
  function broadcast(change=false){
    const data=snapshot()
    broadcastView?.(data)
    for(const {ws} of clients.values())send(ws,data)
    if(change)onChange()
  }
  function finish(){
    if(phase!=='running')return
    phase='finished';paused=false;fast=false
    if(players.length>1)finishStats(players,scoreHistory,elapsed)
    scoreHistory.length=0
    const rows=players.map(p=>({id:p.id,quit:p.quit,eliminated:p.eliminated,
      score:p.board.score,best:p.board.best,clears:p.board.clears,...p.board.stats}))
    const awards=awardRound(rows,elapsed)
    places=ranking(players,battle(),awards)
    const loss=players.some(p=>!p.quit&&p.eliminated===elapsed)||mode==='time'&&!awards.length&&players.length>1
    const delay=loss?LOSS_MS:0
    podium.begin(players.length,awards,broadcast,delay,{round})
    onResult?.({places,dnfIds:players.filter(p=>p.quit&&!p.cpu).map(p=>p.id),
      participants:players.filter(p=>!p.cpu).map(p=>p.id),presentationDone:podium.finished})
    broadcast(true)
  }
  function checkEnd(){
    const alive=players.filter(p=>!p.board.out)
    if(alive.length<=(battle()?1:0)||mode==='time'&&elapsed>=120000)finish()
  }
  function quit(id){
    const p=players.find(p=>p.id===id)
    if(p&&phase==='running'){paused=false;onPause?.(false)}
    if(phase!=='running'||!p||p.board.out)return
    p.board.out=true;p.quit=true;p.eliminated=Math.max(0,elapsed)
    if(battle())retarget()
    checkEnd()
  }
  function start(){
    const roster=playing()
    if(phase!=='waiting'||roster.length<modes[mode][0]||session&&clients.size>modes[mode][1])return
    const seed=Math.floor(Math.random()*4294967296)
    players=roster.map(({id,name,avatar,level,handicap},i)=>{
      const percent=canBalance(roster.length)?handicap||0:0
      return {id,name,avatar,level,handicap:percent,board:new Board(seed,mode,startLevel,gameLevel,percent),offline:0,
        cpu:level===undefined?null:createCPU(level,seed^Math.imul(i+1,0x9e3779b9))}
    })
    scoreHistory.length=0
    phase='running';elapsed=mode==='training'?0:-3000;round++
    for(const client of clients.values())client.lastSwap=0
    duelAt=null;duelIds=undefined
    if(battle())retarget()
    if(mode!=='training')onStart?.(players.filter(p=>!p.cpu).map(p=>p.id),-elapsed)
    previous=performance.now();carry=0
  }
  function command(client,msg){
    if(!msg||typeof msg!=='object')return
    if(podium.active){
      if(podium.handle(msg,client.host,players.some(p=>p.id===client.id&&!p.quit)))return
      if(!podium.done)return
    }
    if(msg.type!=='input'&&msg.type!=='hint'){
      if(!client.host)return
      if(msg.type==='mode'&&phase==='waiting'&&typeof msg.mode==='string'&&Object.hasOwn(modes,msg.mode)){
        if(session&&modes[msg.mode][1]===1)return
        mode=msg.mode
      }else if(msg.type==='handicap'&&phase==='waiting'){
        const roster=playing()
        if(!canBalance(roster.length)||!handicaps.some(h=>h.percent===msg.percent))return
        if(msg.reset===true&&msg.percent===0){
          for(const player of roster)player.handicap=0
        }else{
          const player=roster.find(p=>p.id===msg.id)
          if(!player)return
          player.handicap=msg.percent
        }
      }else if(msg.type==='bot'&&phase==='waiting'&&allowsBots())configureBot(msg)
      else if(msg.type==='gameLevel'&&phase==='waiting'&&Number.isInteger(msg.level)&&
        msg.level>=0&&msg.level<difficulties.length)gameLevel=msg.level
      else if(msg.type==='speed'&&phase==='waiting'&&mode!=='training'&&
        Number.isInteger(msg.level)&&msg.level>=1&&msg.level<=MAX_START)startLevel=msg.level
      else if(msg.type==='duel'&&phase==='waiting'&&battle()&&clients.size===1&&!bots.length){
        configureBot({action:'add',level:msg.level})
        if(bots.length)start()
      }
      else if(msg.type==='start')start()
      else if(msg.type==='trainingResult'&&mode==='training'&&phase==='running')return finish()
      else if(msg.type==='reset'&&!session&&phase!=='waiting'){
        onAbort?.()
        return returnToLobby()
      }else if(msg.type==='pause'&&phase==='running'&&solo()&&elapsed>=0){
        paused=!paused
        if(paused)for(const p of players)p.board.raising=false
        onPause?.(paused)
      }
      else if(msg.type==='fast'&&phase==='running'&&players.every(p=>p.cpu||p.board.out)){
        fast=!fast
        previous=performance.now()
      }
      else return
      return broadcast(true)
    }
    if(phase!=='running'||elapsed<0||paused)return
    const p=players.find(p=>p.id===client.id)
    if(!p||p.board.out)return
    if(msg.type==='input'){
      if(msg.round!==undefined&&msg.round!==round)return
      if(msg.action==='swap'&&msg.swapId!==undefined){
        const {swapId}=msg
        if(msg.round!==round||!Number.isSafeInteger(swapId)||swapId<=client.lastSwap)return
        client.lastSwap=swapId
        p.board.input(msg,(status,index)=>{
          // A receipt belongs to this socket only. Unlike a replaceable
          // snapshot it must not be skipped when another frame is queued.
          if(clients.get(client.id)!==client||client.ws.readyState!==1)return
          client.ws.send(JSON.stringify({type:'swapResult',round,swapId,status,index,rowSeq:p.board.rowSeq,at:elapsed}))
        })
      }else p.board.input(msg)
    }
    if(mode==='training'&&msg.type==='hint'&&!p.board.motion){
      const i=hint(p.board.cells,p.board.blocks)
      if(i>=0)p.board.input({action:'select',x:i%6,y:Math.floor(i/6)})
      send(client.ws,JSON.stringify({hint:i}))
    }
  }
  function tick(){
    if(phase!=='running')return
    for(const p of players){
      if(p.cpu||p.board.out)continue
      if(clients.has(p.id))p.offline=0
      else if((p.offline+=STEP)>=15000)quit(p.id)
    }
    if(phase!=='running'||paused)return
    elapsed+=STEP
    if(elapsed<0)return
    let eliminated=false,scored=false
    for(const p of players){
      if(p.board.out)continue
      p.cpu?.(p.board,elapsed)
      const prior=p.board.score
      p.board.tick(elapsed,duelAt===null?0:elapsed-duelAt)
      if(p.board.score!==prior)scored=true
      if(p.board.clears&&p.board.stats.first===null)p.board.stats.first=elapsed
      if(p.board.out){p.eliminated=elapsed;eliminated=true}
    }
    if(scored&&players.length>1)scoreHistory.push({at:elapsed,scores:players.map(p=>p.board.score)})
    if(eliminated&&battle())retarget()
    checkEnd()
    if(phase!=='running')return
    if(battle())for(const p of players)if(p.target)p.board.sendTo(p.target.board,p.id)
  }
  const timer=setInterval(()=>{
    if(phase!=='running')return
    const now=performance.now()
    // Keep every simulation step, but bound catch-up work after a stall so
    // the host can pause or return to normal speed between batches.
    carry+=Math.min(now-previous,fast?STEP*2:500)*(fast?FAST_FORWARD:1)
    previous=now
    while(carry>=STEP&&phase==='running'){tick();carry-=STEP}
    if(phase==='running'&&!paused)broadcast()
  },STEP)
  function remove(id,explicit){
    clients.delete(id)
    const p=players.find(p=>p.id===id)
    if(p)p.board.raising=false
    if(explicit)quit(id)
    broadcast(true)
  }
  function returnToLobby(){
    podium.stop()
    players=[];phase='waiting';places=[];elapsed=0;paused=false;fast=false
    trimBots()
    broadcast(true)
  }
  return {returnToLobby,
    debugState:()=>({players,elapsed}),
    presentationDone:podium.finished,leaderChanged:broadcast,
    watch(ws,user){
      send(ws,JSON.stringify({you:user.id}))
      broadcast()
    },
    connect(ws,user){
      const player=players.find(p=>p.id===user.id)
      const handicap=player?.handicap??clients.get(user.id)?.handicap??0
      const client={...user,get host(){return user.id===host.id},ws,handicap,lastSwap:0}
      if(player){player.offline=0;player.board.raising=false;player.board.cursorSeq=0}
      clients.set(user.id,client)
      if(phase==='waiting')trimBots()
      send(ws,JSON.stringify({you:user.id}))
      broadcast(true)
      ws.on('message',raw=>{
        if(closed||clients.get(user.id)!==client)return
        let msg
        try{msg=JSON.parse(raw)}catch{return}
        if(client.id===host.id&&['start','duel'].includes(msg?.type)&&beforeStart)return beforeStart(ws,()=>command(client,msg))
        command(client,msg)
      })
      ws.on('close',()=>{
        if(!closed&&clients.get(user.id)===client)remove(user.id,false)
      })
    },
    leave(user){remove(user.id,true)},
    updateUser(user){
      for(const entry of [clients.get(user.id),players.find(p=>p.id===user.id)])
        if(entry)Object.assign(entry,user)
      broadcast(true)
    },
    status(){
      const roster=playing()
      const humans=roster.filter(p=>p.level===undefined)
      return {phase,names:humans.map(p=>p.name),playerIds:humans.map(p=>p.id),
        count:roster.length,max:modes[mode][1],spectate:true,
        replaceable:phase==='waiting'&&humans.length<roster.length,training:mode==='training'}
    },
    close(){closed=true;podium.stop();clearInterval(timer);clients.clear()}
  }
}
