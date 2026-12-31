// node tests/readiness-browser.cjs [runtime/LANcade.exe] [--game=tauziehen]
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const path=require('node:path')
const readyAll=require('./ready-all.cjs')

const args=process.argv.slice(2)
const game=args.find(a=>a.startsWith('--game='))?.split('=')[1]||'galopp'
const exe=args.find(a=>!a.startsWith('--'))
const server=spawn(exe?path.resolve(exe):process.execPath,exe?['--test']:['app/server.mjs','--test'],
  {cwd:path.resolve(__dirname,'..'),windowsHide:true})
const errors=[]
let browser
const address=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),15000)
  server.on('error',reject)
  server.stderr.on('data',d=>errors.push(String(d)))
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})

async function open(url,name){
  const mobile={viewport:{width:320,height:640},hasTouch:true,isMobile:true}
  const page=await browser.newPage(name?mobile:{viewport:{width:1280,height:800}})
  page.setDefaultTimeout(7500)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  await page.goto(name?url.replace('127.0.0.1','localhost'):url)
  if(name){
    await page.fill('#nick',name)
    await page.click('#saveName')
    await page.waitForSelector('#who',{state:'hidden'})
  }
  return page
}

async function run(){
  const url=await address
  browser=await chromium.launch({channel:'chrome',headless:true})
  const [host,mobile,viewer]=await Promise.all([open(url),open(url,'Lena'),open(url,'Ben')])
  const card='[data-game="'+game+'"] '
  const start=host.frameLocator('#game iframe').locator('#start')
  const count=async n=>host.frameLocator('#game iframe').locator('#readyCount').getByText(n,{exact:true}).waitFor()
  await host.click(card+'.enter')
  await count('0 / 1')
  await start.waitFor()
  await host.frameLocator('#game iframe').locator('#start[inert]').waitFor()
  await host.frameLocator('#game iframe').locator('#readyToggle').click()
  await count('1 / 1')
  await viewer.click(card+'.watch')
  await viewer.waitForSelector('#audience.watching')
  assert(await viewer.frameLocator('#game iframe').locator('#readyStrip').isHidden())
  await mobile.click(card+'.enter')
  await count('1 / 2')
  await mobile.frameLocator('#game iframe').locator('#readyToggle[aria-pressed=false]').waitFor()
  await host.frameLocator('#game iframe').locator('#start[inert]').waitFor()
  assert.equal(await host.frameLocator('#game iframe').locator('#readyNames').textContent(),'Lena')
  for(const [width,height] of [[320,640],[640,320]]){
    await mobile.setViewportSize({width,height})
    // Narrow layouts stack the player panel below the settings.
    await mobile.frameLocator('#game iframe').locator('.room-lobby').scrollIntoViewIfNeeded()
    assert.ok(await mobile.frameLocator('#game iframe').locator('#readyToggle').evaluate(button=>{
      const box=button.getBoundingClientRect()
      return box.left>=0&&box.right<=innerWidth+1&&box.top>=0&&box.bottom<=innerHeight+1&&
        document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)===button
    }),'touch target in view at '+width)
  }
  await mobile.frameLocator('#game iframe').locator('#readyToggle').click()
  await count('2 / 2')
  await host.frameLocator('#game iframe').locator('#readyToggle').click()
  await count('1 / 2')
  assert.equal(await host.frameLocator('#game iframe').locator('#readyNames').textContent(),'Host')
  await mobile.reload()
  await mobile.frameLocator('#game iframe').locator('#readyToggle[aria-pressed=false]').waitFor()
  await count('0 / 2')
  await readyAll(browser)
  await count('2 / 2')
  await start.click()
  for(const p of [host,mobile,viewer]){
    await p.frameLocator('#game iframe').locator('#readyStrip').waitFor({state:'hidden'})
    assert(await p.locator('#game iframe').isVisible())
  }
  assert.deepEqual(errors,[])
  console.log('PASS '+game+' · host and phone vote, revoke, reload, spectator, start')
}
run().catch(e=>{console.error(e,errors);process.exitCode=1})
  .finally(async()=>{await browser?.close();server.kill()})
