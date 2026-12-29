import test from 'node:test'
import assert from 'node:assert/strict'
import {sprintResult,rankSprints} from '../app/games/funtracks/formats.mjs'
import {record} from '../app/games/funtracks/results.mjs'

test('Fastest complete lap decides regardless of distance, lap number or total time',()=>{
  const players=[[50000,91000,138000],[41000],[42000,84000,126000,168000],[40000],[],[39000]].map((times,slot)=>{
    const p={slot,id:String(slot),laps:0}
    for(const elapsed of times){
      record(p,{laps:p.laps+1,speed:122},elapsed,0)
      p.laps++
    }
    return p
  })
  players[3].dnf=true
  players[5].bot=1
  rankSprints(players)
  assert.deepEqual(players.map(p=>p.rank),[2,2,4,null,null,1])
  assert.equal(players[0].bestNumber,2)
  assert.equal(players[0].lastLap,47000)
  const {result,boards,awards}=sprintResult(players)
  assert.deepEqual(result.places,[[],['0','1'],[],['2']])
  assert.deepEqual(result.dnfIds,['3','4'])
  assert.deepEqual(awards,[])
  assert.equal(boards.length,1)
})
