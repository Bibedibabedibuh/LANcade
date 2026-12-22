import {advanceReport} from '../../presentation.mjs'
import {Match,defaults,configure} from './match.mjs'
import {MAX_HANDICAP,FAST_SPEED} from '../../public/brickstorm/pieces.js'
import {showDuration,showStep} from '../../public/reveal.js'

export function createGame({broadcastView,beforeStart,onStart,onPause,onAbort,host,session,onChange,onResult}){
  const clients=new Map(),bots=[],options={...defaults}
  const handicaps=new Map()
  let match,report,closed=false,previous=performance.now(),carry=0,fast=false
  const phase=()=>!match?'waiting':match.phase==='break'?'running':match.phase
  const seats=()=>[...clients.values()].sort((a,b)=>Number(b.id===host.id)-Number(a.id===host.id)).concat(bots).slice(0,12)
  const roster=()=>match?.players||seats()
  const lineup=()=>seats().map(({id,name,team,level})=>({id,name,team,level,handicap:handicaps.get(id)??0}))
  const balance=()=>Number(seats().filter(p=>p.team===0).length>seats().filter(p=>p.team===1).length)
  function trim(){
    const removed=bots.splice(Math.max(0,12-clients.size-Number(!clients.has(host.id))))
    for(const bot of removed)handicaps.delete(bot.id)
  }
  function send(ws,data){
    if(ws.readyState===1&&ws.bufferedAmount<65536)ws.send(data)
  }
  function broadcast(change=false){
    const frame=match?match.view():{phase:'waiting',players:lineup().map(({level,...p})=>({...p,cpu:level}))}
    if(report)frame.report={step:report.step,elapsed:performance.now()-report.start,unlock:report.unlock}
    const data=JSON.stringify({...frame,session,options,fast})
    broadcastView?.(data)
    for(const c of clients.values())send(c.ws,data)
    if(change)onChange()
  }
  function reportDone(){
    return showStep(match.players.length,match.awards.length,performance.now()-report.start,report.step).done
  }
  function endRound(){
    fast=false
    carry=0
    report={start:performance.now(),step:0,unlock:0}
    if(options.auto)for(const p of match.players)if(!p.quit)handicaps.set(p.id,p.nextHandicap)
    if(match.phase==='break')onPause?.(true)
    if(onResult&&match.phase==='finished'){
      const presentationDone=session&&match.awards.length?new Promise(resolve=>{report.resolve=resolve}):undefined
      onResult({places:match.places,dnfIds:match.players.filter(p=>p.quit&&p.level===undefined).map(p=>p.id),participants:match.players.filter(p=>p.level===undefined).map(p=>p.id),
        presentationDone,presentationMs:presentationDone?0:showDuration(match.players.length)})
    }
  }
  function command(c,m){
    if(!m||typeof m!=='object')return
    if(m.type==='input'){
      match?.input(match.players.find(p=>p.id===c.id),m.action,m.id,m.column)
      return
    }
    if(report){
      if(advanceReport(report,m,{duration:showDuration(match.players.length),awards:match.awards.length,
        round:match.round,session,host:c.id===host.id,participant:match.players.some(p=>p.id===c.id)})){
        broadcast()
        if(reportDone())report.resolve?.()
        return
      }
      if(!reportDone())return
    }
    if(c.id!==host.id)return
    if(!match){
      const player=seats().find(p=>p.id===m.id)
      if(m.type==='set')configure(options,m.key,m.value)
      else if(m.type==='team'&&player&&[0,1].includes(m.team))player.team=m.team
      else if(m.type==='handicap'&&player&&Number.isInteger(m.value)&&m.value>=0&&m.value<=MAX_HANDICAP){
        handicaps.set(player.id,m.value)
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
            bots.push({id:'bot'+i,name:'Bot '+i,level:m.level,team:balance()})
          }
        }
      }else if(m.type==='start'){
        const players=lineup()
        if(players.length<2||options.goal==='team'&&new Set(players.map(p=>p.team)).size<2)return
        match=new Match(players,options)
        onStart?.(players.filter(p=>p.level===undefined).map(p=>p.id))
        previous=performance.now();carry=0
      }else return
    }else if(m.type==='reset'&&!session){onAbort?.();match=null;report=null;fast=false;trim()}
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
    if(report&&!reportDone())return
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
      if(match.phase==='running'&&report){report=null;onPause?.(false)}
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
    broadcast(true)
  }
  return {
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
    close(){closed=true;clearInterval(timer);clients.clear()}
  }
}
