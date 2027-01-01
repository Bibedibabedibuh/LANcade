// Run with LC_PERSONAL_SHOTS=1 to capture both desktop widths and a guest.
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
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})

async function enter(page,id){
  await page.click('[data-game='+id+'] .enter')
  const frame=page.frameLocator('#game iframe')
  await frame.locator('.room-choice .room-player-title').waitFor()
  await page.waitForSelector('#roomLoad',{state:'hidden'})
  await frame.locator('#readyToggle[aria-pressed=false]').waitFor()
  return frame
}
async function run(){
 const url=await address
 browser=await chromium.launch({channel:'chrome',headless:true})
 const viewport={width:1536,height:864}
 const host=await browser.newPage({viewport}),guest=await browser.newPage({viewport})
 for(const page of [host,guest]){
   page.setDefaultTimeout(7500)
   page.on('pageerror',e=>errors.push(e.stack))
 }
 await host.goto(url)
 await host.click('#profile')
 await host.fill('#nick','Robin')
 await host.click('#saveName')
 await guest.goto(url.replace('127.0.0.1','localhost'))
 await guest.fill('#nick','Mika')
 await guest.click('#saveName')
 const games=await host.locator('.card[data-game]').evaluateAll(cs=>cs.map(c=>c.dataset.game))
 assert.equal(games.length,25)
 for(const id of games){
  if(process.env.LC_ONLY&&!process.env.LC_ONLY.split(',').includes(id))continue
  console.log('Checking',id)
  let h=await enter(host,id)
  const g=await enter(guest,id)
  await h.locator('#readyCount').filter({hasText:'0 / 2'}).waitFor()
  const editable=!['galaxy','dagebaem'].includes(id)
  for(const [role,frame] of [['host',h],['guest',g],['small',h]]){
   if(role==='small')await host.setViewportSize({width:1024,height:768})
   const pane=frame.locator('.room-choice')
   await pane.evaluate(e=>document.fonts.ready.then(()=>{e.scrollTop=0}))
   if(editable)await pane.locator('.personal-reset').waitFor()
   else assert.equal(await pane.locator('.personal-controls').count(),0)
   const result=await pane.evaluate(e=>{
     const items=[...e.querySelectorAll('[data-personal],.personal-controls .personal-card,.personal-reset')]
     const hidden=items.filter(x=>!x.closest('details:not([open])')&&(!x.offsetWidth||x.disabled)).map(x=>x.dataset.personal||x.innerText)
     const scroll=e.querySelector('.room-personal-body')
     const reset=e.querySelector('.personal-reset')
     const actions=document.querySelector('.room-actions button:not([hidden])')
     if(reset&&actions?.offsetWidth&&innerWidth>=960&&innerHeight>=520&&
       Math.abs(reset.getBoundingClientRect().bottom-actions.getBoundingClientRect().bottom)>1)hidden.push('reset alignment')
     return {overflow:Math.max(scroll.scrollWidth-scroll.clientWidth,e.scrollWidth-e.clientWidth),hidden,empty:!e.querySelector('button,select,input,canvas')}
   })
   if(result.overflow>1||result.hidden.length||result.empty)errors.push([id,role,result])
   if(process.env.LC_PERSONAL_SHOTS)await (role==='guest'?guest:host).mouse.move(0,0)
   if(process.env.LC_PERSONAL_SHOTS)await pane.screenshot({path:'shots/personal-new/'+id+'-'+role+'.png'})
  }
  await host.setViewportSize(viewport)
  if(editable){
    const initial=await h.locator('body').evaluate(()=>({...window.lcPersonal}))
    assert.ok(Object.keys(initial).length,id+' no values')
    if(id==='bugbusters'){
      const track=h.locator('#track')
      assert.equal(await track.inputValue(),'random')
      await track.selectOption('chill')
      assert.equal(await h.locator('#nowPlaying').textContent(),'Chill')
      assert.equal(await g.locator('#track').inputValue(),'random')
      await g.locator('#track').selectOption('fever')
      assert.equal(await g.locator('#nowPlaying').textContent(),'Fever')
      assert.equal(await track.inputValue(),'chill')
      await h.locator('.personal-reset').click()
      assert.equal(await track.inputValue(),'random')
      assert.equal(await g.locator('#track').inputValue(),'fever')
      await track.selectOption('chill')
    }
    if(id==='brickstorm'){
      const fx=h.locator('[data-personal=fxMode]')
      assert.deepEqual(await fx.locator('option').allTextContents(),['Normal','Overdrive'])
      assert.equal(initial.fxMode,0)
      const preview=h.locator('canvas.personal-preview')
      const normal=await preview.evaluate(c=>c.toDataURL())
      await fx.selectOption('1')
      assert.notEqual(await preview.evaluate(c=>c.toDataURL()),normal,'preview reflects the selected effects')
      assert.equal(await h.locator('body').evaluate(()=>window.lcPersonal.fxMode),1)
      assert.equal(await g.locator('[data-personal=fxMode]').inputValue(),'0')
      const designs=h.locator('[data-personal=blockStyle]')
      assert.deepEqual(await designs.locator('option').allTextContents(),['Classic','Prisma','Patchwork','Kobolde','Fruchtgummi','Pop-Art'])
      assert.equal(initial.blockStyle,0)
      const previews=new Set()
      for(let style=0;style<6;style++){
        await designs.selectOption(String(style))
        previews.add(await preview.evaluate(c=>c.toDataURL()))
      }
      assert.equal(previews.size,6,'BRICKSTORM shows each design in its preview')
      await h.locator('.personal-reset').click()
      assert.equal(await fx.inputValue(),'0')
      assert.equal(await designs.inputValue(),'0')
    }
    if(id==='panic'){
      const track=h.locator('#track')
      assert.equal(await track.inputValue(),'random')
      await track.selectOption('gargantua-blargg-s-stage')
      assert.equal(await h.locator('#nowPlaying').textContent(),"Gargantua Blargg's Stage")
      assert.equal(await g.locator('#track').inputValue(),'random')
      await g.locator('#track').selectOption('yoshi-s-stage')
      assert.equal(await track.inputValue(),'gargantua-blargg-s-stage')
      await h.locator('.personal-reset').click()
      assert.equal(await track.inputValue(),'random')
      assert.equal(await g.locator('#track').inputValue(),'yoshi-s-stage')
      for(const frame of [h,g])assert.equal(await frame.locator('[data-personal=symbols]').count(),0)
      const preview=h.locator('canvas.personal-preview')
      const pixels=()=>preview.evaluate(c=>c.toDataURL())
      const baseline=await pixels()
      const expected=await preview.evaluate(async c=>{
        const {drawPreview}=await import('/panic/render.js')
        const sample=c.cloneNode()
        // A saved preference from older profiles must no longer add glyphs.
        drawPreview(sample,{...window.lcPersonal,symbols:true})
        return sample.toDataURL()
      })
      assert.equal(baseline===expected,true,'Panel Panic preview must use the game artwork')
      const designs=h.locator('[data-personal=block]')
      const previews=new Set([baseline])
      assert.equal(await designs.locator('option').count(),6)
      assert.equal(await designs.locator('option[value="5"]').textContent(),'Super Mario World')
      for(let style=1;style<=5;style++){
        await designs.selectOption(String(style))
        previews.add(await pixels())
      }
      assert.equal(previews.size,6,'Each Panel Panic design needs its own preview')
      await h.locator('.personal-reset').click()
      assert.ok(await pixels()===baseline,'Reset to Classic')
      for(const key of ['cursor','grid']){
        const field=h.locator('[data-personal='+key+']')
        await field.selectOption('2')
        assert.ok(await pixels()!==baseline,'Preview must reflect '+key)
        await h.locator('.personal-reset').click()
        assert.ok(await pixels()===baseline,'Preview reset after '+key)
      }
      await track.selectOption('raphael-the-raven')
    }
    const gallery=h.locator('.personal-gallery')
    if(await gallery.count())await gallery.locator(':scope > summary').click()
    if(id==='jumpprix'){
      const free=h.locator('.room-choice #cast button:enabled[aria-pressed=false]').first()
      const name=await free.innerText()
      await free.click()
      await gallery.locator('summary b').filter({hasText:name.trim()}).waitFor()
      assert.equal(await gallery.evaluate(el=>el.open),false)
      assert.equal(await h.locator('#room-page-help #cast').count(),0)
    }
    if(id==='galopp'){
      const cards=h.locator('.personal-gallery>.personal-cards .personal-card')
      const names=["Adriana Chechik","Dillion Harper","Elsa Jean","Emily Willis","Janice Griffith","Jenna Haze","Lana Rhoades","Madison Ivy","Mia Khalifa","Nicole Aniston","Riley Reid","Sasha Grey"]
      assert.deepEqual(await cards.evaluateAll(buttons=>buttons.slice(1).map(b=>b.lastElementChild.textContent)),names)
      const images=await cards.locator('i.personal-icon').evaluateAll(nodes=>Promise.all(nodes.map(async node=>{
        const url=getComputedStyle(node).backgroundImage.match(/^url\("(.+)"\)$/)?.[1]
        const img=new Image()
        img.src=url
        await img.decode()
        return img.src
      })))
      assert.equal(new Set(images).size,12)
      const fold=h.locator('.personal-more')
      await fold.locator('summary').click()
      await fold.getByText('Albert Einstein').click()
      await g.locator('#riders').getByText(/Einstein/).waitFor()
      await gallery.locator(':scope > summary').click()
      await fold.locator('summary').click()
      for(const name of names){
        if(!await cards.first().isVisible())await gallery.locator(':scope > summary').click()
        await cards.getByText(name,{exact:true}).click()
        await g.locator('#riders').getByText(name,{exact:false}).waitFor()
      }
      if(!await cards.first().isVisible())await gallery.locator(':scope > summary').click()
      await cards.getByText('Riley Reid').click()
      await g.locator('#riders').getByText(/Riley Reid/).waitFor()
      await g.locator('#riders .race-portrait[style*="riley-reid.webp"]').waitFor()
      if(process.env.LC_PERSONAL_SHOTS){
        await host.mouse.move(0,0)
        await h.locator('.room-choice').evaluate(e=>{e.scrollTop=0})
        await h.locator('.room-choice').screenshot({path:'shots/galopp-stilwahl/Auswahl.png'})
      }
    }
    if(id==='kickring'){
      const portraits=await h.locator('.personal-card i.personal-icon').evaluateAll(nodes=>Promise.all(nodes.map(async node=>{
        const url=getComputedStyle(node).backgroundImage.match(/^url\("(.+)"\)$/)?.[1]
        if(!url)throw Error('Missing portrait URL')
        const image=new Image()
        image.src=url
        await image.decode()
        const canvas=document.createElement('canvas')
        canvas.width=canvas.height=64
        const ctx=canvas.getContext('2d')
        ctx.drawImage(image,0,0,64,64)
        const alpha=ctx.getImageData(0,0,64,64).data.filter((_,i)=>i%4===3)
        if(alpha.filter(a=>a<5).length<400||alpha.filter(a=>a>250).length<900)
          throw Error('Expected transparent anime portrait '+url)
        return url
      })))
      assert.equal(new Set(portraits).size,12)
      await h.locator('.personal-card').nth(1).click()
      await g.locator('#roster .ace[title="Tsubasa Ozora"]').waitFor()
    }
    const checks=await h.locator('.personal-controls').evaluate(box=>{
      const errors=[]
      for(const field of box.querySelectorAll('[data-personal]')){
        const k=field.dataset.personal,before=window.lcPersonal[k]
        if(field.type==='checkbox')field.click()
        else if(field.type==='range'){
          field.value=+field.max===before?field.min:field.max
          field.dispatchEvent(new Event('input',{bubbles:true}))
        }else{
          field.selectedIndex=(field.selectedIndex+1)%field.options.length
          field.dispatchEvent(new Event('change',{bubbles:true}))
        }
        if(window.lcPersonal[k]===before)errors.push(k)
      }
      if(!box.querySelector('.personal-more'))box.querySelector('.personal-card:last-child')?.click()
      return errors
    })
    if(checks.length)errors.push([id,checks])
    const original=await g.locator('body').evaluate(()=>({...window.lcPersonal}))
    assert.deepEqual(original,initial,id+' guest values')
    if(!process.env.LC_TEST_PLAY&&['galopp','kickring','hoehenrausch','brickstorm','bugbusters','panic'].includes(id)){
      const saved=await h.locator('body').evaluate(()=>({...window.lcPersonal}))
      await host.click('#back')
      if(await host.isVisible('#accept'))await host.click('#accept')
      await host.waitForSelector('#home:visible')
      h=await enter(host,id)
      assert.deepEqual(await h.locator('body').evaluate(()=>window.lcPersonal),saved,id+' after reopening')
      if(id==='panic'){
        assert.equal(await h.locator('#track').inputValue(),'raphael-the-raven')
        assert.equal(await h.locator('#nowPlaying').textContent(),'Raphael the Raven')
      }
      if(id==='bugbusters'){
        assert.equal(await h.locator('#track').inputValue(),'chill')
        assert.equal(await h.locator('#nowPlaying').textContent(),'Chill')
      }
    }
    if(!process.env.LC_TEST_PLAY)await h.locator('.personal-reset').click()
    if(!process.env.LC_TEST_PLAY)assert.deepEqual(await h.locator('body').evaluate(()=>window.lcPersonal),initial,id+' reset')
  }
  if(process.env.LC_TEST_PLAY){
   await host.bringToFront()
   await h.locator('#readyAll').click()
   await h.locator('.lc-start:enabled:not([inert])').click()
   await h.locator('#readyStrip').waitFor({state:'hidden'})
   await host.waitForTimeout(3400)
   if(id==='galopp')await h.locator('.race-badge:visible').getByText('Riley Reid').waitFor()
   await h.locator('body').evaluate(()=>document.exitPointerLock())
   if(errors.length)throw Error(id+' game errors')
  }
  for(const page of process.env.LC_TEST_PLAY?[host]:[guest,host]){
   await page.click('#back')
   if(await page.isVisible('#accept'))await page.click('#accept')
   await page.waitForSelector('#home:visible')
  }
  const end=host.locator('[data-game='+id+'] .end')
  if(await end.isVisible()){
    await end.click()
    await host.click('#accept')
  }
  await guest.waitForSelector('#home:visible')
  await end.waitFor({state:'hidden'})
 }
 assert.deepEqual(errors,[])
 console.log('PASS personal choices, guest isolation, layout and '+(process.env.LC_TEST_PLAY?'round starts':'reset'))
}
run().catch(e=>{console.error(e.message.slice(0,400),errors.slice(0,3));process.exitCode=1})
 .finally(async()=>{await browser?.close();server.kill()})
