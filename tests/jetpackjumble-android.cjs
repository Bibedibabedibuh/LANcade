// The native shell uses a 1280 CSS pixel viewport, even on smaller displays.
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const {test}=require('node:test')
const assert=require('node:assert/strict')
const path=require('node:path')

test('Jetpack Jumble handheld settings show 12 pilots and separate touch rows',async t=>{
  const exe=process.env.LANCADE_TEST_EXE
  const server=spawn(exe||process.execPath,exe?['--test']:[path.resolve(__dirname,'../app/server.mjs'),'--test'],
    {windowsHide:true,stdio:['ignore','pipe','inherit']})
  t.after(()=>server.kill())
  const url=await new Promise((resolve,reject)=>{
    server.once('error',reject)
    server.once('exit',code=>reject(Error('Server exit '+code)))
    server.stdout.on('data',data=>{
      const match=String(data).match(/http:\/\/127\.0\.0\.1:\d+\//)
      if(match)resolve(match[0])
    })
  })
  const browser=await chromium.launch({channel:'chrome',headless:true})
  t.after(()=>browser.close())
  for(const legacy of [true,false]){
    await t.test(legacy?'without nested CSS rules':'current WebView layout',async t=>{
      const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:960,height:540},
        deviceScaleFactor:2,userAgent:'Mozilla/5.0 (Linux; Android 13; wv) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36 LANcadeHandheld/1'})
      t.after(()=>page.close())
      page.setDefaultTimeout(10000)
      // A user-agent override alone doesn't change the browser's CSS parser.
      if(legacy)await page.route('**/room-menu.css*',async route=>{
        const response=await route.fetch()
        const body=(await response.text()).replaceAll('&',':not(*)')
        await route.fulfill({response,body})
      })
      await page.goto(url)
      await page.tap('[data-game=jetpackjumble] .enter')
      const pane=page.frameLocator('#game iframe').locator('.room-choice')
      const gallery=pane.locator('.personal-gallery')
      await gallery.waitFor()
      await page.waitForSelector('#roomLoad',{state:'hidden'})
      await gallery.locator('summary').tap()
      const pilots=gallery.locator('.personal-card i.personal-icon')
      assert.equal(await pilots.count(),12)
      const positions=await pilots.evaluateAll(async icons=>{
        const atlas=new Image()
        atlas.src='sprites.png'
        await atlas.decode()
        return icons.map(el=>{
          const style=getComputedStyle(el)
          const b=el.getBoundingClientRect()
          if(b.width<40||Math.abs(b.width-b.height)>1||!style.backgroundImage.includes(atlas.src))return null
          return style.backgroundPosition
        })
      })
      assert.ok(!positions.includes(null),'all pilots have a visible square sprite')
      assert.equal(new Set(positions).size,12)
      await pilots.last().tap()
      const selected=gallery.locator('summary i.personal-icon')
      assert.equal(await selected.evaluate(el=>getComputedStyle(el).backgroundPosition),positions[11])
      const boxes=pane.locator('.personal-field input[type=checkbox]')
      assert.equal(await boxes.count(),3)
      for(const viewport of [{width:960,height:540},{width:390,height:844}]){
        await page.setViewportSize(viewport)
        await boxes.last().scrollIntoViewIfNeeded()
        const rows=await boxes.evaluateAll(els=>els.map(el=>{
          const {x,y,width,height}=el.closest('label').getBoundingClientRect()
          return {x,y,width,height,box:el.getBoundingClientRect().x}
        }))
        assert.ok(rows.every((r,i)=>r.height>=38&&r.width===rows[0].width&&r.box===rows[0].box&&
          (!i||r.y>=rows[i-1].y+rows[i-1].height)),JSON.stringify(rows))
        assert.ok(await pane.locator('.room-personal-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
        assert.ok(await pane.locator('input[data-personal=opacity]').evaluate(el=>
          el.offsetWidth>=el.parentNode.clientWidth-2&&el.getBoundingClientRect().top>=el.nextElementSibling.getBoundingClientRect().bottom-1))
        assert.ok((await selected.boundingBox()).width>=40)
      }
      for(const box of await boxes.all()){
        const before=await box.isChecked()
        await box.locator('..').tap()
        assert.equal(await box.isChecked(),!before)
      }
      await pane.locator('.personal-reset').tap()
      assert.deepEqual(await boxes.evaluateAll(els=>els.map(e=>e.checked)),[true,false,false])
      assert.equal(await gallery.locator('.personal-card').first().getAttribute('aria-pressed'),'true')
    })
  }
})
