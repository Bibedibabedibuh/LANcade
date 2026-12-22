// Run build/kart95-snes.py --fish once per package. The reference receives no writes.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,tracks,GAS} from '../app/public/kart95/track.js'
import {alignTrialStart} from './kart95-trial-start.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'

const dir='out/kart95-snes'
const results=[],sampled=[]
for(const world of ['classic','horizons']){
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+world+'.kart95'
  const {pack}=parsePack(readFileSync(file,'utf8'))
  setExpansions([pack])
  const data=JSON.parse(readFileSync(dir+'/fish-'+world+'.json'))
  assert.equal(data.crc,'0x'+pack.version)
  for(const {index,delay,frames,control,start_clock} of data.runs)for(const usePad of [false,true]){
    const r=makeRace([{id:0,driver:0,profile:0,online:true}],{track:index,mode:'trial',cc:1,laps:5,enabled:0,driftTurbo:false})
    r.tick=0
    const p=r.players[0],input={keys:0},commands=new Map([[0,input]])
    assert.ok(Number.isInteger(start_clock))
    alignTrialStart(r,start_clock)
    const errors=[],log=[],hits=[],actual=[],inputDifferences=[]
    let firstFish=null,fishMax=0
    for(const [[rx,ry,speed,,,face],seed,sector,objects,state,,pad] of frames){
      const x=rx>=32768?rx-65536:rx,y=ry>=32768?ry-65536:ry
      input.keys=r.tick>=delay?GAS:0
      if(Boolean(input.keys)!==Boolean(pad&0x8000))inputDifferences.push(r.tick+1)
      if(usePad)input.keys=pad&0x8000?GAS:0
      step(r,commands)
      if((state===16)!==!!(hits.length%2))hits.push(r.tick)
      if(!!p.spin!==!!(actual.length%2))actual.push(r.tick)
      const px=p.x/.4+512,py=p.y/.4+512
      errors.push(Math.hypot(px-x,py-y))
      const swimmers=r.swimmers?.[p.sector]||r.road.obstacles
      for(const [i,[ox,oy,z]] of objects.entries()){
        const o=swimmers[i]
        const d=Math.hypot(o.x/.4+512-ox/256,o.y/.4+512-oy/256,(o.lift||0)/.4-z/256)
        if(d>1e-8&&!firstFish)firstFish=[r.tick,i]
        fishMax=Math.max(fishMax,d)
      }
      log.push([r.tick,x,y,speed,face,state,px,py,p.v*912/26,p.faceOffset||0,p.spin,sector,p.sector,seed,r.fish?.seed])
    }
    const result={world,index,name:tracks[index].name,delay,control,frames:log.length,hits,actual,firstFish,fishMax,inputDifferences,
      rngMismatch:log.find(a=>a[13]!==a[14])?.[0],sectorMismatch:log.find(a=>a[11]!==a[12])?.[0],
      speed:Math.max(...log.map(a=>Math.abs(a[3]-a[8]))),face:Math.max(...log.map(a=>Math.abs(a[4]-a[9]))),
      first:errors.findIndex(e=>e>1e-8)+1||null,mean:errors.reduce((a,b)=>a+b)/errors.length,max:Math.max(...errors)}
    if(usePad)sampled.push(result)
    else results.push(result)
    console.log(world,index,delay,hits.join('/'),actual.join('/'),firstFish,fishMax.toFixed(3),result.first,result.max.toFixed(6))
    writeFileSync(dir+'/fish-'+(usePad?'pad-':'')+world+'-'+index+'-'+delay+'.json',JSON.stringify(log))
  }
}
writeFileSync(dir+'/fish-comparison.json',JSON.stringify(results,null,2))
writeFileSync(dir+'/fish-pad-comparison.json',JSON.stringify(sampled,null,2))
assert.equal(results.length,39)
for(const row of results){
  assert.deepEqual(row.actual,row.hits)
  assert.ok(row.inputDifferences.length<=1)
  assert.ok(row.max<1e-8&&row.speed<1e-8&&!row.face,JSON.stringify(row))
}
for(const row of sampled){
  assert.deepEqual(row.actual,row.hits)
  assert.ok(row.max<1e-8&&row.speed<1e-8&&!row.face,JSON.stringify(row))
  assert.ok(!row.firstFish&&!row.rngMismatch&&!row.sectorMismatch,JSON.stringify(row))
}
