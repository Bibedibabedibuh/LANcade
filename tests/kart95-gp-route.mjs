// Compare the entire GP field past launch. Only the recorded input
// bits enter step(). The ROM data never set positions, pace or rank.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {makeRace,cupLineup,step} from '../app/games/kart95/race.mjs'
import {setExpansions,driverClass,GAS,BRAKE,LEFT,RIGHT,classicItems} from '../app/public/kart95/track.js'
import {scale,turnUnit} from '../app/public/kart95/physics.js'
const out='out/kart95-snes/'
const control=process.argv.includes('--check')
const holdout=process.argv.includes('--holdout')
const wall=process.argv.includes('--wall')
const pass=process.argv.includes('--pass')
const mix=process.argv.includes('--mix')
assert.ok([control,holdout,wall,pass,mix].filter(Boolean).length<=1)
const prefix='gp-route'+(mix?'-mix':pass?'-pass':wall?'-wall':holdout?'-holdout':control?'-check':'')
const length=mix?768:pass?600:holdout||wall?720:control?640:0
const rows=[]
for(const pack of ['classic','horizons']){
 const data=JSON.parse(fs.readFileSync(out+prefix+'-'+pack+'.json'))
 const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
 const source=parsePack(fs.readFileSync(file,'utf8')).pack
 assert.equal(data.pack,pack)
 assert.equal(data.crc,'0x'+source.version)
 assert.equal(data.runs.length,16)
 setExpansions([source])
 for(const {cc,driver,name,grid,pads,frames,stalls} of data.runs)for(const mirror of [false,true]){
   const ids=[driver,...[0,1,2,3,4,5,6,7].filter(i=>i!==driver)]
   const seats=ids.map((d,id)=>({id,driver:d,profile:driverClass[d],online:true,bot:id?1:null}))
   const r=makeRace(cupLineup(seats,'cup'),{mode:'cup',track:0,cc,mirror,laps:5,enabled:classicItems,driftTurbo:false})
   r.itemRandom.seed=0
   const {pace,anchors}=r.road.art.navigation
   assert.deepEqual(pace,data.limits.slice(0,anchors.length))
   assert.deepEqual(r.players.map(p=>[0,3,2,5,1,7,4,6][p.driver]),grid)
   assert.equal(frames.length,length||(driver===0||driver===4?1800:480))
   assert.equal(pads.length,frames.length-data.first)
   const flip=mirror?-1:1,buttons={B:GAS,Y:BRAKE,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT}
   const motion=grid.map(()=>({sum:0,max:0,issues:{},route:null}))
   for(let t=r.tick+1;t<frames.length;t++){
     const keys=[...pads[t-data.first]||''].reduce((s,k)=>s|buttons[k],0)
     step(r,new Map([[0,{keys}]]))
     if(t<0)continue
     assert.equal(t,r.tick)
     for(const [i,p] of r.players.entries()){
       const v=motion[i],ref=frames[t][i]
       const [x,y,speed,heading,dx,dy,force,target,style,rank,zone,lap]=ref
       const ax=p.x/.4+512,ay=p.y*flip/.4+512,e=Math.hypot(ax-x,ay-y)
       v.sum+=e;v.max=Math.max(v.max,e)
       const check=(field,actual,expected)=>{
         if(!(Math.abs(actual-expected)<1e-8))v.issues[field]??=[t,actual,expected]
       }
       if(i&&!p.cpuStart)v.route??=t
       check('position',e,0)
       check('speed',p.v/scale,speed)
       check('heading',Math.round((p.heading*flip+Math.PI/2)/turnUnit)<<16>>16,heading)
       check('dx',p.dx||0,dx)
       check('dy',(p.dy||0)*flip,dy)
       check('force',p.force||0,force)
       if(i){
         check('target',p.cpuTarget,target)
         check('style',p.cpuStyle,style)
       }
       check('rank',p.rank,rank)
       check('zone',p.zone,zone)
       check('lap',p.linePass,lap)
     }
   }
   for(const v of motion){
     v.mean=v.sum/frames.length
     delete v.sum
     const ts=Object.values(v.issues).map(q=>q[0])
     v.first=ts.length?Math.min(...ts):null
   }
   rows.push({pack,name,cc,driver,mirror,length:frames.length,stalls,motion})
 }
}
fs.writeFileSync(out+prefix+'-comparison.json',JSON.stringify(rows))
for(const row of rows.filter(q=>!q.mirror)){
 console.log(row.pack,row.cc,row.driver,row.name,row.motion.map(v=>v.first==null?'OK':v.first+Object.keys(v.issues)[0].slice(0,2)).join(' '))
}

// Preserve the first failure of every field and the trajectory error for
// each seat. Historical measurements are optional on a fresh checkout.
const beforeFile=out+prefix+'-before.json'
const baseline=fs.existsSync(beforeFile)?JSON.parse(fs.readFileSync(beforeFile,'utf8')):[]
const key=r=>[r.pack,r.cc,r.driver,r.mirror].join('/')
const old=new Map(baseline.map(r=>[key(r),r]))
assert.equal(rows.length,64)
assert.equal(new Set(rows.map(key)).size,64)
if(baseline.length)assert.equal(old.size,rows.length)
const pixels=n=>n<1e-8?'0':n.toFixed(5).replace('.',',')
const fields=v=>v?[pixels(v.mean),pixels(v.max),v.first??'–']:['k. A.','k. A.','k. A.']
const report=['# GP-Fahrvergleich '+prefix,'',
 'Abweichung der Position in Kartenpixeln. Der erste Fehler berücksichtigt auch alle anderen geprüften Felder. Grün ist Schritt 0. Sitz 1 ist der menschliche Fahrer.','',
 '| Paket | cc | Fahrer-ID | Richtung | Sitz | Ø vorher | Max. vorher | Erster Fehler vorher | Ø jetzt | Max. jetzt | Erster Fehler jetzt | Felder beim ersten Fehler |',
 '|---|---|---|---|---|---|---|---|---|---|---|---|']
for(const row of rows){
 const prior=old.get(key(row))
 if(baseline.length)assert.equal(prior?.length,row.length)
 row.motion.forEach((v,i)=>{
   const failures=Object.keys(v.issues).filter(k=>v.issues[k][0]===v.first)
   report.push('| '+[row.pack,row.cc?100:50,row.driver,row.mirror?'Mirror':'Normal',i+1,
     ...fields(prior?.motion[i]),...fields(v),failures.join(', ')||'–'].join(' | ')+' |')
 })
}
fs.writeFileSync(out+prefix+'-report.md',report.join('\n')+'\n')
for(const mirror of [false,true]){
 const cases=rows.filter(q=>q.mirror===mirror)
 const exact=cases.filter(r=>r.motion.every(v=>v.first==null)).length
 const steps=cases.reduce((sum,r)=>sum+r.length*8,0)
 const mean=cases.reduce((sum,r)=>sum+r.length*r.motion.reduce((s,v)=>s+v.mean,0),0)/steps
 const max=Math.max(...cases.flatMap(r=>r.motion.map(v=>v.max)))
 console.log(prefix,mirror?'Mirror':'Normal',steps,'kart steps',exact,'/ 32 exact, mean',mean,'max',max)
 assert.equal(exact,32)
 assert.ok(cases.every(r=>r.motion.every(v=>v.route==null)))
}

