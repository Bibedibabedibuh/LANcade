// Deterministic Canvas checks. Exercise the shipped modules, without a debug
// switch or test instrumentation in the application.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const path=require('node:path')

test('Pixel Plague • desktop and handheld resolution, previews and live miniatures',async t=>{
 // Compare PNGs byte-for-byte on one raster backend. Accelerated Canvas
 // can round individual channels differently between identical draws.
 const browser=await chromium.launch({channel:'chrome',args:['--disable-accelerated-2d-canvas']})
 t.after(()=>browser.close())
 const errors=[]
 async function open(w,h,dpr,userAgent){
  const page=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:dpr,userAgent})
  page.on('pageerror',e=>errors.push(String(e)))
  await page.route('http://pixel.test/**',route=>{
   const file=new URL(route.request().url()).pathname.slice(1)
   if(!file)return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="de"><body style="margin:0"><canvas id="field"></canvas></body></html>'})
   if(file==='bot-label.js')return route.fulfill({path:path.resolve(__dirname,'../app/public/bot-label.js'),contentType:'text/javascript'})
   if(!/^[a-z]+\.js$/.test(file))return route.abort()
   return route.fulfill({path:path.resolve(__dirname,'../app/public/bugbusters',file),contentType:'text/javascript'})
  })
  await page.goto('http://pixel.test/')
  await page.evaluate(async()=>{
   window.LANcadeMotion={matches:true}
   const {renderer}=await import('./render.js')
   const {defaults,SIZE,BUG,GREEN}=await import('./rules.js')
   const field=document.querySelector('canvas'),ctx=field.getContext('2d')
   const r=renderer(field)
   const players=Array.from({length:12},(_,i)=>{
    const grid=new Uint8Array(SIZE)
    grid.set([1|BUG,2|BUG,3|BUG,GREEN|BUG,2,1])
    return {id:String(i),name:i?'Gegenspieler '+i:'Test',left:4,best:1,grid,field:i+1,
     active:{i:121,d:0,a:1,b:GREEN},hits:[],events:[],inbox:[],next:[[1,2],[3,GREEN]]}
   })
   const p=players[0]
   p.target='1'
   const v={p,players,options:{...defaults,mode:'short',four:true},time:2500,end:120000,
    prefs:{shell:'prism',ghost:true},progress:{tier:1}}
   const draw=()=>{r.update(v);return [field.width,field.height]}
   window.scene={players,v,r,draw,ctx}
   draw()
  })
  return page
 }
 const swapPage=await open(854,480,1)
 const hud=await swapPage.evaluate(()=>{
  const {v,r,ctx,draw}=scene
  v.options.mode='swap'
  v.progress={next:15000,total:48,left:33}
  v.time=13900
  const labels=[]
  const text=ctx.fillText
  ctx.fillText=function(s,x,y,...args){labels.push([s,y]);text.call(this,s,x,y,...args)}
  const read=()=>{draw();return labels.splice(0)}
  const early=read()
  v.end=15000;v.following=true
  const last=read()
  v.following=false;v.p.active=null;v.p.grid[94]=6
  r.react('rage','2× KETTE',true,3,800)
  const chain=read()
  r.reset()
  v.options.mode='shared'
  v.players=v.players.slice(0,2)
  v.progress={width:12,total:18,left:18}
  for(const [i,p] of v.players.entries()){
   p.active={i:124+2*i,d:0,a:1,b:1}
   p.tint='#60ffdb';p.name='WWW'+i
   p.grid=new Uint8Array(12*16)
  }
  const tabs=()=>read().filter(([s])=>s==='WWW').map(([,y])=>y)
  const playing=tabs()
  const own=ctx.canvas.toDataURL()
  v.spectating=true
  const watching=tabs()
  return {early,last,chain,playing,watching,distinct:own!==ctx.canvas.toDataURL()}
 })
 await swapPage.close()
 assert.ok(hud.early.some(([s])=>s==='WECHSEL IN 2'))
 assert.ok(!hud.last.some(([s])=>/Wechsel|WARTE AUF/.test(s)))
 assert.ok(hud.last.some(([s])=>s==='Restzeit'))
 assert.ok(hud.chain.some(([s,y])=>s==='2× KETTE'&&y<55))
 assert.equal(hud.playing.length,2)
 assert.deepEqual(hud.playing,hud.watching)
 assert.ok(hud.distinct)
 const guidePage=await open(1280,720,1)
 const traces=await guidePage.evaluate(()=>{
  const {v,r,players,ctx}=scene
  let now=1000
  performance.now=()=>now
  window.LANcadeMotion.matches=false
  v.options.mode='shared'
  const samples=[]
  for(const n of [8,12]){
   r.reset()
   const w=n*6
   v.progress={width:w,total:n*9,left:n*9}
   v.players=players.slice(0,n)
   v.p.pair=1
   for(const [i,p] of v.players.entries()){
    p.active={i:13*w+i*6+2,d:0,a:1,b:1}
    p.grid=new Uint8Array(16*w)
    p.name='WWW'+i;p.tint='#60ffdb'
   }
   // The segment between the preview and the lower rail lies outside the board clip.
   const read=()=>{
    v.p=v.players[0]={...v.p}
    r.update({...v})
    const z=ctx.canvas.width/1440
    const px=ctx.getImageData(Math.round(660*z),Math.round(678*z),1,1).data
    return px[1]>200
   }
   v.time=-10
   const checks=[read()]
   v.time=0;checks.push(read())
   now+=300;checks.push(read())
   now+=400;checks.push(read())
   v.p={...v.p,pair:2};checks.push(read())
   v.spectating=true;checks.push(read())
   v.spectating=false;window.LANcadeMotion.matches=true;checks.push(read())
   window.LANcadeMotion.matches=false
   samples.push(checks)
  }
  return samples
 })
 await guidePage.close()
 for(const checks of traces)assert.deepEqual(checks,[false,true,true,false,true,false,false])
 const page=await open(1920,1080,1)
 const size=p=>p.evaluate(()=>scene.draw())
 assert.deepEqual(await size(page),[1920,1080])
 const result=await page.evaluate(()=>{
  const {draw,ctx,v,players,r}=scene
  const q=players[1],canvas=ctx.canvas
  // Compare a live update with the exact same state after releasing all caches.
  const picture=()=>{draw();return canvas.toDataURL()}
  const variants=[]
  let prev=picture()
  for(const change of [
   ()=>{q.grid[9]=5},()=>{q.hits=[9]},()=>{q.hits=[]},()=>{q.active.i-=9},
   ()=>{q.inbox=[{x:3,c:2,at:2000,from:'0'}]},()=>{v.progress.ceiling=2},()=>{q.outAt=0},
   ()=>{q.outAt=null;q.grid[9]=0},()=>{v.players=players.slice(0,5)},
   ()=>{v.players=players.slice(0,2)},()=>{v.players=players}
  ]){
   change()
   const warm=picture()
   r.reset()
   variants.push([warm!==prev,warm===picture()])
   prev=warm
  }
  // Inspect the actual symbols sent to the canvas for both rotations.
  const {p}=v
  p.active={i:121,d:0,a:1,b:64}
  const colors=[]
  function center(col,row){
   return Array.from(ctx.getImageData(Math.round((550+50*col)*4/3),Math.round((730-50*row)*4/3),1,1).data)
  }
  draw();colors.push(center(4,1),center(5,1))
  p.active.d=1
  draw();colors.push(center(4,2),center(4,1))
  v.prefs.ghost=false;draw();colors.push(center(4,1))
  return {variants,colors}
 })
 for(const [i,pair] of result.variants.entries())assert.deepEqual(pair,[true,true],'live miniature update '+i)
 assert.deepEqual(result.colors.slice(0,4),[[255,97,155,255],[168,255,46,255],[255,97,155,255],[168,255,46,255]])
 assert.ok(result.colors[4][1]<100)
 const checks=await page.evaluate(()=>{
  const {draw,ctx,v,r}=scene
  const px=(x,y)=>Array.from(ctx.getImageData(Math.round(x*4/3),Math.round(y*4/3),1,1).data)
  const rails=()=>[px(516,362),px(984,362)]
  const before=rails()
  r.cue('royale')
  draw()
  const warning=rails()
  r.reset()
  draw()
  const after=rails()
  const sample=()=>{
   draw()
   return ctx.canvas.toDataURL()
  }
  const prism=sample()
  v.prefs.shell='circuit'
  const circuit=sample()
  v.prefs.shell='bubble'
  const gel=sample()
  globalThis.lcPersonal={finish:2,symbols:true,grid:2}
  const custom=sample()
  const stable=custom===sample()
  v.prefs.shell='prism'
  delete globalThis.lcPersonal
  return {before,warning,after,stable,restored:prism===sample(),distinct:new Set([prism,circuit,gel,custom]).size}
 })
 assert.deepEqual(checks.before,checks.after)
 assert.deepEqual(checks.warning,[[255,97,155,255],[255,97,155,255]])
 assert.ok(checks.stable&&checks.restored)
 assert.equal(checks.distinct,4)
 // Inspect real canvas text with three different amounts. The balance must
 // come from the server, not from counting the animations on the board.
 const counter=await page.evaluate(()=>{
  const {v,ctx,draw,players}=scene
  const labels=[],paint=ctx.fillText
  ctx.fillText=function(text,...args){labels.push(text);return paint.call(this,text,...args)}
  const sample=()=>{labels.length=0;draw();return labels.slice()}
  const shield=sample()
  v.time=12000
  v.p.inbox=[{x:1,c:1,at:10000,from:'1'}]
  v.p.balance={at:12000,total:5,blocked:2,sent:1,to:'1',reason:'space'}
  const partial=sample()
  v.rival=players[1]
  v.time=12500
  const due=sample()
  v.time=16000
  const expired=sample()
  ctx.fillText=paint
  return {shield,partial,due,expired}
 })
 assert.ok(counter.shield.some(label=>String(label).includes('Startschutz')))
 assert.ok(counter.partial.some(label=>String(label).includes('0,5 s')))
 for(const label of ['5 erzeugt','2 abgewehrt','1 gesendet','2 × Kein Platz']){
  assert.ok(counter.partial.includes(label))
  assert.ok(counter.due.includes(label))
  assert.ok(!counter.expired.includes(label))
 }
 assert.ok(counter.due.some(label=>String(label).includes('bei Ablage')))
 await page.setViewportSize({width:3840,height:2160})
 assert.deepEqual(await size(page),[2024,1139])
 await page.setViewportSize({width:2560,height:1080})
 assert.deepEqual(await size(page),[2337,986])
 await page.setViewportSize({width:1366,height:768})
 assert.deepEqual(await size(page),[1537,864])
 await page.close()
 const phone=await open(390,844,3,'Android LANcadeHandheld/1')
 assert.deepEqual(await size(phone),[720,1558])
 await phone.setViewportSize({width:1920,height:1080})
 assert.deepEqual(await size(phone),[1536,864])
 const desktop=await open(1920,1080,2)
 assert.deepEqual(await size(desktop),[2024,1139])
 assert.deepEqual(errors,[])
})
