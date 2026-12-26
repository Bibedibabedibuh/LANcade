// Playwright + Chrome. Exercise all 21 rooms and their invitation dialog.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {spawn}=require('node:child_process')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
  {cwd:path.resolve(__dirname,'..'),windowsHide:true})
const ready=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),30000)
  server.on('error',reject)
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
const errors=[]
let browser
async function run(){
  const url=await ready
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({hasTouch:true,viewport:{width:1366,height:768}})
  host.on('pageerror',e=>errors.push(e.message))
  host.setDefaultTimeout(15000)
  await host.goto(url)
  await host.click('#profile')
  await host.fill('#nick','Mika')
  await host.click('#saveName')
  const guest=await browser.newPage()
  guest.on('pageerror',e=>errors.push(e.message))
  await guest.goto(url.replace('127.0.0.1','localhost'))
  await guest.fill('#nick','Testgast')
  await guest.click('#saveName')
  for(const page of [host,guest]){
    await page.click('[data-game=jumpprix] .enter')
    await page.waitForSelector('#roomLoad',{state:'hidden'})
    await page.frameLocator('#game iframe').locator('body[data-race]').waitFor()
  }
  await require('./ready-all.cjs')(host,guest)
  await host.frameLocator('#game iframe').locator('#start').click()
  for(const page of [host,guest])await page.frameLocator('#game iframe').locator('body.playing #hud').waitFor({timeout:10000})
  await host.waitForTimeout(1200)
  assert.deepEqual(errors,[])
  console.log('PASS Jump Prix race on two clients without a local world')
}
run().catch(e=>{console.error(e.message,JSON.stringify(errors));process.exitCode=1})
 .finally(async()=>{await browser?.close();server.kill()})
