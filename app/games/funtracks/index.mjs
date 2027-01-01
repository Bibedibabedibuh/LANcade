import {createBotSkills} from '../../bot-skills.mjs'
import {createBotNames} from '../../bot-names.mjs'
import {tracks} from '../../public/funtracks/tracks.js'
import {rankSprints,sprintResult,cupStage,elimination,lastStanding,telemetry} from './formats.mjs'
import {crossings} from './finish.mjs'
import {Presentation} from '../../presentation.mjs'
import {launch} from './engine.mjs'
import {grid,pairWith} from './grid.mjs'
import {direct} from './director.mjs'
import {record,scoreRace} from './results.mjs'

const MAX=12, LIMIT=360000, OVERTIME=30000
const profile=({id,name,avatar,profileColor})=>({id,name,avatar,profileColor})
const online=c=>c.ws?.readyState===1
const integer=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max
const active=p=>!p.dnf && !p.finish && !p.outAt
export function settle(players){return scoreRace(players).result}

export function createGame({host,session=false,beforeStart,beforePractice,onStart,onResult,onChange,onEnd,
  onPause,intermissionTick=1000,engine=launch,clock=()=>performance.now()}){
  const users=new Map([[host.id,{...profile(host),model:0}]]),viewers=new Set()
  const botName = createBotNames(() => users.values())
  const show=new Presentation(session)
  const conditions=Array.from({length:tracks.length},()=>({mirror:false,daylight:'original',weather:false}))
  let race,round=0,closed=false,bots=0,track=0,obstacles=true,revision=0
  let raceMode='solo',teamMode='solo',boostMode='classic',lapCount=3
  let sprintMinutes=5,previousTeam
  function selectFormat(mode){
    if(mode==='sprint'){
      if(session)return
      previousTeam??=teamMode
      teamMode='solo'
    }else if(previousTeam){
      teamMode=previousTeam
      previousTeam=undefined
    }
    raceMode=mode
  }
  const assignments=new Map()
  const skills=createBotSkills()
  const botOrder=Array.from({length:MAX},(_,i)=>i)
  const running=()=>race&&!race.done
  const seat=id=>race?.players.find(p=>p.id===id)
  const lineup=()=>grid([...users.values()].map(c=>({...profile(c),model:c.model,online:online(c)})),
    raceMode==='last'?Math.max(bots,2-users.size):bots,skills,teamMode==='pairs',assignments,botOrder,botName)
  function status(){
    const players=race?.players??lineup()
    return {phase:!race?'lobby':race.done?'finished':'running',count:players.length,max:MAX,spectate:true,
      replaceable:!race&&players.some(p=>p.bot!=null),names:players.map(p=>p.name),
      playerIds:players.filter(p=>p.bot==null&&(!p.dnf||raceMode==='cup'&&!p.withdrawn||race?.done&&!session&&users.has(p.id))).map(p=>p.id)}
  }
  function publish(light=false,joiningViewer=null){
    if(closed)return
    const state={phase:!race?'lobby':race.done?'finished':race.break?'interval':race.started?'running':'countdown',
      hostId:host.id,session,round,track:race?.track??track,raceMode,teamMode,lapCount,sprintMinutes,stage:race?.stage,interval:race?.break,photo:race?.done||race?.break?race.photo:undefined,cut:race?.cut,progress:race?.progress,camera:race?.camera,obstacles,...conditions[track],players:race?.players??lineup(),
      boostMode,preroll:(race?.frames??0)*28,elapsed:race?.elapsed??0,end:race?.end,boards:race?.boards,report:show.snapshot()}
    const data=JSON.stringify({type:'state',state})
    // A spectator needs a state before the scene, even on a busy socket.
    // Joining does not change the roster. Skip only replaceable live updates.
    if(joiningViewer)return joiningViewer.send(data)
    for(const c of users.values())if(online(c)&&(!light||c.ws.bufferedAmount<131072))c.ws.send(data)
    for(const ws of viewers)if(ws.readyState===1&&(!light||ws.bufferedAmount<131072))ws.send(data)
    if(!light)onChange?.()
  }
  function resetInput(c){
    c.mask=c.until=c.tapped=c.lastPress=0
    c.press=c.attempt=null
  }
  function beginLeg(players,practice,stage=0){
    for(const u of users.values())resetInput(u)
    const timed=raceMode==='sprint'
    if(timed)rankSprints(players)
    // Zero disables the finish lap in both simulation backends.
    const r=race={players,practice,stage,track:(track+stage)%tracks.length,lapCount:timed?0:lapCount,end:timed?sprintMinutes*60000:LIMIT*Math.max(1,lapCount/3),frames:0,elapsed:0,
      progress:0,first:[],sectors:[],dirt:[],cut:raceMode==='last'?20000:undefined}
    round++
    const failed=e=>{
      if(closed||race!==r||r.done)return
      console.warn('Turbo Rally:',e.message)
      r.stop?.()
      onEnd?.('Turbo Rally konnte nicht ausgeführt werden. Prüfe die LANcade-Installation auf dem Host.')
    }
    const models=players.filter(p=>p.bot==null).map(p=>p.model)
    const botLevels=players.filter(p=>p.bot!=null).map(p=>p.bot)
    try{
      r.stop=engine({models,total:players.length,track:r.track,botLevels,obstacles,lapCount:r.lapCount,boostMode},s=>frame(r,s),failed)
    }catch(e){return failed(e)}
    if(!practice&&!stage)onStart?.(players.filter(p=>p.bot==null).map(p=>p.id),5600)
    publish()
  }
  function finish(){
    if(!running()||race.break)return
    const r=race
    r.stop?.()
    r.crossing=null
    if(!r.shot||!r.scene){
      r.scene=null
      r.photo=undefined
    }
    const {result,boards,awards}=raceMode==='cup'?cupStage(r.players):
      raceMode==='sprint'?sprintResult(r.players):raceMode==='last'?lastStanding(r.players,r.elapsed):scoreRace(r.players)
    r.boards=boards
    if(raceMode==='cup'&&r.stage<tracks.length-1&&r.players.some(p=>p.bot==null&&!p.withdrawn)){
      if(!r.practice)onPause?.(true)
      r.break={awards,seconds:8,next:(r.track+1)%tracks.length}
      r.timer=setInterval(()=>{
        if(--r.break.seconds>0)return publish(true)
        clearInterval(r.timer)
        if(closed||race!==r)return
        const grid=r.players.map(p=>{
          const {model,slot,bot,online,team,rival,history,cupPoints,cupWins,cupFinishes,withdrawn}=p
          return {...profile(p),model,slot,bot,online,team,rival,history,cupPoints,cupWins,cupFinishes,
            withdrawn,dnf:withdrawn,rank:slot+1,laps:0,speed:0}
        })
        beginLeg(grid,r.practice,r.stage+1)
      },intermissionTick).unref()
      publish()
      return freeze(r)
    }
    r.done=true
    show.begin(r.players.length,awards,()=>publish(),0,{round})
    publish()
    freeze(r)
    if(!r.practice)onResult?.({...result,presentationDone:show.finished})
  }
  function freeze(r){
    if(!r.photo)return
    const header=Buffer.from(new Uint32Array([0x46543344,round,3,r.players.length,r.shot.frame]).buffer)
    const photo=Buffer.concat([header,r.shot.poses])
    r.shot=null
    // Rejoining clients replay the same mesh dictionary and one frozen pose.
    r.scene.assets.push(photo)
    for(const c of users.values())if(online(c))c.ws.send(photo)
    for(const ws of viewers)if(ws.readyState===1)ws.send(photo)
  }
  // Mesh and texture dictionaries grow only when a new asset appears. All
  // motion packets reference the initial layout, so dropped frames are safe.
  function syncScene(ws){
    if(!race?.scene||ws.readyState!==1)return
    for(const packet of race.scene.assets)ws.send(packet)
  }
  function scene(r,s){
    const packet=(kind,a,b,...parts)=>Buffer.concat([Buffer.from(new Uint32Array([0x46543344,round,kind,a,b]).buffer),...parts])
    const first=!r.scene
    if(first)r.scene={base:Buffer.from(s.poses),assets:[]}
    const {base,assets}=r.scene
    const peers=[...viewers,...[...users.values()].filter(online).map(c=>c.ws)]
    if(first||s.pages.length||s.meshes.length){
      const asset=packet(first?0:1,s.pages.length,s.meshes.length,s.palette,s.pages,s.meshes,first?base:Buffer.alloc(0))
      assets.push(asset)
      for(const ws of peers)if(ws.readyState===1)ws.send(asset)
      if(first&&s.route){
        const route=packet(4,s.route.length/16,0,s.route)
        assets.push(route)
        for(const ws of peers)if(ws.readyState===1)ws.send(route)
      }
    }
    const records=Buffer.allocUnsafe(base.length/32*36)
    let n=0
    for(let i=0;i<base.length;i+=32){
      if(base.compare(s.poses,i,i+32,i,i+32)===0)continue
      records.writeUInt32LE(i/32,n)
      s.poses.copy(records,n+4,i,i+32)
      n+=36
    }
    const motion=packet(2,r.players.length,r.frames,s.cameras,records.subarray(0,n))
    for(const ws of peers)if(ws.readyState===1&&ws.bufferedAmount<131072)ws.send(motion)
  }
  function frame(r,s){
    if(closed||r!==race||!running()||r.break)return
    if(s.start<0){
      if(!r.started&&r.stage&&!r.practice)onPause?.(false)
      r.started=true
      r.elapsed=s.elapsed
    }
    const timed=raceMode==='sprint'
    const arrivals=[]
    for(const [i,car] of s.cars.entries()){
      const p=r.players[i]
      if(!active(p))continue
      if(r.started&&(!timed||r.elapsed<=r.end))record(p,car,r.elapsed,r.lapCount)
      Object.assign(p,{laps:car.laps,speed:car.speed,rank:timed?p.rank:car.rank,draft:car.draft,turbo:car.turbo,charge:car.charge,model:car.model})
      if(boostMode==='expanded'){
        p.nitro=car.nitro
        p.nitroGain=car.nitroGain
        p.nitroTank=car.nitroTank
        p.nitroReserve=car.nitroReserve
      }
      // Resolve the press consumed by the preceding step, never a later input.
      const c=users.get(p.id)
      if(c?.attempt){
        const {seq,reason}=c.attempt
        c.attempt=null
        const result=car.turbo&&reason!=='active'?'started':reason||'unavailable'
        if(online(c))c.ws.send(JSON.stringify({type:'turboReply',round,seq,result}))
      }
      if(r.started)telemetry(r,p,s.poses,conditions[track].weather)
      if(!timed&&car.place>0&&car.laps===lapCount&&car.ms>0){
        p.finish=car.ms
        arrivals.push(p)
        p.rank=car.place
        r.end=Math.min(r.end,r.elapsed+OVERTIME)
      }
    }
    if(timed){
      r.progress=Math.min(1,r.elapsed/r.end)
      if(r.frames%6===0)rankSprints(r.players)
    }else crossings(r,s,arrivals)
    if(r.cut&&r.started&&elimination(r)||r.elapsed>=r.end||!r.players.some(active)||r.players.every(p=>p.bot!=null||p.dnf)){
      if(r.shot&&s.pages&&(s.pages.length||s.meshes.length))scene(r,s)
      return finish()
    }
    scene(r,s)
    if((r.frames++%6)===0){direct(r,s.poses);publish(true)}
    return ()=>{
      const keys=Buffer.alloc(MAX)
      for(const p of r.players){
        if(p.outAt||p.dnf||p.withdrawn){keys[p.slot]=16;continue}
        if(p.bot!=null)continue
        const c=users.get(p.id)
        if(c&&online(c)&&c.until>=clock()){
          if(c.press!=null){
            const k=p.slot*160,flags=s.poses[k+28],status=s.poses[k+124]
            const reason=!r.started?'countdown':p.turbo?'active':flags&160||status&1?'recovery':
              status&2?'flat':r.track===7&&flags&1?'air':p.charge<100?'charging':null
            c.attempt={seq:c.press,reason}
            c.press=null
          }
          const mask=c.mask|c.tapped
          c.tapped=0
          keys[p.slot]=conditions[track].mirror?(mask&~3)|((mask&1)<<1)|((mask&2)>>1):mask
        }
        if(p.debugGasUntil>r.elapsed)keys[p.slot]=(keys[p.slot]&~8)|4
      }
      return keys
    }
  }
  function start(c){
    const token=revision,ws=c.ws,previous=race
    if(previous&&(session||!show.done||!previous.done))return
    const practice=!session&&[...users.values()].filter(online).length===1
    const gate=practice&&beforePractice?beforePractice:beforeStart
    const go=()=>{
      if(closed||race!==previous||token!==revision||!online(c)||c.ws!==ws||c.id!==host.id)return
      if(previous)show.stop()
      for(const [id,u] of users)if(!online(u))users.delete(id)
      const players=lineup().map((p,slot)=>({...p,slot,rank:slot+1,laps:0,speed:0}))
      const humans=players.filter(p=>p.bot==null)
      if(previous)for(const p of humans){
        const rival=humans.find(q=>q.id===seat(p.id)?.challenge)
        if(rival&&seat(rival.id)?.challenge===p.id&&(!p.team||rival.team!==p.team))p.rival=rival.id
      }
      if(raceMode==='cup')for(const p of players){p.history=[];p.cupPoints=0}
      beginLeg(players,practice)
    }
    if(gate)gate(ws,go)
    else go()
  }
  function handle(c,m){
    if(!m||typeof m.type!=='string'||(m.round!=null&&m.round!==round))return
    const owner=c.id===host.id
    if(!race){
      if(m.type==='car'&&integer(m.model,10)){
        c.model=m.model
      }else if(!owner)return
      else if(m.type==='start')return start(c)
      else if(m.type==='raceMode'&&['solo','cup','last','sprint'].includes(m.value))selectFormat(m.value)
      else if(m.type==='boostMode'&&['classic','expanded'].includes(m.value))boostMode=m.value
      else if(m.type==='teamMode'&&raceMode!=='sprint'&&['solo','pairs'].includes(m.value))teamMode=m.value
      else if(m.type==='sprintMinutes'&&raceMode==='sprint'&&[3,5,8].includes(m.value))sprintMinutes=m.value
      else if(m.type==='lapCount'&&raceMode!=='sprint'&&[1,3,5].includes(m.value))lapCount=m.value
      else if(m.type==='partner'&&teamMode==='pairs'){
        if(!pairWith(lineup(),m.id,m.partner,assignments))return
      }else if(m.type==='track'&&integer(m.value,tracks.length-1))track=m.value
      else if((m.type==='mirror'||m.type==='weather')&&typeof m.value==='boolean')conditions[track][m.type]=m.value
      else if(m.type==='daylight'&&['original','day','night','cycle'].includes(m.value))conditions[track].daylight=m.value
      else if(m.type==='obstacles'&&typeof m.value==='boolean')obstacles=m.value
      else if(m.type==='bot'){
        const step=teamMode==='pairs'?2:1,count=lineup().length-users.size
        if(m.action==='level'){
          if(!skills.set(m.id,m.level))return
        }else if(m.action==='add')bots=Math.min(MAX-users.size,count+step)
        else if(m.action==='remove'){
          if(m.id!==undefined){
            const slot=lineup().filter(p=>p.bot!=null).findIndex(p=>p.id===m.id)
            const minimum=step===2?4:raceMode==='last'?2:1
            if(slot<0||users.size+count-step<minimum)return
            botOrder.push(...botOrder.splice(slot,1))
          }
          bots=Math.max(0,count-step)
        }
        else if(m.action==='clear')bots=0
        else if(m.action==='fill')bots=MAX-users.size
        else return
      }else return
      revision++
      return publish()
    }
    const p=seat(c.id)
    if(race.done){
      if(!session&&show.done&&p&&m.type==='challenge'&&m.round===round){
        const target=seat(m.id)
        if(m.id!==null&&(!target||target===p||target.bot!=null||!target.online||p.team&&target.team===p.team))return
        if(p.challenge===m.id)return
        p.challenge=m.id
        return publish(true)
      }
      if(owner&&!session&&m.type==='rematch'&&m.round===round&&show.done)return start(c)
      if(owner&&!session&&m.type==='lobby'&&show.done){
        return returnToLobby()
      }
      return show.handle(m,owner,!!p&&!p.dnf)
    }
    if(race.break||m.round!==round||!p||!active(p))return
    if(m.type==='input'&&integer(m.mask,255)&&!(m.mask&48)){
      // Preserve a quick mouse press and release between two host ticks.
      const seq=m.mask&64&&Number.isSafeInteger(m.seq)&&m.seq>0?m.seq:null
      // Only a new numbered press may re-arm a released turbo. Unnumbered
      // held-key updates still refresh the controls as before.
      if(seq!==null){
        if(seq<=c.lastPress)return
        c.lastPress=seq
      }
      if(m.mask&64&&!(c.mask&64)){
        c.tapped=64
        c.press=seq
      }
      c.mask=m.mask
      c.until=clock()+650
    }
    if(m.type==='retire'){p.dnf=true;publish()}
  }
  function disconnect(c,explicit){
    c.ws=null
    resetInput(c)
    c.expires=clock()+15000
    const p=seat(c.id)
    if(p){
      p.online=false
      if(race.done)p.challenge=null
    }
    if(explicit){
      if(p&&running()&&raceMode==='cup')p.withdrawn=true
      if(p&&running()&&!race.break&&active(p))p.dnf=true
      users.delete(c.id)
    }
    revision++
    publish()
  }
  function watch(ws,user){
    if(closed)return ws.close(4001)
    ws.send(JSON.stringify({type:'welcome',id:user.id,watch:true}))
    viewers.add(ws)
    ws.on('close',()=>viewers.delete(ws))
    publish(true,ws)
    syncScene(ws)
  }
  function updateUser(u){
    const c=users.get(u.id)
    if(!c)return
    Object.assign(c,profile(u))
    if(seat(u.id))Object.assign(seat(u.id),profile(u))
    publish()
  }
  function connect(ws,u){
    if(closed)return ws.close(4001)
    const p=seat(u.id)
    if((race&&!p)||(!users.has(u.id)&&users.size>=MAX))return watch(ws,u)
    const c=users.get(u.id)??{...profile(u),model:p?.model??(Array.from({length:11},(_,i)=>i).find(i=>![...users.values()].some(x=>x.model===i))??0)}
    const old=c.ws
    resetInput(c)
    Object.assign(c,profile(u),{ws,expires:null})
    if(p)Object.assign(p,profile(u))
    users.set(c.id,c)
    bots=Math.min(MAX-users.size,bots)
    if(p)p.online=true
    revision++
    old?.close(4002)
    const current=()=>!closed&&users.get(c.id)===c&&c.ws===ws
    ws.on('error',()=>{})
    ws.on('close',()=>{if(current())disconnect(c,false)})
    ws.on('message',raw=>{
      if(!current()||!online(c)||raw.length>512)return
      let m
      try{m=JSON.parse(raw)}catch{return}
      handle(c,m)
    })
    ws.send(JSON.stringify({type:'welcome',id:u.id,watch:false}))
    updateUser(u)
    syncScene(ws)
  }
  const timer=setInterval(()=>{
    for(const c of users.values())if(c.expires!=null&&c.expires<=clock())disconnect(c,true)
  },500).unref()
  function leave(u){
    const c=users.get(u.id)
    if(!c||closed)return
    const ws=c.ws
    disconnect(c,true)
    ws?.close(4004)
  }
  function close(){
    closed=true
    clearInterval(race?.timer)
    race?.stop?.()
    clearInterval(timer)
    show.stop()
    for(const c of users.values())c.ws?.close(4001)
    for(const ws of viewers)ws.close(4001)
  }
  function returnToLobby(){
    const previous=race
    race=null
    clearInterval(previous?.timer)
    previous?.stop?.()
    show.stop()
    revision++
    publish()
  }
  return {returnToLobby,
    debugState:()=>race,
    connect,watch,leave,updateUser,close,status,leaderChanged:()=>publish(),presentationDone:show.finished}
}
