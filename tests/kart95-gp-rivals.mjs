// End-to-end GP runs. Only initial conditions and latched pad samples
// enter step(). The independent component tests use their own operands.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {makeRace,cupLineup,step} from '../app/games/kart95/race.mjs'
import {setExpansions,tracks,driverClass,GAS,BRAKE,LEFT,RIGHT,classicItems} from '../app/public/kart95/track.js'
const out='out/kart95-snes/'
// The console stores negative positions beyond the northern bank as
// unsigned 16.16 words. Keep the fractional map pixels when decoding.
const coordinate=v=>v>=32768?v-65536:v
const control=process.argv.includes('--control')
const holdout=process.argv.includes('--holdout')
const audit=process.argv.includes('--audit')
const margin=process.argv.includes('--margin')
const fastAudit=process.argv.includes('--fast-audit')
const fastCheck=fastAudit||process.argv.includes('--fast-check')
const coastFast=process.argv.includes('--coast-fast')
const fast=coastFast||fastCheck||process.argv.includes('--fast')
assert.ok(process.argv.filter(v=>['--fast','--fast-check','--fast-audit','--coast-fast'].includes(v)).length<=1)
const contact=process.argv.includes('--contact')
assert.ok([control,holdout,audit,margin,contact,fast].filter(Boolean).length<=1)
const fields=['dx','dy','force','dir','heading','face','rack','slip','lean','speed','coins','rank']
const cup=process.argv.includes('--cup-index')?Number(process.argv[process.argv.indexOf('--cup-index')+1]):0
assert.ok([0,1,2,3].includes(cup)&&(!cup||process.argv.includes('--fast')||fastCheck))
const prefix=cup?(fastAudit?'gp-rivals-fast-audit-cup':fastCheck?'gp-rivals-fast-check-cup':'gp-rivals-fast-cup')+cup:coastFast?'gp-rivals-coast-fast':fastAudit?'gp-rivals-fast-audit':fastCheck?'gp-rivals-fast-check':fast?'gp-rivals-fast':contact?'gp-rivals-contact':margin?'gp-rivals-margin':audit?'gp-rivals-audit':holdout?'gp-rivals-holdout':control?'gp-rivals-control':'gp-rivals'
const results=[]
for(const pack of ['classic','horizons']){
 const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
 const source=parsePack(fs.readFileSync(file,'utf8')).pack
 setExpansions([source])
 for(const check of fast||contact||margin||audit||control||holdout?[false]:[false,true]){
 const data=JSON.parse(fs.readFileSync(out+(coastFast?'gp-coast-fast':prefix)+(check?'-check-':'-')+pack+'.json'))
 assert.equal(data.pack,pack)
 assert.equal(data.index,cup*5)
 if(cup)assert.equal(tracks[data.index].id,'map-'+data.map)
 assert.equal(data.crc,'0x'+source.version)
 assert.equal(data.runs.length,8)
 if(coastFast)for(const run of data.runs){
   const end=run.frames.findIndex(f=>f[20]===133)+1
   assert.equal(run.frames.length-end,240)
   for(const field of ['keys','pads','frames'])run[field]=run[field].slice(0,end)
 }
 for(const {cc,driver,grid,pads,frames,initial,keys:requested,stalls} of data.runs)for(const mirror of [false,true]){
   if(cup)assert.equal(frames.length,2100)
   if(fast){
     assert.equal(cc,2)
     if(cup===2&&pack==='classic'){
       const delayed=pads.flatMap((s,i)=>s===requested[i]?[]:[i])
       assert.equal(delayed.length,(fastAudit?[37,42,27,37,36,29,26,41]:fastCheck?[31,24,35,40,24,24,35,41]:[32,30,37,33,40,32,32,41])[driver])
       assert.ok(delayed.every(i=>i%8===7&&pads[i]===requested[i-1]))
     }else assert.deepEqual(requested,pads)
     assert.deepEqual(stalls,[])
   }
   const ids=[driver,...[0,1,2,3,4,5,6,7].filter(i=>i!==driver)]
   const seats=ids.map((d,id)=>({id,driver:d,profile:driverClass[d],online:true,bot:id?1:null}))
   const r=makeRace(cupLineup(seats,'cup'),{mode:'cup',track:data.index,cc,mirror,laps:5,enabled:classicItems,driftTurbo:false})
   assert.deepEqual(r.players.map(p=>[0,3,2,5,1,7,4,6][p.driver]),grid)
   assert.equal(pads.length,frames.length)
   if(r.fish?.shared||r.moles?.shared)assert.equal(r.itemRandom.seed,initial[5])
   else r.itemRandom.seed=initial[5]
   const flip=mirror?-1:1,buttons={B:GAS,Y:BRAKE,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT}
   const observed=[],expected=[],iceStages=new Map()
   const motion=Object.fromEntries(fields.map(key=>[key,{count:0,first:null,mean:0,peak:0}]))
   let iceError=null
   let first=null,firstCPU=null,max=0,total=0,firstZ=null,firstFace=null,maxCPU=0,totalCPU=0
   for(let t=r.tick+1;t<frames.length;t++){
     const keys=t<0?(t>=data.first?GAS:0):[...pads[t]].reduce((s,k)=>s|buttons[k],0)
     step(r,new Map([[0,{keys}]]))
     if(t<0)continue
     const f=frames[t],p=r.players[0]
     if(fastAudit&&cup===2&&pack==='horizons'&&driver===3&&t===345)assert.equal(p.force,f[23][2])
     if(fastAudit&&cup===1){
       if(pack==='classic'){
         if(driver===0&&t===358)assert.equal(r.players[2].rampZ,1008)
         if(driver===3&&t===526)assert.equal(p.fishSpin,0)
         if(driver===7&&t===1625)assert.equal(p.slide*flip,257)
       }else{
         if(driver===0&&t===1441||driver===4&&t===1536)assert.equal(p.moleTicks,1)
         if(driver===5&&t===1351)assert.ok(!p.moleTicks&&p.rampZ===2010)
       }
     }
     if(cup===2&&pack==='horizons'){
       // Compare every transition against the changed Mode 7 map bytes,
       // independently of the block queue and the driver's slip values.
       const changes=[]
       for(const [i,cell] of r.road.broken.entries()){
         const stage=r.road.blockStages[i]
         if(iceStages.get(cell)===stage)continue
         iceStages.set(cell,stage)
         changes.push([cell,[122,123,124,125,8][stage]])
       }
       if(JSON.stringify(changes)!==JSON.stringify(f[24]))iceError??={t,changes,expected:f[24]}
     }
     if(cup===3&&pack==='classic'||cup===1&&pack==='horizons'){
       assert.equal(r.moles.seed,f[5],pack+' mole RNG '+driver+' '+t)
       assert.deepEqual(r.moles.slots.map(({z,state,timer,v})=>[z,state,timer,v]),f[24].map(o=>o.slice(2)),pack+' jumps '+driver+' '+t)
       if(!first){
         assert.deepEqual(r.road.groupObjects(p.objectGroup).map(o=>[Math.round(o.x/.4+512),Math.round(o.y*flip/.4+512)]),f[24].map(o=>o.slice(0,2)),pack+' anchors '+driver+' '+t)
       }
       if(cup===3&&!fastCheck&&(driver===1||driver===5)&&t>=1740&&t<=1865){
         assert.equal(Math.max(0,(p.moleTicks||0)-1),f[25])
         assert.equal(p.moleShakes,f[26])
       }
       if(cup===3&&fastAudit){
         // Donut Plains 3. Check contact timing and vertical state in
         // addition to the planar trajectory, including the mirrored run.
         if(driver===4&&t>=1696&&t<=1706){
           assert.equal(p.hopZ||0,f[23][15])
           assert.equal(p.bump||0,f[23][12])
           assert.equal(Math.max(0,(p.moleTicks||0)-1),f[25])
         }
         if(driver===3&&t===1888){
           assert.equal(p.water,0)
           assert.equal(p.impact,2)
         }
         if(driver===0&&t===2066){
           assert.ok(p.water>0)
           assert.equal(p.waterExit||0,0)
         }
       }
     }
     if(cup===2&&pack==='classic'){
       assert.ok(r.swimmers[p.sector])
       if(!fastCheck){
         assert.equal(r.itemRandom.seed,f[5],pack+' shared fish/attack seed '+driver+' '+t)
         assert.equal(r.rivals.wait,f[1],pack+' rival wait '+driver+' '+t)
       }
       if(!fastCheck&&t===60&&driver===0)assert.deepEqual([p.rank,f[10],p.raceSector],[4,4,-1])
       if(!fastCheck&&t===325&&driver===0)assert.deepEqual([r.players[7].rampZ,f[22][6][2]],[640,640])
     }
     if(fast&&!cup){
       assert.equal(r.tick,t,'A CPU finish cannot stop the remaining human')
       assert.equal(p.linePass,f[20]-128,pack+' line '+driver+' '+t)
       assert.equal(p.lap,Math.max(0,f[20]-128))
       if(t===frames.length-1){
         assert.equal(f[20],133)
         assert.equal(p.finish,t*166/10)
         // Derive the five displayed splits independently from ROM line crossings.
         let previous=0
         const splits=Array.from({length:5},(_,i)=>{
           const tick=frames.findIndex(frame=>frame[20]===129+i)
           assert.ok(tick>0)
           const stamp=Math.floor(tick*166/100)*10
           const split=stamp-previous
           previous=stamp
           return split
         })
         assert.deepEqual(p.splits,splits)
         assert.equal(p.best,Math.min(...splits))
       }
     }
     // A second poison mushroom from the same kart lands on the first.
     // Check the two slots from the last armed tick through their removal.
     if(control&&pack==='classic'&&driver===6&&t>=4191&&t<=4256){
       const live=r.objects.filter(o=>o.rival).sort((a,b)=>a.slot-b.slot)
       assert.equal(f[15].length,t<4256?2:0)
       assert.deepEqual(live.map(o=>[0x1a00+0x80*o.slot,o.armed,o.px,o.py,o.flight??o.z,o.vx,o.vy,o.vz].map(n=>n+0)),
         f[15].map(o=>[o[0],...o.slice(4,11)]),'mushroom collision '+t)
     }
     if(margin&&pack==='classic'){
       if(driver===3&&t>=4438&&t<=4511){
         const q=r.players[6]
         assert.equal(q.rampZ,f[22][5][2])
         if(t===4441)assert.equal(q.cpuJumpPending,true)
         if(t===4475)assert.equal(q.rampZ,1)
       }
       if(driver===6&&t===1363){
         const q=r.players[7]
         assert.deepEqual([q.dx,q.dy*flip],[-821,125])
       }
     }
     if(prefix==='gp-rivals'&&check&&pack==='classic'&&driver===6&&t>=4846&&t<=4848){
       // The projected row stays above the avoidance boundary after landing.
       assert.equal(r.views[0].rows[6],[-143,-135,-128][t-4846])
       assert.equal(r.views[0].visible,true)
     }
     const e=Math.hypot(p.x/.4+512-coordinate(f[17]),p.y*flip/.4+512-coordinate(f[18]))
     assert.ok(Number.isFinite(e))
     if(e>1e-8)first??=t
     // The first wrong position can occur several steps after a wrong
     // steering or force word. Include the finish tick in these checks.
     const sample=f[23]
     assert.equal(sample.length,16)
     const angle=a=>Math.round((a*flip+Math.PI/2)*32768/Math.PI)<<16>>16
     const actual=[p.dx||0,(p.dy||0)*flip,p.force||0,angle(p.dir),angle(p.heading),
       (angle(p.dir)+(p.faceOffset||0)*flip)<<16>>16,(p.rack||0)*flip,
       (p.slide||0)*flip,(p.lean||0)*flip,p.v*912/26,p.coins,p.rank]
     if(cup===3&&pack==='horizons'){
       assert.ok(r.castle.every(b=>b.z===4096))
       if(!fastCheck){
         assert.ok(e<1e-8,driver+' position '+t)
         if(driver===2&&t===935||driver===7&&t===1188)assert.equal(r.players[7].rampZ,f[22][6][2])
         if(driver===0&&t===178)assert.equal(actual[2],sample[2])
         if(driver===2&&t===2025||driver===4&&t===2050)assert.equal(p.skid,sample[9]/2)
       }
       if(!fastCheck&&driver===0&&t===141)assert.equal(actual[2],sample[2])
       if(!fastCheck&&(driver===1||driver===5)&&t===201)assert.equal(actual[7],sample[7])
     }
     for(const [i,name] of fields.entries()){
       const v=actual[i],w=i<9?sample[i]:i===9?f[19]:i===10?sample[13]:f[10]
       const diff=Math.abs(i>=3&&i<=5||i===7||i===8?(v-w)<<16>>16:v-w)
       assert.ok(Number.isFinite(v)&&Number.isFinite(w))
       const stat=motion[name]
       if(diff>1e-8){
         stat.first??=[t,v,w]
         stat.count++
       }
       stat.peak=Math.max(diff,stat.peak)
       stat.mean+=diff/frames.length
     }
     assert.equal(f[22].length,7)
     for(const [i,[x,y,z,face]] of f[22].entries()){
       const bot=r.players[i+1]
       const d=Math.hypot(bot.x/.4+512-coordinate(x/256),bot.y*flip/.4+512-coordinate(y/256))
       assert.ok(Number.isFinite(d))
       totalCPU+=d;maxCPU=Math.max(maxCPU,d)
       if(d>1e-8)firstCPU??=t
       if((bot.rampZ||0)!==z)firstZ??=t
       const yaw=Math.round((bot.dir*flip+Math.PI/2)*32768/Math.PI)+(bot.faceOffset||0)*flip
       if((yaw<<16>>16)!==face)firstFace??=t
     }
     total+=e;max=Math.max(e,max)
     if(f[3]===180)expected.push([t,f[4],frames[t-1][2]])
     if(r.rivals?.tick===t)observed.push([t,r.rivals.id,r.rivals.fired])
   }
   const matches=expected.filter(e=>observed.some(v=>v.every((n,i)=>e[i]===n))).length
   results.push({pack,driver,cc,mirror,iceError,motion,count:frames.length,first,firstCPU,firstZ,firstFace,meanCPU:totalCPU/(7*frames.length),maxCPU,mean:total/frames.length,max,observed,expected,matches})
 }
 }
}
fs.writeFileSync(out+prefix+'-comparison.json',JSON.stringify(results))
const history=out+prefix+(cup===2?'-baseline.json':cup?'-before.json':'-impulse.json')
const before=fs.existsSync(history)?JSON.parse(fs.readFileSync(history)):[]
const complete=results.every(q=>!q.iceError&&q.first==null&&q.firstCPU==null&&q.firstZ==null&&q.firstFace==null&&q.matches===q.expected.length&&q.matches===q.observed.length&&fields.every(k=>q.motion[k].count===0))
const lines=['# GP mit KI-Angriffen', '',
  ...(cup?['Cup '+cup+', je 2.100 Schritte ab Grün. '+(complete?'Alle erfassten Werte dieser Startserie stimmen überein.':'Die Abschlussbedingung ist noch nicht erfüllt.'),'']:[]),
  'Der erste Fehler bezieht sich auf die Spielerposition ab Grün (Schritt 0). Ein Strich kennzeichnet eine fehlende historische Messung. Mittel und Maximum in Kartenpixeln. Treffer zählen übereinstimmende Befehle nach Schritt, Fahrerkennung und Aktion. KI zeigt den ersten Fehler eines der sieben Gegner bei Position, Höhe und Blickrichtung. Das KI-Mittel zählt alle sieben Positionen pro Schritt.','',
  '| Paket | cc | Fahrer | Mirror | Schritte | Erster Fehler vorher → jetzt | Mittel vorher → jetzt | Maximum vorher → jetzt | KI XY / Höhe / Blick | KI-Mittel | KI-Maximum | Befehle vorher → jetzt / ROM | Treffer |',
  '|---|---:|---:|---|---:|---|---|---|---|---|---:|---:|---|---:|']
