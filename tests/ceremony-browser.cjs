// Full finish, host handoff and rematch with the real local server.
const {chromium}=require('playwright')
const readyAll=require('./ready-all.cjs')
const {spawn}=require('node:child_process')
const path=require('node:path')
const assert=require('node:assert/strict')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const errors=[]
let browser
async function test(){
  const url=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Start timeout')),20000)
    server.stdout.on('data',d=>{
      const match=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)
      if(match){clearTimeout(timer);resolve(match[0])}
    })
    server.stderr.on('data',d=>errors.push(String(d)))
  })
  browser=await chromium.launch({channel:process.env.LANCADE_BROWSER||'chrome',headless:true})
  const host=await browser.newPage({viewport:{width:1280,height:800}})
  const guest=await browser.newPage({viewport:{width:375,height:720},isMobile:true,hasTouch:true})
  for(const page of [host,guest]){
    page.setDefaultTimeout(9000)
    page.on('pageerror',e=>errors.push(e.stack))
  }
  await host.goto(url)
  await guest.goto(url.replace('127.0.0.1','localhost'))
  await guest.fill('#nick','Mika')
  await guest.click('#saveName')
  await host.getByText('2 online').waitFor()
  const h=host.frameLocator('iframe'),g=guest.frameLocator('iframe')
  for(const game of ['dagebaem','kickring']){
    const card='[data-game='+game+']'
    await host.click(card+' .enter')
    await guest.tap(card+' .enter')
    if(game==='dagebaem'){
      await h.locator('#roomStatus').filter({hasText:'2 /'}).waitFor()
      await h.locator('[data-count="2"]').click()
      await readyAll(browser)
      await h.locator('#playBtn').click()
      await g.locator('#matchHud').waitFor()
      await guest.tap('#back')
      await guest.locator('#home:visible, #confirm[open]').waitFor()
      if(await guest.locator('#confirm').isVisible())await guest.tap('#accept')
      await guest.locator('#home').waitFor()
    }else{
      await h.locator('#roster').filter({hasText:'Mika'}).waitFor()
      await h.locator('#help').hover()
      await h.locator('[role=tooltip]').waitFor()
      await h.locator('#minutes [data-value="60"]').click()
      await readyAll(browser)
      await h.locator('#start').click()
      await g.locator('body.playing').waitFor()
    }
    await h.locator('.lc-show').waitFor({timeout:82000})
    assert.equal(await h.locator('.champ').count(),0)
    await h.locator('#skipReport').click()
    await h.locator('.lc-show:not([data-stage="0"])').waitFor()
    if(await h.locator('#nextAward').isVisible()){
      if(await h.locator('#finishReport').isVisible())await h.locator('#finishReport').click()
      else await h.locator('#nextAward').click()
    }
    await h.locator('.champ').waitFor()
    if(game==='kickring'){
      await g.locator('.champ').waitFor()
      assert.equal(await h.locator('.champ').textContent(),await g.locator('.champ').textContent())
      assert.equal(await g.locator('#again').isVisible(),false)
      assert.ok(await g.locator('.lc-show').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
    }
    await h.locator('#details').click()
    assert.equal(await h.locator('#statistics tbody tr').count(),2)
    await h.locator('#statistics button').click()
    await h.locator('#reportBack').click()
    await h.locator('.lc-show').waitFor({state:'hidden'})
    await host.click('#back')
    await host.click(card+' .end')
    await host.click('#accept')
    await guest.locator('#home').waitFor()
    console.log('PASS '+game+' presentation, statistics, setup')
  }
  assert.deepEqual(errors,[])
}
test().catch(error=>{console.error(error,errors.slice(0,4));process.exitCode=1})
  .finally(async()=>{await browser?.close();server.kill()})
