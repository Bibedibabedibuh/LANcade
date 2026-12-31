import {zoneGoals} from '../../public/jumpprix/zones.js'
import {goals} from '../../public/jumpprix/goals.js'
import {packet} from './snes.mjs'
import {domination as territoryGame} from './domination.mjs'

const fps=60.0988,playing=r=>r[0]===20,rest=r=>r[0]===14&&r[1]===3
const word=(r,i)=>r.readUInt16LE(i)
export function position(r){
  const map=r[0]===14||r[0]===15&&r[188]>=200,level=playing(r)
  return {scene:map?'map':level?'level':'other',map:r[2],level:r[3],
    // SMW keeps these at the overworld entrance even in pipes and subrooms.
    mapX:word(r,16),mapY:word(r,18),
    room:r[4]+256*r[5]+65536*r[6],x:word(r,map?16:8),y:word(r,map?18:10),
    cx:r.readInt16LE(12),cy:r.readInt16LE(14),power:r[7],mounted:!!r[23],right:!!r[27],air:!!r[28],
    action:r[188]||0,step:r[29],stun:r[198]||0,paused:!!r[38],falling:r.readInt8(36)>0,flight:r[37],tongue:r[39]}
}
// Only permanent exits, directions, events and palace switches cross seats.
// Bits 4..6 include private progress such as the midway point.
export function merge(map,r){
  if(!rest(r))return false
  // Return directions can appear only after the automatic walk to the
  // next tile. Keep them even when the event itself has already synced.
  let changed=false
  for(let i=0;i<map.length;i++){
    const bits=r[40+i]&(i<96?0x8f:255)
    if(bits&~map[i]){map[i]|=bits;changed=true}
  }
  return changed
}
export function gains(a,b){
  if(!a||!playing(a)||!playing(b)||a[3]!==b[3]||word(a,4)!==word(b,4)||a[6]!==b[6])return {}
  const coins=(b[20]-a[20]+100)%100
  // $18E4 queues 1-Ups. When one moves to $0DBE it must not score twice.
  const lives=b[21]+b[34]-a[21]-a[34],stars=b[25]-a[25]
  let defeated=0,feather=false
  for(let i=0;i<12;i++){
    if(a[167+i]>=8&&b[167+i]===2)defeated++
    // A second cape can replace an identical reserve without changing $19.
    if(a[155+i]===0x77&&a[167+i]===8&&b[167+i]===0&&(b[33]===3||b[30]===10))feather=true
  }
  const exit=+(!a[32]&&!a[35]&&!!(b[32]||b[35])&&b[33]!==9)
  const earned=coins===1?1:0
  const extra=b.length>=188?{
    halfway:+(!a[179]&&!!b[179]),
    berries:+(!!(a[23]||b[23])&&(b[183]===a[183]+1||a[183]===9&&!b[183])),
    switch:+(b[180]>a[180]||b[181]>a[181]),
    spinCoins:b[182]&&b[28]?earned:0,
    saddle:b[23]?exit:0,
    set:+(a[26]===4&&b[26]===5),
    fly:+(b[7]===2&&!!b[37]&&!!b[28]&&!b[38]&&!b[32]&&!b[33]),
    key:+(!a[35]&&!!b[35]),
    fire:+(a[7]!==3&&b[7]===3),
    superstar:+(!a[24]&&!!b[24])
  }:{}
  return {...extra,coins:earned,sprint:earned,
    lives:lives>0&&lives<=3?lives:0,dragons:Math.max(0,b[26]-a[26]),
    yoshi:+(!a[23]&&!!b[23]),
    feather:+(b[7]===2&&(feather||a[7]!==2||a[22]!==4&&b[22]===4)),
    star:a[24]||b[24]?Math.max(0,stars,a[25]===8&&b[25]===8?defeated:0):0,
    exit}
}

export function competition(first,total,rng=Math.random,pool=Object.keys(goals)){
  let deck=[]
  const history=[]
  const match={total,goal:first,history,number:1,done:false}
  function advance(players,winners){
    if(match.done||!winners.length)return
    for(const p of winners)p.points++
    history.push({goal:match.goal,winners:winners.map(p=>p.id)})
    if(history.length===total){match.done=true;return}
    if(!deck.length)deck=pool.filter(k=>k!==match.goal)
    match.goal=deck.splice(Math.floor(rng()*deck.length),1)[0]
    match.number++
    for(const p of players)p.progress=0
  }
  return {match,score(players,events){
    const target=goals[match.goal].target,winners=[]
    if(match.done)return
    for(const [p,delta] of events){
      p.progress=Math.min(target,p.progress+(delta[match.goal]||0))
      if(p.progress===target)winners.push(p)
    }
    advance(players,winners)
    return winners.length>0
  }}
}
export function rankWorld(players){
  const sorted=players.slice().sort((a,b)=>b.points-a.points)
  sorted.forEach((p,i)=>{p.rank=i&&p.points===sorted[i-1].points?sorted[i-1].rank:i+1})
  const places=sorted.map(()=>[])
  for(const p of sorted)places[p.rank-1].push(p.id)
  return {participants:sorted.map(p=>p.id),places,dnfIds:[]}
}

