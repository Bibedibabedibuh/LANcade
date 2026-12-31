import fs from 'node:fs'
import assert from 'node:assert/strict'
const root='out/vectorfall/gpu-pass/'
const read=name=>JSON.parse(fs.readFileSync(root+name+'.json','utf8'))
const image=name=>'data:image/webp;base64,'+fs.readFileSync(root+name+'.webp').toString('base64')
const quantile=(a,q=.5)=>{
  const s=a.slice().sort((x,y)=>x-y),p=q*(s.length-1)
  return s[Math.floor(p)]+(s[Math.ceil(p)]-s[Math.floor(p)])*(p%1)
}
const timing=(before,after)=>{
  assert.equal(before.length,after.length)
  const deltas=after.map((v,i)=>100*(v/before[i]-1))
  return {before:quantile(before),after:quantile(after),p:quantile(before,.95),q:quantile(after,.95),delta:quantile(deltas)}
}
const layouts=['windows','android-layout'].map(layout=>{
  const a=read('time-before-live-'+layout),b=read('time-live-before-'+layout)
  const control=read('time-before-before-'+layout),prefix='visual-before-live-'+layout
  const pixels=read(prefix)
  for(const x of [a,b,control,pixels])assert.equal(a.gpu,x.gpu)
  assert.equal(a.rows.length,10)
  assert.equal(pixels.rows.length,50)
  const rows=a.rows.map((v,i)=>{
    const reverse=b.rows[i],same=control.rows[i],views=pixels.rows.filter(r=>r.id===i)
    assert.equal(reverse.name,v.name)
    assert.equal(views.length,5)
    assert.equal(v.data[0].length,reverse.data[0].length)
    for(const s of [...v.stats,...reverse.stats]){
      assert.equal(s.samples,v.stats[0].samples)
      assert.ok(s.calls>0)
    }
    for(const pair of views){
      assert.ok(pair.delta.mae<.08&&pair.delta.percent<.1)
      assert.equal(pair.stats[0].calls,pair.stats[1].calls)
      assert.equal(pair.stats[0].lamps,pair.stats[1].lamps)
    }
    const before=v.data[0].concat(reverse.data[1]),after=v.data[1].concat(reverse.data[0])
    return {name:v.name,...timing(before,after),ab:timing(...v.data).delta,ba:timing(reverse.data[1],reverse.data[0]).delta,
      ref:timing(...same.data).delta,calls:v.stats[1].calls,
      error:Math.max(...views.map(r=>r.delta.percent)),mae:Math.max(...views.map(r=>r.delta.mae))}
  })
  const med=k=>quantile(rows.map(r=>r[k]))
  const summary={layout,gpu:a.gpu,width:a.rows[0].w,height:a.rows[0].h,samples:a.rows[0].stats[0].samples,
    count:2*a.rows[0].data[0].length,delta:med('delta'),before:med('before'),after:med('after'),
    ab:med('ab'),ba:med('ba'),control:Math.max(...rows.map(r=>Math.abs(r.ref))),
    worst:Math.max(...rows.map(r=>r.error)),mae:Math.max(...rows.map(r=>r.mae))}
  console.log(summary)
  return {...summary,rows}
})
fs.writeFileSync(root+'summary.json',JSON.stringify(layouts,null,2))
for(const l of layouts)for(const [i,r] of l.rows.entries())
  r.images=[0,1].map(side=>image('visual-before-live-'+l.layout+'-'+i+'-'+side))
const source=fs.readFileSync('tests/vectorfall-gpu-report.html','utf8')
fs.writeFileSync(root+'VECTOR-FALL-GPU.html',source.replace('/*DATA*/',()=>JSON.stringify(layouts)))
