import {validBotLevel} from '../../public/bot-levels.js'
import {createBotNames} from '../../bot-names.mjs'
import {awardRace,raceScores,lineup} from './race-extras.mjs'
import {raceFrame} from './frame.mjs'
import {scoreRace,nextGrid,standings} from './championship.mjs'
import {lanAwards} from './lan-rules.mjs'
import {packProfile} from './pack-rules.mjs'
import {roomRules,randomCourses} from './room-rules.mjs'
import {Presentation,honors} from '../../presentation.mjs'
import {battleRequirement,cupBoardMs,victoryMs,courseVoteMs,courseDrawMs} from '../../public/kart95/track.js'
import {makeRace,cupLineup,countdownTicks,step,active,results} from './race.mjs'
import {DRIFT,FIRE,BACK,drivers,driverClass,availableDriver,variants,tracks,selectableCourse,courseInCup,cupFor,lanCupOrder,packs} from '../../public/kart95/track.js'
import {guestSheet,itemSheet,catalogSheet} from './packs.mjs'

const online=c=>c.ws?.readyState===1
const seat=({name,id,avatar},driver,skin)=>({name,id,avatar,driver,skin,profile:driverClass[driver]})
export {nextGrid}
export function scoreHeat(players,cup,attempts,pack){
  const rules=packProfile(pack).rules
  return scoreRace(players,cup,attempts,rules,attempts!=null&&players.length===8?rules.gpPoints:lanAwards)
}
export function createGame({host,session=false,beforeStart,beforePractice,onStart,onChange,onResult,broadcastView,clock=()=>performance.now()}){
  const {settings:options,change}=roomRules(session)
  const installed=drivers.map((_,i)=>i).filter(i=>availableDriver(i,catalogSheet,guestSheet))
  options.extendedDrivers=installed.length>8
  let pool=installed,max=Math.min(12,pool.length)
  const people=new Map([[host.id,seat(host,pool[0])]]),bots=[],inputs=new Map()
  const botName = createBotNames(() => people.values(), () => bots)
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
  let revision=0,drawCourse
  const series=()=>options.mode==='series'
  const field=()=>race?.players??next?.grid
  const rider=id=>field()?.find(p=>p.id===id)
  function botsRemaining(){
    if(phase!=='running'||next||!race||race.done||race.tick<0||race.road.arena||options.mode==='trial')return false
    // An offline driver still owns the seat until the reconnect timeout expires.
    let bots=false
    for(const p of race.players)if(active(p)){
      if(p.bot==null)return false
      bots=true
    }
    return bots
  }
  const roster=()=>lineup(cupLineup([...people.values()].map(({name,id,avatar,driver,skin,profile,ws})=>({name,id,avatar,driver,skin,profile,online:online({ws})})).concat(bots),options.mode),options)
  function status(){
    const players=field()||roster()
    return {phase,rematch:options.mode==='race'&&!session,count:players.length,max,names:players.map(p=>p.name),playerIds:players.filter(p=>p.bot==null).map(p=>p.id),
      spectate:true,replaceable:phase==='lobby'&&!!bots.length}
  }
  function broadcast(transition=false,joining=null){
    if(closed)return
    const settings=race?.settings||options
    const state={revision:++revision,phase,session,max,hostId:host.id,round,heat,cup,attempts:null,retry:false,settings,report:podium.snapshot(),
      ...(botsRemaining()?{botFinish:race.fastForward?'running':'available'}:{}),
      ...(series()&&next?{nextTrack:next.track,pickTrack:next.picking,ballot:next.ballot}:{}),
      ...(race?.cupBoard?{cupBoard:race.cupBoard}:{}),baseResult:race?.baseResult,
      ...(race?.teams?.length?{teams:race.teams}:{}),...(next&&race?.awards?{awards:race.awards}:{}),
      ...(race?raceFrame(race):{players:field()||roster()}),next:!!next,nextMs:next?Math.max(0,Math.round(nextAt-clock())):undefined}
    const data=JSON.stringify({type:'state',state},(_,v)=>typeof v==='number'&&!Number.isInteger(v)?Math.round(v*10000)/10000:v)
    broadcastView?.(data)
    // Queue one authoritative snapshot behind the welcome payload.
    // Intermissions have no periodic update to replace a skipped one.
    for(const c of people.values()){
      if(online(c)&&(phase!=='running'||transition||c===joining||c.ws.bufferedAmount<65536))c.ws.send(data)
    }
  }
  function changed(joining=null,transition=false){broadcast(transition,joining);onChange?.()}
  function launch(players,track=courseInCup(options.track,heat)){
    round++;inputs.clear()
    // Each custom heat uses the regular race physics, with no GP
    // qualification, lives or team/knockout rules from the lobby.
    const settings={...options,track}
    if(series())delete settings.format
    if(settings.mode!=='race'||settings.format!==1||players.length<8)delete settings.compactKnockout
    race=makeRace(players,settings)
    phase='running';startTime=clock();startTick=race.tick;frameAt=0
    changed()
  }
  function startFirstHeat(players,track){
    if(options.mode!=='trial')onStart?.(players.filter(p=>p.bot==null).map(p=>p.id),countdownTicks(tracks[track])*1000/60)
    launch(players,track)
  }
  function resumeHeat(track){
    if(next.grid){
      // The opening ballot precedes the simulation, countdown and scoring.
      const starters=next.grid.filter(p=>!p.dnf)
      next=null
      if(!starters.some(p=>p.bot==null)){
        phase='lobby';cup=[]
        return changed()
      }
      cup=standings(starters,false)
      return startFirstHeat(starters,track)
    }
    const players=race.players
    next=null
    const grid=nextGrid(players)
    if(!grid.some(p=>p.bot==null&&!p.dnf)){
      rankCup(players)
      return publishResults(players)
    }
    heat++
    launch(grid,track)
  }
  function openBallot(){
    const entries=field().filter(p=>p.bot==null&&!p.dnf&&!p.retired).map(p=>({id:p.id,track:null}))
    next.ballot={entries,winner:null,raceNumber:next.grid?1:heat+2}
    nextAt=clock()+courseVoteMs
    next.timer=setTimeout(drawBallot,courseVoteMs).unref()
    broadcast(true)
  }
  function drawBallot(){
    const ballot=next.ballot
    clearTimeout(next.timer)
    if(!ballot.entries.length)return resumeHeat()
    // Sample seats, not distinct tracks. Two matching choices get two tickets.
    const tickets=ballot.entries.flatMap((e,i)=>e.track==null?[]:[i])
    ballot.winner=tickets.length?tickets[Math.floor(Math.random()*tickets.length)]:-1
    next.track=ballot.entries[ballot.winner]?.track??randomCourses('all')()
    nextAt=clock()+courseDrawMs
    next.timer=setTimeout(()=>resumeHeat(next.track),courseDrawMs).unref()
    broadcast(true)
  }
  function updateBallot(){
    if(next.ballot.entries.every(e=>e.track!=null||e.abstained))drawBallot()
    else broadcast(true)
  }
  function finish(){
    const players=race.players
    if(options.bonusAwards&&['race','cup','series'].includes(options.mode))race.awards=awardRace(players)
    if(options.mode==='race'&&(race.awards||options.format>=2))race.teams=raceScores(players)
    if(options.mode==='cup'||series()){
      // Preserve the old ranking before scoreHeat updates the table and
      // rankCup replaces the finishing positions with championship ranks.
      const prior=players.slice().sort(lanCupOrder(cup))
      const board=prior.map(({id})=>({id,points:cup.find(row=>row.id===id).points,
        place:players.find(p=>p.id===id).rank}))
      const pack=cupFor(race.settings.track).pack
      // Every LAN heat counts, including solo cups with seven CPU opponents.
      scoreHeat(players,cup,null,pack)
      if(race.awards){
        for(const row of cup){
          const p=players.find(p=>p.id===row.id)
          row.points+=p.bonus||0
          p.points=row.points
        }
      }
      race.cupBoard=board
      const count=series()?options.seriesCount:cupFor(options.track).tracks.length
      if(heat+1<count&&players.some(p=>p.bot==null&&!p.dnf)){
        nextAt=clock()+cupBoardMs
        next={track:drawCourse?.(),picking:false}
        next.timer=setTimeout(()=>{
          if(series()&&!drawCourse&&players.some(p=>p.bot==null&&!p.dnf&&!p.retired)){
            if(options.seriesPick==='vote')return openBallot()
            next.picking=true
            return broadcast(true)
          }
          resumeHeat(next.track)
        },cupBoardMs).unref()
        // No periodic snapshots during intermission. Queue this result once
        // even for a slow peer so it cannot miss a whole heat's standings.
        broadcast(true);return
      }
      rankCup(players)
    }
    publishResults(players)
  }
  function rankCup(players,table=cup){
    const compare=lanCupOrder(table)
    const sorted=players.slice().sort((a,b)=>compare(a,b)||a.gridRank-b.gridRank||a.n-b.n)
    for(const [i,p] of sorted.entries())p.rank=p.dnf?null:i+1
  }
  function publishResults(players){
    phase='finished'
    const eligible=players.filter(p=>!p.dnf)
    for(const p of eligible)p.gain=Math.max(0,p.gridRank-p.rank)
    if(race.awards?.length){
      const base=players.map(p=>({...p,points:p.points-(p.bonus||0),bonus:0}))
      if(race.teams?.length)raceScores(base)
      else if(options.mode==='cup'||series()){
        const points=new Map(base.map(p=>[p.id,p.points]))
        rankCup(base,cup.map(row=>({...row,points:points.get(row.id)??row.points})))
      }
      race.baseResult=base.map(({id,rank,teamRank,points})=>({id,rank,teamRank,points}))
    }
    // Keep the closing shot on the same clock as the board and bonus reveals.
    const lead=eligible.some(p=>p.rank===1)?victoryMs+(race.cupBoard?cupBoardMs:0):0
    podium.begin(players.length,race.awards??honors(eligible,[['hits','Volltreffer','Meiste Treffer'],['gain','Aufholjagd','Gewonnene PlÃ¤tze']]),broadcast,lead)
    broadcast()
    if(options.mode!=='trial'&&options.mode!=='arena'){
      const ranked=race.teams?.length?players.map(p=>({...p,rank:p.teamRank})):players
      onResult?.(results(ranked))
    }
    onChange?.()
  }
  function advance(){
    if(phase!=='running'||next||closed)return
    if(race.fastForward){
      // Run the same physics, AI, deadlines and scoring. Bound each slice so
      // other rooms and reconnects keep getting time on the server.
      const until=performance.now()+8
      for(let i=0;i<240&&!race.done;i++){
        step(race,inputs)
        if((i&15)===15&&performance.now()>=until)break
      }
      if(race.done)finish()
      return
    }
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
          if(race.cutAt)race.objects=race.objects.filter(o=>o.owner!==current.n)
        }
        else if(options.mode==='cup'||series())current.retired=true
      }
      if(next?.picking&&!race.players.some(p=>p.bot==null&&!p.dnf&&!p.retired))return resumeHeat()
      if(next?.ballot?.winner===null){
        next.ballot.entries=next.ballot.entries.filter(e=>e.id!==c.id)
        updateBallot()
        onChange?.()
        return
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
    if(msg.type==='skipBots'){
      const p=rider(c.id)
      if(msg.round!==round||!botsRemaining()||race.fastForward||!online(c)||
        !p?.online||p.bot!=null||p.dnf||p.retired||p.finish==null&&!p.eliminated)return
      race.fastForward=true
      inputs.clear()
      return broadcast(true)
    }
    if(msg.type==='seriesVote'||msg.type==='seriesAbstain'){
      if(next?.ballot?.winner!==null||msg.round!==round||clock()>=nextAt)return
      const entry=next.ballot.entries.find(e=>e.id===c.id)
      if(!entry||entry.track!=null||entry.abstained)return
      if(msg.type==='seriesAbstain')entry.abstained=true
      else{
        if(!Number.isInteger(msg.track)||!selectableCourse(msg.track)||tracks[msg.track].arena)return
        entry.track=msg.track
      }
      return updateBallot()
    }
    if(msg.type==='seriesTrack'){
      if(boss&&next?.picking&&msg.round===round&&Number.isInteger(msg.track)&&selectableCourse(msg.track)&&!tracks[msg.track].arena)
        resumeHeat(msg.track)
      return
    }
    if(msg.type==='input'){
      const {seq,keys}=msg,driver=rider(c.id)
      if(phase!=='running'||next||msg.round!==round||!Number.isSafeInteger(seq)||seq<0||
        !Number.isInteger(keys)||keys<0||keys>255||!driver||driver.eliminated)return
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
        return returnToLobby()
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
      else if(msg.action==='remove'){
        const i=msg.id===undefined?bots.length-1:bots.findIndex(b=>b.id===msg.id)
        if(i<0)return
        bots.splice(i,1)
      }
      else if(msg.action==='level'){
        const bot=bots.find(p=>p.id===msg.id)
        if(!bot||!validBotLevel(msg.level))return
        bot.bot=msg.level
      }else if(msg.action==='add'||msg.action==='fill'){
        do{
          if(people.size+bots.length>=max)break
          let n=1
          while(bots.some(b=>b.id==='kart95-ki-'+n))n++
          const driver=freeDriver()
          bots.push({id:'kart95-ki-'+n,get name(){return botName(this.id)},bot:bots.at(-1)?.bot??1,driver,profile:driverClass[driver],online:true})
        }while(msg.action==='fill')
      }else return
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
      heat=0
      drawCourse=series()&&options.seriesPick==='random'?randomCourses(options.seriesPack):null
      if(series()&&options.seriesPick==='vote'){
        phase='running'
        next={grid:players,picking:false}
        openBallot()
        onChange?.()
        return
      }
      cup=mode==='cup'||series()?standings(players,false):[]
      startFirstHeat(players,drawCourse?.()??options.track)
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
    closed=true;clearTimeout(next?.timer);clearInterval(timer);podium.stop()
    for(const c of people.values()){clearTimeout(c.timeout);c.ws?.close(4001)}
  }
  function returnToLobby(){
    clearTimeout(next?.timer);next=null;drawCourse=null;inputs.clear()
    podium.stop();race=null;phase='lobby';cup=[];heat=0;changed()
  }
  return {returnToLobby,
    debugState:()=>next ? null : race,
    connect,status,leave,close,presentationDone:podium.finished,
    leaderChanged(){broadcast(true)},
    watch(ws,user){welcome(ws,user.id);broadcast()},
    updateUser({id,name,avatar}){for(const p of [people.get(id),rider(id)])if(p)Object.assign(p,{name,avatar});broadcast()}}
}
