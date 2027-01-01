// Capture the original app/public/vectorfall/*.js under
// out/vectorfall/gpu-pass/before/vectorfall/ before changing the renderer.
// node tests/vectorfall-gpu.cjs --match=before:before --pairs=24
// node tests/vectorfall-gpu.cjs --match=before:live,live:before --pairs=72
// node tests/vectorfall-gpu.cjs --pixels
// node tests/vectorfall-gpu-report.mjs
// One WebGL2 context for paired GPU timestamps, separate contexts for
// pixel checks. No readPixels, finish or screenshots in timed runs.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {chromium}=require('playwright')
// --isolated --match=before,live,live,before --pairs=72 starts a fresh page
// per build and times exactly one world + AA pass per animation callback.
// --isolated --match=before:live uses separate contexts and alternates
// builds on adjacent rAFs to control for longer-term GPU clock drift.
// Use --pixels --isolated separately to compare the matching snapshots.
const isolated=process.argv.includes('--isolated')
const dir=path.resolve('out/vectorfall/'+(isolated?'mobile-gpu':'gpu-pass')),pub=path.resolve('app/public')
const flag=k=>process.argv.includes('--'+k)
const option=(k,d)=>process.argv.find(x=>x.startsWith('--'+k+'='))?.split('=')[1]||d
const visual=flag('pixels'),count=Number(option('pairs',flag('quick')?12:64))
const names=['Metroplex','Foundry','Meltdown','Tunnel','720 km/h','Drei Ghosts','Power-ups','Boost','Explosion','Kombination','Retro','Langstrecke']
async function probe({visual,count,mobile,quick,flags,isolated}){
  const raf=()=>new Promise(requestAnimationFrame)
  const {course,pilot}=await import('/a/vectorfall/rules.js')
  const rows=[],sides=[]
  for(const key of isolated&&!visual&&flags.length===1?['a']:['a','b']){
    const {scene}=await import('/'+key+'/vectorfall/scene.js')
    // Both renderers must initialise their viewport from the same size.
    // Once A resizes a shared canvas, B would otherwise skip setSize.
    const canvas=!isolated&&!visual&&sides.length?sides[0].canvas:document.createElement('canvas')
    canvas.style='position:absolute;inset:0;width:100vw;height:100vh'
    if(!canvas.parentNode){
      canvas.width=mobile?1280:1856
      canvas.height=mobile?960:1044
      if(isolated&&!visual){
        // Keep presentation/compositor queueing outside the GPU timer.
        // Match the visible viewport exactly even when detached.
        Object.defineProperties(canvas,{clientWidth:{value:innerWidth},clientHeight:{value:innerHeight}})
      }else document.body.append(canvas)
    }
    const s=scene(canvas),gl=canvas.getContext('webgl2')
    const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    if(!ext&&!visual)throw Error('GPU timer unavailable. Do not substitute CPU measurements.')
    if(ext)gl.getParameter(ext.GPU_DISJOINT_EXT)
    const pending=[]
    function submit(frame,id,times){
      // Only time GPU draws. Submit one unmeasured frame to finish CPU
      // assembly and data uploads, then repeat its render passes unchanged.
      const stats=s.render(frame)
      const q=gl.createQuery()
      gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
      for(let rep=0;rep<4;rep++)stats.replay()
      gl.endQuery(ext.TIME_ELAPSED_EXT)
      pending.push({q,id,times})
      delete stats.replay
      return stats
    }
    function drain(){
      if(gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('GPU disjoint')
      while(pending.length&&gl.getQueryParameter(pending[0].q,gl.QUERY_RESULT_AVAILABLE)){
        const {q,id,times}=pending.shift()
        times[id]=gl.getQueryParameter(q,gl.QUERY_RESULT)/4e6
        gl.deleteQuery(q)
      }
    }
    sides.push({s,gl,canvas,submit,pending,drain})
  }
  const gl=sides[0].gl,ext=gl.getExtension('WEBGL_debug_renderer_info')
  const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'Unknown'
  if(/swiftshader|llvmpipe/i.test(gpu))throw Error('Software rendering')
  function setup(id){
    const sec=[0,1,2,1,0,2,0,1,0,2][id]
    const start=[76,1220,78,516,975,630,178,1282,182,780][id]
    const r={tempo:100,sector:sec,mode:'solo',protect:0,events:false}
    const base=course(31415,r)
    const me=pilot({ship:3,profileColor:'#ea2c21'},6,r)
    const others=id===5||id===9?[-1,1,0].map((x,i)=>({...pilot({ship:i+1},i,r),x,to:x,ahead:[3,7,13][i]})):[]
    const gates=id===6||id===9?[2,5,10].map((cell,i)=>({cell,n:3,i:1,j:i,closed:[i===1?-1:1],k:0,pick:i===0?-1:i===1?1:0,d:start+18+i*19,tick:1100+i*10})):[]
    const track=i=>({...base(i),n:3,sector:sec,fork:false,event:-1,gates:i===1?gates:[]})
    return (n,mode=0)=>{
      const t=1000+n,velocity=id===4||id===9?720:400
      const at=start+(id===8?0:id>=6?n*.54:n*velocity/216)
      if(id===8){me.exit=998;me.cause=0;me.flash=1018}
      if(id===7||id===9){me.pad=1;me.padAt=995}
      if(id===9){me.flash=1019;me.impact=2;me.hits=1}
      return {t,at,velocity,track,r,me,others,prefs:{quality:mode===2?1:2,retro:mode===1,ghosts:1},reduced:mode===3}
    }
  }
  if(isolated&&!visual){
    const v=sides[0],paired=sides.length===2
    let ctx=gl,side=0
    const timers=sides.map(v=>v.gl.getExtension('EXT_disjoint_timer_query_webgl2'))
    const pending=[],clock=()=>performance.now()
    const drain=()=>{
      for(const [k,v] of sides.entries())if(v.gl.getParameter(timers[k].GPU_DISJOINT_EXT))throw Error('GPU disjoint')
      while(pending.length){
        const {q,sample,gl}=pending[0]
        if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))break
        pending.shift()
        sample.gpu=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
        gl.deleteQuery(q)
      }
    }
    let sample
    globalThis.timedDraw=paint=>{
      if(!sample)return paint()
      const gl=ctx,timer=timers[side]
      const q=gl.createQuery()
      gl.beginQuery(timer.TIME_ELAPSED_EXT,q)
      try{paint()}finally{gl.endQuery(timer.TIME_ELAPSED_EXT)}
      gl.flush()
      pending.push({q,sample,gl})
    }
    let last=await raf(),previous
    let pair=0
    async function draw(f,out){
      for(let j=0;j<sides.length;j++){
        side=paired?(pair^j)&1:0
        ctx=sides[side].gl
        await single(f,out)
      }
      pair++
    }
    async function single(f,out){
      const now=await raf()
      if(previous)previous.frame=now-last
      last=now;drain()
      sample=out?{side}:null
      const t=clock(),stats=sides[side].s.render(f)
      if(out){
        sample.cpu=clock()-t
        Object.assign(sample,stats)
        out.push(sample)
      }
      previous=sample
    }
    const cold=[],first=setup(0)(0)
    await draw({...first,preview:true},cold)
    await draw({...first,t:-1},cold)
    await draw(first,cold)
    for(let i=0;i<30;i++)await draw(first,null)
    for(const id of quick?[0,1,3,5,6,8,9]:[0,1,2,3,4,5,6,7,8,9,10,11]){
      const f=setup(id<10?id:9),samples=[],entry=[]
      const mode=id===10?1:0
      const race={tempo:100,sector:2,mode:'standard',protect:0,events:true}
      const raceTrack=course(31415,race)
      const tick=i=>{
        if(id!==11)return f(i%32,mode)
        const r=f(i)
        // Traverse a long late race with its real seeded hazards, motion
        // and branching track. The other ten scenes use controlled poses.
        r.r=race;r.track=raceTrack;r.t=20200+i
        delete r.at;delete r.velocity
        return r
      }
      for(let i=0;i<10;i++)await draw(tick(i),i===0?entry:null)
      for(let i=0;i<(id===11?count*3:count);i++)await draw(tick(i),samples)
      rows.push({id,w:v.canvas.width,h:v.canvas.height,samples,entry:entry[0]})
    }
    previous.frame=(await raf())-last
    for(let i=0;i<120&&pending.length;i++){drain();if(pending.length)await raf()}
    for(const s of [...cold,...rows.flatMap(r=>[r.entry,...r.samples])])
      if(!(s.gpu>0&&s.frame>0&&s.calls>0))throw Error('Invalid sample '+JSON.stringify(s))
    if(gl.getError()||gl.isContextLost())throw Error('WebGL failure')
    const programs=globalThis.vfPrograms?.map(p=>p.cacheKey)
    for(const view of sides){
      if(view.gl.getError()||view.gl.isContextLost())throw Error("Lost WebGL context")
      view.s.close()
    }
    return {gpu,mobile,rows,flags,cold,programs}
  }
  function capture(v,f){
    const stats=v.s.render(f)
    const {width:w,height:h}=v.canvas
    const a=new Uint8Array(w*h*4)
    v.gl.readPixels(0,0,w,h,v.gl.RGBA,v.gl.UNSIGNED_BYTE,a)
    return {a,stats,w,h}
  }
  function diff(a,b){
    if(a.length!==b.length)throw Error('Resolution')
    let changed=0,large=0,sum=0,max=0
    for(let i=0;i<a.length;i+=4){
      const r=Math.abs(a[i]-b[i]),g=Math.abs(a[i+1]-b[i+1]),z=Math.abs(a[i+2]-b[i+2])
      const p=Math.max(r,g,z)
      if(p)changed++
      if(p>8)large++
      max=Math.max(max,p);sum+=r+g+z
    }
    return {changed,large,max,percent:large*400/a.length,mae:sum*4/(3*a.length)}
  }
  for(const id of (quick?[0,1,3,5,6,8,9]:[0,1,2,3,4,5,6,7,8,9])){
    const frame=setup(id)
    for(let i=0;i<10;i++){
      await raf()
      const f=frame(i)
      for(const v of sides)v.s.render(f)
    }
    if(visual){
      for(const [n,mode] of (quick?[[6,0]]:[[6,0],[16,0],[6,1],[9,2],[8,3]])){
        await raf()
        const f=frame(n,mode)
        const [left,right]=sides.map(v=>capture(v,f))
        const delta=diff(left.a,right.a)
        const control=diff(left.a,capture(sides[0],f).a)
        if(left.stats.samples!==right.stats.samples||left.w!==right.w||left.h!==right.h)throw Error('AA or resolution changed')
        if(!quick&&n===6&&!mode){
          const shots=sides.map(v=>v.canvas.toDataURL('image/webp',.94).split(',')[1])
          for(let k=0;k<2;k++)await window.save(id+'-'+k,shots[k])
        }
        rows.push({id,n,mode,w:left.w,h:left.h,delta,control,stats:[left.stats,right.stats]})
      }
    }else{
      const data=[[],[]],stats=[]
      for(let i=0;i<count;i++){
        await raf()
        for(const v of sides)v.drain()
        const f=frame(i%24)
        for(let j=0;j<2;j++){
          const side=(i^(i>>1)^j^id)&1
          stats[side]=sides[side].submit(f,i,data[side])
        }
      }
      for(let k=0;k<120&&sides.some(v=>v.pending.length);k++){
        await raf()
        for(const v of sides)v.drain()
      }
      if(sides.some(v=>v.pending.length)||data.some(a=>a.length!==count||a.some(n=>!Number.isFinite(n)||n<=0)))throw Error('Incomplete GPU timings')
      if(stats[0].samples!==stats[1].samples)throw Error('Different AA settings')
      rows.push({id,w:sides[0].canvas.width,h:sides[0].canvas.height,data,stats})
    }
  }
  for(const {gl,s} of sides){
    if(gl.isContextLost()||gl.getError())throw Error('WebGL failure')
    s.close()
  }
  return {gpu,mobile,rows,flags}
}
const percentile=(a,q)=>a.slice().sort((x,y)=>x-y)[Math.floor(q*a.length)]
async function run(){
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11']})
 try{
  let serial=0
  for(const pair of option('match',isolated&&!visual?'before,live,live,before':'before:live').split(',')){
   serial++
   const versions=pair.split(':')
   for(const v of versions)assert.match(v,/^(before|live|step\d+)$/)
   for(const mobile of flag('windows')?[false]:flag('mobile')?[true]:[false,true]){
    const errors=[],layout=mobile?'android-layout':'windows'
    const page=await browser.newPage({viewport:{width:1280,height:mobile?960:720},...(mobile?{userAgent:'Mozilla/5.0 (Android 14) LANcadeHandheld'}:{})})
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-1100))})
    page.on('pageerror',e=>errors.push(e.message))
    const prefix=isolated&&!visual&&versions.length===2?'adjacent-'+versions.join('-')+'-'+layout:isolated&&!visual?(flag('quick')?'trial-':'run-')+serial+'-'+versions[0]+'-'+layout:(visual?'visual-':flag('quick')?'probe-':'time-')+versions.join('-')+'-'+layout
    await page.exposeFunction('save',(name,data)=>{
      assert.match(name,/^\d+-[01]$/)
      fs.writeFileSync(path.join(dir,prefix+'-'+name+'.webp'),Buffer.from(data,'base64'))
    })
    await page.route('**/*',r=>{
      const file=new URL(r.request().url()).pathname
      if(file==='/')return r.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0">'})
      const m=file.match(/^\/([ab])\/(vectorfall|triggerfriends)\/([\w.-]+\.js)$/)
      if(!m)return r.abort()
      const [,side,sub,name]=m,version=versions[side==='a'?0:1]
      const root=version==='live'||sub==='triggerfriends'?pub:path.join(dir,version)
      let body=fs.readFileSync(path.join(root,sub,name),'utf8')
      if(name==='scene.js')body=body.replace('function render(frame){',visual||isolated?'$&':'$&gl.resetState();')
        .replace('gl.forceContextLoss()',visual||isolated?'gl.forceContextLoss()':'void 0')
        .replace('const {d,v}=run,','const d=frame.at??run.d,v=frame.velocity??run.v,')
        .replace('return aa.draw(paintWorld,w,ch,quality,retro,preview,!motion)', isolated?'globalThis.vfPrograms=gl.info.programs;globalThis.timedDraw?globalThis.timedDraw(()=>aa.draw(paintWorld,w,ch,quality,retro,preview,!motion)):aa.draw(paintWorld,w,ch,quality,retro,preview,!motion);return {samples:globalThis.aaProbe,triangles:gl.info.render.triangles,calls:gl.info.render.calls,programs:gl.info.programs.length,lamps:world.children.filter(o=>o.isPointLight&&o.intensity>0).length}':'aa.draw(paintWorld,w,ch,quality,retro,preview,!motion);return {replay:()=>aa.draw(paintWorld,w,ch,quality,retro,preview,!motion),samples:globalThis.aaProbe,triangles:gl.info.render.triangles,calls:gl.info.render.calls,lamps:world.children.filter(o=>o.isPointLight&&o.intensity>0).length}')
      if(name==='antialias.js')body=body.replace('function draw(paint,w,h,quality,retro,preview,reduced=false){','$&globalThis.aaProbe=-1;')
        .replace('if(!target||target.width','globalThis.aaProbe=samples;if(!target||target.width')
      return r.fulfill({contentType:'text/javascript',body})
    })
    await require('./vectorfall-artwork.cjs')(page)
    await page.goto('http://localhost:4417/')
    let result
    try{result=await page.evaluate(probe,{visual,count,mobile,quick:flag('quick'),flags:versions,isolated})}
    finally{if(errors.length)console.error(errors.slice(0,2));await page.close()}
    assert.deepEqual(errors,[])
    for(const row of result.rows){
      row.name=names[row.id]
      if(!visual&&!isolated){
        row.median=row.data.map(a=>percentile(a,.5))
        row.p95=row.data.map(a=>percentile(a,.95))
        row.ratio=percentile(row.data[1].map((x,i)=>x/row.data[0][i]),.5)
      }
    }
    fs.writeFileSync(path.join(dir,prefix+'.json'),JSON.stringify(result,null,2))
    if(visual){
      const worst=result.rows.reduce((a,b)=>a.delta.percent>b.delta.percent?a:b)
      console.log(prefix,worst.name,worst.mode,worst.delta,worst.control)
      assert.ok(result.rows.every(r=>r.delta.percent<.1&&r.delta.mae<.08))
    }else if(isolated){
      console.log(prefix,result.rows.map(r=>[.5,.95].map(q=>percentile(r.samples.map(s=>s.gpu),q).toFixed(2)).join('/')).join(' '))
    }else console.log(prefix,'paired delta %',result.rows.map(r=>Math.round((r.ratio-1)*1000)/10),'medians',result.rows.map(r=>r.median.map(v=>v.toFixed(2)).join('/')).join(' '))
   }
  }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
