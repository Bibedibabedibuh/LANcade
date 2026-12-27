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
    await guest.click(card+' .enter')
    if(game==='dagebaem'){
      await h.locator('#readyCount').filter({hasText:'/ 2'}).waitFor()
      await h.locator('#room-page-0 .sizes').waitFor()
      await h.locator('[data-count="2"]').click()
      await readyAll(browser)
      await h.locator('#playBtn').click()
      await g.locator('#matchHud').waitFor()
      await guest.click('#back')
      await guest.locator('#home:visible, #confirm[open]').waitFor()
      if(await guest.locator('#confirm').isVisible())await guest.click('#accept')
      await guest.locator('#home').waitFor()
    }else{
      await h.locator('#roster').filter({hasText:'Mika'}).waitFor()
      await h.locator('[aria-controls="room-page-help"]').click()
      await h.locator('#room-page-help [data-topic=mode]>summary').click()
      await h.locator('#room-page-help #roles').waitFor()
      await h.locator('.room-lobby [data-bot-action=add]').hover()
      await h.locator('[role=tooltip]').waitFor()
      await h.locator('[aria-controls="room-page-0"]').click()
      await h.locator('#minutes [data-value="60"]').click()
      await readyAll(browser)
      await h.locator('#start').click()
      await g.locator('body.playing').waitFor()
    }
    await h.locator('.lc-show').waitFor({timeout:82000})
    assert.equal(await h.locator('.champ').count(),0)
    await h.locator('.lc-actions #readyStrip #readyToggle').waitFor()
    assert.equal(await host.locator('#readyStrip').count(),0)
    await h.locator('#skipReport').click()
    await h.locator('.lc-show:not([data-stage="0"])').waitFor()
    if(await h.locator('#nextAward').isVisible()){
      if(await h.locator('#finishReport').isVisible())await h.locator('#finishReport').click()
      else await h.locator('#nextAward').click()
    }
    await h.locator('.champ').waitFor()
    const controls=h.locator('.lc-actions #readyStrip')
    await controls.locator('#readyAll').waitFor()
    assert.ok(await controls.evaluate(el=>{
      const rect=sel=>el.closest('.lc-actions').querySelector(sel).getBoundingClientRect()
      const box=el.getBoundingClientRect()
      return rect('#details').right<=box.left&&box.right<=rect('#again').left&&
        rect('#again').top<box.bottom&&rect('#again').bottom>box.top
    }),game+' result toolbar')
    if(game==='kickring'){
      await g.locator('.champ').waitFor()
      await g.locator('.lc-actions #readyToggle').waitFor()
      assert.equal(await g.locator('#readyAll').isVisible(),false)
      await g.locator('#readyToggle').click()
      await controls.locator('#readyCount').filter({hasText:'1 / 2'}).waitFor()
      assert.equal(await h.locator('.champ').textContent(),await g.locator('.champ').textContent())
      assert.equal(await g.locator('#again').isVisible(),false)
      assert.ok(await g.locator('.lc-show').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
    }
    await controls.locator('#readyAll').click()
    await h.locator('.lc-actions #readyStrip[data-all=true]').waitFor()
    await h.locator('#details').click()
    assert.equal(await h.locator('#statistics tbody tr').count(),2)
    await h.locator('#statistics button').click()
    await h.locator('#reportBack').click()
    await h.locator('.lc-show').waitFor({state:'hidden'})
    await h.locator('.room-dock #readyToggle[aria-pressed=false]').waitFor()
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
