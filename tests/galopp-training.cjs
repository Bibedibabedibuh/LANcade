// Real room and synthetic profiles. Freeze only the local rehearsal clock.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const path=require('node:path')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
let browser
const errors=[]
async function main(){
  const url=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('No address')),90000)
    server.once('error',reject)
    server.stderr.on('data',d=>errors.push(String(d)))
    server.stdout.on('data',d=>{
      const address=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
      if(address){clearTimeout(timer);resolve(address)}
    })
  })
  browser=await chromium.launch({channel:process.env.LANCADE_BROWSER||'chrome',headless:true})
  const host=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true})
  const guest=await browser.newPage({viewport:{width:375,height:760},hasTouch:true,
    userAgent:'Mozilla/5.0 (Linux; Android 13; wv) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36 LANcadeHandheld/1'})
  async function enter(page,en){
    const sent=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(12000)
    page.on('websocket',ws=>{
      if(ws.url().endsWith('/socket/galopp'))
        ws.on('framesent',({payload})=>sent.push(JSON.parse(payload)))
    })
    await page.addInitScript(en=>{
      localStorage.setItem('lancade.language',en?'en':'de')
      if(window===parent)return
      const now=performance.now.bind(performance)
      const raf=requestAnimationFrame.bind(window)
      performance.now=()=>window.clock??now()
      window.requestAnimationFrame=fn=>raf(time=>fn(fn.name==='render'?window.clock??time:time))
    },en)
    await page.goto(en?url.replace('127.0.0.1','localhost'):url)
    if(en){
      await page.fill('#nick','Kim')
      await page.click('#saveName')
    }
    await page.click('[data-game=galopp] .enter')
    await page.frameLocator('#game iframe').locator('.personal-controls #trainJump').waitFor()
    const frame=page.frames().find(f=>f.url().includes('/galopp/'))
    return {frame,sent}
  }
  const {frame:f,sent}=await enter(host,false)
  const {frame:g,sent:other}=await enter(guest,true)
  const advance=async (frame,t)=>frame.evaluate(async t=>{
    window.clock=t
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  },t)
  async function snap(frame,name,selector){
    if(process.env.GALOPP_SHOTS)
      await frame.locator(selector).screenshot({path:path.join(process.env.GALOPP_SHOTS,name+'.png')})
  }
  await f.locator('#musicOffset').press('ArrowLeft')
  assert.equal(await f.locator('#offsetValue').textContent(),'5 ms früher')
  assert.equal(await f.evaluate(()=>localStorage.getItem('galopp.musicOffset')),'-5')
  assert.equal(await g.locator('#musicOffset').inputValue(),'0')
  await f.locator('#musicOffset').press('ArrowRight')
  await f.locator('#listen').click()
  await f.locator('#tapPing').filter({hasText:/ms/}).waitFor()
  await f.locator('#tapAck').filter({hasText:/ms/}).waitFor()
  await host.keyboard.press('Space')
  await f.locator('#tapOffset').filter({hasText:/ms/}).waitFor()
  await f.locator('#tapAck').filter({hasText:/ms/}).waitFor()
  await snap(f,'timing','#trainingTools')
  assert.equal(await g.locator('#timingStats').isVisible(),false)
  assert.equal(sent.filter(m=>m.type==='rehearse').length,2)
  await f.locator('#timingEnabled').uncheck()
  await f.locator('#listen').click()
  assert.equal(await f.locator('#timingStats').isVisible(),false)
  assert.equal(sent.filter(m=>m.type==='rehearse').length,2)
  await f.locator('#timingEnabled').check()
  await f.locator('#trainJump').click()
  await f.locator('#jumpDialog[open]').waitFor()
  assert.equal(await f.locator('#listen').getAttribute('aria-pressed'),'false')
  sent.length=other.length=0
  let t=100000
  for(const [ms,pattern] of [[550,/Sicher.*\+8/],[380,/Perfekt.*\+15/],[160,/Risiko.*\+8.*\+6 %/],
    [641,/Zu früh/],[124,/Zu spät/],[null,/Kein Sprung/]]){
    await advance(f,t)
    await host.keyboard.press('w')
    if(ms!==null){
      await advance(f,t+2200-ms)
      if(ms===380)await snap(f,'perfect','#jumpDialog')
      await host.keyboard.press('w')
      await host.keyboard.press('w')
      assert.equal(await f.locator('#trainAction').isDisabled(),true)
    }
    await advance(f,t+2800)
    assert.match(await f.locator('#trainResult').textContent(),pattern)
    if(ms===160)await snap(f,'risk','#jumpDialog')
    t+=4000
  }
  assert.equal(await f.locator('#trainScore').textContent(),'✓ 3 / 6')
  for(const [width,height] of [[320,640],[844,390],[832,328],[1280,720],[1920,1080]]){
    await host.setViewportSize({width,height})
    await advance(f,t)
    const layout=await f.locator('#jumpDialog').evaluate(el=>{
      const rect=el.getBoundingClientRect()
      return [rect.left,innerWidth-rect.right,innerHeight-rect.bottom,
        el.clientWidth-el.scrollWidth,el.clientHeight-el.scrollHeight]
    })
    assert.ok(layout.every(n=>n>=-1),width+'px trainer overflow '+layout)
    assert.ok(await f.locator('#trainCanvas').evaluate(c=>
      c.getContext('2d').getImageData(0,0,c.width,1).data.some((v,i)=>i%4!==3&&v>0)
    ),width+'px blank track after resize')
    if(width===844||width===320)await snap(f,width===844?'landscape':'portrait','#jumpDialog')
  }
  await host.keyboard.press('Escape')
  await f.locator('#jumpDialog').waitFor({state:'hidden'})
  assert.equal(await f.evaluate(()=>document.activeElement.id),'trainJump')
  await g.locator('#trainJump').tap()
  await advance(g,t)
  await g.locator('#trainAction').tap()
  await advance(g,t+1820)
  await g.locator('#trainAction').tap()
  await advance(g,t+2800)
  assert.match(await g.locator('#trainResult').textContent(),/Perfect.*\+15 energy/)
  await snap(g,'english','#jumpDialog')
  assert.deepEqual(sent,[])
  assert.deepEqual(other,[])
  await f.locator('#course input[value=quick]').check()
  await g.locator('#jumpDialog').waitFor({state:'hidden'})
  assert.equal(await f.locator('#timingStats').isVisible(),false)
  assert.deepEqual(errors,[])
  console.log('PASS private timing, 3 jump grades, misses, double input, focus, guest, touch, course reset, DE/EN, 6 layouts')
}
main().catch(e=>{console.error(e,errors);process.exitCode=1})
  .finally(async()=>{await browser?.close();server.kill()})
