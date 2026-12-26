import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {roomOptions} from '../app/public/room-menu.js'
import {rooms as layouts} from '../app/public/room-layout.js'

test('every game declares its room options with German and English help',()=>{
  const rooms=Object.entries(roomOptions)
  const games=readdirSync(new URL('../app/games/',import.meta.url),{withFileTypes:true})
    .filter(entry=>entry.isDirectory()).map(entry=>entry.name)
  assert.deepEqual(rooms.map(([id])=>id).sort(),games.sort())
  assert.deepEqual(Object.keys(layouts).sort(),games)
  assert.deepEqual(rooms.filter(([,entries])=>!entries.length).map(([id])=>id).sort(),['galopp','tauziehen'])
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
