// Run build/kart95-snes.py --hazards for both packs before this comparison.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,classicItems} from '../app/public/kart95/track.js'
import {makeRace,step} from '../app/games/kart95/race.mjs'

const dir='out/kart95-snes/',rows=[]
for(const pack of ['classic','horizons']){
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  const source=parsePack(readFileSync(file,'utf8')).pack
  setExpansions([source])
  const data=JSON.parse(readFileSync(dir+'hazards-'+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.crc,'0x'+source.version)
  assert.equal(data.runs.length,20)
  for(const mirror of [false,true])for(const {index,map,initial,frames} of data.runs){
    const r=makeRace([0,1].map(id=>({id,driver:id*4,profile:0,online:true})),
      {mode:'race',track:index,mirror,cc:1,laps:5,enabled:classicItems,driftTurbo:false})
    assert.equal(r.road.art.id,'map-'+map)
    assert.equal(frames.length,720)
    const row={pack,mirror,index,course:r.road.name,shells:initial.filter(o=>o?.[0]===6).length,
      bananas:initial.filter(o=>o?.[0]===0).length,bounces:0,samples:0,missing:0,mean:0,max:0,first:null}
    const input=new Map()
    while(r.tick< -1)step(r,input)
    assert.equal(r.road.art.matchClock,336)
    let last=initial
    for(const frame of frames){
      step(r,input)
      const actual=r.objects.filter(o=>o.placed)
      if(actual.length!==frame.filter(Boolean).length)row.first??={tick:r.tick,count:actual.length}
      for(const [i,ref] of frame.entries()){
        if(!ref)continue
        const [type,x,y,dx,dy]=ref
        if(type===6&&(dx!==last[i][3]||dy!==last[i][4]))row.bounces++
        const o=actual.find(o=>o.slot===i)
        if(!o){row.missing++;continue}
        const d=Math.hypot(o.x/.4+512-x/256,o.y*(mirror?-1:1)/.4+512-y/256)
        row.mean+=d
        row.max=Math.max(row.max,d)
        row.samples++
        if(d>1e-8||o.kind!==(type===6?3:2)||type===6&&(o.vx!==dx||o.vy!==dy)){
          row.first??={tick:r.tick,i,ref,actual:{...o}}
        }
      }
      last=frame
    }
    row.mean=row.samples?row.mean/row.samples:null
    rows.push(row)
  }
}
writeFileSync(dir+'hazards-comparison.json',JSON.stringify(rows,null,2))
for(const row of rows.filter(r=>r.first&&!r.mirror))console.log(row.course,row.first.tick,row.max,row.missing)
console.log(rows.length,'runs',Object.fromEntries(['shells','bananas','samples','bounces','missing'].map(k=>[k,rows.reduce((s,r)=>s+r[k],0)])))
assert.deepEqual(rows.filter(r=>r.first),[])
