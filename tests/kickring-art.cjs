// node tests/kickring-art.cjs [runtime/LANcade.exe]
const {chromium}=require('playwright')
const {startServer}=require('./kickring-server.cjs')
const path=require('node:path')
const assert=require('node:assert/strict')

// Drive the shipped renderer one animation frame at a time, independently
// of the server tick. Only the small HTML harness is supplied by the test.
async function checkPitch(browser,url){
 const page=await browser.newPage({viewport:{width:1152,height:720}})
 try{
  await page.route('**/kickring/render-test.html',route=>route.fulfill({
   contentType:'text/html',body:'<style>body{margin:0}canvas{width:100vw;height:100vh}</style><canvas id="pitch"></canvas>'
  }))
  await page.goto(url+'kickring/render-test.html')
  await page.evaluate(async()=>{
   window.LANcadeMotion={matches:false}
   window.lcPersonal={mark:true}
   let draw
   window.requestAnimationFrame=fn=>{draw=fn}
   const {Match,names}=await import('./game.js')
   const {setFrame,playEvents}=await import('./render.js')
   const {kickringPortraits,imageFor}=await import('./portraits.js')
   await Promise.all(kickringPortraits.map(p=>imageFor(p).decode()))
   const canvas=document.querySelector('#pitch'),c=canvas.getContext('2d')
   let ops
   for(const method of ['drawImage','fill','stroke','fillText','fillRect','clearRect','ellipse']){
    const original=c[method]
    c[method]=function(...args){
     if(method==='ellipse'){
      if(args[3]===10&&args[5]===-.32)ops.push('openRing')
     }else if(method==='drawImage'){
      ops.push(args[0].src?'head':'background')
      if(args[0].src?.includes('portraits/'))window.heads.push(c.getTransform().transformPoint({x:128,y:110}))
     }
     else if(method==='fillText'){
      ops.push(args[0])
      if(args[0]==='CRASH!'||args[0]==='×3 → ×1'){
       const point=c.getTransform().transformPoint({x:args[1],y:args[2]})
       window.impacts.push([point.x,point.y,c.measureText(args[0]).width*Math.abs(c.getTransform().a)/2+2])
      }
     }
     else ops.push(method==='stroke'?c.strokeStyle:c.fillStyle)
     return original.apply(this,args)
    }
   }
   window.render=(ts=performance.now()+20)=>{
    ops=[];window.impacts=[];window.heads=[]
    draw(ts)
    return ops
   }
   window.show=(num,id=0,paused=true,overrides={})=>{
    const ballCount=num>2?3:1
    const match=new Match(names.slice(0,num).map((name,id)=>({name,id})),120,1,0,ballCount)
    const state={...match.frame(),num,size:1,obstacles:0,ballCount,delay:0,paused}
    state.teams[0].c=2
    state.ev=[[1,'hit',0,0,0,0],[2,'hit',12,4,1,0],[3,'hit',8,6,0,3],[4,'hit',170,0,0,0]]
    Object.assign(state,overrides)
    setFrame(state,id,true)
    playEvents(()=>{})
    return render()
   }
  })
  await page.waitForLoadState('networkidle')
  const ops=await page.evaluate(()=>show(12))
  assert.equal(ops.filter(x=>x==='head').length,24)
  assert.equal(ops.filter(x=>x==='#fffce1').length,3,'each ball gets a rim')
  // The foot ring uses the same lime as the foreground arrow.
  const marker=ops.lastIndexOf('#d6ff00')
  assert.equal(ops.filter(x=>x==='CRASH!').length,1,'reserve one of two captions for combo loss')
  assert(ops.includes('×3 → ×1'),'combo loss survives overlapping impacts')
  assert(await page.evaluate(()=>Math.abs(impacts[0][1]-impacts[1][1])>15),'separate lines for hit and combo loss')
  assert(marker>ops.lastIndexOf('head')&&marker>ops.lastIndexOf('CRASH!'))
  assert(marker<ops.indexOf('#fffce1')&&ops.includes('×2'),'marker below balls, combo retained')
  assert.equal(await page.evaluate(()=>Array.from({length:10},()=>render().length).reduce((a,b)=>a+b)),0)
  const hidden=await page.evaluate(()=>{lcPersonal.mark=false;return render()})
  assert(hidden.includes('background')&&!hidden.includes('#d6ff00')&&hidden.includes('×2'))
  assert((await page.evaluate(()=>{lcPersonal.names=true;return render()})).includes('Blitz'))
  assert((await page.evaluate(()=>{lcPersonal.ball=true;return render()})).includes('#ffe774'))
  assert((await page.evaluate(()=>{LANcadeMotion.matches=true;return render()})).includes('background'))
  assert.equal(await page.evaluate(()=>render().length),0)
  await page.setViewportSize({width:390,height:720})
  assert((await page.evaluate(()=>render())).includes('background'))
  assert.equal(await page.evaluate(()=>document.querySelector('canvas').width),390)
  assert.equal(await page.evaluate(()=>render().length),0)
  assert((await page.evaluate(()=>{lcPersonal.mark=true;return show(2)})).includes('#fffce1'))
  await page.setViewportSize({width:1152,height:720})
  assert(!(await page.evaluate(()=>render())).includes('#fffce1'),'large duel keeps original ball')
  for(let n=2;n<=12;n++){
   const frame=await page.evaluate(n=>show(n),n)
   assert(frame.includes('background')&&frame.includes('#d6ff00'))
   assert.equal(frame.filter(x=>x==='head').length,2*n)
   assert.equal(await page.evaluate(()=>render().length),0)
  }
  const spectator=await page.evaluate(()=>show(12,-1))
  assert(spectator.includes('background')&&!spectator.includes('#d6ff00'))
  for(const reduced of [true,false]){
   const feedback=await page.evaluate(reduced=>{
    LANcadeMotion.matches=reduced
    const ev=[[1,'save',0,0,0,0,2],[2,'save',130,0,1,0,1],[3,'save',-130,0,2,0,0],
     [4,'post',0,100,0,0,0],[5,'post',0,100,0,0,0],[6,'post',0,100,0,0,1]]
    return show(4,0,false,{ev})
   },reduced)
   assert(feedback.includes('RETTUNG · SERIE +2')&&feedback.includes('RETTUNG · SERIE +1'))
   assert(feedback.includes('RETTUNG · SERIE VOLL'))
   assert.equal(feedback.filter(x=>x==='ABPRALLER!').length,2,'merge only same-ball rebounds')
   const scored=await page.evaluate(()=>{
    const balls=[[0,0,-1,0,false,0,-1,0,null],[50,15,-1,0,false,0,-1,0,null],
     [0,0,-1,0,false,0,-1,.86,{k:0,against:1,points:1,u:0}]]
    return show(8,0,false,{balls,b:balls[0],ev:[]})
   })
   assert.equal(scored.filter(x=>x==='#fffce1').length,2,'only live balls keep their rim')
   assert(scored.includes('#ffde45')&&scored.includes('Blitz +1'),'scored ball and points remain identifiable')
   for(const delay of [1.05,.55,.03]){
    const frame=await page.evaluate(delay=>show(2,0,false,{
     delay,goal:{k:0,against:1,points:3,u:0,duration:1.05},ev:[]
    }),delay)
    assert(frame.includes('TOR! +3'),'short celebration retains score throughout')
   }
  }
  assert(await page.evaluate(()=>{show(12,0,false);return render().includes('background')}))
  const contacts=await page.evaluate(async()=>{
   const {Match,names,empty}=await import('./game.js')
   const {setFrame,playEvents,pressAction,tackleBlock}=await import('./render.js')
   const results=[]
   let clock=5000
   performance.now=()=>clock
   for(const fps of [20,60])for(const reduced of [false,true])for(const win of [true,false]){
    LANcadeMotion.matches=reduced
    const game=new Match(names.slice(0,8).map((name,id)=>({name,id})),60)
    // Keep all four winners moving in parallel. Opposing winners would
    // create a separate, valid second impact after the sound budget resets.
    for(let k=0;k<8;k+=2)game.clashPriority.set(k+':'+(k+1),win)
    game.delay=0;game.b.y=155
    const inputs=game.teams.map((_,k)=>{
     const dir=k%2?-1:1
     Object.assign(game.p[2*k],{x:(k%4<2?-66:66)-dir*41,y:k>=4?40:-40})
     return {...empty(),tackle:true,x:dir}
    })
    const frame=()=>({...game.frame(),size:1,num:8,obstacles:0,ballCount:1})
    setFrame(frame(),0,true)
    inputs[0].press=pressAction(true)
    if(!render(clock).includes('openRing'))throw Error('neutral input cue missing')
    const sounds=[]
    let peak=0,overlap=false
    for(let i=1;i<=44;i++){
     clock+=1000/60
     game.update(1/60,inputs)
     if(i%2===0){
      setFrame(frame(),0,false)
      playEvents((type,local)=>sounds.push([type,local]))
      playEvents(()=>{throw Error('repeated event')})
     }
     if(i%(60/fps))continue
     render(clock)
     peak=Math.max(peak,impacts.length)
     for(const [x,y,w] of impacts)if(heads.some(h=>Math.abs(x-h.x)<w&&Math.abs(y-h.y)<8))overlap=true
    }
    setFrame(frame(),0,true,true)
    playEvents(()=>{throw Error('stale sound on reconnect')})
    game.teams[0].cd=0
    game.p[0].stun=.001
    const last=frame()
    setFrame(last,0,false)
    if(last.p[0][4]!==0||tackleBlock()!=='stun'||!render(clock).includes('#ffcb64'))throw Error('premature tackle release')
    game.p[0].stun=0
    setFrame(frame(),0,false)
    if(tackleBlock()||!render(clock).includes('#71f4ec'))throw Error('release cue missing')
    results.push({sounds,peak,overlap})
   }
   return results
  })
  for(const sample of contacts){
   assert.deepEqual(sample.sounds,[['dash',true],['hit',true]])
   assert(sample.peak>0&&sample.peak<=2)
   assert(!sample.overlap,'contact captions should not cover faces')
  }
  console.log('PASS eight tackles at 20/60 fps, local contact priority, protected faces and reconnect')
  console.log('PASS Kickring paused redraw, preferences, resize, 2–12 teams, spectator and ball layering')
 }finally{await page.close()}
}

