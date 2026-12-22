// Run after build/kart95-snes.py. Both simulations start at the cartridge coordinates.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,tracks,angle,GAS,BRAKE,LEFT,RIGHT,DRIFT} from '../app/public/kart95/track.js'
import {makeRace,step} from '../app/games/kart95/race.mjs'
const dir='out/kart95-snes'
const {core,runs}=JSON.parse(readFileSync(dir+'/reference.json'))
const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/classic.kart95'
setExpansions([parsePack(readFileSync(file,'utf8')).pack])
const track=tracks.findIndex(t=>t.id==='map-7')
const tau=Math.PI*2
const input={B:GAS,Y:BRAKE,L:LEFT,R:RIGHT,r:DRIFT}
const degrees=a=>Math.abs(angle(a))*360/tau
const rms=data=>Math.sqrt(data.reduce((s,n)=>s+n*n,0)/data.length)
const metrics=[]
for(const {name,profile,initial,actions,frames} of runs){
  const pair=initial.length>1
  const race=makeRace(initial.map((_,id)=>({id,online:true,profile})),{track,cc:1,laps:5,mode:pair?'race':'trial',enabled:0,driftTurbo:false})
  race.tick=0
  // Isolate dynamics from optional LANcade item fields and static scenery.
  race.pickups=[]
  race.road.obstacles=[]
  race.players.forEach((p,i)=>{
    const [x,y,v,dir,heading,,,tile,coins]=initial[i]
    Object.assign(p,{x:(x-512)*.4,y:(y-512)*.4,dir:dir*tau/65536-Math.PI/2,
      heading:heading*tau/65536-Math.PI/2,coins,v:v*26/912})
    const pos=race.road.locate(p)
    p.s=pos.s;p.side=pos.side
  })
  let frame=0
  const positions=[],speeds=[],directions=[],slips=[],faces=[],history=[]
  for(const [count,buttons] of actions){
    const inputs=new Map(buttons.split('/').map((keys,id)=>[id,{keys:[...keys].reduce((v,k)=>v|input[k],0)}]))
    for(let i=0;i<count;i++){
      step(race,inputs)
      const ref=frames[frame++]
      const samples=[]
      race.players.forEach((p,j)=>{
        const [x,y,v,dir,heading,face]=ref[j]
        assert.equal(p.coins,ref[j][8],name+' / '+frame+' coins')
        const px=p.x/.4+512,py=p.y/.4+512
        const base=(p.dir+Math.PI/2)*65536/tau
        const travel=base+angle(p.heading-p.dir)*65536/tau
        const facing=base+(p.faceOffset||0)
        positions.push(Math.hypot(px-x,py-y))
        speeds.push(p.v*912/26-v)
        directions.push(degrees((base-dir)*tau/65536))
        slips.push(degrees((travel-base-heading+dir)*tau/65536))
        faces.push(degrees((facing-face)*tau/65536))
        samples.push([px,py,p.v*912/26,base,travel,facing,p.rack||0,race.road.surface(p.x,p.y),p.coins])
      })
      history.push(samples)
    }
  }
  writeFileSync(dir+'/'+name+profile+'.json',JSON.stringify(history))
  const row={name,profile,frames:frame,position:rms(positions),speed:rms(speeds),steering:rms(directions),slip:rms(slips),facing:rms(faces),max:Math.max(...positions)}
  metrics.push(row)
}
console.log(core,'| RMS position (px), speed (raw), steering, slip, facing (degrees), worst position (px)')
for(const m of metrics)console.log(m.name,m.profile,...Object.values(m).slice(3).map(n=>n.toFixed(3)))
writeFileSync(dir+'/comparison.json',JSON.stringify(metrics,null,2))
assert.equal(metrics.length,20)
for(const row of metrics){
  assert.ok(Math.max(row.max,row.speed,row.slip,row.steering,row.facing)<1e-8,
    'Outside the SNES reference tolerance: '+JSON.stringify(row))
}
