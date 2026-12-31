// One human, no AI cars. Run with node tests/funtracks-solo.cjs [path/to/LANcade.exe].
// Set LC_FT_STALLED=1 to simulate a WebGPU device request that never completes.
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const path=require('node:path')
const {chromium}=require('playwright')
const readyAll=require('./ready-all.cjs')

const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
  {cwd:path.resolve(__dirname,'..'),windowsHide:true})
const errors=[]
let browser
server.stderr.on('data',d=>errors.push(String(d)))
const address=new Promise((resolve,reject)=>{
  let output=''
  const timer=setTimeout(()=>fail(Error('server timeout')),60000)
  function fail(err){clearTimeout(timer);reject(err)}
  server.once('error',fail)
  server.once('exit',code=>fail(Error('server exited before startup: '+code)))
  server.stdout.on('data',d=>{
    output=(output+d).slice(-4096)
    const url=output.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})

async function run(){
  const url=await address
  browser=await chromium.launch({channel:process.env.LANCADE_BROWSER||'chrome',headless:true})
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  page.setDefaultTimeout(25000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('dialog',d=>d.accept())
  let state
  page.on('websocket',socket=>{
    if(!socket.url().endsWith('/socket/funtracks'))return
    socket.on('framereceived',({payload})=>{
      if(typeof payload!=='string')return
      const msg=JSON.parse(payload)
      if(msg.type==='state')state=msg.state
      if(msg.type==='error')errors.push(msg.message)
    })
  })
  // Simulate an adapter that never hands out a device. Drawing and driving use the real browser and server.
  const fallback=process.env.LC_FT_STALLED==='1'
  if(fallback)await page.addInitScript(()=>{
    if(location.pathname.startsWith('/funtracks/')){
      Object.defineProperty(navigator,'gpu',{value:{requestAdapter:async()=>({
        requestDevice(){window.deviceWait=true;return new Promise(()=>{})}
      })}})
    }
  })
  await page.goto(url)
  await page.locator('[data-game=funtracks] .enter').click()
  const f=page.frameLocator('#game iframe')
  await f.locator('#readyToggle:visible').waitFor()
  await f.locator('#lapCount').selectOption('1')
  const start=f.locator('.lc-start')
  assert(await start.isDisabled())
  await readyAll(page)
  await start.click()
  const race=f.locator('#race')
  await race.waitFor()
  const game=await (await page.locator('#game iframe').elementHandle()).contentFrame()
  await game.waitForFunction(()=>Number(document.querySelector('#race').dataset.draws)>4)
  const renderer=await race.getAttribute('data-renderer')
  assert(['webgpu','webgl2'].includes(renderer))
  if(fallback){
    assert(await game.evaluate(()=>window.deviceWait))
    assert.equal(renderer,'webgl2')
  }
  await race.click()
  await page.keyboard.down('w')
  const until=Date.now()+15000
  while((!state||state.phase!=='running'||state.players[0].speed<25)&&Date.now()<until)await page.waitForTimeout(60)
  await page.keyboard.up('w')
  assert.equal(state.players.length,1)
  assert.equal(state.players[0].id,state.hostId)
  assert.equal(state.lapCount,1)
  assert.equal(state.phase,'running')
  assert(state.players[0].speed>=25)
  console.log('Solo',renderer, state.players[0].speed,'km/h')
  await f.locator('#retire').click()
  // A solo retirement goes straight to the final result without a scored bonus phase.
  await f.locator('#reportBack').waitFor()
  assert.equal(state.phase,'finished')
  assert.equal(state.players[0].dnf,true)
  await f.locator('#reportBack').click()
  await f.locator('#readyToggle[aria-pressed=false]').waitFor()
  assert.deepEqual(errors,[])
  console.log('PASS Turbo Rally solo · ready, render, throttle, retire and fresh room')
}
run().catch(e=>{console.error(e,errors);process.exitCode=1})
 .finally(async()=>{
   server.kill()
   server.stdout.destroy()
   server.stderr.destroy()
   await browser?.close()
 })
