import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {roomThemes} from '../app/public/room-themes.js'
import {nativeRoomMusic} from '../app/public/room-music.js'
import {roomGuides} from '../app/public/room-guides.js'
import {roomOptions} from '../app/public/room-menu.js'
import {rooms as layouts} from '../app/public/room-layout.js'

test('every game declares its room options with German and English help',()=>{
  const rooms=Object.entries(roomOptions)
  const games=readdirSync(new URL('../app/games/',import.meta.url),{withFileTypes:true})
    .filter(entry=>entry.isDirectory()).map(entry=>entry.name)
  assert.deepEqual(rooms.map(([id])=>id).sort(),games.sort())
  assert.deepEqual(Object.keys(layouts).sort(),games)
  assert.deepEqual(rooms.filter(([,entries])=>!entries.length).map(([id])=>id).sort(),['tauziehen'])
  assert.ok(roomOptions.galopp.some(([selector])=>selector==='#course'))
  for(const field of ['#raceMode','#teamMode','#lapCount','#sprintMinutes','#mirror','#daylight','#weather']){
    assert.ok(roomOptions.funtracks.some(([selector])=>selector===field),field)
  }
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

test('every room has a short goal, two steps and scoring in both languages',()=>{
  assert.deepEqual(Object.keys(roomGuides).sort(),Object.keys(layouts).sort())
  for(const [id,guide] of Object.entries(roomGuides)){
    for(const lines of [guide.de,guide.en]){
      assert.equal(lines.length,4,id)
      assert.ok(lines.every(line=>line.trim().length>12),id)
      assert.ok(lines.join(' ').split(/\s+/).length<=75,id)
    }
    assert.ok(guide.de.every((text,i)=>text!==guide.en[i]),id)
  }
})

test('every lobby has exactly one score and unique original themes fit their metre',()=>{
  const themes=Object.values(roomThemes)
  assert.deepEqual([...nativeRoomMusic,...Object.keys(roomThemes)].sort(),Object.keys(layouts).sort())
  assert.equal(new Set(themes.map(t=>t.line)).size,themes.length)
  for(const t of themes){
    const bars=t.line.split(' ')
    assert.equal(bars.length,16,t.name)
    assert.equal(t.harmony.length,bars.length,t.name)
    assert.equal(t.bass.length,t.comp.length,t.name)
    for(const bar of bars)assert.equal(bar.length,t.bass.length,t.name)
    for(const hit of t.drums.join(''))assert(parseInt(hit,16)<2*t.bass.length,t.name)
  }
})
