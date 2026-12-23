// Playwright + Chrome. Exercise all 21 rooms and their invitation dialog.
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
  const host=await browser.newPage({viewport:{width:1366,height:768}})
  host.on('pageerror',e=>errors.push(e.message))
  host.setDefaultTimeout(15000)
  await host.goto(url)
  await host.click('#profile')
  await host.fill('#nick','Mika')
  await host.click('#saveName')
  const ids=await host.locator('.card[data-game]').evaluateAll(cards=>cards.map(e=>e.dataset.game))
  assert.equal(new Set(ids).size,21)
  assert.ok(ids.includes('motocross'))
  for(const id of ids){
    console.log('Checking launcher',id)
    await host.click('[data-game='+id+'] .enter')
    await host.waitForSelector('#game iframe')
    await host.waitForSelector('#roomLoad',{state:'hidden'})
    await require('./ready-all.cjs')(host)
    const frame=host.frames()[1]
    await frame.waitForSelector('.lc-pre .lc-identity')
    await frame.waitForSelector('.lc-config #room-page-2 .lc-bots:not([hidden])',{state:'attached'})
    const tabs=frame.locator('.lc-config .room-tab')
    assert.equal(await tabs.count(),3,id)
    for(const index of [1,2,0]){
      await tabs.nth(index).click()
      const page=frame.locator('#room-page-'+index)
      assert(await page.isVisible(),id+' tab '+index)
      assert((await page.innerText()).trim(),id+' empty tab '+index)
      assert.equal(await frame.locator('.lc-bots').isVisible(),index===2,id+' bot controls on tab '+index)
      assert(await frame.locator('.lc-config .lc-start').isVisible(),id+' start on tab '+index)
    }
    assert.equal(await frame.locator('.lc-guide,.lc-lineup,.lc-options,.lc-compact').count(),0,id)
    assert.equal(await host.locator('#roomOptions,#autoTimer').count(),0,id)
    if(id==='castle')assert.equal(await frame.locator('#settings select,#advancedSettings select').count(),15)
    await frame.evaluate(async()=>{
      await document.fonts.ready
      await document.querySelector('.lc-wall img').decode()
    })
    for(const [width,height] of [[1366,768],[1101,680],[844,390],[390,844],[320,640]]){
      await host.setViewportSize({width,height})
      await frame.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      const issues=await frame.evaluate(id=>{
        const failures=[],find=s=>document.querySelector(s)
        const box=find('.lc-config'),b=box.getBoundingClientRect()
        const info=parent.PARTY.gameInfo(id)
        const hero=find('.lc-identity').getBoundingClientRect()
        if(find('.lc-identity h1').getAttribute('aria-label')!==info.title.toUpperCase()||
          !find('.lc-capacity').textContent.includes(info.range)||find('.lc-genre').textContent!==info.genre)failures.push('metadata')
        if(innerWidth>=800?Math.abs(b.x-innerWidth/3)>2:hero.bottom>b.top)failures.push('layout')
        if(box.scrollWidth>box.clientWidth+2)failures.push('horizontal overflow '+(box.scrollWidth-box.clientWidth))
        if(b.left<0||b.right>innerWidth+1||b.top<0||b.bottom>innerHeight+1)failures.push('panel bounds')
        const start=find('.lc-config .lc-start:not([hidden])')
        if(!start)return [...failures,'start missing']
        if(find('.lc-bots').getClientRects().length)failures.push('bot controls visible outside Players')
        if(id==='aimgott'&&innerWidth===1366&&start.getBoundingClientRect().bottom>b.bottom+1)failures.push('mode selection displaced start')
        start.scrollIntoView({block:'center',behavior:'instant'})
        const r=start.getBoundingClientRect()
        const target=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
        if(!r.width||r.y<b.top-1||r.bottom>b.bottom+1||!start.contains(target))failures.push('start obstructed by '+(target?.id||target?.className))
        if(parent.document.querySelector('#stage nav').scrollWidth>parent.innerWidth+1)failures.push('navigation overflow')
        box.scrollTop=0
        return failures
      },id)
      if(issues.length)errors.push([id,width,issues])
      if(id==='kickring'&&width<=1100){
        if(await frame.evaluate(()=>document.querySelector('#fieldOptions').getBoundingClientRect().bottom>document.querySelector('#lobby').getBoundingClientRect().top+1))errors.push([id,width,'arena overlap'])
      }
    }
    await host.setViewportSize({width:1366,height:768})
    await host.click('#share')
    assert.equal(await host.locator('#invite[open] .inviteOptions>section').count(),3)
    const link=await host.evaluate(()=>window.PARTY.url)
    if(link)assert(link.endsWith('?spiel='+id))
    await host.click('#invite .x')
    await host.click('#back')
    if(await host.isVisible('#accept'))await host.click('#accept')
    await host.waitForSelector('#home:visible')
  }
  assert.deepEqual(errors,[])
  console.log('PASS',ids.length,'game launchers, art, metadata, five viewport sizes, start controls and invitations')
}
run().catch(e=>{console.error(e.message,JSON.stringify(errors));process.exitCode=1})
 .finally(async()=>{await browser?.close();server.kill()})
