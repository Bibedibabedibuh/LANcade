import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {arcadeOptions} from '../app/public/options-arcade.js'
import {battleOptions} from '../app/public/options-battle.js'
import {raceOptions} from '../app/public/options-race.js'

test('every game declares its room options with German and English help',()=>{
  const rooms=[arcadeOptions,battleOptions,raceOptions].flatMap(group=>Object.entries(group))
  const games=readdirSync(new URL('../app/games/',import.meta.url),{withFileTypes:true})
    .filter(entry=>entry.isDirectory()).map(entry=>entry.name)
  assert.deepEqual(rooms.map(([id])=>id).sort(),games.sort())
  assert.deepEqual(rooms.filter(([,entries])=>!entries.length).map(([id])=>id).sort(),['galopp','motocross','tauziehen'])
  for(const [id,entries] of rooms){
    for(const entry of entries){
      assert.equal(entry.length,5,id)
      const [selector,de,hint,en,description]=entry
      assert.equal(typeof selector,'string',id)
      assert.ok(de.trim()&&en.trim(),id)
      assert.ok(hint.trim().length>10&&description.trim().length>10&&hint!==description,id+' '+de)
    }
    for(const field of [1,3])assert.equal(new Set(entries.map(row=>row[field])).size,entries.length,id)
  }
})
