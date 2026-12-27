// Two isolated clients, identical rides. The photo must not break a dead heat.
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const assert=require('node:assert/strict')
const readyAll=require('./ready-all.cjs')
const exe=process.argv[2]&&require('node:path').resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const errors=[]
let browser
async function test(){
  const address=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('No address')),20000)
    server.stdout.on('data',d=>{
      const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
      if(url){clearTimeout(timer);resolve(url)}
    })
  })
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({viewport:{width:1280,height:800}})
  const guest=await browser.newPage({viewport:{width:375,height:720},hasTouch:true})
  for(const page of [host,guest]){
    page.setDefaultTimeout(7500)
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(page===host?address:address.replace('127.0.0.1','localhost'))
    if(page===guest){
      await guest.fill('#nick','Mika')
      await guest.click('#saveName')
    }
    await page.click('[data-game=galopp] .enter')
    await page.frameLocator('#game iframe').locator('#course').waitFor()
  }
  const h=host.frameLocator('#game iframe'),g=guest.frameLocator('#game iframe')
  assert.equal(await g.locator('#course').isDisabled(),true)
  await h.locator('#course').selectOption('long')
  await g.locator('#courseMap[data-course=long]').waitFor()
  await h.locator('.room-actions button').getByText('Standard',{exact:true}).click()
  await g.locator('#courseMap[data-course=classic]').waitFor()
  for(const course of ['long','night','party','rails','hell','photo','classic','quick']){
    await h.locator('#course').selectOption(course)
    await g.locator('#courseMap[data-course="'+course+'"]').waitFor()
  }
  assert.match(await g.locator('#event').textContent(),/600 m · 150 BPM · 2/)
  await readyAll(browser)
  await h.locator('#start').click()
  await h.locator('#count').waitFor()
  await g.locator('#sprint').waitFor({timeout:40000})
  assert.match(await g.locator('#sprint').textContent(),/0\.0 m/)
  if(process.env.LC_PERSONAL_SHOTS)await guest.screenshot({path:'shots/galopp-sprint.png'})
  await h.locator('#photo').waitFor({timeout:15000})
  await g.locator('#photo').waitFor()
  await h.locator('#photo strong').filter({hasText:'Gleichstand!'}).waitFor()
  if(process.env.LC_PERSONAL_SHOTS)await host.screenshot({path:'shots/galopp-photo.png'})
  await g.locator('#photo').waitFor({state:'hidden'})
  await h.locator('#results:visible').waitFor()
  await h.locator('#skipReport').click()
  await h.locator('#again').waitFor()
  assert.equal(await h.locator('#ranks .first').count(),2)
  await readyAll(browser)
  await h.locator('#again').click()
  await g.locator('#count:visible').waitFor()
  assert.match(await h.locator('#metres').textContent(),/600 m/)
  assert.deepEqual(errors,[])
  console.log('PASS 8 tracks, host settings, sprint, photo, shared win, ceremony, rematch')
}
test().catch(error=>{console.error(error,errors);process.exitCode=1})
  .finally(async()=>{await browser?.close();server.kill()})
