// Freeze inputs before either console capture. No kart state is injected.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {LEFT,RIGHT,GAS,DRIFT,driverClass} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
const extra=process.argv.includes('--extra')
const control=extra||process.argv.includes('--control')
const dir='out/kart95-snes/stripe-'+(extra?'extra':control?'control':'drive')+'-'
const controls={L:LEFT,R:RIGHT,B:GAS,r:DRIFT}
// The ROM dump reads the integer part of 16.16 world coordinates
// unsigned. A fall past the left map edge can reach negative X.
const signed=v=>v>=32768?v-65536:v
function start(track,driver,mirror=false){
  const r=makeRace([{id:0,driver,profile:driverClass[driver],online:true}],
    {track,cc:1,laps:5,mode:'trial',mirror,enabled:0,driftTurbo:false})
  while(r.tick< -1)step(r,new Map())
  return r
}
function drive(r,key){
  let keys=0
  for(const k of key)keys|=controls[r.settings.mirror?({L:'R',R:'L'}[k]??k):k]
  step(r,new Map([[0,{keys}]]))
}
function plan(track,index){
  let best
  for(const offset of [0,2,1,3])for(const delay of [14,0,28,40])for(const turn of ['L','R']){
    const driver=(index+offset)%8
    const r=start(track,driver),p=r.players[0],keys=[]
    let back,again,air=false
    for(let t=0;t<420;t++){
      const prev=p.linePass
      keys.push('B'+(t>=delay?turn:''))
      drive(r,keys[t])
      if(p.linePass<prev&&prev>=0)back??=t
      if(back&&p.linePass>prev)again??=t
      if(p.water||p.rescue)air=true
      if(again&&t>=again+24)break
    }
    const score=(again?4:0)+(back?2:0)+(air?0:1)
    if(!best||score>best.score)best={score,keys,driver,back,again}
    if(score===7)return best
  }
  return best
}
const report=[]
for(const [pack,base,crc] of [['classic',0,'0xcd80db86'],['horizons',24,'0x590679e5']]){
  const file=dir+'input-'+pack+'.json'
  const courses=pack==='classic'?[2,17,19]:[19]
  const offsets=extra?[-16,-12,-8,-4,-3,-2,-1,0]:[-9,-5,-2,2,5,9]
  if(process.argv.includes('--plan')){
    const plans=[]
    if(control){
      const source=JSON.parse(readFileSync('out/kart95-snes/stripe-drive-input-'+pack+'.json'))
      for(const index of courses)for(const dt of offsets){
        const {driver,keys}=source[2*index]
        const tick=extra?({2:124,17:75,19:pack==='classic'?83:84})[index]+dt:72+dt
        plans.push({index,driver,name:'hop'+dt,keys:keys.map((k,t)=>
          (extra&&t>=tick-2&&t<=tick+2?k.replace('B',''):k)+(t===tick?'r':''))})
      }
      writeFileSync(file,JSON.stringify(plans))
      continue
    }
    for(let index=0;index<20;index++){
      const {driver,keys,back,again}=plan(base+index,index)
      plans.push({index,driver,name:'turn',keys})
      const target=back??again??80
      plans.push({index,driver,name:'hop',keys:keys.map((k,t)=>k+(t===target-8?'r':''))})
      console.log(pack,index,driver,back,again)
    }
    writeFileSync(file,JSON.stringify(plans))
    continue
  }
  const plans=JSON.parse(readFileSync(file))
  const data=JSON.parse(readFileSync(dir+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.crc,crc)
  assert.equal(data.cc,100)
  assert.equal(data.mode,'trial')
  assert.equal(data.runs.length,control?courses.length*offsets.length:40)
  for(const [i,ref] of data.runs.entries())for(const mirror of [false,true]){
    const {index,driver,name,keys,frames}=ref
    assert.deepEqual({index,driver,name,keys},plans[i])
    assert.equal(index,control?courses[Math.floor(i/offsets.length)]:i>>1)
    assert.equal(frames.length,keys.length)
    const r=start(base+index,driver,mirror),p=r.players[0],flip=mirror?-1:1
    assert.equal(r.road.art.id,'map-'+ref.map)
    assert.ok(Math.hypot(p.x/.4+512-ref.initial[0],p.y*flip/.4+512-ref.initial[1])<1e-8)
    const first={},events=[]
    let fall=null,rescue=null
    let prev=-1
    for(const [t,key] of keys.entries()){
      drive(r,key)
      const f=frames[t]
      assert.equal(f[0],337+t)
      if(f[11]===4)fall??=t
      if(p.fall?.abyss&&p.rescue)rescue??=t
      if(f[8]!==prev)events.push([t,f[8]-prev,f[9],f[21]])
      prev=f[8]
      if(Math.hypot(p.x/.4+512-signed(f[3]),p.y*flip/.4+512-signed(f[4]))>1e-8)first.path??=t
      if(p.linePass!==f[8])first.balance??=t
      if((p.gate?p.lap:-1)!==f[9])first.lap??=t
    }
    if((control&&fall===null)||fall!==rescue)first.fall=[fall,rescue]
    report.push({pack,index,driver,name,mirror,first,events,fall,rescue,steps:keys.length})
  }
}
if(report.length){
  writeFileSync(dir+'report.json',JSON.stringify(report,null,2))
  for(const pack of ['classic','horizons'])for(const mirror of [false,true]){
    const a=report.filter(v=>v.pack===pack&&v.mirror===mirror)
    const count=f=>a.filter(f).length
    console.log({pack,mirror,steps:a.reduce((n,r)=>n+r.steps,0),
      back:count(r=>r.events.some(e=>e[1]<0)),path:count(r=>r.first.path!=null),
      balance:count(r=>r.first.balance!=null),lap:count(r=>r.first.lap!=null)})
  }
  assert.deepEqual(report.filter(r=>Object.keys(r.first).length).map(r=>[r.pack,r.index,r.name,r.mirror,r.first]),[])
}
