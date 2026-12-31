const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const path=require('node:path')
const assert=require('node:assert/strict')
const readyAll=require('./ready-all.cjs')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
let browser
const errors=[]
async function run(){
  const url=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('server timeout')),25000)
    server.stderr.on('data',d=>errors.push(String(d)))
    server.stdout.on('data',d=>{
      const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
      if(url){clearTimeout(timer);resolve(url)}
    })
  })
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({viewport:{width:1366,height:768}})
  const guest=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  for(const page of [host,guest]){
    page.setDefaultTimeout(9000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(page===host?url:url.replace('127.0.0.1','localhost'))
    if(page===guest){
      await guest.fill('#nick','Mika')
      await guest.click('#saveName')
    }
    await page.click('[data-game=tauziehen] .enter')
    await page.frameLocator('#game iframe').locator('#readyToggle').waitFor()
    await page.waitForSelector('#roomLoad',{state:'hidden'})
  }
  assert.equal(await guest.isVisible('#debugOpen'),false)
  await host.click('#debugOpen')
  await host.click('#debugEnable')
  await guest.waitForSelector('#debugMark')
  await host.keyboard.press('F6')
  await readyAll(host,guest)
  await host.frameLocator('#game iframe').locator('#start').click()
  await host.locator('#game iframe').focus()
  await host.keyboard.press('F6')
  await host.selectOption('#debugTarget',{label:'Mika'})
  await host.click('#debugActions button:first-child')
  await host.waitForFunction(()=>document.querySelector('#debugResult').textContent.includes('Mika'))
  await host.check('#debugPin')
  if(process.env.DEBUG_SHOTS)await host.screenshot({path:'out/debug-panel.png'})
  await host.keyboard.press('F6')
  await host.waitForSelector('#debugHud')
  assert.match(await host.textContent('#debugHud'),/Mika.*Züge 5/)
  for(const width of [390,360,844]){
    await host.setViewportSize({width,height:width>500?390:780})
    await host.waitForTimeout(100)
    assert.ok(await host.locator('#stage nav').evaluate(nav=>nav.scrollWidth<=nav.clientWidth+1),'stage width '+width)
  }
  await host.click('#debugOpen')
  await host.waitForSelector('#debugTarget')
  assert.equal(await host.locator('#debugTarget option:checked').textContent(),'Mika')
  await host.click('#debugReturn')
  assert.deepEqual(errors,[])
  console.log('Debug toolbar, F6, test marker, selection, live HUD and narrow viewports OK')
}
run().catch(e=>{console.error(e,errors);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
