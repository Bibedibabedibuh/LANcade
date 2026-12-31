const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const path=require('node:path')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{
 cwd:path.resolve(__dirname,'..'),windowsHide:true})
const errors=[]
let browser,host
async function run(){
 const url=await new Promise((ok,no)=>{
  const timer=setTimeout(()=>no(Error('server timeout')),40000)
  server.on('error',no)
  server.stdout.on('data',d=>{
   const u=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
   if(u){clearTimeout(timer);ok(u)}
  })
 })
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 host=await browser.newPage({viewport:{width:1440,height:840}})
 const guest=await browser.newPage({viewport:{width:960,height:620}})
 for(const p of [host,guest]){
  p.setDefaultTimeout(25000)
  // Monitor the actual Web Audio output graph inside the game frame.
  await p.addInitScript(()=>{
   if(!location.pathname.includes('chaosconquer'))return
   window.fxPeak=0
   const connect=AudioNode.prototype.connect
   AudioNode.prototype.connect=function(node,...rest){
    if(node===this.context.destination&&this instanceof DynamicsCompressorNode){
     const meter=this.context.createAnalyser(),buf=new Float32Array(2048)
     connect.call(this,meter)
     setInterval(()=>{
      meter.getFloatTimeDomainData(buf)
      for(const value of buf)window.fxPeak=Math.max(window.fxPeak,Math.abs(value))
     },20)
    }
    return connect.call(this,node,...rest)
   }
  })
  p.on('pageerror',e=>errors.push(e.stack))
  p.on('console',m=>{
   if(m.type()==='error'&&/THREE\.WebGL|shader error|GL_INVALID/i.test(m.text()))errors.push(m.text())
  })
  await p.goto(p===host?url:url.replace('127.0.0.1','localhost'))
  if(p===host)await p.click('#profile')
  await p.fill('#nick',p===host?'Mira':'Jo')
  await p.click('#saveName')
  await p.click('[data-game=chaosconquer] .enter')
  await p.frameLocator('#game iframe').locator('#readyToggle').waitFor()
 }
 const shot=async n=>{if(process.env.LC_SHOTS)await host.screenshot({path:'out/cc-'+n+'.jpg',quality:94})}
 const f=host.frameLocator('#game iframe'),g=guest.frameLocator('#game iframe')
 const duel=!!process.env.CC_DUEL
 if(duel)await g.locator('.room-member').nth(1).waitFor()
 else if(process.env.CC_LARGE)await f.locator('#fill').click()
 else for(let i=0;i<2;i++)await f.locator('#add').click()
 if(!duel)await g.locator('.room-member').nth(3).waitFor()
 for(const field of ['landscape','dayNight','weather'])assert(await g.locator('#'+field).isDisabled())
 await f.locator('#landscape').selectOption('forest')
 await g.locator('#forecast').filter({hasText:'Regen'}).waitFor()
 // Exercise the packaged mixer in isolation while the match is still in the lobby.
 const weather=await f.locator('#weather').evaluate(async()=>{
  const {mixer}=await import('/chaosconquer/audio.js')
  const {conditions}=await import('/chaosconquer/rules.js')
  const sound=mixer(),wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
  const sample=async seconds=>{
   const env=conditions(seconds*20,false,true,0,'forest')
   sound.weather('forest',env)
   await wait(340)
   window.fxPeak=0
   await wait(280)
   return window.fxPeak
  }
  sound.unlock()
  await wait(200)
  try{
   const low=await sample(16),high=await sample(21),fading=await sample(38)
   const clear=await sample(45)
   let rolls=0
   const start=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(...args){
    if(!this.loop)rolls++
    return start.apply(this,args)
   }
   try{
    for(let i=0;i<10;i++)sound.weather('forest',conditions(440+i,false,true,0,'forest'))
   }finally{AudioBufferSourceNode.prototype.start=start}
   sound.toggle()
   return {low,high,fading,clear,rolls,muted:await sample(23)}
  }finally{sound.close()}
 })
 console.log('Weather output',weather)
 assert.ok(weather.low>0&&weather.fading>0&&weather.high>3*Math.max(weather.low,weather.fading))
 assert.equal(weather.clear,0)
 assert.equal(weather.muted,0)
 assert.equal(weather.rolls,1)
 const ambient=await f.locator('#weather').evaluate(async()=>{
  const {mixer}=await import('/chaosconquer/audio.js')
  const {conditions,landscapes}=await import('/chaosconquer/rules.js')
  const sound=mixer(),wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
  const read=async()=>{
   await wait(340)
   window.fxPeak=0
   await wait(180)
   return window.fxPeak
  }
  const levels=[],start=AudioBufferSourceNode.prototype.start
  let calls=0
  AudioBufferSourceNode.prototype.start=function(...args){
   if(!this.loop)calls++
   return start.apply(this,args)
  }
  try{
   sound.unlock()
   await wait(200)
   for(const type of landscapes){
    for(const tick of [0,1200,2400]){
     sound.environment(type,conditions(tick,true,false),tick)
     levels.push(await read())
    }
    sound.silence()
   }
   for(let i=0;i<8;i++)sound.environment('desert',conditions(77+i,true,false),77+i)
   sound.toggle()
   sound.environment('desert',conditions(84,true,false),84)
   const muted=await read()
   sound.toggle()
   sound.environment('forest',conditions(2400,true,false),2400)
   const resumed=await read()
   sound.environment('forest',null,2401)
   return {levels,calls,muted,resumed,disconnected:await read()}
  }finally{AudioBufferSourceNode.prototype.start=start;sound.close()}
 })
 console.log('Ambient output',ambient)
 assert.ok(ambient.levels.every(v=>v>.001&&v<.08))
 assert.equal(ambient.calls,1)
 assert.equal(ambient.muted,0)
 assert.ok(ambient.resumed>.001)
 assert.equal(ambient.disconnected,0)
 const assembly=await f.locator('#weather').evaluate(async()=>{
  const {workshop}=await import('/chaosconquer/workshop.js')
  const {production}=await import('/chaosconquer/production.js')
  // Integrate over multiple press strokes, including the quiet return stroke.
  const rate=24000,ctx=new OfflineAudioContext(2,rate*20,rate)
  const plant=workshop(ctx,ctx.destination,rate)
  const a={id:0,kind:'mill',k:4,progress:44,x:0,y:0,offset:0,hp:500,owner:0}
  const move=(x,width)=>plant.update({x,y:0,width,height:width*.6,cs:1,sn:0},[a],[production(a)])
  move(-15,45)
  const changes=[()=>move(15,45),()=>move(0,291),()=>{a.progress=600;move(0,45)},()=>plant.stop()]
  const events=changes.map((step,i)=>ctx.suspend((i+1)*4).then(()=>{step();return ctx.resume()}))
  const data=await ctx.startRendering()
  await Promise.all(events)
  return Array.from({length:5},(_,i)=>[0,1].map(ch=>{
   const section=data.getChannelData(ch).subarray((4*i+.4)*rate,(i+1)*4*rate)
   return Math.sqrt(section.reduce((s,n)=>s+n*n,0)/section.length)
  }))
 })
 console.log('Production stereo output',assembly)
 assert.ok(assembly[0][1]>assembly[0][0]*2&&assembly[1][0]>assembly[1][1]*2)
 assert.ok(assembly[2][0]>0&&assembly[2][0]<assembly[1][0]*.5)
 assert.ok(assembly[3][0]<.00001&&assembly[4][1]===0)
 const traffic=await f.locator('#weather').evaluate(async()=>{
  const {movementAudio}=await import('/chaosconquer/movement.js')
  const rate=24000,ctx=new OfflineAudioContext(2,rate*7,rate)
  const sound=movementAudio(ctx,ctx.destination,rate)
  const unit={id:123,k:4,x:0,y:0,speed:3.6}
  function frame(i){
   const section=Math.floor(i/10)
   if(section===6)return sound.stop()
   const cam={x:section===0?-14:section===1?14:0,y:0,width:section===2?260:45,height:30,cs:1,sn:0}
   // Stop, resume, then freeze the network clock while animation frames continue.
   sound.update(cam,section===3?[]:[unit],Math.min(i,49)*2)
  }
  frame(0)
  const events=Array.from({length:60},(_,i)=>ctx.suspend((i+1)/10).then(()=>{frame(i+1);return ctx.resume()}))
  const data=await ctx.startRendering()
  await Promise.all(events)
  return Array.from({length:7},(_,i)=>[0,1].map(ch=>{
   const section=data.getChannelData(ch).subarray((i+.6)*rate,(i+1)*rate)
   return Math.sqrt(section.reduce((s,n)=>s+n*n,0)/section.length)
  }))
 })
 console.log('Movement stereo output',traffic)
 assert.ok(traffic[0][1]>traffic[0][0]*2&&traffic[1][0]>traffic[1][1]*2)
 assert.ok(traffic[2][0]>0&&traffic[2][0]<traffic[4][0]*.2)
 assert.ok(traffic[4][1]>.01)
 for(const i of [3,5,6])assert.deepEqual(traffic[i],[0,0])
 await f.locator('#dayNight').check()
 await g.locator('#dayNight:checked').waitFor()
 await f.locator('#weather').check()
 await g.locator('#weather:checked').waitFor()
 await f.locator('.room-actions button').getByText('Standard',{exact:true}).click()
 await g.locator('#forecast').filter({hasText:'Sandsturm'}).waitFor()
 await g.locator('#weather:not(:checked)').waitFor()
 await g.locator('#dayNight:not(:checked)').waitFor()
 await f.locator('#landscape').selectOption('snow')
 await g.locator('#forecast').filter({hasText:'Schneefall'}).waitFor()
 await f.locator('#weather').check()
 await g.locator('#weather:checked').waitFor()
 await f.locator('#dayNight').check()
 await g.locator('#dayNight:checked').waitFor()
 if(!duel&&!process.env.CC_LARGE){
  await f.locator('#battleMode').selectOption('teams')
  await f.locator('#teams').filter({hasText:'2 vs 2'}).waitFor()
  const b=f.locator('.room-member:has(.room-bot-name)').last()
  await b.locator('.room-seat-toggle').click()
  await b.locator('[data-team=assign]').selectOption('t0')
  await g.locator('#teams').filter({hasText:'3 vs 1'}).waitFor()
 }
 await shot('setup')
 await f.locator('#readyAll').click()
 await f.locator('#start:enabled').click()
 await f.locator('#orders').waitFor()
 await g.locator('#clock').filter({hasText:'07:'}).waitFor()
 await shot('start')
 const wheel=async(ctrlKey,deltaY)=>f.locator('#orders').evaluate((canvas,options)=>{
  const wheel=new WheelEvent('wheel',{...options,cancelable:true,bubbles:true})
  canvas.dispatchEvent(wheel)
  return [wheel.defaultPrevented,localStorage.getItem('chaosconquer.tilt')]
 },{ctrlKey,deltaY})
 assert.deepEqual(await wheel(true,-120),[true,'42'])
 assert.deepEqual(await wheel(false,120),[true,'42'])
 assert.deepEqual(await wheel(false,-120),[true,'42'])
 assert.deepEqual(await wheel(true,120),[true,'39'])
 assert.equal(await g.locator('#orders').evaluate(()=>localStorage.getItem('chaosconquer.tilt')),null)
 await f.locator('#overview').click()
 await host.waitForTimeout(300)
 await shot(duel?'duel':process.env.CC_LARGE?'map12':'map')
 const glOK=await f.locator('#harbor').evaluate(canvas=>{
  const gl=canvas.getContext('webgl2')
  return gl&&!gl.isContextLost()&&gl.getError()===gl.NO_ERROR
 })
 assert.ok(glOK,'Stahlhafen overview rendered with a healthy WebGL context')
 await f.locator('#overview').click()
 const center=async frame=>{
  await frame.locator('#all').click()
  const map=frame.locator('#mini')
  await map.click({position:await map.evaluate(e=>({x:e.clientWidth/2,y:e.clientHeight/2}))})
  await frame.locator('#plus').click()
  await frame.locator('#orders').click({button:'right'})
 }
 await Promise.all([center(f),center(g)])
 await f.locator('#title').filter({hasText:/Verbände/}).waitFor()
 // Exclude the order confirmation and the first production cue.
 await host.waitForTimeout(12500)
 await f.locator('#orders').evaluate(()=>{window.fxPeak=0})
 const alert=f.locator('#front:visible').filter({hasText:/Gefecht|umkämpft/i})
 await alert.waitFor({timeout:65000})
 await host.waitForTimeout(340)
 await shot('battle')
 await host.waitForTimeout(4650)
 await shot(process.env.CC_LARGE?'clash12':'clash')
 const peak=await f.locator('#orders').evaluate(()=>window.fxPeak)
 console.log('Combat output peak',peak)
 assert.ok(peak>.005,'combat audio peak '+peak)
 await f.locator('#soundFx').click()
 assert.equal(await f.locator('#soundFx').getAttribute('aria-pressed'),'false')
 // Wait for the old 2048-sample analyser window and compressor lookahead to drain.
 await host.waitForTimeout(180)
 await f.locator('#orders').evaluate(()=>{window.fxPeak=0})
 await host.waitForTimeout(750)
 assert.equal(await f.locator('#orders').evaluate(()=>window.fxPeak),0)
 await f.locator('#soundFx').click()
 if(process.env.CC_LARGE){
  await f.locator('#ranking summary').click()
  assert.equal(await f.locator('#ranks>div').count(),12)
  assert.deepEqual(errors,[])
  console.log('PASS 12 free-for-all seats, WebGL, orders, ranking and audio')
  return
 }
 if(await f.locator('#front').isVisible())await f.locator('#front').click()
 await guest.click('#back')
 if(await guest.isVisible('#accept'))await guest.click('#accept')
 await f.locator('#play.closing').waitFor()
 await host.waitForTimeout(1450)
 await shot('victory')
 await f.locator('#results:visible').waitFor()
 if(await f.locator('#skipReport').isVisible())await f.locator('#skipReport').click()
 await f.locator('#again:visible,#finishReport:visible').first().waitFor()
 if(await f.locator('#finishReport').isVisible())await f.locator('#finishReport').click()
 await f.locator('#again:visible').waitFor()
 await shot('result')
 await f.locator('#again').click()
 await f.locator('#readyToggle').waitFor()
 assert.deepEqual(errors,[])
 console.log('PASS Chaos & Conquer · '+(duel?'duel':'team')+', host, guest, orders, end and setup')
}
run().catch(async e=>{
 console.error(e.stack.slice(0,800),errors.slice(0,3))
 if(host&&process.env.LC_SHOTS)await host.screenshot({path:'out/cc-failure.jpg'})
 process.exitCode=1
}).finally(async()=>{await browser?.close();server.kill()})
