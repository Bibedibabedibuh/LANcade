import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { existsSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import { createGame as kickring } from '../app/games/kickring/index.mjs'
import { Match } from '../app/public/kickring/game.js'
import { createGame as dagebaem, fightResult } from '../app/games/dagebaem/index.mjs'
import { createGame as jetoni } from '../app/games/jetoni/index.mjs'

// Use the same message surface as an authenticated game socket. Identity
// always arrives from the room, never from a browser-supplied result.
function setup(t, createGame, session = true, callbacks = {}) {
  const host = {id: 'host-id', name: 'Anne', host: true}
  const results = []
  const game = createGame({host, session, onResult: result => results.push(result), ...callbacks})
  t.after(() => game.close())
  function join(id, name) {
    const ws = new EventEmitter()
    ws.readyState = 1
    ws.bufferedAmount = 0
    ws.send = data => {
      ws.view = JSON.parse(data)
      if (ws.view.ack != null) ws.lastAck = ws.view
    }
    ws.close = code => {
      ws.readyState = 3
      ws.emit('close', code)
    }
    ws.command = data => ws.emit('message', Buffer.from(JSON.stringify(data)))
    game.connect(ws, id ? {id, name} : host)
    return ws
  }
  return {game, results, join, host: join()}
}

async function until(predicate) {
  const deadline = Date.now() + 7000
  while (!predicate()) {
    if (Date.now() > deadline) assert.fail('Timed out waiting for game state')
    await wait(10)
  }
}

for (const [points, places] of [
  [[2,2,1,-1], [['host-id','guest-id'], [], ['third-id']]],
  [[1,3,2,4], [[], ['guest-id'], ['third-id']]],
  [[1,2,2,2], [['guest-id','third-id'], [], []]],
]) {
  test('Kickring maps the final score to lobby IDs: ' + points.join('/'), async t => {
    // Let the real clock expiration path run, starting on its last tick.
    const update = Match.prototype.update
    t.mock.method(Match.prototype, 'update', function (...args) {
      this.teams.forEach((team,i) => { team.pts = points[i] })
      this.delay = this.time = 0
      update.apply(this, args)
    })
    const {game, results, join, host} = setup(t, kickring)
    const guest = join('guest-id', 'Bruno')
    join('third-id', 'Claudia')
    guest.command({type:'result', places:[['guest-id']]})
    guest.command({type:'start'})
    assert.equal(game.status().phase, 'lobby')
    assert.equal(results.length, 0)
    // Even identical display names and a reconnected controller cannot
    // change the underlying owners of the human teams.
    guest.command({name:'Anne'})
    host.command({num:4})
    host.command({type:'start'})
    join('guest-id', 'Bruno')
    join('observer-id', 'Carla')
    await until(() => results.length)
    host.command({type:'lobby'})
    host.command({type:'start'})
    assert.equal(game.status().phase, 'finished')
    assert.deepEqual(results, [{participants:['host-id','guest-id','third-id'], places}])
  })
}

test('Dagestan Octagon reports the entire winning team and freezes the roster', async t => {
  const {game, results, join, host} = setup(t, dagebaem)
  join('rival1', 'Bruno')
  join('ally', 'Carla')
  join('rival2', 'Dirk')
  host.command({type:'settings', mode:'teams', teamSize:2, bots:0})
  host.command({type:'start'})
  const observer = join('watching', 'Eva')
  observer.command({type:'result', places:[['watching']]})
  game.leave({id:'rival1'})
  game.leave({id:'rival2'})
  assert.equal(results.length, 0)
  await until(() => results.length)
  host.command({type:'lobby'})
  host.command({type:'start'})
  assert.equal(game.status().phase, 'finished')
  assert.equal(game.status().count, 2)
  assert.deepEqual(results, [{participants:['host-id','ally'], places:[['host-id','ally'],[],[]]}])
})

test('Dagestan Octagon ranks survivors by relative health, then KOs, then damage', () => {
  const players = [[50,100,2,50],[100,200,2,100],[50,100,1,120],[60,200,3,400]]
    .map(([hp,maxHp,kills,damage], i) => ({id:'p'+i,hp,maxHp,kills,damage}))
  const seats = new Set(players.map(p => p.id))
  assert.deepEqual(fightResult({players}, new Map(), seats).places, [['p1'],['p0'],['p2']])
  players[0].damage = 100
  assert.deepEqual(fightResult({players}, new Map(), seats).places, [['p0','p1'],[],['p2']])
})

test('Dagestan Octagon counts whole teams and simultaneous final eliminations, including bot seats', () => {
  const players = [
    ['A','red',25],['B','red',0],['C','blue',0],['D','blue',0],
    ['E','green',0],['F','green',0],['G','yellow',0],['H','yellow',0],
  ].map(([id,teamId,hp]) => ({id,teamId,hp,maxHp:100,kills:0,damage:0,bot:id==='F'}))
  const seats = new Set(players.filter(p=>!p.bot).map(p=>p.id))
  const state = {mode:'teams', players}
  const out = new Map([['B',1],['C',25],['D',15],['E',10],['F',25],['G',7],['H',13]])
  assert.deepEqual(fightResult(state,out,seats).places, [['A','B'],['C','D','E'],[]])
  out.set('F',20)
  assert.deepEqual(fightResult(state,out,seats).places, [['A','B'],['C','D'],['E']])
  players[0].hp = 0
  out.set('A',25)
  assert.deepEqual(fightResult(state,out,seats).places, [['A','B','C','D'],[],['E']])
})

const engine = new URL('../jetoni/JetoniEngine.exe', import.meta.url)
const needsWorker = {skip: process.platform !== 'win32' || !existsSync(engine)}

test('Jetoni Wars reports a real knockout and keeps lobby IDs private', needsWorker, async t => {
  const {game, results, join, host} = setup(t, jetoni)
  const guest = join('guest-id', 'Bruno')
  const third = join('third-id', 'Claudia')
  await until(() => host.view?.players?.length === 3)
  assert.equal(host.view.mode, 'lobby')
  assert.equal(host.view.training, false)
  host.command({cmd:'demo', idRequest:1})
  await until(() => host.lastAck?.ack === 1)
  assert.ok(host.lastAck.error)
  host.command({cmd:'start', minutes:1, startCash:2})
  await until(() => guest.view?.mode === 'run')
  guest.command({cmd:'result', places:[['guest-id']]})
  assert.equal(results.length, 0)
  host.command({cmd:'give', target:1, sum:2, idRequest:3})
  await until(() => host.lastAck?.ack === 3)
  assert.match(host.lastAck.error,/letzte Jetoni/)
  assert.deepEqual(host.view.players.map(p=>p.cash),[2,2,2])
  // Legitimate spending can still knock players out.
  host.command({cmd:'buy', item:'coffee',target:0})
  third.command({cmd:'buy', item:'coffee',target:2})
  await until(() => results.length)
  assert.equal(guest.view.mode, 'done')
  assert.equal(guest.view.survivor, 1)
  assert.doesNotMatch(JSON.stringify([host.view, guest.view, game.status()]), /guest-id|host-id/)
  host.command({cmd:'lobby', minutes:1, idRequest:2})
  await until(() => host.lastAck?.ack === 2)
  assert.ok(host.lastAck.error)
  assert.equal(game.status().phase, 'finished')
  assert.deepEqual(results, [{participants:['host-id','guest-id','third-id'],
    places:[['guest-id'],['host-id','third-id'],[]]}])
})

test('Standalone Jetoni Wars keeps training and rematches without session scoring', needsWorker, async t => {
  const starts=[],single=[]
  const {results, join, host} = setup(t, jetoni, false, {
    onStart:ids=>starts.push(ids),onSingleResult:result=>single.push(result)
  })
  await until(() => host.view?.mode === 'demo')
  join('guest-id', 'Bruno')
  await until(() => host.view?.mode === 'lobby')
  host.command({cmd:'start', minutes:1, startCash:2})
  await until(() => host.view?.mode === 'run')
  host.command({cmd:'buy',item:'coffee',target:0})
  await until(() => host.view?.mode === 'done')
  host.command({cmd:'lobby', minutes:1})
  await until(() => host.view?.mode === 'lobby')
  assert.deepEqual(results, [])
  assert.deepEqual(starts,[['host-id','guest-id']])
  assert.deepEqual(single,[{participants:['host-id','guest-id'],places:[['guest-id'],['host-id'],[]]}])
})
