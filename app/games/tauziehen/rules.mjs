import {createBotNames} from '../../bot-names.mjs'

export const CAPACITY = 12
export const COUNTDOWN = 3000
export const GRACE = 15000
export const LEAD = 18
export const COOLDOWN = 50
const TRAVEL = 160
const other = team => team === 'left' ? 'right' : 'left'

// Keep the draw visible and stable while people get ready. On an odd roster
// the last vacancy is filled by a virtual puller, never a new lobby identity.
export function drawTeams(roster, random = Math.random, bots = 0, botName = createBotNames(() => roster), previous = []) {
  const all = roster.slice()
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[all[i], all[j]] = [all[j], all[i]]
  }
  return lineUp(all, bots, random() < .5 ? 'left' : 'right', botName, previous.filter(p => p.bot && !p.balance))
}

// Keep the draw (including the first side) when the host only edits bots.
export function changeBots(players, bots, removed, botName = createBotNames(() => players)) {
  const people = players.filter(p => !p.bot)
  const keep = players.filter(p => p.bot && !p.balance && p.id !== removed)
  return lineUp(people, bots, people[0].team, botName, keep)
}

function lineUp(roster, bots, first, botName, keep = []) {
  const all = roster.slice()
  // Alternate people first, then bots so the human players are evenly split.
  const avatars = Array.from({length: CAPACITY}, (_, i) => i).filter(i => !roster.some(p => p.avatar === i))
  for (let i = 0; i < bots && all.length < CAPACITY; i++) {
    let n = 0
    while (all.some(p => p.id === 'tauziehen-bot-' + n)) n++
    const id = keep[i]?.id ?? 'tauziehen-bot-' + n
    const botLevel = keep[i]?.botLevel ?? keep.at(-1)?.botLevel ?? 1
    all.push({id, name: keep[i]?.name ?? botName(id), botLevel, avatar: avatars.shift(), bot: true, online: true})
  }
  if (all.length > 1 && all.length % 2) {
    all.push({id: 'tauziehen-bot', name: botName('tauziehen-bot'), avatar: avatars.shift(), bot: true, balance: true, online: true})
  }
  return all.map((p, i) => ({
    ...p, team: i % 2 ? other(first) : first, hits: 0, bot: !!p.bot, online: p.online !== false, dnf: false,
  }))
}

export function lobby(players, round) {
  return {phase: 'lobby', round, players, countdown: 0, elapsed: 0, paused: false, reconnect: 0,
    totals: {left: 0, right: 0}, pull: 0, winner: null, forfeit: false}
}

function scheduleBot(player, elapsed, random) {
  const level = player.botLevel ?? 1
  const delay = level === 0 ? 330 + random() * 240 : level === 2 ? 80 + random() * 55 : 120 + random() * 170
  return {player, next: elapsed + Math.floor(delay)}
}

export function startRound(players, round, now, random = Math.random, botName = createBotNames(() => players)) {
  const rows = players.map(p => ({...p}))
  return {
    state: {...lobby(rows, round), phase: 'running', countdown: COUNTDOWN},
    bots: rows.filter(p => p.bot && !p.balance).map(player => scheduleBot(player, 0, random)),
    random, botName, recent: new Map(),
    clock: now, from: 0, target: 0, changed: 0, nextTap: new Map(), expires: new Map(),
  }
}

function finish(game, winner, forfeit) {
  const s = game.state
  Object.assign(s, {phase: 'finished', winner, forfeit, paused: false, reconnect: 0, countdown: 0})
  for (const p of s.players) {
    p.dnf = !p.online
    p.rank = p.dnf ? null : !winner || winner === p.team ? 1 : 2
  }
}

