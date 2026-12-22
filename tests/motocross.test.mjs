import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame, result} from '../app/games/motocross/index.mjs'
import {LENGTH} from '../app/public/motocross/physics.js'

const user = i => ({id: 'p' + i, name: 'Spieler ' + i, avatar: i})
const drive = {type: 'input', gas: true, brake: false, forward: false, back: false}

class Socket extends EventEmitter {
  readyState = 1
  bufferedAmount = 0
  send(raw) {
    const msg = JSON.parse(raw)
    if (msg.type === 'welcome') this.watch = msg.watch
    if (msg.type === 'state') this.state = msg.state
  }
  input(msg) {
    this.emit('message', Buffer.from(JSON.stringify(msg)))
  }
  bot(action, level = 1, id) {
    this.input({type: 'bot', action, level, id})
  }
  close(code) {
    this.code = code
    this.readyState = 3
    this.emit('close')
  }
}

function setup(t, options = {}) {
  let now = 0
  const starts = [], results = []
  t.mock.timers.enable({apis: ['setInterval']})
  const room = createGame({host: user(0), session: true, clock: () => now,
    onStart: (ids, delay) => starts.push({ids, delay}), onResult: r => results.push(r), ...options})
  t.after(() => room.close())
  function join(i) {
    const ws = new Socket()
    room.connect(ws, user(i))
    return ws
  }
  // Drive the real ticker at arbitrary intervals, including simulated network stalls.
  function advance(ms) {
    now += ms
    t.mock.timers.tick(40)
  }
  return {host: join(0), join, room, advance, starts, results}
}

test('Nur der Host konfiguriert die Bots, freie Plätze gehen zuerst an Menschen', t => {
  const {room, host, join} = setup(t)
  const guest = join(1)
  guest.input({type: 'start'})
  guest.bot('fill')
  for (const level of [-1, 3, 1.5, '2', true, null]) host.bot('fill', level)
  host.bot('unknown')
  host.bot('remove')
  assert.equal(room.status().phase, 'lobby')
  assert.equal(host.state.players.length, 2)
  host.bot('add', 0)
  const bot = host.state.players.at(-1)
  assert.equal(bot.bot, 0)
  host.bot('level', 2, bot.id)
  assert.equal(host.state.players.at(-1).bot, 2)
  host.bot('fill', 1)
  host.bot('add', 2)
  assert.equal(new Set(host.state.players.map(p => p.avatar)).size, 12)
  assert.equal(room.status().replaceable, true)
  host.bot('remove', 0, bot.id)
  assert.ok(!host.state.players.some(p => p.id === bot.id))
  host.bot('remove')
  assert.equal(host.state.players.length, 10)
  host.bot('clear')
  assert.equal(host.state.players.length, 2)
  host.bot('fill')
  for (let i = 2; i < 12; i++) assert.equal(join(i).watch, false)
  assert.equal(room.status().replaceable, false)
  assert.equal(join(12).watch, true)
  assert.equal(room.status().playerIds.length, 12)
})

test('Startfreigabe gilt nur für den aktuellen Host, Zuschauer und falsche Eingaben bewegen kein Motorrad', t => {
  let launch
  const {host, join, room, starts, advance} = setup(t, {beforeStart: (_, run) => { launch = run }})
  const guest = join(1)
  host.input({type: 'start'})
  assert.equal(room.status().phase, 'lobby')
  const current = join(0)
  assert.equal(host.code, 4002)
  launch()
  assert.equal(starts.length, 0)
  current.input({type: 'start'})
  launch()
  launch()
  assert.deepEqual(starts, [{ids: ['p0', 'p1'], delay: 3000}])
  assert.equal(room.status().phase, 'running')
  assert.equal(current.state.phase, 'countdown')
  const viewer = join(2)
  assert.equal(viewer.watch, true)
  viewer.input(drive)
  host.input(drive)
  guest.input(drive)
  advance(2900)
  assert.equal(guest.state.players[1].x, 0)
  current.emit('message', Buffer.from('{'))
  for (const msg of [null, {}, {...drive, gas: 1}, {...drive, back: undefined}, {...drive, round: 0},
    {...drive, oversized: 'x'.repeat(513)}]) current.input(msg)
  current.bot('fill')
  advance(500)
  assert.equal(viewer.state.players.length, 2)
  assert.equal(viewer.state.phase, 'running')
  assert.equal(viewer.state.players[0].x, 0)
  assert.equal(guest.state.players[1].x, 0, 'Keine klemmende Taste nach Verbindungsstille')
  current.input({...drive, id: 'p1', tricks: 9999, x: LENGTH, finish: 0})
  advance(300)
  const [a, b] = viewer.state.players
  assert.ok(a.x > 0 && a.x < 5)
  assert.equal(a.tricks, 0)
  assert.equal(b.x, 0)
})

