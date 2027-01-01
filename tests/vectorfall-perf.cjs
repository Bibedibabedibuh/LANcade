// Build a standalone offline renderer probe. No application server or player data.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const out=path.resolve(__dirname,'../out/vectorfall',process.env.VECTORFALL_PROBE_DIR||'')
const base=process.argv.includes('--before'),mobile=process.argv.includes('--android-layout')
const districts=process.argv.includes('--districts'),worlds=process.argv.includes('--worlds')
const dir=path.join(out,districts?'district-probe':'probe',base?'before':'after')
const pub=path.resolve(__dirname,'../app/public')
const source=path.join(base?path.join(out,'before'):pub,'vectorfall')
async function measure(starts,worlds){
  const {scene}=await import('./vectorfall/scene.js')
  const {course,pilot,sectors}=await import('./vectorfall/rules.js')
  const canvas=document.querySelector('canvas'),s=scene(canvas),ctx=canvas.getContext('webgl2')
  if(s.ready&&!await s.ready)throw Error('Missing world artwork')
  const ext=ctx.getExtension('WEBGL_debug_renderer_info')
  const result={gpu:ext&&ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL),runs:[]}
  const frame=()=>new Promise(requestAnimationFrame)
  const p95=a=>a.sort((x,y)=>x-y)[Math.floor(a.length*.95)]
  const round=x=>Math.round(x*100)/100
  if(starts){
    for(let sector=0;sector<3;sector++){
      const r={tempo:100,sector,mode:'solo',protect:0,events:false}
      const base=course(31415,r),track=i=>({...base(i),n:3,sector,fork:false,event:-1,gates:[]})
      const me=pilot({ship:3},6,r)
      const draw=(at,t)=>s.render({at,t,r,track,me,prefs:{quality:2,retro:false}})
      for(let i=0;i<15;i++){await frame();draw(16+i,960+i)}
      for(const start of starts){
        // Reposition before sampling. The measured frames include normal
        // section recycling and both LOD transitions during the approach.
        for(let i=0;i<5;i++){await frame();draw(start-48,995+i)}
        let last=await frame(),first=last,maxCalls=0,triangles=0
        const times=[],cpu=[]
        for(let i=0;i<34;i++){
          const begin=performance.now(),m=draw(start-48+i*720/216,1000+i)
          cpu.push(performance.now()-begin)
          maxCalls=Math.max(maxCalls,m.calls);triangles=Math.max(triangles,m.triangles)
          const now=await frame()
          times.push(now-last);last=now
        }
        if(ctx.isContextLost())throw Error('WebGL context lost')
        result.runs.push({sector,start,w:canvas.width,h:canvas.height,maxCalls,triangles,
          fps:round(34000/(last-first)),p95:round(p95(times)),cpu95:round(p95(cpu))})
      }
    }
    s.close()
    return result
  }
  const profiles=worlds?sectors.map((_,i)=>[2,3,i]):[[0,0,0],[0,1,0],[0,3,0],[0,3,1],[0,3,2],[1,3,2],[2,3,2]]
  for(const [quality,count,sector] of profiles){
    const r={tempo:100,sector:(sector+sectors.length-7%sectors.length)%sectors.length,mode:'standard',protect:15,events:true}
    const track=course(31415,r)
    if(track(28).sector!==sector)throw Error('wrong benchmark sector')
    const me=pilot({ship:3,profileColor:'#ed3025'},6,r)
    const others=[-1,1,-1].slice(0,count).map((x,i)=>({...pilot({ship:3},i,r),x,to:x,air:i===2?18:0}))
    const draw=t=>s.render({t,r,track,me,others,prefs:{quality,retro:false}})
    for(let i=0;i<20;i++){await frame();draw(20266+i)}
    const {calls,triangles}=draw(20286)
    const times=[],cpu=[]
    let start=await frame(),last=start,maxCalls=calls
    for(let i=0;i<120;i++){
      const before=performance.now()
      const m=draw(20286+i)
      cpu.push(performance.now()-before)
      maxCalls=Math.max(maxCalls,m.calls)
      const now=await frame()
      times.push(now-last);last=now
    }
    if(ctx.isContextLost())throw Error('WebGL context lost')
    const row={quality,count,sector,w:canvas.width,h:canvas.height,calls,maxCalls,triangles,
      fps:round(120000/(last-start)),p95:round(p95(times)),cpu95:round(p95(cpu))}
    result.runs.push(row)
    console.log('VFROW '+JSON.stringify(row))
  }
  s.close()
  return result
}
async function run(){
  const starts=[]
  if(districts){
    const {areaAt}=await import('../app/public/vectorfall/districts.js')
    for(let id=0;id<8;id++)for(let j=8;j<2300;j+=8){
      if(!Array.from({length:8},(_,k)=>areaAt(j+k)).every(n=>n===id))continue
      starts.push(j*8);break
    }
    assert.equal(starts.length,8)
  }
  for(const sub of ['vectorfall','triggerfriends'])fs.mkdirSync(path.join(dir,sub),{recursive:true})
  fs.copyFileSync(path.join(pub,'triggerfriends/three.module.min.js'),path.join(dir,'triggerfriends/three.module.min.js'))
  for(const file of fs.readdirSync(source).filter(f=>/^(vista-[3-7]\.webp|nature\.png)$/.test(f)))fs.copyFileSync(path.join(source,file),path.join(dir,'vectorfall',file))
  for(const f of fs.readdirSync(source).filter(f=>f.endsWith('.js')&&!['audio.js','client.js','ui.js'].includes(f))){
    let js=fs.readFileSync(path.join(source,f),'utf8')
    if(f==='scene.js'){
      if(districts){
        assert.ok(js.includes('const {d,v}=run,'))
        js=js.replace('const {d,v}=run,','const d=frame.at,v=720,')
      }
      assert.ok(js.includes('gl.render(world,cam)'))
      js=js.replace('gl.render(world,cam)','gl.render(world,cam);return gl.info.render')
    }
    fs.writeFileSync(path.join(dir,'vectorfall',f),js)
  }
  fs.writeFileSync(path.join(dir,'index.html'),'<!DOCTYPE html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#111"><canvas style="width:100vw;height:100vh"></canvas><script type=module>window.probe=('+measure.toString()+')('+JSON.stringify(districts?starts:null)+','+worlds+');probe.then(r=>console.log("VFRESULT "+JSON.stringify(r))).catch(e=>console.log("VFERROR "+e.stack))</script>')
  if(process.argv.includes('--prepare'))return
  const browser=await require('playwright').chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11']})
  try{
    const page=await browser.newPage({viewport:{width:1280,height:mobile?960:720},
      ...(mobile?{userAgent:'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/113.0.5672.136 LANcadeHandheld/1'}:{})})
    page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
    await page.route('**/*',route=>{
      const file=new URL(route.request().url()).pathname
      if(/^\/vectorfall\/(vista-[3-7]\.webp|nature\.png)$/.test(file))return route.fulfill({path:path.join(dir,file)})
      if(!/^\/(index\.html|(?:vectorfall|triggerfriends)\/[\w.-]+\.js)$/.test(file))return route.abort()
      return route.fulfill({path:path.join(dir,file),contentType:file.endsWith('.js')?'text/javascript':'text/html'})
    })
    await page.goto('http://localhost:4417/index.html')
    const result=await page.evaluate(()=>window.probe)
    console.log(result.gpu);console.table(result.runs)
    if(districts){
      assert.equal(result.runs.length,24)
      assert.ok(result.runs.every(r=>r.maxCalls<=32&&r.triangles>0))
    }else if(!base){
      assert.ok(result.runs.every(r=>r.maxCalls<=32))
      if(mobile&&!worlds)assert.deepEqual(result.runs.map(r=>r.w),[960,960,960,960,960,640,1280])
    }
    fs.writeFileSync(path.join(out,(districts?'districts-':worlds?'worlds-':'')+(mobile?'windows-android-layout-':'windows-')+(base?'before':'after')+'.json'),JSON.stringify(result,null,2))
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
