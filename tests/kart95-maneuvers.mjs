// Predeclared control set. Never plan from the result of a simulation.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {setExpansions,tracks,driverClass,GAS,BRAKE,LEFT,RIGHT,DRIFT} from '../app/public/kart95/track.js'

const coast=process.argv.includes('--bump-control')
const acceptance=process.argv.includes('--acceptance-v1')
const bump=coast||process.argv.includes('--bump-check')
const holdout=process.argv.includes('--terrain-holdout')
const terrain=holdout||process.argv.includes('--terrain-check')
const stripe=process.argv.includes('--stripe-check')
const check=process.argv.includes('--wall-check')
const wall=check||process.argv.includes('--wall')
const dir='out/kart95-snes/',prefix=acceptance?'acceptance-v1':coast?'bump-control':bump?'bump-check':holdout?'terrain-holdout':terrain?'terrain-check':stripe?'stripe-check':check?'hop-wall-check-v1':wall?'hop-wall-v1':'maneuvers-v1'
const controls={B:GAS,Y:BRAKE,L:LEFT,R:RIGHT,r:DRIFT}
const cases=[]
if(bump){
  const plans=JSON.parse(fs.readFileSync(new URL('./kart95-circuit-inputs.json',import.meta.url)))
  const series=coast?'circuit-coast-input-':'circuit-input-'
  const fixed=plans[series+'classic']
  const decode=s=>Object.keys(controls).filter(k=>parseInt(s,32)&controls[k]).join('')
  const other=plans[series+'horizons']
  const routes=coast?[[6,1177,8,1716],[7,1019,14,2644],[17,1559,16,396]]:[[2,1184,8,1709],[6,1170,16,389]]
  for(const [a,t,b,u] of routes){
    for(const offset of [-3,-2,-1,0,1,8,9,10]){
      const plan=(input,index,at)=>{
        const keys=[...input[index].slice(0,at+30)].map(decode)
        keys[at+offset]+='r'
        return {driver:0,index,name:'bump'+offset,keys}
      }
      cases.push({classic:plan(fixed,a,t),horizons:plan(other,b,u)})
    }
  }
}else if(terrain){
  for(const index of [0,1,6,9])for(let driver=0;driver<8;driver++)for(const turn of ['L','R']){
    const jumps=holdout?[77,155,221,272]:[81,167,213,268]
    const keys=Array.from({length:320},(_,t)=>'B'+(t>=(holdout?14:10)?turn:'')+(jumps.includes(t)?'r':''))
    cases.push({driver,index,name:'terrain',keys})
  }
}else if(stripe){
  for(let driver=0;driver<8;driver++)for(const turn of ['L','R'])for(const jump of [false,true]){
    const keys=Array.from({length:540},(_,t)=>'B'+turn+(jump&&[42,132,244,368,453].includes(t)?'r':''))
    cases.push({driver,index:0,name:jump?'jump-circle':'circle',keys})
  }
}else if(check){
  for(let driver=0;driver<8;driver++)for(const t of [70,74,79,82,85,89,92,96]){
    const keys=[...Array(t).fill('B'),...Array(25).fill('BRr'),...Array(10).fill('BLr'),...Array(15).fill('B')]
    cases.push({driver,index:15,name:'control',keys})
  }
}else if(wall){
  for(const driver of [4,5,6,7])for(let t=73;t<=96;t++){
    if(t===78)continue
    const keys=[...Array(t).fill('B'),...Array(25).fill('BLr'),...Array(10).fill('BRr'),...Array(15).fill('B')]
    cases.push({driver,index:15,name:'wall',keys})
  }
}else for(let index=0;index<20;index++)for(const offset of [0,5]){
  const driver=(index+offset+(acceptance?2:0))%8
  const turn=offset?'R':'L',counter=offset?'L':'R'
  const add=(name,...segments)=>cases.push({index,driver,name,keys:segments.flatMap(([n,key])=>Array(n).fill(key))})
  if(acceptance){
    add('brake',[83,'B'],[16,'Y'],[7,''],[29,'B'])
    add('steer',[61,'B'],[19,'B'+turn],[6,''],[23,'B'+counter],[22,'B'])
    add('jump',[67,'B'],[2,'Br'],[22,'B'],[1,'Br'],[31,'B'])
    add('drift',[65,'B'],[30,'B'+turn+'r'],[17,'B'+counter+'r'],[26,'B'])
    continue
  }
  add('brake',[76,'B'],[11,''],[17,'Y'],[18,'B'])
  add('steer',[68,'B'],[13,'B'+turn],[9,'B'],[17,'B'+counter],[15,'B'])
  add('jump',[73,'B'],[3,'Br'],[32,'B'])
  add('drift',[78,'B'],[25,'B'+turn+'r'],[10,'B'+counter+'r'],[15,'B'])
}
assert.equal(cases.length,coast?24:bump?16:terrain?64:stripe?32:check?64:wall?92:160)
const allFields=['xy','speed','force','dx','dy','dir','heading','rack','slide','lean','height','vertical','line','lap']
const limit=1e-8
const rows=[]
for(const pack of ['classic','horizons']){
  const runs=bump?cases.map(pair=>pair[pack]):cases
  const input=dir+prefix+'-input-'+pack+'.json'
  if(process.argv.includes('--plan')){
    if(fs.existsSync(input))assert.deepEqual(JSON.parse(fs.readFileSync(input)),runs)
    else fs.writeFileSync(input,JSON.stringify(runs),{flag:'wx'})
    continue
  }
  const {pack:source}=parsePack(fs.readFileSync((process.env.LANCADE_KART95_PACKS||'app/kart95-packs')+'/'+pack+'.kart95','utf8'))
  setExpansions([source])
  const data=JSON.parse(fs.readFileSync(dir+prefix+'-'+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.crc,'0x'+source.version)
  assert.equal(data.mode,'trial')
  assert.equal(data.cc,100)
  assert.equal(data.runs.length,cases.length)
  for(const [number,ref] of data.runs.entries()){
    const {index,driver,name,keys,frames}=ref
    assert.deepEqual({index,driver,name,keys},runs[number])
    assert.equal(frames.length,keys.length)
    for(const mirror of [false,true])rows.push(compare(pack,ref,mirror))
  }
}
function compare(pack,ref,mirror){
  const {index,driver,name,keys,frames,initial}=ref
  const race=makeRace([{id:0,driver,profile:driverClass[driver],online:true}],{track:index,mode:'trial',cc:1,laps:5,mirror,enabled:0,driftTurbo:false})
  while(race.tick< -1)step(race,new Map())
  const p=race.players[0],flip=mirror?-1:1
  const xy=()=>[512+p.x/.4,512+p.y*flip/.4]
  const angle=v=>Math.round((v*flip+Math.PI/2)*32768/Math.PI)<<16>>16
  assert.equal(race.road.art.id,'map-'+ref.map)
  assert.ok(xy().every((v,k)=>Math.abs(v-initial[k])<limit))
  const metrics=Object.fromEntries(allFields.map(k=>[k,{first:null,mean:0,max:0}]))
  let first=null
  for(const [t,f] of frames.entries()){
    const [clock,,,x,y,v,d,h,line,lap,,,buttons,dx,dy,rack,slide,lean,force,,,height,vertical]=f
    assert.equal(clock,337+t)
    const bits=[...keys[t]].reduce((b,k)=>b|controls[k],0)
    const mask=mirror?(bits&~3)|((bits&1)<<1)|((bits&2)>>1):bits
    step(race,new Map([[0,{keys:mask}]]))
    const [u,w]=xy()
    const delta={xy:Math.hypot(u-x,w-y),speed:p.v*912/26-v,force:(p.force||0)-force,
      dx:(p.dx||0)-dx,dy:flip*(p.dy||0)-dy,dir:angle(p.dir)-d,heading:angle(p.heading)-h,
      rack:flip*(p.rack||0)-rack,slide:(flip*(p.slide||0)-slide)<<16>>16,lean:(flip*(p.lean||0)-lean)<<16>>16,
      height:(p.rescue?p.rescueZ*256:p.water||p.waterExit?p.waterZ:p.rampZ||p.hopZ||0)-height,vertical:(p.water||p.waterExit?p.waterV:(p.skipV??(p.rampZ?p.rampV:p.hopV)??0))-vertical,line:p.linePass-line,lap:(p.gate?p.lap:-1)-lap}
    for(const key of allFields){
      const metric=metrics[key],value=Math.abs(delta[key])
      assert.ok(Number.isFinite(value))
      metric.mean+=value/frames.length
      metric.max=Math.max(metric.max,value)
      if(value>limit){
        metric.first??=t
        first??={t,key,delta:delta[key],pad:buttons,zone:f[20],tile:f[19]}
      }
    }
  }
  return {pack,index,course:tracks[index].name,driver,profile:p.profile,name,mirror,steps:frames.length,first,metrics,
    turn:keys.find(k=>/[LR]/.test(k))?.match(/[LR]/)[0]}
}
if(rows.length){
  const baseline=process.argv.includes('--before')
  const file=dir+prefix+(baseline?'-calibrated-before':'-comparison')+'.json'
  fs.writeFileSync(file,JSON.stringify(rows),{flag:baseline?'wx':'w'})
  for(const pack of ['classic','horizons'])for(const mirror of [false,true])for(const name of new Set(rows.map(c=>c.name))){
    const group=rows.filter(r=>r.pack===pack&&r.mirror===mirror&&r.name===name)
    assert.equal(group.length,coast?3:bump?2:terrain?64:stripe?16:check?64:wall?92:40)
    const failed=group.filter(r=>r.first)
    console.log(pack,mirror?'mirror':'normal',name,group.length-failed.length,'/ '+group.length,failed.slice(0,4).map(r=>[r.index,r.driver,r.steps-50,r.first.key,r.first.t].join(':')).join(' '))
  }
  if(!baseline){
    const path=dir+prefix+'-calibrated-before.json'
    const before=fs.existsSync(path)?JSON.parse(fs.readFileSync(path)):null
    const report=['# '+prefix,'','100 cc · Zeitfahren · 0 Münzen · Schritt 0 bei Grün. M bezeichnet die Spiegelprüfung gegen die transformierte ROM-Spur.','',
      '| Paket | Strecke | Fahrer-ID | Test | Schritte | Vorher, erster Fehler | Jetzt, erster Fehler |',
      '|---|---|---|---|---:|---|---|']
    const result=r=>!r?'–':r.first?r.first.key+' @ '+r.first.t:'OK'
    if(before)assert.equal(before.length,rows.length)
    for(const [i,r] of rows.entries()){
      const old=before?.[i]
      if(old)for(const k of ['pack','index','driver','mirror','name','steps'])assert.equal(old[k],r[k])
      report.push('| '+[r.pack,r.course,r.driver,r.name+' '+(r.turn??'')+(r.mirror?' M':''),r.steps,result(old),result(r)].join(' | ')+' |')
    }
    fs.writeFileSync(dir+prefix+'-report.md',report.join('\n')+'\n')
    assert.equal(rows.filter(r=>r.first).length,0,'See '+file)
  }
}
