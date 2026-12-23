import test from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace} from '../app/games/kart95/race.mjs'
import {addProjectile} from '../app/games/kart95/rivals.mjs'
import {launch} from '../app/games/kart95/projectiles.mjs'
import {weapons} from '../app/games/kart95/items.mjs'
import {classicItems,allItems,driverClass} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
function create(track,mode,mirror,count=2,enabled=classicItems){
  const grid=Array.from({length:count},(_,driver)=>({driver,profile:driverClass[driver],online:true,
    id:driver,bot:mode==='cup'&&driver?1:null}))
  return makeRace(grid,{track,mode,mirror,enabled,driftTurbo:false,cc:1,laps:5})
}
function fire(r){
  const o=launch(r.players[0],2,true)
  addProjectile(r,o)
  return o
}
for(const base of [0,24])for(const mirror of [false,true]){
  for(const mode of ['race','arena'])test(mode+' slots '+base+' mirror '+mirror,()=>{
    const r=create(base+(mode==='arena'?20:1),mode,mirror)
    assert.ok(r.players.every(p=>!p.driftTurbo))
    if(base===0&&mode==='race')assert.equal(r.objects.length,3)
    const oldest=r.objects[0]??fire(r)
    for(let i=r.objects.length;i<6;i++)assert.equal(fire(r).slot,i)
    assert.deepEqual(r.objects.map(o=>o.slot),[0,1,2,3,4,5])
    const replacement=fire(r)
    assert.equal(replacement.slot,oldest.slot)
    assert.ok(!r.objects.includes(oldest))
    if(oldest.placed)assert.deepEqual([replacement.px,replacement.py],[oldest.px,oldest.py])
    r.objects[3].life=0
    assert.equal(fire(r).slot,4)
    replacement.life=1
    weapons(r)
    assert.ok(r.objects.includes(replacement))
    assert.equal(r.objects.length,6)
    assert.equal(fire(r).slot,1)
  })
  test('GP and LAN inventory isolation '+base+' mirror '+mirror,()=>{
    const gp=create(base,'cup',mirror,8)
    assert.equal(fire(gp).slot,0)
    assert.equal(fire(gp).slot,1)
    assert.equal(fire(gp).slot,0)
    assert.equal(gp.objects.length,2)
    for(const r of [create(base,'race',mirror,12),create(base,'race',mirror,2,allItems)]){
      const size=r.objects.length
      for(let i=0;i<9;i++)assert.equal(fire(r).slot,undefined)
      assert.equal(r.objects.length,size+9)
    }
  })
}
