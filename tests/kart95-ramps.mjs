// Ghost Valley 3, independent input runs from build/kart95-snes.py --ramps.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,GAS} from '../app/public/kart95/track.js'
import {makeRace,step} from '../app/games/kart95/race.mjs'

const dir='out/kart95-snes'
const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/classic.kart95'
setExpansions([parsePack(readFileSync(file,'utf8')).pack])
const {runs}=JSON.parse(readFileSync(dir+'/ramps.json'))
const rows=[]
for(const {name,profile,frames,actions} of runs){
  const r=makeRace([{id:0,driver:0,profile,online:true}],{track:17,cc:1,laps:5,mode:'trial',enabled:0,driftTurbo:false})
  r.tick=0
  const p=r.players[0],events=[],rom=[],errors=[]
  let peak=0,speed=0,vertical=0
  for(const [count,key] of actions)for(let i=0;i<count;i++){
    step(r,new Map([[0,{keys:key==='B'?GAS:0}]]))
    const [x,y,v,,,,,,,z,vz,state]=frames[r.tick-1][0]
    if((state===2)!==!!(rom.length%2))rom.push(r.tick)
    if(!!p.rampZ!==!!(events.length%2))events.push(r.tick)
    if(state===2||p.rampZ){
      vertical=Math.max(vertical,Math.abs((p.rampZ||0)/256-z),Math.abs((p.rampV||0)-vz))
      peak=Math.max(peak,z)
    }
    speed=Math.max(speed,Math.abs(v-p.v*912/26))
    errors.push(Math.hypot(p.x/.4+512-x,p.y/.4+512-y))
  }
  assert.equal(errors.length,756)
  rows.push({name,rom,events,peak,speed,vertical,first:errors.findIndex(e=>e>1e-8)+1||null,
    max:Math.max(...errors),mean:errors.reduce((a,b)=>a+b)/errors.length})
}
writeFileSync(dir+'/ramp-comparison.json',JSON.stringify(rows,null,2))
assert.equal(rows.length,15)
for(const row of rows){
  assert.equal(row.rom.length,2)
  assert.deepEqual(row.events,row.rom)
  assert.ok(Math.max(row.speed,row.vertical,row.max)<1e-8,JSON.stringify(row))
}
console.log(rows.length,'ramp runs verified')
