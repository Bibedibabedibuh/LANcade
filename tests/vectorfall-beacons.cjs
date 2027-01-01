// Sample the real r160 renderer with controlled obstacle / pickup pairs.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
async function probe(){
  const {scene}=await import('/vectorfall/scene.js')
  const {course,pilot,travel,move,step,BLOCK}=await import('/vectorfall/rules.js')
  const canvas=document.querySelector('canvas'),s=scene(canvas),ctx=canvas.getContext('webgl2')
  const me=pilot({ship:3},3,{mode:'standard'})
  const check=(ok,message)=>{if(!ok)throw Error(message)}
  function frame({cell=2,k=0,t=635,metres=9,quality=0,mode='standard',retro=false,reduced=false,split=false}={}){
    const r={tempo:100,sector:0,mode,protect:0,events:true}
    const track=course(31415,r),{d,v}=travel(t,r)
    const gate={k,n:3,closed:[0],pick:-1,cell,d:d+metres,tick:t+Math.max(1,Math.round(metres*216/v))}
    const test=i=>({...track(i),n:3,fork:split,gates:i===Math.floor(t/BLOCK)?[gate]:[]})
    s.render({r,track:test,t,me,prefs:{quality,retro},reduced})
    const lamps=window.world.children.filter(o=>o.isPointLight&&o.name==='Cell light')
    check(lamps.length===2,'lamp pool changed')
    return lamps.filter(l=>l.intensity>0)
  }
  function pixels(){
    const a=new Uint8Array(canvas.width*canvas.height*4)
    ctx.readPixels(0,0,canvas.width,canvas.height,ctx.RGBA,ctx.UNSIGNED_BYTE,a)
    return a
  }
  const tests=[]
  for(const [cell,channel] of [[2,1],[5,2],[10,0]]){
    const opts={cell,reduced:true}
    window.blackout=true
    frame(opts)
    const off=pixels()
    window.blackout=false
    const lamps=frame(opts),on=pixels()
    check(lamps.length===1,'wrong light count')
    // Exclude the hovering symbol and the obstacle frame. Only the real
    // lighting changes between these captures, including on the rail.
    let road=0,rail=0
    for(let i=0;i<on.length;i+=4){
      const x=(i/4%canvas.width)/canvas.width,y=1-Math.floor(i/4/canvas.width)/canvas.height
      if(on[i+channel]-off[i+channel]<16)continue
      if(x>.23&&x<.44&&y>.61&&y<.83)road++
      if(x>.12&&x<.30&&y>.38&&y<.61)rail++
    }
    check(road>50&&rail>50,'unlit road or rail '+JSON.stringify({cell,road,rail}))
    tests.push({cell,road,rail})
    frame(opts)
    const pixelsCopy=pixels()
    check(on.every((v,i)=>v===pixelsCopy[i]),'non-deterministic reduced motion')
    for(const k of [0,6,10]){
      for(const quality of [0,1,2]){
        const scene={cell,k,t:20286,metres:33,quality}
        check(frame(scene).length===1,'inactive cell at speed')
        const lit=pixels()
        frame({...scene,cell:0})
        const bare=pixels()
        let signal=0,match=0
        for(let i=0;i<bare.length;i+=4){
          const x=(i/4%canvas.width)/canvas.width,y=Math.floor(i/4/canvas.width)/canvas.height
          if(x<.46||x>.54||y<.37||y>.59)continue
          const r=bare[i],g=bare[i+1],b=bare[i+2]
          if(k===0?r>155&&g<62&&b<62:k===6?r>190&&g>170&&b<85:r<90&&g>152&&b>170){
            signal++
            if(Math.abs(lit[i]-r)+Math.abs(lit[i+1]-g)+Math.abs(lit[i+2]-b)<12)match++
          }
        }
        check(signal>8&&match/signal>.95,'warning light at speed '+JSON.stringify({k,quality,cell,signal,match}))
      }
    }
  }
  for(const opts of [{mode:'hard'},{mode:'pure'},{t:21600},{cell:0},{metres:140}]){
    check(frame(opts).length===0,'leaked light '+JSON.stringify(opts))
  }
  check(frame({mode:'solo',t:21601}).length===1,'solo overtime')
  check(frame({t:480,split:true}).length===2,'split lighting')
  check(frame({retro:true}).length===1,'missing retro light')
  const r={tempo:100,mode:'solo',sector:0,protect:0,events:true},track=course(31415,r)
  const ghost={...pilot({ship:1},2,r),x:-1,to:-1}
  const fade=[],pan=[],turn=[],fold=[]
  for(let t=70;t<105;t++){
    if(t===73)move(me,'right',3,t)
    if(t===90)move(me,'down',3,t)
    step(me,t,3,180)
    s.render({r,track,t,me,others:t<86?[ghost]:[],prefs:{quality:2}})
    const echo=world.children.find(o=>o.userData.echo)
    const glider=world.children.find(o=>o.userData.jet&&o.visible)
    fade.push(echo.visible?echo.userData.echo.opacity:0)
    pan.push(camera.position.x)
    turn.push(glider.userData.turn)
    fold.push(glider.scale.y)
  }
  check(fade[0]===0&&fade[6]>0&&fade[6]<fade[12]&&fade[19]<fade[12]&&fade[19]>0&&fade[28]===0,'ghost fade')
  check(Math.max(...turn)>.65&&turn.at(-1)<.01,'yaw does not recover')
  check(fold[19]===1&&fold[20]<1&&fold[20]>fold[24]&&fold.at(-1)<.56,'compression')
  const delta=pan.slice(1).map((x,i)=>Math.abs(x-pan[i]))
  check(Math.max(...delta)<.58&&delta[2]<.12,'chase camera snap')
  const tiles=new Set()
  for(let age=0;age<55;age+=2){
    s.render({r,track,t:171+age,me:{...me,low:false,exit:171,flash:191,impact:0,cause:0}})
    const mesh=world.getObjectByName('Selective bloom and exhaust'),geo=mesh.geometry
    check(geo.drawRange.count<=geo.index.count,'sprite budget')
    for(let j=0;j<geo.drawRange.count;j+=3){
      const i=geo.index.getX(j)
      const uv=geo.attributes.uv,x=uv.getX(i),y=uv.getY(i)
      if(x>=5&&x<9)tiles.add(Math.floor(x-5)+Math.floor(y)*4)
    }
  }
  check([0,1,2,3,4,6].every(i=>tiles.has(i)),'incomplete explosion')
  console.log('ghost, yaw, pan, compression and sprite atlas OK')
  check(!ctx.getError()&&!ctx.isContextLost(),'WebGL error')
  s.close()
  return tests
}
async function run(){
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11']})
  try{
    for(const mobile of [false,true]){
      const page=await browser.newPage({viewport:{width:960,height:540},...(mobile?{userAgent:'Android LANcadeHandheld'}:{})})
      const errors=[]
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
      await page.route('**/*',r=>{
        const file=new URL(r.request().url()).pathname
        if(file==='/')return r.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas style="width:100%;height:100%"></canvas></body>'})
        if(!/^\/(vectorfall|triggerfriends)\/[\w.-]+\.js$/.test(file))return r.abort()
        let body=fs.readFileSync(path.join(__dirname,'../app/public',file),'utf8')
        if(file.endsWith('scene.js'))body=body.replace('gl.render(world,cam)',`
          window.world=world;window.camera=cam
          if(window.blackout)for(const l of world.children)if(l.name==='Cell light'){
            l.userData.flux.setScalar(0);l.intensity=0
          }
          gl.render(world,cam)`)
        return r.fulfill({contentType:'text/javascript',body})
      })
      await require('./vectorfall-artwork.cjs')(page)
      await page.goto('http://localhost:4417/')
      console.log({mobile,litPixels:await page.evaluate(probe)})
      assert.deepEqual(errors,[])
      await page.close()
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
