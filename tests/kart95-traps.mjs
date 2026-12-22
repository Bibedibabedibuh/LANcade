// Match Race. Luigi takes a real item and drives across Mario's line.
// No injection or state correction after initialization. See --traps.
import {waitOnGrid} from './kart95-match-start.mjs'
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,classicItems,GAS,BRAKE,FIRE,BACK,LEFT,RIGHT,DRIFT} from '../app/public/kart95/track.js'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {scale,turnUnit} from '../app/public/kart95/physics.js'

const dir='out/kart95-snes/',rows=[]
for(const pack of ['classic','horizons']){
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  setExpansions([parsePack(readFileSync(file,'utf8')).pack])
  const data=JSON.parse(readFileSync(dir+'traps-'+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.crc,pack==='classic'?'0xcd80db86':'0x590679e5')
  assert.equal(data.runs.length,82)
  assert.equal(new Set(data.runs.map(r=>r.name)).size,82)
  for(const {name,profile,initial,frames,button,keys,wait} of data.runs)for(const mirror of [false,true]){
    const flip=mirror?-1:1
    const r=makeRace([0,1].map(id=>({id,driver:id?4:profile,profile:id?0:profile,online:true})),
      {mode:'race',track:1,cc:1,laps:5,enabled:classicItems,driftTurbo:false,mirror})
    r.tick=0
    r.itemRandom.seed=initial[0]
    r.panelPhase=initial[1]
    r.coinPhase=data.phase
    waitOnGrid(r,data.clock)
    const issues={},errors=[],log=[],[p,q]=r.players
    const angle=v=>Math.round((v*flip+Math.PI/2)/turnUnit)<<16>>16
    let expected=0,hit=0
    for(const [index,[a,b,obj]] of frames.entries()){
      const input={B:GAS,Y:BRAKE,A:index+1===button?BACK:FIRE,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT,D:0,r:DRIFT}
      step(r,new Map(keys[index].map((s,id)=>[id,{keys:[...s].reduce((n,k)=>n|input[k],0)}])))
      const t=r.tick-button-wait
      const check=(field,x,y)=>{if(!(Math.abs(x-y)<1e-8))issues[field]??=[t,x,y]}
      const o=r.objects.find(o=>o.owner===2)
      if(!expected&&obj?.[6])expected=t
      if(!hit&&(p.spin||q.hits))hit=t
      const dist=Math.hypot(a[0]-(p.x/.4+512),a[1]-(p.y*flip/.4+512))
      errors.push(dist)
      check('pos',dist,0)
      check('other',Math.hypot(b[0]-q.x/.4-512,b[1]-q.y*flip/.4-512),0)
      check('speed',a[2],p.v/scale)
      check('dir',a[3],angle(p.dir))
      check('heading',a[4],angle(p.heading))
      check('face',a[5],(angle(p.dir)+(p.faceOffset||0)*flip)<<16>>16)
      check('rack',a[6],(p.rack||0)*flip)
      check('coins',a[8],p.coins)
      check('hop',a[9]*256,p.hopZ||0)
      check('dx',a[11],p.dx||0)
      check('dy',a[12],(p.dy||0)*flip)
      check('force',a[13]+a[21]/65536,p.force||0)
      check('lean',a[15],((p.lean||0)*flip)<<16>>16)
      check('banana',a[14]===12,!!p.banana)
      check('shell',a[14]===26,!!p.shellSpin)
      if(p.banana)check('spinTime',a[19],p.bananaTicks)
      if(p.shellSpin)check('rate',a[23],p.shellRate)
      if(t>0){
        check('yaw',a[22],p.camera[3]<<16>>16)
        check('slot',a[25]>>>12,p.item?12:p.cycle!=null?(p.flash!=null?8:10):0)
      }
      check('exists',!!obj,!!o)
      if(obj&&o){
        const actual=[o.px,o.py,o.flight||0,o.vx,o.vy,o.vz,Number(o.flight!=null)*32768]
        actual.forEach((v,j)=>check(['x','y','z','vx','vy','vz','out'][j],obj[j],v))
      }
      if(t>120&&process.env.KART_DEBUG&&!mirror)log.push([t,...a,p.v/scale,p.force,p.rack,angle(p.dir),angle(p.heading),p.lean,p.faceOffset,p.spin,p.shellSpin,p.shellWait,p.banana,p.bananaWait])
    }
    assert.equal(frames.length,button+319+(profile===2?54:0))
    if(hit!==expected)issues.hit=[expected,expected,hit]
    if(q.hits!==Number(expected>0))issues.points=[expected,Number(expected>0),q.hits]
    const row={pack,name,profile,mirror,frames:frames.length,expected,hit,issues,
      mean:errors.reduce((a,b)=>a+b)/errors.length,max:Math.max(...errors)}
    rows.push(row)
    if(log.length)writeFileSync(dir+'trace-'+pack+'-'+name+'.json',JSON.stringify(log))
  }
}
writeFileSync(dir+'traps-comparison.json',JSON.stringify(rows,null,2))
const file=dir+'traps-before.json'
const old=existsSync(file)?JSON.parse(readFileSync(file)):[]
const fmt=x=>x==null?'–':x.toFixed(5).replace('.',',')
const report=['# Bananen und abgelegte Grünpanzer','',
  'Das zweite Kart fährt zuerst. Schritt 1 ist die erste Gaseingabe des auffahrenden Karts. Trefferzeiten sind relativ dazu, 0 bedeutet kein Kontakt. Mittlere und maximale Positionsfehler in Kartenpixeln über alle Schritte einschließlich Anfahrt. Die 52 ursprünglichen Fahrten haben einen Vorherwert. „control“ kennzeichnet unabhängige Kontrollfahrten. p1, p2 und p3 stehen für die weiteren Fahrerprofile.','',
  '| Paket | Fahrt | Mirror | Frames | Kontakt ROM | vorher | jetzt | erster Fehler vorher | Mittel vorher | Max. vorher | erster Fehler jetzt | Mittel jetzt | Max. jetzt |',
  '| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |']
function stats(r){
  const first=Object.values(r?.issues||{}).map(v=>v[0])
  return [first.length?Math.min(...first):'–',fmt(r?.mean),fmt(r?.max)]
}
for(const r of rows){
  const b=old.find(o=>o.pack===r.pack&&o.name===r.name&&o.mirror===r.mirror)
  report.push('| '+[r.pack,r.name,r.mirror?'ja':'nein',r.frames,r.expected,b?.hit??'–',r.hit,...stats(b),...stats(r)].join(' | ')+' |')
}
writeFileSync(dir+'traps-report.md',report.join('\n')+'\n')
for(const row of rows)if(!row.mirror&&Object.keys(row.issues).length)console.log(row.pack,row.name,JSON.stringify(row.issues))
console.log(rows.length,'runs',rows.filter(a=>a.expected).length,'hits')
assert.equal(rows.filter(r=>r.expected).length,316)
assert.deepEqual(rows.filter(r=>Object.keys(r.issues).length),[])
