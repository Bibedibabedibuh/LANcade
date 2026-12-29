import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {Dashboard} from '../app/dashboard.mjs'
import {partyClients} from './party-clients.mjs'
import readyPlayers from './ready-players.cjs'
import {PartySeries} from '../app/series.mjs'
import {COUNTDOWN, LEAD, drawTeams, startRound, advance, connection, tap, result} from '../app/games/tauziehen/rules.mjs'

const game = 'tauziehen'
const list = [game, game]

test('LANdash keeps both team winners after reconnect, without AUTO or a Cup grant', async () => {
  const people = [1, 2, 3].map(i => ({id: randomUUID(), name: 'Test ' + i,
    dashboardProfile: {profileId: String(i).repeat(32)}}))
  const ids = people.map(p => p.id)
  let now = 0, body
  const api = new Dashboard({clock: () => now, store: {load() {}, save() {}}, request: async data => {
    body = data
    return {sessionId: data.sessionId, storedRevision: data.revision, result: 'accepted'}
  }})
  api.schedule = () => {}
  api.data.event = {connectionId: 'test'}
  const report = api.begin([game], people)
  const duel = startRound(drawTeams(people, () => .99), 1, now)
  report.start(0, COUNTDOWN, ids)
  now += COUNTDOWN
  for (let i = 0; i < 34; i++) tap(duel, ids[0], now += 100)
  connection(duel, ids[0], false, now)
  report.pause(true)
  connection(duel, ids[0], true, now += 8000)
  report.pause(false)
  tap(duel, ids[0], now += 100)
  advance(duel, now += 160)
  report.finish(result(duel.state))
  await api.flush()
  const [round] = body.rounds
  assert.equal(body.grantId, null)
  assert.equal(round.gameId, game)
  assert.equal(round.durationSeconds, 4)
  assert.deepEqual(round.participantIds, ids)
  assert.deepEqual(round.awards.map(a => [a.playerId, a.place, a.awardedPoints]),
    [[ids[0], 1, 5], [ids[1], 2, 3], [ids[2], 1, 5]])
})

test('a session duel continues after the leader quits and only the remaining player scores', async t => {
  const {join, until} = await partyClients(t)
  const host = await join('Host', 0), guest = await join('Lena', 1)
  const series = () => guest.party.state.series
  const room = () => guest.party.state.active[game]
  host.party.series('create', {list})
  await until(() => series()?.phase === 'pick' && host.party.state.series?.phase === 'pick')
  for (const client of [host, guest]) client.party.series('pick', {priority: 1})
  await until(() => host.party.state.series.players.length === 2)
  host.party.series('start')
  await until(() => room()?.phase === 'lobby')
  const lead = host.connect(game), peer = guest.connect(game)
  const state = () => peer.state?.state
  await readyPlayers(game, [host, guest], until)
  lead.send({type: 'start', round: 0})
  await until(() => state()?.phase === 'running')
  host.party.send({type: 'leave', game})
  await until(() => state().hostId === guest.party.me.id && state().players.some(p => p.dnf))
  assert.equal(state().phase, 'running')
  assert(!state().paused)
  await until(() => state().phase === 'finished')
  assert(!state().forfeit)
  assert.equal(state().players.find(p => p.dnf).replacement.hits, LEAD)
  await until(() => series().phase === 'break')
  const {results, awards} = series().history[0]
  assert.equal(results.length, 2)
  const quit = results.find(p => p.id === host.party.me.id)
  assert.equal(quit.status, 'quit')
  assert.equal(quit.points, 0)
  assert.deepEqual(awards, [{id: guest.party.me.id, points: 3, place: 2, bonus: false}])
})

test('a solo session opens both Tauziehen rooms and requires a fresh host vote for each', async t => {
  const {join, until, blocked} = await partyClients(t)
  const host = await join('Host', 0), party = host.party
  const series = () => party.state.series
  const room = () => party.state.active[game]
  party.series('create', {list})
  await until(() => series()?.phase === 'pick')
  party.series('pick', {priority: 1})
  await until(() => series().players[0]?.priority === 1)

  for (const index of [0, 1]) {
    party.series('start')
    await until(() => room()?.phase === 'lobby')
    const peer = host.connect(game)
    const state = () => peer.state?.state
    await until(() => state()?.session && room().ready?.players.length === 1)
    assert.equal(series().round, index)
    assert.equal(series().players[0].priority, 1)
    assert.equal(room().needsBot, true)
    const round = state().round
    peer.send({type: 'bot', action: 'add', round})
    await until(() => !room().needsBot && state().players.some(p => p.bot && !p.balance))
    assert.deepEqual(room().ready.players.map(p => p.id), [party.me.id])
    const start = () => peer.send({type: 'start', round})
    await blocked(party, start)
    await readyPlayers(game, [host], until)
    start()
    await until(() => room().phase === 'running')
    assert.equal(room().ready, null)
    party.series('skip')
    await until(() => !room())
    assert.equal(series().phase, index ? 'done' : 'break')
    assert.equal(series().history[index].skipped, true)
    assert.equal(series().players[0].points, 0)
  }
})

// Use the game clock to score both full rounds without waiting for two ceremonies.
test('a bot win gives the solo runner-up 3 points and 6 only on the chosen repeat', () => {
  const host = {id: 'host', name: 'Host', avatar: 0}
  const series = new PartySeries(list, new Set([game]), host.id)
  series.choose(host, 1)
  const random = () => .5
  for (const index of [0, 1]) {
    series.start([host.id])
    const match = startRound(drawTeams([host], random, 1), 1, 0, random)
    advance(match, COUNTDOWN + 9000)
    assert.equal(match.state.phase, 'finished')
    const score = result(match.state)
    assert.deepEqual(score.participants, [host.id])
    assert.ok(series.finish(score))
    series.settle()
    assert.deepEqual(series.history[index].awards, [
      {id: host.id, place: 2, points: index ? 6 : 3, bonus: index === 1},
    ])
  }
  assert.equal(series.players.get(host.id).points, 9)
})
