// Run via compare.mjs. Use the test adapter for the native renderer and
// retain the same stream of poses and audio events for browser playback.
import {registerHooks} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const hook=registerHooks({load(url,c,next){
  const m=next(url,c)
  if(url.endsWith('/funtracks/engine.mjs'))m.source=m.source.toString().replace("'build/engine/","'audit-engine/engine/").replace("FT_HARNESS_OUTPUT:'.'","FT_HARNESS_OUTPUT:process.env.LC_DIR,FT_HARNESS_AUDIO:process.env.LC_DIR+'/ref.raw'")
  return m
}})
const {launch}=await import('../../app/games/funtracks/engine.mjs')
hook.deregister()
for(const spec of process.argv.slice(2)){
  if(!/^[0-6]-\d+-\d{3}$/.test(spec))throw Error(spec)
  const [track,id,kind]=spec.split('-').map(Number),wait=kind<200?68:kind===302?120:kind===301?900:track===1&&id===174?390:300
  const dir=process.env.LC_DIR=resolve('out/funtracks/pairs/'+spec)
  mkdirSync(dir,{recursive:true})
  writeFileSync(dir+'/ticks.txt','')
  process.env.LC_REFERENCE_TIMES=dir+'/ticks.txt'
  const steps=[-1,1,2,4,8,14,24,43,66,79,85,101,135].map(x=>wait+x)
  process.env.LC_REFERENCE_FRAMES=steps.join(',')
  await new Promise((ok,fail)=>{
    let t=-1
    const frames=[],shots=[]
    let pp=[],mm=[]
    const stop=launch({models:[0],total:1,track,difficulty:1,obstacles:true,lapCount:1,slipstream:false},s=>{
      if(s.pages.length)pp.push(s.pages)
      if(s.meshes.length)mm.push(s.meshes)
      const keys=Buffer.alloc(12)
      if(s.start<0){
        t++
        const p=new Int32Array(s.poses.buffer,s.poses.byteOffset,s.poses.length/4)

        if(kind===301||kind<200&&t<wait)keys[0]=4
        if(t===wait){
          let n=(id+5)*8
          if(kind===301)for(let k=p.length-8*225;k<p.length-8;k+=8)if(p[k]>=0&&p[k+7]===301){n=k;break}
          if(kind===301&&n===40)throw Error('Lightning timing changed')
          const yaw=p[5]*Math.PI/1800,back=track===6&&[289,294,296].includes(id)?-10:kind<200?-55:0
          ;[back*Math.cos(yaw),8,back*Math.sin(yaw)].forEach((v,j)=>keys.writeInt16LE(p[n+1+j]+Math.round(v),1+2*j))
          keys[11]=172
        }
        if(t>=wait-36){
          const events=[],loops=[],end=p.length-225*8
          for(let k=40;k<p.length;k+=8){
            if(k>=end&&p[k]===-802)events.push(...p.slice(k,k+8))
            if(k<end&&(p[k]===-801||p[k+7]===357))loops.push(...p.slice(k,k+8))
          }
          frames.push([t,Array.from(p.slice(0,40)),events,loops])
          const packet=(kind,a,b,...parts)=>Buffer.concat([Buffer.from(new Uint32Array([0x46543344,1,kind,a,b]).buffer),...parts]).toString('base64')
          if(steps.includes(t)||t===wait-36){
            const pages=Buffer.concat(pp),meshes=Buffer.concat(mm)
            shots.push([t,packet(shots.length?1:0,pages.length,meshes.length,s.palette,pages,meshes,...(shots.length?[]:[s.poses])),packet(2,1,t,s.cameras,Buffer.from(new Int32Array(Array.from(p).flatMap((v,i)=>i%8?[v]:[i/8,v])).buffer))])
            pp=[];mm=[]
          }
        }
        if(t>=wait+152){stop();writeFileSync(dir+'/data.json',JSON.stringify({wait,frames,shots}));console.log(spec);ok();return}
      }
      return ()=>keys
    },fail,0)
  })
}