test('Nur saubere Zielzeiten zählen, Trickbonus, geteilte Plätze und Bot-Plätze bleiben erhalten', () => {
  const players = [
    {id: 'a', finish: 62, tricks: 200}, {id: 'b', finish: 60, tricks: 0},
    {id: 'bot', bot: 0, finish: 61, tricks: 200}, {id: 'c', finish: 63, tricks: 0},
    {id: 'd', dnf: true, finish: null, x: 780, tricks: 600},
    {id: 'e', dnf: true, finish: null, x: 900, tricks: 0}
  ]
  assert.deepEqual(result(players), {
    participants: ['a', 'b', 'c', 'd', 'e'], places: [[], ['a', 'b'], [], ['c']], dnfIds: ['d', 'e']
  })
  assert.deepEqual(players.map(p => p.rank), [2, 2, 1, 4, 6, 5])
  assert.equal(players[0].time, 60)
  assert.equal(players[4].time, null)
})

test('Erster Zieleinlauf verkürzt die Restzeit, Abrechnung erfolgt genau einmal ohne Bot-IDs', t => {
  const {host, join, starts, advance, results} = setup(t)
  const guest = join(1)
  host.bot('add', 0)
  host.bot('add', 1)
  host.bot('add', 2)
  host.input({type: 'start'})
  advance(3000)
  while (host.state.elapsed < 100 && !host.state.players[0].finish) {
    host.input(drive)
    advance(500)
  }
  const winner = host.state.players[0]
  assert.equal(winner.x, LENGTH)
  assert.ok(winner.finish > 0)
  assert.ok(host.state.remaining > 0 && host.state.remaining <= 25)
  assert.ok(host.state.players.slice(2).every(p => p.x > LENGTH / 2))
  advance(26000)
  assert.equal(guest.state.phase, 'finished')
  assert.ok(guest.state.report)
  assert.equal(guest.state.players[1].dnf, true)
  assert.equal(guest.state.players[0].finish, winner.finish)
  assert.deepEqual(starts, [{ids: ['p0', 'p1'], delay: 3000}])
  assert.deepEqual(results[0].participants, ['p0', 'p1'])
  assert.deepEqual(results[0].dnfIds, ['p1'])
  assert.deepEqual(results[0].places.flat(), ['p0'])
  assert.equal(results[0].places[guest.state.players[0].rank - 1][0], 'p0')
  host.input({type: 'rematch'})
  host.input({type: 'start'})
  advance(180000)
  assert.equal(host.state.phase, 'finished')
  assert.equal(results.length, 1)
})

test('Reconnect übernimmt den Fahrer, Ausstieg und Zeitlimit ergeben DNF', t => {
  const {host, join, room, advance, results} = setup(t)
  const guest = join(1)
  host.input({type: 'start'})
  advance(3000)
  guest.input(drive)
  advance(400)
  guest.close()
  advance(1000)
  const back = join(1)
  assert.equal(back.watch, false)
  assert.equal(back.state.players[1].online, true)
  assert.ok(back.state.players[1].x > 0)
  room.leave(user(1))
  assert.equal(back.code, 4004)
  assert.equal(host.state.players[1].dnf, true)
  assert.equal(join(1).watch, true)
  advance(118600)
  assert.equal(host.state.elapsed, 120)
  assert.equal(host.state.phase, 'finished')
  assert.deepEqual(results, [{participants: ['p0', 'p1'], places: [], dnfIds: ['p0', 'p1']}])
})

test('Solo auch ohne Bot, Revanche nur über die Lobby, Abbruch beendet alle Sockets', t => {
  let votes = 0
  const {host, room, join, advance, starts, results} = setup(t, {
    session: false, beforePractice: (_, run) => { votes++; run() },
    beforeStart: () => assert.fail('Einzeltraining wird nicht ans Dashboard gemeldet')
  })
  host.input({type: 'start'})
  advance(123000)
  assert.equal(host.state.phase, 'finished')
  host.input({type: 'start'})
  assert.equal(host.state.round, 1)
  host.input({type: 'rematch'})
  assert.equal(host.state.phase, 'lobby')
  host.bot('add', 2)
  host.input({type: 'start'})
  assert.equal(host.state.round, 2)
  assert.equal(votes, 2)
  const watch = join(2)
  room.close()
  advance(200000)
  assert.equal(watch.code, 4001)
  assert.equal(host.code, 4001)
  assert.deepEqual(starts, [])
  assert.deepEqual(results, [])
})
