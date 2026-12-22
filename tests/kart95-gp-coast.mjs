// GP through the line and 240 steps beyond it. Start at the grid,
// never restore WRAM positions or read an expected command into step().
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {mixer} from './kart95-audio-mixer.mjs'
import {finishFlag} from '../app/public/kart95/guide.js'
import {cameraPose} from '../app/public/kart95/camera.js'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {makeRace,cupLineup,step} from '../app/games/kart95/race.mjs'
import {setExpansions,driverClass,GAS,BRAKE,LEFT,RIGHT,classicItems} from '../app/public/kart95/track.js'
const out='out/kart95-snes/'
const comparison=[]
const probe=process.argv.includes('--probe'),check=process.argv.includes('--check')
const verify=process.argv.includes('--verify'),fast=process.argv.includes('--fast')
assert.ok(Number(probe)+Number(check)+Number(verify)+Number(fast)<=1)
const prefix='gp-coast'+(fast?'-fast':verify?'-verify':probe?'-probe':check?'-check':'')
for(const pack of ['classic','horizons']){
 const source=parsePack(fs.readFileSync((process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95','utf8')).pack
 setExpansions([source])
 const data=JSON.parse(fs.readFileSync(out+prefix+'-'+pack+'.json'))
 assert.equal(data.pack,pack)
 assert.equal(data.crc,'0x'+source.version)
 assert.equal(data.runs.length,8)
 for(const {cc,driver,grid,pads,frames,initial,keys:requested,stalls} of data.runs)for(const mirror of [false,true]){
   if(fast){
     assert.equal(cc,2)
     assert.deepEqual(requested,pads)
     assert.deepEqual(stalls,[])
   }
   const ids=[driver,...[0,1,2,3,4,5,6,7].filter(i=>i!==driver)]
   const seats=ids.map((d,id)=>({id,driver:d,profile:driverClass[d],online:true,bot:id?1:null}))
   const r=makeRace(cupLineup(seats,'cup'),{mode:'cup',track:0,cc,mirror,laps:5,enabled:classicItems,driftTurbo:false})
   assert.deepEqual(r.players.map(p=>[0,3,2,5,1,7,4,6][p.driver]),grid)
   assert.equal(pads.length,frames.length)
   r.itemRandom.seed=initial[5]
   const flip=mirror?-1:1,buttons={B:GAS,Y:BRAKE,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT}
   const angle=a=>Math.round((a*flip+Math.PI/2)*32768/Math.PI)<<16>>16
   const p=r.players[0],line=frames.findIndex(f=>f[20]>=133)
   const result={pack,driver,cc,mirror,line,count:frames.length,approach:null,crossing:null,stopped:null,first:null,mean:0,peak:0,errors:{},camera:{},contacts:[]}
   assert.ok(line>0)
   assert.equal(frames.length-line,241)
   const sound=mixer(source.audio)
   let finish
   for(let t=r.tick+1;t<frames.length;t++){
     const keys=t<0?(t>=data.first?GAS:0):[...pads[t]].reduce((s,k)=>s|buttons[k],0)
     if(r.done){result.stopped=t;break}
     step(r,new Map([[0,{keys}]]))
     if(t<0)continue
     if(p.finish!=null){
       result.crossing??=t
       finish??=[p.finish,p.rank,...p.splits]
       assert.deepEqual([p.finish,p.rank,...p.splits],finish)
     }
     if(verify&&pack==='classic'&&(driver===1||driver===5)&&t===337){
       assert.equal(p.dx,-725)
       const recoil=frames[t][22].slice(0,2).map((bot,i)=>[0,1].map(k=>frames[t+1][22][i][k]-bot[k]))
       assert.deepEqual(r.players.slice(1,3).map(a=>[a.dx,a.dy*flip]),recoil)
     }
     if(verify){
       if(pack==='classic'&&driver===2&&t===2074)
         assert.deepEqual([p.contactLock,angle(p.dir),p.dx,p.dy*flip],[8,-32601,-44,106])
       if(pack==='classic'&&driver===7&&t===1437)assert.equal(p.coins,2)
       if(pack==='horizons'&&driver===5&&t===1704)assert.equal(angle(p.dir),-7370)
     }
     if(probe){
       if(pack==='horizons'&&driver===0&&t===5948){
         const cpu=r.players[1]
         assert.deepEqual([cpu.cpuStart,cpu.dx,cpu.dy*flip,cpu.cpuLock],[true,177,18,7])
       }
       if(pack==='classic'&&driver===0&&t===2781)assert.equal(p.force,1)
       if(pack==='classic'&&driver===0&&t===5558)
         assert.deepEqual([p.gpOut,p.dx,p.dy*flip,p.slide*flip],[true,-194,-612,16896])
       if(pack==='classic'&&driver===3&&t===2704)
         assert.equal(r.players[3].faceOffset*flip,-8190)
       if(pack==='horizons'&&driver===6&&t===2011)
         assert.deepEqual([angle(p.dir),angle(p.heading)],[18411,27648])
       if(pack==='horizons'&&driver===2&&t===5230){
         assert.equal(r.players[7].cpuStart,true)
         assert.equal(r.players[7].faceOffset*flip,19840)
       }
     }
     if(check&&pack==='horizons'&&driver===1&&t===7019)
       assert.deepEqual([angle(p.dir),p.rack*flip],[10278,88])
     if(check&&pack==='classic'){
       if(driver===1&&t===1604)assert.equal(p.force,255/16)
       if(driver===1&&t===2891)assert.equal(angle(p.heading),-12032)
       if(driver===4&&t===4637)assert.deepEqual([p.coins,p.dx,p.dy*flip,p.slide*flip],[0,291,-814,5923])
     }
     const f=frames[t],d=Math.hypot(p.x/.4+512-f[17],p.y*flip/.4+512-f[18])
     assert.ok(Number.isFinite(d))
     if(t<line||line<0){if(d>1e-8)result.approach??=t;continue}
     if(d>1e-8)result.first??=t-line
     result.mean+=d/(frames.length-line)
     result.peak=Math.max(result.peak,d)
     assert.equal(f[24].length,9)
     const pose=cameraPose(p,mirror),age=t-line
     function reg(name,v,w){if(v!==w)result.camera[name]??=[age,v,w]}
     if(age===0||age===3||age===70||age===240){
       await sound.send({...r,phase:'running',round:1},p)
     }
     if(age){
       const flag=finishFlag(age)
       assert.equal(flag.x<<16>>16,f[25][1])
       assert.equal(flag.y<<16>>16,f[25][2])
       const prev=frames[t-1][24]
       ;[pose.cx,pose.cy,pose.h,pose.vScroll,p.camera[2]<<16>>16].forEach((v,i)=>reg('reg'+i,v,prev[i]))
     }
     ;[pose.a,pose.b,pose.c,pose.d].forEach((v,i)=>reg('hdma'+i,0x4000+2*v,f[24][5+i]))
     if(f[23][12]===7)result.contacts.push(age)
     if(Math.max(0,(p.contactLock||0)-1)!==f[23][12])result.errors.lock??=[age,p.contactLock,f[23][12]]
     const actual=[p.dx||0,(p.dy||0)*flip,p.force||0,angle(p.dir),angle(p.heading),
       (angle(p.dir)+(p.faceOffset||0)*flip)<<16>>16,(p.rack||0)*flip,(p.slide||0)*flip,(p.lean||0)*flip,p.v*912/26,p.finishPad,p.rank]
     const expected=[...f[23].slice(0,9),f[19],f[23][11],f[10]]
     for(const [i,name] of ['dx','dy','force','dir','heading','face','rack','slip','lean','speed','pad','rank'].entries()){
       if(!(Math.abs(actual[i]-expected[i])<1e-8))result.errors[name]??=[t-line,actual[i],expected[i]]
     }
   }
   if(result.approach===null){
     assert.equal(result.stopped,null)
     assert.equal(p.gpAge,240)
     assert.equal(p.splits.length,5)
     assert.equal(p.finishTick,line)
     assert.equal(p.gpOut,frames[line+2][7]===0xc078)
     const command=frames[line][25][0]
     assert.equal(command,p.gpOut?11:9)
     assert.equal(sound.events.length,1)
     assert.equal(sound.events[0].key,command===9?'checkered':'defeat')
     assert.equal(sound.events[0].start,line+68)
   }
   comparison.push(result)
 }
}
fs.writeFileSync(out+prefix+'-comparison.json',JSON.stringify(comparison))
const history=out+prefix+'-before.json'
const before=fs.existsSync(history)?JSON.parse(fs.readFileSync(history)):[]
const fmt=n=>n<1e-8?'0':n.toFixed(5).replace('.',',')
const report=['# Grand Prix · Zieleinfahrt und Ausrollen','',
  'Anfahrt ab Grün, danach 241 Messpunkte ab dem Zielschritt. Positionsfehler in Kartenpixeln. Ein früherer Messabbruch steht separat. Die beiden Kontrollspalten zeigen den ersten Unterschied nach der Linie für Fahrwerte und Kamera. Die JSON-Datei führt Ist und Soll einzeln auf.','',
  '| Paket | Fahrer | cc | Anfahrt | Zielschritt ROM / Spiel | Vorher Ende / Mittel / Maximum | Jetzt erster XY-Fehler / Mittel / Maximum | Fahrt | Kamera | Kartkontakt |',
  '|---|---:|---:|---|---|---|---|---|---|---|']
for(const mirror of [false,true]){
  const rows=comparison.filter(r=>r.mirror===mirror)
  assert.equal(rows.reduce((n,r)=>n+r.count,0),fast?103879:verify?103899:probe?103412:check?102090:102103)
  const clean=rows.filter(q=>q.approach===null)
  assert.ok(clean.length>=(verify||check?15:16))
  for(const q of clean){
    assert.equal(q.first,null)
    assert.equal(q.line,q.crossing)
    assert.deepEqual(q.errors,{})
    assert.deepEqual(q.camera,{})
  }
  if(fast)assert.deepEqual(clean.flatMap(q=>q.contacts),[12])
  if(check)assert.deepEqual(clean.flatMap(q=>q.contacts).sort((a,b)=>a-b),[0,124,166,196,228])
  console.log(prefix,mirror?'Mirror':'Normal',clean.length+'/16',clean.length*241,'samples')
}
for(const row of comparison.filter(r=>!r.mirror)){
  const reverse=comparison.find(q=>q.mirror&&q.pack===row.pack&&q.driver===row.driver)
  for(const k of ['approach','crossing','stopped','first'])assert.equal(reverse[k],row[k])
  for(const k of ['mean','peak'])assert.ok(Math.abs(reverse[k]-row[k])<1e-8)
  const old=before.find(q=>!q.mirror&&q.pack===row.pack&&q.driver===row.driver)
  const prior=!old?'–':old.stopped!=null?'Abbruch +'+(old.stopped-old.line):'voll / '+fmt(old.mean)+' / '+fmt(old.peak)
  const first=v=>Object.keys(v).length?Math.min(...Object.values(v).map(q=>q[0])):'gleich'
  report.push('| '+[row.pack,row.driver,[50,100,150][row.cc],row.approach??'gleich',row.line+' / '+(row.crossing??'–'),prior,
    (row.first??'gleich')+' / '+fmt(row.mean)+' / '+fmt(row.peak),first(row.errors),first(row.camera),row.contacts.join(', ')||'–'].join(' | ')+' |')
}
fs.writeFileSync(out+prefix+'-report.md',report.join('\n')+'\n')
