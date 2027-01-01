import {validBotLevel} from '../../public/bot-levels.js'
import {createBotNames} from '../../bot-names.mjs'
import {Presentation, honors} from '../../presentation.mjs'
import {CAPACITY, COUNTDOWN, GRACE, drawTeams, changeBots, lobby, startRound, advance, connection, tap, result} from './rules.mjs'

const profile = ({id, name, avatar}) => ({id, name, avatar})
const send = (ws, msg) => { if (ws?.readyState === 1) ws.send(JSON.stringify(msg)) }

export function createGame({host, session = false, beforeStart, beforePractice, onStart, onChange, onResult,
  onPause, broadcastView, clock = () => performance.now(), random = Math.random}) {
  const seats = new Map([[host.id, profile(host)]])
  const botName = createBotNames(() => seats.values())
  const viewers = new Set()
  const show = new Presentation(session)
  let game, round = 0, reported = 0, closed = false, paused = false, bots = 0
  let waiting = []
  waiting = draw()

  function draw() {
    // People take priority over manual bots. A balancing bot only fills the last odd seat.
    bots = Math.min(bots, CAPACITY - seats.size)
    return drawTeams([...seats.values()].map(p => ({...profile(p), figure: p.figure, online: p.ws?.readyState === 1})), random, bots, botName, waiting)
  }
  const rows = () => game?.state.players ?? waiting
  const player = id => rows().find(p => !p.bot && p.id === id)
  const running = () => game?.state.phase === 'running'
  const practice = () => !session && rows().filter(p => !p.bot).length === 1
  function status() {
    const humans = rows().filter(p => !p.bot && !p.dnf)
    return {phase: game?.state.phase ?? 'lobby', count: humans.length, max: CAPACITY, spectate: true,
      needsBot: !game && humans.filter(p => p.online).length + bots < 2,
      playerIds: humans.map(p => p.id), names: humans.map(p => p.name)}
  }
  function broadcast(frame = false) {
    if (closed) return
    if (!game) for (const p of waiting) if (p.bot) p.name = botName(p.id)
    const state = {...(game?.state ?? lobby(waiting, round)), hostId: host.id, session, report: show.snapshot()}
    const payload = JSON.stringify({type: 'state', state})
    // The ticker stops at the result. A skipped last frame has no successor.
    const finalState = state.phase === 'finished'
    broadcastView?.(payload, finalState)
    for (const ws of viewers) if (ws.readyState === 1 && (finalState || ws.bufferedAmount < 65536)) ws.send(payload)
    for (const {ws} of seats.values()) {
      if (ws?.readyState === 1 && (!frame || ws.bufferedAmount < 65536)) ws.send(payload)
    }
  }
  // Inputs, reconnects and the ticker can each move the game over the finish line.
  function publish(frame = false) {
    const s = game?.state
    const frozen = s?.paused ?? false
    if (frozen !== paused) {
      paused = frozen
      if (paused) s.epoch = (s.epoch ?? 0) + 1
      if (!practice()) onPause?.(paused)
    }
    if (s?.phase === 'finished' && reported !== round) {
      reported = round
      const active = s.players.filter(p => !p.bot && !p.dnf)
      show.begin(s.players.length, honors(active, [['hits', 'Zugpferd', 'Meiste Züge']]), () => broadcast())
      broadcast()
      if (!practice()) onResult?.(result(s))
      onChange?.()
    } else {
      broadcast(frame)
      if (!frame) onChange?.()
    }
  }
  function start(p, ws, requestedRound) {
    if (closed || game || round !== requestedRound || p.ws !== ws || ws.readyState !== 1) return
    const online = [...seats.values()].filter(q => q.ws?.readyState === 1)
    if (online.length + bots < 2) return send(ws, {type: 'error', message: 'Lade jemanden ein oder füge einen Bot hinzu.'})
    // Keep the teams shown during setup unless absent seats have to be dropped.
    if (online.length !== seats.size) {
      for (const q of seats.values()) if (!online.includes(q)) seats.delete(q.id)
      waiting = draw()
    }
    game = startRound(waiting, ++round, clock(), random, botName)
    for (const q of online) q.seq = -1
    if (!practice()) onStart?.(online.map(q => q.id), COUNTDOWN)
    publish()
  }
  function handle(p, ws, msg) {
    const owner = p.id === host.id
    if (msg.type === 'leave') return leave(p)
    if (!game) {
      if (msg.round !== round) return
      if (msg.type === 'portrait') {
        // Zero selects the public profile image. Never accept a URL or another seat.
        if (!Number.isInteger(msg.index) || msg.index < 0 || msg.index > 12 || msg.index === (p.figure ?? 0)) return
        player(p.id).figure = p.figure = msg.index
        return broadcast()
      }
      if (!owner) return
      if (msg.type === 'bot') {
        if (msg.action === 'level') {
          const bot = waiting.find(q => q.bot && !q.balance && q.id === msg.id)
          if (!bot || !validBotLevel(msg.level)) return
          bot.botLevel = msg.level
          return publish()
        }
        const limit = CAPACITY - seats.size
        if (msg.action === 'add' && bots < limit) bots++
        else if (msg.action === 'clear') bots = 0
        else if (msg.action === 'remove' && bots > 0) {
          if (msg.id !== undefined && !waiting.some(q => q.bot && !q.balance && q.id === msg.id)) return
          bots--
        }
        else if (msg.action === 'fill' && bots < limit) bots = limit
        else return
        waiting = changeBots(waiting, bots, msg.action === 'remove' ? msg.id : undefined, botName)
        return publish()
      }
      if (msg.type !== 'start') return
      const begin = () => start(p, ws, msg.round)
      // Solo practice still requires a ready vote, but stays off the dashboard.
      const solo = !session && waiting.filter(q => !q.bot && q.online).length === 1
      const gate = solo && beforePractice ? beforePractice : beforeStart
      return gate ? gate(ws, begin) : begin()
    }
    if (!running()) {
      if (owner && !session && msg.type === 'lobby' && msg.round === round) {
        return returnToLobby()
      }
      const rider=player(p.id)
      return show.handle(msg, owner, !!rider&&!rider.dnf)
    }
    if (msg.type !== 'tap' || msg.round !== round || !Number.isSafeInteger(msg.seq) || msg.seq <= p.seq) return
    // Old clients omit the pause generation. New clients stamp every press,
    // including generation zero, so a delayed pre-pause tap cannot win.
    if (msg.epoch !== undefined && msg.epoch !== (game.state.epoch ?? 0)) return
    p.seq = msg.seq
    tap(game, p.id, clock())
    if (!running()) publish()
  }
  function disconnect(p, explicit) {
    const now = clock()
    p.ws = null
    const quit = explicit && (running() || p.id !== host.id)
    if (quit) seats.delete(p.id)
    else if (p.id !== host.id) p.expires = now + GRACE
    if (game) connection(game, p.id, false, now, quit)
    else if (quit) waiting = draw()
    else player(p.id).online = false
    publish()
  }
  function beforeLeave() {
    // The party layer checks phase before recording a DNF, between ticks.
    if (closed || !running()) return
    advance(game, clock())
    if (!running()) publish()
  }
  function leave(user) {
    const p = seats.get(user.id)
    if (closed || !p) return
    const ws = p.ws
    disconnect(p, true)
    ws?.close(4004)
  }
  function updateUser(user) {
    const p = seats.get(user.id)
    if (closed || !p) return
    Object.assign(p, profile(user))
    Object.assign(player(p.id), profile(user))
    publish()
  }
  function connect(ws, user) {
    if (closed) return ws.close(4001)
    const now = clock()
    if (game) advance(game, now)
    const row = player(user.id)
    if ((game && (!row || row.replacement || row.dnf && user.id !== host.id)) || (!row && seats.size >= CAPACITY)) {
      return watch(ws, user, true)
    }
    const p = seats.get(user.id) ?? profile(user)
    const old = p.ws
    Object.assign(p, profile(user), {ws, expires: undefined})
    seats.set(p.id, p)
    if (old && old !== ws) old.close(4002)
    if (!row) waiting = draw()
    else {
      Object.assign(row, profile(user))
      if (game) connection(game, p.id, true, now)
      else row.online = true
    }
    const current = () => !closed && seats.get(p.id) === p && p.ws === ws
    ws.on('error', () => {})
    ws.on('close', () => { if (current()) disconnect(p, false) })
    ws.on('message', raw => {
      if (!current() || ws.readyState !== 1 || raw.length > 512) return
      let msg
      try { msg = JSON.parse(raw) } catch { return }
      if (typeof msg?.type === 'string') handle(p, ws, msg)
    })
    send(ws, {type: 'welcome', id: p.id, watch: false, watching: false,
      lastSeq: running() ? p.seq : undefined})
    publish()
  }
  function watch(ws, user, local = false) {
    if (closed) return ws.close(4001)
    send(ws, {type: 'welcome', id: user.id, watch: true, watching: true})
    if (local || !broadcastView) {
      viewers.add(ws)
      ws.on('close', () => viewers.delete(ws))
    }
    publish(true)
  }
  const timer = setInterval(() => {
    const now = clock()
    const wasRunning = running()
    if (wasRunning) advance(game, now)
    let removed = false
    for (const p of seats.values()) if (p.expires != null && now >= p.expires) {
      seats.delete(p.id)
      removed = true
    }
    if (removed && !game) waiting = draw()
    if (wasRunning || removed) publish(!removed)
  }, 40).unref()
  function close() {
    closed = true
    clearInterval(timer)
    show.stop()
    for (const p of seats.values()) p.ws?.close(4001)
    for (const ws of viewers) ws.close(4001)
    seats.clear()
    viewers.clear()
  }
  function returnToLobby(){
    show.stop()
    game = null
    waiting = draw()
    publish()
  }
  return {returnToLobby,
    debugState:()=>game,
    connect, watch, status, beforeLeave, leave, updateUser, close, presentationDone: show.finished}
}