for(const row of results){
  const {pack,driver,cc,mirror,count,first,firstCPU,mean,max,observed,expected,matches}=row
  const old=before.find(a=>a.count===count&&a.pack===pack&&a.cc===cc&&a.driver===driver&&a.mirror===mirror)
  const value=n=>n==null?'–':n.toFixed(5).replace('.',',')
  const columns=[pack,[50,100,150][cc],driver,mirror?'ja':'nein',count,
    (old?(old.first??'gleich'):'–')+' → '+(first??'gleich'),
    value(old?.mean)+' → '+value(mean),value(old?.max)+' → '+value(max),[firstCPU,row.firstZ,row.firstFace].map(t=>t??'gleich').join(' / '),value(row.meanCPU),value(row.maxCPU),
    (old?.observed.length??'–')+' → '+observed.length+' / '+expected.length,matches]
  lines.push('| '+columns.join(' | ')+' |')
  if(mirror){
    const base=results.find(a=>a.pack===pack&&a.cc===cc&&a.driver===driver&&!a.mirror)
    assert.deepEqual(observed,base.observed)
    assert.equal(first,base.first)
    assert.ok(Math.abs(max-base.max)<1e-8)
    assert.ok(Math.abs(row.maxCPU-base.maxCPU)<1e-8)
    for(const name of fields){
      const metric=row.motion[name],normal=base.motion[name]
      assert.equal(metric.first?.[0],normal.first?.[0],name)
      assert.equal(metric.count,normal.count,name)
      assert.ok(Math.abs(metric.peak-normal.peak)<1e-8,name)
      assert.ok(Math.abs(metric.mean-normal.mean)<1e-8,name)
    }
    assert.equal(firstCPU,base.firstCPU)
    assert.equal(row.firstZ,base.firstZ)
    assert.equal(row.firstFace,base.firstFace)
    assert.ok(Math.abs(row.meanCPU-base.meanCPU)<1e-8)
    assert.ok(Math.abs(mean-base.mean)<1e-8)
  }
}
lines.push('','## Fahrwerte ab Grün einschließlich Zielschritt','',
  'Die Messwerte verwenden die Einheiten der SNES-Register. Die Zeitangaben zählen Rennschritte. Für Winkel zählt die kürzere Distanz im 16-Bit-Kreis. Die Abweichungen umfassen auch alle Folgeschritte nach dem ersten Fehler.','',
  '| Paket | cc | Fahrer | Wert | Erster Fehler | Ist / Soll | Fehlerhafte Schritte | Mittel | Maximum |',
  '|---|---:|---:|---|---:|---|---:|---:|---:|')
