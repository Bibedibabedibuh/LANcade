// Play a complete race in Chrome against the real server or a packaged LANcade.exe.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {spawn}=require('node:child_process')
const readyAll=require('./ready-all.cjs')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
  {cwd:path.resolve(__dirname,'..'),windowsHide:true})
const errors=[],browsers=[]
const address=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),20000)
  server.on('error',reject)
  server.stderr.on('data',d=>errors.push(String(d)))
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
async function join(url,mobile=false){
  // Two independently focused devices must be able to hold gas together.
  const browser=await chromium.launch({channel:'chrome',headless:true})
  browsers.push(browser)
  const page=await browser.newPage(mobile?{hasTouch:true,isMobile:true,viewport:{width:390,height:844}}:
    {viewport:{width:1366,height:840}})
  page.setDefaultTimeout(15000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  await page.goto(mobile?url.replace('127.0.0.1','localhost'):url)
  if(mobile){
    await page.click('#who .language')
    await page.fill('#nick','Mika')
    await page.click('#saveName')
    await page.waitForSelector('#who',{state:'hidden'})
  }
  await page.click('[data-game=motocross] .enter')
  await page.frameLocator('#game iframe').locator('#readyToggle').waitFor()
  await page.waitForSelector('#roomLoad',{state:'hidden'})
  return page
}
async function run(){
  const url=await address
  const host=await join(url),phone=await join(url,true)
  const h=host.frames()[1],m=phone.frames()[1]
  assert(await m.isDisabled('#raceMode'))
  assert(await m.isDisabled('#trackDesign'))
  // Compare colours with a tolerance for differences in browser antialiasing.
  const preview=frame=>frame.locator('#landscape').evaluate(canvas=>{
    const sample=document.createElement('canvas')
    sample.width=36;sample.height=10
    const ctx=sample.getContext('2d')
    ctx.drawImage(canvas,0,0,36,10)
    return [...ctx.getImageData(0,0,36,10).data]
  })
  const matches=(a,b)=>a.reduce((sum,c,i)=>sum+Math.abs(c-b[i]),0)/a.length<4
  const previews=new Map()
  for(const design of ['alpine','canyon','forest','city','desert','random']){
    await h.selectOption('#trackDesign',design)
    await m.waitForFunction(d=>document.querySelector('#trackDesign').value===d,design)
    const pixels=await preview(m)
    for(const [id,other] of previews)assert(!matches(pixels,other),design+' looks like '+id)
    previews.set(design,pixels)
  }
  assert.equal(previews.size,6)
  const randomPreview=previews.get('random')
  previews.delete('random')
  assert.equal(await h.locator('#trackDesign option:checked').textContent(),'Zufällig')
  assert.equal(await m.locator('#trackDesign option:checked').textContent(),'Random')
  if(process.env.LC_INSPECT)await host.screenshot({path:'shots/motocross-options.png'})
  for(const mode of ['freestyle','elimination','sudden','classic']){
    await h.selectOption('#raceMode',mode)
    await m.waitForFunction(mode=>document.querySelector('#raceMode').value===mode,mode)
    const hint={classic:'Wer zuerst',freestyle:'90 Sekunden',elimination:'markierte Flagge',sudden:'erste Sturz'}
    // The shared room menu keeps the current objective on the help tab.
    await h.locator('#room-page-help #objective').filter({hasText:hint[mode]}).waitFor({state:'attached'})
  }
  for(const frame of [h,m])await frame.locator('.room-lobby #roster').waitFor()
  await h.locator('.room-lobby-count').filter({hasText:'2/12'}).waitFor()
  assert(await h.isDisabled('#start'))
  assert(await m.isHidden('#bots'))
  assert.equal(await phone.frameLocator('#game iframe').locator('#readyToggle').textContent(),'Ready')
  await h.selectOption('#level','2')
  await h.click('[data-bot-action=add]')
  await h.locator('.room-lobby-count').filter({hasText:'3/12'}).waitFor()
  await m.locator('#roster .seat').filter({hasText:'Bot 1'}).waitFor()
  assert.equal(await h.inputValue('#roster select'),'2')
  await h.locator('.room-tabs .room-player-keys').click()
  const gas=host.locator('#keyRows [data-action="gas"] [data-slot="0"]')
  await gas.click()
  await host.keyboard.press('KeyV')
  await gas.filter({hasText:'V'}).waitFor()
  await host.keyboard.press('Escape')
  await readyAll(host,phone)
  assert.equal(await host.frameLocator('#game iframe').locator('#readyCount').textContent(),'2 / 2')
  await h.click('#start')
  await h.waitForSelector('#play:visible')
  await m.waitForSelector('#play:visible')
  const selected=await preview(m)
  const choice=[...previews].find(([,pixels])=>matches(selected,pixels))
  assert(choice,'Race should show one of the five landscapes')
  assert(matches(selected,await preview(h)),'Host and guest should see the same scenery')
  console.log('Shared random scenery',choice[0])
  assert.equal(await m.locator('#touch').count(),0)
  await phone.focus('#game iframe')
  await phone.keyboard.down('KeyW')
  await host.focus('#game iframe')
  await host.keyboard.down('KeyV')
  const progress=f=>f.waitForFunction(()=>parseFloat(document.querySelector('#distance').style.width)>1)
  await Promise.all([progress(h),progress(m)])
  console.log('Both riders moving on keyboard')
  await host.keyboard.press('Tab')
  await h.waitForSelector('#board:visible')
  assert.equal(await h.locator('#rows .line').count(),3)
  await host.keyboard.press('Tab')
  await h.waitForSelector('#board',{state:'hidden'})
  if(process.env.LC_INSPECT){
    await host.screenshot({path:'shots/motocross-race.png'})
    await phone.screenshot({path:'shots/motocross-phone.png'})
  }
  await Promise.all([h,m].map(frame=>frame.waitForSelector('#results:visible',{timeout:115000})))
  await host.keyboard.up('KeyV')
  await phone.keyboard.up('KeyW')
  if(await h.isVisible('#skipReport'))await h.click('#skipReport')
  await h.waitForSelector('#finishReport:visible, #again:visible')
  if(await h.isVisible('#finishReport'))await h.click('#finishReport')
  await h.waitForSelector('#again:visible',{timeout:20000})
  await h.click('#details')
  await h.waitForSelector('#statistics[open] tbody')
  const rows=await h.locator('#statistics tbody tr').evaluateAll(trs=>trs.map(tr=>[...tr.cells].map(c=>c.textContent.trim())))
  console.log('Full race results',rows)
  assert.equal(rows.length,3)
  assert(rows.some(row=>row[1]==='Mika'))
  assert(rows.some(row=>row[1]==='Bot 1'))
  for(const [,name,elapsed,flips,crashes,value,bonus,total] of rows){
    const points=Number(value.replaceAll('.',''))
    const time=s=>parseFloat(s.replace(',','.'))
    assert(time(elapsed)>45&&time(elapsed)<90,name+' missed the finish: '+elapsed)
    assert.equal(+crashes,0)
    assert.ok(points>=100*flips)
    if(name==='Bot 1')assert(+flips>0)
    assert.equal(points+Number(bonus.replaceAll('.','')),Number(total.replaceAll('.','')))
  }
  await h.click('#statistics button')
  await h.click('#again')
  await host.frameLocator('#game iframe').locator('#readyToggle[aria-pressed=false]').waitFor()
  await phone.frameLocator('#game iframe').locator('#readyToggle[aria-pressed=false]').waitFor()
  await h.waitForSelector('#start:disabled')
  await m.waitForSelector('#roster:visible')
  assert.equal(await m.inputValue('#trackDesign'),'random')
  assert(matches(await preview(m),randomPreview))
  assert.equal(await h.locator('#roster .seat').count(),3)
  assert.deepEqual(errors.slice(0,3),[])
  console.log('PASS Mini Motocross, keyboard remap, phone, bot, ceremony, standings and rematch')
}
run().catch(e=>{console.error(e,errors.slice(0,3));process.exitCode=1})
  .finally(async()=>{await Promise.all(browsers.map(browser=>browser.close()));server.kill()})
