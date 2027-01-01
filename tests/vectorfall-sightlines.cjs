const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const base=process.argv.includes('--before'),root=path.resolve(__dirname,'../out/vectorfall',process.env.VECTORFALL_PROBE_DIR||'sightlines')
const dir=path.join(root,base?'before':'after')
const pub=path.resolve(__dirname,'../app/public')
async function probe({base,mobile}){
  const {scene}=await import('/vectorfall/scene.js')
  const {pilot,course}=await import('/vectorfall/rules.js')
  const canvas=document.querySelector('canvas'),s=scene(canvas),ctx=canvas.getContext('webgl2')
  const stats={frames:0,triangles:0,draws:0,uncut:0,uncutDraws:0,reduced:0,peak:0,impostors:0}
  const pixels=()=>{
    const a=new Uint8Array(canvas.width*canvas.height*4)
    ctx.readPixels(0,0,canvas.width,canvas.height,ctx.RGBA,ctx.UNSIGNED_BYTE,a)
    return a
  }
  for(const sector of [0,1,2]){
    const r={tempo:100,sector,mode:'standard',protect:15,events:true}
    const track=course(31415,r)
    const me=pilot({ship:3,profileColor:'#ed3025'},6,r)
    for(const t of [0,17,29,60,93,139,155,208,289,389,528,594,631,743,1047,1474,2280,2560,20250,20286,20445,24403]){
      const pilotView={...me,branch:t===2560?-1:t===2280?1:0,air:t===389?12:0}
      for(const quality of [2,0,1]){
        const draw=()=>s.render({t,r,track,me:pilotView,prefs:{quality,retro:true}})
        window.uncut=false
        const a=draw()
        stats.frames++;stats.triangles+=a.triangles;stats.draws+=a.calls
        stats.peak=Math.max(stats.peak,a.calls)
        stats.impostors+=a.cards
        const cut=base?null:pixels()
        if(quality===2&&!mobile&&[93,139,155,208,289,389,528,594,631,743,20286].includes(t))
          await window.save(sector+'-'+t,canvas.toDataURL('image/webp',.97).split(',')[1])
        if(!base){
          window.uncut=true
          const b=draw(),ref=pixels()
          stats.uncut+=b.triangles;stats.uncutDraws+=b.calls
          if(a.triangles>b.triangles)throw Error('more geometry after culling')
          if(a.triangles<b.triangles)stats.reduced++
          if(!cut.every((v,i)=>v===ref[i])){
            let n=0,delta=0,l=canvas.width,r=0,h=canvas.height,y=0
            for(let i=0;i<cut.length;i++)if(ref[i]!==cut[i]){
              const u=(i>>2)%canvas.width,v=Math.floor((i>>2)/canvas.width)
              l=Math.min(l,u);r=Math.max(r,u);h=Math.min(h,v);y=Math.max(y,v)
              n++;delta=Math.max(delta,Math.abs(ref[i]-cut[i]))
            }
            throw Error('visible geometry lost '+[sector,t,quality,mobile]+' '+JSON.stringify({n,delta,l,r,h,y,a,b}))
          }
        }
      }
    }
  }
  if(ctx.getError()||ctx.isContextLost())throw Error('WebGL')
  s.close()
  return stats
}
async function run(){
  fs.mkdirSync(dir,{recursive:true})
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11']})
  try{
    for(const mobile of [false,true]){
      const page=await browser.newPage({viewport:mobile?{width:800,height:600}:{width:1280,height:720},
        ...(mobile?{userAgent:'Android LANcadeHandheld'}:{})})
      const errors=[]
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
      await page.exposeFunction('save',(name,data)=>{
        assert.match(name,/^[0-2]-\d+$/)
        fs.writeFileSync(path.join(dir,name+'.webp'),Buffer.from(data,'base64'))
      })
      await page.route('**/*',route=>{
        const file=new URL(route.request().url()).pathname
        if(file==='/')return route.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas>'})
        if(!/^\/(vectorfall|triggerfriends)\/[\w.-]+\.js$/.test(file))return route.abort()
        let body=fs.readFileSync(path.join(base&&file.startsWith('/vectorfall/')?dir:pub,file),'utf8')
        if(file.endsWith('scene.js'))body=body.replace('viewVolume(cam,stage)','window.uncut?null:viewVolume(cam,stage)').replace('gl.render(world,cam)',`
          gl.render(world,cam)
          let cards=0
          for(const m of stage.children){
            if(!m.visible||!m.geometry.attributes.vfFloor)continue
            const floor=m.geometry.attributes.vfFloor,range=m.geometry.drawRange
            for(let k=range.start/6;k<(range.start+range.count)/6;k++)if(floor.getW(m.geometry.index.getX(k*6))<0)cards++
          }
          return {...gl.info.render,cards}`)
        return route.fulfill({contentType:'text/javascript',body})
      })
      await require('./vectorfall-artwork.cjs')(page)
      await page.goto('http://localhost:4417/')
      const data=await page.evaluate(probe,{base,mobile})
      assert.deepEqual(errors,[])
      console.log({mobile,...data})
      assert.ok(data.peak<=41)
      if(!base)assert.ok(data.reduced>0&&data.impostors>0)
      fs.writeFileSync(path.join(dir,mobile?'mobile.json':'desktop.json'),JSON.stringify(data,null,2))
      await page.close()
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