for(const row of results.filter(r=>!r.mirror)){
  const fmt=n=>Number(n.toFixed(7)).toString().replace('.',',')
  for(const [name,v] of Object.entries(row.motion)){
    const first=v.first
    lines.push('| '+[row.pack,[50,100,150][row.cc],row.driver,name,first?.[0]??'gleich',
      first?first.slice(1).map(fmt).join(' / '):'–',v.count,fmt(v.mean),fmt(v.peak)].join(' | ')+' |')
  }
}
fs.writeFileSync(out+prefix+'-report.md',lines.join('\n')+'\n')

// Keep the full measurement report even when an acceptance gate fails.
for(const q of results)if(q.iceError){
  const {t,changes,expected}=q.iceError
  assert.deepEqual(changes,expected,'ice '+q.driver+' '+t)
}
for(const mirror of [false,true]){
 const list=results.filter(q=>q.mirror===mirror)
 const sum=fn=>list.reduce((s,q)=>s+fn(q),0)
 const fastHits=cup?[0,fastAudit?2:0,fastAudit?3:fastCheck?2:1,0][cup]:coastFast?4:fastAudit?3:fastCheck?0:1
 assert.equal(sum(q=>q.expected.length),fast?fastHits:contact?46:margin?44:audit?60:control||holdout?48:109)
 assert.equal(sum(q=>q.count),cup?33600:coastFast?100039:fastAudit?98880:fastCheck?100715:fast?100125:contact?84105:margin?84399:audit?84072:holdout?83627:control?84758:168259)
 // Preserve coverage of entire trajectories, not just isolated commands.
 const aligned=list.filter(q=>q.first==null&&q.firstCPU==null&&q.firstZ==null&&q.firstFace==null&&
   q.matches===q.expected.length&&q.matches===q.observed.length)
 const strict=aligned.filter(q=>fields.every(k=>q.motion[k].count===0))
 // The extra courses are diagnostic. Keep their regression limits
 // separate from the all-frames acceptance gate (--strict).
 if(cup&&!process.argv.includes('--strict')){
   const exact=[2100,2100,1e-8,1e-8,0]
   const limits=fastCheck?[
     null,
     [exact,exact],
     [exact,[2100,1125,1e-8,.106,0]],
     [[2100,667,1e-8,.654,0],[2100,1298,1e-8,8.93,0]]
   ]:[
     null,
     [exact,exact],
     [exact,exact],
     [[2100,1376,1e-8,.155,0],[2100,1249,1e-8,12.9,0]]
   ]
   for(const [index,pack] of ['classic','horizons'].entries()){
     const rows=list.filter(q=>q.pack===pack)
     assert.equal(new Set(rows.map(q=>q.driver)).size,8)
     assert.ok(rows.every(q=>fields.every(k=>q.motion[k].count===0)))
     if(limits[cup][index]===exact)assert.equal(strict.filter(q=>q.pack===pack).length,8)
     const [first,bot,xy,cpu,rank]=limits[cup][index]
     assert.ok(rows.every(q=>(q.first??Infinity)>=first&&(q.firstCPU??Infinity)>=bot))
     assert.ok(rows.reduce((s,q)=>s+q.mean,0)/8<xy)
     assert.ok(rows.reduce((s,q)=>s+q.meanCPU,0)/8<cpu)
     assert.ok(rows.reduce((s,q)=>s+q.motion.rank.count,0)<=rank)
   }
   if(cup===2)assert.ok(strict.some(q=>q.pack==='horizons'&&q.driver===7))
   assert.equal(sum(q=>+(q.first==null)),16)
   assert.ok(strict.length>=(fastCheck?[0,16,13,4]:[0,16,16,9])[cup])
   assert.equal(sum(q=>q.matches),fastHits)
   assert.equal(sum(q=>q.observed.length-q.matches),0)
   console.log({cup,mirror,strict:strict.length,humanXY:sum(q=>+(q.first===null)),hits:sum(q=>q.matches),expected:fastHits})
   continue
 }
 const bounds=fast?
   {strict:16,all:16,human:16,hits:fastHits,extra:0,mean:1e-8,cpu:1e-8,peak:1e-8,cpuPeak:1e-8}:
   contact?
   {strict:16,all:16,human:16,hits:46,extra:0,mean:1e-8,cpu:1e-8,peak:1e-8,cpuPeak:1e-8}:
   margin?
   {strict:16,all:16,human:16,hits:44,extra:0,mean:1e-8,cpu:1e-8,peak:1e-8,cpuPeak:1e-8}:
   audit?
   {strict:16,all:16,human:16,hits:60,extra:0,mean:1e-8,cpu:1e-8,peak:1e-8,cpuPeak:1e-8}:
   holdout?
   {strict:16,all:16,human:16,hits:48,extra:0,mean:1e-8,cpu:1e-8,peak:1e-8,cpuPeak:1e-8}:
   control?
   {strict:15,all:15,human:15,hits:48,extra:0,mean:0.159,cpu:0.166,peak:95.855,cpuPeak:84.377}:
   {strict:30,all:30,human:30,hits:105,extra:3,mean:6.651,cpu:1.033,peak:923.202,cpuPeak:287.352}
 assert.ok(aligned.length>=bounds.all)
 assert.ok(strict.length>=bounds.strict)
 // Wall first, then kart, plus a zero-vector contact after a spin
 // and a skid entering the finish on the final tick of a run.
 if(margin)for(const [pack,driver] of [['classic',0],['horizons',2],['classic',7]]){
   assert.ok(strict.some(q=>q.pack===pack&&q.driver===driver),pack+' combined hit or finish')
 }
 // A stopped kart passes its zero vector to a rival during an item
 // spin. Check the subsequent turn back to the driving line as well.
 if(control)for(const [pack,driver] of [['classic',2],['horizons',4]]){
   assert.ok(strict.some(q=>q.pack===pack&&q.driver===driver),pack+' spin then kart contact')
 }
 assert.ok(sum(q=>+(q.first==null))>=bounds.human)
 assert.ok(sum(q=>q.matches)>=bounds.hits)
 assert.ok(sum(q=>q.observed.length-q.matches)<=bounds.extra)
 assert.ok(sum(q=>q.mean*q.count)/sum(q=>q.count)<bounds.mean)
 assert.ok(sum(q=>q.meanCPU*q.count)/sum(q=>q.count)<bounds.cpu)
 assert.ok(Math.max(...list.map(q=>q.max))<bounds.peak)
 assert.ok(Math.max(...list.map(q=>q.maxCPU))<bounds.cpuPeak)
 console.log({mirror,strict:strict.length,aligned:aligned.length,botXY:sum(q=>+(q.firstCPU===null)),z:sum(q=>+(q.firstZ===null)),face:sum(q=>+(q.firstFace===null)),expected:sum(q=>q.expected.length),observed:sum(q=>q.observed.length),matches:sum(q=>q.matches),exact:sum(q=>+(q.first===null)),earliest:Math.min(...list.map(q=>q.first??Infinity))})
}
