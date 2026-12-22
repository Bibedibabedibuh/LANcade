// Diagnostic only. Baseline is a free replay. In the second pass the
// ROM decides only whether to keep an old CPU register for one more tick.
// No cartridge positions, forces or angles are copied into the game.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {makeRace,cupLineup,step} from '../app/games/kart95/race.mjs'
import {setExpansions,driverClass,GAS,BRAKE,LEFT,RIGHT,classicItems} from '../app/public/kart95/track.js'
const out='out/kart95-snes/'
const read=name=>JSON.parse(fs.readFileSync(out+name+'.json'))
const {pack}=parsePack(fs.readFileSync('runtime/kart95-packs/horizons.kart95','utf8'))
setExpansions([pack])
const fields=['force','cpuStyle','cpuTarget'],buttons={B:GAS,Y:BRAKE,L:LEFT,R:RIGHT}
const report=[]
for(const {driver,series,jobs} of read('gp-jobs-horizons')){
  const data=read('gp-coast-'+series+'-horizons')
  assert.equal(data.crc,'0x'+pack.version)
  const {cc,initial,frames,pads}=data.runs[driver]
  assert.equal(jobs.length,frames.length)
  for(const isolate of [false,true]){
    const ids=[driver,...[0,1,2,3,4,5,6,7].filter(i=>i!==driver)]
    const seats=ids.map((d,id)=>({id,driver:d,profile:driverClass[d],online:true,bot:id?1:null}))
    const r=makeRace(cupLineup(seats,'cup'),{mode:'cup',track:0,cc,mirror:false,laps:5,enabled:classicItems,driftTurbo:false})
    r.itemRandom.seed=initial[5]
    const [p,...cpus]=r.players
    const row={series,driver,isolate,first:null,firstCpu:null,held:[],other:[]}
    let last
    for(let t=r.tick+1;t<frames.length;t++){
      const keys=t<0?(t>=data.first?GAS:0):[...pads[t]].reduce((s,k)=>s|buttons[k],0)
      step(r,new Map([[0,{keys}]]))
      if(t<0)continue
      const f=frames[t]
      if(Math.hypot(p.x/.4+512-f[17],p.y/.4+512-f[18])>1e-8){row.first=t;break}
      for(const [i,b] of cpus.entries()){
        const [x,y]=f[22][i]
        if(Math.hypot(b.x/.4+512-x/256,b.y/.4+512-y/256)>1e-8)row.firstCpu??=[t,i+1]
        if(!t||row.firstCpu)continue
        for(const [k,name] of fields.entries()){
          const ref=jobs[t][i][k],prev=jobs[t-1][i][k],got=b[name]??0
          if(got===ref)continue
          if(prev===ref&&last[i][k]===ref){
            row.held.push([t,i+1,name,got,prev])
            if(isolate)b[name]=last[i][k]
          }else if(row.other.length<3)row.other.push([t,i+1,name,got,ref])
        }
      }
      last=cpus.map(b=>fields.map(k=>b[k]??0))
    }
    if(isolate)assert.equal(row.first,null,'Unexplained player divergence in '+series+' '+driver)
    console.log(series,driver,isolate,row.first,row.firstCpu,row.held.length,row.held.slice(0,3),row.other.slice(0,1))
    report.push(row)
  }
}
fs.writeFileSync(out+'gp-jobs-comparison.json',JSON.stringify(report,null,2))
