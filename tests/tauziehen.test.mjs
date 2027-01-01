import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {createGame} from '../app/games/tauziehen/index.mjs'
import {COUNTDOWN, GRACE, LEAD, COOLDOWN, drawTeams, startRound, advance, connection, tap, result} from '../app/games/tauziehen/rules.mjs'
import {PartySeries} from '../app/series.mjs'

const roster = n => Array.from({length: n}, (_, i) => ({id: 'p' + i, name: 'Spieler ' + i, avatar: i}))
const fixed = () => .99
const start = n => startRound(drawTeams(roster(n), fixed), 1, 0)
const ids = players => players.map(p => p.id)

test('individual expression counts accepted pulls in the last active second', () => {
  const game = start(3)
  const [a,b,c,bot] = game.state.players
  assert(!tap(game, a.id, COUNTDOWN - 1))
  for (let i=0;i<9;i++) {
    const now = COUNTDOWN+i*100
    assert(tap(game,a.id,now))
    assert(!tap(game,a.id,now+1))
    if (i<3) assert(tap(game,c.id,now+2))
  }
  assert.deepEqual([a.pace,b.pace??0,c.pace,bot.pace],[9,0,3,6])
  connection(game,b.id,false,COUNTDOWN+900)
  advance(game,COUNTDOWN+5000)
  assert.equal(a.pace,9)
  connection(game,b.id,true,COUNTDOWN+5000)
  advance(game,COUNTDOWN+5100)
  assert.equal(a.pace,8)
  advance(game,COUNTDOWN+5900)
  assert.deepEqual([a.pace,c.pace,bot.pace],[0,0,0])
  assert.equal(a.hits,9)
})

test('2–12 seats, balanced draw with an extra bot only for odd counts', () => {
  for (let n = 2; n <= 12; n++) {
    const people = roster(n)
    const rows = drawTeams(people, fixed)
    assert.equal(rows.filter(p => p.bot).length, n % 2)
    assert.equal(rows.filter(p => p.team === 'left').length, Math.ceil(n / 2))
    assert.equal(rows.filter(p => p.team === 'right').length, Math.ceil(n / 2))
    assert.deepEqual(ids(rows.filter(p => !p.bot)), ids(people))
    assert.equal(new Set(rows.map(p => p.avatar)).size, rows.length)
    assert.deepEqual(people, roster(n))
    assert.notDeepEqual(drawTeams(people, () => 0), rows)
  }
})

test('bot exactly averages opposing pulls, carrying fractions even after a pause', () => {
  const game = start(3), s = game.state
  const [a, b, c, bot] = s.players
  assert.equal(b.team, bot.team)
  assert(!tap(game, bot.id, COUNTDOWN))
  for (let i = 0; i < 6; i++) {
    const now = COUNTDOWN + i * 100
    if (i < 4) assert(tap(game, a.id, now))
    assert(tap(game, b.id, now))
    assert(tap(game, c.id, now))
    assert.equal(bot.hits, Math.floor((a.hits + c.hits) / 2))
  }
  assert.deepEqual(s.players.map(p => p.hits), [4, 6, 6, 5])
  assert.deepEqual(s.totals, {left: 11, right: 10})
  tap(game, a.id, COUNTDOWN + 600)
  advance(game, 999999)
  assert.equal(s.phase, 'running')
  assert.equal(s.pull, 0)
  assert.equal(bot.hits, 5)
  tap(game, c.id, 1000000)
  assert.equal(bot.hits, 6)
})

test('one press at a time after the countdown, smooth pull and a save at the line', () => {
  const game = start(2), s = game.state
  const [right, left] = s.players
  assert(!tap(game, right.id, COUNTDOWN - 1))
  assert(!tap(game, 'viewer', COUNTDOWN))
  assert(tap(game, right.id, COUNTDOWN))
  for (let i = 0; i < 100; i++) assert(!tap(game, right.id, COUNTDOWN))
  assert(!tap(game, right.id, COUNTDOWN + COOLDOWN - 1))
  assert.equal(s.pull > 0 && s.pull < 1 / LEAD, true)
  for (let i = 1; i < LEAD; i++) assert(tap(game, right.id, COUNTDOWN + i * COOLDOWN))
  assert(s.pull > 0 && s.pull < 1)
  assert(tap(game, left.id, COUNTDOWN + LEAD * COOLDOWN))
  advance(game, 900000)
  assert.equal(s.phase, 'running')
  assert.equal(s.pull, (LEAD - 1) / LEAD)
  assert(tap(game, right.id, 900000))
  advance(game, 901000)
  assert.equal(s.phase, 'finished')
  assert.equal(s.winner, 'right')
  assert.equal(s.pull, 1)
  assert(!tap(game, left.id, 902000))
  assert.deepEqual(result(s).places, [[right.id], [left.id], []])
})

