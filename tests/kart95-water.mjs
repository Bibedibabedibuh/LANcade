// Time trial on Koopa Beach 1. See build/kart95-snes.py --water.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,tracks,GAS,LEFT,RIGHT} from '../app/public/kart95/track.js'
import {rescueSprites} from '../app/public/kart95/rescue.js'
import {alignTrialStart} from './kart95-trial-start.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'

const dir='out/kart95-snes'
const {pack,runs}=JSON.parse(readFileSync(dir+'/water-classic.json'))
assert.equal(pack,'classic')
const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/classic.kart95'
setExpansions([parsePack(readFileSync(file,'utf8')).pack])
const track=tracks.findIndex(t=>t.id==='map-13')
assert.equal(tracks[track].name,'Koopa Beach 1')
// Mirror is a LANcade check against reflected console coordinates.
const mirror=process.argv.includes('--mirror'),flip=mirror?-1:1
const prefix=dir+'/water-'+(mirror?'mirror-':'')
const input={B:GAS,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT}
const signed=v=>v>=32768?v-65536:v
const results=[],latched=[]
for(const {name,profile,initial,actions,frames,pads,visuals,start_clock} of runs)for(const usePad of [false,true]){
  assert.equal(pads.length,frames.length)
  const r=makeRace([{id:0,driver:0,profile,online:true}],{track,cc:1,mirror,laps:5,mode:'trial',enabled:0,driftTurbo:false})
  r.tick=0
    alignTrialStart(r,start_clock)
  const p=r.players[0]
  const [x,y,,facing,heading,,,,coins]=initial[0]
  Object.assign(p,{guideClock:start_clock,x:(x-512)*.4,y:(y-512)*.4*flip,dir:(facing*Math.PI/32768-Math.PI/2)*flip,
    heading:(heading*Math.PI/32768-Math.PI/2)*flip,coins})
  const start=r.road.locate(p)
  p.s=start.s;p.side=start.side
  const events=[],rom=[],errors=[],log=[],differentInput=[],cloudErrors=[]
  for(const [count,buttons] of actions){
    const external=[...buttons].reduce((v,k)=>v|input[k],0)
    for(let i=0;i<count;i++){
      const pad=pads[r.tick]
      const sampled=(pad&0x8000?GAS:0)|(pad&0x200?input.L:0)|(pad&0x100?input.R:0)
      if(external!==sampled)differentInput.push(r.tick+1)
      const keys=usePad?sampled:external
      step(r,new Map([[0,{keys}]]))
      const [rx,ry,v,,,,,tile,,,,state]=frames[r.tick-1][0]
      const cloud=visuals[r.tick-1][0],top=rescueSprites(p).top
      const visible=y=>y!=null&&y> -32&&y<112?y:null
      if(visible(cloud)!==visible(top))cloudErrors.push([r.tick,cloud,top,p.water,p.lakituExit])
      const mode=p.rescue?6:p.water>0?8:p.water<0||p.waterExit?2:0
      if((rom.at(-1)?.[1]??0)!==state)rom.push([r.tick,state])
      if((events.at(-1)?.[1]??0)!==mode)events.push([r.tick,mode])
      const px=p.x/.4+512,py=p.y*flip/.4+512
      errors.push(Math.hypot(px-signed(rx),py-signed(ry)))
      log.push([r.tick,signed(rx),signed(ry),v,tile,state,px,py,p.v*912/26,mode])
    }
  }
  assert.equal(log.length,frames.length)
  writeFileSync(prefix+(usePad?'pad-':'')+name+'.json',JSON.stringify(log))
  const rows=usePad?latched:results
  rows.push({name,rom,events,differentInput,cloudErrors,first:errors.findIndex(e=>e>1e-8)+1||null,mean:errors.reduce((s,n)=>s+n)/errors.length,max:Math.max(...errors)})
}
console.log(JSON.stringify(results))
writeFileSync(prefix+'comparison.json',JSON.stringify(results,null,2))
writeFileSync(prefix+'pad-comparison.json',JSON.stringify(latched,null,2))
assert.equal(results.length,8)
for(const row of results){
  assert.deepEqual(row.events,row.rom,row.name)
  // Two external input changes miss one console poll. Report both paths
  // so the comparison cannot silently compensate for input latency.
  assert.ok(row.differentInput.length<=1,row.name)
  assert.ok(row.max<1e-8,row.name)
}
for(const row of latched){
  assert.deepEqual(row.cloudErrors,[],row.name)
  assert.deepEqual(row.events,row.rom,row.name)
  assert.ok(row.max<1e-8,row.name)
}
