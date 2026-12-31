import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir='out/vectorfall/mobile-gpu/'
const read=f=>JSON.parse(fs.readFileSync(dir+f+'.json','utf8'))
function quantile(a,p){
  const s=a.slice().sort((x,y)=>x-y),k=(s.length-1)*p
  return s[Math.floor(k)]+(k%1)*(s[Math.ceil(k)]-s[Math.floor(k)])
}
function series(samples){
  const dist=k=>[.5,.95,.99].map(q=>quantile(samples.map(s=>s[k]),q))
  return {count:samples.length,gpu:dist('gpu'),frame:dist('frame'),cpu:dist('cpu'),
    triangles:samples.reduce((n,x)=>n+x.triangles,0)/samples.length,
    calls:Math.max(...samples.map(s=>s.calls)),late:samples.filter(s=>s.frame>20).length}
}
function compare(samples){
  const [a,b]=samples.map(series)
  assert.equal(a.count,b.count)
  return {a,b,delta:a.gpu.map((v,i)=>100*(b.gpu[i]/v-1)),geometry:100*(b.triangles/a.triangles-1)}
}
const layouts=['windows','android-layout'].map(layout=>{
  const names=['before','live','live','before']
  const runs=names.map((n,i)=>read('run-'+(i+1)+'-'+n+'-'+layout))
  const paired=read('adjacent-before-live-'+layout)
  const pictures=read('visual-before-live-'+layout)
  const {gpu}=runs[0]
  assert.equal(pictures.rows.length,50)
  for(const r of [...runs,paired,pictures])assert.equal(r.gpu,gpu)
  const ordered=[0,1].map(side=>runs.filter((r,i)=>names[i]===names[side]))
  const separate=ordered.map(group=>group.flatMap(r=>r.rows.flatMap(x=>x.samples)))
  const adjacent=[0,1].map(side=>paired.rows.flatMap(x=>x.samples.filter(s=>s.side===side)))
  const rows=paired.rows.map(({name,id,w,h,samples})=>{
    const images=pictures.rows.filter(p=>p.id===id)
    const single=ordered.map(group=>group.flatMap(r=>r.rows[id].samples))
    const twins=[0,1].map(side=>samples.filter(s=>s.side===side))
    assert.ok([...single.flat(),...samples].every(s=>s.samples===samples[0].samples))
    for(const group of runs)assert.ok(group.rows[id].w===w&&group.rows[id].h===h)
    for(const r of images){
      assert.ok(r.delta.percent<.1&&r.delta.mae<.08)
      assert.equal(r.stats[0].lamps,r.stats[1].lamps)
    }
    return {name,id,w,h,aa:samples[0].samples,single:compare(single),paired:compare(twins),
      error:Math.max(0,...images.map(p=>p.delta.percent))}
  })
  const trials=runs.map((r,j)=>({
    version:names[j],...series(r.rows.flatMap(row=>row.samples)),
    cold:r.cold.map(s=>s.cpu),programs:[r.cold[0].programs,r.rows.at(-1).samples.at(-1).programs]
  }))
  const summary={layout,gpu,single:compare(separate),paired:compare(adjacent),trials,
    error:Math.max(...rows.map(r=>r.error)),mae:Math.max(...pictures.rows.map(p=>p.delta.mae))}
  console.log(layout,summary.paired,summary.single)
  return {...summary,rows}
})
fs.writeFileSync(dir+'summary.json',JSON.stringify(layouts,null,2))
for(const l of layouts)for(const r of l.rows.slice(0,10)){
  r.images=[0,1].map(i=>'data:image/webp;base64,'+
    fs.readFileSync(dir+'visual-before-live-'+l.layout+'-'+r.id+'-'+i+'.webp').toString('base64'))
}
const html=fs.readFileSync('tests/vectorfall-mobile-report.html','utf8')
fs.writeFileSync(dir+'VECTOR-FALL-Mobile-GPU.html',html.replace('/*DATA*/',()=>JSON.stringify(layouts)))
