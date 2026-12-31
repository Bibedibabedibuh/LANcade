import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createBotSkills} from '../app/bot-skills.mjs'
import {createMatch, tickMatch} from '../app/public/dagebaem/engine.js'
import {Match} from '../app/public/kickring/game.js'
import {drawTeams, startRound, advance, COUNTDOWN} from '../app/games/tauziehen/rules.mjs'

test('skills follow active bot IDs through removal, reordering and filling', () => {
  const skills = createBotSkills()
  skills.sync(['a','b'])
  assert.equal(skills.get('a'), 1)
  skills.set('a', 0)
  skills.set('b', 2)
  skills.sync(['b','a','c','d'])
  assert.deepEqual(['a','b','c','d'].map(skills.get), [0,2,2,2])
  skills.sync(['a','c'])
  assert.equal(skills.set('b', 1), false)
  skills.sync([])
  skills.sync(['b'])
  assert.equal(skills.get('b'), 1)
})

const fixed = () => .5
const levels = [0,1,2]

test('Dagestan changes decision time without changing fighter health', () => {
  const fighters = levels.map(botLevel => {
    const s = createMatch([{id:'cpu',bot:true,botLevel},{id:'human'}])
    s.phase = 'fight'
    tickMatch(s, {}, 1/30, undefined, fixed)
    return s.players[0]
  })
  assert.deepEqual(fighters.map(p => Math.round(p.botThink * 1000)), [550,290,160])
  assert.equal(new Set(fighters.map(p => p.hp)).size, 1)
})

test('Kickring hard bot releases the charged shot when unchallenged', () => {
  const shots = levels.map(botLevel => {
    const m = new Match([{id:-1,name:'Bot',botLevel},{id:1,name:'Player'}], 60)
    m.delay = 0
    const p = m.p[0]
    p.hold = .55
    Object.assign(m.b, {owner:p.id,x:p.x,y:p.y})
    m.update(1/60, {1:{x:0,y:0,a:false}})
    return m.ev.some(e => e[1] === 'super')
  })
  assert.deepEqual(shots, [false,false,true])
})

test('Tauziehen levels change cadence and fatigue independently of server ticks', () => {
  function simulate(botLevel, step) {
    const rows = drawTeams([], fixed, 2).map(p => ({...p,botLevel}))
    const game = startRound(rows, 1, 0, fixed)
    const start = game.bots[0].next
    let early
    for (let ms = step; ms <= 60000; ms += step) {
      advance(game, COUNTDOWN + ms)
      if (ms === 30000) early = game.state.players[0].hits
    }
    const total = game.state.players[0].hits
    assert.ok(early > total - early)
    return {start,total}
  }
  const timed = levels.map(level => simulate(level, 30))
  assert.deepEqual(timed, levels.map(level => simulate(level, 30000)))
  assert.ok(timed[0].start > timed[1].start && timed[1].start > timed[2].start)
  assert.ok(timed[0].total < timed[1].total && timed[1].total < timed[2].total)
})

class Socket extends EventEmitter {
  readyState = 1
  bufferedAmount = 0
  send(raw) {
    const msg = JSON.parse(raw)
    if (msg.room?.players || msg.state?.players || msg.teams) this.snapshot = msg.room ?? msg.state ?? msg
  }
  input(msg) {
    this.emit('message', Buffer.from(JSON.stringify({round:this.snapshot.round,...msg})))
  }
  close() { this.readyState = 3 }
}

for (const game of ['dagebaem','tauziehen','kickring']) {
  test(game + ' rejects guest edits and malformed levels', async t => {
    const {createGame} = await import('../app/games/' + game + '/index.mjs')
    const owner = {id:'host', name:'Host'}
    const room = createGame({host:owner})
    t.after(() => room.close())
    const host = new Socket(), guest = new Socket()
    room.connect(host, owner)
    room.connect(guest, {id:'guest',name:'Guest'})
    host.input(game === 'dagebaem' ? {type:'settings',bots:1} : {type:'bot',action:'add'})
    const rows = () => guest.snapshot.players ?? guest.snapshot.teams
    const bot = () => rows().find(p => !p.balance && (p.bot || p.id === -1))
    const command = game === 'dagebaem' ? {type:'botLevel',id:bot().id}
      : {type:'bot',action:'level',id:bot().id,botKey:bot().botKey}
    assert.equal(bot().botLevel, 1)
    host.input({...command,level:2})
    assert.equal(bot().botLevel, 2)
    guest.input({...command,level:0})
    for (const level of [-1,3,'1',null,1.5]) host.input({...command,level})
    assert.equal(bot().botLevel, 2)
    if (game === 'tauziehen') {
      host.input({...command,id:rows().find(p => p.balance).id,level:0})
      assert.equal(rows().find(p => p.balance).botLevel, undefined)
    }
  })
}

for (const game of ['kart95','funtracks']) {
  test(game + ' keeps individual skills through seat changes and race start', async t => {
    const {createGame} = await import('../app/games/' + game + '/index.mjs')
    if (game === 'kart95') {
      const {installPacks} = await import('../app/games/kart95/packs.mjs')
      installPacks('app/kart95-packs', new Map())
    }
    const owner = {id:'host',name:'Host'}
    let config
    const room = createGame({host:owner,engine:settings => {config = settings; return () => {}}})
    t.after(() => room.close())
    const host = new Socket(), guest = new Socket()
    room.connect(host, owner)
    room.connect(guest, {id:'guest',name:'Guest'})
    const bots = () => guest.snapshot.players.filter(p => p.bot != null)
    const bot = (action, id, level, ws = host) => ws.input({type:'bot',action,id,level})
    const values = () => bots().map(p => p.bot)
    bot('add')
    assert.deepEqual(values(), [1])
    const first = bots()[0].id
    bot('level',first,0)
    bot('add')
    assert.deepEqual(values(), [0,0])
    const second = bots()[1].id
    bot('level',second,2)
    bot('level',first,1,guest)
    bot('level','unknown',1)
    bot('level',undefined,1)
    for (const value of [-1,3,'1',null,1.5]) bot('level',first,value)
    host.input({type:'difficulty',value:1})
    bot('add')
    assert.deepEqual(values(), [0,2,2])
    bot('remove',second)
    assert.deepEqual(values(), [0,2])
    const hard = bots()[1].id
    if (game === 'kart95') {
      host.input({type:'driver',value:bots()[0].driver})
      host.input({type:'option',key:'mode',value:'cup'})
    } else {
      host.input({type:'teamMode',value:'pairs'})
      host.input({type:'partner',id:first,partner:hard})
      assert.equal(bots()[0].team,bots()[1].team)
    }
    const check = () => assert.deepEqual(Object.fromEntries(bots().map(p => [p.id,p.bot])), {[first]:0,[hard]:2})
    check()
    host.input({type:'start'})
    assert.notEqual(guest.snapshot.phase, 'lobby')
    if (game === 'funtracks') assert.deepEqual(config.botLevels, [0,2])
    bot('level',first,2)
    check()
  })
}
