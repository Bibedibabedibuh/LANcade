import {test} from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {raceFrame} from '../app/games/kart95/frame.mjs'
import {equip} from '../app/games/kart95/items.mjs'
import {collectLooseCoins,spillCoins} from '../app/games/kart95/loose-coins.mjs'
import {tracks,FIRE,classicItems} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
function race(options={}){
  const r=makeRace([0,1].map(id=>({id,driver:id,profile:0,online:true})),
    {mode:'race',preset:'custom',track:0,mirror:false,enabled:classicItems,cc:1,laps:3,...options})
  r.tick=-1
  return r
}
const tick=(r,keys=0)=>step(r,new Map([[0,{keys}]]))

test('Red shells, lightning, horn and a mini mushroom drop exactly the debited balance once',()=>{
  for(const item of [17,21,15,16])for(const amount of [0,2,10]){
    const r=race(),[p,q]=r.players
    const dy=item===17?-36:item===16?3:-7
    Object.assign(q,{coins:amount,x:p.x,y:p.y+dy,s:p.s-dy})
    equip(p,item)
    tick(r,FIRE)
    for(let i=0;i<110&&q.itemHit==null&&!q.mini;i++)tick(r)
    assert.ok(q.itemHit!=null||q.mini,'item '+item)
    tick(r);tick(r)
    const lost=Math.min(amount,4)
    assert.equal(q.coins,amount-lost,'item '+item)
    assert.equal(r.looseCoins.length,lost)
    assert.ok(r.looseCoins.every(c=>c.owner===q.n))
    assert.deepEqual(JSON.parse(JSON.stringify(raceFrame(r))).looseCoins,r.looseCoins)
  }
})

test('Dropped coins do not alter pickup slots, cannot be farmed mid-flight and have a single winner',()=>{
  const r=race(),[p,q]=r.players
  r.tick=100
  const slots=raceFrame(r).available
  p.coins=1
  spillCoins(r,p)
  const [coin]=r.looseCoins
  Object.assign(p,{x:coin.x,y:coin.y})
  Object.assign(q,{x:coin.x+.25,y:coin.y,coins:9})
  r.tick=coin.land-1
  collectLooseCoins(r)
  assert.equal(q.coins,9)
  r.tick++
  collectLooseCoins(r);collectLooseCoins(r)
  assert.deepEqual([p.coins,q.coins,q.coinPulse,q.coinPickup],[0,10,12,r.tick])
  assert.equal(raceFrame(r).looseCoins.length,0)
  assert.equal(raceFrame(r).available,slots)
  p.coins=1
  spillCoins(r,p)
  const [next]=r.looseCoins
  for(const kart of r.players)Object.assign(kart,{x:next.x,y:next.y})
  r.tick=next.land+29
  collectLooseCoins(r)
  assert.equal(q.coins,11)
  assert.equal(r.looseCoins.length,0)
  // The ten-coin rival can recover the drop. Isolate owner cooldown next.
  p.coins=1
  spillCoins(r,p)
  const [last]=r.looseCoins
  Object.assign(p,{x:last.x,y:last.y})
  q.x=p.x+5
  r.tick=last.land+29
  collectLooseCoins(r)
  assert.equal(r.looseCoins.length,1)
  r.tick++
  collectLooseCoins(r)
  assert.equal(p.coins,1)
  spillCoins(r,p)
  r.tick=r.looseCoins[0].land+600
  collectLooseCoins(r)
  assert.equal(r.looseCoins.length,0)
  assert.equal(p.coins,0)
})

test('Blocked attacks and ordinary kart debits spawn no shared coins. Offline, trial and arena stay separate',()=>{
  const r=race(),[p,q]=r.players
  Object.assign(q,{x:p.x,y:p.y-7,shield:60,coins:3})
  equip(p,15)
  tick(r,FIRE)
  assert.equal(q.coins,3)
  q.lostCoin=true
  tick(r)
  assert.equal(q.coins,2)
  assert.equal(r.looseCoins.length,0)
  for(const settings of [{preset:undefined},{mode:'trial'},{mode:'arena',track:20}]){
    assert.equal(raceFrame(race(settings)).looseCoins,undefined)
  }
})

test('All race packs, both directions, land on solid terrain including jump approaches',()=>{
  for(const [track,t] of tracks.entries())if(!t.arena)for(const mirror of [false,true]){
    const r=race({track,mirror,mode:'cup'}),p=r.players[0]
    for(let s=0;s<r.road.length;s+=23){
      Object.assign(p,r.road.at(s),{s,coins:4})
      p.heading=p.dir
      r.looseCoins=[]
      spillCoins(r,p)
      assert.equal(r.looseCoins.length,4)
      for(const {x,y} of r.looseCoins){
        const tile=r.road.surface(x,y)
        assert.ok(tile<128&&(tile<32||tile>=64),[track,mirror,s,x,y,tile].join(' '))
      }
    }
  }
})
