import {Presentation,honors} from '../../presentation.mjs'
import {randomInt} from 'node:crypto'
import {War} from './war.mjs'
import {rangeErrors} from './champions.mjs'
import {balancedLineup} from '../../public/thronewars/lineup.js'
import {formation,checkSetup,lands,botLevels,goreLevels,buildTicks} from '../../public/thronewars/kingdoms.js'

export function createGame({beforeStart,onStart,onResult,onAbort,host,onChange}){
  const podium=new Presentation()
  const peers=new Map(), seats=[{id:host.id,name:host.name},null,null,null]
  const options={grouped:true,land:0,duration:720,gore:0}
  let teams=2,shared=true,slots=formation(seats.length,teams,shared)
  let mode='shared',revision=0,readyRevision=0
  function arrange(){
    shared=mode==='shared'
    const layout=formation(slots.length,mode==='ffa'?slots.length:teams,shared)
    slots.forEach((s,i)=>{s.team=layout[i].team;s.castle=layout[i].castle})
  }
  function resize(count){
    if(count<seats.filter(Boolean).length)return false
    while(seats.length>count){
      const i=seats.lastIndexOf(null)
      seats.splice(i,1);slots.splice(i,1)
    }
    while(seats.length<count){
      const previous=slots[seats.lastIndexOf(null)]
      seats.push(null)
      const next=formation(seats.length,teams,shared).at(-1)
      if(previous){
        next.difficulty=previous.difficulty
        next.race=previous.race
      }
      if(!shared||slots.some(s=>s.castle===next.castle&&s.team!==next.team)){
        next.castle=Array.from({length:12},(_,i)=>i).find(i=>!slots.some(s=>s.castle===i))
      }
      if(previous&&mode==='custom'){
        next.team=previous.team
        next.castle=previous.castle
      }
      slots.push(next)
    }
    teams=Math.min(count,teams)
    if(mode!=='custom')arrange()
    return true
  }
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
    if(!battle)revision++
    for(const [id,ws] of peers){
      const sideIndex=viewSide(id)
      send(ws,{type:'room',watch:side(id)<0,host:id===host.id,side:sideIndex,seats,slots,seed,
        teams,shared,mode,phase:phase(),speed,options,round,revision})
    }
    onChange()
  }
  function frame(){
    const raw=battle.snapshot(),report=podium.snapshot()
    // Both simulation steps at double speed belong to a single network frame.
    // Drain once for all peers, never replay hits on a reconnect or report update.
    if(battle.cues?.length)raw.cues=battle.cues.splice(0)
    // Opponents see the structures on the field, never the owner's queue or budget.
    function construction(ready,fort){
      const remaining=ready-(fort.fallen??raw.tick)
      return remaining>0?{building:true,progress:1-remaining/buildTicks}:{building:false}
    }
    const publicPlayers=raw.players.map(({id,team,castle,race,plots})=>({id,team,castle,race,
      buildings:plots.filter(Boolean).map(({kind,level,ready})=>({kind,level,...construction(ready,battle.byId.get(castle))}))}))
    for(const [id,ws] of peers){
      if(!raw.order&&ws.bufferedAmount>131072)continue
      // The camera follows a seat for spectators, but grants no team access.
      const seat=side(id),team=slots[seat]?.team
      const players=raw.players.map(p=>p.team===team||raw.order&&seat>=0?p:
        raw.order?{...publicPlayers[p.id],damage:p.damage,kills:p.kills}:publicPlayers[p.id])
      const forts=raw.forts.map(f=>{
        if((!f.shop&&!f.expansion)||battle.byId.get(f.id).team===team)return f
        // The public report needs the visible construction stage, never the builder.
        return {...f,expansion:f.expansion?{ready:f.expansion.ready}:null,
          shop:undefined,market:f.shop?construction(f.shop.ready,f):undefined}
      })
      const cues=raw.cues?.filter(([type,owner])=>type!=='bounty'||owner===seat)
      const reserves=seat>=0&&!raw.order?battle.flagReserves(battle.players[seat]).map(u=>u.id):undefined
      send(ws,{...raw,forts,players,cues,report,reserves})
    }
  }
  function handle(id,ws,m){
    if(!m||typeof m!=='object'||peers.get(id)!==ws)return
    // The ceremony has its own round counter (an aborted game skips it).
    if(podium.handle(m,id===host.id,side(id)>=0))return
    if(m.round!==undefined&&m.round!==round)return
    if(id===host.id){
      if(m.type==='reset'){
        podium.stop();onAbort?.();battle=null
        seats.forEach((s,i)=>{if(i&&s&&!peers.has(s.id))seats[i]=null})
        announce();return
      }
      if(!battle){
        if(m.type==='balance'){
          const next=m.revision===revision&&balancedLineup(slots,seats,shared)
          if(!next)return send(ws,{type:'error',message:'Aufstellung geändert. Bitte erneut prüfen.'})
          slots=next
          while(seats.length<slots.length)seats.push(null)
          teams=new Set(slots.map(s=>s.team)).size
          const standard=formation(slots.length,teams,shared)
          if(slots.some((s,i)=>s.castle!==standard[i].castle||s.team!==standard[i].team))mode='custom'
          readyRevision++
        }else if(m.type==='bot'){
          if(m.action==='add'&&seats.length<12)resize(seats.length+1)
          else if(m.action==='remove'&&seats.length>2&&seats.includes(null))resize(seats.length-1)
          else if(m.action==='fill')resize(12)
          else return
        }else if(m.type==='size'&&Number.isInteger(m.count)&&m.count>=2&&m.count<=12){
          if(!resize(m.count))return send(ws,{type:'error',message:'Mehr Spieler als Plätze im Raum.'})
        }else if(m.type==='mode'&&['ffa','single','shared'].includes(m.mode)){
          if(m.mode!=='ffa'){
            if(!Number.isInteger(m.teams)||m.teams<2||m.teams>slots.length)return
            teams=m.teams
          }
          mode=m.mode
          arrange()
        }else if(m.type==='preset'&&Number.isInteger(m.teams)&&m.teams>=2&&m.teams<=slots.length&&typeof m.shared==='boolean'){
          teams=m.teams;shared=m.shared
          mode=shared?'shared':'single'
          const next=formation(seats.length,teams,shared)
          slots.forEach((s,i)=>Object.assign(s,next[i]))
        }else if(m.type==='assign'&&m.key==='difficulty'&&Number.isInteger(m.index)&&seats[m.index]===null
          &&Number.isInteger(m.value)&&botLevels[m.value]){
          slots[m.index].difficulty=m.value
        }else if(m.type==='assign'&&Number.isInteger(m.index)&&slots[m.index]&&['race','team','castle'].includes(m.key)
          &&Number.isInteger(m.value)&&m.value>=0&&m.value<(m.key==='race'?2:12)){
          if(m.key!=='race'&&slots[m.index][m.key]!==m.value)mode='custom'
          slots[m.index][m.key]=m.value
        }else if(m.type==='land'&&Number.isInteger(m.value)&&lands[m.value])options.land=m.value
        else if(m.type==='gore'&&Number.isInteger(m.value)&&goreLevels[m.value])options.gore=m.value
        else if(m.type==='grouped'&&typeof m.value==='boolean')options.grouped=m.value
        else if(m.type==='duration'&&[360,720,1200].includes(m.value))options.duration=m.value
        else if(m.type==='map')seed=randomInt(1,1000000)
        else if(m.type==='speed'&&[1,2].includes(m.speed))speed=m.speed
        else if(m.type==='start'){
          const error=checkSetup(slots)
          if(error)return send(ws,{type:'error',message:error})
          round++
          battle=new War(seed,slots,options)
          battle.cues=[]
          onStart?.(seats.filter(Boolean).map(s=>s.id))
          announce();frame();return
        }else return
        announce();return
      }
    }
    if(!battle&&m.type==='assign'&&m.key==='race'&&m.index===side(id)&&side(id)>=0&&[0,1].includes(m.value)){
      slots[m.index].race=m.value;announce();return
    }
    if(!battle||battle.order||side(id)<0)return
    const player=battle.players[side(id)],oldTarget=player.target
    const message=battle.command(player.id,m)
    // Private receipts bridge the gap to the next shared frame. Never broadcast
    // orders, rejected casts or the player's intended destination.
    if(Number.isSafeInteger(m.seq)&&m.seq>0){
      const ward=m.type==='spell'&&m.spell==='ward'
      const skill=m.type==='hero'&&m.action==='skill'
      const route=m.type==='hero'&&['attack','castle','move','stop'].includes(m.action)
      if(ward||skill||route){
        const fort=ward&&battle.byId.get(m.to)
        const blocked=fort?.wardReady>battle.tick&&player.cooldowns.ward<=battle.tick
        return send(ws,{type:'commandResult',seq:m.seq,tick:battle.tick,message,
          range:skill&&rangeErrors.includes(message),blocked,
          goal:route&&!message?player.hero.goal:undefined})
      }
    }
    if(message)return send(ws,{type:'error',message})
    // Confirm each order directly, even when two commands arrive within one frame.
    if(m.type==='target'||m.type==='spell'&&m.spell==='courier'){
      const flag=m.type==='target'
      const affected=flag?(oldTarget===m.to?0:player.dispatched):player.redirected
      send(ws,{type:'orderResult',flag,to:m.to,affected})
    }
  }

  const timer=setInterval(()=>{
    if(!battle||battle.order)return
    const bots=seats.map(s=>!s||!peers.has(s.id))
    const computerSeats=seats.map(s=>!s)
    for(let i=0;i<speed;i++)battle.step(bots,computerSeats)
    if(battle.order){
      podium.begin(battle.order.length,honors(battle.players,[
        ['damage','Belagerungsmeister','Höchster Burgschaden'],['kills','Feldherr','Meiste besiegte Truppen']
      ]),frame)
      const places=[]
      battle.order.forEach((side,i)=>{
        if(seats[side])(places[battle.places[i]-1]??=[]).push(seats[side].id)
      })
      onResult?.({places:places.filter(Boolean),dnfIds:seats.filter(s=>s&&!peers.has(s.id)).map(s=>s.id),participants:seats.filter(Boolean).map(s=>s.id)})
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
      return {count:players.length,max:seats.length,phase:phase(),names:players.map(s=>s.name),playerIds:players.map(s=>s.id),readyRevision}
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
        if(u.id===host.id&&m?.type==='start'&&beforeStart){
          const message=checkSetup(slots)
          if(message)return send(ws,{type:'error',message})
          return beforeStart(ws,()=>handle(u.id,ws,m))
        }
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
