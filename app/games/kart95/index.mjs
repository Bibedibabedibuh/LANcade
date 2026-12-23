import {awardRace,raceScores,lineup} from './race-extras.mjs'
import {raceFrame} from './frame.mjs'
import {scoreRace,nextGrid,standings,transitionSeed} from './championship.mjs'
import {lanAwards} from './lan-rules.mjs'
import {packProfile} from './pack-rules.mjs'
import {roomRules} from './room-rules.mjs'
import {Presentation,honors} from '../../presentation.mjs'
import {battleRequirement} from '../../public/kart95/track.js'
import {makeRace,cupLineup,countdownTicks,step,active,results} from './race.mjs'
import {DRIFT,FIRE,BACK,drivers,driverClass,availableDriver,variants,tracks,courseInCup,cupFor,lanCupOrder,packs} from '../../public/kart95/track.js'
import {guestSheet,itemSheet,catalogSheet} from './packs.mjs'

const online=c=>c.ws?.readyState===1
const seat=({name,id,avatar},driver,skin)=>({name,id,avatar,driver,skin,profile:driverClass[driver]})
export {nextGrid}
export function scoreHeat(players,cup,attempts,pack){
  const rules=packProfile(pack).rules
  return scoreRace(players,cup,attempts,rules,players.length===8?rules.gpPoints:lanAwards)
}
export function createGame({host,session=false,beforeStart,beforePractice,onStart,onChange,onResult,broadcastView,clock=()=>performance.now()}){
  const {settings:options,change}=roomRules(session)
  const installed=drivers.map((_,i)=>i).filter(i=>availableDriver(i,catalogSheet,guestSheet))
  options.extendedDrivers=installed.length>8
  let pool=installed,max=Math.min(12,pool.length)
  const people=new Map([[host.id,seat(host,pool[0])]]),bots=[],inputs=new Map()
  function freeDriver(){
    const taken=new Set([...people.values(),...bots].map(p=>p.driver))
    return pool.find(id=>!taken.has(id))
  }
  const podium=new Presentation(session)
  function driverField(extended){
    if(typeof extended!=='boolean'||extended===options.extendedDrivers||extended&&installed.length<=8)return
    // Keep every connected or temporarily reserved human seat. Only bots
    // may leave the grid when switching to the original eight drivers.
    if(!extended&&people.size>8)return broadcast()
    options.extendedDrivers=extended
    pool=extended?installed:installed.filter(id=>id<8)
    max=Math.min(12,pool.length)
    if(!extended){
      bots.length=Math.min(bots.length,max-people.size)
      for(const p of [...people.values(),...bots]){
        p.skin=undefined
        if(!pool.includes(p.driver)){
          p.driver=freeDriver()
          p.profile=driverClass[p.driver]
        }
      }
    }
    changed()
  }
  let race,closed=false,phase='lobby',startTime,startTick,round=0,heat=0,cup=[],next,nextAt,frameAt=0
  let attempts=null,retry=false,revision=0
  const rider=id=>race?.players.find(p=>p.id===id)
  const roster=()=>lineup(cupLineup([...people.values()].map(({name,id,avatar,driver,skin,profile,ws})=>({name,id,avatar,driver,skin,profile,online:online({ws})})).concat(bots),options.mode),options)
  function status(){
    const players=race?.players||roster()
    return {phase,rematch:options.mode==='race'&&!session,count:players.length,max,names:players.map(p=>p.name),playerIds:players.filter(p=>p.bot==null).map(p=>p.id),
      spectate:true,replaceable:phase==='lobby'&&!!bots.length}
  }
  function broadcast(transition=false,joining=null){
    if(closed)return
    const remaining=phase==='running'&&!next?race?.players.find(p=>p.gpDecision)?.gpDecision.remaining:null
    const state={revision:++revision,phase,session,max,hostId:host.id,round,heat,cup,attempts:remaining??attempts,retry,settings:race?.settings||options,report:podium.snapshot(),
      ...(race?.teams?.length?{teams:race.teams}:{}),...(next&&race?.awards?{awards:race.awards}:{}),
      ...(race?raceFrame(race):{players:roster()}),next:!!next,nextMs:next?Math.max(0,Math.round(nextAt-clock())):undefined}
    const data=JSON.stringify({type:'state',state},(_,v)=>typeof v==='number'&&!Number.isInteger(v)?Math.round(v*10000)/10000:v)
    broadcastView?.(data)
    // Queue one authoritative snapshot behind the welcome payload.
    // Intermissions have no periodic update to replace a skipped one.
    for(const c of people.values()){
      if(online(c)&&(phase!=='running'||transition||c===joining||c.ws.bufferedAmount<65536))c.ws.send(data)
    }
  }
  function changed(joining=null,transition=false){broadcast(transition,joining);onChange?.()}
  function launch(players,transitionSeed){
    const restarting=retry
    retry=false;round++;inputs.clear()
    race=makeRace(players,{...options,track:courseInCup(options.track,heat)},transitionSeed,restarting)
    race.gpAttempts=attempts
    phase='running';startTime=clock();startTick=race.tick;frameAt=0
    changed()
  }
  function finish(){
    const players=race.players
    if(options.bonusAwards&&['race','cup'].includes(options.mode))race.awards=awardRace(players)
    if(options.mode==='race'&&(race.awards||options.format>=2))race.teams=raceScores(players)
    if(options.mode==='cup'){
      const result=scoreHeat(players,cup,attempts,cupFor(options.track).pack)
      const {solo,failed}=result
      if(race.awards&&!failed){
        for(const row of cup){
          const p=players.find(p=>p.id===row.id)
          row.points+=p.bonus||0
          p.points=row.points
        }
        if(solo)cup.sort((a,b)=>b.points-a.points)
      }else if(failed)race.awards=[]
      attempts=result.attempts
      // Leaving a waiting solo prompt must not launch a bots-only retry.
      retry=failed&&attempts>0&&!solo.retired
      if(retry||!failed&&heat+1<cupFor(options.track).tracks.length&&players.some(p=>p.bot==null&&!p.dnf)){
        const delay=retry?packProfile(cupFor(options.track).pack).retryDelay*1000/60:6500
        nextAt=clock()+delay
        next=setTimeout(()=>{
          next=null
          const grid=nextGrid(players,solo?cup:null)
          // A departure during the break can remove the last human.
          // Keep the awarded heat and publish its standings exactly once.
          if(!grid.some(p=>p.bot==null&&!p.dnf)){
            retry=false
            rankCup(players)
            return publishResults(players)
          }
          if(!retry)heat++
          launch(grid,solo?transitionSeed(race,retry):undefined)
        },delay).unref()
        // No periodic snapshots during intermission. Queue this result once
        // even for a slow peer so it cannot miss a whole heat's standings.
        broadcast(true);return
      }
      if(solo&&!failed&&!solo.dnf){
        for(const p of players)p.rank=1+cup.findIndex(row=>row.id===p.id)
      }else if(!failed)rankCup(players)
    }
    publishResults(players)
  }
  function rankCup(players){
    const compare=lanCupOrder(cup)
    const sorted=players.slice().sort((a,b)=>compare(a,b)||a.gridRank-b.gridRank||a.n-b.n)
    for(const [i,p] of sorted.entries())p.rank=p.dnf?null:i+1
  }
  function publishResults(players){
    phase='finished'
    const eligible=players.filter(p=>!p.dnf)
    for(const p of eligible)p.gain=Math.max(0,p.gridRank-p.rank)
    const reel=options.mode!=='trial'&&eligible.length&&!players.some(p=>p.gpOut)&&!retry
    podium.begin(players.length,race.awards??honors(eligible,[['hits','Volltreffer','Meiste Treffer'],['gain','Aufholjagd','Gewonnene PlÃ¤tze']]),broadcast,reel?3200:0)
    broadcast()
    if(options.mode!=='trial'&&options.mode!=='arena'){
      const ranked=race.teams?.length?players.map(p=>({...p,rank:p.teamRank})):players
      onResult?.(results(ranked))
    }
    onChange?.()
  }
  function advance(){
    if(phase!=='running'||next||closed)return
    const now=clock(),target=Math.floor((now-startTime)*.06)+startTick
    for(let i=0;i<60&&race.tick<target&&!race.done;i++){
      for(const input of inputs.values())if(now-input.time>500)input.keys=input.tap=0
      step(race,inputs)
    }
    if(race.done)finish()
    else if(now>=frameAt){frameAt=now+49;broadcast()}
  }
  const timer=setInterval(advance,1000/60).unref()
  function drop(c,explicit=false){
    if(closed)return
    c.ws=null;inputs.delete(c.id)
    const p=rider(c.id)
    if(p)p.online=false
    const expire=()=>{
      if(closed||online(c)||people.get(c.id)!==c)return
      if(c.id!==host.id)people.delete(c.id)
      const current=rider(c.id)
      // The cup table changes on retirement. No periodic snapshot can
      // replace a skipped update until the next grid starts.
      const standingsChanged=!!next&&current&&!current.dnf
      if(current&&phase==='running'){
        if(next)current.dnf=true
        else if(active(current)){
          // Expiry broadcasts between simulation steps. Remove this place
          // immediately, preserving ties and already completed heats.
          for(const p of race.players)if(!p.dnf&&p.rank>current.rank)p.rank--
          current.dnf=true
          current.rank=null
        }
        else if(options.mode==='cup')current.retired=true
      }
      changed(null,standingsChanged)
    }
    clearTimeout(c.timeout)
    if(explicit)expire()
    else {c.timeout=setTimeout(expire,15000).unref();changed()}
  }
  function leave(user){
    const c=people.get(user.id)
    if(c){const ws=c.ws;drop(c,true);ws?.close(4004)}
  }
  function handle(c,msg){
    if(!msg||typeof msg.type!=='string')return
    const boss=c.id===host.id
    if(msg.type==='leave')return leave(c)
    if(msg.type==='confirmRankOut'){
      const p=rider(c.id)
      if(phase==='running'&&!next&&msg.round===round&&p?.online&&!p.dnf&&p.gpDecision?.ready)
        race.confirmRankOut=true
      return
    }
    if(msg.type==='input'){
      const {seq,keys}=msg
      if(phase!=='running'||next||msg.round!==round||!Number.isSafeInteger(seq)||seq<0||
        !Number.isInteger(keys)||keys<0||keys>255||!rider(c.id))return
      const old=inputs.get(c.id)
      if(old&&!old.resuming&&old.seq>=seq)return
      // Only buffer taps for a playable step. The tick after -1 is green.
      // Held buttons and countdown engine revs still use the live keys.
      const tap=race.tick < -1 ? 0 : (old?.tap||0)|(keys&~(old?.keys||0)&(FIRE|BACK|DRIFT))
      inputs.set(c.id,{seq,keys,tap,time:clock()})
      return
    }
    if(phase==='finished'){
      if(boss&&!session&&msg.type==='rematch'&&msg.round===round&&options.mode==='race'){
        startRound(c,true,msg.mirror===true)
      }else if(boss&&!session&&msg.type==='lobby'){
        podium.stop();race=null;phase='lobby';cup=[];heat=0;attempts=null;retry=false;changed()
      }else podium.handle(msg,boss,!!rider(c.id))
      return
    }
    if(phase!=='lobby')return
    if(msg.type==='driver'){
      if(!pool.includes(msg.value))return
      // The base driver owns the slot across all skins. Resolve claims synchronously.
      const owner=[...people.values()].find(p=>p!==c&&p.driver===msg.value)
      if(owner){
        c.ws.send(JSON.stringify({type:'error',message:drivers[msg.value]+' ist bereits von '+owner.name+' belegt.'}))
        return
      }
      const bot=bots.find(p=>p.driver===msg.value)
      if(bot){bot.driver=c.driver;bot.profile=c.profile}
      c.driver=msg.value
      c.skin=options.extendedDrivers?variants(c.driver,catalogSheet,guestSheet).find(([key])=>key&&key===msg.skin)?.[0]:undefined
      c.profile=driverClass[c.driver]
      return changed()
    }
    if(!boss)return
    if(msg.type==='option'&&tracks.length){
      if(msg.key==='extendedDrivers')return driverField(msg.value)
      if(typeof msg.key!=='string'||!change(msg.key,msg.value,people.size))return
      if(options.mode==='trial')bots.length=0
      return changed()
    }
    if(msg.type==='bot'&&options.mode!=='trial'){
      if(msg.action==='clear')bots.length=0
      else if(msg.action==='remove')bots.pop()
      else if([0,1,2].includes(msg.level)){
        if(msg.action==='level')bots.forEach(p=>p.bot=msg.level)
        else do{
          if(people.size+bots.length>=max)break
          const n=bots.length+1,driver=freeDriver()
          bots.push({id:'kart95-ki-'+n,name:'Bot '+n,bot:msg.level,driver,profile:driverClass[driver],online:true})
        }while(msg.action==='fill')
      }
      changed()
    }
    if(msg.type==='start'&&tracks.length)startRound(c)
  }
  function startRound(c,rematch=false,mirror=false){
    const mode=options.mode,requestedRound=round
    const start=()=>{
      if(phase!==(rematch?'finished':'lobby')||requestedRound!==round||closed||mode!==options.mode||!online(c))return
      const players=roster().filter(p=>p.online)
      if(battleRequirement(options,players.length))return
      if(mode==='trial'&&players.length!==1)return
      if(rematch){
        podium.stop()
        if(mirror)change('mirror',!options.mirror,people.size)
      }
      attempts=mode==='cup'&&players.length===8&&players.filter(p=>p.bot==null).length===1?
        packProfile(cupFor(options.track).pack).rules.gpAttempts:null
      heat=0;cup=mode==='cup'?standings(players,attempts!=null):[]
      if(mode!=='trial')onStart?.(players.filter(p=>p.bot==null).map(p=>p.id),countdownTicks(tracks[options.track])*1000/60)
      launch(players)
    }
    const gate=mode==='trial'?beforePractice:beforeStart
    if(gate)gate(c.ws,start);else start()
  }
  const welcome=(ws,id)=>ws.send(JSON.stringify({type:'welcome',id,packs,guestSheet,catalogSheet,itemSheet}))
  function connect(ws,user){
    if(closed)return ws.close(4001)
    let c=people.get(user.id)
    if(!c){
      const previous=rider(user.id)
      if(people.size>=max||phase!=='lobby'&&!previous)return ws.close(4004)
      if(people.size+bots.length>=max)bots.pop()
      c=seat(user,previous?.driver??freeDriver(),previous?.skin)
      people.set(user.id,c)
      if(options.mode==='trial')options.mode='race'
    }
    const old=c.ws;c.ws=ws;clearTimeout(c.timeout)
    old?.close(4002)
    const p=rider(user.id)
    if(p&&!p.dnf){
      // Reattach to the authoritative kart. Respawning here skips jumps, hits and Lakitu.
      p.online=true;inputs.delete(c.id)
      // Until the first fresh packet, avoid a false release/press pair.
      // Retain only already applied action buttons, never queued taps or gas.
      // The normal input timeout bounds the wait. Sequence zero is valid.
      const held=p.held&(FIRE|BACK|DRIFT)
      if(held&&active(p)&&!next)inputs.set(c.id,{seq:p.seq,resuming:true,keys:held,tap:0,time:clock()})
    }
    ws.on('error',()=>{})
    ws.on('message',raw=>{
      if(closed||c.ws!==ws||raw.length>512)return
      let msg
      try{msg=JSON.parse(raw)}catch{return}
      handle(c,msg)
    })
    ws.on('close',()=>{if(c.ws===ws)drop(c)})
    welcome(ws,user.id);changed(c)
  }
  function close(){
    closed=true;clearTimeout(next);clearInterval(timer);podium.stop()
    for(const c of people.values()){clearTimeout(c.timeout);c.ws?.close(4001)}
  }
  return {connect,status,leave,close,presentationDone:podium.finished,
    watch(ws,user){welcome(ws,user.id);broadcast()},
    updateUser({id,name,avatar}){for(const p of [people.get(id),rider(id)])if(p)Object.assign(p,{name,avatar});broadcast()}}
}
