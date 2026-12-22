// Run build/kart95-snes.py with --hops once per pack first.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,tracks,GAS,LEFT,RIGHT,DRIFT} from '../app/public/kart95/track.js'
import {makeRace,step} from '../app/games/kart95/race.mjs'

const dir='out/kart95-snes'
const input={B:GAS,L:LEFT,R:RIGHT,r:DRIFT}
const tau=2*Math.PI
const metrics=errors=>({
  first:errors.findIndex(e=>e>0)+1||null,
  mean:errors.reduce((a,b)=>a+b)/errors.length,
  max:Math.max(...errors)
})
for(const pack of ['classic','horizons']){
  const ref=JSON.parse(readFileSync(dir+'/hops-'+pack+'.json'))
  assert.equal(ref.pack,pack)
  assert.equal(ref.runs.length,48)
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  setExpansions([parsePack(readFileSync(file,'utf8')).pack])
  const track=tracks.findIndex(t=>t.id==='map-7')
  const rows=[]
  for(const {name,driver,profile,initial,actions,frames} of ref.runs){
    const race=makeRace([{id:0,driver,profile,online:true}],{track,cc:1,laps:5,mode:'trial',enabled:0,driftTurbo:false})
    race.tick=0
    const p=race.players[0]
    const [x,y,v,dir,heading,,,,coins]=initial[0]
    Object.assign(p,{x:(x-512)*.4,y:(y-512)*.4,dir:dir*tau/65536-Math.PI/2,
      heading:heading*tau/65536-Math.PI/2,coins,v:v*26/912})
    const pos=race.road.locate(p)
    p.s=pos.s;p.side=pos.side
    const heights=[],vertical=[],positions=[]
    for(const [count,buttons] of actions){
      const keys=[...buttons].reduce((v,k)=>v|input[k],0)
      for(let i=0;i<count;i++){
        step(race,new Map([[0,{keys}]]))
        const [rx,ry,,,,,,,,z,vz]=frames[heights.length][0]
        heights.push(Math.abs((p.hopZ||0)/256-z))
        vertical.push(Math.abs((p.hopV||0)-vz))
        positions.push(Math.hypot(p.x/.4+512-rx,p.y/.4+512-ry))
      }
    }
    assert.equal(heights.length,frames.length)
    rows.push({name,driver,frames:heights.length,height:metrics(heights),velocity:metrics(vertical),position:metrics(positions)})
  }
  writeFileSync(dir+'/hop-comparison-'+pack+'.json',JSON.stringify(rows,null,2))
  console.log(pack,ref.core,rows.length,'runs')
  for(const field of ['height','velocity','position']){
    const max=Math.max(...rows.map(r=>r[field].max))
    console.log(field,'mean',rows.reduce((s,r)=>s+r.frames*r[field].mean,0)/rows.reduce((s,r)=>s+r.frames,0),'peak',max)
  }
  for(const r of rows){
    assert.equal(r.height.max,0,JSON.stringify(r))
    assert.equal(r.velocity.max,0,JSON.stringify(r))
    assert.ok(r.position.max<1e-8,JSON.stringify(r))
  }
}
