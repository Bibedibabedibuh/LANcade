const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path')
const root='out/vectorfall/ion/'
async function run(){
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11']})
 try{
 for(const base of [true,false]){
 if(base&&!fs.existsSync(root+'before/vectorfall/scene.js'))continue
 fs.mkdirSync(root,{recursive:true})
 const page=await browser.newPage({viewport:{width:1080,height:650}})
 const errors=[]
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.route('**/*',route=>{
   const name=new URL(route.request().url()).pathname
   if(name==='/')return route.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas>'})
   if(!/^\/(vectorfall|triggerfriends)\/[\w.-]+\.js$/.test(name))return route.abort()
   let body=fs.readFileSync(path.join(base&&name.startsWith('/vectorfall/')?root+'before':'app/public',name),'utf8')
   if(name.endsWith('scene.js'))body=body.replace('gl.render(world,cam)',`gl.render(world,cam);const jet=world.children.find(x=>x.visible&&x.userData.jet)?.userData.jet;return {calls:gl.info.render.calls,z:jet?.scale.z,active:world.getObjectByName('Selective bloom and exhaust').geometry.drawRange.count/6}`)
   return route.fulfill({contentType:'text/javascript',body})
 })
 await page.exposeFunction('save',(id,data)=>{assert.match(id,/^[a-z0-9-]+$/);fs.writeFileSync(root+(base?'old-':'new-')+id+'.webp',Buffer.from(data,'base64'))})
 await require('./vectorfall-artwork.cjs')(page)
 await page.goto('http://localhost:4417/')
 const results=await page.evaluate(async base=>{
  const {scene}=await import('/vectorfall/scene.js'),{course,pilot}=await import('/vectorfall/rules.js')
  const canvas=document.querySelector('canvas'),s=scene(canvas),ctx=canvas.getContext('webgl2')
  let peak=0,frames=0,energy=0
  for(let ship=0;ship<12;ship++){
   const r={tempo:100,sector:ship%3,mode:'standard',protect:15,events:true},track=course(31415,r)
   const p=pilot({ship,profileColor:'#ed3025'},6,r)
   for(const quality of [2,0,1]){
    const lengths=[]
    for(const pad of [0,1,-1]){
     const t=93
     const {z,active,calls}=s.render({t,r,track,me:{...p,pad,padAt:t-21,shift:pad*3},prefs:{quality,retro:true}})
     peak=Math.max(peak,active);lengths.push(z);frames++
     if(!pad&&quality===2){
       const w=canvas.width,h=canvas.height,buf=new Uint8Array(w*h*4)
       ctx.readPixels(0,0,w,h,ctx.RGBA,ctx.UNSIGNED_BYTE,buf)
       for(let y=.07*h|0;y<h*.31;y++)for(let x=.37*w|0;x<w*.63;x++){
        const i=(y*w+x)*4
        if(buf[i]>175&&buf[i+1]>60)energy+=buf[i]+buf[i+1]
       }
     }
     if(quality===2&&[0,1,2,3].includes(ship))await window.save(ship+'-'+(pad>0?'boost':pad?'brake':'cruise'),canvas.toDataURL('image/webp',.98).split(',')[1])
    }
    if(!base&&!(lengths[1]>lengths[0]&&lengths[2]<lengths[0]*.45))throw Error('flame envelope '+lengths)
   }
  }
  if(ctx.getError()||ctx.isContextLost())throw Error('WebGL')
  s.close();return {frames,peak,energy}
 },base)
 assert.deepEqual(errors,[]);assert.ok(results.peak<=240)
 console.log({base,...results});await page.close()
 }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