test('freeze countdown and rope during a reconnect, then forfeit only after grace', () => {
  const game = start(4), s = game.state
  connection(game, 'p1', false, 500)
  assert(!tap(game, 'p2', 7000))
  connection(game, 'p1', true, 8500)
  assert.equal(s.countdown, COUNTDOWN - 500)
  assert(tap(game, 'p1', COUNTDOWN + 8000))
  connection(game, 'p0', false, COUNTDOWN + 8050)
  const pull = s.pull
  assert(pull < 0 && pull > -1 / LEAD)
  advance(game, COUNTDOWN + 8050 + GRACE - 1)
  assert.equal(s.reconnect, 1)
  assert.equal(s.pull, pull)
  assert.equal(s.elapsed, 50)
  advance(game, COUNTDOWN + 8050 + GRACE)
  assert(s.forfeit && !s.paused)
  assert.equal(s.winner, 'left')
  assert.deepEqual(result(s), {participants: ids(s.players), places: [['p1', 'p3'], ['p2'], []], dnfIds: ['p0']})
})

test('simultaneous disconnects on both sides tie, missing seats get no points', () => {
  const game = start(4)
  for (const id of ['p0', 'p1']) connection(game, id, false, 4000)
  advance(game, 4000 + GRACE)
  assert.equal(game.state.winner, null)
  assert.deepEqual(result(game.state).places, [['p2', 'p3'], [], []])
})

test('a substitute takes over the exact seat even when the last human on a side leaves', () => {
  for (const size of [2, 3, 4, 11, 12]) {
    for (const side of ['left', 'right']) {
      const game = startRound(drawTeams(roster(size), fixed), 1, 0, fixed)
      const s = game.state
      const departing = s.players.filter(p => p.team === side && !p.bot)
      const remaining = s.players.filter(p => p.team !== side && !p.bot)
      const now = COUNTDOWN + 5000
      for (const p of departing) assert(tap(game, p.id, now))
      advance(game, now + 100)
      const before = s.pull
      for (const p of departing) {
        connection(game, p.id, false, now + 100, true)
        assert(p.dnf && !p.online && p.replacement.bot)
        assert.equal(p.replacement.team, side)
        assert.equal(p.replacement.hits, 0)
        assert.equal(s.phase, 'running')
        assert(!s.paused && !s.forfeit)
        assert.equal(s.pull, before)
        connection(game, p.id, true, now + 100)
        assert(!tap(game, p.id, now + 100))
      }
      assert.equal(game.bots.length, departing.length)
      advance(game, now + 20000)
      assert.equal(s.winner, side)
      assert(!s.forfeit)
      assert(departing.every(p => p.hits === 1 && p.replacement.hits > 0 && p.rank === null))
      assert.deepEqual(result(s), {participants: ids(roster(size)), dnfIds: ids(departing),
        places: [[], ids(remaining), []]})
    }
  }
})

test('quitting clears only that reconnect timer and does not affect a later forfeit', () => {
  const game = start(4), s = game.state
  connection(game, 'p0', false, 500)
  connection(game, 'p1', false, 800)
  connection(game, 'p0', false, 900, true)
  assert(s.paused)
  assert.equal(s.reconnect, GRACE - 100)
  advance(game, 800 + GRACE)
  assert(s.forfeit)
  assert.equal(s.winner, 'right')
  assert.deepEqual(result(s).dnfIds, ['p0', 'p1'])
  assert.equal(s.players[0].replacement.hits, 0)
})

class Socket extends EventEmitter {
  readyState = 1
  bufferedAmount = 0
  send(raw) {
    const msg = JSON.parse(raw)
    this[msg.type] = msg.state ?? msg
  }
  input(msg) { this.emit('message', Buffer.from(JSON.stringify(msg))) }
  press(seq, round = 1) { this.input({type: 'tap', round, seq}) }
  close(code) {
    this.code = code
    this.readyState = 3
    this.emit('close')
  }
}

