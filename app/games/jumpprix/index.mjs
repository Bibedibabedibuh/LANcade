import {createBotNames} from '../../bot-names.mjs'
import { Presentation } from '../../presentation.mjs'
import {characters} from '../../public/jumpprix/characters.js'
import {weather,daylight} from '../../public/jumpprix/climate.js'
import {zones} from '../../public/jumpprix/zones.js'
import {createWorld} from './world.mjs'
const online=c=>c.ws?.readyState===1
const profile=({id,name,avatar,profileColor})=>({id,name,avatar,profileColor})
const valid=l=>Number.isInteger(l)&&l>=0&&l<=2
export function createGame({host,session=false,onChange,beforeStart,onStart,onResult,onJoin,onEnd,worldCore,broadcastView}){
  const seats=new Map([[host.id,profile(host)]]),bots=[],report=new Presentation(session)
  const botName = createBotNames(() => seats.values(), () => bots)
  let state,closed=false,round=0,zone='all',world,total=5,minutes=15,mode='mixed',events=true
  const climate={weather:'clear',daylight:'cycle'}
  let areaCount=1
  const viewers=new Map()
  const liveWorld=()=>state?.phase==='world'
  const find=id=>state?.players.find(p=>p.id===id)
  // Only encode a seat with an audience. Before the first camera choice
  // (or after a disconnect) allow the first available frame to take over.
  function hasViewers(id){
    for(const options of viewers.values()){
      const focus=options.id??options.current
      if(id===focus||!find(focus)?.online)return true
    }
    return false
  }
  function lineup(){
    const humans=[...seats.values()].filter(online).map(c=>({...profile(c),online:true}))
    const free=Array.from({length:12},(_,i)=>i).filter(i=>!humans.some(p=>p.avatar===i))
    const team=humans.concat(bots.slice(0,12-humans.length).map((b,i)=>({...b,difficulty:b.level,avatar:free[i],online:true})))
    const used=new Set([...seats.values()].map(p=>p.choice).filter(Number.isInteger))
    return team.map((p,i)=>{
      const choice=seats.get(p.id)?.choice
      const skin=choice??characters.map((_,j)=>(i+j)%characters.length).find(k=>!used.has(k))
      used.add(skin)
      return {...p,skin}
    })
  }
  function status(){
    const roster=liveWorld()?[...seats.values(),...bots]:state?.players??[...seats.values(),...bots]
    return {phase:liveWorld()?'running':state?'finished':'lobby',spectate:true,max:12,count:roster.length,
      lateJoin:liveWorld(),soloStart:true,
      names:roster.map(p=>p.name),replaceable:!state&&bots.length>0,
      playerIds:roster.filter(p=>p.difficulty==null&&seats.has(p.id)).map(p=>p.id)}
  }
  // Only the requesting socket receives its own durations. The host clock
  // never has to agree with the browser clock, even after a delayed flush.
  function deliver(c,data){
    if(c.timings?.length){
      const now=performance.now()
      const samples=c.timings.splice(0).map(([seq,at,start,end])=>
        [seq,...[start-at,end-start,now-end].map(ms=>Math.round(ms*100)/100)])
      data='{"timings":'+JSON.stringify(samples)+','+data.slice(1)
    }
    c.ws.send(data)
  }
  // Keep only the newest complete snapshot for a congested seat. If the
  // queue drains between ticks, no other client needs a second broadcast.
  function flush(c){
    c.retry=null
    if(closed||!online(c)||!c.pending)return
    if(c.ws.bufferedAmount>=65536){
      c.retry=setTimeout(flush,40,c).unref()
      return
    }
    deliver(c,c.pending)
    c.pending=null
  }
  function broadcast(frame=false){
    if(closed)return
    const players=state?.players??lineup()
    const reserved=state?undefined:[...seats.values()].filter(c=>c.choice!=null)
      .map(c=>({id:c.id,name:c.name,skin:c.choice}))
    const data=JSON.stringify({type:'state',state:{phase:'lobby',worldAvailable:!!worldCore,zone,total,minutes,areaCount,mode,events,...climate,...state,players,reserved,report:report.snapshot(),hostId:host.id,session}})
    for(const c of seats.values())if(online(c)){
      if(frame&&c.ws.bufferedAmount>=65536){
        c.pending=data
        c.retry??=setTimeout(flush,40,c).unref()
      }else{
        clearTimeout(c.retry);c.retry=c.pending=null
        deliver(c,data)
      }
    }
    broadcastView?.(data)
    if(!frame)onChange?.()
  }
  function remove(c){
    if(closed||online(c)||!seats.delete(c.id))return
    if(liveWorld())world.leave(c.id,true)
    broadcast()
  }
  function disconnect(c,explicit){
    delete c.timings
    clearTimeout(c.retry);c.retry=c.pending=null
    c.ws=null
    const p=find(c.id)
    if(liveWorld())world.leave(c.id)
    else if(p)p.online=false
    clearTimeout(c.timer)
    if(c.id!==host.id){
      if(explicit)return remove(c)
      c.timer=setTimeout(()=>remove(c),15000).unref()
    }
    broadcast()
  }
  function leave(u){
    const c=seats.get(u.id)
    if(c){const ws=c.ws;disconnect(c,true);ws?.close(4004)}
  }
  function configure(m){
    const index=bots.findIndex(b=>b.id===m.id)
    if(m.action==='clear')bots.length=0
    else if(m.action==='remove'&&index>=0)bots.splice(index,1)
    if(m.action==='level'&&index>=0&&valid(m.level))bots[index].level=m.level
    if(['add','fill'].includes(m.action)&&valid(m.level)){
      while(seats.size+bots.length<12){
        let n=1
        while(bots.some(b=>b.id==='jumpprix-ki-'+n))n++
        bots.push({id:'jumpprix-ki-'+n,get name(){return botName(this.id)},level:bots.at(-1)?.level??m.level})
        if(m.action==='add')break
      }
    }
    broadcast()
  }
  function receive(c,m){
    const boss=c.id===host.id
    if(liveWorld()&&m.type!=='leave')return world.replay(c.id,m)
    if(!state&&m.type==='skin'&&Number.isInteger(m.skin)&&m.skin>=0&&m.skin<characters.length){
      // An explicit choice takes priority over an automatic seat or bot.
      // Serialize simultaneous claims and preserve the first one on reconnect.
      if(![...seats.values()].some(other=>other!==c&&other.choice===m.skin))c.choice=m.skin
      return broadcast()
    }
    if(m.type==='leave')return leave(c)
    if(state?.phase==='finished')report.handle(m,boss,!!find(c.id))
    if(!boss||state&&session)return
    if(!state&&m.type==='zone'&&typeof m.zone==='string'&&Object.hasOwn(zones,m.zone)){
      zone=m.zone
      return broadcast()
    }
    if(!state&&m.type==='goals'){
      if(Number.isInteger(m.total)&&m.total>=1&&m.total<=99){total=m.total;mode='missions'}
      return broadcast()
    }
    if(!state&&m.type==='climate'){
      const options=m.field==='weather'?weather:m.field==='daylight'?daylight:null
      if(options&&typeof m.value==='string'&&Object.hasOwn(options,m.value))climate[m.field]=m.value
      return broadcast()
    }
    if(!state&&m.type==='domination'){
      if(['mixed','speed','missions'].includes(m.mode))mode=m.mode
      if(Number.isInteger(m.minutes)&&m.minutes>=3&&m.minutes<=90)minutes=m.minutes
      if(typeof m.events==='boolean')events=m.events
      if(Number.isInteger(m.count)&&m.count>=1&&m.count<=8)areaCount=m.count
      return broadcast()
    }
    if(!state&&m.type==='bot')return configure(m)
    if(m.type==='lobby'){return returnToLobby()}
    if(m.type!=='start'||!worldCore||!lineup().length)return
    const ws=c.ws
    function start(){
      if(closed||liveWorld()||c.ws!==ws||!online(c))return
      const team=lineup()
      if(worldCore&&team.length){
        report.stop()
        world=createWorld({team,core:worldCore,hasViewers,round:++round,zone,total,seats,notify:broadcast,
          domination:mode==='missions'?null:{minutes,mode,events,count:areaCount},
          abort:message=>onEnd?.(message),
          view:(entries,send)=>{
            for(const [peer,options] of viewers){
              const focus=options.id??options.current
              const target=entries.find(([p])=>p.id===focus)
              // Local players submit on different display ticks. Missing
              // one sample is not a request to change spectator camera.
              if(!target&&find(focus)?.online)continue
              if(!target)delete options.id
              const [player,frame]=target??entries[0]
              if(player.id!==options.current){
                options.current=player.id
                peer.send(JSON.stringify({type:'view',id:player.id}))
              }
              send(peer,frame,options.raw)
            }
          },
          finish:result=>{
            report.begin(state.players.length,[],()=>broadcast())
            broadcast()
            onResult?.(result)
          }})
        state=world.state
        onStart?.(team.filter(p=>p.difficulty==null).map(p=>p.id))
        return broadcast()
      }
    }
    if(beforeStart)beforeStart(ws,start)
    else start()
  }
  function updateUser(u){
    const c=seats.get(u.id)
    if(!c)return
    Object.assign(c,profile(u))
    if(find(u.id))Object.assign(find(u.id),profile(u))
    broadcast()
  }
  function watch(ws,user){
    const options={}
    viewers.set(ws,options)
    ws.on('close',()=>viewers.delete(ws))
    ws.on('message',raw=>{
      if(raw.length>256)return
      try{
        const m=JSON.parse(raw)
        if(m.type==='view'&&typeof m.id==='string')options.id=m.id
        if(m.type==='viewerFormat')options.raw=m.raw===true
      }catch{}
    })
    ws.send(JSON.stringify({type:'welcome',id:user.id,watch:true}))
    broadcast()
  }
  function connect(ws,u){
    if(closed||!seats.has(u.id)&&seats.size+(state?bots.length:0)>=12)return ws.close(4001)
    const c=seats.get(u.id)??profile(u)
    clearTimeout(c.timer)
    const old=c.ws
    c.ws=ws;seats.set(u.id,c);old?.close(4002)
    if(!state)bots.splice(12-seats.size)
    const p=find(u.id)
    if(liveWorld()){
      const taken=new Set(state.players.filter(x=>x.id!==u.id&&(x.difficulty!=null||seats.has(x.id))).map(x=>x.skin))
      const skin=p&&!taken.has(p.skin)?p.skin:characters.findIndex((_,i)=>!taken.has(i))
      world.join({...profile(c),skin,online:true})
      onJoin?.(u.id)
    }else if(p)p.online=true
    ws.on('error',()=>{})
    ws.on('close',()=>{if(!closed&&ws===c.ws)disconnect(c,false)})
    ws.on('message',raw=>{
      if(closed||ws!==c.ws||raw.length>512)return
      let m
      try{m=JSON.parse(raw)}catch{return}
      if(m&&typeof m.type==='string')receive(c,m)
    })
    ws.send(JSON.stringify({type:'welcome',id:u.id}))
    updateUser(u)
  }
  function close(){
    closed=true;report.stop()
    world?.stop();viewers.clear()
    for(const c of seats.values()){clearTimeout(c.timer);clearTimeout(c.retry);c.ws?.close(4001)}
    seats.clear()
  }
  function returnToLobby(){
    world?.stop();world=null
    report.stop();state=null;broadcast()
  }
  return {returnToLobby,
    debugState:()=>world,
    connect,watch,leave,close,status,updateUser,leaderChanged:()=>broadcast(),presentationDone:report.finished}
}
