import fs from 'node:fs'
import assert from 'node:assert/strict'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {makeRace,step,botKeys} from '../app/games/kart95/race.mjs'
import {setExpansions,GAS,BRAKE,LEFT,RIGHT,DRIFT,classicItems} from '../app/public/kart95/track.js'
import {mixer} from './kart95-audio-mixer.mjs'
import {scale,turnUnit} from '../app/public/kart95/physics.js'
const out='out/kart95-snes/'
const mask={B:GAS,Y:BRAKE,L:LEFT,R:RIGHT,r:DRIFT}
const make=(profiles,mirror=false)=>makeRace(profiles.map((profile,id)=>({profile,id,driver:profile+4*id,online:true})),
 {mode:'race',mirror,track:0,cc:1,laps:5,enabled:classicItems,driftTurbo:false})
function loadPack(pack){
 const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
 const source=parsePack(fs.readFileSync(file,'utf8')).pack
 setExpansions([source])
 return source
}
function plan(pack,profiles,sides,starts){
 const r=make(profiles),keys=[]
 r.tick=-1
 const guides=sides.map(side=>({...r,road:{...r.road,at:s=>r.road.at(s,side)}}))
 while(!r.done&&r.players.every(p=>p.finish==null)&&r.tick<14000){
   const input=r.players.map((p,i)=>{
     const v=starts[i]==null||r.tick+1<starts[i]?0:botKeys({...p,bot:2,n:2},guides[i])
     return Object.keys(mask).filter(k=>v&mask[k]).join('')
   })
   keys.push(input)
   step(r,new Map(input.map((s,i)=>[i,{keys:[...s].reduce((v,k)=>v|mask[k],0)}])))
 }
 assert.ok(r.players.some(p=>p.finish!=null))
 return {profiles,sides,starts,keys}
}

const verify=process.argv.includes('--check'),prefix=verify?'duel-check':'duel'
function plans(pack){
 const side=pack==='classic'?0:5
 const cases=[]
 for(const i of [0,1,2,3])for(const port of [0,1]){
   const lag=verify?240:125
   const starts=port?[lag,0]:[0,lag]
   const name=i+'-'+port
   cases.push({name,...plan(pack,[i,i],[side,side],starts)})
 }
 fs.writeFileSync(out+prefix+'-input-'+pack+'.json',JSON.stringify(cases))
}
if(process.argv.includes('--plan')){
 for(const pack of ['classic','horizons']){loadPack(pack);plans(pack)}
 process.exit(0)
}

