// Playwright with Chrome. Test the actual server or a packaged Windows build.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {spawn}=require('node:child_process')

const readyAll=require('./ready-all.cjs')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
  {cwd:path.resolve(__dirname,'..'),windowsHide:true})
let browser
const errors=[]
const address=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),15000)
  server.on('error',reject)
  server.stderr.on('data',d=>errors.push(String(d)))
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
async function player(url,name){
  const page=await browser.newPage(name?{viewport:{width:360,height:740},hasTouch:true,isMobile:true}:{viewport:{width:1366,height:840}})
  page.setDefaultTimeout(10000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  await page.goto(name?url.replace('127.0.0.1','localhost'):url)
  if(name){

    await page.fill('#nick',name)
    await page.click('#saveName')
    await page.waitForSelector('#who',{state:'hidden'})
  }
  await page.click('[data-game=tauziehen] .enter')
  await page.frameLocator('#game iframe').locator('#readyToggle').waitFor()
  await page.waitForSelector('#roomLoad',{state:'hidden'})
  return page
}
async function run(){
  const url=await address
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await player(url),phone=await player(url,'Lena'),third=await player(url,'Max')
  await readyAll(host,phone,third)
  await host.frames()[1].click('#start')
  const m=phone.frames()[1]
  await m.waitForSelector('#pull:enabled')
  await host.click('#back')
  await host.click('#accept')
  const toast=phone.locator('#toast.room-lead:visible')
  await toast.waitFor()
  const bar=await phone.locator('#stage nav').boundingBox()
  const box=await toast.boundingBox()
  assert(box.y>=bar.y&&box.y+box.height<=bar.y+bar.height)
  assert.equal(await toast.evaluate(el=>getComputedStyle(el).pointerEvents),'none')
  await phone.bringToFront()
  await m.evaluate(()=>document.querySelector('#pull').addEventListener('pointerdown',e=>{
    window.pullInput=e.pointerType
  },{once:true}))
  await m.locator('#pull').tap()
  assert.equal(await m.evaluate(()=>window.pullInput),undefined)
  assert.equal(await m.locator('#hits').textContent(),'0')
  await m.locator('#pull').click()
  assert.equal(await m.evaluate(()=>window.pullInput),'mouse')
  await m.locator('#hits').filter({hasText:'1'}).waitFor({timeout:1500})
  assert(await toast.isVisible())
  assert.deepEqual(errors,[])
  console.log('PASS touch ignored, mouse pull confirmed while leadership toast stays inside navigation')
}
run().catch(e=>{console.error(e,errors);process.exitCode=1})
 .finally(async()=>{await browser?.close();server.kill()})
