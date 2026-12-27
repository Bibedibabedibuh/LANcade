import { Presentation, honors } from '../../presentation.mjs'
import { controls, idle, HZ, courseFor } from '../../public/jumpprix/course.js'
import { race, result, tick, live } from './race.mjs'

import {validTrack} from '../../public/jumpprix/tracks.js'
const online=c=>c.ws?.readyState===1
const profile=({id,name,avatar,profileColor})=>({id,name,avatar,profileColor})
const valid=l=>Number.isInteger(l)&&l>=0&&l<=2
export function createGame({host,session=false,onChange,beforeStart,onStart,onResult,broadcastView,clock=()=>performance.now()}){
  const seats=new Map([[host.id,profile(host)]]),bots=[],report=new Presentation(session)
  let state,closed=false,epoch=0,round=0,track='cloud'
  const running=()=>state?.phase==='race'
  const find=id=>state?.players.find(p=>p.id===id)
  function lineup(){
    const humans=[...seats.values()].filter(online).map(c=>({...profile(c),online:true}))
    const free=Array.from({length:12},(_,i)=>i).filter(i=>!humans.some(p=>p.avatar===i))
    const team=humans.concat(bots.slice(0,12-humans.length).map((b,i)=>({...b,avatar:free[i],online:true})))
    const used=new Set([...seats.values()].map(p=>p.choice).filter(Number.isInteger))
    return team.map((p,i)=>{
      const choice=seats.get(p.id)?.choice
      const skin=choice??Array.from({length:12},(_,j)=>(i+j)%12).find(k=>!used.has(k))
      used.add(skin)
      return {...p,skin}
    })
  }
  function status(){
    const roster=state?.players??[...seats.values(),...bots]
    return {phase:running()?'running':state?'finished':'lobby',spectate:true,max:12,count:roster.length,
      names:roster.map(p=>p.name),replaceable:!state&&bots.length>0,
      playerIds:roster.filter(p=>p.level==null&&!p.out).map(p=>p.id)}
  }
  function broadcast(frame=false){
    if(closed)return
    const {chips,packs}=courseFor({track})
    const players=state?state.players.map(({seen,routes,decision,hold,failed,...p})=>({...p,
      spent:packs.filter(a=>Math.abs(a.x-p.x)<18&&seen.has('p'+a.id)).map(a=>a.id),
      taken:[...seen].filter(n=>typeof n==='number'&&Math.abs(chips[n].x-p.x)<18)})):lineup()
    const reserved=state?undefined:[...seats.values()].filter(c=>c.choice!=null)
      .map(c=>({id:c.id,name:c.name,skin:c.choice}))
    // Keep the slot stable for interpolation. Only active sprites need a
    // network pose; attack timers and target selection stay on the host.
    const actors=state?.actors?.map(a=>{
      if(!a.age||state.t-state.dead[a.id]>=26)return null
      const {id,kind,red,blue,dir,pose,hidden,emerged,wait}=a
      return {id,kind,red,blue,dir,pose,hidden,emerged,wait,age:a.age,
        x:Math.round(a.x*1000)/1000,y:Math.round(a.y*1000)/1000}
    })
    const data=JSON.stringify({type:'state',state:{phase:'lobby',track,...state,actors,players,reserved,report:report.snapshot(),hostId:host.id,session}})
    for(const c of seats.values())if(online(c)&&(!frame||c.ws.bufferedAmount<65536))c.ws.send(data)
    broadcastView?.(data)
    if(!frame)onChange?.()
  }
  function advance(){
    if(!running())return
    const until=Math.floor((clock()-epoch)*HZ/1000)-180
    while(state.t<until&&running())tick(state)
    if(!running()){
      report.begin(state.players.length,honors(state.players.filter(p=>!p.dnf),[
        ['shortcuts','Abkürzungsakrobat','Abgeschlossene Abkürzungen'],['gain','Aufholjagd','Aufgeholte Plätze'],
        ['defends','Schildmeister','Abgewehrte Treffer']]),()=>broadcast())
      broadcast()
      onResult?.(result(state))
    }
  }
  function remove(c){
    if(closed||online(c)||!seats.delete(c.id))return
    const p=find(c.id)
    if(running()&&p&&live(p)){p.out=p.dnf=true;advance()}
    broadcast()
  }
  function disconnect(c,explicit){
    c.ws=null
    const p=find(c.id)
    if(p){p.online=false;p.input=idle();p.tap=0;p.use=false;p.buffer=-1}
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
    if(m.action==='remove'&&index>=0)bots.splice(index,1)
    if(m.action==='level'&&index>=0&&valid(m.level))bots[index].level=m.level
    if(['add','fill'].includes(m.action)&&valid(m.level)){
      while(seats.size+bots.length<12){
        let n=1
        while(bots.some(b=>b.id==='jumpprix-ki-'+n))n++
        bots.push({id:'jumpprix-ki-'+n,name:'Bot '+n,level:bots.at(-1)?.level??m.level})
        if(m.action==='add')break
      }
    }
    broadcast()
  }
  function receive(c,m){
    const boss=c.id===host.id
    if(!state&&m.type==='skin'&&Number.isInteger(m.skin)&&m.skin>=0&&m.skin<12){
      // An explicit choice takes priority over an automatic seat or bot.
      // Serialize simultaneous claims and preserve the first one on reconnect.
      if(![...seats.values()].some(other=>other!==c&&other.choice===m.skin))c.choice=m.skin
      return broadcast()
    }
    if(m.type==='leave')return leave(c)
    if(m.type==='input'){
      if(!running()||m.round!==round||!Number.isSafeInteger(m.seq)||![-1,0,1].includes(m.dir))return
      advance()
      const p=find(c.id)
      if(!running()||!p||!live(p)||m.seq<=p.ack)return
      p.ack=m.seq
      controls(p,{dir:m.dir,walk:m.walk===true,jump:m.jump===true,use:m.use===true},state.t)
      return
    }
    if(state?.phase==='finished')report.handle(m,boss,!!find(c.id))
    if(!boss||running()||state&&session)return
    if(!state&&m.type==='track'&&validTrack(m.track)){
      track=m.track
      return broadcast()
    }
    if(!state&&m.type==='bot')return configure(m)
    if(m.type==='lobby'){report.stop();state=null;return broadcast()}
    if(m.type!=='start'||lineup().length<2)return
    const ws=c.ws
    function start(){
      if(closed||running()||c.ws!==ws||!online(c))return
      const team=lineup()
      if(team.length<2)return
      report.stop();state=race(team,++round,track);epoch=clock()
      onStart?.(team.filter(p=>p.level==null).map(p=>p.id),3000)
      broadcast()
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
    ws.send(JSON.stringify({type:'welcome',id:user.id}))
    broadcast()
  }
  function connect(ws,u){
    if(closed||!seats.has(u.id)&&seats.size>=12)return ws.close(4001)
    const c=seats.get(u.id)??profile(u)
    clearTimeout(c.timer)
    const old=c.ws
    c.ws=ws;seats.set(u.id,c);old?.close(4002)
    if(!state)bots.splice(12-seats.size)
    const p=find(u.id)
    if(p){
      if(!p.online&&!p.rejoined&&live(p)&&state.t>=0){
        p.rejoined=true
        p.guard=p.revive=Math.max(p.guard,state.t+60)
      }
      p.online=true;p.input=idle()
    }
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
  const timer=setInterval(()=>{if(running()){advance();if(running())broadcast(true)}},1000/25).unref()
  function close(){
    closed=true;clearInterval(timer);report.stop()
    for(const c of seats.values()){clearTimeout(c.timer);c.ws?.close(4001)}
    seats.clear()
  }
  return {connect,watch,leave,close,status,updateUser,leaderChanged:()=>broadcast(),presentationDone:report.finished}
}