const historical=process.argv.includes('--historical')
const dir=out+(historical?'pre-duel/':'')
const rows=[]
for(const pack of ['classic','horizons']){
 const source=loadPack(pack)
 const data=JSON.parse(fs.readFileSync(dir+prefix+'-'+pack+'.json'))
 assert.equal(data.pack,pack)
 assert.equal(data.crc,'0x'+source.version)
 assert.equal(data.runs.length,8)
 const plan=JSON.parse(fs.readFileSync(dir+prefix+'-input-'+pack+'.json'))
 assert.equal(new Set(data.runs.map(r=>r.name)).size,8)
 for(const {name,profiles,keys,initial,frames,end} of data.runs)for(const mirror of [false,true]){
   if(!mirror)assert.deepEqual(keys,plan.find(r=>r.name===name).keys)
   if(!historical)assert.equal(end,keys.length-1)
   assert.equal(frames.length,end==null?keys.length:end+337)
   const r=make(profiles,mirror)
   const flip=mirror?-1:1,buttons=mirror?{...mask,L:RIGHT,R:LEFT}:mask
   while(r.tick< -1)step(r,new Map())
   r.itemRandom.seed=initial[0]
   assert.equal(r.panelPhase,initial[1])
   const issues={},errors=[[],[]]
   const angle=d=>Math.round((d*flip+Math.PI/2)/turnUnit)<<16>>16
   const inspect=(p,i,t,k)=>{
     const check=(field,v,expected)=>{
       if(!(Math.abs(v-expected)<1e-8))issues[i+field]??=[t,v,expected]
     }
     const d=Math.hypot(p.x/.4+512-k[0],p.y*flip/.4+512-k[1])
     if(t>=0)errors[i].push(d)
     check('position',d,0)
     check('speed',p.v/scale,k[2])
     check('dir',angle(p.dir),k[3])
     check('heading',angle(p.heading),k[4])
     check('face',angle(p.dir+(p.faceOffset||0)*turnUnit),k[5])
     check('rack',(p.rack||0)*flip,k[6])
     check('coins',p.coins,k[8])
     check('vx',p.dx||0,k[10])
     check('vy',(p.dy||0)*flip,k[11])
     check('force',p.force||0,k[12])
     check('place',p.rank,k[13])
     check('lap',p.linePass,k[14])
     check('time',p.finish==null?-1:Math.round(p.finish*10),k[15]??-1)
     if(t>=0)check('wheel',p.wheelTimer||0,k[17])
     if(t>=0&&p.camera)check('yaw',p.camera[3]<<16>>16,k[20])
   }
   for(const [i,p] of r.players.entries())inspect(p,i,-1,initial[3][i])
   for(const [t,frame] of frames.entries()){
     const input=keys[t]??['BRr','BLr']
     const commands=input.map((s,i)=>[i,{keys:[...s].reduce((v,k)=>v|buttons[k],0)}])
     step(r,new Map(mirror?commands.reverse():commands))
     for(const [i,p] of r.players.entries())inspect(p,i,t,frame[i])
   }
   if(end!=null){
     const winner=r.players.find(p=>p.rank===1)
     assert.equal(winner.finishTick,end)
     assert.equal(frames[end][2][5],[12,15,14,17,13,19,16,18][winner.driver])
     for(const p of r.players){
       assert.equal(p.duelAge,336)
       assert.equal(p.duelTime,winner.finish)
       assert.equal(p.winnerDriver,winner.driver)
       if(!mirror){
         const {audio,send,events}=mixer(source.audio)
         for(const age of [2,35,111,336,390])await send({settings:r.settings,phase:age===390?'finished':'running',tick:end+age,round:1},{...p,duelAge:age})
         assert.deepEqual(events.map(e=>e.key),['rank'+winner.driver])
         assert.ok(events[0].start-end>=4&&events[0].start-end<=6)
         audio.reset()
       }
     }
     assert.equal(r.done,false)
     while(r.tick<end+390)step(r,new Map())
     assert.equal(r.done,true)
   }
   const means=errors.map(es=>es.reduce((s,n)=>s+n,0)/es.length),max=errors.map(es=>Math.max(...es))
   const row={pack,name,mirror,end,steps:frames.length,finish:r.players.map(p=>p.finish),means,max,issues}
   rows.push(row)
   assert.deepEqual(issues,{},JSON.stringify({name,pack,mirror,issues}))
 }
}
fs.writeFileSync(dir+prefix+'-comparison.json',JSON.stringify(rows))
const clean=rows.filter(row=>!Object.keys(row.issues).length).length
const counts=rows.reduce((n,r)=>n+r.steps,0)
const max=Math.max(...rows.flatMap(row=>row.max))
console.log(dir,prefix,clean,'/',rows.length,'exact including Mirror,',counts,'frames, maximum position error',max)
assert.ok(max<1e-8)
const baseline=out+prefix+'-before.json'
if(historical&&fs.existsSync(baseline)){
  const previous=JSON.parse(fs.readFileSync(baseline))
  const report=['# Zweierduelle mit '+(verify?240:125)+' Schritten Startversatz','',
    'Die Positionsfehler sind in Kartenpixeln angegeben. Zeitpunkte zählen ab dem Startschritt 0. Ein Strich beim Ziel bedeutet, dass die Eingaben vorher endeten. Ein Strich beim ersten Fehler bedeutet Übereinstimmung innerhalb von 10⁻⁸.','',
    '| Paket | Profil und Startport ab 0 | Mirror | Schritte | Ziel | Mittel vorher | Max. vorher | Erster Positionsfehler vorher | Mittel jetzt | Max. jetzt | Erster Positionsfehler jetzt |',
    '| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |']
  const values=row=>{
    const first=Math.min(...[0,1].map(i=>row.issues[i+'position']?.[0]??Infinity))
    return [(row.means[0]+row.means[1])/2,Math.max(...row.max)].map(v=>v.toFixed(8).replace('.',',')).concat(isFinite(first)?first:'–')
  }
  for(const row of rows){
    const old=previous.find(p=>p.pack===row.pack&&p.name===row.name&&p.mirror===row.mirror)
    assert.equal(old.steps,row.steps)
    assert.equal(old.end,row.end)
    report.push('| '+[row.pack,row.name,row.mirror?'ja':'nein',row.steps,row.end??'–',...values(old),...values(row)].join(' | ')+' |')
  }
  fs.writeFileSync(dir+prefix+'-report.md',report.join('\n')+'\n')
}
