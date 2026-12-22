import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/tauziehen/index.mjs'
import {CAPACITY, COUNTDOWN, GRACE, LEAD, drawTeams, startRound, advance, connection, tap, result} from '../app/games/tauziehen/rules.mjs'

const user = i => ({id: 'p' + i, name: 'Spieler ' + i, avatar: i})
const fixed = () => .99
const manual = rows => rows.filter(p => p.bot && !p.balance)

test('filling the room spreads people evenly across both teams', () => {
  for (let people = 1; people < CAPACITY; people++) {
    const roster = Array.from({length: people}, (_, i) => user(i))
    for (let n = 1; n <= CAPACITY - people; n++) {
      const rows = drawTeams(roster, () => .41, n)
      const left = rows.filter(p => !p.bot && p.team === 'left').length
      assert(Math.abs(left - (people - left)) <= 1)
      assert.equal(rows.filter(p => p.balance).length, (people + n) % 2)
      assert.equal(rows.filter(p => p.team === 'left').length, rows.length / 2)
    }
  }
})

class Socket extends EventEmitter {
  readyState = 1
  bufferedAmount = 0
  send(raw) {
    const msg = JSON.parse(raw)
    if (msg.type === 'state') this.state = msg.state
    if (msg.type === 'welcome') this.watch = msg.watch
  }
  input(type, values = {}) {
    this.emit('message', Buffer.from(JSON.stringify({type, round: this.state.round, ...values})))
  }
  close() {
    this.readyState = 3
    this.emit('close')
  }
}

function setup(t, session = false, options = {}) {
  const time = {now: 0}, results = [], starts = []
  const room = createGame({host: user(0), session, clock: () => time.now, random: fixed,
    onStart: ids => starts.push(ids), onResult: value => results.push(value), ...options})
  t.after(() => room.close())
  function join(i) {
    const ws = new Socket()
    room.connect(ws, user(i))
    return ws
  }
  return {room, host: join(0), join, results, starts, time}
}

test('only the host can edit bots between rounds, slots always go to people first', t => {
  const {room, host, join} = setup(t)
  assert.equal(room.status().needsBot, true)
  for (const action of ['remove', 'invalid', ['fill'], {}, null, 2]) host.input('bot', {action})
  host.input('bot', {action: 'add', round: 1})
  assert.equal(host.state.players.length, 1)
  host.input('bot', {action: 'add'})
  assert.equal(room.status().needsBot, false)
  assert.equal(room.status().count, 1)
  assert.equal(manual(host.state.players).length, 1)
  host.input('bot', {action: 'remove'})
  assert.equal(room.status().needsBot, true)
  host.input('bot', {action: 'fill'})
  host.input('bot', {action: 'add'})
  assert.equal(manual(host.state.players).length, CAPACITY - 1)
  assert.equal(new Set(host.state.players.map(p => p.avatar)).size, CAPACITY)
  const guest = join(1)
  guest.input('bot', {action: 'remove'})
  assert.equal(manual(host.state.players).length, CAPACITY - 2)
  host.input('bot', {action: 'remove'})
  assert.equal(host.state.players.filter(p => p.balance).length, 1)
  assert.equal(manual(host.state.players).length, CAPACITY - 3)
  for (let i = 2; i < CAPACITY; i++) assert(!join(i).watch)
  assert(join(CAPACITY).watch)
  assert(!host.state.players.some(p => p.bot))
  assert.equal(room.status().playerIds.length, CAPACITY)
})

test('adding or removing bots never reshuffles the human players', t => {
  let rolls = 0
  const {host, join} = setup(t, false, {random: () => (++rolls % 2) * .99})
  join(1)
  join(2)
  const people = () => host.state.players.filter(p => !p.bot).map(p => [p.id, p.team])
  const before = people()
  for (const action of ['add', 'fill', 'remove']) {
    host.input('bot', {action})
    assert.deepEqual(people(), before)
  }
})

test('a solo player can beat the bot and lose the rematch without reporting practice scores', t => {
  let votes = 0
  const {room, host, results, starts, time} = setup(t, false, {
    beforeStart: () => assert.fail('solo practice must not open a dashboard round'),
    beforePractice: (_, start) => { votes++; start() },
  })
  host.input('bot', {action: 'add'})
  host.input('start')
  host.input('bot', {action: 'fill'})
  for (let seq = 0; seq < LEAD + 8; seq++) {
    time.now = COUNTDOWN + seq * 50
    host.input('tap', {seq})
  }
  assert.equal(host.state.phase, 'finished')
  assert.equal(host.state.players.length, 2)
  assert(manual(host.state.players)[0].hits > 0)
  assert.deepEqual(result(host.state), {participants: ['p0'], places: [['p0'], [], []], dnfIds: []})
  host.input('lobby')
  assert.equal(manual(host.state.players).length, 1)
  host.input('start')
  time.now += COUNTDOWN + 9000
  host.input('tap', {seq: 0})
  host.input('tap', {seq: 1})
  assert.equal(votes, 2)
  assert.deepEqual(results, [])
  assert.equal(manual(host.state.players)[0].hits, LEAD)
  assert.deepEqual(starts, [])
  assert.deepEqual(result(host.state), {participants: ['p0'], places: [[], ['p0'], []], dnfIds: []})
  assert.deepEqual(room.status().playerIds, ['p0'])
})

test('a session bot waits through the countdown and reconnect and never enters session data', t => {
  const {time, host, join, results} = setup(t, true)
  host.input('bot', {action: 'add'})
  host.input('start')
  time.now = COUNTDOWN
  host.close()
  time.now += GRACE - 1
  const returned = join(0)
  assert.equal(manual(returned.state.players)[0].hits, 0)
  assert.equal(returned.state.elapsed, 0)
  time.now += 1200
  const spectator = join(1)
  assert(spectator.watch)
  assert(manual(spectator.state.players)[0].hits > 0)
  returned.close()
  assert(spectator.state.paused)
  time.now += GRACE + 1
  const late = join(0)
  late.input('lobby')
  assert.equal(late.state.phase, 'finished')
  assert(late.state.forfeit)
  assert.deepEqual(results, [{participants: ['p0'], places: [[], [], []], dnfIds: ['p0']}])
})

test('automatic balancing counts manual pulls too and is independent of ticker cadence', () => {
  const rows = drawTeams([user(0)], fixed, 2)
  const make = () => startRound(rows, 1, 0, fixed)
  const game = make(), slow = make()
  const [human, bot, ally, balance] = game.state.players
  assert.equal(human.team, ally.team)
  assert.equal(bot.team, balance.team)
  assert(balance.balance)
  assert(!tap(game, bot.id, COUNTDOWN))
  for (let i = 0; i < 80; i++) {
    const time = COUNTDOWN + i * 75
    if (i % 5 === 0) {
      assert(tap(game, human.id, time))
      assert(tap(slow, human.id, time))
    }
    advance(game, time)
    assert.equal(balance.hits, Math.floor((human.hits + ally.hits) / 2))
  }
  advance(slow, COUNTDOWN + 79 * 75)
  assert.deepEqual(game.state, slow.state)
  assert(bot.hits && ally.hits)
  connection(game, human.id, false, COUNTDOWN + 6000, true)
  assert.deepEqual(result(game.state).participants, [human.id])
})
