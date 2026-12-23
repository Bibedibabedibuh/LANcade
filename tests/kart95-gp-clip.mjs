// Bowser Castle 1, Classic. Vary only the buttons before the two
// block rows separate. Never import IRQ timing or positions into play.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {driverClass,classicItems,GAS,LEFT,RIGHT} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
const read=name=>JSON.parse(readFileSync('out/kart95-snes/gp-'+name+'.json'))
const ref=read('load-right-finish'),checks=read('clip-check')
assert.equal(checks.length,25)
assert.equal(new Set(checks.map(c=>c.pads.join('/'))).size,25)
const seats=ref.drivers.map((rom,id)=>{
  const driver=[0,3,2,5,1,7,4,6].indexOf(rom)
  return {id,driver,profile:driverClass[driver],online:true,bot:id?1:null,
    gridRank:ref.grid[id],cpuPriority:ref.priority[id]/2}
})
const px=x=>Math.round((x/.4+512)*256)
const totals={}
for(const mirror of [false,true])for(const {button,length,start,pads,frames} of checks){
  const group=[0,2,6].includes(length)?'regression':'control'
  const count=totals[group+(mirror?'-mirror':'')]??={runs:0,failed:0,position:0,cpu:0,jobs:0,rank:0}
  const flip=mirror?-1:1,errors={}
  const r=makeRace(seats,{mode:'cup',track:3,cc:0,laps:5,enabled:classicItems,mirror})
  r.itemRandom.seed=ref.seed
  assert.equal(start,6797)
  assert.equal(frames.length,104)
  assert.equal(pads.length,frames.length)
  for(let t=r.tick+1;t<start+frames.length;t++){
    const pad=t<0?(t>=-121?ref.countdown[121+t]:''):t<start?ref.pads[t]:pads[t-start]
    const keys=(pad.includes('B')?GAS:0)|(pad.includes('L')?(mirror?RIGHT:LEFT):0)|
      (pad.includes('R')?(mirror?LEFT:RIGHT):0)
    step(r,new Map([[0,{keys}]]))
    if(t<0)continue
    const f=t<start?ref.frames[t]:frames[t-start]
    for(const [i,p] of r.players.entries()){
      const [x,y]=i?f[22][i-1]:[256*f[17],256*f[18]]
      if(px(p.x)!==x||px(p.y*flip)!==y)errors[i?'cpu':'position']??=t
      if(p.rank!==f[25][i][6])errors.rank??=t
      if(i&&t>=start&&[p.cpuStyle,p.force??0,p.cpuTarget].some((v,j)=>v!==f[25][i][j]))errors.jobs??=t
    }
  }
  console.log(JSON.stringify({group,mirror,button,length,errors}))
  count.runs++
  if(Object.keys(errors).length)count.failed++
  for(const key of Object.keys(errors))count[key]++
}
console.table(totals)
assert.equal(Object.values(totals).reduce((sum,c)=>sum+c.failed,0),0)
