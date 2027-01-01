const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path')
const pub=path.resolve('app/public'),out=path.resolve('out/vectorfall/broadcast')
async function measure(){
 const {scene}=await import('/vectorfall/scene.js'),{course,pilot}=await import('/vectorfall/rules.js')
 const canvas=document.querySelector('canvas'),s=scene(canvas),ctx=canvas.getContext('webgl2')
 const results=[]
 for(const sector of [0,1,2]){
 const r={tempo:100,sector,mode:'standard',protect:15,events:true}
 const track=course(31415,r)
 const rival=pilot({id:"rival",ship:1,profileColor:"#56cbff"},1,r)
 const me=pilot({ship:3,profileColor:'#ed3025'},6,r)
 let shot
 function frame(i){
   const side=i<270?-1:1,local=i%270
   me.choice=local<108?side:0
   me.branch=local<108?0:side
   const mode=Math.floor(i*8/540)
   if(shot?.mode!==mode)shot={mode,start:2160+(Math.ceil(mode*540/8)%270),kind:mode===5?'fork':'duel',sign:1}
   rival.x=rival.to=-1;rival.branch=me.branch;rival.ahead=3
   s.render({t:2160+local,r,track,me,others:[rival],shot,prefs:{quality:2,retro:true}})
   return shot
 }
 for(let i=0;i<540;i+=8)frame(i)
 // Settle synchronous compilation, worker start and page navigation outside the run.
 const sample=new Uint8Array(4)
 ctx.readPixels(0,0,1,1,ctx.RGBA,ctx.UNSIGNED_BYTE,sample)
 for(let i=0;i<24;i++){await new Promise(requestAnimationFrame);frame(0)}
 const delta=[],cpu=[],calls=[],tris=[]
 let last
 for(let i=0;i<540;i++){
   const now=await new Promise(requestAnimationFrame)
   if(i>0&&i!==270)delta.push(now-last)
   last=now
   const begin=performance.now()
   frame(i)
   if(i!==270)cpu.push(performance.now()-begin)
   calls.push(window.info.calls);tris.push(window.info.triangles)
 }
 if(ctx.isContextLost()||ctx.getError())throw Error('WebGL')
 const avg=a=>a.reduce((s,n)=>s+n,0)/a.length,p95=a=>a.sort((x,y)=>x-y)[Math.floor(.95*a.length)]
 results.push({sector,frames:delta.length,fps:1000/avg(delta),p95:p95(delta),submit95:p95(cpu),calls:avg(calls),maxCalls:Math.max(...calls),triangles:Math.round(avg(tris))})
 }
 s.close();return results
}
;(async()=>{
 fs.mkdirSync(out,{recursive:true})
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11']})
 try{
 const result=[]
 const old=process.argv.includes("--before")
 if(old&&!fs.existsSync(out+"/before/vectorfall/scene.js"))throw Error("Missing baseline")
 for(const mobile of [false,true]){
 const p=await b.newPage({viewport:mobile?{width:800,height:450}:{width:1280,height:720},...(mobile?{userAgent:'Android LANcadeHandheld'}:{})})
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
 const row={mobile,old,...await p.evaluate(measure)}
 console.log(row);result.push(row)
 await p.close()
 }
 fs.writeFileSync(out+(process.argv.includes('--before')?'/drive-before.json':'/drive-now.json'),JSON.stringify(result,null,2))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
