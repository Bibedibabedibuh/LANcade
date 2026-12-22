// Isolated Cup scoring. The recorder varies only the preceding results in
// console work RAM. The final placement and attempt counter come from the ROM.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {scoreHeat} from '../app/games/kart95/index.mjs'

function series(pack,places,start=4){
  const cup=Array.from({length:8},(_,id)=>({id,points:0,wins:0}))
  let attempts=start
  return places.map(place=>{
    const players=Array.from({length:8},(_,id)=>({
      id,bot:id?1:null,finish:1000,rank:id===0?place:id<place?id:id+1
    }))
    const result=scoreHeat(players,cup,attempts,pack)
    attempts=result.attempts
    return [attempts,!!players[0].gpBonus]
  })
}
for(const pack of ['classic','horizons']){
  test(pack+' bonus attempts at the finish',()=>{
    const rows=JSON.parse(readFileSync('out/kart95-snes/gp-bonus-'+pack+'.json','utf8'))
    assert.equal(rows.length,10)
    for(const {history,place,start,flag,after,changes} of rows){
      const label=[...history,place]
      const actual=series(pack,label,start)
      assert.deepEqual(actual.at(-1),[after,!!flag],label.join('/'))
      assert.equal(changes.length,Number(!!flag))
      assert.ok(actual.slice(0,-1).every(([left,bonus])=>left===start&&!bonus))
    }
  })
  test(pack+' repeated wins, failed retry and multiplayer isolation',()=>{
    assert.deepEqual(series(pack,[1,1,1,1,1]),[[4,false],[4,false],[5,true],[5,false],[5,false]])
    assert.deepEqual(series(pack,[1,8,1,1,8]),[[4,false],[3,false],[3,false],[4,true],[3,false]])
    assert.deepEqual(series(pack,[1,1,1],null),Array(3).fill([null,false]))
  })
}
