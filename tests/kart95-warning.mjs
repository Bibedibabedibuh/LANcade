// Run --warning on Classic and Horizons and --water on Classic first.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,GAS,LEFT,RIGHT} from '../app/public/kart95/track.js'
import {alignTrialStart} from './kart95-trial-start.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'

const dir='out/kart95-snes',rows=[]
const inputs={B:GAS,L:LEFT,R:RIGHT}
for(const pack of ['classic','horizons']){
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  setExpansions([parsePack(readFileSync(file,'utf8')).pack])
  for(const tag of pack==='classic'?['warning','water']:['warning']){
    const {runs,crc}=JSON.parse(readFileSync(dir+'/'+tag+'-'+pack+'.json'))
    if(tag==='warning'){
      assert.equal(crc,pack==='classic'?'0xcd80db86':'0x590679e5')
      assert.equal(runs.filter(r=>r.control).length,2)
    }
    for(const {name,start_clock,warning,frames,actions,control} of runs){
      const r=makeRace([{id:0,driver:0,profile:0,online:true}],{track:tag==='water'?10:0,cc:1,laps:5,mode:'trial',enabled:0,driftTurbo:false})
      r.tick=0
      alignTrialStart(r,start_clock)
      const p=r.players[0],events=[],rom=[],errors=[],log=[],flag=[]
      p.guideClock=start_clock
      assert.ok(r.road.bearing&&r.road.art.warningArt)
      for(const [count,key] of actions){
        const keys=[...key].reduce((a,b)=>a|inputs[b],0)
        for(let i=0;i<count;i++){
          step(r,new Map([[0,{keys}]]))
          const [clock,active,mode,x,y,tile]=warning[r.tick-1]
          assert.equal(p.guideClock,clock&255)
          if(active!==rom.length%2)rom.push(r.tick)
          if(!!p.wrong!==!!(events.length%2))events.push(r.tick)
          const [rx,ry,v,dir]=frames[r.tick-1][0]
          const signed=v=>v>=32768?v-65536:v
          const error=Math.hypot(p.x/.4+512-signed(rx),p.y/.4+512-signed(ry))
          errors.push(error)
          const o=p.warning
          const show=[0xdc2e,0xdc3c,0xdc56,0xdc74].includes(mode)
          if(show&&(!o||o.x!==x||o.y!==y||tile!==0xe23f+2*(Math.floor((o.age-2)/17)&1))||
            !show&&o?.age>=2)flag.push(r.tick)
          log.push([r.tick,rx,ry,v,p.x/.4+512,p.y/.4+512,p.v*912/26,dir,Math.round(p.dir*32768/Math.PI+16384)<<16>>16,
            active,!!p.wrong,x,y,o?.x,o?.y,mode,p.impact,Math.round((p.heading*32768/Math.PI+16384))<<16>>16,Math.round(p.dir*32768/Math.PI+16384+(p.faceOffset||0))<<16>>16,p.push,p.lean,p.slide,r.road.bearing(p),p.zone])
        }
      }
      const discrepancy=Math.max(...log.map(r=>Math.max(
        Math.abs(r[6]-r[3]),Math.abs(r[8]-r[7]),Math.abs(r[17]-frames[r[0]-1][0][4]),Math.abs(r[18]-frames[r[0]-1][0][5]))))
      const row={pack,tag,name,control,discrepancy,frames:log.length,rom,events,flag,first:errors.findIndex(e=>e>1e-8)+1||null,
        max:Math.max(...errors),mean:errors.reduce((a,b)=>a+b)/errors.length}
      rows.push(row)
      console.log(pack,name,row.first,row.max.toFixed(5),rom.join('/'),events.join('/'),flag.length,flag[0]||'-')
      writeFileSync(dir+'/warning-'+tag+'-'+pack+'-'+name+'.json',JSON.stringify(log))
    }
  }
}
writeFileSync(dir+'/warning-comparison.json',JSON.stringify(rows,null,2))
assert.equal(rows.length,24)
for(const row of rows){
  assert.deepEqual(row.events,row.rom,row.name)
  assert.deepEqual(row.flag,[],row.name)
  if(row.tag==='warning')assert.ok(Math.max(row.max,row.discrepancy)<1e-8,JSON.stringify(row))
}
