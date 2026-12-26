// Playwright with two guests and a server administrator.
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
  async function player(name,width){
    const p=await browser.newPage({viewport:{width,height:844},isMobile:width<600,hasTouch:width<600})
    p.setDefaultTimeout(7500)
    p.on('pageerror',e=>errors.push(e.stack))
    await p.goto(name?url.replace('127.0.0.1','localhost'):url)
    if(name){await p.fill('#nick',name);await p.click('#saveName')}
    await p.waitForSelector('#home:visible .enter:enabled')
    return p
  }
  const admin=await player('',1366),first=await player('Lina',1280),second=await player('Max',390)
  const ids=await admin.locator('.card[data-game]').evaluateAll(cs=>cs.map(c=>c.dataset.game))
  const card=(page,id)=>page.locator('[data-game='+id+']')
  async function enter(p,id){
    await card(p,id).locator('.enter').click()
    await p.frameLocator('#game iframe').locator('#readyToggle:visible').waitFor()
    const frame=p.frameLocator('#game iframe')
    await frame.locator('#room-page-2').scrollIntoViewIfNeeded()
    return frame
  }
  async function close(id){
    await card(admin,id).locator('.end').click()
    await admin.click('#accept')
    await card(admin,id).locator('.end').waitFor({state:'hidden'})
    await second.waitForSelector('#home:visible')
  }
  for(const id of ids){
    if(process.env.ROOMS&&!process.env.ROOMS.split(',').includes(id))continue
    console.log(id)
    const f=await enter(first,id)
    await f.locator('.lc-bots:visible').waitFor()
    await card(second,id).locator('.watch:visible').waitFor()
    assert.equal(await card(second,id).getAttribute('data-room'),'open')
    assert(await card(second,id).evaluate(c=>{
      const a=c.querySelector('.enter').getBoundingClientRect(),b=c.querySelector('.watch').getBoundingClientRect()
      return Math.abs(a.top-b.top)<2&&a.right<=b.left&&b.right<=c.getBoundingClientRect().right
    }))
    if(process.env.LC_INSPECT&&id==='castle'){
      for(const [p,key] of [[admin,'desktop'],[second,'mobile']])await card(p,id).screenshot({path:'shots/card-'+key+'.png'})
    }
    const s=await enter(second,id)
    await first.frameLocator('#game iframe').locator('#readyCount').filter({hasText:'0 / 2'}).waitFor()
    assert(!await second.frameLocator('#game iframe').locator('#readyAll').isVisible())
    assert(!await s.locator('.lc-bots').isVisible())
    await card(admin,id).locator('.roomFaces .avatar').nth(1).waitFor()
    await first.click('#back')
    await second.frameLocator('#game iframe').locator('#readyAll:visible').waitFor()
    if(id==='jetoni'){
      await s.locator('#room-page-2 #botControls').waitFor({state:'attached'})
      await s.locator('#room-page-2').scrollIntoViewIfNeeded()
    }
    await s.locator('.lc-bots:visible').waitFor()
    await s.locator('.lc-bots [data-bot-action=add]').click()
    await s.locator('.lc-bot-count b').filter({hasText:/[1-9]/}).waitFor()
    await second.frameLocator('#game iframe').locator('#readyAll').click()
    await second.frameLocator('#game iframe').locator('#readyToggle[aria-pressed=true]').waitFor()
    await s.locator('.room-management').filter({hasText:'Max'}).waitFor()
    await s.locator('.lc-start:enabled').click()
    await admin.locator('[data-game='+id+'][data-room=live]').waitFor({timeout:15000})
    await close(id)
  }
  // Two guest-led games must run concurrently without the server admin playing.
  const a=await enter(first,'tauziehen'),b=await enter(second,'motocross')
  for(const [page,frame] of [[first,a],[second,b]]){
    await frame.locator('.lc-bots [data-bot-action=add]').click()
    await page.frameLocator('#game iframe').locator('#readyAll').click()
    await frame.locator('.lc-start:enabled').click()
  }
  for(const id of ['tauziehen','motocross']){
    await admin.locator('[data-game='+id+'][data-room=live]').waitFor()
    assert.equal(await card(admin,id).locator('.watch:visible').count(),0)
  }
  await close('motocross')
  assert.equal(await card(admin,'tauziehen').getAttribute('data-room'),'live')
  await close('tauziehen')
  // An abandoned tab transfers only after the reconnect grace period.
  await enter(first,'kickring')
  await enter(second,'kickring')
  await first.close()
  await second.frameLocator('#game iframe').locator('#readyAll:visible').waitFor({timeout:12000})
  await close('kickring')
  // The server admin can join as an ordinary player. The guest remains in charge.
  const owner=await enter(second,'castle')
  const participant=await enter(admin,'castle')
  assert(!await admin.frameLocator('#game iframe').locator('#readyAll').isVisible())
  assert(!await participant.locator('.lc-bots').isVisible())
  const third=await player('Clara',1150)
  await enter(third,'castle')
  const visitor=await player('Jan',1920)
  const open=card(visitor,'castle')
  await open.locator('.roomFaces .avatar').nth(2).waitFor()
  assert.equal(await open.locator('.roomFaces .avatar').first().getAttribute('title'),'Raumleitung · Max')
  assert.deepEqual(await visitor.locator('.card[data-game]').evaluateAll(cs=>cs.map(c=>c.dataset.game)),ids)
  if(process.env.LC_INSPECT){
    await open.scrollIntoViewIfNeeded()
    const {x,y,width,height}=await open.boundingBox()
    await visitor.screenshot({path:'shots/lobby-avatars.png',clip:{x:x-16,y:y-16,width:width+32,height:height+32}})
  }
  await owner.locator('.room-management button').click()
  await second.click('#accept')
  await open.locator('.watch').waitFor({state:'hidden'})
  await admin.waitForSelector('#home:visible')
  assert.deepEqual(errors,[])
  console.log('PASS guest room creation, transfer, bots, readiness and admin closure')
}
run().catch(e=>{console.error(e,errors);process.exitCode=1})
  .finally(async()=>{await browser?.close();server.kill()})
