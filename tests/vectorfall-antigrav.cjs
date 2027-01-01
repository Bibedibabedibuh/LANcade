const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path')
const pub=path.resolve('app/public'),out=path.resolve('out/vectorfall/antigrav')
async function measure({photos,movie}){
 const {scene}=await import('/vectorfall/scene.js')
 const {course,pilot,step,move,fall}=await import('/vectorfall/rules.js')
 const canvas=document.querySelector('canvas'),s=scene(canvas),ctx=canvas.getContext('webgl2')
 const results=[],images={}
 for(const sector of [0,1,2]){
   const r={tempo:100,sector:(sector+1)%3,mode:'standard',protect:15,events:false}
   const track=course(31415,r),block=track(22),gap=block.gates[0]
   if(!fall(gap.k)||gap.tick!==16011||block.sector!==sector)throw Error('Gap moved')
   const me=pilot({id:'one',ship:3,profileColor:'#ed3025'},6,r)
   const poses=[]
   for(let i=0;i<120;i++){
     const t=gap.tick+i-56
     if(i===31)move(me,'jump',block.n,t)
     step(me,t,block.n,gap.v,block)
     poses.push({t,r,track,me:{...me},prefs:{quality:2,retro:!photos}})
   }
   if(poses[56].me.jumpTicks!==57||poses[88].me.air)throw Error('Unexpected air time')
   function frame(i){s.render(poses[i%120])}
   for(let i=0;i<120;i+=4)frame(i)
   const sample=new Uint8Array(4)
   ctx.readPixels(0,0,1,1,ctx.RGBA,ctx.UNSIGNED_BYTE,sample)
   for(let i=0;i<24;i++){await new Promise(requestAnimationFrame);frame(0)}
   const delta=[],cpu=[],calls=[],tris=[]
   let last
   for(let i=0;i<(photos?120:480);i++){
     const now=await new Promise(requestAnimationFrame)
     if(i%120)delta.push(now-last)
     last=now
     const begin=performance.now()
     frame(i)
     if(i%120)cpu.push(performance.now()-begin)
     calls.push(window.info.calls);tris.push(window.info.triangles)
     if(movie&&i%2===0)images[sector+'-'+i]=canvas.toDataURL('image/webp',.81).split(',')[1]
     if(!movie&&photos&&[15,36,55,80,92].includes(i))images[sector+'-'+i]=canvas.toDataURL('image/png').split(',')[1]
   }
   if(ctx.isContextLost()||ctx.getError())throw Error('WebGL')
   const avg=a=>a.reduce((s,n)=>s+n,0)/a.length,p95=a=>a.sort((x,y)=>x-y)[Math.floor(.95*a.length)]
   results.push({sector,frames:delta.length,fps:1000/avg(delta),p95:p95(delta),submit95:p95(cpu),calls:avg(calls),maxCalls:Math.max(...calls),triangles:Math.round(avg(tris))})
 }
 s.close();return {results,images}
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11']})
 try{
 const result=[]
 const old=process.argv.includes("--before")
 if(old&&!fs.existsSync(out+"/before/vectorfall/scene.js"))throw Error("Missing baseline")
 const movie=process.argv.includes('--movie')
 const photos=movie||process.argv.includes('--photos')
 const dir=out+(old?'/before':'/after')+(movie?'/film':'')
 fs.mkdirSync(dir,{recursive:true})
 for(const mobile of photos?[false]:[false,true]){
 const p=await b.newPage({viewport:movie?{width:800,height:450}:mobile?{width:800,height:450}:{width:1280,height:720},...(mobile?{userAgent:'Android LANcadeHandheld'}:{})})
 await p.route('**/*',route=>{
   const f=new URL(route.request().url()).pathname
   if(f==='/')return route.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas>'})
   if(!/^\/(vectorfall|triggerfriends)\/[\w.-]+\.js$/.test(f))return route.abort()
   let body=fs.readFileSync(path.join(old&&f.startsWith('/vectorfall/')?out+'/before':pub,f),'utf8')
   if(f.endsWith('/scene.js'))body=body.replace('gl.render(world,cam)','gl.render(world,cam);window.info=gl.info.render')
   return route.fulfill({contentType:'text/javascript',body})
 })
 await require('./vectorfall-artwork.cjs')(p)
 await p.goto('http://localhost:4417/')
 const {images,results}=await p.evaluate(measure,{photos,movie})
 for(const [key,data] of Object.entries(images))fs.writeFileSync(dir+'/'+key+(movie?'.webp':'.png'),Buffer.from(data,'base64'))
 if(photos)console.log(dir,Object.keys(images).length)
 else {console.table(results);result.push({mobile,old,...results})}
 await p.close()
 }
 if(!photos)fs.writeFileSync(out+(process.argv.includes('--before')?'/drive-before.json':'/drive-now.json'),JSON.stringify(result,null,2))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
