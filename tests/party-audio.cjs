// Check actual audio output and independent global audio preferences.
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
  await require('./room-audio.cjs').instrument(host)
  await host.goto(url)
  await host.click('#profile')
  await host.fill('#nick','Mika')
  await host.click('#saveName')
  const ids=await host.locator('.card[data-game]').evaluateAll(cards=>cards.map(e=>e.dataset.game))
  assert.equal(new Set(ids).size,25)
  assert.ok(ids.includes('motocross'))
  const close=()=>host.click('#audioSettings .x')
  await host.click('#partyAudio')
  if(process.env.LC_INSPECT)await host.locator('#audioSettings').screenshot({path:'shots/party-audio.png'})
  assert.equal(await host.inputValue('#partyTrack'),'shuffle')
  await host.click('#brawlSound')
  await host.waitForFunction(()=>roomSignal())
  await host.click('#lobbyMusic')
  await host.waitForTimeout(600)
  assert.equal(await host.evaluate(()=>roomSignal()),false)
  await host.click('#brawlSound')
  await host.waitForFunction(()=>roomSignal())
  await host.click('#brawlSound')
  await close()
  await host.reload()
  await host.waitForSelector('#home:visible .enter:enabled')
  assert.deepEqual(await host.evaluate(()=>LANcadeAudio),{music:false,effects:false})
  for(const id of ids){
    await host.click('[data-game='+id+'] .enter')
    await host.waitForSelector('#game iframe')
    await host.waitForSelector('#roomLoad',{state:'hidden'})
    const frame=host.frames()[1]
    await frame.waitForSelector('.lc-pre .lc-identity')
    assert.deepEqual(await frame.evaluate(()=>LANcadeAudio),{music:false,effects:false})
    await frame.locator('body').click({position:{x:4,y:4}})
    await frame.waitForTimeout(550)
    assert.equal(await frame.evaluate(()=>roomSignal()),false,id)
    await host.click('#back')
    await host.waitForSelector('#home:visible')
  }
  assert.deepEqual(errors,[])
  console.log('PASS independent audio switches, persistence and silent output in',ids.length,'game rooms')
}
run().catch(e=>{console.error(e.message,JSON.stringify(errors));process.exitCode=1})
 .finally(async()=>{await browser?.close();server.kill()})
