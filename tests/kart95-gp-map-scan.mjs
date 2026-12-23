// Generate with --gp-map-scan on the Horizons early repeat-items run.
// The IRQ snapshot is diagnostic only. LANcade receives just the paddles.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {driverClass,classicItems,GAS,LEFT,RIGHT,FIRE,BACK} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
const dir='out/kart95-snes/',read=file=>JSON.parse(readFileSync(dir+file+'.json'))
const group=process.argv.includes('--holdout')?'holdout':process.argv.includes('--validation')?'validation':'scan'
const prefix=read('gp-repeat-horizons-early'),branches=read('gp-map-'+group)
const mirror=process.argv.includes('--mirror'),flip=mirror?-1:1
const px=x=>Math.round((x/.4+512)*256)
const start=6320,report=[]
assert.equal(branches.length,37)
assert.equal(new Set(branches.map(b=>b.action+b.duration)).size,37)
assert.deepEqual(branches[0].frames,prefix.frames.slice(start,start+50))
for(const b of branches){
  assert.equal(b.keys.length,50)
  assert.equal(b.frames.length,50)
  const seats=prefix.drivers.map((rom,id)=>{
    const driver=[0,3,2,5,1,7,4,6].indexOf(rom)
    return {id,driver,profile:driverClass[driver],online:true,bot:id?1:null}
  })
  const r=makeRace(seats,{mode:'cup',cc:0,track:24,laps:5,enabled:classicItems,mirror})
  r.itemRandom.seed=prefix.seed
  const errors={}
  for(let t=r.tick+1;t<start+b.keys.length;t++){
    const pad=t<0?prefix.countdown[121+t]??'':t<start?prefix.pads[t]:b.keys[t-start]
    const keys=(pad.includes('B')?GAS:0)|(pad.includes('L')?(mirror?RIGHT:LEFT):0)|
      (pad.includes('R')?(mirror?LEFT:RIGHT):0)|(pad.includes('A')?(r.players[0].item===2?BACK:FIRE):0)
    step(r,new Map([[0,{keys}]]))
    if(t<start-1)continue
    const f=t<start?prefix.frames[t]:b.frames[t-start]
    for(const [i,p] of r.players.entries()){
      const [x,y]=i?f[22][i-1]:[f[17]*256,f[18]*256]
      if(px(p.x)!==x||px(p.y*flip)!==y)errors.position??=[t,i,px(p.x)-x,px(p.y*flip)-y]
      if(p.rank!==f[25][i][6])errors.rank??=[t,i,p.rank,f[25][i][6]]
      if(i&&p.cpuStyle!==f[25][i][0])errors.style??=[t,i,p.cpuStyle,f[25][i][0]]
    }
  }
  report.push({name:b.action+b.duration,irq:b.irq[0].toString(16),stalls:b.stalls,errors})
}
writeFileSync(dir+'gp-map-report-'+group+(mirror?'-mirror':'')+'.json',JSON.stringify(report,null,2))
const failures=report.filter(b=>Object.keys(b.errors).length)
console.log(report.length-failures.length,'of',report.length,'passed',failures.map(b=>b.name))
assert.equal(failures.length,0)
