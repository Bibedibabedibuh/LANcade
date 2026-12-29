// Run from the repository root, after contacts.mjs and a test-only build.
// This page stays local. No original video frames or samples go in the app.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'

const root='out/funtracks/'
const mode=process.argv[2]||'report'
const cases=readFileSync(root+'contacts-final.log','utf8').split(/\r?\n/)
  .filter(line=>line.startsWith('OK ')).map(line=>line.split(' ').slice(1,4).join('-'))
cases.push('0-0-301')
assert.equal(new Set(cases).size,187)
if(mode==='report'){
  const data=JSON.parse(readFileSync(root+'pairs/inventory.json','utf8'))
  assert.deepEqual(new Set(data.map(d=>d.key)),new Set(cases))
  for(const d of data){
    assert.ok(d.ok&&d.t.length===(d.kind<200?3:13),d.key)
    for(const name of ['ref.wav','mix.wav',...d.t.flatMap(t=>['frame_'+String(t).padStart(6,'0')+'.bmp','web'+t+'.png'])]){
      assert.ok(existsSync(root+'pairs/'+d.key+'/'+name),d.key+'/'+name)
    }
  }
  let html=readFileSync(new URL('comparison.html',import.meta.url),'utf8')
  if(![...html.matchAll(/src="(comparison\/[^"]+)"/g)].every(m=>existsSync(root+m[1]))){
    html=html.replace(/<section id="alpine">[\s\S]*?<\/section>/,'').replace(/ &nbsp; · &nbsp; <a href="#alpine">.*?<\/a>/,'')
  }
  writeFileSync(root+'Fallenvergleich.html',html.replace('/*INVENTORY*/[]',JSON.stringify(data)))
  console.log(data.length,'events',data.reduce((n,d)=>n+d.t.length,0),'frame pairs')
}else{
  assert.ok(['reference','browser'].includes(mode))
  const web=mode==='browser'
  const selected=process.argv.slice(3)
  for(const key of selected)assert.ok(cases.includes(key),key)
  const pending=selected.length?selected:cases
  await Promise.all(Array.from({length:web?2:4},async()=>{
    while(pending.length){
      const batch=pending.splice(0,web?8:6)
      const code=await new Promise((ok,fail)=>{
        spawn(process.execPath,['tools/funtracks/'+mode+'-capture.mjs',...batch],
          {stdio:'inherit',windowsHide:true}).once('error',fail).once('close',ok)
      })
      assert.equal(code,0,batch.join(', '))
    }
  }))
}
