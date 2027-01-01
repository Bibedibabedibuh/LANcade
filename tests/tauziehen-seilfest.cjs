// Run from the project root with Playwright and Chrome. Optional LC_SHOTS directory.
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const path=require('node:path')
const assert=require('node:assert/strict')
const {test}=require('node:test')
const readyAll=require('./ready-all.cjs')

test('Seilfest: 12 costumes, motion, a full room and a shared podium',async t=>{
  const exe=process.argv[2]&&path.resolve(process.argv[2])
  const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
    {cwd:path.resolve(__dirname,'..'),windowsHide:true})
  t.after(()=>server.kill())
  const url=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('server timeout')),30000)
    server.once('error',reject)
    server.stdout.on('data',data=>{
      const address=String(data).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
      if(address){clearTimeout(timer);resolve(address)}
    })
  })
  const browser=await chromium.launch({channel:'chrome'})
  t.after(()=>browser.close())
  const page=await browser.newPage({viewport:{width:1440,height:854}})
  const errors=[]
  page.setDefaultTimeout(15000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  const shot=async name=>{
    if(process.env.LC_SHOTS)await page.screenshot({path:path.join(process.env.LC_SHOTS,name+'.png')})
  }
  await page.goto(url)
  if(process.env.LC_SHOTS)await page.locator('[data-game=tauziehen].card').screenshot({path:path.join(process.env.LC_SHOTS,'karte.png')})
  await page.click('[data-game=tauziehen] .enter')
  await page.frameLocator('#game iframe').locator('#readyToggle').waitFor()
  const f=page.frames()[1]
  await f.evaluate(async()=>{await (await import('/tauziehen/scene.js')).ready})
  await f.click('.personal-gallery summary')
  const gallery=f.locator('.personal-card canvas')
  assert.equal(await gallery.count(),12)
  const count=await gallery.evaluateAll(nodes=>new Set(nodes.map(c=>c.toDataURL())).size)
  assert.equal(count,12)
  await shot('figuren')
  await f.locator('.personal-card').nth(12).click()
  await f.click('[data-bot-action=fill]')
  await f.waitForSelector('[data-bot-action=add]:disabled')
  assert.equal(await f.locator('#teams .felt').count(),12)
  assert.equal(await f.locator('#teams .felt').evaluateAll(nodes=>new Set(nodes.map(c=>c.toDataURL())).size),12)
  await f.waitForSelector('#lineup')
  await shot('lobby')
  // Render fixed timestamps. Only a confirmed hit may change the pull pose.
  const checks=await f.evaluate(async capture=>{
    const {drawScene}=await import('/tauziehen/scene.js')
    const canvas=document.createElement('canvas')
    canvas.width=960;canvas.height=494
    const s={round:1,phase:'running',players:[{id:'p',hits:0,team:'left',avatar:4},{id:'b',name:'Finn',hits:0,team:'right',avatar:7}]}
    function sample(ms){
      drawScene(canvas,s,'p',ms)
      return canvas.toDataURL()
    }
    const motion=LANcadeMotion.matches
    LANcadeMotion.use(false)
    const start=sample(1000)
    const control=document.createElement('canvas')
    control.width=960;control.height=494
    drawScene(control,s,'p',1000)
    drawScene(control,s,'p',1060)
    s.players[0].hits++
    sample(1010)
    const tug=sample(1060)
    s.paused=true
    const freeze=sample(1070)===sample(1750)
    s.paused=false
    s.phase='finished';s.winner='left';s.pull=-1
    const final=sample(1800)
    const fall=sample(2450)
    const splash=sample(2840)
    LANcadeMotion.use(true)
    const still=sample(2960)===sample(3160)
    LANcadeMotion.use(motion)
    return {freeze,moving:tug!==control.toDataURL(),finish:fall!==final,still,
      images:capture?{start,tug,final,fall,splash}:{}}
  },!!process.env.LC_SHOTS)
  const {images,...results}=checks
  for(const [name,url] of Object.entries(images)){
    require('node:fs').writeFileSync(path.join(process.env.LC_SHOTS,'pose-'+name+'.png'),Buffer.from(url.split(',')[1],'base64'))
  }
  assert.deepEqual(results,{freeze:true,moving:true,finish:true,still:true})
  const faces=await f.evaluate(async()=>{
    const {drawScene}=await import('/tauziehen/scene.js')
    const {art,expressions,drawActor}=await import('/tauziehen/figures.js')
    await expressions
    const motion=LANcadeMotion.matches
    LANcadeMotion.use(true)
    const canvas=document.createElement('canvas')
    canvas.width=960;canvas.height=494
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    const player={id:'a',team:'left',avatar:0,hits:10}
    const state={round:1,phase:'running',players:[player]}
    const sample=(pace,ms)=>{
      player.pace=pace
      drawScene(canvas,state,null,ms)
      return canvas.toDataURL()
    }
    const levels=[0,3,5,6,7,8,9].map((n,i)=>sample(n,i*200))
    const hold=sample(7,1300)===levels.at(-1)
    const cool=sample(0,1600)===levels[0]
    const all=new Set()
    // Sample just the mouth, away from moving drops, steam, brows and blush.
    // Every animal needs five distinct expressions from stage three onward.
    const mouths=[]
    const pose={x:116,y:168,dir:1,size:100,hop:0,angle:0,side:0,tilt:0,
      hip:-33,kick:0,shoulderX:-10,shoulderY:-55,lift:0,effort:0,nod:0,
      p:player,i:0,clock:0,still:true}
    for(let i=0;i<12;i++){
      player.avatar=i
      sample(9,1800+i)
      all.add(ctx.getImageData(110,165,110,110).data.join(','))
      const distinct=new Set()
      for(const pace of [5,6,7,8,9]){
        ctx.clearRect(0,0,200,200)
        drawActor(ctx,{...pose,pace},false)
        distinct.add(ctx.getImageData(108,75,18,16).data.join(','))
      }
      mouths.push(distinct.size)
    }
    LANcadeMotion.use(motion)
    return {levels:new Set(levels).size,hold,cool,all:all.size,mouths,
      loaded:['zug-tiere','zug-wald','zug-alm','filz','pusten','beissen','rufen','platzen']
        .every(k=>art[k].naturalWidth>0)}
  })
  assert.deepEqual(faces,{levels:7,hold:true,cool:true,all:12,mouths:Array(12).fill(5),loaded:true})
  const blush=await f.evaluate(async()=>{
    const {hotFace}=await import('/tauziehen/expression.js')
    const tile=document.createElement('canvas')
    tile.width=tile.height=256
    const ctx=tile.getContext('2d')
    ctx.fillStyle='#b49b87'
    ctx.fillRect(0,0,256,256)
    const pixel=(id,heat,x,y)=>Array.from(hotFace(tile,id,0,0,256,heat)
      .getContext('2d').getImageData(x,y,1,1).data)
    return {
      warm:pixel(0,1,97,156),hot:pixel(0,4,97,156),far:pixel(0,4,232,146),
      ear:pixel(0,4,62,62),eye:pixel(0,4,152,120),teeth:pixel(0,4,172,174),
      portrait:pixel(null,4,66,156),centre:pixel(null,4,128,128)
    }
  })
  for(const area of ['ear','eye','teeth','centre'])assert.deepEqual(blush[area],[180,155,135,255],area)
  const redness=([r,g])=>r-g
  assert(redness(blush.hot)>redness(blush.warm)&&redness(blush.warm)>25)
  assert(redness(blush.far)>25)
  assert(redness(blush.portrait)>25&&redness(blush.portrait)<redness(blush.hot))
  await readyAll(page)
  await f.click('#start')
  await f.waitForSelector('#pull:disabled')
  await shot('start')
  await f.waitForSelector('#pull:enabled')
  await f.waitForSelector('#call[hidden]',{state:'attached'})
  for(const [width,height] of [[1440,854],[390,844],[844,390]]){
    await page.setViewportSize({width,height})
    await f.waitForFunction(w=>innerWidth===w, width)
    await f.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    assert(await f.evaluate(()=>['score','pull','personal','yourTeam'].every(id=>{
      const rect=document.getElementById(id).getBoundingClientRect()
      return rect.left>=0&&rect.right<=innerWidth+1&&rect.bottom<=innerHeight+1
    })))
    await shot('voll-'+width)
  }
  await page.setViewportSize({width:1440,height:854})
  await f.waitForSelector('#results:visible',{timeout:45000})
  if(await f.isVisible('#skipReport'))await f.click('#skipReport')
  await f.waitForSelector('#finishReport:visible, #again:visible')
  if(await f.isVisible('#finishReport'))await f.click('#finishReport')
  await f.waitForSelector('#again:visible')
  await f.waitForSelector('#ranks .first .felt')
  assert.equal(await f.locator('#ranks .felt').count(),12)
  assert.equal(await f.locator('#ranks .first').count(),6)
  await shot('podium')
  assert.deepEqual(errors,[])
})
