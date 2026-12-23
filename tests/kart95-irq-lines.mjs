import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

// Sample the same pre-field state independently for each scanline.
// Validate the original interrupt against the separate one-field probe.
const root='out/kart95-snes/'
const read=tag=>JSON.parse(readFileSync(root+tag+'.json','utf8'))
const key=([side,delay,t])=>[side,delay,t].join('/')
const summaries=[]
for(const tag of ['irq','check']){
  const stem='gp-force-'+tag+'-cup2-'
  const native=new Map(read(stem+'classic-irq').filter(r=>r[2]===90||r[2]===146).map(r=>[key(r),r]))
  assert.equal(native.size,128)
  const paths=new Map()
  for(const [suffix,lo,hi] of [['classic-lines',116,211],...tag==='irq'?[['early-classic-lines',8,107]]:[]]){
    for(const row of read(stem+suffix)){
      const id=key(row)
      assert.ok(native.has(id))
      assert.equal(row[9],337+row[2])
      const path=paths.get(id)??new Map()
      assert.ok(row[3]>=lo&&row[3]<=hi&&!path.has(row[3]))
      if(row[3]===211)assert.deepEqual([...row.slice(0,3),...row.slice(4)],native.get(id))
      path.set(row[3],row[4])
      paths.set(id,path)
    }
    for(const id of native.keys())for(let i=lo;i<=hi;i++)assert.ok(paths.get(id)?.has(i))
  }
  for(const [id,path] of paths){
    // First instruction sampled inside the rival processing block.
    // The true entry can precede this sample by a fraction of a scanline.
    const first=[...path].find(([line,pc])=>line>=116&&pc>=0x80a200&&pc<0x80b900)?.[0]
    assert.ok(first!=null)
    const pc=path.get(211)
    const waiting=pc===0x80805c||pc===0x80805e
    const draw=tag==='irq'?[...path].filter(([line,pc])=>line<108&&pc>=0x80be00&&pc<0x80c100).length:null
    summaries.push({tag,id,first,draw,pc:pc.toString(16),waiting})
  }
}
for(const tag of ['irq','check']){
  const group=summaries.filter(r=>r.tag===tag)
  assert.equal(group.filter(r=>r.waiting).length,tag==='irq'?124:128)
  assert.ok(group.every(r=>r.waiting===(r.first<=175)))
  console.log(tag,'waiting',group.filter(r=>r.waiting).length,'latest sample before idle',
    Math.max(...group.filter(r=>r.waiting).map(r=>r.first)))
  console.log(group.filter(r=>!r.waiting))
}
writeFileSync(root+'gp-line-summary.json',JSON.stringify(summaries,null,2))
