import {test} from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,results,step,active} from '../app/games/kart95/race.mjs'
import {hit} from '../app/games/kart95/items.mjs'
import {classicItems,battleRequirement,driverClass,tracks} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
const settings={mode:'arena',cc:1,laps:3,enabled:classicItems,balloons:true}
const arenas=tracks.flatMap((t,i)=>t.arena?[i]:[])
assert.equal(arenas.length,18)
const advance=r=>step(r,new Map())
function start(track,mirror,n){
  const seats=Array.from({length:n},(_,id)=>({id,online:true,driver:id,profile:driverClass[id]}))
  const r=makeRace(seats,{...settings,track,mirror})
  assert.equal(r.end,null)
  while(r.tick<0)advance(r)
  assert.ok(r.players.every(p=>p.balloons===3))
  return r
}
test('Balloon lobby blocks unwinnable starts, timed arena stays available',()=>{
  assert.ok(battleRequirement(settings,1))
  for(const enabled of [0,1,64])assert.ok(battleRequirement({...settings,enabled},2))
  assert.equal(battleRequirement(settings,2),'')
  assert.equal(battleRequirement({...settings,balloons:false,enabled:0},1),'')
  assert.equal(battleRequirement({...settings,mode:'race',enabled:0},1),'')
})
for(const track of arenas)for(const mirror of [false,true]){
  const tag=track+' '+(mirror?'Mirror':'Normal')
  test('Last balloon and shield '+tag,()=>{
    const r=start(track,mirror,2)
    const [a,b]=r.players
    for(let i=3;i>0;i--){
      assert.equal(hit(b,a),true)
      assert.equal(hit(b,a),false)
      assert.equal(b.balloons,i)
      assert.equal(r.done,false)
      advance(r)
      assert.equal(b.balloons,i-1)
      assert.equal(r.done,i===1)
      if(i>1){
        assert.equal(hit(b,a),false)
        for(let t=0;t<101;t++)advance(r)
      }
    }
    assert.equal(a.hits,3)
    assert.deepEqual(results(r.players).places,[[0],[1]])
    assert.ok(!active(b)&&!b.dnf)
    const tick=r.tick
    advance(r)
    assert.equal(r.tick,tick)
  })
  test('Simultaneous self hits '+tag,()=>{
    const r=start(track,mirror,2)
    for(const p of r.players){p.balloons=1;assert.ok(hit(p,p))}
    advance(r)
    assert.equal(r.done,true)
    assert.deepEqual(r.players.map(p=>p.hits),[0,0])
    assert.deepEqual(results(r.players).places,[[0,1],[]])
  })
  test('Twelve seats, elimination ties and retirement '+tag,()=>{
    const r=start(track,mirror,12)
    const [a,b,c,...others]=r.players
    for(const p of others){p.balloons=1;assert.ok(hit(p,a))}
    advance(r)
    assert.equal(r.done,false)
    assert.ok(others.every(p=>p.rank===4&&!active(p)&&!hit(p,a)))
    b.balloons=1
    assert.ok(hit(b,c))
    advance(r)
    assert.equal(r.done,false)
    assert.equal(b.rank,3)
    c.dnf=true
    advance(r)
    assert.equal(r.done,true)
    assert.equal(c.rank,null)
    assert.equal(a.rank,1)
    assert.equal(b.rank,2)
    assert.ok(others.every(p=>p.rank===3))
  })
}
