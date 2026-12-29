const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const assert=require('node:assert/strict')
const path=require('node:path')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const errors=[]
let browser
async function run(){
 const url=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),30000)
  server.stdout.on('data',d=>{
   const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
   if(url){clearTimeout(timer);resolve(url)}
  })
 })
 browser=await chromium.launch({channel:'chrome',headless:true})
 const host=await browser.newPage({viewport:{width:1366,height:768}})
 host.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
 host.setDefaultTimeout(6000)
 await host.goto(url)
 const guest=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 guest.setDefaultTimeout(7500)
 guest.on('pageerror',e=>errors.push(e.message))
 await guest.goto(url.replace('127.0.0.1','localhost'))
 await guest.fill('#nick','Mika')
 await guest.click('#saveName')
 await guest.waitForSelector('#who',{state:'hidden'})
 for(const id of ['castle','galaxy','kart95']){
  console.log(id)
  await host.click('[data-game='+id+'] .enter')
  const h=host.frameLocator('#game iframe')
  await h.locator('.room-tabs:visible').waitFor()
  await host.waitForSelector('#roomLoad',{state:'hidden'})
  await host.waitForTimeout(350)
  await host.screenshot({path:'shots/menu-'+id+'.png'})
  await host.bringToFront()
  await h.locator('.room-tab').first().focus()
  await h.locator('body').evaluate(async el=>{
    const pad={connected:true,mapping:'standard',buttons:Array.from({length:18},()=>({pressed:false})),axes:[0,0,0,0]}
    const layout=parent.PARTY.keys.padLayout(el.dataset.ui+'Menu')
    const frames=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]})
    try{
      await frames()
      for(const action of ['down','confirm']){
        const code=layout[action].find(k=>k<pad.buttons.length)
        pad.buttons[code].pressed=true
        await frames()
        pad.buttons[code].pressed=false
        await frames()
      }
    }finally{delete navigator.getGamepads}
  })
  await h.locator(id==='galaxy'?'#room-page-help:visible':'#room-page-1:visible').waitFor()
  await h.locator('.room-tab').first().click()
  await guest.click('[data-game='+id+'] .enter')
  const g=guest.frameLocator('#game iframe')
  await g.locator('.room-tabs:visible').waitFor()
  await guest.waitForSelector('#roomLoad',{state:'hidden'})
  await h.locator('.room-tab').getByText('Hilfe',{exact:true}).click()
  await h.locator('.room-help').waitFor()
  await h.locator('.room-tab').first().click()
  const [selector,value,initial]={
    castle:['[data-key=waves]','10',String((await import('../app/public/castle/rules.js')).defaults.waves)],
    galaxy:['#settings select[aria-label="Spielzeit"]','12','5'],
    kart95:['#laps','5','3']
  }[id]
  await h.locator(selector).selectOption(value)
  await g.locator(selector+' option:checked[value="'+value+'"]').waitFor({state:'attached'})
  assert.ok(await g.locator(selector).isDisabled())
  await h.locator('.room-actions button').last().click()
  await g.locator(selector+' option:checked[value="'+initial+'"]').waitFor({state:'attached'})
  assert.ok(await h.locator('.lc-bots').isVisible())
  if(id==='castle'){
   assert.equal(await h.locator('.room-lobby select[data-hero]').count(),0)
   assert.ok(await g.locator('.room-choice #roster button').first().isEnabled())
  }
  await h.locator('#room-page-2 [data-bot-action=add]').click()
  await h.locator('.room-lobby-count').filter({hasText:'3/'}).waitFor()
  if(id==='castle'){
   await h.locator('.room-member:has(select[data-hero]) .room-seat-toggle').click()
   await h.locator('.room-lobby select[data-hero]:enabled').waitFor()
   assert.equal(await g.locator('.room-lobby select[data-hero]').count(),0)
  }
  for(const i of id==='galaxy'?[0]:[1,0]){
   await g.locator('.room-tab').nth(i).click()
   await g.locator('#room-page-'+i+':visible').waitFor()
   assert.ok(await g.locator('#room-page-2').isVisible())
   assert.ok(await g.locator('#start').isHidden())
   assert.ok(await g.locator('.room-menu').evaluate(el=>el.scrollWidth<=el.clientWidth+2),id+' mobile overflow')
   await h.locator('.room-tab').nth(i).click()
   await h.locator('#room-page-'+i+':visible').waitFor()
  }
  await h.locator(selector).selectOption(value)
  await g.locator(selector+' option:checked[value="'+value+'"]').waitFor({state:'attached'})
  await require('./ready-all.cjs')(host,guest)
  await g.locator('.room-tab').getByText('Hilfe',{exact:true}).click()
  await h.locator('#start').click()
  await host.frameLocator('#game iframe').locator('#readyStrip').waitFor({state:'hidden'})
  assert.ok(await h.locator('body').evaluate((_,id)=>localStorage.getItem('lancade.round.'+id),id))
  await g.locator('.room-help').waitFor({state:'hidden'})
  await guest.click('#back')
  await guest.locator('#accept:visible,#home:visible').first().waitFor()
  if(await guest.isVisible('#accept'))await guest.click('#accept')
  await guest.waitForSelector('#home:visible')
  await host.click('#back')
  await host.locator('#accept:visible,#home:visible').first().waitFor()
  if(await host.isVisible('#accept'))await host.click('#accept')
  await host.waitForSelector('#home:visible')
  const end=host.locator('[data-game='+id+'] .end')
  if(await end.isVisible()){
   await end.click()
   await host.click('#accept')
   await end.waitFor({state:'hidden'})
  }
  await host.click('[data-game='+id+'] .enter')
  await h.getByRole('button',{name:'Letzte Runde',exact:true}).click()
  await h.locator(selector+' option:checked[value="'+value+'"]').waitFor({state:'attached'})
  await host.click('#back')
  await host.locator('#accept:visible,#home:visible').first().waitFor()
  if(await host.isVisible('#accept'))await host.click('#accept')
  await host.waitForSelector('#home:visible')
 }
 assert.deepEqual(errors,[])
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
