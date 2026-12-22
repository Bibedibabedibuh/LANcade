import {Presentation, honors} from '../../presentation.mjs'
import {HZ, createRider, step, botInput, score, compare} from '../../public/motocross/physics.js'

const CAPACITY = 12, COUNTDOWN = 3, LIMIT = 120, OVERTIME = 25, GRACE = 15000
const profile = ({id, name, avatar}) => ({id, name, avatar})
const online = c => c.ws?.readyState === 1
const idle = {gas: false, brake: false, forward: false, back: false}
const active = p => !p.dnf && p.finish == null

// Keep the original seat order stable for the camera, rider colours and reconnects.
function rank(players) {
  const sorted = players.slice().sort(compare)
  let prev
  for (const [i, p] of sorted.entries()) {
    p.time = p.finish == null ? null : score(p)
    p.rank = prev && compare(prev, p) === 0 ? prev.rank : i + 1
    prev = p
  }
}

export function result(players) {
  rank(players)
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

export function createGame({host, session = false, beforeStart, beforePractice, onStart, onResult,
  onChange, broadcastView, clock = () => performance.now()}) {
  const users = new Map([[host.id, profile(host)]]), bots = [], viewers = new Set()
  const show = new Presentation(session)
  let closed = false, round = 0, race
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
    if (running()) rank(players)
    const elapsed = Math.max(0, tick / HZ)
    const state = {phase, hostId: host.id, session, round, players, elapsed, countdown: Math.max(0, -tick / HZ),
      remaining: race?.done ? 0 : (race?.end ?? LIMIT * HZ) / HZ - elapsed, report: show.snapshot()}
    const data = JSON.stringify({type: 'state', state})
    broadcastView?.(data)
    const send = ws => {
      if (ws?.readyState === 1 && (!frame || !(ws.bufferedAmount >= 65536))) ws.send(data)
    }
    for (const c of users.values()) send(c.ws)
    for (const ws of viewers) send(ws)
    if (!frame) onChange?.()
  }
  function finish() {
    race.done = true
    for (const p of race.players) if (p.finish == null) p.dnf = true
    const report = result(race.players)
    const awards = honors(race.players.filter(p => !p.dnf), [
      ['flips', 'Luftakrobat', 'Gelandete Saltos'], ['tricks', 'Trickmeister', 'Trickpunkte']
    ])
    show.begin(race.players.length, awards, () => publish(true))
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
      for (const p of race.players) {
        if (!active(p)) continue
        const c = users.get(p.id)
        const input = p.bot != null ? botInput(p, p.bot) : c?.expiresInput >= race.tick ? c.input : idle
        step(p, input)
        if (p.finish != null) race.end = Math.min(race.end, race.tick + OVERTIME * HZ)
      }
      if (!race.players.some(active)) break
    }
    if (race.tick >= race.end || !race.players.some(active)) finish()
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
      for (const c of users.values()) {
        if (!online(c)) users.delete(c.id)
        c.input = idle
        c.expiresInput = -Infinity
      }
      const players = roster.map(p => ({...createRider(p), ...p, dnf: false}))
      race = {players, tick: -COUNTDOWN * HZ, epoch: clock() + COUNTDOWN * 1000,
        end: LIMIT * HZ, done: false, practice: solo}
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
        bots.push({id: 'motocross-bot-' + n, name: 'Bot ' + n, bot: level})
      } while (action === 'fill' && users.size + bots.length < CAPACITY)
    } else return
    publish()
  }
  function handle(c, msg) {
    const owner = c.id === host.id
    if (msg.round != null && msg.round !== round) return
    if (!race) {
      if (owner && msg.type === 'bot') configure(msg)
      if (owner && msg.type === 'start') start(c.ws)
      return
    }
    const p = rider(c.id)
    if (race.done) {
      if (owner && !session && ['rematch', 'lobby'].includes(msg.type)) {
        show.stop()
        race = null
        return publish()
      }
      return show.handle(msg, owner, !!p && !p.dnf)
    }
    if (!p || !active(p) || msg.type !== 'input' || !Object.keys(idle).every(k => typeof msg[k] === 'boolean')) return
    advance(clock())
    if (!running() || !active(p)) return
    const {gas, brake, forward, back} = msg
    c.input = {gas, brake, forward, back}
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
    Object.assign(c, profile(user), {ws, expires: undefined, input: idle})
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
  return {connect, watch, status, leave, updateUser, close, presentationDone: show.finished}
}
