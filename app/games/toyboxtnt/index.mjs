import {randomInt} from 'node:crypto'
import {Presentation,honors} from '../../presentation.mjs'
import {animals,levels,RATE,modes} from '../../public/toyboxtnt/rules.js'
import {match,tick,input,view} from './game.mjs'

const online=c=>c.ws?.readyState===1
const seat=({id,name,avatar})=>({id,name,avatar})
const send=(ws,data)=>{if(ws?.readyState===1)ws.send(JSON.stringify(data))}
export function createGame({host,session=false,beforePractice,beforeStart,onStart,onChange,onResult,broadcastView,clock=()=>performance.now()}){
  const show=new Presentation(session),clients=new Map([[host.id,seat(host)]]),bots=[]
  let game,closed=false,switches=true,mode=session?'classic':'revenge',started=0,steps=0,serial=0,training=false
  const rider=id=>game?.players.find(p=>p.id===id)
  const humans=()=>[...clients.values()].filter(online)
  function lineup(){
    const available=new Set(animals.keys())
    // A personal pick survives profile updates and reconnects. Bots fill the gaps.
    for(const c of clients.values())available.delete(c.figure)
    return [...clients.values(),...bots].map((c,slot)=>{
      const avatar=c.figure??(available.has(c.avatar)?c.avatar:available.values().next().value)
      available.delete(avatar)
      return {id:c.id,name:c.level==null?c.name:animals[avatar]+' · Bot',level:c.level,avatar,slot,online:c.level!=null||online(c)}
    })
  }
  function status(){
    const roster=game?.players??lineup()
    return {phase:!game?'lobby':game.phase==='finished'?'finished':'running',count:roster.length,
      max:12,names:roster.map(p=>p.name),playerIds:roster.filter(p=>p.level==null&&!p.dnf).map(p=>p.id),
      replaceable:!game&&!!bots.length,spectate:true}
  }
  function broadcast(frame=false){
    if(closed)return
    const state=game?view(game):{phase:'lobby',players:lineup(),mode}
    const data=JSON.stringify({type:'state',state:{...state,switches,session,hostId:host.id,report:show.snapshot()}})
    for(const c of clients.values())if(online(c)&&(!frame||c.ws.bufferedAmount<65536))c.ws.send(data)
    broadcastView?.(data)
    if(!frame)onChange?.()
  }
  function advance(){
    if(!game||closed||game.phase==='finished')return
    const target=Math.floor((clock()-started)*RATE/1000)
    while(steps<target&&game.phase!=='finished'){
      tick(game);steps++
    }
    if(game.phase!=='finished')return
    const players=game.players,people=players.filter(p=>p.level==null)
    show.begin(players.length,honors(players.filter(p=>!p.dnf),[
      ['chain','Kettenraucher','Bomben in einer Kette'],['redirect','Weichensteller','Umgeleitete Treffer'],
      ['close','Haarscharf','Fluchten in letzter Sekunde']
    ]),()=>broadcast())
    broadcast()
    if(!training)onResult?.({places:game.places,participants:people.map(p=>p.id),dnfIds:people.filter(p=>p.dnf).map(p=>p.id)})
  }
  function start(c,ws){
    if(closed||c.ws!==ws||!online(c)||game&&(session||game.phase!=='finished'))return
    if(humans().length+bots.length<2)return send(ws,{type:'error',message:'Lade jemanden ein oder füge einen Bot hinzu.'})
    show.stop()
    game=match(lineup().filter(p=>p.online),randomInt(0x7fffffff),switches,mode)
    training=!session&&humans().length===1
    started=clock();steps=0
    if(!training)onStart?.(humans().map(c=>c.id),3000)
    broadcast()
  }
  function handle(c,ws,m){
    if(m.type==='input'){
      advance()
      if(game)input(game,rider(c.id),m)
      return
    }
    if(m.type==='figure'){
      if(game||!Number.isInteger(m.avatar)||m.avatar<0||m.avatar>=animals.length)return
      const occupied=lineup().find(p=>p.avatar===m.avatar)
      if(occupied&&occupied.level==null&&occupied.id!==c.id)return
      if(c.figure===m.avatar)return
      c.figure=m.avatar
      broadcast()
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
      show.stop();game=null;broadcast()
    }else if(!game){
      const idx=bots.findIndex(b=>b.id===m.id)
      if(m.type==='switches')switches=m.enabled===true
      else if(m.type==='mode'&&typeof m.mode==='string'&&Object.hasOwn(modes,m.mode))mode=m.mode
      else if(m.type==='remove'&&idx>=0)bots.splice(idx,1)
      else if(Number.isInteger(m.level)&&levels[m.level]){
        if(m.type==='level'&&idx>=0)bots[idx].level=m.level
        else if(m.type==='add'||m.type==='fill'){
          do{
            if(clients.size+bots.length>=12)break
            bots.push({id:'toyboxtnt-bot-'+(++serial),level:bots.at(-1)?.level??m.level})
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
    if(p&&game.phase!=='finished')p.dnf=true
    broadcast()
  }
  function disconnect(c,explicit){
    c.ws=null;clearTimeout(c.timer)
    const p=rider(c.id)
    if(p){p.dir=-1;p.action=false;p.use=false;p.online=false}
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
    if(p){p.online=true;p.seq=-1;p.dir=-1;p.action=false;p.use=false}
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
  const timer=setInterval(()=>{
    if(!game||game.phase==='finished')return
    advance()
    if(game.phase!=='finished')broadcast(true)
  },40).unref()
  function close(){
    closed=true;clearInterval(timer);show.stop()
    for(const c of clients.values()){clearTimeout(c.timer);c.ws?.close(4001)}
    clients.clear()
  }
  return {status,watch,connect,close,updateUser,leave,presentationDone:show.finished}
}
