import {Presentation,honors} from '../../presentation.mjs'
import {randomInt} from 'node:crypto'
import {Battle} from './battle.mjs'
import {houses} from '../../public/thronewars/world.js'

export function createGame({beforeStart,onStart,onResult,onAbort,host,onChange}){
  const podium=new Presentation()
  const peers=new Map(), seats=[{id:host.id,name:host.name},null,null,null]
  const options={heroes:true,magic:true,vision:'open',duration:360}
  const revisions=new WeakMap()
  let round=0,seed=randomInt(1,1000000),battle,speed=1,closed=false
  const side=id=>seats.findIndex(s=>s?.id===id)
  const phase=()=>!battle?'setup':battle.order?'finished':'running'
  const send=(ws,m)=>{
    if(ws.readyState!==1)return false
    ws.send(JSON.stringify(m))
    return true
  }
  function viewSide(id){
    const i=side(id)
    return i<0?Math.max(0,side(host.id)):i
  }
  function announce(){
    const secret=options.vision==='explore'&&!battle?.order
    for(const [id,ws] of peers){
      const i=viewSide(id)
      const map=secret?{}:{seed,lengths:battle?.lengths[i],routes:battle?.routes[i],roads:battle?.roads}
      send(ws,{type:'room',watch:side(id)<0,host:id===host.id,side:i,seats,phase:phase(),speed,options,round,...map})
      revisions.delete(ws)
    }
    onChange()
  }
  function frame(){
    const raw=battle.snapshot(),report=podium.snapshot()
    for(const [id,ws] of peers){
      if(!raw.order&&ws.bufferedAmount>131072)continue
      // Observers follow the host through the same fog-of-war projection.
      const m=battle.vision[viewSide(id)].project(raw,revisions.get(ws))
      if(send(ws,{...m,report}))revisions.set(ws,m.revision)
    }
  }
  function handle(id,ws,m){
    if(!m||typeof m!=='object'||peers.get(id)!==ws)return
    podium.handle(m,id===host.id,side(id)>=0)
    if(id===host.id){
      if(m.type==='reset'){
        podium.stop();onAbort?.();battle=null
        if(options.vision==='explore')seed=randomInt(1,1000000)
        seats.forEach((s,i)=>{if(i&&s&&!peers.has(s.id))seats[i]=null})
        announce();return
      }
      if(!battle){
        if(m.type==='bot'){
          // A free castle belongs to the AI until another player joins.
          const free=seats.lastIndexOf(null)
          if(m.action==='add'&&seats.length<houses.length)seats.push(null)
          else if(m.action==='remove'&&seats.length>2&&free>=0)seats.splice(free,1)
          else if(m.action==='fill'&&seats.length<houses.length)seats.push(...Array(houses.length-seats.length).fill(null))
          else return
        }
        else if(m.type==='size'&&Number.isInteger(m.count)&&m.count>=2&&m.count<=houses.length){
          const humans=seats.filter(Boolean)
          if(m.count<humans.length)return send(ws,{type:'error',message:'Mehr Spieler als Burgen im Raum.'})
          seats.splice(0,seats.length,...humans,...Array(m.count-humans.length).fill(null))
        }
        else if(m.type==='duration'&&[360,720,1200].includes(m.value))options.duration=m.value
        else if(m.type==='vision'&&['open','known','explore'].includes(m.value)){
          if(m.value==='explore'&&options.vision!=='explore')seed=randomInt(1,1000000)
          options.vision=m.value
        }
        else if(m.type==='rules'&&['heroes','magic'].includes(m.key)&&typeof m.value==='boolean')options[m.key]=m.value
        else if(m.type==='map')seed=randomInt(1,1000000)
        else if(m.type==='speed'&&[1,2].includes(m.speed))speed=m.speed
        else if(m.type==='start'){
          round++
          battle=new Battle(seed,seats.length,options)
          onStart?.(seats.filter(Boolean).map(s=>s.id))
          announce();frame();return
        }else return
        announce();return
      }
    }
    if(!battle||battle.order)return
    const message=battle.command(side(id),m)
    if(message)send(ws,{type:'error',message})
  }

  const timer=setInterval(()=>{
    if(!battle||battle.order)return
    const bots=seats.map(s=>!s)
    for(let i=0;i<speed*2;i++)battle.step(bots)
    if(battle.order){
      podium.begin(battle.order.length,honors(battle.forts.map(f=>({...f,id:f.side,gold:Math.floor(f.stock[0])})),[
        ['damage','Belagerungsmeister','Höchster Burgschaden'],['gold','Schatzmeister','Meistes Gold'],
        ['delivered','Fuhrmeister','Meiste Rohstoffe geliefert'],['loot','Wegelagerer','Meiste Beute heimgebracht']
      ]),frame)
      const places=[]
      battle.order.forEach((side,i)=>{
        if(seats[side])(places[battle.places[i]-1]??=[]).push(seats[side].id)
      })
      onResult?.({places,dnfIds:seats.filter(s=>s&&!peers.has(s.id)).map(s=>s.id),participants:seats.filter(Boolean).map(s=>s.id)})
      announce()
    }
    frame()
  },100)
  function release(id){
    if(closed||battle||id===host.id||peers.has(id))return
    const i=side(id)
    if(i>=0){seats[i]=null;announce()}
  }
  return {
    leaderChanged:announce,
    status(){
      const players=seats.filter(Boolean)
      return {count:players.length,max:seats.length,phase:phase(),names:players.map(s=>s.name),playerIds:players.map(s=>s.id)}
    },
    watch(ws,u){
      peers.set(u.id,ws)
      ws.once('close',()=>{if(peers.get(u.id)===ws)peers.delete(u.id)})
      announce()
      if(battle)frame()
    },
    connect(ws,u){
      if(side(u.id)<0){
        const i=seats.indexOf(null)
        if(battle||i<0)return ws.close(4001,'Kein Platz')
        seats[i]={id:u.id,name:u.name}
      }
      peers.set(u.id,ws)
      ws.on('message',raw=>{
        let m
        try{m=JSON.parse(raw)}catch{return}
        if(u.id===host.id&&m?.type==='start'&&beforeStart)return beforeStart(ws,()=>handle(u.id,ws,m))
        handle(u.id,ws,m)
      })
      ws.on('close',()=>{
        if(peers.get(u.id)!==ws)return
        peers.delete(u.id)
        release(u.id)
      })
      announce()
      if(battle)frame()
    },
    leave(u){peers.delete(u.id);release(u.id)},
    updateUser(u){
      const s=seats[side(u.id)]
      if(s){s.name=u.name;announce()}
    },
    close(){podium.stop();closed=true;clearInterval(timer);peers.clear()}
  }
}
