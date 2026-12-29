import fs from 'node:fs'
import assert from 'node:assert/strict'
import {makeBlocks,advanceBlocks} from '../app/games/kart95/castle.mjs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {makeRace,cupLineup,step} from '../app/games/kart95/race.mjs'
import {setExpansions,driverClass,GAS,BRAKE,LEFT,RIGHT,classicItems} from '../app/public/kart95/track.js'

const data=JSON.parse(fs.readFileSync('out/kart95-snes/gp-blocks-horizons.json'))
const source=parsePack(fs.readFileSync((process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/horizons.kart95','utf8')).pack
assert.equal(data.crc,'0x'+source.version)
assert.equal(data.frames.length,3300)
setExpansions([source])
for(const mirror of [false,true]){
  const seats=[3,0,1,2,4,5,6,7].map((driver,id)=>({id,driver,profile:driverClass[driver],online:true,bot:id?1:null}))
  const r=makeRace(cupLineup(seats,'cup'),{mode:'cup',track:15,cc:2,mirror,laps:5,enabled:classicItems,driftTurbo:false})
  const rng={seed:data.seed},blocks=makeBlocks()
  r.itemRandom.seed=data.seed
  const buttons={B:GAS,Y:BRAKE,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT}
  let group,first=null,firstGroup=null,total=0,max=0
  for(let t=r.tick+1;t<data.frames.length;t++){
    const keys=t<0?(t>=-122?GAS:0):[...data.frames[t][0]].reduce((s,k)=>s|buttons[k],0)
    step(r,new Map([[0,{keys}]]))
    if(t<0)continue
    const [,progress,index,seed,slots]=data.frames[t]
    advanceBlocks(blocks,progress>0x8100,rng)
    assert.equal(rng.seed,seed,'random '+t)
    if(!t||t&1)group=r.road.groupAt(progress&127)
    assert.equal(group,index*4,'group '+t)
    if(r.players[0].objectGroup!==index*4)firstGroup??=t
    for(const [i,obj] of r.road.groupObjects(group).entries()){
      const [x,y,z,h,v,phase,timer]=slots[i],b=blocks[i]
      assert.deepEqual([Math.round(obj.x/.4+512),Math.round(obj.y*(mirror?-1:1)/.4+512)],[x,y],'anchor '+t)
      assert.deepEqual([b.z,b.z,b.v,b.phase],[z,h,v,phase],'motion '+t)
      if(phase>0&&phase<5)assert.equal(b.timer,timer,'timer '+t)
      const live=r.castle[i]
      assert.deepEqual([live.v,live.phase],[v,phase],'race '+t)
      if(phase>0&&phase<5)assert.equal(live.timer,timer)
      const error=Math.abs(r.castle[i].z-z)/256
      if(error)first??=t
      total+=error
      max=Math.max(max,error)
    }
  }
  assert.equal(firstGroup,null)
  assert.equal(first,null)
  console.log({mirror,firstGroup,first,mean:total/(4*data.frames.length),max})
}

