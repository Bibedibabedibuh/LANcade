// node tests/manual-start-browser.cjs [runtime/LANcade.exe]
// Two real host tabs on loopback. Do not fast-forward the server or browser clocks.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const path=require('node:path')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
  {cwd:path.resolve(__dirname,'..'),windowsHide:true})
const errors=[]
let browser
const address=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),30000)
  server.on('error',reject)
  server.stderr.on('data',d=>errors.push(String(d)))
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})


async function run(){
  const url=await address
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newContext()
  const pages=await Promise.all([host.newPage(),host.newPage()])
  const commands=[]
  await Promise.all(pages.map(async(page,i)=>{
    const id=['tauziehen','galopp'][i]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('websocket',ws=>{
      if(new URL(ws.url()).pathname==='/socket/'+id)ws.on('framesent',({payload})=>{
        const msg=JSON.parse(payload)
        if(['start','bot'].includes(msg.type))commands.push([id,msg.type])
      })
    })
    await page.goto(url)
    await page.click('[data-game='+id+'] .enter')
    await page.frameLocator('#game iframe').locator('#readyToggle[aria-pressed=false]').waitFor()
    assert.equal(await page.locator('#autoTimer').count(),0)
  }))
  const race=pages[1]
  await require('./ready-all.cjs')(race)
  await new Promise(resolve=>setTimeout(resolve,63000))
  assert.deepEqual(commands,[])
  assert.ok(await pages[0].frameLocator('#game iframe').locator('#readyToggle[aria-pressed=false]').isVisible())
  assert.ok(await race.frameLocator('#game iframe').locator('#readyToggle[aria-pressed=true]').isVisible())
  await race.frameLocator('#game iframe').locator('.lc-start:visible').click()
  await race.frameLocator('#game iframe').locator('#readyStrip').waitFor({state:'hidden'})
  assert.deepEqual(commands,[['galopp','start']])
  assert.deepEqual(errors,[])
  console.log('PASS manual start only after 63 seconds, no forced votes or bots')
}
run().catch(e=>{console.error(e,errors);process.exitCode=1})
  .finally(async()=>{await browser?.close();server.kill()})
