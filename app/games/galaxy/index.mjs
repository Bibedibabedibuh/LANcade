import {createBotNames} from '../../bot-names.mjs'
import {Presentation} from '../../presentation.mjs'
import {existsSync} from 'node:fs'
import {getAssetKeys,isSea} from 'node:sea'
import {localFiles} from '../../public/galaxy/local-audio.js'
import {createMatch,tick,standings,finalScores,dt,flightSpeed,eliminate} from './engine.mjs'
import {groundView} from './ground.mjs'
import {defaults,modes,trackingTime,colors,canLaunch,seekerKind,secondsRemaining} from '../../public/galaxy/rules.js'

const packed=isSea()?new Set(getAssetKeys()):null
const localAudio=localFiles.every(name=>{
  const asset='public/galaxy/raptor-local/'+name
  return packed?packed.has(asset):existsSync(new URL('../../'+asset,import.meta.url))
})
const safeInt=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max
const position=e=>[e.id,e.type??e.kind??+e.homing,Math.round(e.x),Math.round(e.y)]
function packShot(b){
  const row=position(b)
  // Seekers turn through 360 degrees, while the special only needs a slope.
  if(b.kind===seekerKind){
    const a=b.target
    row.push(Math.round(100*Math.atan2(b.vy,b.vx)))
    if(a.hp>0)row.push(Math.round(a.x),Math.round(a.y),a.w,a.h)
  }else if(b.special)row.push(Math.round(100*b.vx/-b.vy))
  // Upgraded main fire has a sixth field. The fifth holds the current
  // beam length for lasers or the flight slope for shells.
  else if(b.tier)row.push(Math.round(b.beam??100*b.vx/-b.vy),b.tier)
  return row
}
function pack(e){
  const pose=e.heading??Math.round((e.bank||0)*2)/2
  const row=[...position(e),e.w,e.h,e.hp,e.max,!!e.flash,pose,Math.max(0,Math.min(8,Math.ceil(e.cd*30)))]
  if(e.bonus)row.push(e.bonus)
  else if(e.lock!==undefined)row.push(e.lock)
  // Only bosses use the optional tail for recoil. Keep the sniper's angle
  // and every other enemy packet unchanged.
  else if(e.firedAt!==undefined&&e.age-e.firedAt<.2)row.push(Math.round((e.age-e.firedAt)/dt))
  return row
}
export function view(p){
  const {hp,cursor,up,weapon,nova,rocketReload,special,attack,boss,scroll,effect,noticeTime,notice,safe,slow,life,stage,sector}=p
  return {slot:p.slot,speed:flightSpeed(p),hp,cursor,up:[...up.slice(0,5),nova],weapon,nova,rocketReload,special,attack,boss,scroll,effect,notice:noticeTime&&!p.incoming?notice:'',safe,slow,life,stage,sector,
    targetRefused:p.targetRefused?true:undefined,
    muzzle:p.lastVolley!=null&&life-p.lastVolley<.09?Math.round((1-(life-p.lastVolley)/.09)*100)/100:0,
    startIn:p.startIn,cause:p.dead?p.cause:undefined,afflicted:p.afflicted,attacker:p.effect>=0?p.attacker:'',shade:p.shade,
    shadePhase:p.shade?p.shadePhase:undefined,
    theft:p.theft?.text,reinforcements:p.enemies.filter(e=>e.reinforcement&&e.hp>0).length,
    missiles:p.bullets.filter(b=>b.homing).map(b=>Math.max(0,trackingTime-b.t)),
    hint:p.hint,outgoing:p.outgoing,pending:p.pending,gap:p.gap,
    pass:p.pass,alert:p.alert,ground:groundView(p),enemies:p.enemies.map(pack),bullets:p.bullets.map(position),shots:p.shots.map(packShot),
    trail:[9,18,27].slice(0,up[3]).map(i=>p.trail[i]||{x:p.x,y:p.y}),
    items:p.items,fx:p.fx}
}
export function createGame({broadcastView,beforeStart,onStart,host,session=false,onChange,onResult,clock=()=>performance.now()}){
  const clients=new Map(),settings={...defaults},bots=[]
  const botName = createBotNames(() => clients.values(), () => bots)
  const podium=new Presentation(session,clock)
  let game=null,closed=false,stamp=0,serial=0
  const running=()=>game&&!game.final
  const humans=()=>[...clients.values()].slice(0,12)
  const roster=()=>[...humans(),...bots].slice(0,12)
  // Only lobby identities carry a verified Dashboard selection. Keep the
  // original RGB value even when several profiles share a palette entry.
  function assignColors(seats){
    const taken=new Set(),pending=[]
    for(const seat of seats){
      if(seat.profileColor){
        seat.color=seat.profileColor
        taken.add(seat.color)
      }
    }
    for(const seat of seats){
      if(seat.profileColor)continue
      if(colors.includes(seat.color)&&!taken.has(seat.color))taken.add(seat.color)
      else pending.push(seat)
    }
    for(const seat of pending){
      seat.color=colors.find(color=>!taken.has(color))
      taken.add(seat.color)
    }
  }
  const pilot=id=>game?.players.find(p=>p.id===id)
  function status(){
    const list=game?.players??roster()
    return {phase:running()?'running':game?'finished':'lobby',max:12,count:list.length,names:list.map(p=>p.name),
      needsBot:!game&&settings.mode==='team'&&list.length<2,
      playerIds:list.filter(p=>p.bot<0).map(p=>p.id),spectate:true,replaceable:!game&&bots.length>0}
  }
  function broadcast(){
    const rows=game?game.final??standings(game):roster().map(({name,id,bot,ship,team,color},slot)=>({name,id,ship,bot,team,slot,color}))
    const report=podium.snapshot()
    if(report&&(podium.done||!report.awards.length))report.history=game.history
    const phase=status().phase,marks=game?.players.map(a=>a.deaths.slice(-48))
    function frame(id,specialResults,subject){
      const owner=pilot(id)
      let p=owner||subject||game?.players[0]
      const watching=running()&&p.outAt!=null
      if(watching){
        const selected=pilot(owner?.watch)
        p=selected&&selected.outAt==null?selected:
          pilot(rows.find(a=>!a.dead)?.id)??pilot(rows.find(a=>a.outAt==null)?.id)??p
        if(owner)owner.watch=p.id
      }
      const world=running()?view(p):null
      if(watching&&owner){
        world.observer={attack:owner.attack,outgoing:owner.outgoing,targetRefused:!!owner.targetRefused}
      }
      return JSON.stringify({id,host:id===host.id,session,settings,rows,phase,localAudio,specialResults,
        time:game?.time,freeze:game?.freeze,report,world,marks})
    }
    broadcastView?.(()=>frame('viewer'),false,null,()=>{
      const live=rows.filter(p=>p.outAt==null&&!p.dead)
      const target=live[Math.floor(Math.max(0,game?.time||0)/10)%live.length]
      return frame('viewer',null,pilot(target?.id))
    })
    for(const c of clients.values()){
      if(c.ws?.readyState!==1||running()&&c.ws.bufferedAmount>65536)continue
      // Private receipts stay queued across skipped broadcasts, never in the spectator view.
      const p=running()?pilot(c.id):null
      c.ws.send(frame(c.id,p?.specialResults))
      if(p?.specialResults)p.specialResults=undefined
    }
  }
  function change(){if(!game)assignColors(roster());broadcast();onChange?.()}
  function finish(){
    game.finished=true
    game.final=finalScores(game)
    podium.begin(game.final.length,game.awards,broadcast)
    const places=[]
    for(const p of game.final)(places[p.rank-1]??=[]).push(p.id)
    change()
    onResult?.({places,dnfIds:game.players.filter(p=>p.bot<0&&!clients.has(p.id)).map(p=>p.id),
      participants:game.players.filter(p=>p.bot<0).map(p=>p.id),presentationDone:podium.finished})
  }
  function advance(){
    if(!running())return
    const now=clock()
    stamp=Math.max(stamp,now-1000)
    // Stretch only the last 20 simulation ticks. Scoring and scoring time
    // are identical to a normal round, then the authoritative scene freezes.
    while(!game.finished){
      const interval=dt*(secondsRemaining(game,game.time)<=1/3?3000:1000)
      if(stamp+interval>now)break
      tick(game)
      stamp+=interval
    }
    if(game.finished){
      game.freeze=Math.min(1,(now-stamp)/850)
      if(game.freeze>=1)return finish()
    }
    broadcast()
  }
  function handle(c,m){
    const owner=c.id===host.id
    if(running()){
      if(game.finished)return
      if(m.type==='stop'&&owner&&game.time>0&&(game.mode!=='survival'||game.players.length===1))return finish()
      const p=pilot(c.id)
      if(!p||m.type!=='input'||!Array.isArray(m.keys))return
      if(p.outAt!=null){
        const target=pilot(m.target)
        if(target&&target.outAt==null)p.watch=target.id
        const sabotage=m.keys.includes('sabotage')
        if(sabotage&&!c.last?.sabotage&&p.attack>=100)p.actions={sabotage,target:m.target}
        c.last={sabotage}
        return
      }
      p.keys={}
      for(const key of ['up','down','left','right','fire','special','upgrade','nova','sabotage','target']){
        if(!m.keys.includes(key))continue
        p.keys[key]=true
        if(!c.last?.[key]&&game.time>=0&&!p.startIn&&!p.dead){
          p.inputs++
          // A release or a later cursor change may arrive before the next tick.
          if(key==='sabotage'&&!p.actions.sabotage)p.actions.target=m.target
          if(key!=='target')p.actions[key]=true
          if(key==='special'&&safeInt(m.specialId,Number.MAX_SAFE_INTEGER)){
            const ids=p.actions.specialIds??=[]
            if(ids.length<32)ids.push(m.specialId)
          }
        }
      }
      c.last=p.keys
      return
    }
    if(game){
      if(podium.handle(m,owner,!!pilot(c.id)))return
      if(owner&&!session&&m.type==='lobby'&&podium.done){return returnToLobby()}
      return
    }
    const b=bots.find(b=>b.id===m.id)
    if(m.type==='ship'&&safeInt(m.value,2)){
      if(owner&&b)b.ship=m.value
      else c.ship=m.value
    }else if(!owner)return
    else if(m.type==='bot'&&roster().length<12){
      do {
        const previous=bots.at(-1)
        const team=previous&&settings.mode==='team'?previous.team:roster().length%2
        bots.push({id:'bot'+(++serial),get name(){return botName(this.id)},ship:previous?.ship??serial%3,bot:previous?.bot??1,team})
      } while(m.fill===true&&roster().length<12)
    }else if(m.type==='clearBots')bots.length=0
    else if(m.type==='remove'&&b)bots.splice(bots.indexOf(b),1)
    else if(m.type==='ai'&&b&&safeInt(m.value,2))b.bot=m.value
    else if(m.type==='team'&&safeInt(m.value,1)){
      const a=roster().find(p=>p.id===m.id)
      if(a)a.team=m.value
    }else if(m.type==='config'){
      const {key,value}=m
      const max={minutes:60,respawn:15,difficulty:3,catchup:3,stage:9}
      if(key==='mode'&&Object.hasOwn(modes,value)&&typeof value==='string')settings.mode=value
      else if(Object.hasOwn(max,key)&&safeInt(value,max[key])&&(!['minutes','respawn'].includes(key)||value>0))settings[key]=value
      else return
    }else if(m.type==='start'){
      const seats=roster().filter(a=>a.bot>=0||a.ws?.readyState===1)
      if(!canLaunch(seats,settings.mode))return
      for(const p of seats)p.last={}
      game=createMatch(seats,settings)
      onStart?.(game.players.filter(p=>p.bot<0).map(p=>p.id),-game.time*1000)
      stamp=clock()
    }else return
    change()
  }
  function leave(user){
    const c=clients.get(user.id)
    if(!c)return
    clearTimeout(c.timer)
    clients.delete(c.id)
    c.ws?.close(4004)
    const p=pilot(c.id)
    if(p)p.keys={}
    if(p&&running()&&!game.finished&&game.mode==='survival')eliminate(game,p)
    change()
  }
  function updateProfile(c,name,profileColor){
    c.name=name
    c.profileColor=profileColor
    const p=pilot(c.id)
    if(!p)return
    p.name=name
    p.profileColor=profileColor
    assignColors(game.players)
    // Keep the names recorded at the finish even after a profile is unlinked.
    for(const row of game.final||[])row.color=game.players[row.slot].color
  }
  function connect(ws,{id,name,profileColor}){
    if(closed)return ws.close(4001)
    const c=clients.get(id)||{id,name,ship:pilot(id)?.ship??0,color:pilot(id)?.color,bot:-1,team:humans().length%2}
    clearTimeout(c.timer)
    c.ws?.close(4002)
    // The replacement socket owns a new set of input edges. Already queued
    // one-shot actions still belong to the simulation, held keys do not.
    c.last={}
    const active=pilot(id)
    if(active)active.keys={}
    c.ws=ws;clients.set(id,c)
    updateProfile(c,name,profileColor)
    if(humans().length+bots.length>12)bots.pop()
    ws.on('error',()=>{})
    ws.on('message',raw=>{
      if(closed||c.ws!==ws||raw.length>1024)return
      let m
      try{m=JSON.parse(raw)}catch{return}
      if(c.id===host.id&&m?.type==='start'&&beforeStart)return beforeStart(ws,()=>handle(c,m))
      if(m&&typeof m==='object')handle(c,m)
    })
    ws.on('close',()=>{
      if(closed||c.ws!==ws||!clients.has(id))return
      c.ws=null
      if(pilot(id))pilot(id).keys={}
      c.timer=setTimeout(()=>leave(c),15000).unref()
    })
    change()
  }
  const timer=setInterval(advance,1000/30).unref()
  function returnToLobby(){
    podium.stop();game=null;change()
  }
  return {returnToLobby,
    debugState:()=>game,
    presentationDone:podium.finished,leaderChanged:broadcast,watch:broadcast,connect,status,leave,updateUser({id,name,profileColor}){
    if(!clients.has(id))return
    updateProfile(clients.get(id),name,profileColor)
    change()
  },close(){
    closed=true;clearInterval(timer);podium.stop()
    for(const c of clients.values()){clearTimeout(c.timer);c.ws?.close(4001)}
    clients.clear()
  }}
}
