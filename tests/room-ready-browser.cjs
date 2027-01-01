// Playwright + Chrome. Set LC_ALL_ROOMS=1 to also check every setup without starting a match.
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

async function enter(page,id){
  await page.click('[data-game='+id+'] .enter')
  const frame=page.frameLocator('#game iframe')
  await frame.locator('.lc-pre .lc-config').waitFor()
  await page.waitForSelector('#roomLoad',{state:'hidden'})
  await page.frameLocator('#game iframe').locator('#readyToggle[aria-pressed=false]').waitFor()
  await frame.locator('.room-player-keys').click()
  await page.waitForSelector('#keySettings[open] [data-bind='+id+'][aria-pressed=true]')
  await page.waitForSelector('#keyRows [data-action] [data-slot="0"]')
  await page.click('#keyDone')
  return frame
}

async function checkReadyButton(frame,pressed){
  const button=frame.locator('#readyToggle[aria-pressed='+pressed+']')
  await button.waitFor()
  assert.equal(await button.textContent(),pressed?'Bereit':'Bereit?')
  const style=await button.evaluate(el=>{
    const css=getComputedStyle(el),icon=getComputedStyle(el,'::before')
    return {fill:css.backgroundColor,text:css.color,border:css.borderTopColor,
      icon:icon.content,outline:icon.borderTopWidth,outlineColor:icon.borderTopColor,checked:icon.clipPath!=='none',
      fits:el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1}
  })
  assert.equal(style.fill,pressed?'rgb(112, 236, 156)':'rgb(255, 207, 97)')
  assert.equal(style.text,pressed?'rgb(9, 42, 34)':'rgb(27, 41, 66)')
  assert.equal(style.border,style.fill)
  if(!pressed)assert.equal(style.outlineColor,style.text)
  assert.equal(style.icon,'""')
  assert.equal(style.outline,pressed?'0px':'2px')
  assert.equal(style.checked,pressed)
  assert.ok(style.fits)
  assert.ok(await button.isEnabled())
}

async function allRooms(host,guest,count){
  const ids=await host.locator('.card[data-game]').evaluateAll(cards=>cards.map(c=>c.dataset.game))
  assert.ok(new Set(ids).size>=25)
  const targets=process.env.LC_ONLY?ids.filter(id=>process.env.LC_ONLY.split(',').includes(id)):ids
  assert.ok(targets.length)
  for(const id of targets){
    console.log('Checking room',id)
    const h=await enter(host,id),g=await enter(guest,id)
    await count(0)
    await host.frameLocator('#game iframe').locator('#readyAll:enabled').waitFor()
    for(const frame of [h,g])await frame.locator('#room-page-2').scrollIntoViewIfNeeded()
    await h.locator('#room-page-2 .lc-bots [data-bot-action=add]').waitFor()
    await h.locator('.lc-start:visible').waitFor()
    const guestControls=async()=>{
      if(await guest.frameLocator('#game iframe').locator('#readyAll').isVisible())errors.push(id+' guest can see ready-all')
      const buttons=await g.locator('.lc-start:visible:not(:disabled),.lc-bots:visible').allTextContents()
      for(const label of await g.locator('.lc-start:visible:disabled').allTextContents())assert.equal(label.trim(),'Warte auf den Host',id)
      if(buttons.length)errors.push(id+' guest sees host actions: '+buttons.join(', '))
    }
    await guestControls()
    await checkReadyButton(h,false)
    await h.locator('#readyToggle').click()
    await count(1)
    await checkReadyButton(h,true)
    await checkReadyButton(g,false)
    await g.locator('#readyToggle').click()
    await count(2)
    await checkReadyButton(g,true)
    for(const frame of [h,g]){
      await frame.locator('.room-member.room-colored[data-room-ready]').first().waitFor()
      const fields=await frame.locator('.room-member.room-colored .room-name,.room-member.room-colored.room-name').evaluateAll(nodes=>
        nodes.map(n=>[n.textContent||n.value,getComputedStyle(n).color]))
      assert(fields.some(([name,color])=>name.includes('Mika')&&color==='rgb(105, 52, 237)'),id+' guest colour '+JSON.stringify(fields))
      const columns=await frame.locator('.room-settings-pane,.room-choice,.room-lobby').evaluateAll(nodes=>
        nodes.map(n=>n.getBoundingClientRect()).sort((a,b)=>a.left-b.left).map(r=>[r.left,r.right,r.top]))
      assert.equal(columns.length,3,id)
      assert(columns.every(([left,right,top],i)=>top===columns[0][2]&&right>left&&(!i||left>=columns[i-1][1]-1)),id+' desktop layout '+JSON.stringify(columns))
    }
    if(process.env.LC_RETURN_ROOMS==='1'){
      await host.bringToFront()
      await h.locator('.lc-start:enabled:not([inert])').click()
      await host.waitForSelector('#backToRoom:visible')
      if(id==='aimgott')await h.locator('body').evaluate(()=>document.exitPointerLock())
      assert.ok(await guest.locator('#backToRoom').isHidden())
      await host.click('#backToRoom')
      await host.click('#accept')
      await count(0)
      for(const frame of [h,g])await frame.locator('.lc-pre .lc-config').waitFor()
    }
    for(const page of [guest,host]){
      await page.click('#back')
      if(await page.isVisible('#accept'))await page.click('#accept')
      await page.waitForSelector('#home:visible')
    }
    const end=host.locator('[data-game='+id+'] .end')
    await end.click()
    await host.click('#accept')
    await end.waitFor({state:'hidden'})
  }
  assert.deepEqual(errors,[])
  console.log('PASS',targets.length,'game rooms, host and guest controls, key menus and full menus')
}