function setup(t, count, opts = {}) {
  const people = roster(13), time = {now: 0}, results = [], pauses = [], starts = []
  const room = createGame({host: people[0], clock: () => time.now, random: fixed,
    onStart: (...args) => starts.push(args), onResult: r => results.push(r), onPause: p => pauses.push(p), ...opts})
  t.after(() => room.close())
  function join(i) {
    const ws = new Socket()
    room.connect(ws, people[i])
    return ws
  }
  const sockets = people.slice(0, count).map((_, i) => join(i))
  return {room, people, time, results, pauses, starts, join, sockets, host: sockets[0]}
}

test('only seated players can choose their own head in the lobby and keep it across rounds', t => {
  const {host, sockets, room, people, join, time} = setup(t, 2)
  const viewer = new Socket()
  room.watch(viewer, people[2])
  const choose = (ws, index, round = 0) => ws.input({type: 'portrait', index, round, id: 'p0'})
  const figures = () => viewer.state.players.filter(p => !p.bot).map(p => p.figure ?? 0)
  choose(sockets[1], 12)
  assert.deepEqual(figures(), [0, 12])
  choose(viewer, 3)
  choose(sockets[1], 1, 1)
  for (const index of [-1, 13, 1.5, '2', null, {}]) choose(sockets[1], index)
  room.updateUser({...people[1], avatarUrl: '/private', name: 'Test'})
  assert(!JSON.stringify(viewer.state).includes('/private'))
  assert.deepEqual(figures(), [0, 12])
  host.input({type: 'start', round: 0})
  choose(sockets[1], 0, 1)
  sockets[1].close()
  const guest = join(1)
  assert.deepEqual(figures(), [0, 12])
  assert.deepEqual(guest.state.players, host.state.players)
  for (let seq = 1; seq <= LEAD; seq++) {
    time.now = COUNTDOWN + seq * 100
    host.press(seq)
  }
  time.now += 160
  host.press(LEAD + 1)
  host.input({type: 'lobby', round: 1})
  assert.deepEqual(figures(), [0, 12])
  choose(guest, 0, 1)
  assert.deepEqual(figures(), [0, 0])
})

test('host, ready gate, reconnect after a stale start request, players and viewers', t => {
  const requests = []
  const {room, people, join, sockets, starts} = setup(t, 1, {beforeStart: (ws, go) => requests.push(go)})
  const start = {type: 'start', round: 0}
  sockets[0].input(start)
  requests.shift()()
  assert(sockets[0].error)
  const guest = join(1), viewer = new Socket()
  room.watch(viewer, people[2])
  guest.input(start)
  viewer.input(start)
  assert.equal(requests.length, 0)
  sockets[0].input(start)
  const host = join(0)
  requests.shift()()
  assert.equal(starts.length, 0)
  host.input(start)
  assert.equal(host.state.phase, 'lobby')
  const go = requests.shift()
  go()
  go()
  assert.deepEqual(starts, [[['p0', 'p1'], COUNTDOWN]])
  assert.equal(viewer.state.phase, 'running')
  const late = join(3)
  assert(viewer.welcome.watch && late.welcome.watch && !guest.welcome.watch)
  assert.equal(room.status().count, 2)
  assert.deepEqual(room.status().playerIds, ['p0', 'p1'])
  room.close()
  for (const ws of [host, guest, viewer, late]) assert.equal(ws.code, 4001)
})

test('12 seats, bot replaced, thirteenth watches, renamed players keep their teams', t => {
  const {host, room, people, join, sockets, time, results} = setup(t, 11)
  assert.equal(room.status().count, 11)
  assert(host.state.players.some(p => p.bot))
  const last = join(11)
  assert(!last.welcome.watch)
  assert(!host.state.players.some(p => p.bot))
  const viewer = join(12)
  assert(viewer.welcome.watch)
  const preview = host.state.players.map(p => p.team)
  room.updateUser({...people[11], name: 'Neu'})
  host.input({type: 'start', round: 0})
  assert.equal(host.state.players.length, 12)
  assert.equal(host.state.players[11].name, 'Neu')
  assert.deepEqual(host.state.players.map(p => p.team), preview)
  const left = host.state.players.filter(p => p.team === 'left')
  const clients = [...sockets, last]
  for (let seq = 0; seq < LEAD / left.length; seq++) {
    time.now = COUNTDOWN + seq * 100
    viewer.press(seq)
    for (const p of left) clients[p.avatar].press(seq)
  }
  time.now += 500
  host.press(0)
  assert.equal(viewer.state.pull, -1)
  assert.equal(host.state.totals.right, 0)
  assert.deepEqual(results[0].places[0], ids(left))
  assert.equal(results[0].places[1].length, 6)
  assert.deepEqual(host.state.report.awards, [])
})

