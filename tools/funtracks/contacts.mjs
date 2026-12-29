// Run only with a separate -DLC_CONTACT_TEST=ON build. The shipping
// engine never accepts coordinate inputs. Use its regular protocol otherwise.
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
const adapter=new URL('../../app/games/funtracks/engine.mjs',import.meta.url).href
const hook=registerHooks({load(url,context,next){
  const module=next(url,context)
  if(url===adapter)module.source=module.source.toString().replace("'build/engine/","'audit-engine/engine/")
  return module
}})
const {launch}=await import(adapter)
hook.deregister()
const jobs=[]
function run(track,step){
  return new Promise((resolve,reject)=>{
    let tick=0
    const stop=launch({models:[0],total:1,track,difficulty:1,obstacles:true,lapCount:1,slipstream:false},s=>{
      const keys=Buffer.alloc(12)
      const p=new Int32Array(s.poses.buffer,s.poses.byteOffset,s.poses.length/4)
      try{
        if(s.start<0&&step(p,tick++,keys)){stop();resolve();return}
      }catch(e){stop();reject(e);return}
      return ()=>keys
    },reject,0)
  })
}
for(let track=0;track<7;track++)await run(track,p=>{
  for(let n=40;n<p.length-8*(1+200+24);n+=8){
    const kind=p[n+7],id=n/8-5
    if(kind>=150&&kind<200||kind>=300&&kind<350)jobs.push({track,n,id,kind})
  }
  return true
})
async function test({track,n,id,kind}){
  // Sample moving objects when they cross drivable ground.
  const wait=kind<200?68:kind===302?120:track===1&&id===174?390:300
  const audio=new Set()
  let xyz,base,travel=0,spin=0,rise=0,fx=0,hit=false,restored=false
  await run(track,(p,t,keys)=>{
    if(t<wait){if(kind<200)keys[0]=4;return}
    if(t===wait){
      xyz=p.slice(n+1,n+4)
      const yaw=p[5]*Math.PI/1800,back=track===6&&[289,294,296].includes(id)?-10:kind<200?-55:0
      const offset=[back*Math.cos(yaw),8,back*Math.sin(yaw)]
      xyz.forEach((v,j)=>keys.writeInt16LE(v+Math.round(offset[j]),1+2*j))
      keys[11]=172
      return
    }
    if(t===wait+2)base=p[2]
    travel=Math.max(travel,Math.hypot(p[n+1]-xyz[0],p[n+3]-xyz[2]))
    if(t<wait+95){
      if(base!==undefined)rise=Math.max(rise,p[2]-base)
      for(const k of [4,6])spin=Math.max(spin,Math.abs((p[k]+5400)%3600-1800))
    }
    const active=kind===303?p[31]&2:kind===304?p[7]&32:p[7]&128
    if(active)hit=true
    else if(hit)restored=true
    for(let i=p.length-8*(1+200+24);i<p.length-8;i+=8){
      if(p[i]===-802)audio.add(p[i+2])
      else if(p[i]!==-1&&Math.hypot(p[i+1]-xyz[0],p[i+3]-xyz[2])<360)fx++
    }
    return t>=wait+150
  })
  const sounds=(...ids)=>ids.every(i=>audio.has(i))
  const ok=kind<200?travel>1:kind===300?hit&&restored&&fx&&sounds(36,40,67):
    kind===302?rise>25&&spin>200&&sounds(104):kind===303?hit&&restored&&sounds(38,39):
    kind===304?hit&&restored&&spin>1500&&sounds(67):kind===305?rise>120&&spin>1500&&fx&&sounds(35,41):false
  console.log(ok?'OK':'CHECK',track,id,kind,Math.round(travel),rise,spin,fx,[...audio].join(','))
  return !!ok
}
// The storm is a temporary dynamic object, absent from the placement table.
let strike,altitude,peak=0,roll=0,frames=0,thunder=false,landed=false
await run(0,(p,t,keys)=>{
  assert.ok(t<3500,'No lightning in the rain zone')
  keys[0]=4
  for(let n=p.length-8*225;n<p.length-8;n+=8){
    if(p[n]===-802&&p[n+2]===82)thunder=true
    if(p[n]<0||p[n+7]!==301)continue
    frames++
    if(strike===undefined){
      strike=t
      altitude=p[n+2]
      for(let j=0;j<3;j++)keys.writeInt16LE(p[n+1+j]+(j===1?8:0),1+j*2)
      keys[11]=172
    }
  }
  if(strike===undefined)return
  peak=Math.max(peak,p[2]-altitude)
  roll=Math.max(roll,Math.abs((p[6]+5400)%3600-1800))
  if(peak>100&&!(p[7]&1))landed=true
  return t>strike+60
})
console.log({strike,frames,thunder,peak,roll,landed})
assert.ok(frames>=4&&thunder&&peak>120&&roll>1500&&landed)

const hazards=jobs.filter(j=>j.kind>=300).length
assert.equal(hazards,38)
let tested=0,passed=0
await Promise.all(Array.from({length:4},async()=>{
  while(jobs.length){
    const job=jobs.shift()
    if(await test(job))passed++
    tested++
  }
}))
console.log({hazards,tested,passed})
assert.equal(passed,tested)
