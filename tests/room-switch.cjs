// Real loopback server and game clients. Delay only selected inbound packets.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const path=require('node:path')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
  {cwd:path.resolve(__dirname,'..'),windowsHide:true})
const errors=[]
let browser
const ready=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),15000)
  server.on('error',reject)
  server.stderr.on('data',d=>errors.push(String(d)))
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
async function run(){
  const url=await ready
  browser=await chromium.launch({channel:'chrome',headless:true})
  const page=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true})
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>errors.push(e.message))
  const sent=[]
  page.on('websocket',ws=>{
    if(ws.url().endsWith('/socket/party'))ws.on('framesent',({payload})=>sent.push(JSON.parse(payload)))
  })
  await page.addInitScript(()=>{
    window.WebSocket=class extends WebSocket{
      constructor(...args){
        super(...args)
        const party=this.url.endsWith('/socket/party')
        if(!party)parent.gameConnection=this
        this.addEventListener('message',e=>{
          if(party&&window.delayOpen&&JSON.parse(e.data).type==='enter'){
            e.stopImmediatePropagation()
            window.resumeOpen=()=>this.dispatchEvent(new MessageEvent('message',{data:e.data}))
          }
          if(!party&&parent.delayGame)e.stopImmediatePropagation()
        })
      }
    }
  })
  await page.goto(url)
  const card='[data-game=galaxy] .enter'
  await page.waitForSelector(card+':enabled')
  await page.evaluate(selector=>{
    window.delayOpen=true
    document.querySelector(selector).click()
    document.querySelector(selector).click()
    document.querySelector('[data-game=kickring] .enter').click()
  },card)
  await page.waitForFunction(()=>window.resumeOpen)
  assert.equal(sent.filter(m=>m.type==='open').length,1)
  assert.equal(await page.locator('#roomTitle').textContent(),'Galaxy Brawl')
  assert.equal(await page.locator('.enter:enabled').count(),0)
  await page.click('#roomBack')
  await page.evaluate(()=>{window.delayOpen=false;window.resumeOpen()})
  assert.equal(await page.locator('iframe').count(),0)
  assert(await page.locator(card).evaluate(el=>el===document.activeElement&&el.getBoundingClientRect().bottom<=innerHeight))

  await page.evaluate(()=>window.delayGame=true)
  await page.click(card)
  await page.waitForFunction(()=>window.gameConnection?.readyState===1&&document.querySelector('iframe').contentDocument.readyState==='complete')
  await page.waitForSelector('#roomLoad[open]')
  await page.waitForSelector('#roomRetry')
  assert(await page.locator('#roomLoad').evaluate(d=>d.scrollWidth<=d.clientWidth))
  await page.evaluate(()=>window.delayGame=false)
  await page.click('#roomRetry')
  await page.waitForSelector('#roomLoad',{state:'hidden'})
  await page.frameLocator('iframe').locator('#ships button:enabled').first().waitFor()
  assert.equal(sent.filter(m=>m.type==='leave').length,0)
  assert.equal(await page.locator('iframe').count(),1)

  await page.evaluate(()=>{window.delayGame=true;window.gameConnection.close()})
  await page.waitForSelector('#roomLoad[open]')
  await page.click('#roomBack')
  await page.waitForSelector(card+':enabled')
  assert.equal(await page.locator('iframe').count(),0)
  assert.deepEqual(errors,[])
  console.log('PASS double click, delayed approval, timeout, retry without leave, disconnect and mobile focus')
}
run().catch(e=>{console.error(e,errors);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
