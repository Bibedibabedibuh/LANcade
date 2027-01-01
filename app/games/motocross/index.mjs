import {createBotNames} from '../../bot-names.mjs'
import {Presentation} from '../../presentation.mjs'
import {HZ, LENGTH, createRider, step, botInput, compare, draft, modes, designs, checkpoints, startMark, startWindow,
  settleWheelie, pursuitFront, pursuitLevels, sweepDuration} from '../../public/motocross/physics.js'

const CAPACITY = 12, COUNTDOWN = 3, LIMIT = 120, OVERTIME = 25, GRACE = 15000
const profile = ({id, name, avatar}) => ({id, name, avatar})
const online = c => c.ws?.readyState === 1
const idle = {gas: false, brake: false, forward: false, back: false}
const active = p => !p.dnf && p.finish == null && p.out == null

// Keep the per-ramp history server-side. Only the rider receives the summary.
function recordCrash(history,p){
  const cause=p.crashCause
  const stats=history[cause]??={cause,count:0,ramps:{},ramp:p.crashRamp}
  const n=stats.ramps[p.crashRamp]=(stats.ramps[p.crashRamp]??0)+1
  if(n>stats.ramps[stats.ramp])stats.ramp=p.crashRamp
  p.crashOccurrence=++stats.count
}

// Keep the original seat order stable for the camera, rider colours and reconnects.
function rank(players, mode) {
  const sorted = players.slice().sort((a,b)=>compare(a,b,mode))
  let prev
  for (const [i, p] of sorted.entries()) {
    p.rank = prev && compare(prev, p, mode) === 0 ? prev.rank : i + 1
    prev = p
  }
}

export function result(players, mode='classic') {
  rank(players,mode)
  const participants = [], places = [], dnfIds = []
  for (const p of players) {
    if (p.bot != null) continue
    participants.push(p.id)
    if (p.dnf) dnfIds.push(p.id)
    else {
      // Bots and ties occupy real places, without leaking synthetic IDs to the party.
      while (places.length < p.rank) places.push([])
      places[p.rank - 1].push(p.id)
    }
  }
  return {participants, places, dnfIds}
}

// Only unique records pay. Freeze the payout before any reveal or skip.
export function medals(players) {
  const field=players.filter(p=>!p.dnf)
  const awards=[]
  if(field.length<2)return awards
  for(const [name,goal,value,unit=''] of [
    ['Überflieger','Längster Sprung',p=>Math.round(p.longest*10)/10,' m'],
    ['Zirkusdirektor','Gelandete Saltos',p=>p.flips],
    ['Saubere Serie','Gute oder perfekte Landungen in Folge',p=>p.bestClean>=3?p.bestClean:0],
    ['Präzisionsfahrer','Perfekte Landungen',p=>p.perfect],
    ['Sicher ist sicher','Sturzfrei ohne Salto',p=>!p.crashes&&!p.flips&&p.longest>0?1:0],
    ['Comeback-König','Aufgeholte Plätze',p=>p.comeback],
    ['Lebensmüde','Beste Sprungwertung',p=>p.best,' ★'],
    ['König der Lüfte','Gesamte Flugzeit',p=>Math.round(p.airtime*10)/10,' s']
  ]){
    const best=Math.max(...field.map(value)),top=field.filter(p=>value(p)===best)
    if(best>0&&top.length===1)awards.push({id:top[0].id,name,goal,result:String(best)+unit,points:50})
  }
  return awards
}

function knockout(race) {
  const field=race.players.filter(active)
  if(race.mode==='sudden'){
    for(const p of field){
      // Check the deadline after movement so crossing on the final tick counts.
      if(p.x>=startMark)p.started=true
      if(p.crash)p.out=race.tick
      else if(!p.started&&race.tick>=startWindow*HZ){
        p.noStart=true
        p.dnf=true
      }
    }
  }else if(race.mode==='elimination'&&race.cuts.length&&field.some(p=>p.x>=race.cuts[0])){
    race.cuts.shift()
    // At a dead heat nobody is dropped by connection or seat order.
    const tail=Math.min(...field.map(p=>p.x))
    const last=field.filter(p=>p.x===tail)
    if(last.length===1&&field.length>1)last[0].out=race.tick
  }
  if(race.mode==='sudden'||race.mode==='elimination'){
    const left=race.players.filter(p=>!p.dnf&&p.out==null)
    if(left.length===1&&race.players.length>1&&active(left[0])&&
      (race.mode!=='sudden'||left[0].started))left[0].survived=true
  }
}

