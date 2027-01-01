// Replays through the real VF modules. The PCF candidates live only in this test.
// Save app/public/vectorfall under out/vectorfall/shadows/vectorfall before editing.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {chromium}=require('playwright')
const pub=path.resolve(__dirname,'../app/public')
const dusk=process.argv.includes('--dusk')
const out=path.resolve(__dirname,'../out/vectorfall',process.env.VECTORFALL_PROBE_DIR||(dusk?'dusk':'shadows'))
const variants=process.argv.slice(2).filter(v=>v!=='--dusk')
if(!variants.length)variants.push('after')
const pcfSetup=`
  const testSun=new T.DirectionalLight(0xfff8ea,1.58)
  testSun.castShadow=true
  const sideLength=Number(probeName.split('-')[1])
  if(gl.capabilities.maxTextureSize<sideLength)throw Error('map too large')
  gl.shadowMap.enabled=true
  gl.shadowMap.type=probeName.startsWith('soft')?T.PCFSoftShadowMap:T.PCFShadowMap
  const sm=testSun.shadow
  sm.mapSize.set(sideLength,sideLength)
  Object.assign(sm.camera,{left:-36,right:36,top:36,bottom:-36,near:1,far:154})
  sm.camera.updateProjectionMatrix()
  sm.bias=-.00032;sm.normalBias=.035
  if(gl.shadowMap.type===T.PCFShadowMap)sm.radius=1.5
  world.add(testSun,testSun.target,new T.AmbientLight(0xffffff,1.94))
  const receiver=new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide})
`
const pcfRender=`
    // Snap the light in light space to keep stationary casters on the same texel grid.
    const lightDir=new T.Vector3(-39,62,27),right=new T.Vector3().crossVectors(up,lightDir).normalize()
    const vertical=new T.Vector3().crossVectors(lightDir,right).normalize()
    const aim=testSun.target.position.set(cx(d+18),cy(d+18),-d-18)
    const pitchTexel=72/sideLength
    for(const axis of [right,vertical]){
      const x=aim.dot(axis)
      aim.addScaledVector(axis,Math.round(x/pitchTexel)*pitchTexel-x)
    }
    aim.add(stage.position);testSun.position.copy(aim).add(lightDir)
    for(const [key,obj] of ships)obj.children[0].castShadow=used.has(key)&&key.includes(':false:')
    effects.mesh.castShadow=true
    for(const mesh of stage.children)if(mesh!==effects.mesh){
      if(mesh.isInstancedMesh)mesh.castShadow=mesh.visible&&Math.abs(mesh.instanceMatrix.array[14]+d+10)<84
      else if(mesh.visible){
        mesh.material=receiver;mesh.receiveShadow=true
        if(!mesh.geometry.attributes.normal){
          const normal=new Float32Array(mesh.geometry.attributes.position.count*3)
          for(let i=1;i<normal.length;i+=3)normal[i]=1
          mesh.geometry.setAttribute('normal',new T.BufferAttribute(normal,3))
        }
      }
    }
`
function instrument(body,variant){
  const pcf=variant.includes('-')
  const mode={linear:'Linear',aces:'ACESFilmic',reinhard:'Reinhard',agx:'AgX'}[variant]
  const setup=(mode?'gl.toneMapping=T.'+mode+'ToneMapping;':'')+'const probeName='+JSON.stringify(variant)+';gl.info.autoReset=false;'+(pcf?pcfSetup:'')
  if(variant==='clear')body=body.replace('world.fog.near=81+v/10;world.fog.far=maxDistance+18','world.fog.near=1800;world.fog.far=1900')
  return body.replace('world.add(stage)', 'world.add(stage);'+setup)
    .replace('gl.render(world,cam)',(pcf?pcfRender:'')+`
      gl.info.reset()
      gl.render(world,cam)
      return [gl.info.render.calls,gl.info.render.triangles,gl.info.memory.geometries,gl.info.memory.textures,
        gl.info.programs.length,T.REVISION,gl.capabilities.isWebGL2,gl.capabilities.maxTextureSize,
        cam.position.x,cam.position.y,cam.position.z,cam.quaternion.x,cam.quaternion.y,cam.quaternion.z,cam.quaternion.w,cam.fov]
    `).replace('gl.dispose();', (pcf?'sm.dispose();receiver.dispose();':'')+'gl.dispose();')
}
async function replay({variant,dusk}){
  const {scene}=await import('/vectorfall/scene.js')
  const {course,pilot,travel,action,move,step,height,crossed}=await import('/vectorfall/rules.js')
  const canvas=document.querySelector('canvas'),s=scene(canvas),ctx=canvas.getContext('webgl2')
  const ext=ctx.getExtension('WEBGL_debug_renderer_info')
  const result={gpu:ext&&ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL),runs:[],shots:{},speed:[]}
  const cache=[]
  const group=i=>{
    const r={tempo:100,sector:i,mode:'standard',protect:15,events:true}
    return cache[i]??={r,track:course(31415,r)}
  }
  const base=pilot({ship:3,profileColor:'#ed3025'},6,group(0).r)
  const ghosts=[-1,1,-1].map((x,i)=>({...base,slot:i,ship:i+1,x,to:x,air:i===2?18:0,profileColor:'#22ccd6'}))
  function draw(t,sector=0,p={},others=[],quality=0,params={}){
    return s.render({...group(sector),t,me:{...base,...p},others,prefs:{retro:false,quality},...params})
  }
  const test=draw(93)
  if(test[5]!=='160'||!test[6])throw Error('Expected r160 WebGL2')
  Object.assign(result,{revision:test[5],webgl2:test[6],maxTextureSize:test[7],DPR:devicePixelRatio,w:canvas.width,h:canvas.height})
  async function shot(id,t,sector=0,p={},others=[],quality=0,params={}){
    const sample=draw(t,sector,p,others,quality,params)
    const png=canvas.toDataURL('image/png').split(',')[1]
    result.shots[id]={t,sector,quality,w:canvas.width,h:canvas.height,camera:sample.slice(8),stats:sample.slice(0,5)}
    await window.save(id,png)
  }
  await shot('M1',93)
  await shot('M1-bridge',389)
  if(dusk){
    for(const [name,sector] of [['Metroplex',0],['Foundry',1],['Meltdown',2]]){
      for(const t of [93,139,208,290,389,528,594,752,1474,20250]){
        await shot(name+'-'+t,t,t===20250?(sector+2)%3:sector)
      }
    }
  }
  if(dusk||variant==='clear'||variant==='after'){
    await shot('M2-720',20391,2)
    await shot('F1-720',20250,0)
    await shot('D1-720',20250,1)
    await shot('S1-720',20250,2)
  }
  const grade=['linear','reinhard','aces','agx'].includes(variant)
  if(grade){
    await shot('M2',631)
    await shot('F1',392,1)
    await shot('D1',1474,2,{scan:2000})
  }
  if(!grade&&!variant.includes('-')){
    await shot('garage',211,0,{},[],0,{preview:true})
    await shot('ignition',208,0,{air:5})
    await shot('hit',20286,1,{shield:0,immune:20356,flash:20301},ghosts)
    await shot('contact',208,0,{flash:218})
    await shot('attack',20286,1,{threat:{a:4,x:-1,at:20305}},ghosts)
    await shot('debris',21620,0,{exit:21610,shield:0},ghosts)
    for(const mode of ['standard','solo','hard','pure']){
      const r={...group(0).r,mode}
      await shot(mode,139,0,{shield:mode==='hard'?0:1},[],0,{r,track:course(31415,r)})
    }
    await shot('retro',93,0,{},[],0,{prefs:{retro:true,quality:0}})
    await shot('quiet',20286,1,{immune:20300,shield:0},ghosts,0,{reduced:true})
    await shot('M1-launch',57)
    await shot('M1-hover',208)
    await shot('M1-low',208,0,{low:true})
    await shot('M1-lift',208,0,{air:19})
    await shot('M2',631)
    await shot('M2-exit',728)
    await shot('M2-day',752)
    await shot('F1',392,1)
    await shot('F1-press',1593,1)
    await shot('F1-duck',645,1,{low:true})
    await shot('D1',1474,2,{scan:2000})
    await shot('S1',20445,2,{air:12})
    await shot('S1-bend',20501,2,{low:true})
    for(const [i,t] of [1047,1050,1053,1056,1059].entries())await shot('gap-'+i,t,0,{air:t-1032})
    await shot('N1',20286,1,{shield:0,immune:20300,scan:20500},ghosts)
    await shot('N1-low',20286,1,{shield:0,immune:20300,scan:20500},ghosts,1)
    await shot('R1',21640,0,{exit:21612},ghosts.slice(0,1))
    const times=[0,15,45,90,150,210,270,330,360],windows=[2.5,2.1,1.8,1.5,1.25,1.05,.95,.85]
    const all=Array.from({length:31},(_,i)=>group(0).track(i).gates).flat()
    for(const [i,lead] of windows.entries()){
      const gate=all.find(g=>g.tick>=(times[i]+(i?4:0)+lead+.5)*60&&g.tick<times[i+1]*60)
      const t=gate.tick-Math.ceil((lead+.5)*60),{v,d}=travel(t,group(0).r)
      result.speed.push({v,t,inputLead:lead,action:action(gate.k),distance:Math.round(gate.d-d),extent:Math.max(295,v/3.6*1.65+85)})
      await shot('speed-'+i,t)
    }
  }
  const combo=[],p={...base},block=group(2).track(28)
  // Derive inputs from the seeded course so this replay also exercises
  // new combinations without accepting a collision.
  result.combo=[]
  for(let t=20286;t<=20512;t++){
    const x=p.x,y=height(p)
    const next=block.gates.find(g=>g.tick>=t)
    const dt=next.tick-t,a=action(next.k)
    if(p.low&&dt>14)move(p,'up',block.n,t)
    if(dt<=40&&p.x===p.to&&p.x!==next.target)move(p,p.x<next.target?'right':'left',block.n,t)
    if(dt===18&&a==='J')move(p,'jump',block.n,t)
    if(dt===14&&a==='C')move(p,'down',block.n,t)
    step(p,t,block.n,720)
    const gate=block.gates.find(g=>g.tick===t)
    if(gate){
      const cross=crossed(gate,p,x,y)
      if(cross.collision)throw Error('Replay collision '+t)
      result.combo.push({t,action:action(gate.k),...cross})
    }
    combo.push({...p})
  }
  const next=()=>new Promise(requestAnimationFrame)
  const percentile=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.ceil(a.length*p)-1]
  const round=x=>Math.round(x*100)/100
  for(const [id,tick,sector,quality] of (variant.includes('-')||grade?[['M1',62,0,0]]:
    [['M1',62,0,0],['F1',375,1,0],...(dusk?[['D1',1420,2,0]]:[]),['S1',20286,2,0],['N1',20286,1,0],['low',20286,1,1]])){
    const packed=id==='N1'||id==='low'
    const count=id==='S1'?combo.length:160
    const flight=i=>id==='S1'&&i>=0?draw(tick+i,sector,combo[i]):draw(tick+i,sector,packed?{shield:0,immune:20355,flash:20300,scan:20500}:i>=20&&i<59?{air:i-19}:{},packed?ghosts:[],quality)
    for(let i=0;i<36;i++){await next();flight(i-36)}
    const times=[],cpu=[],calls=[],tris=[]
    let start=await next(),last=start
    for(let i=0;i<count;i++){
      const before=performance.now(),stats=flight(i)
      cpu.push(performance.now()-before)
      calls.push(stats[0]);tris.push(stats[1])
      const now=await next()
      times.push(now-last);last=now
    }
    result.runs.push({id,fps:round(count*1000/(last-start)),p50:round(percentile(times,.5)),p95:round(percentile(times,.95)),
      cpu50:round(percentile(cpu,.5)),cpu95:round(percentile(cpu,.95)),calls:calls[0],maxCalls:Math.max(...calls),triangles:tris[0],maxTriangles:Math.max(...tris)})
  }
  result.resources=[]
  for(let n=0;n<10;n++){
    for(let i=0;i<12;i++){
      const sample=draw(20286+i*13,i%3,{slot:i,ship:i,exit:i%3===0?20280:null},ghosts,i%3)
      if(i===11)result.resources.push(sample.slice(2,5))
    }
    await next()
  }
  result.steady=[]
  for(let n=0;n<10;n++){
    for(let i=0;i<3;i++){
      const sample=draw(20286,i,{slot:i,ship:i},ghosts,0)
      if(i===2)result.steady.push(sample.slice(2,5))
    }
    await next()
  }
  if(variant==='after'){
    const {acceptance}=await import('/checks.mjs')
    result.acceptance=await acceptance({s,ctx,canvas,base,ghosts,group,draw,combo,next})
  }
  if(ctx.getError()||ctx.isContextLost())throw Error('WebGL error')
  s.close()
  return result
}
async function run(){
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11']})
  try{
    for(const variant of variants){
      assert.match(variant,/^(before|after|clear|s\d\d|linear|aces|reinhard|agx|(pcf|soft)-(1024|2048))$/)
      const dir=path.join(out,variant)
      fs.mkdirSync(dir,{recursive:true})
      const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1})
      const errors=[]
      page.on('console',m=>{if(m.type()==='error'&&!errors.length){errors.push(m.text());console.error(m.text().slice(0,1600))}})
      page.on('pageerror',e=>errors.push(e.message))
      await page.exposeFunction('save',(id,data)=>{
        assert.match(id,/^[a-z0-9-]+$/i)
        fs.writeFileSync(path.join(dir,id+'.png'),Buffer.from(data,'base64'))
      })
      await page.route('**/*',route=>{
        const file=new URL(route.request().url()).pathname
        if(file==='/checks.mjs')return route.fulfill({contentType:'text/javascript',path:path.join(__dirname,'vectorfall-visibility.mjs')})
        if(file==='/')return route.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas>'})
        if(!/^\/(vectorfall|triggerfriends)\/[\w.-]+\.js$/.test(file))return route.abort()
        const folder=!file.startsWith('/vectorfall/')||variant==='after'||variant==='clear'?pub:
          variant.startsWith('s')&&!variant.includes('-')?dir:
          ['linear','aces','reinhard','agx'].includes(variant)?path.join(out,'s07'):out
        let body=fs.readFileSync(path.join(folder,file),'utf8')
        if(variant==='clear'&&file.endsWith('/route.js'))body=body.replace('if(vertical&&Math.abs(x)>19)','if(false)')
        if(file.endsWith('/scene.js'))body=instrument(body,variant)
        return route.fulfill({body,contentType:'text/javascript'})
      })
      await require('./vectorfall-artwork.cjs')(page)
      await page.goto('http://localhost:4417/')
      const result=await page.evaluate(replay,{variant,dusk})
      assert.deepEqual(errors,[])
      console.log(variant,result.gpu,result.revision,result.webgl2,result.maxTextureSize)
      console.table(result.runs);console.log(result.resources,result.speed)
      for(const row of result.steady.slice(1))assert.deepEqual(row,result.steady[0])
      assert.ok(result.resources.every(([geometries])=>geometries<=54))
      if(variant!=='before'&&!variant.includes('-')){
        const before=path.join(out,'before.json')
        if(fs.existsSync(before)){
          const ref=JSON.parse(fs.readFileSync(before))
          assert.equal(ref.DPR,result.DPR)
          for(const [id,{stats,...meta}] of Object.entries(result.shots)){
            if(!dusk&&id.endsWith('-720'))continue
            const {stats:unused,...original}=ref.shots[id]
            assert.deepEqual(meta,original,id)
          }
        }
        if(result.speed.length)assert.deepEqual(result.speed.map(row=>row.v),[180,240,320,400,480,560,640,720])
        assert.ok(result.speed.every(row=>row.distance<=row.extent))
      }
      if(variant==='after'){
        fs.writeFileSync(path.join(out,'visibility.json'),JSON.stringify(result.acceptance,null,2))
        const clear=path.join(out,'clear.json')
        if(fs.existsSync(clear)){
          const ref=JSON.parse(fs.readFileSync(clear))
          for(const [id,shot] of Object.entries(result.shots))assert.deepEqual(shot,ref.shots[id],id)
        }
        const {signals,resources,warnings}=result.acceptance
        assert.equal(signals.length,60)
        assert.ok(signals.every(x=>x.pixels>10&&x.ratios[0]>2),JSON.stringify(signals.filter(x=>x.pixels<=10||x.ratios[0]<=2)))
        assert.ok(warnings.every(x=>x.cue&&x.metres<=x.visible))
        assert.ok(resources.every(([geo,tex,programs])=>geo<=54&&tex===resources[0][1]&&programs===resources[0][2]))
      }
      fs.writeFileSync(path.join(out,variant+'.json'),JSON.stringify(result,null,2))
      await page.close()
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