// The server advances between input events as well as on broadcast ticks.
// Opponents can still save the round while the rope is moving towards a flag.
export function advance(game, now) {
  const s = game.state
  if (s.phase !== 'running') return
  const dt = Math.max(0, now - game.clock)
  game.clock += dt
  if (s.paused) {
    s.reconnect = Math.max(0, Math.min(...game.expires.values()) - game.clock)
    if (!s.reconnect) {
      const missing = new Set(s.players.filter(p => game.expires.has(p.id)).map(p => p.team))
      finish(game, missing.size === 1 ? other([...missing][0]) : null, true)
    }
    return
  }
  const until = s.elapsed + Math.max(0, dt - s.countdown)
  s.countdown = Math.max(0, s.countdown - dt)
  // Process scheduled pulls in play time. They stop during the countdown and
  // reconnects, and a delayed tick can't rescue a team after the rope landed.
  while (game.bots.length) {
    const bot = game.bots.reduce((a, b) => a.next <= b.next ? a : b)
    if (bot.next > until) break
    travel(game, bot.next)
    if (s.phase !== 'running') return
    pull(game, bot.player)
    // Fatigue follows active play time, never wall time or the server tick rate.
    const fatigue = Math.min(1, bot.next / 45000)
    const jitter = game.random(), level = bot.player.botLevel ?? 1
    const interval = level === 0 ? 225 + jitter * 105 + fatigue * 53
      : level === 2 ? 143 + jitter * 18 + fatigue * 9
      : 175 + jitter * 90 + fatigue * 25
    bot.next += Math.floor(interval)
  }
  travel(game, until)
}

function travel(game, elapsed) {
  const s = game.state
  s.elapsed = elapsed
  // Use active match time so pauses, skipped frames and reconnects do not
  // change the expression. Only the count, never the timestamps, goes out.
  for (const [player, times] of game.recent) {
    while (times.length && times[0] <= elapsed - 1000) times.shift()
    player.pace = times.length
  }
  const progress = Math.min(1, (s.elapsed - game.changed) / TRAVEL)
  s.pull = game.target + (game.from - game.target) * (1 - progress) ** 2
  if (progress === 1 && Math.abs(game.target) === 1) {
    // The next input or ticker may arrive well after the knot reached the post.
    s.elapsed = game.changed + TRAVEL
    finish(game, game.target < 0 ? 'left' : 'right', false)
  }
}

export function connection(game, id, online, now, quit = false) {
  advance(game, now)
  const s = game.state, p = s.players.find(p => p.id === id && !p.bot)
  if (!p || p.replacement) return
  p.online = online
  if (s.phase !== 'running') return
  if (online || quit) game.expires.delete(id)
  else game.expires.set(id, game.expires.get(id) ?? game.clock + GRACE)
  if (quit && !online) {
    // Keep the original seat for scoring. Only the substitute earns future pulls.
    p.dnf = true
    if (!s.players.some(q => !q.bot && !q.dnf)) return finish(game, null, true)
    const slot = s.players.indexOf(p)
    p.replacement = {id: 'tauziehen-sub-' + slot, name: game.botName('tauziehen-sub-' + slot), team: p.team,
      avatar: p.avatar, online: true, bot: true, botLevel: 1, hits: 0}
    game.bots.push(scheduleBot(p.replacement, s.elapsed, game.random))
  }
  s.paused = game.expires.size > 0
  s.reconnect = 0
  if (s.paused) advance(game, now)
}

export function tap(game, id, now) {
  advance(game, now)
  const s = game.state
  if (s.phase !== 'running' || s.countdown || s.paused || s.elapsed < (game.nextTap.get(id) ?? 0)) return false
  const p = s.players.find(p => p.id === id && !p.bot && p.online)
  if (!p) return false
  game.nextTap.set(id, s.elapsed + COOLDOWN)
  pull(game, p)
  return true
}

function countPull(game, p) {
  let times = game.recent.get(p)
  if (!times) game.recent.set(p, times = [])
  times.push(game.state.elapsed)
  p.pace = times.length
}

export function pull(game, p) {
  const s = game.state
  countPull(game, p)
  p.hits++
  s.totals[p.team]++
  const bot = s.players.find(q => q.balance)
  if (bot && p.team !== bot.team) {
    // Divide the cumulative count so that fractional pulls are carried over
    // and no rounding error depends on frame rate or input order.
    const hits = Math.floor(s.totals[p.team] / (s.players.length / 2))
    if (hits > bot.hits) countPull(game, bot)
    s.totals[bot.team] += hits - bot.hits
    bot.hits = hits
  }
  const target = Math.max(-1, Math.min(1, (s.totals.right - s.totals.left) / LEAD))
  if (target !== game.target) Object.assign(game, {target, from: s.pull, changed: s.elapsed})
}

// Teams share a position, as in Dagestan Octagon. A bot never appears in session data.
export function result(s) {
  const places = [[], [], []], participants = [], dnfIds = []
  for (const p of s.players) {
    if (p.bot) continue
    participants.push(p.id)
    if (p.dnf) dnfIds.push(p.id)
    else places[p.rank - 1].push(p.id)
  }
  return {participants, places, dnfIds}
}
