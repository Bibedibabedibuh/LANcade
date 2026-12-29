// node tests/exit-rating.cjs [runtime/LANcade.exe]
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const readyAll=require('./ready-all.cjs')

test('Ask only participants without a vote, once per played visit',async t=>{
  const {partyClients}=await import('./party-clients.mjs')
  const exe=process.argv[2]
  const {url}=await partyClients(t,{exe,ratings:!exe})
  const browser=await chromium.launch({channel:'chrome',headless:true})
  t.after(()=>browser.close())
  const errors=[]
  async function visit(name){
    const page=await browser.newPage({viewport:name?{width:375,height:720}:{width:1280,height:800}})
    page.setDefaultTimeout(12000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      window.WebSocket=class extends WebSocket{
        constructor(...args){
          super(...args)
          if(this.url.endsWith('/socket/party'))window.testParty=this
        }
      }
    })
    await page.goto(name?url.replace('127.0.0.1','localhost'):url)
    if(name){await page.fill('#nick',name);await page.click('#saveName')}
    return page
  }
  const host=await visit(),guest=await visit('Mika'),viewer=await visit('Toni')
  const card='[data-game=galaxy] '
  const frame=page=>page.frameLocator('iframe')
  const account=async(page,code)=>{
    await page.evaluate(code=>testParty.send(JSON.stringify({type:'dashboard',action:code?'pair':'unlink',code})),code)
    await page.waitForFunction(linked=>window.PARTY.linked===linked,!!code)
  }
  const enter=async page=>{
    await page.click(card+'.enter')
    await frame(page).locator('#readyToggle').waitFor()
  }
  const start=async()=>{
    await readyAll(host,guest)
    await frame(host).locator('#start').click()
    await frame(guest).locator('#battle').waitFor()
  }
  const leave=async page=>{
    await page.click('#back')
    if(await page.isVisible('#confirm'))await page.click('#accept')
    await page.locator('#home').waitFor()
  }
  await enter(host)
  const average=frame(host).locator('.room-average')
  await average.waitFor()
  assert.equal(await average.getAttribute('aria-disabled'),'true')
  assert.match(await average.getAttribute('data-tip'),/LANdash anmelden/)
  if(!exe){
    await account(host,'000001')
    await frame(host).locator('.room-rate-now').click()
    assert.equal(await frame(host).locator('.room-rating :focus').getAttribute('data-stars'),'1')
    await account(guest,'000002')
    await account(viewer,'000003')
  }
  await leave(host)
  await enter(host)
  await enter(guest)
  await start()
  await viewer.click(card+'.enter[data-watch]')
  await viewer.locator('#audience.watching').waitFor()
  await leave(viewer)
  host.once('dialog',d=>d.accept())
  await frame(host).locator('#stop:enabled').click()
  await frame(host).locator('.lc-show').waitFor()
  await leave(guest)
  const dialog=guest.locator('#exitRating')
  if(exe){
    await leave(host)
    await host.click(card+'.end')
    await host.click('#accept')
    await guest.locator(card+'.watch').waitFor({state:'hidden'})
    for(const page of [guest,host,viewer])assert(!await page.isVisible('#exitRating'))
    assert.deepEqual(errors,[])
    return
  }
  await dialog.waitFor()
  assert.equal(await dialog.locator('h2').textContent(),'Und, wie hat dir das Spiel gefallen?')
  assert.equal(await dialog.getByRole('radio').count(),5)
  assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth))
  assert(await guest.isDisabled('#sendRating'))
  await guest.getByRole('radio',{name:'1 Stern',exact:true}).check()
  if(process.env.RATING_SCREENSHOT)await dialog.screenshot({path:process.env.RATING_SCREENSHOT})
  await guest.click('#rateLater')
  await leave(host)
  await host.locator('#exitRating').waitFor()
  await host.getByRole('radio',{name:'5 Sterne'}).check()
  await host.click('#sendRating')
  await viewer.locator(card+'.card-rating strong').filter({hasText:'5'}).waitFor()
  assert(!await viewer.isVisible('#exitRating'))
  await host.click(card+'.end')
  await host.click('#accept')
  await host.locator(card+'.end').waitFor({state:'hidden'})
  await enter(host)
  await enter(guest)
  await start()
  await leave(host)
  await leave(guest)
  await dialog.waitFor()
  assert(await guest.isDisabled('#sendRating'))
  await guest.getByRole('radio',{name:'3 Sterne'}).check()
  await guest.click('#sendRating')
  await host.locator(card+'.card-rating strong').filter({hasText:'4'}).waitFor()
  assert(!await host.isVisible('#exitRating'))
  await enter(host)
  await average.filter({hasText:'4,0 / 5'}).waitFor()
  await average.click()
  await frame(host).locator('[data-stars="3"]').press('Enter')
  await average.filter({hasText:'3,0 / 5'}).waitFor()
  assert.match(await average.getAttribute('data-tip'),/Player1, Player2/)
  await account(host,null)
  await frame(host).locator('.room-average[aria-disabled=true]').waitFor()
  assert.doesNotMatch(await average.getAttribute('data-tip'),/Player1|Player2/)
  assert(await average.isDisabled())
  await average.dispatchEvent('click')
  assert.equal(await frame(host).locator('.room-stars:visible').count(),0)
  assert.deepEqual(errors,[])
})
