import {createBotSkills} from '../../bot-skills.mjs'
import {createBotNames} from '../../bot-names.mjs'
import {Presentation,honors} from '../../presentation.mjs'
import { Match, clamp, empty, TACKLE_STUN_MS, MAX_TEAMS, CLASSIC_GOAL_MS, SHORT_GOAL_MS } from '../../public/kickring/game.js'
import { kickringPortraits } from '../../public/kickring/portraits.js'

// Each tab talks directly to the LAN server. A player's numeric ID is private
// to this match and is never the cookie used to resume a party session.
export function createGame({broadcastView,beforeStart,onStart,onPause,onAbort, host, session = false, onResult }) {
  const timing = process.argv.includes('--test') && process.env.LANCADE_KICKRING_TIMING === '1'
  const podium=new Presentation(session)
  const peers = new Map()
  const seats = new Map()
  const botName = createBotNames(() => seats.values())
  let nextId = 0, closed = false, loop = null, retry = null
  let match = null, paused = false, round = 0, inputs = {}
  const skills = createBotSkills()
  const botOrder = Array.from({length: MAX_TEAMS}, (_, i) => i)
  let num = 2, sec = 120, size = 1, obstacles = 0, ballCount = 1, stunMs = TACKLE_STUN_MS[0], goalMs = CLASSIC_GOAL_MS

  function updateUser(user) {
    const peer=peers.get(user.id)
    if(!peer)return
    peer.linked=!!user.linked
    peer.partyName=peer.name=user.name
    const seat=seats.get(peer.id)
    if(seat)seat.name=user.name
    const team=match?.teams.find(t=>t.id===peer.id)
    if(team)team.name=user.name
    push()
  }

  function register(user) {
    let peer = peers.get(user.id)
    if (!peer) {
      peer = { id: nextId++, uid: user.id, name: user.name, partyName:user.name, ws: null, timer: null, inputAt: 0 }
      peers.set(user.id, peer)
    } else if (!match && peer.partyName !== user.name) {
      peer.partyName = peer.name = user.name
      if (seats.has(peer.id)) seats.get(peer.id).name = user.name
    }
    peer.linked=!!user.linked
    peer.portraitKey=user.portraitKey
    return peer
  }
  register(host)

  function fillSeats() {
    if (match) return
    // Keep colours stable when the roster has not changed. Waiting spectators
    // receive seats in their original arrival order when the host reopens setup.
    const active = [...seats.values()].sort((a,b) => a.k - b.k)
    active.forEach((seat,k) => { seat.k = k })
    for (const { id, name, ws, uid } of peers.values()) {
      if (seats.size >= MAX_TEAMS) break
      if (!seats.has(id) && (uid === host.id || ws)) {
        seats.set(id, { id, name, k: seats.size })
      }
    }
    num = Math.max(num, seats.size)
  }
  fillSeats()

  function roster() {
    skills.sync(botOrder.slice(seats.size, num))
    const teams = Array.from({length: num}, (_,k) => {
      const botKey = botOrder[k]
      return {name:botName(botKey), id:-1, botKey, botLevel:skills.get(botKey)}
    })
    for (const seat of seats.values()) teams[seat.k] = seat
    return teams
  }

  function push() {
    if (closed) return
    // Older clients read the fixed player count and centre position in the preview.
    const data=match?match.frame():{teams:roster().map(t=>({...t,f:0}))}
    for(const peer of peers.values()){
      const seat=seats.get(peer.id)
      if(seat&&data.teams[seat.k]?.id===peer.id){
        data.teams[seat.k].partyId=peer.portraitKey
        if(peer.face)data.teams[seat.k].face=peer.face
      }
    }
    const snapshot = { report:podium.snapshot(),num, sec, size, obstacles, fields: 1, ballCount, stunMs, goalMs, round, paused,
      ...data }
    const frame = JSON.stringify(snapshot)
    broadcastView?.(frame)
    // Skip stale frames on a slow phone. Retry even the last paused or final
    // frame once its connection has caught up.
    for (const { ws, id } of peers.values()) {
      if (ws?.readyState !== 1) continue
      if (ws.bufferedAmount < 64000) {
        // Only the submitting test client gets its timestamps. Keep the
        // broadcast and all other clients on the normal wire format.
        const probe = timing && inputs[id]?.probe
        if (probe?.step) {
          ws.send(JSON.stringify({...snapshot,probe:{...probe,sent:performance.now()}}))
          delete inputs[id].probe
        } else ws.send(frame)
      }
      else if (!retry) retry = setTimeout(() => { retry = null; push() }, 200)
    }
  }

  function stop() {
    clearInterval(loop)
    loop = null
  }

  function play() {
    stop()
    let last = performance.now(), acc = 0, seq = 0
    loop = setInterval(() => {
      const now = performance.now()
      acc += Math.min(.12, (now - last) / 1000)
      last = now
      // A suspended browser must not leave the joystick stuck. A missing input
      // means CPU control to the Kickring engine.
      for (const peer of peers.values()) {
        if (inputs[peer.id] && now - peer.inputAt > 1500) clearInput(peer)
      }
      while (acc >= 1/60) {
        match.update(1/60, inputs)
        acc -= 1/60
        if(match.ended)podium.begin(match.teams.length,honors(match.teams.map((t,id)=>({...t,id})),[
          ['goals','Torjäger','Meiste Tore'],['saves','Sicherer Rückhalt','Meiste Rettungen'],['hits','Abräumer','Meiste Checks']
        ]),push)
        if (++seq % 2 === 0 || match.ended) push()
        if (match.ended) {
          stop()
          for (const peer of peers.values()) if (!peer.ws) expire(peer)
          if (onResult) {
            // Count higher-scoring teams (including CPUs) to give tied
            // players the same place and leave the following rank empty.
            const participants = [], places = [[], [], []]
            for (const peer of peers.values()) {
              const team = match.teams.find(t => t.id === peer.id)
              if (!team) continue
              participants.push(peer.uid)
              const rank = match.teams.filter(t => t.pts > team.pts).length
              places[rank]?.push(peer.uid)
            }
            const dnfIds = participants.filter(id => !peers.get(id)?.ws)
            onResult?.({places, participants, ...(dnfIds.length ? {dnfIds} : {})})
          }
          break
        }
      }
    }, 8)
  }

  function clearInput(peer) {
    delete inputs[peer.id]
    // Replacing a controller is not a button release. Never transfer its charge
    // or buffered shot to a new socket or to the temporary CPU player.
    const team = match?.teams[seats.get(peer.id)?.k]
    if (team?.id === peer.id) {
      team.charge = 0
      team.request = null
      team.old = empty()
      team.ack = null
    }
  }
  function resetInput(peer) {
    if (!seats.has(peer.id)) return
    clearInput(peer)
    if (peer.ws) {
      inputs[peer.id] = empty()
      peer.inputAt = performance.now()
    }
  }

  const axis = x => Number.isFinite(x) ? clamp(x,-1,1) : 0
  function handle(peer,m) {
    const { id } = peer, seat = seats.get(id)
    if(match?.ended)podium.handle(m,peer.uid===host.id,!!seat)
    if (session && match && (match.ended || m.type === 'lobby')) return
    if (m.type === 'join' && match) return
    if (!seat) return
    // Apply each tap to the current roster, even if several arrive per frame.
    // The engine plays every empty team, so keep two teams and every human.
    if(m.type==='portrait'){
      if(!match&&Number.isInteger(m.face)&&m.face>=0&&m.face<=kickringPortraits.length&&m.face!==(peer.face||0)){
        peer.face=m.face
        push()
      }
      return
    }
    if (m.type === 'bot') {
      if (peer.uid !== host.id || match) return
      if (m.action === 'level') {
        if (skills.set(m.botKey, m.level)) push()
        return
      }
      if (m.action === 'add' && num < MAX_TEAMS) num++
      else if (m.action === 'clear') num = Math.max(2,seats.size)
      else if (m.action === 'remove' && num > Math.max(2,seats.size)) {
        if (m.name !== undefined) {
          const index = botOrder.findIndex(id => botName(id) === m.name)
          if (index < seats.size || index >= num) return
          botOrder.push(...botOrder.splice(index,1))
        }
        num--
      }
      else if (m.action === 'fill' && num < MAX_TEAMS) num = MAX_TEAMS
      else return
      return push()
    }
    if (m.type === 'input') {
      if (!match || match.ended || paused) return
      if (m.round !== undefined && m.round !== round) return
      if (m.seq !== undefined) {
        if (!Number.isSafeInteger(m.seq) || m.seq <= peer.seq) return
        peer.seq = m.seq
      }
      const x = axis(m.x), y = axis(m.y), d = Math.max(1,Math.hypot(x,y))
      const old = inputs[id] || empty()
      // Latch taps between the simulation's 60 Hz ticks, even on a touch
      // screen where press and release arrive in the same packet burst.
      inputs[id] = { x:x/d, y:y/d, a:!!m.a, run:!!m.run,
        press:Number.isSafeInteger(m.press)&&m.press>0?m.press:old.press,
        shoot:!!m.shoot, shotTap:old.shotTap || (!old.shoot && !!m.shoot), tackle:old.tackle || !!m.tackle,
        tap:old.tap || (!old.a && !!m.a) }
      peer.inputAt = performance.now()
      if (timing) {
        // A tackle is followed immediately by the held state. Preserve its
        // marker until the simulation consumes it, including through freezes.
        if (m.probe && Number.isSafeInteger(m.seq)) inputs[id].probe = {seq:m.seq,received:peer.inputAt}
        else if (old.probe) inputs[id].probe = old.probe
      }
      return
    }
    if (peer.uid !== host.id && ![undefined,'join'].includes(m.type)) return
    if (!match) {
      if (!peer.linked && typeof m.name === 'string') {
        seat.name = peer.name = m.name.replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,14) || 'Spieler '+(seat.k+1)
      }
      if (peer.uid === host.id) {
        if (Number.isInteger(m.num)) num = clamp(m.num,Math.max(2,seats.size),MAX_TEAMS)
        if ([60,120,180,300].includes(m.sec)) sec = m.sec
        if ([0,1,2].includes(m.size)) size = m.size
        if ([0,1,2].includes(m.obstacles)) obstacles = m.obstacles
        if ([1,2,3].includes(m.ballCount)) ballCount = m.ballCount
        if (TACKLE_STUN_MS.includes(m.stunMs)) stunMs = m.stunMs
        if ([CLASSIC_GOAL_MS,SHORT_GOAL_MS].includes(m.goalMs)) goalMs = m.goalMs
      }
    }
    if (peer.uid === host.id) {
      if (m.type === 'lobby') {
        onAbort?.()
        return returnToLobby()
      }
      if (m.type === 'start' && (!match || match.ended)) {
        podium.stop()
        match = new Match(roster(),sec,size,obstacles,ballCount,stunMs,goalMs)
        onStart?.([...peers.values()].filter(p=>seats.has(p.id)).map(p=>p.uid))
        round++
        paused = false
        inputs = {}
        for (const peer of peers.values()) resetInput(peer)
        play()
      }
      if (m.type === 'pause' && match && !match.ended) {
        paused = !paused
        onPause?.(paused)
        for (const peer of peers.values()) resetInput(peer)
        for (const t of match.teams) { t.charge = 0; t.old = empty(); t.request = null }
        if (paused) stop()
        else play()
      }
    }
    push()
  }

  function remove(peer) {
    clearTimeout(peer.timer)
    clearInput(peer)
    if (peer.uid === host.id) return
    peers.delete(peer.uid)
    if (seats.delete(peer.id)) {
      if (match) {
        for (const t of match.teams) if (t.id === peer.id) t.id = -1
      } else fillSeats()
      push()
    }
  }
  function expire(peer) {
    // Never reassign a disconnected player's team during a live match.
    if (peer.uid === host.id || peer.ws || peer.timer) return
    if (!seats.has(peer.id)) return remove(peer)
    if (match && !match.ended) return
    peer.timer = setTimeout(() => {
      peer.timer = null
      if (!peer.ws && (!match || match.ended)) remove(peer)
    }, 15000)
  }

  function watch(ws,user) {
    ws.send(JSON.stringify({id:-2}))
    push()
  }
  function connect(ws,user) {
    if (closed) return ws.close(4001)
    const peer = register(user), previous = peer.ws
    peer.ws = ws
    peer.seq = 0
    clearTimeout(peer.timer)
    peer.timer = null
    if (previous && previous !== ws) previous.close(4002)
    fillSeats()
    resetInput(peer)
    let since = performance.now(), packets = 0, settings = 0
    ws.on('error', () => {})
    ws.on('close', () => {
      if (peer.ws !== ws || closed) return
      peer.ws = null
      clearInput(peer)
      expire(peer)
    })
    ws.on('message', raw => {
      if (peer.ws !== ws || closed || raw.length > 2048) return
      const now = performance.now()
      if (now - since > 1000) { packets = settings = 0; since = now }
      if (++packets > 250) return
      let data
      try { data = JSON.parse(raw.toString()) } catch { return }
      if (!data || typeof data !== 'object' || Array.isArray(data)) return
      if (data.type !== 'input' && ++settings > 30) return
      if(peer.uid===host.id&&data?.type==='start'&&beforeStart)return beforeStart(ws,()=>handle(peer,data))
      handle(peer,data)
    })
    ws.send(JSON.stringify(timing ? {id:peer.id,timing:true} : {id:peer.id}))
    push()
  }
  function leave(user) {
    const peer = peers.get(user.id)
    if (!peer) return
    const socket = peer.ws
    peer.ws = null
    socket?.close(4004)
    remove(peer)
  }
  function status() {
    return {
      phase: !match ? 'lobby' : match.ended ? 'finished' : 'running',
      count: seats.size, max: MAX_TEAMS, names: [...seats.values()].map(s => s.name),
      playerIds: [...peers.values()].filter(p => seats.has(p.id)).map(p => p.uid),
      spectate: !!match || seats.size >= MAX_TEAMS
    }
  }
  function close() {
    podium.stop()
    closed = true
    stop()
    clearTimeout(retry)
    for (const peer of peers.values()) {
      clearTimeout(peer.timer)
      peer.ws?.close(4001)
    }
    seats.clear()
    peers.clear()
  }
  function returnToLobby(){
    stop()
    podium.stop()
    match = null
    paused = false
    inputs = {}
    for (const peer of peers.values()) if (!peer.ws) expire(peer)
    fillSeats()
    push()
  }
  return {returnToLobby,
    debugState:()=>match,
    presentationDone:podium.finished, watch, connect, status, leave, close, updateUser }
}
