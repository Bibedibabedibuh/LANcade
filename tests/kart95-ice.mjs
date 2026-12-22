// Time Trial, 100 cc. Capture both packs with build/kart95-snes.py --ice.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,GAS,LEFT,RIGHT,BRAKE,DRIFT} from '../app/public/kart95/track.js'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {scale,turnUnit} from '../app/public/kart95/physics.js'

const dir='out/kart95-snes/',rows=[]
for(const pack of ['classic','horizons']){
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  const source=parsePack(readFileSync(file,'utf8')).pack
  setExpansions([source])
  const data=JSON.parse(readFileSync(dir+'ice-'+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.crc,'0x'+source.version)
  assert.equal(data.runs.length,pack==='classic'?18:15)
  for(const mirror of [false,true])for(const {index,map,name,initial,phase,inputs,frames,updates} of data.runs){
    const r=makeRace([{id:0,driver:0,profile:0,online:true}],
      {track:index,mode:'trial',mirror,cc:1,laps:5,enabled:0,driftTurbo:false})
    const road=r.road,p=r.players[0],flip=mirror?-1:1
    assert.equal(road.art.id,'map-'+map)
    r.tick=0
    assert.equal(r.blockPhase,phase)
    const rail=road.art.theme===0,wall=rail?130:132,tiles=rail?[38,39,40,0]:[123,124,125,8]
    const buttons={B:GAS,Y:BRAKE,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT,r:DRIFT}
    const angle=v=>Math.round((v*flip+Math.PI/2)/turnUnit)<<16>>16
    assert.deepEqual(initial.slice(0,4),[Math.round(p.x/.4+512),Math.round(p.y*flip/.4+512),0,angle(p.dir)])
    const issues={},errors=[],contacts=[],expected=[],changes=[],last=new Map()
    let reentry
    const command={keys:0},commands=new Map([[0,command]])
    for(const [count,keys] of inputs)for(let t=0;t<count;t++){
      command.keys=[...keys].reduce((n,k)=>n|buttons[k],0)
      step(r,commands)
      const f=frames[r.tick-1]
      const check=(field,a,b)=>{if(!(Math.abs(a-b)<1e-8))issues[field]??=[r.tick,a,b]}
      const d=Math.hypot(f[0]-(p.x/.4+512),f[1]-(p.y*flip/.4+512))
      errors.push(d)
      check('pos',d,0)
      check('speed',f[2],p.v/scale)
      check('dir',f[3],angle(p.dir))
      check('travel',f[4],angle(p.heading))
      check('face',f[5],(angle(p.dir)+(p.faceOffset||0)*flip)<<16>>16)
      check('rack',f[6],(p.rack||0)*flip)
      check('dx',f[16],p.dx||0)
      check('dy',f[17],(p.dy||0)*flip)
      check('force',f[18],Math.floor(p.force||0))
      if(name.startsWith('return-')&&!reentry&&r.tick>updates[0][0]&&
        Math.floor(f[0]/8)+128*Math.floor((f[1]-1)/8)===updates[0][1]){
        reentry=r.tick
        check('reentry',f[7],road.surface(p.x,p.y-.4*flip))
      }
      if(f[7]===wall)expected.push([r.tick,Math.floor(f[0]/8)+128*Math.floor((f[1]-1)/8)])
      if(p.impact===1&&road.surface(p.x,p.y-.4*flip)===wall)contacts.push([r.tick,road.tileIndex(p.x,p.y-.4*flip)])
      for(const [n,i] of road.broken.entries()){
        const stage=road.blockStages[n],tile=tiles[stage-1]
        if(last.get(i)!==tile){
          changes.push([r.tick,i,tile]);last.set(i,tile)
          const {x,y}=road.world(i%128+.5,(i>>7)+.5)
          check('surface',rail?32:pack==='classic'?78:[82,82,78,72][stage-1],road.surface(x,y))
        }
      }
    }
    assert.equal(r.tick,frames.length)
    if(name.startsWith('return-'))assert.ok(reentry>updates.find(a=>a[2]===8)[0])
    rows.push({pack,mirror,index,name,course:road.name,reentry,frames:r.tick,issues,expected,contacts,updates,changes,
      mean:errors.reduce((a,b)=>a+b)/errors.length,max:Math.max(...errors)})
  }
}
writeFileSync(dir+'ice-comparison.json',JSON.stringify(rows,null,2))
const direct=rows.filter(s=>!s.mirror)
assert.equal(direct.filter(s=>s.reentry).length,7)
assert.equal(direct.reduce((n,r)=>n+r.frames,0),20103)
assert.equal(direct.flatMap(s=>s.expected).length,82)
assert.equal(direct.flatMap(s=>s.updates).length,302)
const baseline=existsSync(dir+'ice-baseline.json')?JSON.parse(readFileSync(dir+'ice-baseline.json')):[]
function firstError(row){
  if(!row)return '–'
  const ticks=Object.values(row.issues).map(v=>v[0])
  for(const [a,b] of [[row.expected,row.contacts],[row.updates,row.changes]]){
    for(let i=0;i<Math.max(a.length,b.length);i++)if(a[i]?.join()!==b[i]?.join()){
      ticks.push(a[i]?.[0]??Infinity,b[i]?.[0]??Infinity)
      break
    }
  }
  return ticks.length?Math.min(...ticks):'–'
}
const measure=r=>r?[r.mean,r.max].map(n=>n<1e-8?'&lt;10⁻⁸':n.toFixed(6).replace('.',',')).join(' / '):'–'
const report=['# Zerbrechliche Blöcke im Zeitfahren','',
  'Jede Zeile zeigt die erste Abweichung im Fahrzustand, Kontakt oder Kachelwechsel sowie Mittelwert und Maximum des Positionsfehlers in Kartenpixeln. Die letzte Spalte nennt den Frame der erneuten Durchfahrt. Die Spiegelung ist eine abgeleitete Kontrolle.','',
  '[Einzelwerte](ice-comparison.json) · [Classic](ice-classic.json) · [Horizons](ice-horizons.json)'+(baseline.length?' · [Vorher](ice-baseline.json)':''),'',
  '| Strecke | Eingabe | Mirror | Frames | Kontakte | Wechsel | Erster Fehler vorher | Fehler vorher Ø / max | Erster Fehler jetzt | Fehler jetzt Ø / max | Durchfahrt |',
  '| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |']
for(const r of rows){
  const old=baseline.find(o=>o.pack===r.pack&&o.mirror===r.mirror&&o.index===r.index&&o.name===r.name)
  if(old){
    assert.equal(old.frames,r.frames)
    assert.deepEqual(old.expected,r.expected)
    assert.deepEqual(old.updates,r.updates)
  }
  report.push('| '+[r.course,r.name,r.mirror?'ja':'nein',r.frames,r.expected.length,r.updates.length,firstError(old),measure(old),firstError(r),measure(r),r.reentry??'–'].join(' | ')+' |')
}
writeFileSync(dir+'ice-report.md',report.join('\n')+'\n')
const bad=rows.filter(s=>Object.keys(s.issues).length||s.expected.join()!==s.contacts.join()||s.updates.join()!==s.changes.join())
for(const r of bad.filter(s=>!s.mirror))console.log(r.name,r.max.toFixed(5),JSON.stringify(r.issues),r.expected.join(),r.contacts.join())
console.log(rows.length,'runs,',bad.length,'differences')
assert.equal(bad.length,0)