export function createWorld({core,team,round,zone='all',first=zone==='all'||zone==='island'?'yoshi':'sprint',total,seats,notify,finish,abort,view,hasViewers=()=>false,domination}){
  const game=domination?territoryGame(zone,domination):competition(first,total,Math.random,zoneGoals(zone))
  const {match}=game,map=Buffer.alloc(115),engines=new Map()
  const versions=[Buffer.from(map)]
  const state={zone,phase:'world',round,t:0,players:[],match,loading:true,exits:0}
  let serial=0,deadline=0,heartbeat=0,clock,stopped=false,version=0,timer,busy=false
  let flushAt=Infinity
  const active=e=>engines.get(e.player.id)===e
  const send=(ws,frame,raw=false)=>{
    if(ws?.readyState!==1||ws.bufferedAmount>131072)return
    const key=raw?'plain':'deflated'
    ws.send(frame[key]??=packet(frame,round,state.t,!raw))
  }
  function stop(){
    stopped=true;clearTimeout(timer)
    for(const e of engines.values())e.machine?.close()
    engines.clear()
  }
  function error(e){
    if(stopped||!active(e))return
    // A failed seat must not terminate healthy consoles in the same room.
    if([...engines.values()].some(other=>other!==e&&other.player.online)){
      leave(e.player.id,true)
      seats.get(e.player.id)?.ws?.close(4001,'SNES')
      return
    }
    stop()
    abort('Der SNES-Kern wurde beendet. Prüfe die US-ROM und starte die Runde erneut.')
  }
  function restart(e){
    const seat=seats.get(e.player.id)
    if(seat)delete seat.timings
    e.queue=[];e.playing=false;e.request=false;e.sent=false
    e.player.epoch=++serial
  }
  async function sendCopy(e){
    e.request=false;e.sent=true
    const p=e.player,epoch=p.epoch,ws=seats.get(p.id)?.ws
    try{
      const data=await e.machine.checkpoint(round,epoch,p.seq,e.cached)
      if(!stopped&&active(e)&&epoch===p.epoch&&ws?.readyState===1)ws.send(data)
    }catch{error(e)}
  }
  // Accept only time-ordered controller samples. All state, including
  // pickup events and the world map, is reconstructed on the host.
  function replay(id,m){
    const e=engines.get(id)
    if(!e||e.bot||!e.player.online||m.round!==round||m.epoch!==e.player.epoch)return
    if(m.type==='copy'&&!e.sent){
      e.request=true;e.cached=m.cached===true
    }else if(m.type==='loaded'&&e.sent&&e.ready){
      e.playing=true
      if(!deadline)deadline=performance.now()+15000
    }else if(m.type==='steps'&&e.playing){
      const {seq,masks,v}=m
      if(!Number.isInteger(v)||v<0||v>version||v<e.lastVersion||
        !Array.isArray(masks)||!masks.length||masks.length>6||
        seq!==e.player.seq+e.queue.length||masks.length+e.queue.length>32||
        masks.some(k=>!Number.isInteger(k)||k<0||(k>=4096?k!==8192&&!match.ids?.includes(k-4096):(k&48)===48||(k&192)===192)))return
      e.lastVersion=v
      const received=m.trace===true?performance.now():null
      for(const mask of masks)e.queue.push({mask,v,received})
    }
  }
  function join(user){
    let p=state.players.find(p=>p.id===user.id)
    if(!p){
      p={...user,progress:0,points:0,rank:1}
      state.players.push(p)
    }
    p.online=true;p.skin=user.skin
    const old=engines.get(p.id)
    if(old){restart(old);return}
    const e={player:p,bot:p.difficulty!=null,ready:false,lastVersion:0}
    engines.set(p.id,e)
    p.seq=0;restart(e)
    try{
      e.machine=core(zone,p.difficulty,!!domination,match.count)
      e.machine.step(0,map,false,p.skin).then(frame=>{
        if(stopped||!active(e))return
        e.ready=true;e.prev=frame.ram
        Object.assign(p,position(frame.ram))
        if(state.loading&&[...engines.values()].every(s=>s.ready)){
          state.loading=false;clock=performance.now();schedule()
        }
        notify()
      }).catch(()=>error(e))
    }catch{queueMicrotask(()=>error(e))}
  }
  function leave(id,discard=false){
    const e=engines.get(id)
    if(!e)return
    e.player.online=false
    if(discard){
      game.forget?.(id)
      delete e.player.run
      e.machine?.close();engines.delete(id)
      e.player.scene=null
    }
    if(state.loading&&[...engines.values()].every(s=>s.ready)){
      state.loading=false;clock=performance.now();schedule()
    }
  }
  function schedule(){
    if(stopped||busy||state.loading)return
    const wait=clock+state.t*1000/fps-performance.now()
    if(wait< -150)clock-=wait
    timer=setTimeout(run,Math.max(0,wait)).unref()
  }
  async function run(){
    if(stopped)return
    busy=true
    const live=[...engines.values()].filter(e=>e.ready&&e.player.online)
    const humans=live.filter(e=>!e.bot)
    for(const e of humans)if(e.request)sendCopy(e)
    if(!state.go&&humans.some(e=>e.playing)&&(humans.every(e=>e.playing)||performance.now()>=deadline)){
      state.go=true;notify()
    }
    const entries=state.go&&humans.some(e=>e.playing)?live.filter(e=>e.bot||e.queue.length):[]
    if(!entries.length){
      const now=performance.now()
      // Re-send the last verified sequence even if every browser has hit
      // the prediction limit during a transient network stall.
      if(live.length&&(now>=heartbeat||now>=flushAt)){
        notify(true)
        flushAt=Infinity
        if(now>=heartbeat)heartbeat=now+300
      }
      busy=false;clock=now-state.t*1000/fps
      timer=setTimeout(run,live.length?5:100).unref();return
    }
    const frames=await Promise.all(entries.map(async e=>{
      // The head stays reserved while the worker runs. An intervening
      // broadcast must still pair the previous seq with the previous pose.
      const input=e.bot?{mask:0,v:version}:e.queue[0]
      const {mask,v}=input
      const {run}=e.player
      const time=run?[state.t+1-run.start,run.credit]:undefined
      try{
        if(input.received!=null)input.begin=performance.now()
        const frame=await e.machine.step(mask,versions[v],hasViewers(e.player.id)?e.player.seq+1:false,e.player.skin,domination&&e.bot?game.botPlan(e.player):match.goal,time)
        if(input.received!=null)input.end=performance.now()
        return frame
      }
      catch{error(e)}
    }))
    if(stopped)return
    state.t++
    const events=[],present=[]
    for(const [i,e] of entries.entries()){
      // A transient disconnect preserves this console. Its already executed
      // step belongs to this tick, even if the socket went away in between.
      if(!frames[i]||!active(e))continue
      const frame=frames[i],r=frame.ram,p=e.player
      const input=!e.bot&&e.queue.shift()
      p.seq++
      if(input?.end!=null&&p.online){
        const seat=seats.get(p.id)
        if(seat){
          const samples=seat.timings??=[]
          samples.push([p.seq,input.received,input.begin,input.end])
          if(samples.length>32)samples.shift()
        }
      }
      const delta=gains(e.prev,r)
      events.push(domination?[p,e.prev,r,delta]:[p,delta])
      if(!domination&&merge(map,r)){
        version++
        versions.push(Buffer.from(map))
        state.mapVersion=version;state.shared=Array.from(map)
        state.exits=0
        for(let i=96;i<111;i++)for(let b=map[i];b;b&=b-1)state.exits++
      }
      Object.assign(p,position(r));e.prev=r
      present.push([p,frame])
    }
    if(debugWinner){
      const event=events.find(([p])=>p===debugWinner)
      const delta={[match.goal]:goals[match.goal].target}
      if(event)event[1]=delta
      else events.push([debugWinner,delta])
      debugWinner=null
    }
    const won=domination?game.tick(state.t,state.players,events):game.score(state.players,events)
    if(won){
      rankWorld(state.players)
      if(match.done){
        stop();state.phase='finished';finish(rankWorld(state.players));return
      }
    }
    if(won||state.t%4===1){
      notify(true)
      flushAt=Infinity
    }else if(flushAt===Infinity){
      // When input stops between two regular broadcasts, flush the partial
      // interval by its normal deadline instead of waiting for the heartbeat.
      flushAt=performance.now()+3*1000/fps
    }
    const visible=present.filter(([,f])=>f.video)
    if(visible.length)view(visible,send)
    busy=false;schedule()
  }
  let debugWinner
  function debugMission(p){
    if(domination)return game.debugCapture(p)
    if(debugWinner)return false
    debugWinner=p
  }
  for(const user of team)join(user)
  function debugBonus(p,points){
    game.debugBonus?.(p.id,points)
    p.points+=points
    rankWorld(state.players)
    notify()
  }
  return {state,join,leave,replay,stop,debugBonus,debugMission}
}
