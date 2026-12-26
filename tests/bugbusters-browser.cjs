const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const path=require('node:path')
const readyAll=require('./ready-all.cjs')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const errors=[]
const seats=Number(process.env.PIXEL_SEATS)
let browser,host
const frame=p=>p.frameLocator('#game iframe')
const shot=async label=>{if(process.env.BUG_SHOTS)await host.screenshot({path:'out/bugbusters-'+label+'.png'})}
async function run(){
 const url=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),30000)
  server.stderr.on('data',d=>console.log(String(d)))
  server.stdout.on('data',d=>{const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
   if(url){clearTimeout(timer);resolve(url)}})
 })
 browser=await chromium.launch({channel:'chrome'})
 async function player(name){
  const page=await browser.newPage({viewport:{width:1366,height:768},hasTouch:!seats})
  if(process.env.PIXEL_REMATCH)await page.addInitScript(()=>{
   const active=new Set(),schedule=window.setInterval,cancel=window.clearInterval
   window.setInterval=(callback,delay,...args)=>{
    const timer=schedule(callback,delay,...args)
    if(delay===90&&callback.name==='render')active.add(timer)
    return timer
   }
   window.clearInterval=timer=>{active.delete(timer);cancel(timer)}
   window.activeReveals=()=>active.size
  })
  if(seats===2)await page.addInitScript(()=>localStorage.setItem('lancade.language','en'))
  page.setDefaultTimeout(10500)
  page.on('pageerror',e=>{errors.push(e.stack);console.log(e.stack)})
  page.on('dialog',d=>d.accept())
  await page.goto(name?url.replace('127.0.0.1','localhost'):url)
  if(!name)await page.click('#profile')
  await page.fill('#nick',name||'Test Alpha');await page.click('#saveName')
  return page
 }
 const enter=async(p,watch=false)=>{
  const card=p.locator('[data-game=bugbusters].card')
  await card.locator(watch?'.watch:visible,.enter[data-watch]':'.enter').click()
  await frame(p).locator('.lc-show').waitFor({state:'attached'})
 }
 host=await player()
 assert.equal((await host.locator('[data-game=bugbusters] h3').textContent()).trim(),'PIXEL PLAGUE')
 await enter(host)
 const h=frame(host)
 await h.locator('.room-settings-title').waitFor()
 assert.equal(await h.locator('title').textContent(),'Pixel Plague')
 const mode=process.env.PIXEL_MODE
 if(mode){
  await h.locator('#mode').selectOption(mode)
  await h.locator('#start:disabled').waitFor()
  await h.locator('#bugs').selectOption('9')
  await h.locator('#botLevel').selectOption('2')
  await h.locator('[data-bot-action=add]').click()
  await h.locator('#start:enabled').waitFor()
  await h.locator('[aria-controls="room-page-1"]').click()
  await h.locator('#four').check()
  await h.locator('#seconds').selectOption('60')
  await readyAll(host)
  await h.locator('#start').click()
  await h.locator('#play').waitFor()
  await host.waitForTimeout(3800)
  await h.locator('#field').click()
  for(const key of ['a','w','Space'])await host.keyboard.press(key)
  await host.waitForTimeout(500)
  await shot(mode)
  await host.setViewportSize({width:390,height:844})
  await h.locator('#field[width="720"]').waitFor()
  await shot(mode+'-mobile')
  await host.setViewportSize({width:1366,height:768})
  if(!process.env.PIXEL_PREVIEW){
   await h.locator('.lc-show').waitFor({timeout:84000})
   await h.locator('#skipReport').click()
   await host.waitForTimeout(400)
   if(await h.locator('#finishReport').isVisible())await h.locator('#finishReport').click()
   await h.locator('#again').waitFor()
   await shot(mode+'-result')
   await h.locator('#details').click()
   await h.locator('#statistics table').waitFor()
  }
  assert.deepEqual(errors,[])
  return console.log('Pixel Plague OK',mode)
 }
 if(process.env.PIXEL_REMATCH){
  await h.locator('#bugs').selectOption('9')
  await h.locator('#botLevel').selectOption('2')
  for(let i=1;i<=2;i++){
   await h.locator('[data-bot-action=add]').click()
   await h.locator('#roster .player').nth(i).waitFor()
  }
  for(const start of ['#start','#again']){
   await readyAll(host)
   await h.locator(start).click()
   await h.locator('#play').waitFor()
   const report=h.locator('.lc-show')
   await report.waitFor({timeout:135000})
   if(start==='#start')await h.locator('#skipReport').click()
   await host.waitForTimeout(start==='#start'?400:3900)
   if(await h.locator('#finishReport').isVisible())await h.locator('#finishReport').click()
   await h.locator('#again').waitFor()
   assert.equal(await report.evaluate(()=>window.activeReveals()),0)
   const champion=await report.locator('.champ').elementHandle()
   await host.waitForTimeout(650)
   assert.ok(await champion.evaluate(el=>el.isConnected))
   console.log(start,'stable podium',await h.locator('#medalTitle').innerText())
  }
  await h.locator('#reportBack').click()
  await h.locator('#setup').waitFor()
  assert.deepEqual(errors,[])
  return
 }
 if(seats){
  assert.ok([1,2,12].includes(seats))
  if(seats>1){
   await h.locator('#mode').selectOption('short')
   await h.locator('[data-bot-action='+(seats===2?'add':'fill')+']').click()
   await h.locator('#roster .player').nth(seats-1).waitFor({state:'attached'})
  }
  if(seats===2)assert.equal(await h.locator('#bugs option:checked').innerText(),'15 viruses')
  if(seats===12){
   await h.locator('[aria-controls="room-page-1"]').click()
   await h.locator('#seconds').selectOption('0')
   await h.locator('#four').check()
  }
  await readyAll(host)
  await h.locator('#start').click()
  await h.locator('#play').waitFor()
  await host.waitForTimeout(3930)
  const field=h.locator('#field')
  assert.equal(await field.getAttribute('width'),'1536')
  await shot('view-'+seats)
  if(seats===1){
   const face=()=>field.evaluate(c=>c.getContext('2d').getImageData(80,210,346,312).data.join(''))
   const a=await face()
   await host.waitForTimeout(260)
   assert.ok(await face()!==a,'The virus should animate during play')
   await host.emulateMedia({reducedMotion:'reduce'})
   await host.waitForTimeout(300)
   const b=await face()
   await host.waitForTimeout(260)
   assert.ok(await face()===b,'The idle pose should be still with reduced motion')
  }
  if(seats===12){
   await field.click()
   await host.keyboard.press('q')
   await shot('rival')
  }
  await host.setViewportSize({width:390,height:844})
  await h.locator('#field[width="720"]').waitFor()
  await shot('mobile-'+seats)
  assert.deepEqual(errors,[])
  return console.log('Pixel Plague view OK',seats)
 }
 await shot('setup')
 await h.locator('#mode').selectOption('short')
 await h.locator('#start:disabled').waitFor()
 await h.locator('#botLevel').selectOption('2')
 await h.locator('[data-bot-action=add]').click()
 await h.locator('#start:enabled').waitFor()
 const guest=await player('Test Beta')
 await enter(guest)
 const g=frame(guest)
 await g.locator('#mode:disabled').waitFor()
 assert.equal(await g.locator('#mode').inputValue(),'short')
 await h.locator('#bugs').selectOption('9')
 if(process.env.PIXEL_FOCUS){
  await h.locator('#mode').selectOption('focus')
  await h.locator('#roster .assist input').first().check()
  await g.locator('#roster .assist input:disabled:checked').waitFor({state:'attached'})
  await h.locator('[aria-controls="room-page-1"]').click()
  await h.locator('#four').check()
  await h.locator('#repeat').check()
  await h.locator('#seconds').selectOption('60')
  await g.locator('#four:disabled:checked').waitFor({state:'attached'})
  await shot('focus-rules')
 }
 await readyAll(host,guest)
 await h.locator('#start').click()
 await h.locator('#play').waitFor()
 await g.locator('#play').waitFor()
 const spectator=await player('Test Gamma')
 await enter(spectator,true)
 await frame(spectator).locator('#play').waitFor()
 await host.waitForTimeout(3300)
 await shot('play')
 if(process.env.PIXEL_FOCUS)await shot('focus')
 await h.locator('#field').click()
 for(const key of ['a','w','s','e','Space','q'])await host.keyboard.press(key)
 await host.keyboard.down('Tab')
 await h.locator('#table').waitFor()
 await host.keyboard.up('Tab')
 await host.setViewportSize({width:390,height:844})
 assert.equal(await h.locator('#touch,#switch,[data-act]').count(),0)
 await host.keyboard.press('Space')
 await host.keyboard.press('q')
 await host.keyboard.press('q')
 await shot('small')
 await host.setViewportSize({width:1366,height:768})
 await h.locator('.lc-show').waitFor({timeout:110000})
 await g.locator('.lc-show').waitFor()
 await frame(spectator).locator('.lc-show').waitFor()
 await h.locator('#skipReport').click()
 await host.waitForTimeout(350)
 if(await h.locator('#finishReport').isVisible())await h.locator('#finishReport').click()
 await h.locator('#again').waitFor()
 await shot('result')
 if(process.env.PIXEL_FOCUS)assert.match(await h.locator('.lc-show').innerText(),/Restherde/i)
 await h.locator('#details').click()
 await h.locator('#statistics table').waitFor()
 await h.locator('#statistics button').click()
 await readyAll(host,guest)
 await h.locator('#again').click()
 await g.locator('#play').waitFor()
 assert.deepEqual(errors,[])
 console.log('Pixel Plague browser OK')
}
run().catch(async e=>{
 console.error(e);process.exitCode=1
 if(host){await shot('error');console.log(await frame(host).locator('body').innerText({timeout:1500}).catch(()=>''))}
}).finally(async()=>{await browser?.close();server.kill()})
