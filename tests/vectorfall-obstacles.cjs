const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
const pub=path.resolve('app/public'),out=path.resolve('out/vectorfall',process.env.VECTORFALL_PROBE_DIR||'signals')
const before=process.argv.includes('--before'),dir=path.join(out,before?'before':'after')
fs.mkdirSync(dir,{recursive:true})
async function run(){
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11']})
 try{
 const page=await browser.newPage({viewport:{width:1120,height:610}})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
 await page.route('**/*',route=>{
   const url=new URL(route.request().url()).pathname
   if(url==='/')return route.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas></body>'})
   if(!/^\/(vectorfall|triggerfriends)\/[\w.-]+\.js$/.test(url))return route.abort()
   const file=path.join(before&&url.startsWith('/vectorfall/')?dir:pub,url)
   let body=fs.readFileSync(file,'utf8')
   if(url.endsWith('/scene.js'))body=body.replace('gl.render(world,cam)','gl.render(world,cam);window.draws=gl.info.render.calls')
   return route.fulfill({body,contentType:'text/javascript'})
 })
 await require('./vectorfall-artwork.cjs')(page)
 await page.goto('http://localhost:4417/')
 await page.exposeFunction('save',(key,data)=>fs.writeFileSync(path.join(dir,key+'.webp'),Buffer.from(data,'base64')))
 const result=await page.evaluate(async fleet=>{
  const {scene}=await import('/vectorfall/scene.js')
  const {course,pilot,travel}=await import('/vectorfall/rules.js')
  const canvas=document.querySelector('canvas'),s=scene(canvas),result={}
  const ids=['traffic','convoy','drone','cargo','collapse','rotor','rotorLow','wave','girder','block','lateral','jump','laser','duck','pipe','gate','press','switch','iris']
  if(fleet)for(let sector=0;sector<3;sector++){
    ids.push('convoy'+sector)
    for(let i=0;i<4;i++)ids.push('traffic'+i+sector)
  }
  const keys={0:'block',5:'lateral',6:'jump',8:'laser',10:'duck',11:'pipe',12:'gate',13:'press',15:'switch',17:'iris'}
  for(let seed=31415;seed<31455;seed++){
    const r={tempo:100,sector:0,mode:'standard',protect:15,events:true},track=course(seed,r)
    for(let i=0;i<34;i++){
      const b=track(i)
      if(b.fork)continue
      for(const g of b.gates){
        let id=g.hazard==='rotor'&&g.k===14?'rotorLow':g.hazard||keys[g.k]
        if(fleet&&id==='traffic'&&g.closed.length===1&&result.traffic)id+=String((3*g.i+g.j+Math.floor(g.closed[0]+.5))&3)+b.sector
        if(fleet&&id==='convoy'&&result.convoy)id+=b.sector
        if(!id||result[id]||b.n>4||g.closed.length&&Math.min(...g.closed.map(Math.abs))>.51)continue
        const dist=g.hazard==='convoy'?23:g.hazard==='traffic'?13:id==='wave'?16:18
        const t=g.tick-Math.round(dist*216/g.v)
        const me=pilot({ship:3,profileColor:'#ed3025'},6,r)
        const draw=t=>s.render({t,r,track,me,prefs:{quality:2,retro:false}})
        draw(t-1);draw(t)
        result[id]={seed,t,sector:b.sector,v:g.v,k:g.k,n:g.n,distance:Math.round(g.d-travel(t,r).d),calls:window.draws}
        await window.save(id,canvas.toDataURL('image/webp',.94).split(',')[1])
      }
    }
    if(Object.keys(result).length===ids.length)break
  }
  for(const key of ids)if(!result[key])throw Error(key)
  s.close()
  return result
 },process.env.VECTORFALL_PROBE_DIR==='hangar')
 assert.deepEqual(errors,[])
 fs.writeFileSync(path.join(dir,'shots.json'),JSON.stringify(result,null,2))
 if(!before){
  let base=JSON.parse(fs.readFileSync(path.join(out,'before','shots.json')))
  for(const [id,{calls,...frame}] of Object.entries(result)){
   const {calls:old,...ref}=base[id];assert.deepEqual(frame,ref);assert.ok(calls<=32,id)
  }
 }
 console.log(Object.keys(result).length,'views, max calls',Math.max(...Object.values(result).map(g=>g.calls)))
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
