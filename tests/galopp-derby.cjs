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
  const host=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true,
    userAgent:'Mozilla/5.0 (Linux; Android 13; wv) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36 LANcadeHandheld/1'})
  const guest=await browser.newPage({viewport:{width:375,height:720},hasTouch:true})
  for(const page of [host,guest]){
    await page.addInitScript(en=>{
      localStorage.setItem('lancade.language',en?'en':'de')
      localStorage.setItem('lancade.round.galopp',JSON.stringify({course:'party'}))
    },page===guest)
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
  await g.locator('#course:disabled').waitFor()
  const ids=['classic','quick','rails','long']
  const {getCourse}=await import('../app/public/galopp/courses.js')
  async function checkPreview(id){
    const course=getCourse(id)
    for(const [lang,frame] of [h,g].entries()){
      await frame.locator('#courseMap[data-course="'+id+'"]').waitFor()
      assert.deepEqual(await frame.locator('#course input:checked').evaluateAll(nodes=>nodes.map(el=>el.value)),[id])
      assert.equal(await frame.locator('#courseHint').innerText(),course.tips[lang])
      assert.equal(await frame.locator('#courseMap i').count(),course.hurdles.length)
      assert.equal(await frame.locator('#event').innerText(),course.hurdles.length+(lang?' hurdles':' Hürden'))
    }
  }
  for(const [lang,frame] of [h,g].entries()){
    assert.deepEqual(await frame.locator('#course input').evaluateAll(nodes=>nodes.map(el=>el.value)),ids)
    for(const id of ids){
      const course=getCourse(id)
      const card=frame.locator('#courseCards label:has(input[value='+id+'])')
      assert.equal(await card.locator('input').isDisabled(),frame===g)
      assert.equal(await card.locator('strong').innerText(),course.names[lang])
      assert.equal(await card.locator('span').innerText(),course.length+' m · '+60000/course.interval+' BPM')
      const image=card.locator('img')
      await image.waitFor()
      await image.evaluate(img=>img.decode())
      assert.ok((await image.getAttribute('src')).endsWith('/neon/'+course.scene+'.png'))
      assert.equal(await image.getAttribute('alt'),course.landscape[lang])
    }
    assert.ok(await frame.locator('#courseCards').evaluate(el=>{
      const rects=[...el.querySelectorAll('img')].map(img=>img.getBoundingClientRect())
      return el.scrollWidth<=el.clientWidth+1&&rects.every((a,i)=>a.width>90&&a.height>60&&
        rects.slice(i+1).every(b=>a.right<=b.left||a.bottom<=b.top))
    }))
  }
  await checkPreview('classic')
  await h.locator('.room-actions button').getByText('Letzte Runde',{exact:true}).click()
  await checkPreview('long')
  await h.locator('.room-actions button').getByText('Standard',{exact:true}).click()
  await checkPreview('classic')
  await h.locator('#course input[value=long]').tap()
  await checkPreview('long')
  await h.locator('#course input[value=rails]').click()
  await checkPreview('rails')
  await h.locator('#course input[value=rails]').press('ArrowLeft')
  await checkPreview('quick')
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
  // Galopp grants honours only. The common podium goes straight to the result.
  await h.locator('#results[data-stage="2"]').waitFor()
  await h.locator('#again').waitFor()
  assert.equal(await h.locator('#ranks .first').count(),2)
  await readyAll(browser)
  await h.locator('#again').click()
  await g.locator('#count:visible').waitFor()
  assert.match(await h.locator('#metres').textContent(),/600 m/)
  assert.deepEqual(errors,[])
  console.log('PASS 4 previews DE/EN, legacy selection, host settings, sprint, photo, shared win, ceremony, rematch')
}
test().catch(error=>{console.error(error,errors);process.exitCode=1})
  .finally(async()=>{await browser?.close();server.kill()})
