// Run from the repository root with local Chrome. Optionally pass a built LANcade.exe.
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const path=require('node:path')
const assert=require('node:assert/strict')
const readyAll=require('./ready-all.cjs')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const errors=[]
let browser
async function run(){
  const url=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('server timeout')),15000)
    server.on('error',reject)
    server.stderr.on('data',d=>errors.push(String(d)))
    server.stdout.on('data',d=>{
      const address=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
      if(address){clearTimeout(timer);resolve(address)}
    })
  })
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({viewport:{width:1366,height:800}})
  host.setDefaultTimeout(15000)
  host.on('pageerror',err=>errors.push(err.message))
  await host.goto(url)
  await host.waitForSelector('#profile')
  const ids=await host.locator('.card[data-game]').evaluateAll(nodes=>nodes.map(el=>el.dataset.game))
  assert.ok(ids.length>=20)
  for(const id of ids){
    if(process.env.LC_GAME&&!process.env.LC_GAME.split(',').includes(id))continue
    console.log('Checking bot controls in',id)
    const card='[data-game='+id+'] '
    await host.click(card+'.enter')
    const frame=host.frameLocator('#game iframe')
    const players=frame.locator('#room-page-2')
    await players.waitFor()
    await frame.locator('#room-page-2 .lc-bots').waitFor({state:'attached'})
    await frame.locator('.room-lobby .lc-bots:visible').waitFor()
    await players.scrollIntoViewIfNeeded()
    const bar=frame.locator('#room-page-2 .lc-bots:visible')
    const button=action=>bar.locator('[data-bot-action='+action+']')
    const badge=bar.locator('.lc-bot-count b')
    const count=n=>badge.getByText(String(n),{exact:true}).waitFor()
    await button('add').waitFor()
    assert.deepEqual(await bar.locator('button').allTextContents(),['+ Bot','− Bot','Auffüllen'],id)
    const before=Number(await badge.innerText())
    if(id==='tauziehen'){
      await host.frameLocator('#game iframe').locator('#readyToggle').click()
      await host.frameLocator('#game iframe').locator('#readyToggle[aria-pressed=true]').waitFor()
      assert.match(await host.frameLocator('#game iframe').locator('#readyHint').textContent(),/Bot/)
      assert.ok(await frame.locator('#start').isDisabled())
    }
    await button('add').click()
    await count(before+1)
    await frame.locator('.room-tab').first().click()
    await frame.locator('.room-lobby .lc-bots:visible').waitFor()
    await players.scrollIntoViewIfNeeded()
    await count(before+1)
    if(id==='tauziehen')await host.frameLocator('#game iframe').locator('#readyHint').filter({hasText:'Du kannst starten'}).waitFor()
    await host.setViewportSize({width:390,height:844})
    await bar.scrollIntoViewIfNeeded()
    const boxes=await bar.locator('button').evaluateAll(nodes=>nodes.map(node=>{
      const box=node.getBoundingClientRect()
      return [box.left,box.right,box.height]
    }))
    assert.equal(boxes.length,3)
    for(const [left,right,height] of boxes)
      if(left<0||right>391||height<36)errors.push({id,left,right,height})
    if(process.env.LC_INSPECT)await host.screenshot({path:'shots/bots-'+id+'-phone.png'})
    await button('remove').click()
    await count(before)
    await host.setViewportSize({width:1366,height:800})
    if(process.env.LC_INSPECT)await host.screenshot({path:'shots/bots-'+id+'.png'})
    await button('fill').click()
    await count(11)
    assert.equal(await players.locator('.room-remove:visible').count(),11,id)
    assert.ok(await button('add').isDisabled())
    assert.ok(await button('fill').isDisabled())
    await players.locator('.room-remove:visible').first().click()
    await count(10)
    await readyAll(host)
    assert.equal(await host.frameLocator('#game iframe').locator('#readyCount').textContent(),'1 / 1')
    const start=frame.locator(id==='dagebaem'?'#playBtn':'#start')
    assert.match(await start.textContent(),/Runde starten/i,id)
    await start.click()
    await host.frameLocator('#game iframe').locator('#readyStrip').waitFor({state:'hidden'})
    if(await frame.locator('body').evaluate(()=>!!document.pointerLockElement))await frame.locator('body').evaluate(()=>document.exitPointerLock())
    await host.click('#back')
    if(await host.isVisible('#accept'))await host.click('#accept')
    await host.waitForSelector('#home:visible')
    // Leaving as the last human can already close the room.
    const end=host.locator(card+'.end')
    try{
      await end.waitFor({state:'hidden',timeout:1000})
    }catch(error){
      if(error.name!=='TimeoutError')throw error
      await end.click()
      await host.click('#accept')
    }
    await host.locator(card+'.end').waitFor({state:'hidden'})
  }
  assert.deepEqual(errors,[])
  console.log('PASS Bot controls, narrow screen, full roster and solo starts')
}
run().catch(e=>{console.error(e,errors);process.exitCode=1})
  .finally(async()=>{await browser?.close();server.kill()})
