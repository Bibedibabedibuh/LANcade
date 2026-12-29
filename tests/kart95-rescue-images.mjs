// Run tests/kart95-pairs.mjs --rescue first. The comparison uses actual
// Chrome screenshots, not the animation parameters that produced them.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
const {PNG}=createRequire(import.meta.url)('pngjs')
const root='out/kart95-snes/',folder=root+'pairs/'
const {summary,hudChecks}=JSON.parse(readFileSync(folder+'rescue.json'))
assert.equal(new Set(summary.map(r=>r.stem)).size,64)
assert.equal(hudChecks.length,64)
for(const r of hudChecks)for(const k of ['time','slot']){
  assert.ok(r[k][0]>0,r.stem+' '+k)
  assert.equal(r[k][1],0,r.stem+' '+k)
}
function measure(file,raw,attached){
  const {width,height,data}=PNG.sync.read(readFileSync(file))
  assert.equal(width,1180)
  assert.equal(height,348)
  const pixel=(x,y)=>4*((50+y)*width+648+x)
  let diff=0,n=0
  for(let y=30;y<107;y++)for(let x=0;x<256;x++){
    const v=raw.readUInt16LE(8+(y*256+x)*2)
    const p=pixel(Math.floor((x+.5)*480/256),Math.floor((y+.5)*270/112))
    diff+=Math.abs(data[p]-((v>>11)*8))+Math.abs(data[p+1]-((v>>5&63)*4))+Math.abs(data[p+2]-((v&31)*8))
    n+=3
  }
  const result={rgb:diff/n}
  if(attached){
    // Find the fishing line in the middle of the canvas. Measure from
    // its longest white run to the first red pixel on the driver's cap.
    let best=0,end=-1,col=-1
    for(let x=235;x<=241;x++){
      let run=0
      for(let y=0;y<240;y++){
        const i=pixel(x,y)
        run=Math.min(data[i],data[i+1],data[i+2])>=210?run+1:0
        if(run>best){best=run;end=y;col=x}
      }
    }
    let hat=end+1
    while(hat<270){
      const i=pixel(col,hat)
      if(data[i]>135&&data[i]>data[i+1]+85&&data[i]>data[i+2]+65)break
      hat++
    }
    assert.ok(best>=40&&hat<270,file)
    Object.assign(result,{line:best,gap:hat-end-1,red:data[pixel(col,hat)],
      cordRed:data[pixel(col,end-8)]})
  }
  return result
}
const rows=[]
for(const {stem,delta} of summary){
  assert.ok(delta<1e-8)
  const [pack,,course,tick]=stem.split('-')
  const ref=JSON.parse(readFileSync(root+'release-pictures-'+pack+'.json')).runs.find(r=>r.index===+course)
  const pos=ref.ticks.indexOf(+tick)
  assert.ok(pos>=0)
  const attached=pos>=9&&pos<=13
  const raw=readFileSync(folder+stem+'.raw')
  if(attached){
    const y=ref.frames[tick-1][23]
    assert.ok(y>=0&&y<50)
    const color=raw.readUInt16LE(8+((y+4)*256+127)*2)
    assert.ok([0xffff,0xd7ff].includes(color))
    for(let j=4;j<32;j++)assert.equal(raw.readUInt16LE(8+((y+j)*256+127)*2),color,stem)
  }
  const prior=root+'pre-rescue-render/'+stem+'.png'
  const now=measure(folder+stem+'.png',raw,attached)
  if(attached){
    const y=ref.frames[tick-1][23]
    const red=dy=>(raw.readUInt16LE(8+((y+dy)*256+127)*2)>>11)*8
    assert.ok(now.line>=61&&now.gap<=3,stem)
    assert.ok(Math.abs(now.cordRed-red(24))<8,stem+' line color')
    assert.ok(Math.abs(now.red-red(32))<8,stem+' cap color')
  }
  rows.push({stem,before:existsSync(prior)?measure(prior,raw,attached):null,now})
}
assert.equal(rows.filter(r=>r.now.line).length,20)
writeFileSync(folder+'rescue-images.json',JSON.stringify(rows,null,2))
for(const key of ['before','now']){
  const values=rows.map(r=>r[key]).filter(Boolean)
  const lines=values.filter(r=>r.line)
  if(!values.length)continue
  console.log(key,values.length,values.reduce((n,r)=>n+r.rgb,0)/values.length,
    'line',lines.map(r=>r.line).join(','),'gap',lines.map(r=>r.gap).join(','),'red',lines.map(r=>r.red).join(','))
}

