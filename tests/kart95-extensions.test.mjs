import {test} from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {equip} from '../app/games/kart95/items.mjs'
import {drive,driverClass,allItems,items,GAS,DRIFT,LEFT,RIGHT,FIRE,resetKart} from '../app/public/kart95/track.js'
import {raceTimeline} from '../app/public/kart95/prediction.js'
import {scale,integrate} from '../app/public/kart95/physics.js'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
test('A second hit above walking speed releases the low-speed steering latch',()=>{
  for(const mirror of [false,true]){
    const p={mirror,v:384*scale,dir:1,heading:1,rack:0,lockSteer:1,bump:5,slide:0}
    integrate(p,1,1,true,false,false,64)
    assert.equal(p.dir,1)
    assert.equal(p.heading,1)
    assert.equal(p.lockSteer,0)
  }
})
for(const track of [0,24])test('SNES item activation while driving with all items enabled '+track,()=>{
  for(let k=1;k<items.length;k++){
    const drivers=[25,5,21].map((driver,id)=>({id,driver,profile:driverClass[driver],online:true}))
    const r=makeRace(drivers,{track,cc:3,mode:'race',enabled:allItems,laps:3})
    const p=r.players[0]
    r.tick=-1
    const run=keys=>step(r,new Map([[0,{keys}]]))
    for(let i=0;i<35;i++)run(GAS)
    equip(p,k)
    const ammo=p.ammo
    run(GAS|FIRE)
    run(GAS)
    if(k===29)assert.deepEqual([p.item,p.tail,p.tailCooldown],[29,178,58])
    else assert.ok(p.item!==k||p.ammo<ammo||k===11&&p.expiry>r.tick,items[k])
    for(let i=0;i<60;i++){
      run(GAS|RIGHT)
      assert.ok([p.x,p.y,p.v,p.heading,p.dir].every(Number.isFinite),items[k])
    }
  }
})
function race(track,cc,mirror,driver){
  return makeRace([{id:1,driver,profile:driverClass[driver],online:true}],
    {track,cc,mode:'race',enabled:allItems,laps:3,mirror})
}
for(const track of [0,24])test('SNES guest profiles, drift tiers, prediction and reset '+track,()=>{
  for(let driver=0;driver<driverClass.length;driver++){
    const cc=driver%4,mirror=!!(driver&1)
    const {road,players:[p],settings}=race(track,cc,mirror,driver)
    const flat={...road,surface:()=>64}
    const keys=GAS|DRIFT|(mirror?LEFT:RIGHT)
    p.v=22
    for(let tick=0;tick<185;tick++){
      drive(p,keys,flat,cc)
      if([70,108,150].includes(tick)){
        const tier=tick===70?1:tick===108?2:3
        assert.equal(p.spark,tier)
        const sample={...p}
        drive(sample,GAS,flat,cc)
        assert.equal(sample.turboLevel,tier)
      }
    }
    const timeline=raceTimeline()
    timeline.accept({phase:'running',settings,tick:185,round:1,players:[p]},0)
    const predicted=timeline.sample(100,flat,1,GAS).players[0]
    for(let i=0;i<6;i++)drive(p,GAS,flat,cc)
    for(const k of ['x','y','v','dir','heading','rack','turbo']){
      assert.ok(Number.isFinite(p[k]),k)
      assert.equal(predicted[k],p[k],k)
    }
    resetKart(p,road)
    assert.equal(p.rack,0)
  }
})