test('a late host can return after a forfeit, then reopen setup', t => {
  const {host, join, time, results, pauses} = setup(t, 2)
  host.input({type: 'start', round: 0})
  time.now = COUNTDOWN + 500
  host.close()
  time.now += GRACE + 1
  const returned = join(0)
  assert.deepEqual(pauses, [true, false])
  assert.deepEqual(results[0].dnfIds, ['p0'])
  assert.equal(returned.state.phase, 'finished')
  returned.input({type: 'lobby', round: 1})
  assert.equal(returned.state.phase, 'lobby')
  assert(returned.state.players.every(p => p.online && !p.dnf))
})

test('bad packets, replay and burst protection, reconnect, explicit leave, rematch and abort', t => {
  const {host, room, join, time, results, sockets, pauses, people} = setup(t, 2)
  host.input({type: 'start', round: 0})
  host.press(0)
  time.now = COUNTDOWN
  for (const msg of [null, [], {}, {type: 'tap'}, {type: 'tap', round: 1, seq: 1.1},
    {type: 'tap', round: 1, seq: '1'}, {type: 'tap', round: 1, seq: 5, extra: 'x'.repeat(512)}]) host.input(msg)
  host.emit('message', Buffer.from('{'))
  host.press(0)
  host.press(1, 2)
  host.press(1)
  for (let i = 2; i < 30; i++) host.press(i)
  time.now += 100
  host.press(29)
  sockets[1].close()
  assert.equal(host.state.players[0].hits, 1)
  assert.equal(host.state.reconnect, GRACE)
  time.now += 1000
  host.press(30)
  const guest = join(1)
  assert.equal(guest.state.players[0].hits, 1)
  assert.deepEqual(pauses, [true, false])
  sockets[1].press(1)
  guest.press(1)
  room.leave(people[1])
  assert.equal(host.state.players[1].hits, 1)
  assert.equal(host.state.phase, 'running')
  assert(!host.state.paused)
  assert.deepEqual(room.status().playerIds, ['p0'])
  assert.equal(guest.code, 4004)
  assert(join(1).welcome.watch)
  assert.equal(results.length, 0)
  for (let seq = 31; seq < 65; seq++) {
    time.now += COOLDOWN
    host.press(seq)
  }
  assert(!host.state.forfeit)
  assert.equal(host.state.players[1].hits, 1)
  assert(host.state.players[1].replacement.hits > 0)
  assert.deepEqual(results[0].places, [['p0'], [], []])
  assert.deepEqual(results[0].dnfIds, ['p1'])
  host.input({type: 'start', round: 1})
  assert.equal(host.state.phase, 'finished')
  host.input({type: 'lobby', round: 1})
  assert.equal(host.state.phase, 'lobby')
  assert.deepEqual(ids(host.state.players), ['p0'])
  join(2)
  host.input({type: 'start', round: 1})
  time.now += COUNTDOWN
  host.press(100, 1)
  host.press(0, 2)
  room.updateUser(people[0])
  assert.equal(host.state.players[0].hits, 1)
  room.close()
  assert.equal(results.length, 1)
})

test('a reconnect preserves the last sequence and rejects pulls queued before the pause', t => {
  const {host, join, sockets, time, room, people, results} = setup(t, 3)
  host.input({type: 'start', round: 0})
  const epoch = host.state.epoch ?? 0
  for (let seq = 1; seq <= 34; seq++) {
    time.now = COUNTDOWN + seq * 100
    host.input({type: 'tap', round: 1, seq, epoch})
  }
  time.now += 200
  host.close()
  assert.equal(sockets[1].state.pull, 17 / 18)
  time.now += GRACE - 1
  const back = join(0)
  const fresh = back.state.epoch
  back.input({type: 'tap', round: 1, seq: 34, epoch: fresh})
  sockets[2].input({type: 'tap', round: 1, seq: 1, epoch})
  room.updateUser(people[1])
  assert.deepEqual(back.state.players.map(p => p.hits), [34, 0, 0, 17])
  assert.equal(back.welcome.lastSeq, 34)
  assert.notEqual(fresh, epoch)
  back.input({type: 'tap', round: 1, seq: 35, epoch: fresh})
  time.now += 160
  back.press(36)
  assert.equal(results.length, 1)
  assert.deepEqual(results[0].places, [['p0', 'p2'], ['p1'], []])
  back.input({type: 'lobby', round: 1})
  back.input({type: 'start', round: 1})
  time.now += COUNTDOWN
  back.input({type: 'tap', round: 2, seq: 1, epoch: 0})
  room.updateUser(people[1])
  assert.equal(back.state.players[0].hits, 1)
})

