// Compare the saved release candidate against a frozen source snapshot.
// No game assets or player data leave this process.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {chromium}=require('playwright')
const dir=path.resolve('out/vectorfall/streaming'),pub=path.resolve('app/public')
async function probe({versions,visual,starts}){
  const raf=()=>new Promise(requestAnimationFrame)
  const {course,pilot}=await import('/after/vectorfall/rules.js')
  const rows=[]
  window.jobs={ready:0,miss:0,base:0}
  const views=await Promise.all(versions.map(async v=>{
    const canvas=document.createElement('canvas')
    canvas.style='position:absolute;width:100vw;height:100vh;top:0;left:0'
    document.body.append(canvas)
    const {scene}=await import('/'+v+'/vectorfall/scene.js')
    const s=scene(canvas),ctx=canvas.getContext('webgl2')
    const rgba=new Uint8Array(4*1920*1080)
    return {s,canvas,ctx,read(){
      ctx.readPixels(0,0,canvas.width,canvas.height,ctx.RGBA,ctx.UNSIGNED_BYTE,rgba)
      return rgba.subarray(0,canvas.width*canvas.height*4)
    }}
  }))
  const p95=x=>x.slice().sort((a,b)=>a-b)[Math.floor(x.length*.95)]
  const avg=x=>x.reduce((s,n)=>s+n,0)/x.length
  for(const sector of [0,1,2]){
    const r={tempo:100,sector,mode:'solo',protect:0,events:false}
    const base=course(31415,r),track=i=>({...base(i),n:3,sector,fork:false,event:-1,gates:[]})
    const me=pilot({ship:3,profileColor:'#ea2c21'},6,r)
    const frame=(at,t,quality=2,reduced=false)=>({at,t,r,track,me,reduced,prefs:{quality,retro:false}})
    for(let i=0;i<24;i++){
      await raf()
      for(const {s} of views)s.render(frame(12+i,976+i))
    }
    if(visual){
      for(const [id,start] of starts.entries())for(const [offset,t,quality,reduced] of [[0,1000,2,false],[19,1347,2,false],[28,1902,1,true]]){
        await raf()
        const shot=frame(start+offset,t,quality,reduced)
        const pixels=views.map(view=>{
          view.s.render(shot)
          return view.read()
        })
        const [ref,actual]=pixels
        if(ref.length!==actual.length)throw Error('Resolution')
        let delta=0,changed=0,visible=0,max=0
        for(let i=0;i<ref.length;i+=4){
          let peak=0
          for(let k=0;k<3;k++){
            const diff=Math.abs(ref[i+k]-actual[i+k])
            peak=Math.max(peak,diff);delta+=diff
          }
          if(peak)changed++
          if(peak>8)visible++
          max=Math.max(max,peak)
        }
        const n=actual.length/4
        rows.push({sector,id,t,quality,changed,visible,percent:visible*100/n,mean:delta/(3*n),max})
        if((t===1000&&[0,6,0][sector]===id)||visible/n>.002){
          for(let i=0;i<views.length;i++)await window.save(versions[i]+'-'+sector+'-'+id+'-'+t,views[i].canvas.toDataURL('image/webp',.94).split(',')[1])
        }
      }
    }else{
      const times=[],cpu=[],calls=[]
      let then=await raf()
      for(let i=0;i<480;i++){
        const shot=frame(16+i*720/216,1000+i)
        const a=performance.now(),m=views[0].s.render(shot)
        cpu.push(performance.now()-a);calls.push(m.calls)
        const now=await raf()
        times.push(now-then);then=now
      }
      rows.push({sector,frames:cpu.length,mean:avg(cpu),p95:p95(cpu),fps:1000/avg(times),frame95:p95(times),maxCalls:Math.max(...calls)})
    }
  }
  for(const v of views){
    if(v.ctx.getError()||v.ctx.isContextLost())throw Error('WebGL')
    v.s.close()
  }
  return {rows,jobs:window.jobs}
}
async function run(){
 const visual=process.argv.includes('--pixels')
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11']})
 try{
  for(const mobile of [false,true]){
   const layout=mobile?'android-layout':'windows'
   const starts=JSON.parse(fs.readFileSync(path.join(dir,'districts-windows-before.json'))).runs.slice(0,8).map(x=>x.start)
   const errors=[],results=[]
   for(const versions of visual?[['before','after']]:[['before'],['after'],['after'],['before']]){
    const page=await browser.newPage({viewport:{width:1280,height:mobile?960:720},...(mobile?{userAgent:'Android LANcadeHandheld'}:{})})
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,320))})
    page.on('pageerror',e=>errors.push(e.message))
    await page.exposeFunction('save',(name,data)=>{
      assert.match(name,/^(before|after)-\d+-\d+-\d+$/)
      fs.writeFileSync(path.join(dir,layout+'-'+name+'.webp'),Buffer.from(data,'base64'))
    })
    await page.route('**/*',route=>{
      const file=new URL(route.request().url()).pathname
      if(file==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0">'})
      const match=file.match(/^\/(before|after)\/(vectorfall|triggerfriends)\/([\w.-]+\.js)$/)
      if(!match)return route.abort()
      const [,v,sub,name]=match
      let body=fs.readFileSync(path.join(v==='before'&&sub==='vectorfall'?path.join(dir,v):pub,sub,name),'utf8')
      if(name==='scene.js')body=body.replace('const {d,v}=run,','const d=frame.at,v=720,')
        .replace('gl.render(world,cam)','gl.render(world,cam);return gl.info.render')
      if(name==='stream.js')body=body.replace('const retired=item.build','if(ready)window.jobs.ready++;else window.jobs.miss++;const retired=item.build')
      if(name==='route.js'&&v==='after')body=body.replace('if(!same){','if(!same){window.jobs.base++;')
      return route.fulfill({contentType:'text/javascript',body})
    })
    await require('./vectorfall-artwork.cjs')(page)
    await page.goto('http://localhost:4417/')
    const data=await page.evaluate(probe,{versions,visual,starts})
    await page.close()
    assert.deepEqual(errors,[])
    results.push({versions,...data})
    fs.writeFileSync(path.join(dir,(visual?'pixels-':'runs-')+layout+'.json'),JSON.stringify(results,null,2))
    if(visual){
      const worst=data.rows.reduce((a,b)=>a.percent>b.percent?a:b)
      console.log(layout,data.jobs,worst)
      assert.ok(worst.percent<.2)
    }else{
      console.log(layout,versions,data.jobs,data.rows.map(r=>[r.mean.toFixed(3),r.p95.toFixed(2),r.fps.toFixed(2),r.maxCalls]))
      if(versions[0]==='after')assert.ok(data.jobs.ready>data.jobs.miss)
    }
   }
  }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