async function check(){
 const {teamPortraits,kickringPortraits}=await import('../app/public/kickring/portraits.js')
 const {MAX_TEAMS}=await import('../app/public/kickring/game.js')
 assert.equal(kickringPortraits.length,MAX_TEAMS)
 assert.equal(kickringPortraits[11].file,'portraits/ishizaki.webp')
 for(let n=2;n<=MAX_TEAMS;n++){
  for(const face of [0,1,kickringPortraits.length]){
   const teams=Array.from({length:n},()=>({face}))
   const picked=teamPortraits(teams)
   assert.equal(new Set(picked.map(p=>p.file)).size,n,'distinct faces even for identical choices')
   assert.equal(picked[0],kickringPortraits[face?face-1:0])
   assert(teams.every(t=>t.face===face),'saved selections remain intact')
  }
 }
 assert.equal(teamPortraits([{}, {face:1}, {face:1}])[1],kickringPortraits[0])
 const exe=process.argv[2]&&path.resolve(process.argv[2])
 const server=startServer(exe)
 let browser
 try{
  const url=await server.ready
  browser=await chromium.launch({channel:'chrome',headless:true})
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  page.setDefaultTimeout(10000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  let wire,live,manual=false
  await page.routeWebSocket('**/socket/kickring',ws=>{
   wire=ws
   const remote=ws.connectToServer()
   remote.onMessage(raw=>{
    if(manual)return
    const state=JSON.parse(raw)
    if(state.p)live=state
    ws.send(raw)
   })
  })
  // Capture the actual image sources drawn for both players on each team.
  await page.addInitScript(()=>{
   if(!location.pathname.includes('/kickring/'))return
   const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage
   window.drawnHeads=[]
   proto.drawImage=function(image,...args){
    if(this.canvas.id==='pitch'&&image.src?.includes('/portraits/')&&args[2]===256){
     window.drawnHeads.push(image.src.split('/').pop())
     if(window.drawnHeads.length>24)window.drawnHeads.shift()
    }
    return draw.call(this,image,...args)
   }
  })
  await page.goto(url)
  await page.click('#profile')
  await page.fill('#nick','Test')
  await page.click('#saveName')
  await page.click('[data-game=kickring] .enter')
  const room=page.frameLocator('#game iframe')
  const pitch=room.locator('#pitch')
  await room.locator('#readyAll:enabled').waitFor()
  await pitch.evaluate(async ()=>{
   const {kickringPortraits}=await import('./portraits.js')
   const images=[...document.querySelectorAll('header .lineup img')]
   if(images.length!==kickringPortraits.length)throw Error('Missing header portraits')
   for(const [i,img] of images.entries()){
    await img.decode()
    if(img.getAttribute('src')!==kickringPortraits[i].file)throw Error('Wrong portrait '+i)
   }
   for(const [src,width] of [['/kickArt.webp',960],['volley.webp',1920],['drive.webp',768],['stands.webp',1440]]){
    const img=new Image()
    img.src=src
    await img.decode()
    if(img.naturalWidth!==width)throw Error('Wrong asset size '+src)
   }
  })
  await room.locator('#roster .mine .ace[title="Tsubasa Ozora"]').waitFor()
  await room.locator('.personal-gallery summary').first().click()
  await room.locator('.personal-card').filter({hasText:'Ryo Ishizaki'}).click()
  await room.locator('#roster .mine .ace[title="Ryo Ishizaki"]').waitFor()
  await room.locator('#roster .who:not(.mine) .ace[title="Tsubasa Ozora"]').waitFor()
  await room.locator('[data-bot-action=fill]').click()
  await room.locator('#roster .ace').nth(11).waitFor({state:'attached'})
  const expected=await room.locator('#roster .ace').evaluateAll(nodes=>nodes.map(el=>
   getComputedStyle(el).backgroundImage.split('/').pop().split('"')[0]))
  assert.equal(new Set(expected).size,MAX_TEAMS,'distinct lobby portraits')
  for(const {file} of kickringPortraits)assert(expected.includes(path.basename(file)))
  await room.locator('#readyAll').click()
  await room.locator('#start:enabled:not([inert])').click()
  await room.locator('#table .ace').nth(11).waitFor()
  await room.locator('.lineup').waitFor()
  await room.locator('#table .mine .ace[title="Ryo Ishizaki"]').waitFor()
  await pitch.evaluate(()=>{window.drawnHeads=[]})
  await page.waitForTimeout(3000)
  const scoreboard=await room.locator('#table .ace').evaluateAll(nodes=>nodes.map(el=>el.title))
  assert.equal(new Set(scoreboard).size,MAX_TEAMS,'distinct scoreboard portraits')
  const drawn=await pitch.evaluate(()=>window.drawnHeads)
  assert.deepEqual(drawn.sort(),expected.concat(expected).sort(),'fielders and keepers match the lobby')
  assert.equal(await pitch.evaluate(canvas=>{
   const c=canvas.getContext('2d')
   const w=Math.floor(canvas.width/3),h=Math.floor(canvas.height/3)
   const pixels=c.getImageData(w,h,w,h).data
   let grass=0
   for(let i=0;i<pixels.length;i+=4){
    if(pixels[i+1]>pixels[i]&&pixels[i+1]>pixels[i+2])grass++
   }
   return grass>w*h*.5
  }),true,'green pitch after the intro')
  assert.deepEqual(errors,[])
  console.log('PASS Kickring covers, individual portrait choice, twelve teams and 24 on-field portraits')
  // Keep the live roster and feed the same server states to both HUD layouts.
  manual=true
  assert.equal(await pitch.evaluate(()=>typeof window.kickringTiming),'undefined')
  await pitch.evaluate(()=>LANcadeMotion.use(false))
  for(const [width,height,id] of [[844,390,'miniMeter'],[1280,720,'actionMeter']]){
   await page.setViewportSize({width,height})
   const meter=room.locator('#'+id)
   const team=live.teams[0]
   live.delay=0
   live.balls[0][2]=0
   team.block='ball'
   for(const [charge,percent,color] of [[.09,17,'255, 255, 255'],[.27,50,'255, 243, 77'],[.53,98,'255, 243, 77'],[.55,100,'255, 193, 47']]){
    team.charge=charge
    wire.send(JSON.stringify(live))
    await room.locator('#'+id+'[aria-valuenow="'+percent+'"]').waitFor()
    assert.equal(await meter.evaluate(e=>getComputedStyle(e).color),'rgb('+color+')')
    assert.equal(await meter.evaluate(e=>e.classList.contains('full')),percent===100)
   }
   assert(await meter.evaluate(e=>e.classList.contains('burst')))
   assert(await meter.evaluate(e=>{
    const a=e.getBoundingClientRect(),b=document.querySelector('#rankToggle').getBoundingClientRect()
    return a.width>40&&a.bottom<=innerHeight&&(a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom)
   }))
   await pitch.evaluate(()=>LANcadeMotion.use(true))
   wire.send(JSON.stringify(live))
   await room.locator('#'+id+'.full:not(.burst)').waitFor()
   team.block='cooldown';team.cd=1.35;team.charge=0
   live.balls[0][2]=-1
   wire.send(JSON.stringify(live))
   await room.locator('#'+id+'[aria-valuenow="0"]:not(.full)').waitFor({state:'attached'})
   assert.equal(await meter.isVisible(),id==='actionMeter')
   await pitch.evaluate(()=>LANcadeMotion.use(false))
  }
  assert.deepEqual(errors,[])
  console.log('PASS white, yellow, gold, reduced motion and loss of possession on handheld and desktop')
  await checkPitch(browser,url)
 }finally{
  await browser?.close()
  await server.close()
 }
}
check().catch(error=>{console.error(error);process.exitCode=1})
