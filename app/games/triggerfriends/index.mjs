import {createBotNames} from '../../bot-names.mjs'
import {options,defaults} from '../../public/triggerfriends/operations.js'
import {tacticalMatch,tacticalTick,tacticalInput,tacticalView} from './tactics.mjs'
import {randomInt} from 'node:crypto'
import {Presentation,honors} from '../../presentation.mjs'
import {series} from './rounds.mjs'
import {modes,modeRules,livesOptions,startProblem,waveDurations,zombieStrengths,zombieCounts} from '../../public/triggerfriends/modes.js'
import {durations,goals,layouts,animals,levels,RATE,arenas} from '../../public/triggerfriends/rules.js'
import {match,tick,input,view,reset} from './game.mjs'

const online=c=>c.ws?.readyState===1
const seat=({id,name,avatar})=>({id,name,avatar})
const send=(ws,data)=>{if(ws?.readyState===1)ws.send(JSON.stringify(data))}
export function createGame({host,session=false,beforePractice,beforeStart,onStart,onChange,onResult,broadcastView,clock=()=>performance.now()}){
  const show=new Presentation(session),clients=new Map([[host.id,seat(host)]]),bots=[]
  const botName = createBotNames(() => clients.values(), () => bots)
  const record=series(),settings={...defaults,duration:0,goal:0,mode:3,teams:0,friendlyFire:0,lives:3,waveDuration:0,strength:0,zombieCount:0}
  let game,arena=0,layout=0,closed=false,started=0,steps=0,serial=0,training=false
  const rider=id=>game?.players.find(p=>p.id===id)
  const humans=()=>[...clients.values()].filter(online)
  function lineup(){
    const available=new Set(animals.keys())
    const seats=[...clients.values(),...bots]
    const balance=[0,0]
    for(const c of seats)if(c.team!=null)balance[c.team]++
    return seats.map((c,slot)=>{
      const side=c.team??Number(balance[0]>balance[1])
      if(c.team==null)balance[side]++
      const team=settings.mode===2?0:settings.mode>=3||settings.teams?side:null
      const avatar=available.has(c.avatar)?c.avatar:available.values().next().value
      available.delete(avatar)
      return {team,id:c.id,name:c.level==null?c.name:botName(c.id),level:c.level,avatar,slot,online:c.level!=null||online(c)}
    })
  }
  function status(){
    const roster=game?.players??lineup()
    return {phase:!game?'lobby':game.phase==='finished'?'finished':'running',count:roster.length,
      max:12,names:roster.map(p=>p.name),playerIds:roster.filter(p=>p.level==null&&!p.dnf).map(p=>p.id),
      soloStart:settings.mode===2,replaceable:!game&&!!bots.length,spectate:true}
  }
  function broadcast(frame=false){
    if(closed)return
    const lobby=game?null:{phase:'lobby',arena,layout,players:lineup(),...settings,
      ...modeRules(humans().length+bots.length,settings),lives:settings.lives}
    function packet(p){
      const state=game?(game.mode>=3?tacticalView:view)(game,p):lobby
      return JSON.stringify({type:'state',state:{...state,session,hostId:host.id,report:show.snapshot()}})
    }
    for(const c of clients.values()){
      if(online(c)&&(!frame||c.ws.bufferedAmount<65536))c.ws.send(packet(rider(c.id)))
    }
    broadcastView?.(()=>packet())
    if(!frame)onChange?.()
  }
  function advance(){
    if(!game||closed||game.phase==='finished')return
    const target=Math.floor((clock()-started)*RATE/1000)
    while(steps<target&&game.phase!=='finished'){
      if(game.mode>=3)tacticalTick(game);else tick(game)
      steps++
    }
    if(game.phase!=='finished')return
    const players=game.players,people=players.filter(p=>p.level==null)
    if(!session&&game.mode<3)record(game)
    show.begin(players.length,honors(players.filter(p=>!p.dnf),game.mode>=3?[
      ['missions','Spezialist','Missionsaktionen'],['clutches','Letzter im Team','Allein gegen mehrere gewonnen'],['damage','Volltreffer','Schaden an Gegnern']
    ]:[
      ['ricochets','Über Bande','Abschüsse nach Abprall'],['damage','Holzwurm','Schaden an Gegnern'],
      ['slides','Parkettprofi','Rutschmanöver']
    ]),()=>broadcast())
    broadcast()
    if(!training)onResult?.({places:game.places,participants:people.map(p=>p.id),dnfIds:people.filter(p=>p.dnf).map(p=>p.id)})
  }
  function start(c,ws){
    if(closed||c.ws!==ws||!online(c)||game&&(session||game.phase!=='finished'))return
    const players=lineup().filter(p=>p.online)
    const issue=startProblem({...modeRules(players.length,settings),players})
    if(issue)return send(ws,{type:'error',message:issue})
    show.stop()
    game=settings.mode>=3?tacticalMatch(players,randomInt(0x7fffffff),arena,settings):match(players,randomInt(0x7fffffff),arena,layout,settings)
    training=!session&&humans().length===1
    started=clock();steps=0
    if(!training)onStart?.(humans().map(c=>c.id),settings.mode>=3?settings.buyTime*1000:3000)
    broadcast()
  }
  function handle(c,ws,m){
    if(m.type==='input'){
      advance()
      if(game)(game.mode>=3?tacticalInput:input)(game,rider(c.id),m)
      return
    }
    const owner=c.id===host.id
    if(game?.phase==='finished')show.handle(m,owner,!!rider(c.id)&&!rider(c.id).dnf)
    if(!owner)return
    if(m.type==='start'){
      if(game&&(session||game.phase!=='finished'||m.seed!==game.seed))return
      const gate=!session&&humans().length===1?beforePractice:beforeStart
      if(gate)gate(ws,()=>start(c,ws))
      else start(c,ws)
    }else if(m.type==='lobby'&&!session&&game?.phase==='finished'){
      return returnToLobby()
    }else if(!game){
      const idx=bots.findIndex(b=>b.id===m.id)
      if(m.type==='arena'&&Number.isInteger(m.arena)&&arenas[m.arena]&&(settings.mode<3||m.arena<5))arena=m.arena
      else if(m.type==='layout'&&Number.isInteger(m.layout)&&layouts[m.layout])layout=m.layout
      else if(m.type==='duration'&&(m.value===0||durations.includes(m.value)))settings.duration=m.value
      else if(m.type==='goal'&&(m.value===0||m.value===-1||goals.includes(m.value)))settings.goal=m.value
      else if(m.type==='mode'&&Number.isInteger(m.value)&&modes[m.value]){
        if(settings.mode===4&&m.value<3)arena+=5
        if(m.value>=3)arena%=5
        settings.mode=m.value
      }
      else if(m.type==='teams'&&[0,1].includes(m.value))settings.teams=m.value
      else if(m.type==='friendlyFire'&&[0,1].includes(m.value))settings.friendlyFire=m.value
      else if(m.type==='waveDuration'&&(m.value===0||waveDurations.includes(m.value)))settings.waveDuration=m.value
      else if(m.type==='zombieCount'&&(m.value===0||zombieCounts.includes(m.value)))settings.zombieCount=m.value
      else if(m.type==='strength'&&(m.value===0||zombieStrengths.includes(m.value)))settings.strength=m.value
      else if(m.type==='lives'&&livesOptions.includes(m.value))settings.lives=m.value
      else if(Object.hasOwn(options,m.type)&&options[m.type][1].includes(m.value))settings[m.type]=m.value
      else if(m.type==='team'&&(settings.mode>=3||settings.teams)&&settings.mode!==2&&[0,1].includes(m.value)){
        const seat=clients.get(m.id)||bots[idx]
        if(!seat)return
        for(const p of lineup())(clients.get(p.id)||bots.find(b=>b.id===p.id)).team=p.team
        seat.team=m.value
      }else if(m.type==='balance'){
        for(const seat of [...clients.values(),...bots])delete seat.team
      }
      else if(m.type==='clearBots')bots.length=0
      else if(m.type==='remove'&&idx>=0)bots.splice(idx,1)
      else if(Number.isInteger(m.level)&&levels[m.level]){
        if(m.type==='level'&&idx>=0)bots[idx].level=m.level
        else if(m.type==='add'||m.type==='fill'){
          do{
            if(clients.size+bots.length>=12)break
            const previous=bots.at(-1)
            bots.push({id:'htf-bot-'+(++serial),level:previous?.level??m.level,team:previous?.team})
          }while(m.type==='fill')
        }
      }else return
      broadcast()
    }
  }
  function remove(c){
    if(closed||c.ws||c.id===host.id)return
    clients.delete(c.id)
    const p=rider(c.id)
    if(p&&game.phase!=='finished'){p.dnf=true;p.alive=false}
    broadcast()
  }
  function disconnect(c,explicit){
    c.ws=null;clearTimeout(c.timer)
    const p=rider(c.id)
    if(p){reset(p);p.online=false}
    if(explicit&&c.id!==host.id)return remove(c)
    if(c.id!==host.id)c.timer=setTimeout(()=>remove(c),15000).unref()
    broadcast()
  }
  function leave(user){
    const c=clients.get(user.id)
    if(c)disconnect(c,true)
  }
  function updateUser(user){
    const c=clients.get(user.id)
    if(!c)return
    Object.assign(c,seat(user))
    if(rider(user.id))rider(user.id).name=user.name
    broadcast()
  }
  function connect(ws,user){
    if(closed||!clients.has(user.id)&&(game||clients.size>=12))return ws.close(4001)
    const c=clients.get(user.id)||seat(user)
    clearTimeout(c.timer)
    const old=c.ws;c.ws=ws
    clients.set(c.id,c)
    if(old&&old!==ws)old.close(4002)
    if(!game)bots.splice(12-clients.size)
    const p=rider(c.id)
    if(p){p.online=true;p.seq=-1;reset(p)}
    ws.on('close',()=>{if(!closed&&ws===c.ws)disconnect(c,false)})
    ws.on('message',raw=>{
      if(closed||ws!==c.ws||raw.length>512)return
      let m
      try{m=JSON.parse(raw)}catch{return}
      if(m&&typeof m.type==='string')handle(c,ws,m)
    })
    send(ws,{type:'welcome',id:c.id})
    updateUser(user)
  }
  function watch(ws,user){
    send(ws,{type:'welcome',id:user.id})
    broadcast(true)
  }
  let lastFrame
  const timer=setInterval(()=>{
    if(!game||game.phase==='finished')return
    advance()
    if(game.phase!=='finished'&&game.t!==lastFrame){
      lastFrame=game.t
      broadcast(true)
    }
  },Math.floor(1000/RATE)).unref()
  function close(){
    closed=true;clearInterval(timer);show.stop()
    for(const c of clients.values()){clearTimeout(c.timer);c.ws?.close(4001)}
    clients.clear()
  }
  function returnToLobby(){
    show.stop();game=null;broadcast()
  }
  return {returnToLobby,
    debugState:()=>game,
    status,watch,connect,close,updateUser,leave,presentationDone:show.finished}
}
