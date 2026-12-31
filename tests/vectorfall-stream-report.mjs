import fs from 'node:fs'
import assert from 'node:assert/strict'
import {areas} from '../app/public/vectorfall/districts.js'

const root='out/vectorfall/streaming/'
const read=name=>JSON.parse(fs.readFileSync(root+name+'.json','utf8'))
const image=name=>'data:image/webp;base64,'+fs.readFileSync(root+name+'.webp').toString('base64')
const mean=(rows,key)=>rows.reduce((s,x)=>s+x[key],0)/rows.length
const max=(rows,key)=>Math.max(...rows.map(x=>x[key]))
const results=['windows','android-layout'].map((layout,i)=>{
  const tag=i?'windows-android-layout':'windows'
  const runs=read('runs-'+layout),pixels=read('pixels-'+layout)[0].rows
  assert.deepEqual(runs.map(r=>r.versions[0]),['before','after','after','before'])
  assert.equal(pixels.length,72)
  const sides=['before','after'].map(v=>{
    const laps=runs.filter(r=>r.versions[0]===v),rows=laps.flatMap(r=>r.rows)
    const modules=read('districts-'+tag+'-'+v).runs
    const race=read(tag+'-'+v).runs
    assert.equal(rows.length,6);assert.equal(modules.length,24);assert.equal(race.length,7)
    const summary={fps:mean(rows,'fps'),cpu:mean(rows,'mean'),p95:mean(rows,'p95'),frame:mean(rows,'frame95'),
      calls:max(rows,'maxCalls'),short:mean(modules,'cpu95'),maxShort:max(modules,'cpu95'),raceDraws:max(race,'maxCalls')}
    console.log(layout,v,summary,laps.map(r=>r.jobs))
    return {summary,modules,race,laps,images:[0,6,0].map((id,s)=>image(layout+'-'+v+'-'+s+'-'+id+'-1000'))}
  })
  console.log(layout,'max. changed %',max(pixels,'percent'))
  return {sides,pixels}
})
const source=fs.readFileSync('tests/vectorfall-stream-report.html','utf8')
fs.writeFileSync(root+'VECTOR-FALL-Performance.html',source.replace('/*DATA*/',JSON.stringify({results,areas})))
