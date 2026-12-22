// Natural Match Race pickups. Generate both references with --projectiles.
import {raceTimeline} from '../app/public/kart95/prediction.js'
import {waitOnGrid} from './kart95-match-start.mjs'
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,course,scatteredCoins,classicItems,GAS,BRAKE,FIRE,BACK,LEFT,RIGHT} from '../app/public/kart95/track.js'
import {makeRace,step} from '../app/games/kart95/race.mjs'

let samples=0,sprays=0
const dir='out/kart95-snes',rows=[]
const buttons={B:GAS,Y:BRAKE,A:FIRE,L:LEFT,R:RIGHT,D:0,U:0}
for(const pack of ['classic','horizons']){
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  setExpansions([parsePack(readFileSync(file,'utf8')).pack])
  const data=JSON.parse(readFileSync(dir+'/projectiles-'+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.crc,pack==='classic'?'0xcd80db86':'0x590679e5')
  assert.equal(data.runs.length,25)
  for(const {name,keys,initial,frames,button,back} of data.runs)for(const mirror of [false,true]){
    const flip=mirror?-1:1
    const r=makeRace([0,1].map(id=>({id,driver:id*4,profile:0,online:true})),
      {mode:'race',track:1,cc:1,laps:5,enabled:classicItems,driftTurbo:false,mirror})
    r.tick=0
    waitOnGrid(r,data.clock)
    r.itemRandom.seed=initial[0]
    r.panelPhase=initial[1]
    const issues={},errors=[],[p,q]=r.players
    let missing=0,unexpected=0
    const check=(field,a,b)=>{
      if(!(Math.abs(a-b)<1e-8))issues[field]??=[r.tick-button+1,a,b]
    }
    const timeline=raceTimeline(),local=course(1,mirror,'race')
    let previous,seen=false
    const correction=(target,input)=>{
      // Simulate one missing broadcast, then compare the first six steps
      // after a received coin spray. The guest sees rounded wire values.
      if(target.scatterAge===19){
        const snap=JSON.parse(JSON.stringify({round:1,tick:r.tick,phase:'running',settings:r.settings,players:r.players},
          (_,v)=>typeof v==='number'&&!Number.isInteger(v)?Math.round(v*10000)/10000:v))
        local.syncPanels(r.pickups.map(o=>o.wait?0:1).join(''),true)
        timeline.accept(snap,0)
        previous={snap,id:target.id,copy:structuredClone(snap)}
        seen=true
      }
      if(!previous||previous.id!==target.id||r.tick-previous.snap.tick>6)return
      const now=(r.tick-previous.snap.tick)*1000/60
      for(const driver of [target.id,null]){
        const sample=timeline.sample(now,local,driver,driver===0?input:0)
        const predicted=sample.players[target.id]
        assert.equal(sample.signalTick,r.tick)
        assert.equal(predicted.coins,target.coins)
        assert.deepEqual(scatteredCoins(predicted),scatteredCoins(target),name+' coin spray '+target.scatterAge)
        assert.deepEqual(previous.snap,previous.copy)
        samples++
      }
    }
    const log=[]
    assert.equal(frames.length,button+239)
    assert.equal(frames[button-2][6],0xc000+({green:4,banana:3,red:5})[name.split('-')[0]])
    for(const [index,ref] of frames.entries()){
      const age=index-button+2
      const input=[...keys[index]].reduce((n,k)=>n|(k==='A'&&age>0&&back?BACK:mirror&&k==='L'?RIGHT:mirror&&k==='R'?LEFT:buttons[k]),0)
      step(r,new Map([[0,{keys:input}]]))
      correction(p,input);correction(q,input)
      const [x,y,v,dir,heading,face,status,mode,coins,dx,dy,target,obj]=ref
      const o=r.objects.find(o=>o.owner===1)
      for(const [i,t,a] of [[1,p,[x,y,v,coins,dx,dy]],[2,q,target]]){
        const b=[t.x/.4+512,t.y*flip/.4+512,t.v*912/26,t.coins,t.dx||0,(t.dy||0)*flip]
        a.forEach((value,j)=>check('p'+i+['x','y','v','coins','dx','dy'][j],value,b[j]))
      }
      const angle=a=>Math.round((a*flip+Math.PI/2)*32768/Math.PI)<<16>>16
      check('direction',dir,angle(p.dir))
      check('heading',heading,angle(p.heading))
      check('face',face,(angle(p.dir)+(p.faceOffset||0)*flip)<<16>>16)
      if(age<1)continue
      check('item',status>>>12,p.item?12:p.cycle!=null?(p.flash!=null?8:10):0)
      check('exists',!!obj,!!o)
      if(!o&&obj)missing++
      if(o&&!obj)unexpected++
      if(!obj||!o)continue
      const actual=[(o.x/.4+512)*256,(o.y*flip/.4+512)*256,o.flight??o.z??0,o.vx||0,o.vy||0,o.vz||0]
      actual.forEach((value,j)=>check(['x','y','z','vx','vy','vz'][j],obj[j],value))
      errors.push(Math.hypot(obj[0]-actual[0],obj[1]-actual[1],obj[2]-actual[2])/256)
      log.push([age,...obj.slice(0,7),obj[8],...actual,o.tile,o.bearing])
    }
    if(seen)sprays++
    const row={pack,name,mirror,frames:frames.length,issues,missing,unexpected,compared:errors.length,
      mean:errors.reduce((a,b)=>a+b,0)/errors.length,max:Math.max(...errors)}
    check('compared',frames.filter(f=>f.at(-1)).length,errors.length)
    rows.push(row)
    if(!mirror&&process.env.KART_DEBUG)writeFileSync(dir+'/shot-'+pack+'-'+name+'.json',JSON.stringify(log))
  }
}
writeFileSync(dir+'/projectile-comparison.json',JSON.stringify(rows,null,2))
const baseline=dir+'/projectile-baseline.json'
const old=existsSync(baseline)?JSON.parse(readFileSync(baseline)):[]
const fmt=x=>x==null?'–':x.toFixed(5).replace('.',',')
const report=['# Einzelwürfe aus dem Zweierduell','',
  'Abstände in Kartenpixeln für Frames mit beidseitig vorhandenem Objekt. Fehlende und überzählige Frames stehen getrennt. Der erste Fehler ist relativ zum Auslösen des Items in Frame 1. Negative Werte liegen davor. Mirror verwendet die gespiegelte Eingabe derselben Referenz.','',
  '| Paket | Fahrt | Mirror | Frames | 1. Fehler vorher | Mittel vorher | Max. vorher | fehlt vorher | zu viel vorher | 1. Fehler jetzt | Mittel jetzt | Max. jetzt | fehlt jetzt | zu viel jetzt |',
  '| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |']
function stats(r){
  if(!r)return Array(5).fill('–')
  const steps=Object.values(r.issues).map(v=>v[0])
  return [steps.length?Math.min(...steps):'–',fmt(r.mean),fmt(r.max),r.missing,r.unexpected]
}
for(const r of rows){
  const before=old.find(o=>o.name===r.name&&o.mirror===r.mirror&&o.pack===r.pack)
  report.push('| '+[r.pack,r.name,r.mirror?'ja':'nein',r.frames,...stats(before),...stats(r)].join(' | ')+' |')
}
writeFileSync(dir+'/projectile-report.md',report.join('\n')+'\n')
for(const row of rows)if(!row.mirror&&Object.keys(row.issues).length)console.log(row.pack,row.name,JSON.stringify(row.issues))
assert.equal(sprays,22)
assert.equal(samples,sprays*7*2)
console.log({sprays,samples})
console.log(rows.length,'runs',rows.reduce((s,r)=>s+r.compared,0),'object frames')
assert.deepEqual(rows.filter(r=>Object.keys(r.issues).length),[])
