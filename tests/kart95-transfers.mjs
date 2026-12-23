import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,cupLineup,step} from '../app/games/kart95/race.mjs'
import {GAS,BRAKE,LEFT,RIGHT,DRIFT,driverClass,classicItems} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
const root='out/kart95-snes/'
const read=name=>JSON.parse(readFileSync(root+name+'.json'))
const {runs,crc}=read('gp-force-irq-cup2-classic')
assert.equal(crc,'0xcd80db86')
const transfers=read('gp-transfer-trace')
const lines=read('gp-line-summary').filter(s=>s.tag==='irq')
assert.equal(transfers.length,64*149)
assert.equal(lines.length,128)
const rom=[0,3,2,5,1,7,4,6],report=[]
for(const mirror of [false,true]){
  const pad={B:GAS,Y:BRAKE,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT,r:DRIFT}
  let idx=0,exact=0
  for(const {driver,actions,seed} of runs){
    const roster=[driver,...rom.filter(n=>n!==driver)].map((d,id)=>({id,driver:d,profile:driverClass[d],online:true,bot:id?1:null}))
    const r=makeRace(cupLineup(roster,'cup'),{mode:'cup',track:10,cc:2,mirror,laps:5,enabled:classicItems,driftTurbo:false})
    while(r.tick< -1)step(r,new Map())
    r.itemRandom.seed=seed
    for(const [count,buttons] of actions){
      const input=new Map([[0,{keys:[...buttons].reduce((v,k)=>v|pad[k],0)}]])
      for(let j=0;j<count&&r.tick<148;j++){
        step(r,input)
        if(!r.tick)continue
        const [side,delay,t,rows]=transfers[idx++]
        assert.deepEqual([side,delay,t],[actions[1][1][1],actions[0][0],r.tick-1])
        const actual=r.queue.dma.transfers
        if(rows===actual)exact++
        if(r.tick===90||r.tick===146){
          const id=[side,delay,r.tick].join('/')
          const ref=lines.find(s=>s.id===id)
          const skip=!(r.queue.mask&8)
          report.push({id,mirror,rows,actual,smoke:transfers[idx][4],skip,reference:ref.pc.startsWith('80ad')})
        }
      }
    }
    idx++
  }
  assert.equal(idx,transfers.length)
  console.log({mirror,exact,total:runs.length*148})
}
assert.equal(report.length,256)
writeFileSync(root+'gp-transfer-comparison.json',JSON.stringify(report,null,2))
assert.deepEqual(report.filter(row=>row.skip!==row.reference),[])
for(const row of report.filter(r=>r.skip))assert.equal(row.rows,row.actual)
