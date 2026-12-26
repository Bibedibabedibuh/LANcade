import test from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {updateSchools,fishContact} from '../app/games/kart95/fish.mjs'
import {circuitContact} from '../app/games/kart95/circuit-actors.mjs'
import {tracks,course,courseFish} from '../app/public/kart95/track.js'
import {supports,buildScene} from '../app/public/kart95/scene3d.js'

const assets=new Map()
installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',assets)
function solo(track,mirror,mode='race'){
  return makeRace([{id:1,driver:0,profile:0,online:true}],{track,mirror,mode,cc:1,laps:1,preset:'custom',enabled:0})
}
function reflected(a,b){
  assert.equal(a.length,b.length)
  for(const [i,p] of a.entries()){
    const q=b[i]
    assert.ok(Math.abs(p.x-q.x)<1e-8&&Math.abs(p.y+q.y)<1e-8)
    assert.equal(p.lift,q.lift)
    assert.equal(p.solid,q.solid)
    assert.equal(p.frame,q.frame)
  }
}
test('All course meshes, obstacles and GBA actor phases match their mirror',()=>{
  assert.equal(tracks.length,128)
  for(const [i,t] of tracks.entries()){
    const mode=t.arena?'arena':'race'
    const a=course(i,false,mode),b=course(i,true,mode)
    reflected(a.nodes,b.nodes)
    reflected(a.obstacles,b.obstacles)
    if(t.objectType===1)reflected([...supports(a)],[...supports(b)])
    assert.equal(buildScene(a).staticCount,buildScene(b).staticCount,t.name)
    if(!a.propsAt)continue
    const cells=assets.get(t.propArt).data.readUInt32BE(20)/64*8
    for(let tick=0;tick<1800;tick++){
      const left=a.propsAt(tick),right=b.propsAt(tick)
      reflected(left,right)
      for(const q of left){
        assert.ok(q.frame>=0&&q.frame<cells,t.name+' #'+q.index+' frame '+q.frame)
        // The desert pit waits for a kart in the quicksand. Timed
        // lava, bombs, stars and volcanic rocks leave the screen by design.
        if(q.hidden)assert.equal(q.type,138)
      }
      for(const [index,record] of t.props.entries()){
        if(![130,132,151,162].includes(record[3]))
          assert.ok(left.some(o=>o.index===index),t.name+' #'+index+' missing at '+tick)
      }
    }
  }
})
test('Every Classic and Horizons pipe tests contact across zones, with submersion taking priority',()=>{
  for(const [i,t] of tracks.entries())if(t.pipeCuts)for(const mirror of [false,true]){
    const r=solo(i,mirror),initial=structuredClone(r.players[0])
    r.tick=100
    for(const [slot,o] of r.road.obstacles.entries()){
      const sector=(Math.floor(slot/4)+1)%r.road.pipes.length
      r.road.pipeSector=()=>sector
      const p=r.players[0]=Object.assign(structuredClone(initial),o,{pipeSector:sector,v:0,shield:0})
      step(r,new Map())
      if(r.road.surface(o.x,o.y)===34){
        assert.ok(p.water>0&&!p.bump)
        continue
      }
      assert.ok(p.bump,t.name+' '+mirror+' #'+slot)
      assert.equal(p.pipeHit,1)
    }
  }
})
test('Single races and series use plant deflection and the active mole slots from GP',()=>{
  for(const [i,t] of tracks.entries())if([3,4].includes(t.objectType)&&!t.grid)
    for(const mirror of [false,true])for(const mode of ['race','series','cup']){
      const r=solo(i,mirror,mode),p=r.players[0]
      // Some anchor groups on Donut Plains 3 are underwater.
      const obj=r.road.obstacles.find((o,n)=>!(n&3)&&r.road.surface(o.x,o.y)!==34)
      const contact=()=>Object.assign(p,obj,{shield:0,coins:7,v:15,dx:0,dy:0,force:0})
      r.tick=100
      contact()
      if(t.objectType===3){
        Object.assign(r.moles.slots[0],{state:1,timer:12})
        step(r,new Map())
        assert.ok(!p.moleTicks&&!p.spin)
        contact()
        Object.assign(r.moles.slots[0],{state:4,z:600,v:0})
      }
      step(r,new Map())
      assert.equal(p.coins,7,t.name)
      if(t.objectType===3)assert.ok(p.moleTicks,t.name)
      else assert.ok(p.fishSpin&&p.spin,t.name)
    }
})
test('Fixed Super Circuit scenery contacts use the displayed anchors in both orientations',()=>{
  for(const [i,t] of tracks.entries())if(t.props)for(const mirror of [false,true]){
    const r=solo(i,mirror)
    r.tick=300
    const objects=r.road.propsAt(r.tick)
    for(const o of objects)if([6,8,10,12,152].includes(o.type)){
      const p={...r.players[0],x:o.x,y:o.y,shield:0,inSpeed:0,inDir:0,inX:0,inY:0}
      circuitContact(r,p,objects)
      assert.ok(p.bump,t.name+' '+mirror+' #'+o.index)
    }
  }
})
test('Fish keep swimming through every zone cut and the lap boundary in both directions',()=>{
  for(const [i,t] of tracks.entries())if(t.fish)for(const mode of ['race','cup','trial']){
    const a=solo(i,false,mode),b=solo(i,true,mode)
    const p=a.players[0],q=b.players[0]
    let previous=courseFish(a,p)
    assert.equal(previous.length,t.obstacles.length)
    for(let k=0;k<a.road.nodes.length+10;k++){
      for(const r of [a,b]){
        const player=r.players[0]
        Object.assign(player,r.road.nodes[k%r.road.nodes.length])
        r.road.updateZone(player)
        r.tick=k+1
        updateSchools(r)
      }
      const next=courseFish(a,p)
      reflected(next,courseFish(b,q))
      assert.equal(next.length,previous.length)
      for(const [idx,o] of next.entries()){
        const old=previous[idx]
        assert.ok(Math.hypot(o.x-old.x,o.y-old.y)<.3,t.name+' '+mode+' tick '+k)
      }
      previous=next
    }
    for(const r of [a,b]){
      const group=Object.values(r.swimmers).at(-1)
      const fish=group.find(o=>o.lift>=0&&o.lift<6.4)
      assert.ok(fish)
      const driver={...r.players[0],x:fish.x,y:fish.y,sector:0}
      fishContact(r,driver)
      assert.ok(driver.spin)
    }
  }
})
