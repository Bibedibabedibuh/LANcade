import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hudLabel} from '../app/public/kart95/hud-language.js'
import {networkLines} from '../app/public/kart95/network-info.js'

test('Pixel strips use lap numbers, placements and item counts in the selected language',()=>{
  for(const [de,en] of [
    ['0 km/h · Runde 1 / 3','0 km/h · Lap 1 / 3'],['79 km/h · Noch 12 Karts','79 km/h · 12 karts left'],
    ['LETZTE 2 KARTS RAUS IN 4 S','LAST 2 OUT IN 4 S'],['AUSGESCHIEDEN · 12. PLATZ','OUT · #12'],
    ['FOTOFINISH · 2. PLATZ','PHOTO FINISH · #2'],['RECHTS 2/3','RIGHT 2/3'],
    ['3 MUENZEN','3 COINS'],['LINIEN-TURBO','LINE BOOST'],['3× Grünpanzer','3× Green Shell'],
    ['Falsche Richtung','Wrong way'],['HUPE!','HORN!'],['HALTEN','HOLD'],['LÖSEN','LET GO'],
    ['Mario Circuit 1 · Mirror','Mario Circuit 1 · Mirror']
  ]){
    assert.equal(hudLabel(de,true),en)
    assert.equal(hudLabel(de,false),de)
  }
})

test('English network display preserves local queue visibility and the raw status',()=>{
  const sample={status:'Verzögert',mode:'driver',delay:301,ackAge:10,open:2,skipped:5,queue:512}
  assert.equal(networkLines(sample,false,true),'Delayed\nResponse 301 ms\nAck age 10 ms\nPending 2 · Superseded 5')
  assert.match(networkLines(sample,true,true),/Send queue 512 B/)
  assert.match(networkLines(sample,true),/^Verzögert\nAntwort 301 ms/)
})