async function sensitivity(frame,value){
  const speed=frame.locator('#speed'),number=frame.locator('#value'),field=frame.locator('#testField')
  await speed.waitFor()
  await number.fill(value)
  await number.blur()
  assert.equal(await speed.inputValue(),value)
  assert.equal(await frame.locator('#testSpeed').textContent(),value.replace('.',','))
  await field.scrollIntoViewIfNeeded()
  // Compare rendered frames. A changed label alone should not pass this check.
  assert.ok(await field.evaluate(canvas=>{
    const before=canvas.toDataURL()
    for(let i=0;i<2;i++)canvas.dispatchEvent(new PointerEvent('pointermove',
      {pointerType:'mouse',isPrimary:true,movementX:25}))
    return canvas.clientWidth>0&&canvas.clientHeight>0&&canvas.toDataURL()!==before
  }),'crosshair must move on the practice field')
}

async function run(){
  const url=await address
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({viewport:{width:1366,height:800}})
  const guest=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  const pages=[host,guest]
  for(const page of pages){
    page.setDefaultTimeout(15000)
    page.on('pageerror',e=>errors.push(e.message))
  }
  await host.goto(url)
  await guest.goto(url.replace('127.0.0.1','localhost'))
  await guest.fill('#nick','Mika')
  await guest.fill('#guestColor','#6934ed')
  await guest.click('#saveName')
  await guest.waitForSelector('#who',{state:'hidden'})
  const count=n=>Promise.all(pages.map(page=>page.frameLocator('#game iframe').locator('#readyCount').filter({hasText:n+' / 2'}).waitFor()))
  if(process.env.LC_ALL_ROOMS==='1'||process.env.LC_RETURN_ROOMS==='1'){
    await guest.setViewportSize({width:1024,height:768})
    await allRooms(host,guest,count)
    await guest.setViewportSize({width:390,height:844})
  }
  for(const id of ['tauziehen','aimgott']){
    const h=await enter(host,id),g=await enter(guest,id)
    await count(0)
    for(const frame of [h,g])await frame.locator('#room-page-2').scrollIntoViewIfNeeded()
    await h.locator('#room-page-2 .lc-bots [data-bot-action=add]').waitFor()
    assert.ok(await guest.frameLocator('#game iframe').locator('#readyAll').isHidden())
    await checkReadyButton(g,false)
    assert.equal(await g.locator('.lc-start:visible,.lc-bots:visible').count(),0)
    if(id==='aimgott'){
      await sensitivity(h,'3.2')
      await sensitivity(g,'1.7')
      assert.equal(await h.locator('#speed').inputValue(),'3.2')
    }
    await host.bringToFront()
    await host.frameLocator('#game iframe').locator('#readyAll').click()
    await count(2)
    for(const page of pages)await page.frameLocator('#game iframe').locator('#readyToggle[aria-pressed=true]').waitFor()
    await h.locator('.lc-start:enabled:not([inert])').waitFor()
    await guest.frameLocator('#game iframe').locator('#readyToggle').click()
    await count(1)
    await checkReadyButton(g,false)
    await checkReadyButton(h,true)
    await h.locator('.lc-start:is(:disabled,[inert])').waitFor()
    assert.equal(await host.frameLocator('#game iframe').locator('#readyToggle').getAttribute('aria-pressed'),'true')
    await guest.frameLocator('#game iframe').locator('#readyToggle').click()
    await count(2)
    if(process.env.LC_INSPECT){
      for(const [index,page] of pages.entries()){
        await page.mouse.move(1,1)
        await page.screenshot({path:'shots/lobby-'+id+(index?'-guest':'-host')+'.png',animations:'disabled'})
      }
    }
    await host.bringToFront()
    assert.ok(await host.locator('#backToRoom').isHidden())
    await h.locator('.lc-start:enabled:not([inert])').click()
    for(const page of pages)await page.frameLocator('#game iframe').locator('#readyStrip').waitFor({state:'hidden'})
    if(id==='aimgott')await h.locator('body').evaluate(()=>document.exitPointerLock())
    await host.waitForSelector('#back + #backToRoom:visible')
    assert.ok(await guest.locator('#backToRoom').isHidden())
    await host.click('#backToRoom')
    await host.click('#cancel')
    await host.click('#backToRoom')
    await host.click('#accept')
    await count(0)
    for(const page of pages){
      assert.equal(new URL(page.url()).searchParams.get('spiel'),id)
      assert.ok(await page.locator('#backToRoom').isHidden())
    }
    await h.locator('#readyAll').click()
    await count(2)
    await h.locator('.lc-start:enabled:not([inert])').click()
    await host.waitForSelector('#backToRoom:visible')
    if(id==='aimgott')await h.locator('body').evaluate(()=>document.exitPointerLock())
    await host.click('#back')
    await host.click('#accept')
    await host.click('[data-game='+id+'] .end')
    await host.click('#accept')
    for(const page of pages)await page.waitForSelector('#home:visible')
    console.log('PASS',id,'host ready-all, guest withdrawal, separate start, controls and permissions')
  }
  assert.deepEqual(errors,[])
}
run().catch(e=>{console.error(e,errors);process.exitCode=1})
  .finally(async()=>{await browser?.close();server.kill()})
