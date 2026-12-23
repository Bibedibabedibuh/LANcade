// Playwright + Chrome. Use the loopback test server or pass a packaged LANcade.exe.
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const assert=require('node:assert/strict')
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

const noOptions=new Set(['galopp','tauziehen','motocross'])
async function enter(page,id){
  await page.click('[data-game='+id+'] .enter')
  const frame=page.frameLocator('#game iframe')
  await frame.locator('.lc-guide').waitFor()
  await page.waitForSelector('#roomLoad',{state:'hidden'})
  await page.waitForSelector('#readyToggle')
  const panel=frame.locator('.lc-options')
  if(noOptions.has(id)){
    assert.ok(await panel.isHidden(),id+' needs no empty settings section')
    return frame
  }
  const rows=panel.locator('div.option')
  await panel.locator('summary').click()
  await rows.first().waitFor()
  if(id==='brickstorm'){
    // The eight event settings are shown only when chaos mode is enabled.
    const chaos=panel.locator('select[aria-label="Chaosmodus"]')
    await chaos.waitFor()
    assert.equal(await panel.locator('.option[hidden]').count(),8)
    await chaos.selectOption({label:'An'})
    await panel.locator('input[aria-label="Blitzduell"]').waitFor()
  }
  const missing=await rows.evaluateAll(nodes=>nodes.flatMap((row,i)=>{
    for(const tag of ['strong','small']){
      const el=row.querySelector(tag)
      if(!el?.getClientRects().length||!el.textContent.trim())return [i+' missing '+tag]
    }
    return []
  }))
  assert.deepEqual(missing,[],id+' needs a visible label and explanation for each option')
  return frame
}

async function kickring(host,guest,h,firstFrame){
  const g=await enter(guest,'kickring')
  await host.locator('#readyCount').filter({hasText:'0 / 2'}).waitFor()
  await host.bringToFront()
  for(const [name,group,text,value] of [
    ['Spielzeit','minutes','3 Min.',180],
    ['Bälle','ballCount','3',3]
  ]){
    const row='.lc-options div.option:has(strong:text-is("'+name+'"))'
    const select=h.locator(row+' select')
    await select.selectOption({label:text})
    for(const frame of [h,g]){
      await frame.locator('#'+group+' .active[data-value="'+value+'"]').waitFor({state:'attached'})
    }
    const readout=g.locator(row)
    await readout.getByText(text,{exact:true}).waitFor()
    assert.equal(await readout.locator('select:enabled,button:enabled,input:enabled').count(),0,name)
  }
  if(process.env.LC_INSPECT){
    for(const [role,page] of [['host',host],['guest',guest]]){
      await page.mouse.move(1,1)
      await page.screenshot({path:'shots/kick-options-'+role+'.png',animations:'disabled'})
    }
  }
  if(process.env.LC_AUTO){
    await host.waitForSelector('#autoTimer:visible',{timeout:40000})
    await host.click('#roomOptions')
    await h.locator('#help').evaluate(el=>el.click())
    await h.locator('#modal[open]').waitFor()
    await host.waitForSelector('#readyStrip',{state:'hidden',timeout:37000})
    await h.locator('#modal[open]').waitFor({state:'hidden'})
  }else{
    await host.click('#readyAll')
    await h.locator('.lc-start:enabled:not([inert])').click()
  }
  for(const page of [host,guest]){
    // On touch screens the desktop sidebar stays hidden during play.
    await page.frameLocator('#game iframe').locator('body.playing #hud:not([hidden])').waitFor({state:'attached'})
    // Only the running match carries ball positions, not the setup preview.
    const match=firstFrame.get(page)
    assert.ok(match,'missing Kickring match frame')
    assert.equal(match.sec,180)
    assert.equal(match.ballCount,3)
    assert.equal(match.balls.length,3)
    assert.equal(match.time,180)
  }
  console.log('PASS Kickring live guest values, native controls and three-minute match with three balls')
}

async function run(){
  const url=await address
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({viewport:{width:1366,height:800}})
  const guest=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  const firstFrame=new Map()
  for(const page of [host,guest]){
    page.setDefaultTimeout(15000)
    page.on('pageerror',err=>errors.push(err.message))
    page.on('websocket',ws=>{
      if(ws.url().endsWith('/socket/kickring'))ws.on('framereceived',({payload})=>{
        if(firstFrame.has(page))return
        const frame=JSON.parse(payload)
        if(frame.balls)firstFrame.set(page,frame)
      })
    })
  }
  await host.goto(url)
  await host.waitForSelector('#profile')
  await guest.goto(url.replace('127.0.0.1','localhost'))
  await guest.fill('#nick','Mika')
  await guest.tap('#saveName')
  await guest.waitForSelector('#who',{state:'hidden'})
  const ids=await host.locator('.card[data-game]').evaluateAll(cards=>cards.map(c=>c.dataset.game))
  assert.ok(ids.includes('kickring'))
  for(const id of noOptions)assert.ok(ids.includes(id))
  assert.equal(new Set(ids).size-noOptions.size,18)
  for(const id of ['kickring',...ids.filter(id=>id!=='kickring')]){
    console.log('Checking options in',id)
    const frame=await enter(host,id)
    if(process.env.LC_INSPECT&&!noOptions.has(id))console.log(id,await frame.locator('.lc-options summary span').innerText())
    if(id==='kickring')await kickring(host,guest,frame,firstFrame)
    if(id==='castle'){
      const settings=frame.locator('.lc-options .option select')
      await settings.first().waitFor()
      const before=await settings.count()
      assert.ok(before>10)
      await frame.locator('.lc-bots [data-bot-action=add]').click()
      await frame.locator('#players').filter({hasText:'2/12'}).waitFor({state:'attached'})
      await host.click('#roomOptions')
      await frame.locator('#players').click()
      await host.click('#roomOptions')
      await frame.locator('.lc-options summary').click()
      await settings.first().waitFor()
      assert.equal(await settings.count(),before,'Castle options survive bot and roster changes')
    }
    await host.click('#back')
    if(await host.isVisible('#accept'))await host.click('#accept')
    const end=host.locator('[data-game='+id+'] .end')
    await end.click()
    await host.click('#accept')
    await end.waitFor({state:'hidden'})
  }
  assert.deepEqual(errors,[])
  console.log('PASS 18 rooms with option descriptions and 3 without special rules')
}
run().catch(e=>{console.error(e,errors);process.exitCode=1})
  .finally(async()=>{await browser?.close();server.kill()})
