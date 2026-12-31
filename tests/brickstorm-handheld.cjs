const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const assert=require('node:assert/strict')
const path=require('node:path')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
let browser
async function run(){
  const url=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('server timeout')),15000)
    server.on('error',reject)
    server.stdout.on('data',data=>{
      const url=String(data).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
      if(url){clearTimeout(timer);resolve(url)}
    })
  })
  browser=await chromium.launch({channel:'chrome',headless:true})
  const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:833,height:468},
    userAgent:'Mozilla/5.0 (Linux; Android 13; wv) AppleWebKit/537.36 Chrome/109.0.0.0 Safari/537.36 LANcadeHandheld/1'})
  page.setDefaultTimeout(7500)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(url)
  await page.tap('[data-game=brickstorm] .enter')
  const h=page.frameLocator('iframe'),bots=h.locator('#roster [data-room-inline]')
  await h.locator('#add').tap()
  await bots.first().waitFor()
  assert.equal(await bots.locator('select:visible').count(),2)
  await h.locator('#goal [value=team]').tap()
  await bots.locator('select[data-team]').waitFor()
  const select=async(label,value)=>{
    const field=h.getByLabel(label,{exact:true})
    await field.selectOption(value)
    await field.locator('option:checked[value="'+value+'"]').waitFor({state:'attached'})
  }
  const first=await bots.first().locator('.room-name').textContent()
  await select('Team von '+first,'0')
  await select('Stufe '+first,'2')
  await select('Handicap von '+first,'15')
  await h.locator('#fill').tap()
  await bots.nth(10).waitFor()
  assert.equal(await bots.locator('.room-seat-toggle,.room-seat-label').count(),0)
  assert.equal(await bots.locator('select:visible').count(),33)
  assert.equal(await bots.locator('select.handicap option:checked[value="15"]').count(),11)
  assert.equal(await bots.locator('select[aria-label^="Stufe"] option:checked[value="2"]').count(),11)
  assert.ok(await bots.evaluateAll(rows=>rows.every(r=>r.clientHeight===41&&r.scrollWidth<=r.clientWidth+1&&
    r.querySelector('.room-name').scrollWidth<=r.querySelector('.room-name').clientWidth+1)))
  await bots.last().scrollIntoViewIfNeeded()
  await page.screenshot({path:'shots/brickstorm-odin-bots.png'})
  await h.getByLabel((await bots.last().locator('.room-name').textContent())+' entfernen',{exact:true}).tap()
  await bots.nth(10).waitFor({state:'detached'})
  assert.deepEqual(errors,[])
  console.log('BRICKSTORM handheld: direct team, difficulty, handicap, 12 seats and removal OK')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
