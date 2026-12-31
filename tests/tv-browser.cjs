const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {spawn}=require('node:child_process')
const exe=process.argv[2]&&path.resolve(process.argv[2])
// Optional hardware run against a dedicated Android LAN test party. The PC
// guest leads the individual rooms, the handheld remains the server host.
const handheld=process.env.TV_ANDROID_HOST
const server=handheld?null:spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
  {cwd:path.resolve(__dirname,'..'),windowsHide:true})
const ready=handheld?new URL('/',handheld).href:new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),30000)
  server.on('error',reject)
  server.stderr.on('data',d=>console.error(d.toString()))
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
const errors=[]
let browser
async function run(){
  const url=await ready
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  const [host,tv]=await Promise.all([browser.newPage(),browser.newPage(process.env.TV_MOBILE?{
    userAgent:'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36',
    isMobile:true,hasTouch:true,viewport:{width:864,height:486}
  }:{})])
  let game
  for(const page of [host,tv]){
    page.setDefaultTimeout(11000)
    page.on('pageerror',e=>{
      const msg=[page===tv?'tv':'host',game,e.stack?.slice(0,320)].join(' ')
      if(!errors.includes(msg))console.error(msg)
      errors.push(msg)
    })
  }
  await host.goto(url)
  if(handheld){
    assert.equal(await host.locator('html').getAttribute('data-handheld'),'lan')
    assert(!process.env.TV_SESSION,'Start the session on the Android host')
  }else await host.click('#profile')
  await host.fill('#nick','Mika')
  await host.click('#saveName')
  await tv.goto(url+'tv')
  await tv.waitForSelector('[data-phase=lobby] #tvRows b')
  assert.equal(await host.locator('#total').innerText(),handheld?'2 online':'1 online')
  if(handheld)assert.equal(await host.locator('#handheldTV').isVisible(),false)
  assert.equal(await tv.evaluate(()=>PARTY.watching&&!PARTY.host),true)
  const shot=id=>process.env.TV_SHOTS?tv.screenshot({path:'out/tv-'+(handheld?'android-':'')+id+'.png'}):null
  await shot('lobby')
  const ids=await host.locator('.card[data-game]').evaluateAll(cards=>cards.map(e=>e.dataset.game))
  assert.equal(ids.length,25)
  if(process.env.TV_SESSION){
    const guest=await browser.newPage()
    await guest.goto(url.replace('127.0.0.1','localhost'))
    await guest.fill('#nick','Emil')
    await guest.click('#saveName')
    await host.getByText('2 online').waitFor()
    await host.click('#hosting')
    await host.click('#tvSettings summary')
    assert.match(await host.locator('#tvLink').textContent(),/\/tv$/)
    await host.selectOption('#tvDelay','5')
    await tv.locator('#tvHeadline').filter({hasText:'Zeitversatz'}).waitFor()
    await tv.locator('#tvSignal').filter({hasText:'5 s'}).waitFor()
    if(!process.env.TV_DELAY)await host.selectOption('#tvDelay','0')
    await host.click('#invite .x')
    if(!process.env.TV_DELAY)await tv.locator('#tvSignal').filter({hasText:'LIVE'}).waitFor()
    await host.click('#seriesMode')
    for(const id of ['galaxy','galopp'])await host.click('[data-game='+id+'] .enter')
    await host.click('#publishPlan')
    await host.click('[data-priority="0"]')
    await guest.click('[data-priority="1"]')
    await tv.waitForSelector('[data-phase=pick]')
    await tv.locator('#tvNext').filter({hasText:'2 Prio'}).waitFor()
    await shot('pick')
    await host.click('#seriesStart')
    await tv.waitForSelector('[data-phase=setup]')
    await require('./ready-all.cjs')(host,guest)
    const h=host.frameLocator('#game iframe')
    await h.locator('#start').click()
    await tv.waitForSelector('[data-phase=play]')
    host.once('dialog',d=>d.accept())
    await h.locator('#stop:enabled').click()
    await tv.waitForSelector('[data-phase=results]')
    await tv.frameLocator('#tvFeed iframe').locator('.lc-show:not([data-stage="0"])').waitFor()
    await shot('result')
    while(await h.locator('#nextAward').isVisible())await h.locator('#nextAward').click()
    await tv.waitForSelector('[data-phase=break]',{timeout:22000})
    assert.deepEqual(await tv.locator('#tvRows b').allTextContents().then(ns=>ns.map(n=>n.slice(3)).sort()),['Emil','Mika'])
    await shot('break')
    await host.click('#seriesStart')
    await tv.waitForSelector('[data-phase=setup] #tvFeed iframe[src="/galopp/?tv=1"]',{state:'attached'})
    await host.click('#back')
    await host.getByRole('button',{name:'Überspringen',exact:true}).click()
    await host.click('#accept')
    await tv.waitForSelector('[data-phase=done]')
    await tv.waitForTimeout(500)
    await shot('final')
    await host.click('#endSeries')
    await tv.waitForSelector('[data-phase=lobby]')
    assert.deepEqual(errors,[])
    console.log('PASS TV session and delay')
    return
  }
  for(const id of process.env.LC_ONLY?process.env.LC_ONLY.split(','):ids){
    assert.ok(ids.includes(id),id)
    game=id
    console.log('TV',id)
    if(handheld)assert.equal(await host.locator('[data-game='+id+'].open').count(),0,'Use an empty test room')
    await host.click('[data-game='+id+'] .enter')
    await host.waitForSelector('#game iframe')
    await host.waitForSelector('#roomLoad',{state:'hidden'})
    await tv.waitForSelector('[data-phase=setup] #tvFeed iframe[src="/'+id+'/?tv=1"]',{state:'attached'})
    await tv.waitForFunction(()=>document.querySelector('#tvFeed iframe')?.contentDocument?.readyState==='complete'&&document.querySelector('#tvFeed iframe').contentDocument.querySelector('link[href="/tv-game.css"]'))
    const frame=host.frames()[1]
    await frame.locator('.room-lobby [data-room-ready=pending]').waitFor()
    if(process.env.TV_PLAY){
      const add=frame.locator('.lc-bots:visible [data-bot-action=add]')
      if(await add.isEnabled())await add.click()
      await host.waitForTimeout(350)
      await require('./ready-all.cjs')(host)
      const button=frame.locator('.lc-start:visible').first()
      if(await button.isEnabled())await button.click()
      await tv.waitForSelector('[data-phase=play]',{timeout:8000})
      if(process.env.TV_CUT){
        await tv.waitForFunction(()=>document.querySelector('#tvPlayer').textContent.length>0)
        const first=await tv.locator('#tvPlayer').textContent()
        await tv.waitForFunction(name=>{
          const current=document.querySelector('#tvPlayer').textContent
          return current&&current!==name
        },first,{timeout:16000})
      }
      await tv.waitForTimeout(Number(process.env.TV_MS)||1800)
      await tv.waitForFunction(()=>document.querySelector('#tvPlayer').textContent.length>0)
      console.log('  focus',await tv.locator('#tvPlayer').textContent(),await tv.locator('#tvRanks').textContent())
      await shot(id)
    }
    await host.evaluate(()=>{
      document.getElementById('back').click()
      if(document.getElementById('confirm').open)document.getElementById('accept').click()
    })
    await host.waitForSelector('#home:visible')
    await tv.waitForSelector('[data-phase=lobby]')
    if(handheld){
      const end=host.locator('[data-game='+id+'] .end:visible')
      if(await end.count()){
        await end.click()
        await host.click('#accept')
        await end.waitFor({state:'hidden'})
      }
    }
  }
  assert.deepEqual(errors,[])
  console.log('PASS TV')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server?.kill()})
