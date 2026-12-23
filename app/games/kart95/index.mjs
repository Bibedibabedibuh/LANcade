import {classic,horizons} from '../../public/kart95/rules.js'
import {Presentation,honors} from '../../presentation.mjs'
import {battleRequirement} from '../../public/kart95/track.js'
import {makeRace,cupLineup,countdownTicks,step,active,results} from './race.mjs'
import {classicItems,allItems,DRIFT,FIRE,BACK,drivers,driverClass,availableDriver,variants,tracks,courseInCup,cupFor,lanCupOrder,packs} from '../../public/kart95/track.js'
import {guestSheet,itemSheet,catalogSheet} from './packs.mjs'

const online=c=>c.ws?.readyState===1
const seat=({name,id,avatar},driver,skin)=>({name,id,avatar,driver,skin,profile:driverClass[driver]})
const lanAwards=[15,12,10,9,8,7,6,5,4,3,2,1]
export function scoreHeat(players,cup,attempts,pack){
  const rules=pack==='horizons'?horizons:classic
  const awards=players.length===8?rules.gpPoints:lanAwards
  const solo=attempts!=null&&players.find(p=>p.bot==null)
  const failed=solo&&!solo.dnf&&(solo.finish==null||solo.rank>rules.gpQualifiers)
  if(failed){
    solo.gpOut=true
    attempts--
  }
  for(const p of players){
    const row=cup.find(c=>c.id===p.id)
    if(!failed){
      row.points+=p.dnf?0:awards[p.rank-1]
      row.wins+=Number(!p.dnf&&p.rank===1)
      row.last=p.rank
    }
    p.points=row.points
  }
  // ROM offsets $5C496 and $5C512. Stable sort by points, then
  // swap the human with the first equally scoring kart.
  if(solo&&!failed&&!solo.dnf){
    // $84:D50D counts equal ranks across completed heats, even when
    // separated by another result. Failed runs reuse the same heat.
    const row=cup.find(entry=>entry.id===solo.id)
    row.places??=[]
    row.places.push(solo.rank)
    if(row.places.filter(place=>place===solo.rank).length===3){
      attempts++
      solo.gpBonus=true
    }
    cup.sort((a,b)=>b.points-a.points)
    const from=cup.findIndex(row=>row.id===solo.id)
    const to=cup.findIndex(row=>row.points===solo.points)
    ;[cup[to],cup[from]]=[cup[from],cup[to]]
  }
  return {solo,failed:!!failed,attempts}
}
export function nextGrid(players,soloStandings){
  // A player can retire after crossing the line, while other
  // karts are still racing. Retain the completed heat's points.
  for(const p of players)if(p.retired)p.dnf=true
  const grid=p=>p.dnf?Infinity:p.rank
  const order=players.slice().sort((a,b)=>grid(a)-grid(b))
  // $81:EF17 assigns $DA in Cup order, skipping the human. A failed
  // attempt changes the starting grid but retains the Cup order.
  const priorities=new Map()
  if(soloStandings){
    for(const row of soloStandings){
      if(players.find(p=>p.id===row.id)?.bot!=null)
        priorities.set(row.id,Math.max(0,4-priorities.size))
    }
  }
  return players.map(({id,name,avatar,driver,skin,bot,profile,dnf,online},i)=>({
    ...(priorities.has(id)?{cpuPriority:priorities.get(id)}:{}),
    id,name,avatar,driver,skin,bot,profile,dnf,online,gridRank:order.indexOf(players[i])+1
  }))
}
export function createGame({host,session=false,beforeStart,beforePractice,onStart,onChange,onResult,broadcastView,clock=()=>performance.now()}){
  const pool=drivers.map((_,i)=>i).filter(i=>availableDriver(i,catalogSheet,guestSheet))
  const max=Math.min(12,pool.length)
  const people=new Map([[host.id,seat(host,pool[0])]]),bots=[],inputs=new Map()
  function freeDriver(){
    const taken=new Set([...people.values(),...bots].map(p=>p.driver))
    return pool.find(id=>!taken.has(id))
  }
  const podium=new Presentation(session)
  const options={track:0,cc:1,laps:3,mirror:false,balloons:false,enabled:classicItems,mode:'race'}
  let race,closed=false,phase='lobby',startTime,startTick,round=0,heat=0,cup=[],next,frameAt=0
  let attempts=null,retry=false,revision=0
  const rider=id=>race?.players.find(p=>p.id===id)
  const roster=()=>cupLineup([...people.values()].map(({name,id,avatar,driver,skin,profile,ws})=>({name,id,avatar,driver,skin,profile,online:online({ws})})).concat(bots),options.mode)
  function status(){
    const players=race?.players||roster()
    return {phase,count:players.length,max,names:players.map(p=>p.name),playerIds:players.filter(p=>p.bot==null).map(p=>p.id),
      spectate:true,replaceable:phase==='lobby'&&!!bots.length}
  }
  function broadcast(transition=false,joining=null){
    if(closed)return
    const remaining=phase==='running'&&!next?race?.players.find(p=>p.gpDecision)?.gpDecision.remaining:null
    const state={revision:++revision,phase,session,max,hostId:host.id,round,heat,cup,attempts:remaining??attempts,retry,settings:race?.settings||options,report:podium.snapshot(),
      players:race?.players||roster(),tick:race?.tick,end:race?.end,starMusic:race?.starMusic,objects:race?.objects,broken:race?.road.broken,blockStages:race?.road.blockStages,swimmers:race?.swimmers,moles:race?.moles?.slots,castle:race?.castle,
      panelPhase:race?.panelPhase,coinPhase:race?.coinPhase,
      available:race?.pickups.map(i=>i.wait?0:1).join(''),next:!!next}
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
    if(options.mode==='cup'){
      const result=scoreHeat(players,cup,attempts,cupFor(options.track).pack)
      const {solo,failed}=result
      attempts=result.attempts
      // Leaving a waiting solo prompt must not launch a bots-only retry.
      retry=failed&&attempts>0&&!solo.retired
      if(retry||!failed&&heat+1<cupFor(options.track).tracks.length&&players.some(p=>p.bot==null&&!p.dnf)){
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
          launch(grid,solo&&(!retry||race.fish?.jumpCuts||race.moles?.shared)?race.itemRandom.seed:undefined)
        },retry?(cupFor(options.track).pack==='horizons'?43:33)*1000/60:6500).unref()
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
    const sorted=players.slice().sort(compare)
    let rank
    for(const [i,p] of sorted.entries()){
      if(!i||compare(sorted[i-1],p))rank=i+1
      p.rank=p.dnf?null:rank
    }
  }
  function publishResults(players){
    phase='finished'
    const eligible=players.filter(p=>!p.dnf)
    for(const p of eligible)p.gain=Math.max(0,p.gridRank-p.rank)
    podium.begin(players.length,honors(eligible,[['hits','Volltreffer','Meiste Treffer'],['gain','Aufholjagd','Gewonnene Plätze']]),broadcast)
    broadcast()
    if(options.mode!=='trial'&&options.mode!=='arena')onResult?.(results(players))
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
        !Number.isInteger(keys)||keys<0||keys>127||!rider(c.id))return
      const old=inputs.get(c.id)
      if(old&&!old.resuming&&old.seq>=seq)return
      // Only buffer taps for a playable step. The tick after -1 is green.
      // Held buttons and countdown engine revs still use the live keys.
      const tap=race.tick < -1 ? 0 : (old?.tap||0)|(keys&~(old?.keys||0)&(FIRE|BACK|DRIFT))
      inputs.set(c.id,{seq,keys,tap,time:clock()})
      return
    }
    if(phase==='finished'){
      if(boss&&!session&&msg.type==='lobby'){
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
      c.skin=variants(c.driver,catalogSheet,guestSheet).find(([key])=>key&&key===msg.skin)?.[0]
      c.profile=driverClass[c.driver]
      return changed()
    }
    if(!boss)return
    if(msg.type==='option'&&tracks.length){
      if(msg.key==='enabled'&&Number.isInteger(msg.value)&&msg.value>=0&&msg.value<=allItems){
        options.enabled=msg.value
        return changed()
      }
      const valid={track:tracks.map((_,i)=>i),laps:[1,3,5],cc:[0,1,2,3],mirror:[true,false],balloons:[true,false],mode:session?['race']:['race','cup','trial','arena']}
      if(!Object.hasOwn(valid,msg.key)||!valid[msg.key].includes(msg.value))return
      if(msg.value==='trial'&&people.size>1)return
      if(msg.key==='track'&&!!tracks[msg.value].arena!==(options.mode==='arena'))return
      if(msg.key==='mode'&&!!tracks[options.track].arena!==(msg.value==='arena')){
        const selectedPack=cupFor(options.track).pack
        const fits=t=>!!t.arena===(msg.value==='arena')
        const index=tracks.findIndex((t,i)=>fits(t)&&cupFor(i).pack===selectedPack)
        const next=index>=0?index:tracks.findIndex(fits)
        if(next<0)return
        options.track=next
      }
      options[msg.key]=msg.value
      if(options.mode==='cup')options.track=cupFor(options.track).first
      if(options.mode==='trial')bots.length=0
      changed()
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
    if(msg.type==='start'&&tracks.length){
      const mode=options.mode
      const start=()=>{
        if(phase!=='lobby'||closed||mode!==options.mode||!online(c))return
        const players=roster().filter(p=>p.online)
        if(battleRequirement(options,players.length))return
        if(mode==='trial'&&players.length!==1)return
        attempts=mode==='cup'&&players.length===8&&players.filter(p=>p.bot==null).length===1?
          (cupFor(options.track).pack==='horizons'?horizons:classic).gpAttempts:null
        heat=0;cup=mode==='cup'?players.map(p=>({id:p.id,points:0,wins:0})):[]
        if(attempts!=null)cup.reverse()
        if(mode!=='trial')onStart?.(players.filter(p=>p.bot==null).map(p=>p.id),countdownTicks(tracks[options.track])*1000/60)
        launch(players)
      }
      const gate=mode==='trial'?beforePractice:beforeStart
      if(gate)gate(c.ws,start);else start()
    }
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
