import {test} from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {scoreReplay} from './kart95-replays/finish.mjs'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())

// Pin the actual seat totals as well as comparing playback vs recording.
// Each pair is normal / mirror. The two paths need not finish alike.
const points=[
  [[17,9,12,14],[16,11,11,13]],
  [[16,11,11,14],[16,12,9,13]],
  [[16,11,10,13],[16,12,9,13]],
  [[16,11,11,13],[16,11,10,13]],
  [[10,17,11,13],[12,17,10,11]],
  [[16,12,10,13],[12,10,17,10]],
  [[16,13,10,12],[17,13,10,11]],
  [[16,10,10,14],[16,10,10,14]],
  [[16,10,10,14],[16,10,10,14]],
  [[16,10,10,14],[16,10,10,14]]
]

for(const [i,pair] of points.entries())for(const mirror of [false,true]){
  test('Last five seconds of team scoring, seed '+(i+1)+' mirror '+mirror,()=>{
    const replay=scoreReplay(i+1,mirror)
    const json=JSON.stringify(replay)
    assert.ok(Buffer.byteLength(json)<1_000_000)
    const {inputs,seed}=JSON.parse(json)
    assert.ok(inputs.length>=300)
    assert.deepEqual(scoreReplay(seed,mirror,inputs),replay)
    const {initial,events,start,end,awards,teams,scores}=replay
    assert.equal(end-start,299)
    assert.deepEqual(scores.map(p=>p.points),pair[+mirror])
    assert.deepEqual(scores.map(p=>p.rank).sort(),[1,2,3,4])
    const final=initial.slice()
    for(const [tick,id,...values] of events){
      assert.ok(tick>=start&&tick<=end)
      const [shots,direct,hits,blocks,collected]=values
      assert.ok(direct<=shots&&direct<=hits)
      for(const [j,value] of [shots,direct,hits,blocks,collected].entries())assert.ok(value>=final[id][j])
      final[id]=values
    }
    if(seed===1&&!mirror){
      assert.ok(events.some(([tick,id,shots])=>tick===2451&&id===1&&shots===1))
      assert.ok(events.some(([tick,id,,,hits,blocks])=>tick===2451&&id===0&&hits===2&&blocks===1))
    }
    assert.ok(awards.length<=6)
    for(const p of scores){
      assert.equal(final[p.id][6],p.rank)
      assert.ok(final[p.id][7]>0)
      assert.equal(p.bonus,awards.filter(a=>a.id===p.id).length)
      assert.ok(p.bonus<=2)
      assert.equal(p.points,[0,15,12,10,9][p.rank]+p.bonus)
      assert.equal(teams[p.teamRank-1].team,p.team)
    }
    for(const t of teams)assert.equal(t.points,scores.reduce((n,p)=>n+(p.team===t.team?p.points:0),0))
  })
}
