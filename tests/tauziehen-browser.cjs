// Playwright with Chrome. Test the actual server or a packaged Windows build.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {spawn}=require('node:child_process')
const {setTimeout:sleep}=require('node:timers/promises')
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
    if(name==='Blau')await page.tap('#who .language')
    await page.fill('#nick',name)
    await page.tap('#saveName')
    await page.waitForSelector('#who',{state:'hidden'})
  }
  await page.click('[data-game=tauziehen] .enter')
  await page.waitForSelector('#readyToggle')
  await page.waitForSelector('#roomLoad',{state:'hidden'})
  return page
}
async function rematch(host,h){
  if(await h.isVisible('#skipReport'))await h.click('#skipReport')
  await h.waitForSelector('#finishReport:visible, #again:visible')
  if(await h.isVisible('#finishReport'))await h.click('#finishReport')
  await h.waitForSelector('#again:visible',{timeout:20000})
  await h.click('#again')
  await host.waitForSelector('#readyToggle[aria-pressed=false]')
  await h.waitForSelector('#start:disabled')
}
async function solo(host){
  const h=host.frames()[1],viewport=host.viewportSize()
  await h.waitForSelector('[data-bot-action=add]:enabled')
  assert(await h.isDisabled('#start'))
  await host.setViewportSize({width:390,height:844})
  await h.click('[data-bot-action=fill]')
  await h.waitForSelector('[data-bot-action=add]:disabled')
  assert.equal(await h.locator('.seat:not(.empty)').count(),12)
  assert(await h.evaluate(()=>document.querySelector('#setup').scrollWidth<=document.querySelector('#setup').clientWidth+1))
  for(let i=10;i>=0;i--){
    await h.click('[data-bot-action=remove]')
    await h.waitForFunction(count=>document.querySelector('.lc-bot-count b').textContent===String(count),i)
  }
  assert(await h.isDisabled('[data-bot-action=remove]'))
  await host.setViewportSize(viewport)
  await host.click('#roomOptions[aria-pressed=false]')
  await h.click('[data-bot-action=add]')
  await h.waitForSelector('.seat:not(.me) small')
  assert.equal(await h.textContent('.seat:not(.me) small'),'BOT')
  assert(await h.isHidden('#bot'))
  assert(await h.isDisabled('#start'))
  await readyAll(host)
  assert.equal(await host.textContent('#readyCount'),'1 / 1')
  // The host can be ready alone, but the banner must still say a rival is missing.
  await h.click('[data-bot-action=remove]')
  await h.waitForSelector('#start:disabled')
  await host.locator('#readyHint').filter({hasText:'Bot'}).waitFor()
  await h.click('[data-bot-action=add]')
  await host.locator('#readyHint').filter({hasText:'Du kannst starten'}).waitFor()
  await h.click('#start')
  await h.waitForSelector('#pull:enabled')
  // Let the opponent win on its own. The old balancing bot would wait forever.
  await h.waitForSelector('#results:visible')
  assert.equal(await h.textContent('#hits'),'0')
  assert.deepEqual((await h.locator('#scoreLeft,#scoreRight').allTextContents()).map(Number).sort((a,b)=>a-b),[0,18])
  await rematch(host,h)
  await host.click('#roomOptions[aria-pressed=false]')
  await h.click('[data-bot-action=remove]')
  await h.waitForSelector('.seat.empty')
  assert(await h.isDisabled('#start'))
  console.log('PASS Tauziehen solo, fill and remove on mobile, independent bot victory and rematch')
}
async function run(){
  const url=await address
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await player(url)
  await solo(host)
  const [phone,third]=await Promise.all([player(url,'Blau'),player(url,'Lena')])
  const h=host.frames()[1],m=phone.frames()[1]
  await h.waitForSelector('#bot:visible')
  assert(await m.isHidden('#botControls'))
  assert.equal(await h.locator('.seat').count(),4)
  assert.equal(await m.locator('.seat.me strong').textContent(),'Blau')
  assert.equal(await phone.textContent('#readyToggle'),'Ready')
  assert.equal(await host.textContent('#readyToggle'),'Bereit')
  assert.equal(await h.locator('#start').isEnabled(),false)
  for(const page of [phone,host])assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await h.click('#bindings')
  await host.click('#keyRows [data-action="pull"] [data-slot="0"]')
  await host.keyboard.press('KeyV')
  await host.keyboard.press('Escape')
  await h.locator('#bindings .keyboard').filter({hasText:'V'}).waitFor()
  await readyAll(host,phone,third)
  await h.click('#start')
  await m.waitForSelector('#pull:enabled')
  await phone.screenshot({path:'shots/tauziehen-mobile.png'})
  await host.screenshot({path:'shots/tauziehen-game.png'})
  await m.tap('#pull')
  await m.locator('#hits').filter({hasText:'1'}).waitFor()
  await host.focus('#game iframe')
  await host.keyboard.press('Space')
  await sleep(100)
  assert.equal(await h.textContent('#hits'),'0')
  await host.keyboard.down('KeyV')
  await sleep(100)
  await host.keyboard.down('KeyV')
  await host.keyboard.up('KeyV')
  await sleep(100)
  assert.equal(await h.textContent('#hits'),'1')
  for(let i=0;i<45&&await h.isEnabled('#pull');i++){
    await host.keyboard.press('KeyV')
    await sleep(85)
  }
  await h.waitForSelector('#results:visible')
  assert(+await h.textContent('#hits')>=18)
  await rematch(host,h)
  assert.equal(await host.textContent('#readyCount'),'0 / 3')
  assert.deepEqual(errors.slice(0,3),[])
  console.log('PASS Tauziehen, English phone, German host, bot, tap, remap, key repeat, win, rematch')
}
run().catch(e=>{console.error(e,errors.slice(0,3));process.exitCode=1})
 .finally(async()=>{await browser?.close();server.kill()})
