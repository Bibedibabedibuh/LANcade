import {createBotNames} from '../../bot-names.mjs'
import {Presentation} from '../../presentation.mjs'
import {Match,defaults,configure} from './match.mjs'
import {MAX_HANDICAP,FAST_SPEED,OUTRO_MS} from '../../public/brickstorm/pieces.js'

export function createGame({broadcastView,beforeStart,onStart,onPause,onAbort,host,session,onChange,onResult}){
  const clients=new Map(),bots=[],options={...defaults}
  const botName = createBotNames(() => clients.values(), () => bots)
  const handicaps=new Map()
  const podium=new Presentation(session)
  let choice,askedRound
  let match,gameNo=0,closed=false,previous=performance.now(),carry=0,fast=false
  const phase=()=>!match?'waiting':match.phase==='break'?'running':match.phase
  const seats=()=>[...clients.values()].sort((a,b)=>Number(b.id===host.id)-Number(a.id===host.id)).concat(bots).slice(0,12)
  const roster=()=>match?.players||seats()
  const lineup=()=>seats().map(({id,name,team,level})=>({id,name,team,level,handicap:handicaps.get(id)??0}))
  const balance=()=>Number(seats().filter(p=>p.team===0).length>seats().filter(p=>p.team===1).length)
  function trim(){
    const removed=bots.splice(Math.max(0,12-clients.size-Number(!clients.has(host.id))))
    for(const bot of removed)handicaps.delete(bot.id)
  }
  function send(ws,data,client){
    if(ws.readyState!==1||ws.bufferedAmount>=65536)return
    // Private [signed sequence, milliseconds on host] pairs. Keep the shared
    // snapshot serialized once, even when several players are measuring.
    const pending=client?.timings
    if(pending?.length){
      if(match?.round===client.timingRound&&gameNo===client.timingGame){
        const now=performance.now()
        for(let i=1;i<pending.length;i+=2)pending[i]=Math.round(now-pending[i])
        data=data.slice(0,-1)+',"d":'+JSON.stringify(pending)+'}'
      }
      pending.length=0
    }
    ws.send(data)
  }
  function broadcast(change=false){
    const frame=match?match.view():{phase:'waiting',players:lineup().map(({level,...p})=>({...p,cpu:level}))}
    frame.report=podium.snapshot()
    if(choice)frame.scoreChoice={id:choice.id,win:choice.win,ms:Math.max(0,choice.until-performance.now())}
    const data=JSON.stringify({...frame,gameNo,session,options,fast})
    broadcastView?.(data)
    for(const c of clients.values())send(c.ws,data,c)
    if(change)onChange()
  }
  function endRound(){
    fast=false
    carry=0
    podium.begin(match.players.length,match.awards,broadcast,OUTRO_MS,{settle:match.phase==='finished'})
    if(options.auto)for(const p of match.players)if(!p.quit)handicaps.set(p.id,p.nextHandicap)
    if(match.phase==='break')onPause?.(true)
    if(onResult&&match.phase==='finished'){
      onResult({places:match.places,dnfIds:match.players.filter(p=>p.quit&&p.level===undefined).map(p=>p.id),
        participants:match.players.filter(p=>p.level===undefined).map(p=>p.id),presentationDone:podium.finished})
    }
  }
  function winsWithBonuses(id){
    const {order}=match.roundResult()
    return order[0].id===id&&order[1]?.rank!==1
  }
  function offerFinish(now){
    if(askedRound===match.round)return
    const id=match.scoreLeader()
    if(!id||!clients.has(id))return
    choice={id,win:winsWithBonuses(id),until:now+10000}
    askedRound=match.round
    carry=0
    onPause?.(true)
  }
  function answer(finish){
    choice=null
    previous=performance.now()
    if(finish){
      match.finishRound()
      endRound()
    }else onPause?.(false)
    broadcast(match.phase==='finished')
  }
  function command(c,m){
    if(!m||typeof m!=='object')return
    if(m.type==='scoreChoice'){
      if(!choice||choice.id!==c.id||m.gameNo!==gameNo||m.round!==match.round||typeof m.finish!=='boolean')return
      return answer(m.finish&&performance.now()<choice.until)
    }
    if(m.type==='input'){
      if(choice||!match||m.gameNo!==undefined&&m.gameNo!==gameNo||m.round!==undefined&&m.round!==match.round)return
      // Optional for older clients. Sequence numbers are scoped to this socket.
      if(m.seq!==undefined){
        if(!Number.isSafeInteger(m.seq)||m.seq<=(c.lastInput??0))return
        c.lastInput=m.seq
      }
      const p=match.players.find(p=>p.id===c.id)
      if(m.d!==1||!m.seq||!p||match.phase!=='running')return match.input(p,m.action,m.id,m.column)
      const received=performance.now(),before=p.board.inputs
      match.input(p,m.action,m.id,m.column)
      if(c.timingGame!==gameNo||c.timingRound!==match.round){
        c.timings=[]
        c.timingGame=gameNo
        c.timingRound=match.round
      }
      if(c.timings.length>=128)c.timings.splice(0,2)
      c.timings.push(p.board.inputs>before?m.seq:-m.seq,received)
      return
    }
    if(podium.active){
      if(podium.handle(m,c.id===host.id,match.players.some(p=>p.id===c.id&&!p.quit)))return
      if(!podium.done)return
    }
    if(c.id!==host.id)return
    if(!match){
      const player=seats().find(p=>p.id===m.id)
      if(m.type==='set')configure(options,m.key,m.value)
      else if(m.type==='team'&&player&&[0,1].includes(m.team))player.team=m.team
      else if(m.type==='handicap'&&player&&Number.isInteger(m.value)&&m.value>=0&&m.value<=MAX_HANDICAP){
        handicaps.set(player.id,m.value)
      }else if(m.type==='clearBots'){
        for(const p of bots)handicaps.delete(p.id)
        bots.length=0
      }else if(m.type==='remove'&&bots.includes(player)){
        handicaps.delete(player.id)
        bots.splice(bots.indexOf(player),1)
      }else if(m.type==='bot'&&[0,1,2].includes(m.level)){
        if(m.id&&bots.includes(player))player.level=m.level
        else if(!m.id){
          const limit=m.fill?12:Math.min(12,seats().length+1)
          while(seats().length<limit){
            let i=1
            while(bots.some(b=>b.id==='bot'+i))i++
            const previous=bots.at(-1),id='bot'+i
            // A single addition copies the last seat. Bulk fill balances each new seat.
            const team=!m.fill&&previous&&options.goal==='team'?previous.team:balance()
            if(previous&&handicaps.has(previous.id))handicaps.set(id,handicaps.get(previous.id))
            bots.push({id,get name(){return botName(this.id)},level:previous?.level??m.level,team})
          }
        }
      }else if(m.type==='start'){
        const players=lineup()
        if(players.length<2||options.goal==='team'&&new Set(players.map(p=>p.team)).size<2)return
        gameNo++
        askedRound=undefined
        match=new Match(players,options)
        onStart?.(players.filter(p=>p.level===undefined).map(p=>p.id))
        previous=performance.now();carry=0
      }else return
    }else if(m.type==='reset'&&!session){onAbort?.();return returnToLobby()}
    else if(m.type==='fast'&&match.phase==='running'&&match.players.every(p=>p.level!==undefined||p.board.out)){
      fast=!fast
      carry%=40
    }
    else return
    broadcast(true)
  }
  const timer=setInterval(()=>{
    if(phase()!=='running')return
    const now=performance.now(),delta=Math.min(500,now-previous)
    previous=now
    if(choice){
      if(now>=choice.until)return answer(false)
      return broadcast()
    }
    if(podium.active&&!podium.done)return
    for(const p of match.players){
      if(p.level!==undefined||clients.has(p.id))continue
      if((p.offline+=delta)>=15000)p.quit=p.board.out=true
    }
    carry+=delta*(fast?FAST_SPEED:1)
    // Bound the work on slower hosts without skipping simulation steps.
    if(fast)carry=Math.min(carry,80*FAST_SPEED)
    while(carry>=40){
      const wasRunning=match.phase==='running'
      match.step(40)
      carry-=40
      if(wasRunning&&match.phase!=='running'){endRound();break}
      if(match.phase==='running'&&podium.active){podium.stop();onPause?.(false)}
      if(options.goal==='score'){
        offerFinish(now)
        if(choice)break
      }
      if(fast&&performance.now()-now>=24)break
    }
    const done=match.phase==='finished'
    broadcast(done)
  },40)
  function remove(id,quit){
    clients.delete(id)
    if(quit)handicaps.delete(id)
    const p=match?.players.find(p=>p.id===id)
    if(quit&&p&&phase()==='running')p.quit=p.board.out=true
    if(quit&&choice&&p){
      if(choice.id===id){
        choice=null
        onPause?.(false)
      }else{
        match.trackRanks()
        choice.win=winsWithBonuses(choice.id)
      }
    }
    broadcast(true)
  }
  function returnToLobby(){
    match=null;choice=null;podium.stop();fast=false;trim()
    broadcast(true)
  }
  return {returnToLobby,
    debugState:()=>match,
    presentationDone:podium.finished,leaderChanged:broadcast,
    watch(ws,user){
      send(ws,JSON.stringify({you:user.id}))
      broadcast()
    },
    connect(ws,user){
      const p=match?.players.find(p=>p.id===user.id)
      if(p)p.offline=0
      const c={...user,ws,team:p?.team??clients.get(user.id)?.team??balance()}
      clients.set(c.id,c)
      if(!match)trim()
      send(ws,JSON.stringify({you:c.id}))
      broadcast(true)
      ws.on('message',raw=>{
        if(closed||clients.get(c.id)!==c)return
        let msg
        try{msg=JSON.parse(raw)}catch{return}
        if(c.id===host.id&&msg?.type==='start'&&beforeStart)return beforeStart(ws,()=>command(c,msg))
        command(c,msg)
      })
      ws.on('close',()=>{if(!closed&&clients.get(c.id)===c)remove(c.id,false)})
    },
    leave(user){remove(user.id,true)},
    updateUser(user){
      for(const p of [clients.get(user.id),match?.players.find(p=>p.id===user.id)])if(p)p.name=user.name
      broadcast(true)
    },
    status(){
      const players=roster().filter(p=>p.level===undefined)
      return {phase:phase(),count:roster().length,max:12,names:players.map(p=>p.name),
        playerIds:players.map(p=>p.id),spectate:true,replaceable:!match&&bots.length>0}
    },
    close(){closed=true;podium.stop();clearInterval(timer);clients.clear()}
  }
}
