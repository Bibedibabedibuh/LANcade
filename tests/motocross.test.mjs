import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame, result, medals} from '../app/games/motocross/index.mjs'
import {LENGTH, designs} from '../app/public/motocross/physics.js'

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

test('Nur die Leitung wählt das gemeinsame Design vor dem Start, auch für Zuschauer und Revanche', t => {
  const {host, join, advance} = setup(t, {session:false})
  const guest = join(1)
  guest.input({type:'design',design:'city'})
  for(const design of ['toString','unknown',['city'],null])host.input({type:'design',design})
  assert.equal(guest.state.design,'alpine')
  for(const design of ['canyon','forest','city','desert']){
    host.input({type:'design',design})
    assert.equal(guest.state.design,design)
  }
  host.input({type:'start'})
  host.input({type:'design',design:'forest'})
  assert.equal(join(2).state.design,'desert')
  advance(123000)
  host.input({type:'rematch'})
  assert.equal(host.state.phase,'lobby')
  assert.equal(host.state.design,'desert')
  host.input({type:'design',design:'city',round:0})
  assert.equal(host.state.design,'desert')
})

test('Zufällig wechselt pro Rennen für alle, auch nach fester Auswahl und bei späterem Beitritt', t => {
  const {host, join, advance} = setup(t, {session:false})
  const guest=join(1)
  guest.input({type:'design',design:'random'})
  assert.equal(host.state.design,'alpine')
  host.input({type:'start'})
  advance(123000)
  host.input({type:'rematch'})
  host.input({type:'design',design:'random'})
  let previous='alpine'
  // The same random value on every start must still give different consecutive races.
  t.mock.method(Math,'random',()=>0)
  for(let i=0;i<3;i++){
    assert.equal(guest.state.design,'random')
    host.input({type:'start'})
    const chosen=host.state.design
    assert.ok(Object.hasOwn(designs,chosen))
    assert.notEqual(chosen,previous)
    assert.equal(guest.state.design,chosen)
    advance(4500)
    assert.equal(host.state.design,chosen)
    assert.equal(join(i+2).state.design,chosen)
    advance(123000)
    assert.equal(guest.state.design,chosen)
    host.input({type:'rematch'})
    previous=chosen
  }
  assert.equal(host.state.design,'random')
})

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

test('Classic Race wertet Zielzeit, geteilte Plätze und Bot-Plätze ohne Zeitabzug', () => {
  const players = [
    {id: 'a', finish: 62, tricks: 200}, {id: 'b', finish: 62, tricks: 0},
    {id: 'bot', bot: 0, finish: 61, tricks: 200}, {id: 'c', finish: 63, tricks: 0},
    {id: 'd', dnf: true, finish: null, x: 780, tricks: 600},
    {id: 'e', dnf: true, finish: null, x: 900, tricks: 0}
  ]
  assert.deepEqual(result(players), {
    participants: ['a', 'b', 'c', 'd', 'e'], places: [[], ['a', 'b'], [], ['c']], dnfIds: ['d', 'e']
  })
  assert.deepEqual(players.map(p => p.rank), [2, 2, 1, 4, 6, 5])
  assert.equal(players[0].finish, 62)
  assert.equal(players[4].finish, null)
})

test('Freestyle läuft 90 Sekunden, zählt weitere Runden und vergibt Titel nur einmal',t=>{
  const {host,join,advance,results}=setup(t)
  const guest=join(1)
  guest.input({type:'mode',mode:'sudden'})
  host.input({type:'mode',mode:'invalid'})
  assert.equal(host.state.mode,'classic')
  host.input({type:'mode',mode:'freestyle'})
  host.bot('add',2)
  host.input({type:'start'})
  host.input({type:'mode',mode:'classic'})
  assert.equal(guest.state.mode,'freestyle')
  advance(3000)
  for(let i=0;i<180;i++){
    host.input({...drive,back:i<4})
    guest.input(drive)
    advance(500)
  }
  assert.equal(host.state.phase,'finished')
  assert.equal(host.state.elapsed,90)
  assert.ok(host.state.players.every(p=>p.lap===1&&!p.dnf))
  const awards=host.state.report.awards
  assert.ok(awards.length>0&&awards.every(a=>a.points===50))
  for(const p of host.state.players)assert.equal(p.bonus,awards.filter(a=>a.id===p.id).length*50)
  assert.deepEqual(results[0].places,result(host.state.players,'freestyle').places)
  advance(150000)
  assert.equal(results.length,1)
})

test('Elimination braucht Gegner, wahrt Gleichstand und lässt den letzten Fahrer gewinnen',t=>{
  const {host,join,advance,results}=setup(t)
  host.input({type:'mode',mode:'elimination'})
  host.input({type:'start'})
  assert.equal(host.state.phase,'lobby')
  const guest=join(1)
  join(2)
  host.input({type:'start'})
  advance(3000)
  for(let i=0;i<150&&host.state.phase!=='finished';i++){
    host.input(drive)
    if(i<65)guest.input(drive)
    advance(500)
  }
  assert.equal(host.state.phase,'finished')
  const [a,b,c]=host.state.players
  assert.ok(a.survived&&b.out>c.out&&c.out>0)
  assert.deepEqual(results[0].places,[['p0'],['p1'],['p2']])
  assert.deepEqual(results[0].dnfIds,[])
})

test('Sudden Death scheidet beim ersten Sturz aus und wertet die Überlebenden',t=>{
  const {host,join,advance,results}=setup(t)
  const guest=join(1)
  host.input({type:'mode',mode:'sudden'})
  host.input({type:'start'})
  advance(3000)
  for(let i=0;i<12&&host.state.phase!=='finished';i++){
    host.input(drive)
    guest.input({...drive,back:true})
    advance(500)
  }
  assert.ok(host.state.players[0].survived)
  assert.equal(host.state.players[1].crashes,1)
  assert.deepEqual(results[0].places,[['p0'],['p1']])
})

test('Zeitgleich im Ziel löst Foto-Finish aus und lässt den geteilten Sieg bestehen',t=>{
  const {host,join,advance,results}=setup(t)
  const guest=join(1)
  host.input({type:'start'})
  advance(3000)
  for(let i=0;i<150&&host.state.phase!=='finished';i++){
    host.input(drive)
    guest.input(drive)
    advance(500)
  }
  assert.equal(host.state.photo,true)
  assert.ok(host.state.report.elapsed<0)
  assert.deepEqual(results[0].places,[['p0','p1']])
})

test('Elimination entscheidet bei identischen Positionen nicht nach Sitzreihenfolge',t=>{
  const {host,join,advance,results}=setup(t)
  const guest=join(1)
  host.input({type:'mode',mode:'elimination'})
  host.input({type:'start'})
  advance(3000)
  for(let i=0;i<150&&host.state.phase!=='finished';i++){
    host.input(drive)
    guest.input(drive)
    advance(500)
  }
  assert.ok(host.state.players.every(p=>p.out==null&&p.finish!=null))
  assert.deepEqual(results[0].places,[['p0','p1']])
})

test('Titel verlangen eindeutige Bestwerte, keine Boni für DNF',()=>{
  const a={id:'a',airtime:8,longest:15,flips:2,perfect:3,best:300,crashes:1,comeback:3}
  const b={id:'b',airtime:7,longest:12,flips:0,perfect:0,best:0,crashes:0,comeback:0}
  const awards=medals([a,b,{...a,id:'c',dnf:true}])
  assert.equal(awards.length,8)
  assert.equal(awards.filter(t=>t.id==='b').length,1)
  assert.deepEqual(medals([a,{...a,id:'d'}]),[])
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
