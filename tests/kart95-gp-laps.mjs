import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {makeRace,advanceLap,step} from '../app/games/kart95/race.mjs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {driverClass,classicItems,GAS,LEFT,RIGHT} from '../app/public/kart95/track.js'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
const dir='out/kart95-snes/'
const read=name=>JSON.parse(readFileSync(dir+name+'.json')).runs
const rows=[]
for(const [pack,start] of [['classic',0],['horizons',24]]){
  const courses=read('gp-complete-'+pack)
  const audit=read('gp-laps-'+pack)
  assert.equal(audit.length,5)
  for(const [heat,ref] of audit.entries()){
    const src=courses[heat]
    for(const key of ['heat','course','pads','seed','grid','xy','countdown','finish','line','result','points','standing','stalls'])assert.deepEqual(ref[key],src[key])
    const seats=ref.drivers.map((rom,id)=>{
      const driver=[0,3,2,5,1,7,4,6].indexOf(rom)
      return {id,driver,profile:driverClass[driver],online:true,bot:id?1:null,gridRank:ref.grid[id]}
    })
    for(const mode of ['path','mirror','inputs','clock']){
      const r=makeRace(seats,{mode:'cup',track:start+heat,cc:0,laps:5,enabled:classicItems,mirror:mode==='mirror'})
      r.itemRandom.seed=ref.seed
      const path=mode==='path'||mode==='mirror'
      const stats={pack,heat,mode,steps:src.frames.length,checks:0,mismatches:0,first:null,finish:null}
      let next=0,expected
      for(let t=path?0:r.tick+1;t<src.frames.length;t++){
        const f=src.frames[t]
        if(path){
          // Feed ROM coordinates to the real crossing routine in isolation.
          r.tick=t
          for(const [id,p] of r.players.entries()){
            const prev=p.y
            const [x,y]=id?f[22][id-1]:[f[17]*256,f[18]*256]
            p.x=(x/256-512)*.4
            p.y=(y/256-512)*.4*(r.settings.mirror?-1:1)
            if(p.finish==null)advanceLap(r,p,prev,p.s)
          }
        }else{
          const k=t<0?(ref.countdown[121+t]??''):ref.pads[t]
          if(mode==='clock'&&ref.stalls.includes(t))r.queue.delay++
          step(r,new Map([[0,{keys:(k.includes('B')?GAS:0)|(k.includes('L')?LEFT:0)|(k.includes('R')?RIGHT:0)}]]))
          if(t<0)continue
        }
        if(ref.crossings[next]?.[0]===t)expected=ref.crossings[next++][1]
        for(const [id,p] of r.players.entries()){
          const [line,lap]=expected[id]
          const credit=p.gate?p.lap:-1
          stats.checks++
          if(line!==p.linePass||lap!==credit){
            stats.mismatches++
            stats.first??={t,id,line,lap,actual:[p.linePass,credit]}
          }
        }
      }
      assert.equal(next,ref.crossings.length)
      const p=r.players[0]
      stats.finish=p.finish
      const splits=ref.times.map((time,i)=>(Math.floor(time/100)-Math.floor((ref.times[i-1]??0)/100))*10)
      stats.times=p.finish===ref.times[4]/10&&p.best===Math.min(...splits)&&JSON.stringify(p.splits)===JSON.stringify(splits)
      rows.push(stats)
      if(stats.first||!stats.times)console.log(pack,heat,mode,stats.first,stats.times,p.splits,splits)
    }
  }
}
writeFileSync(dir+'gp-laps-report.json',JSON.stringify(rows,null,2))
for(const mode of ['path','mirror','clock','inputs']){
  const a=rows.filter(r=>r.mode===mode)
  console.log(mode,a.filter(r=>r.times&&!r.first).length,'/ 10',a.reduce((n,r)=>n+r.checks,0),'samples')
}
assert.ok(rows.every(r=>r.times&&!r.first),'see gp-laps-report.json')
