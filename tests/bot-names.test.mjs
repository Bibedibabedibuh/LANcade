import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createBotNames, shuffledBotNames} from '../app/bot-names.mjs'
import {shortLabel} from '../app/public/bot-label.js'

test('room names fit the HUD, avoid human aliases and survive rematches', () => {
  const pool = shuffledBotNames()
  assert.equal(new Set(pool.map(s => s.toLowerCase())).size, pool.length)
  for (const name of pool) assert.match(name, /^BOT [A-Za-z][A-Za-z0-9]{1,11}$/)
  const people = [{name: 'Mika'}]
  const botName = createBotNames(() => people)
  const ids = Array.from({length: 11}, (_, i) => 'bot-' + i)
  const original = ids.map(botName)
  assert.equal(new Set(original.map(s => shortLabel(s, true, 3).toUpperCase())).size, 11)
  assert.deepEqual(ids.slice().reverse().map(botName).reverse(), original)
  people.push({name: original[2].slice(4).toUpperCase()}, {name: original[5].toLowerCase()})
  const next = ids.map(botName)
  assert.equal(new Set(next).size, 11)
  for (const [i, name] of next.entries()) {
    assert.equal(name !== original[i], i === 2 || i === 5)
    assert.ok(pool.includes(name))
  }
  assert.deepEqual(ids.map(botName), next)
})

test('changing serial numbers cannot exhaust the room pool or rename neighbours', () => {
  const active = [{id: 0}]
  const botName = createBotNames(() => [], () => active)
  const permanent = botName(0)
  for (let i = 1; i < 500; i++) {
    active[1] = {id: i}
    assert.notEqual(botName(i), permanent)
  }
  assert.equal(botName(0), permanent)
})

test('tiny HUDs retain a bot marker and keep human names independent of text', () => {
  assert.equal(shortLabel('BOT AFKlaus', true, 3), 'BAF')
  assert.equal(shortLabel('BOT AFKlaus', true, 5), 'B:AFK')
  assert.equal(shortLabel('BOT AFKlaus', true, 15), 'BOT AFKlaus')
  assert.equal(shortLabel('BOT AFKlaus', false, 5), 'BOT A')
})
