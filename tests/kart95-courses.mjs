// Run build/kart95-snes.py --navigation for both packs first.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,tracks,GAS,angle} from '../app/public/kart95/track.js'
import {rescueSprites} from '../app/public/kart95/rescue.js'
import {alignTrialStart} from './kart95-trial-start.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'

const dir='out/kart95-snes'
const results=[]
const signed=v=>v>=32768?v-65536:v
const unit=Math.PI/32768
for(const pack of ['classic','horizons']){
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  setExpansions([parsePack(readFileSync(file,'utf8')).pack])
  const {runs}=JSON.parse(readFileSync(dir+'/courses-'+pack+'.json'))
  assert.equal(runs.length,20)
  for(const {name,profile,initial,actions,frames,visuals} of runs){
    const track=Number(name)
    assert.deepEqual(actions,[[720,'B']])
    const r=makeRace([{id:0,driver:0,profile,online:true}],{track,cc:1,laps:5,mode:'trial',enabled:0,driftTurbo:false})
    r.tick=0
    alignTrialStart(r)
    const p=r.players[0]
    const [x,y,v,facing,heading,,,,coins]=initial[0]
    assert.equal(v,0)
    assert.ok(r.road.art.navigation)
    assert.deepEqual([p.x,p.y,p.dir,p.heading,p.coins],[(x-512)*.4,(y-512)*.4,facing*unit-Math.PI/2,heading*unit-Math.PI/2,coins])
    const commands=new Map([[0,{keys:GAS}]])
    const events=[],rom=[],errors=[],log=[],visualErrors=[]
    let checked=0,heightError=0
    let returned,landing
    for(const [ref] of frames){
      step(r,commands)
      const [rx,ry,speed,dir,,,,tile,,height,,state,zone,tx,ty,td]=ref
      const mode=[4,6,10].includes(state)
      if(mode!==!!(rom.length%2))rom.push(r.tick)
      if(!!p.rescue!==!!(events.length%2))events.push(r.tick)
      const px=p.x/.4+512,py=p.y/.4+512
      errors.push(Math.hypot(px-signed(rx),py-signed(ry)))
      if(p.rescue)heightError=Math.max(heightError,Math.abs(height-p.rescueZ))
      if(p.fall||p.water>0||p.lakituExit){
        const [cloud,kart]=visuals[r.tick-1]
        const pose=rescueSprites(p)
        const visible=y=>y!=null&&y> -32&&y<112?y:null
        const driver=pose.hidden?null:visible(70-pose.shift)
        // The entry frame still shows the previous road sprite including
        // its one-line suspension movement. The falling pose starts next tick.
        if(visible(pose.top)!==visible(cloud)||p.fall&&p.rescue<=p.fall.duration&&driver!==visible(kart)){
          visualErrors.push([r.tick,cloud,pose.top,kart,driver])
        }
        checked++
      }
      if(r.tick===rom[1])returned=[signed(rx),signed(ry),dir]
      if(r.tick===events[1])landing=[px,py,Math.round(angle(p.dir+Math.PI/2)/unit)]
      log.push([r.tick,signed(rx),signed(ry),speed,tile,state,px,py,p.v*912/26,p.rescue||0,
        zone,p.zone,tx,ty,td,dir,Math.round(angle(p.dir+Math.PI/2)/unit),height,p.rescueZ||0])
    }
    const speedError=Math.max(...log.map(a=>Math.abs(a[3]-a[8])))
    const turnError=Math.max(...log.map(a=>Math.abs((a[15]-a[16])<<16>>16)))
    const error=landing&&returned?Math.hypot(landing[0]-returned[0],landing[1]-returned[1]):null
    const first=errors.findIndex(e=>e>1e-8)+1||null
    const mean=errors.reduce((a,b)=>a+b)/errors.length
    const max=Math.max(...errors)
    results.push({pack,track,name:tracks[track].name,rom,events,returned,landing,error,first,mean,max,speedError,turnError,heightError,visualErrors,checked})
    writeFileSync(dir+'/course-'+pack+'-'+track+'.json',JSON.stringify(log))
    console.log(pack,track,tracks[track].name,rom.join('/'),events.join('/'),first,mean.toFixed(2),max.toFixed(2),error?.toFixed(2)??'')
  }
}
writeFileSync(dir+'/course-comparison.json',JSON.stringify(results,null,2))
assert.equal(results.length,40)
for(const row of results){
  assert.deepEqual(row.events,row.rom,row.name)
  assert.equal(row.heightError,0,row.name)
  assert.deepEqual(row.visualErrors,[],row.name)
  assert.ok(Math.max(row.max,row.speedError,row.turnError)<1e-8,JSON.stringify(row))
}
const recoveries=results.filter(row=>row.rom.length>=2)
assert.equal(recoveries.length,14)
for(const row of recoveries){
  assert.equal(row.landing[2],row.returned[2],row.name)
  assert.ok(row.error<1e-8,JSON.stringify(row))
}
