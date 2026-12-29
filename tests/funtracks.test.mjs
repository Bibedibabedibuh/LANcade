import {test} from 'node:test'
import assert from 'node:assert/strict'
import {result} from '../tools/funtracks/report.mjs'

const seats = [{id:'a', name:'Test'}, {id:'b', name:'Test'}]
function race() {
  return {version:1, track:2, localPlayers:2, cars:[
    {slot:0, laps:3, place:3, ms:3000, id:'foreign', points:99},
    {slot:1, laps:3, place:1, ms:1000},
    {slot:2, laps:3, place:2, ms:2000}
  ]}
}

test('Turbo Rally binds local seats by slot. AI cars occupy places without receiving points', () => {
  const r = result(race(), seats)
  assert.deepEqual(r.participants, ['a','b'])
  assert.deepEqual(r.places, [['b'],[],['a']])
  assert.deepEqual(r.dnfIds, [])
  assert.equal(r.ranking[2].id, 'a')
  assert.equal(r.ranking[2].points, undefined)
})

test('Turbo Rally preserves shared ranks and ignores rounded display times', () => {
  const r = race()
  Object.assign(r.cars[2], {place:3,ms:3000})
  Object.assign(r.cars[0], {place:1,ms:1000})
  assert.deepEqual(result(r,seats).places,[['a','b']])
  r.cars[0].ms++
  assert.throws(() => result(r,seats))
})

test('Turbo Rally rejects early scoreboards, invalid slots and mismatched rosters', () => {
  for (const change of [{place:0,laps:2},{laps:2},{place:7},{slot:1},{ms:NaN}]) {
    const r = race()
    Object.assign(r.cars[0], change)
    assert.throws(() => result(r,seats))
  }
  assert.throws(() => result(race(), seats.slice(1)))
  assert.throws(() => result(race(), [seats[0],seats[0]]))
  assert.throws(() => result({...race(),version:2},seats))
})