test('a guest at or after the grace deadline can only watch the settled result', t => {
  for (const delta of [-1, 0, 1]) {
    const {host, join, sockets, time, results} = setup(t, 3)
    host.input({type: 'start', round: 0})
    time.now = COUNTDOWN
    sockets[1].close()
    time.now += GRACE + delta
    const guest = join(1)
    assert.equal(guest.welcome.watch, delta >= 0)
    assert.equal(results.length, Number(delta >= 0))
    if (delta >= 0) assert.deepEqual(results[0].dnfIds, ['p1'])
    else assert(!guest.state.paused)
  }
})

test('backpressure may drop intermediate frames but never the final state for late viewers', t => {
  const {host, join, time} = setup(t, 2)
  host.input({type: 'start', round: 0})
  const late = join(2)
  late.bufferedAmount = 65536
  for (let seq = 1; seq <= LEAD; seq++) {
    time.now = COUNTDOWN + seq * 100
    host.press(seq)
  }
  time.now += 160
  host.press(LEAD + 1)
  assert.equal(late.state.phase, 'finished')
  assert.deepEqual(late.state, host.state)
})

test('the rope lands at 160 active milliseconds even when the next tick arrives late', () => {
  for (const delta of [159, 160, 161, 500]) {
    const game = start(2)
    let now = COUNTDOWN
    for (let i = 0; i < LEAD; i++) tap(game, 'p0', now += 100)
    connection(game, 'p1', false, now + 50)
    connection(game, 'p1', true, now + 5050)
    assert.equal(tap(game, 'p1', now + 5000 + delta), delta < 160)
    advance(game, now + 6000)
    if (delta < 160) assert.equal(game.state.phase, 'running')
    else assert.equal(game.state.elapsed, now - COUNTDOWN + 160)
  }
})

test('party departure between ticks respects the instant the knot reaches the post', t => {
  for (const delay of [159, 160, 161]) {
    const {host, room, time, people, results} = setup(t, 2, {session: true})
    host.input({type: 'start', round: 0})
    for (let seq = 1; seq <= LEAD; seq++) {
      time.now = COUNTDOWN + seq * 100
      host.press(seq)
    }
    time.now += delay
    // The party layer checks this phase before adding a player to its DNF list.
    room.beforeLeave?.()
    assert.equal(room.status().phase, delay < 160 ? 'running' : 'finished')
    room.leave(people[0])
    if (delay < 160) assert.equal(results.length, 0)
    else {
      assert.equal(results.length, 1)
      assert.deepEqual(results[0].places, [['p0'], ['p1'], []])
      assert.deepEqual(results[0].dnfIds, [])
    }
  }
})

test('two session rounds, one result each, bot excluded, double only on second priority', async t => {
  const series = new PartySeries(['tauziehen', 'tauziehen'], new Set(['tauziehen']), 'p0')
  const humans = roster(3)
  for (const p of humans) series.choose(p, 1)
  for (let i = 0; i < 2; i++) {
    series.start(new Set(ids(humans)))
    const {host, room, time, results, sockets, starts} = setup(t, 3, {session: true})
    host.input({type: 'start', round: 0})
    assert.deepEqual(starts[0][0], ids(humans))
    for (let n = 0; n < LEAD * 2; n++) {
      time.now = COUNTDOWN + n * 100
      host.press(n)
    }
    time.now += 1000
    await delay(65)
    assert.equal(host.state.pull, 1)
    assert.equal(host.state.report.awards[0].points, 0)
    assert.equal(host.state.report.awards[0].id, 'p0')
    assert(room.presentationDone instanceof Promise)
    host.press(100)
    host.input({type: 'lobby', round: 1})
    sockets[1].close()
    assert.equal(host.state.phase, 'finished')
    assert.equal(results.length, 1)
    assert.deepEqual(results[0].places, [['p0', 'p2'], ['p1'], []])
    assert.deepEqual(results[0].participants, ids(humans))
    assert(series.finish(results[0]))
    assert.deepEqual(series.history[i].awards.map(a => a.points), i ? [10, 10, 6] : [5, 5, 3])
    series.settle()
    room.close()
  }
  assert.equal(series.phase, 'done')
})
