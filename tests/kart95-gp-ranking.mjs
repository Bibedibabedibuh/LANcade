// Isolate sector promotion from simulated driving. Feed only coordinates
// from the GP trace. Never seed the standings or sector from ROM output.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,cupLineup,cupOrder} from '../app/games/kart95/race.mjs'
import {driverClass,classicItems} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
const dir='out/kart95-snes/',rom=[0,3,2,5,1,7,4,6],rows=[]
const world=v=>((v>=32768?v-65536:v)-512)*.4
for(const pack of ['classic','horizons'])for(let cup=0;cup<4;cup++)for(const tag of ['','-control','-reserve']){
  const file='gp-slalom'+tag+(cup?'-cup'+cup:'')+'-'+pack
  const {runs,crc}=JSON.parse(readFileSync(dir+file+'.json'))
  assert.equal(crc,pack==='classic'?'0xcd80db86':'0x590679e5')
  assert.equal(runs.length,64)
  for(const {cc,driver,actions,grid,frames,course} of runs){
    const key=[pack,cc,driver,actions[1][1][1],actions[0][0]].join('-')
    assert.equal(frames.length,actions.reduce((s,[n])=>s+n,0))
    const roster=[driver,...rom.filter(n=>n!==driver)].map((d,id)=>({id,driver:d,profile:driverClass[d],online:true,bot:id?1:null}))
    const r=makeRace(cupLineup(roster,'cup'),{mode:'cup',track:(pack==='classic'?0:24)+cup*5,cc,mirror:false,laps:5,enabled:classicItems,driftTurbo:false})
    assert.equal(r.road.art.id,'map-'+(cup?course:7))
    assert.deepEqual(r.players.map(q=>rom[q.driver]),grid)
    let first=null,errors=0,changes=0
    for(const [tick,[,,field]] of frames.entries()){
      assert.equal(field.length,8)
      for(const [i,p] of r.players.entries()){
        p.x=world(field[i][0])
        p.y=world(field[i][1])
        assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y))
      }
      const sorted=r.players.slice().sort(cupOrder(r))
      sorted.forEach((p,i)=>{p.rank=i+1})
      for(const [i,p] of r.players.entries()){
        const rank=field[i][2]
        if(tick&&frames[tick-1][2][i][2]!==rank)changes++
        if(rank!==p.rank){
          errors++
          first??={tick,i,rank,actual:p.rank,zone:p.zone}
        }
      }
    }
    rows.push({pack,cup,key,frames:frames.length,errors,changes,first})
  }
}
assert.equal(new Set(rows.map(r=>r.cup+'-'+r.key)).size,1536)
writeFileSync(dir+'gp-ranking-results.json',JSON.stringify(rows))
for(const pack of ['classic','horizons']){
  const group=rows.filter(r=>r.pack===pack)
  console.log(pack,group.length,group.reduce((n,r)=>n+8*r.frames,0),'ranks',group.reduce((n,r)=>n+r.changes,0),'changes')
}
const failed=rows.filter(r=>r.errors)
console.log(failed.length,'failed',failed.slice(0,3))
assert.equal(failed.length,0)