export function createGame({host, session = false, beforeStart, beforePractice, onStart, onResult,
  onChange, broadcastView, clock = () => performance.now()}) {
  const users = new Map([[host.id, profile(host)]]), bots = [], viewers = new Set()
  const botName = createBotNames(() => users.values(), () => bots)
  const show = new Presentation(session)
  let closed = false, round = 0, race, mode='classic', design='alpine', lastDesign
  const pursuit={classic:'normal',sudden:'normal',elimination:'normal',freestyle:'off'}
  const running = () => race && !race.done
  const rider = id => race?.players.find(p => p.id === id)
  function lineup() {
    const rows = [...users.values()].map(c => ({...profile(c), bot: null, online: online(c)}))
    const free = Array.from({length: CAPACITY}, (_, i) => i).filter(i => !rows.some(p => p.avatar === i))
    return rows.concat(bots.map((b, i) => ({...b, avatar: free[i], online: true})))
  }
  function status() {
    const all = race?.players ?? lineup()
    return {phase: !race ? 'lobby' : race.done ? 'finished' : 'running', count: all.length,
      max: CAPACITY, spectate: true, replaceable: !race && bots.length > 0,
      names: all.map(p => p.name), playerIds: all.filter(p => p.bot == null && !p.dnf).map(p => p.id)}
  }
  function publish(frame = false) {
    if (closed) return
    const tick = race?.tick ?? 0
    const phase = !race ? 'lobby' : race.done ? 'finished' : tick < 0 ? 'countdown' : 'running'
    const players = race?.players ?? lineup()
    if (running()) rank(players,mode)
    const elapsed = Math.max(0, tick / HZ)
    const state = {phase, hostId: host.id, session, round, mode, design:race?.design ?? design, cut:race?.cuts[0], photo:race?.photo, players, elapsed, countdown: Math.max(0, -tick / HZ),
      pursuit:pursuit[mode],pursuitByMode:race?undefined:pursuit,front:race?.front??null,
      remaining: race?.done ? 0 : (race?.end ?? LIMIT * HZ) / HZ - elapsed, report: show.snapshot()}
    const data = JSON.stringify({type: 'state', state})
    broadcastView?.(data)
    const send = (ws,tip) => {
      if (ws?.readyState === 1 && (!frame || !(ws.bufferedAmount >= 65536)))
        ws.send(tip?JSON.stringify({type:'state',state:{...state,tip}}):data)
    }
    for (const c of users.values()) {
      send(c.ws,race?.tips?.get(c.id))
    }
    for (const ws of viewers) send(ws)
    if (!frame) onChange?.()
  }
  function finish() {
    race.done = true
    race.tips=new Map()
    for(const [id,history] of race.faults){
      const top=Object.values(history).sort((a,b)=>b.count-a.count)[0]
      if(top)race.tips.set(id,{cause:top.cause,count:top.count,ramp:top.ramp})
    }
    if(mode==='freestyle')for(const p of race.players)settleWheelie(p)
    if(mode!=='freestyle')for(const p of race.players)if(active(p)&&!p.survived)p.dnf=true
    const awards=medals(race.players)
    for(const a of awards)race.players.find(p=>p.id===a.id).bonus+=a.points
    const report = result(race.players,mode)
    const finishers=race.players.filter(p=>p.finish!=null).sort((a,b)=>a.finish-b.finish)
    race.photo=finishers.length>1&&finishers[1].finish-finishers[0].finish<=.18
    const swept=race.players.some(p=>p.swept&&p.out===race.tick)
    show.begin(race.players.length, awards, () => publish(true),race.photo?1800:swept?sweepDuration:0)
    publish()
    if (!race.practice) onResult?.(report)
  }
  // Inputs change only future simulation steps. A late packet cannot move a
  // rider retroactively, and the same race runs at 60 Hz on every device.
  function advance(now) {
    if (!running()) return
    const goal = Math.min(race.end, Math.floor((now - race.epoch) * HZ / 1000))
    while (race.tick < goal && race.tick < race.end) {
      if (++race.tick <= 0) continue
      race.front=pursuitFront(race.tick/HZ,pursuit[mode])
      draft(race.players)
      for (const p of race.players) {
        if (!active(p)) continue
        const c = users.get(p.id)
        const input = p.bot != null ? botInput(p, p.bot) : c?.expiresInput >= race.tick ? c.input : idle
        const crashes=p.crashes
        // A release can arrive in the same 60 Hz interval as a press. Preserve
        // just that edge for one step. The latest throttle, lean and brake win.
        const tap=c?.nitroTick===race.tick
        step(p, tap?{...input,nitro:true,nitroTap:true}:input, mode, race.design)
        const distance=p.lap*LENGTH+p.x
        p.furthest=Math.max(p.furthest??0,distance)
        if(race.front!=null&&distance<=race.front&&p.finish==null){
          p.swept=true
          p.out=race.tick
          p.pending=p.boost=p.turbo=p.crash=0
          if(!p.furthest&&mode==='classic')p.dnf=true
        }
        if(c&&p.crashes!==crashes)recordCrash(race.faults.get(p.id),p)
        if (p.finish != null) race.end = Math.min(race.end, race.tick + OVERTIME * HZ)
      }
      knockout(race)
      if(race.tick%6===0){
        rank(race.players,mode)
        for(const p of race.players)if(active(p)){
          p.worst=Math.max(p.worst,p.rank)
          p.comeback=Math.max(p.comeback,p.worst-p.rank)
        }
      }
      if (!race.players.some(active)||race.players.some(p=>p.survived)) break
    }
    if (race.tick >= race.end || !race.players.some(active)||race.players.some(p=>p.survived)) finish()
  }
  function start(ws) {
    const requested = round
    const solo = !session && [...users.values()].filter(online).length === 1
    const gate = solo && beforePractice ? beforePractice : beforeStart
    function launch() {
      if (closed || race || requested !== round || users.get(host.id)?.ws !== ws || ws.readyState !== 1) return
      const roster = lineup().filter(p => p.online)
      const humans = roster.filter(p => p.bot == null)
      if (solo !== (!session && humans.length === 1)) return
      if(mode==='elimination'&&roster.length<2)return ws.send(JSON.stringify({type:'error',message:'Elimination braucht mindestens zwei Fahrer.'}))
      for (const c of users.values()) {
        if (!online(c)) users.delete(c.id)
        c.input = idle
        c.nitroTick = null
        c.expiresInput = -Infinity
      }
      const players = roster.map(p => ({...createRider(p), ...p, dnf: false}))
      const cuts=mode==='elimination'?Array.from({length:players.length-1},(_,i)=>
        checkpoints[Math.ceil((i+1)*(checkpoints.length-1)/(players.length-1))]):[]
      // Resolve the lobby preference once, after launch approval, for the entire field.
      if(design==='random'){
        const choices=Object.keys(designs).filter(id=>id!==lastDesign)
        lastDesign=choices[Math.floor(Math.random()*choices.length)]
      }else lastDesign=design
      race = {players, mode, cuts, design:lastDesign, faults:new Map(humans.map(p=>[p.id,{}])),
        tick: -COUNTDOWN * HZ, epoch: clock() + COUNTDOWN * 1000,
        end: (mode==='freestyle'?90:LIMIT) * HZ, done: false, practice: solo}
      round++
      if (!solo) onStart?.(humans.map(p => p.id), COUNTDOWN * 1000)
      publish()
    }
    if (gate) gate(ws, launch)
    else launch()
  }
  function configure({action, level, id}) {
    const index = id === undefined ? bots.length - 1 : bots.findIndex(b => b.id === id)
    if (action === 'remove' && index >= 0) bots.splice(index, 1)
    else if (action === 'clear' && bots.length) bots.length = 0
    else if (![0, 1, 2].includes(level)) return
    else if (action === 'level' && index >= 0 && id != null) bots[index].bot = level
    else if (['add', 'fill'].includes(action) && users.size + bots.length < CAPACITY) {
      do {
        let n = 1
        while (bots.some(b => b.id === 'motocross-bot-' + n)) n++
        bots.push({id: 'motocross-bot-' + n, get name(){return botName(this.id)}, bot: bots.at(-1)?.bot ?? level})
      } while (action === 'fill' && users.size + bots.length < CAPACITY)
    } else return
    publish()
  }
  function handle(c, msg) {
    const owner = c.id === host.id
    if (msg.round != null && msg.round !== round) return
    if (!race) {
      if(owner&&msg.type==='design'&&typeof msg.design==='string'&&(msg.design==='random'||Object.hasOwn(designs,msg.design))){
        design=msg.design
        publish()
      }
      if(owner&&msg.type==='mode'&&typeof msg.mode==='string'&&Object.hasOwn(modes,msg.mode)){
        mode=msg.mode
        publish()
      }
      if(owner&&msg.type==='pursuit'&&pursuitLevels.includes(msg.pursuit)){
        pursuit[mode]=msg.pursuit
        publish()
      }
      if (owner && msg.type === 'bot') configure(msg)
      if (owner && msg.type === 'start') start(c.ws)
      return
    }
    const p = rider(c.id)
    if (race.done) {
      if (owner && !session && ['rematch', 'lobby'].includes(msg.type)) {
        return returnToLobby()
      }
      return show.handle(msg, owner, !!p && !p.dnf)
    }
    if (!p || !active(p) || msg.type !== 'input' || !Object.keys(idle).every(k => typeof msg[k] === 'boolean')) return
    advance(clock())
    if (!running() || !active(p)) return
    const {gas, brake, forward, back, nitro=false} = msg
    if(typeof nitro!=='boolean')return
    if(brake)c.nitroTick=null
    else if(nitro&&!c.input.nitro&&race.tick>=0&&!p.crash&&(!p.grounded||!p.boost)&&p.nitro>=30)
      c.nitroTick=race.tick+1
    c.input = {gas, brake, forward, back, nitro}
    c.expiresInput = race.tick + HZ
  }
  function retire(c) {
    if (c.id !== host.id) users.delete(c.id)
    c.expires = undefined
    const p = rider(c.id)
    if (running() && p && active(p)) p.dnf = true
  }
  function disconnect(c, explicit) {
    const now = clock()
    advance(now)
    c.ws = null
    c.input = idle
    c.nitroTick = null
    const p = rider(c.id)
    if (p) p.online = false
    if (explicit && c.id !== host.id) retire(c)
    else c.expires = now + GRACE
    advance(now)
    publish()
  }
  function leave(user) {
    const c = users.get(user.id)
    if (!c || closed) return
    const ws = c.ws
    disconnect(c, true)
    ws?.close(4004)
  }
  function updateUser(user) {
    const c = users.get(user.id)
    if (!c || closed) return
    Object.assign(c, profile(user))
    if (rider(user.id)) Object.assign(rider(user.id), profile(user))
    publish()
  }
  function watch(ws, user, local = false) {
    if (closed) return ws.close(4001)
    ws.send(JSON.stringify({type: 'welcome', id: user.id, watch: true}))
    if (local || !broadcastView) {
      viewers.add(ws)
      ws.on('close', () => viewers.delete(ws))
    }
    publish(true)
  }
  function connect(ws, user) {
    if (closed) return ws.close(4001)
    const now = clock()
    expire(now)
    advance(now)
    const p = rider(user.id)
    if ((race && (!p || p.dnf && user.id !== host.id)) || (!users.has(user.id) && users.size >= CAPACITY)) {
      return watch(ws, user, true)
    }
    const c = users.get(user.id) ?? profile(user)
    const old = c.ws
    Object.assign(c, profile(user), {ws, expires: undefined, input: idle, nitroTick:null})
    users.set(c.id, c)
    if (!race) bots.splice(CAPACITY - users.size)
    if (old && old !== ws) old.close(4002)
    const current = () => !closed && users.get(c.id) === c && c.ws === ws
    ws.on('error', () => {})
    ws.on('close', () => { if (current()) disconnect(c, false) })
    ws.on('message', raw => {
      if (!current() || !online(c) || raw.length > 512) return
      let msg
      try { msg = JSON.parse(raw) } catch { return }
      if (typeof msg?.type === 'string') handle(c, msg)
    })
    ws.send(JSON.stringify({type: 'welcome', id: c.id, watch: false}))
    if (p) p.online = true
    updateUser(user)
  }
  function expire(now) {
    let removed = false
    for (const c of users.values()) if (c.expires != null && c.expires <= now) {
      retire(c)
      removed = true
    }
    return removed
  }
  const timer = setInterval(() => {
    const now = clock(), changed = expire(now)
    if (running()) {
      advance(now)
      if (running()) publish(!changed)
    } else if (changed) publish()
  }, 40).unref()
  function close() {
    closed = true
    clearInterval(timer)
    show.stop()
    for (const c of users.values()) c.ws?.close(4001)
    for (const ws of viewers) ws.close(4001)
    users.clear()
    viewers.clear()
  }
  function returnToLobby(){
    show.stop()
    race = null
    publish()
  }
  return {returnToLobby,
    debugState:()=>race,
    connect, watch, status, leave, updateUser, close, presentationDone: show.finished}
}
