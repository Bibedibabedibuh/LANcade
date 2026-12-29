import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdtemp, writeFile, unlink, rmdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {setTimeout as wait} from 'node:timers/promises'
import WebSocket from '../app/node_modules/ws/wrapper.mjs'
import readyPlayers from './ready-players.cjs'

// Two browser roles on a disposable, loopback-only server. No router, real
// dashboard, Windows access point, reverse proxy or production session.
test('LANcade serves game assets and keeps guest rights separate from the host', async t => {
  const cwd = await mkdtemp(join(tmpdir(), 'lancade-guest-'))
  const filename = 'private-test.txt'
  const marker = 'local fixture outside the public bundle'
  await writeFile(join(cwd, filename), marker)
  const source = fileURLToPath(new URL('../app/server.mjs', import.meta.url))
  const exe = process.env.LANCADE_TEST_EXE
  const server = spawn(exe || process.execPath, exe ? ['--test'] : [source, '--test'], {cwd, windowsHide: true})
  const sockets = [], errors = []
  let log = ''
  server.stdout.on('data', data => { log += data })
  server.stderr.on('data', data => errors.push(String(data)))
  server.on('error', e => errors.push(e.message))
  const closed = new Promise(resolve => server.once('close', resolve))
  t.after(async () => {
    for (const ws of sockets) ws.terminate()
    server.kill()
    await closed
    await unlink(join(cwd, filename))
    await rmdir(cwd)
  })

  async function until(check) {
    const deadline = Date.now() + 15000
    do {
      assert.deepEqual(errors, [])
      const value = check()
      if (value) return value
      await wait(20)
    } while (Date.now() < deadline)
    assert.fail('Timeout ' + check)
  }
  const hostUrl = await until(() => log.match(/Host\s+(http:\/\/127\.0\.0\.1:\d+)/)?.[1])
  const guestUrl = hostUrl.replace('127.0.0.1', 'localhost')
  const game = 'tauziehen'

  async function page(origin, cookie) {
    const res = await fetch(origin, {redirect:'error', headers:cookie ? {Cookie:cookie} : {}})
    assert.equal(res.status, 200)
    await res.text()
    const session = res.headers.getSetCookie()[0]
    assert.match(session, /; HttpOnly/i)
    assert.match(session, /; SameSite=(Lax|Strict)/i)
    return session.split(';')[0]
  }
  function connect(origin, Cookie, id = 'party') {
    const ws = new WebSocket(origin.replace('http:', 'ws:') + '/socket/' + id,
      'lancade.guesttest', {origin, family:4, headers:{Cookie}})
    sockets.push(ws)
    const peer = {send: msg => ws.send(JSON.stringify(msg))}
    ws.on('error', e => errors.push(e.message))
    ws.on('message', raw => {
      const msg = JSON.parse(raw)
      peer[msg.type] = msg
    })
    return peer
  }

  await t.test('lobby and game scripts must come from the server and forms cannot post', async () => {
    for (const path of ['/', '/'+game+'/']) {
      const res = await fetch(guestUrl + path, {redirect:'error'})
      assert.equal(res.status, 200)
      await res.text()
      const policy = res.headers.get('content-security-policy').split(';').map(s => s.trim())
      assert.equal(policy.find(d => d.startsWith('script-src ')), "script-src 'self'")
      assert.ok(policy.includes("form-action 'none'"))
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
    }
  })
  await t.test('guests have read-only access to the game bundle, not the working directory', async () => {
    for (const path of [filename, 'server.mjs', 'package.json', '__lancade', 'windows/Desktop.cs']) {
      const res = await fetch(guestUrl + '/' + path, {redirect:'error'})
      assert.ok([403,404].includes(res.status), path)
      assert.equal((await res.text()).includes(marker), false)
    }
    const res = await fetch(guestUrl, {method:'POST', redirect:'error'})
    assert.equal(res.status, 405)
    await res.text()
  })

  const hostCookie = await page(hostUrl)
  const host = connect(hostUrl, hostCookie)
  await until(() => host.me?.host && host.state)
  host.send({type:'open', game})
  await until(() => host.enter?.game === game && host.state.active[game])
  const owner = connect(hostUrl, hostCookie, game)
  await until(() => owner.welcome)

  // Even the disposable host cookie does not grant loopback-owner privileges
  // on the guest address. The server should issue a distinct guest session.
  const guestCookie = await page(guestUrl, hostCookie)
  assert.ok(guestCookie !== hostCookie, 'guest must receive its own session')
  const guest = connect(guestUrl, guestCookie)
  await until(() => guest.me && guest.state)
  await t.test('guests see neither people nor active rooms before choosing a name', () => {
    assert.equal(guest.me.host, false)
    assert.notEqual(guest.me.id, host.me.id)
    assert.deepEqual(guest.state.users, [])
    assert.deepEqual(guest.state.active, {})
    assert.equal(guest.state.series, null)
    assert.equal(guest.chatHistory, undefined)
    assert.equal(guest.cardRatings, undefined)
  })

  guest.send({type:'name', name:'Lou'})
  await until(() => guest.me.name === 'Lou' && guest.state.active[game])
  await t.test('local hosts and visitors cannot rate without LANdash', async () => {
    guest.send({type:'rateGame', game, stars:1})
    guest.send({type:'exitRating', game, stars:1})
    guest.send({type:'ping'})
    await until(() => guest.pong)
    delete guest.pong
    assert.equal(guest.gameRating,undefined)
    assert.deepEqual(guest.cardRatings.ratings[game],{average:null,count:0})
    host.send({type:'rateGame', game, stars:5, linked:true, canRate:true})
    delete host.pong
    host.send({type:'ping'})
    await until(() => host.pong&&host.gameRating)
    assert.equal(host.gameRating.canRate,false)
    assert.equal(host.gameRating.mine,null)
    assert.deepEqual(host.cardRatings.ratings[game],{average:null,count:0})
    assert.equal(guest.gameRating,undefined)
  })
  await t.test('a named guest can lead a new room but cannot administer other rooms, external access or sessions', async () => {
    // Documentation address sent as a setting only. No connection is made.
    guest.send({type:'external', address:'203.0.113.8'})
    guest.send({type:'open', game:'motocross'})
    guest.send({type:'close', game})
    guest.send({type:'series', action:'create', list:[game], closeOpen:true})
    // The party socket preserves message order. The reply acknowledges that
    // all earlier commands have been handled without a timing-based sleep.
    guest.send({type:'ping'})
    await until(() => guest.pong)
    assert.equal(guest.state.externalHost || '', '')
    assert.equal(host.state.externalHost, '')
    assert.deepEqual(guest.state.origins, [])
    assert.equal(guest.state.chosen, '')
    assert.equal(guest.state.series, null)
    assert.deepEqual(Object.keys(guest.state.active).sort(), [game,'motocross'].sort())
    assert.equal(guest.state.active[game].leaderId, host.me.id)
    assert.equal(guest.state.active.motocross.leaderId, guest.me.id)
    guest.send({type:'close', game:'motocross'})
    await until(() => !guest.state.active.motocross)
    assert.deepEqual(Object.keys(guest.state.active), [game])
  })

  await t.test('a guest can take a seat, vote ready and play when the host starts', async () => {
    guest.send({type:'open', game})
    await until(() => guest.enter?.game === game)
    assert.equal(guest.enter.watch, false)
    const player = connect(guestUrl, guestCookie, game)
    await until(() => player.welcome && player.state && owner.state?.state.players.length === 2)
    assert.equal(player.welcome.id, guest.me.id)
    assert.equal(player.state.state.hostId, host.me.id)
    await until(() => guest.gameRating)
    assert.equal(guest.gameRating.canRate,false)
    assert.equal(guest.gameRating.mine,null)
    guest.send({type:'rateGame', game, stars:2})
    delete guest.pong
    guest.send({type:'ping'})
    await until(()=>guest.pong)
    assert.equal(guest.cardRatings.ratings[game].count,0)
    assert.deepEqual(host.gameRating.names,[])
    await readyPlayers(game, [{party:host}, {party:guest}], until)
    owner.send({type:'start', round:owner.state.state.round})
    await until(() => player.state.state.phase === 'running')
    assert.ok(player.state.state.players.some(p => p.id === guest.me.id && p.online))
  })
})
