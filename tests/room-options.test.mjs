import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {roomThemes} from '../app/public/room-themes.js'
import {nativeRoomMusic} from '../app/public/room-music.js'
import {roomGuides} from '../app/public/room-guides.js'
import {optionTitles} from '../app/public/room-reference.js'
import {modeGroups} from '../app/public/room-modes.js'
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
  assert.ok(roomOptions.motocross.some(([selector])=>selector==='#pursuit'))
  for(const field of ['#landscape','#dayNight','#weather']){
    assert.ok(roomOptions.chaosconquer.some(([selector])=>selector===field),field)
  }
  for(const field of ['#raceMode','#teamMode','#lapCount','#sprintMinutes','#mirror','#daylight','#weather']){
    assert.ok(roomOptions.funtracks.some(([selector])=>selector===field),field)
  }
  for(const [id,entries] of rooms){
    for(const entry of entries){
      assert.equal(entry.length,6,id)
      const {group,modes}=entry[5]
      assert.ok(Object.hasOwn(optionTitles,group),id+' '+entry[0])
      for(const key of modes??[])assert.ok(Object.values(modeGroups[id]??{}).some(g=>Object.hasOwn(g,key)),id+' '+key)
      const [selector,de,hint,en,description]=entry
      assert.equal(typeof selector,'string',id)
      assert.ok(de.trim()&&en.trim(),id)
      assert.ok(hint.trim().length>10&&description.trim().length>10&&hint!==description,id+' '+de)
    }
    for(const field of [1,3])assert.equal(new Set(entries.map(row=>row[field])).size,entries.length,id)
  }
})

test('every room explains play in two sentences and defines a format or comparable modes',()=>{
  assert.deepEqual(Object.keys(roomGuides).sort(),Object.keys(layouts).sort())
  const sentences=(text,i)=>[...new Intl.Segmenter(i?'en':'de',{granularity:'sentence'}).segment(text)].length
  for(const [id,guide] of Object.entries(roomGuides)){
    assert.equal(guide.intro.length,2,id)
    assert.notEqual(...guide.intro,id)
    for(const [i,text] of guide.intro.entries()){
      assert.equal(sentences(text,i),2,id)
      assert.ok(text.split(/\s+/).length<=30,id)
    }
    for(const [key,variant] of Object.entries(guide.variants??{})){
      assert.ok(Object.hasOwn(Object.values(modeGroups[id])[0],key),id+' '+key)
      for(const [i,text] of variant.intro.entries())assert.equal(sentences(text,i),2,id+' '+key)
    }
    const groups=Object.values(modeGroups[id]??{})
    for(const lang of [0,1]){
      const words=t=>t.trim().split(/\s+/).length
      const first=Object.entries(groups[0]??{fixed:guide.format?.slice(2)??['Steige möglichst hoch und sammle Uran für zusätzliche Punkte.','Climb as high as possible and collect uranium for bonus points.']})
      for(const [key,pair] of first){
        const intro=guide.variants?.[key]?.intro??guide.intro
        const secondary=id==='brickstorm'?groups[1]:id==='kart95'&&key!=='trial'?groups[key==='arena'?2:1]:null
        const extra=Math.max(0,...Object.values(secondary??{}).map(v=>words(v[lang])))
        assert.ok(words(intro[lang])+words(pair[lang])+extra<=45,id+' '+key+' opening')
      }
    }
    assert.equal(roomOptions[id].some(entry=>entry[5].overview),Boolean(modeGroups[id]),id+' mode explanations belong in the overview')
    assert.ok(guide.tips.length>=2&&guide.tips.length<=4,id+' tips')
    const modes=Object.values(modeGroups[id]??{})[0]??{fixed:null}
    for(const mode of Object.keys(modes))assert.ok(guide.scores?.[mode]??guide.score,id+' scoring for '+mode)
    for(const mode of Object.keys(guide.scores??{}))assert.ok(mode in modes,id+' obsolete scoring '+mode)
    for(const lang of [0,1])assert.equal(new Set(guide.tips.map(pair=>pair[lang])).size,guide.tips.length,id+' duplicate tips')
    for(const pair of [guide.score,...guide.tips,...Object.values(guide.scores??{})].filter(Boolean)){
      assert.equal(pair.length,2,id)
      assert.ok(pair.every(text=>text.trim())&&pair[0]!==pair[1],id)
    }
    if(guide.format){
      assert.equal(guide.format.length,4,id)
      assert.ok(guide.format.every(text=>text.trim()),id)
      assert.ok(!modeGroups[id],id+' must list its selectable modes')
      assert.notEqual(guide.format[2],guide.format[3],id)
    }else if(id!=='hoehenrausch'){
      assert.ok(modeGroups[id]&&Object.keys(modeGroups[id]).length,id+' missing mode guide')
      for(const entries of Object.values(modeGroups[id])){
        assert.ok(Object.keys(entries).length>=2,id)
        for(const [key,pair] of Object.entries(entries)){
          assert.equal(pair.length,2,id)
          assert.notEqual(...pair,id)
          pair.forEach((text,i)=>assert.equal(sentences(text,i),1,id+' '+key))
        }
      }
    }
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
