const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const assert=require('node:assert/strict')
const path=require('node:path')
const readyAll=require('./ready-all.cjs')

const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
  {cwd:path.resolve(__dirname,'..'),windowsHide:true})
const url=new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>reject(Error('LANcade did not start')),30000)
  server.on('error',reject)
  server.stdout.on('data',data=>{
    const address=String(data).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(address){clearTimeout(timeout);resolve(address)}
  })
})

const pageErrors=[]
let browser

async function enter(page,id,action='enter'){
  await page.locator('.card[data-game='+id+'] .'+action).click()
  const frame=page.frameLocator('#game iframe')
  await frame.locator('.room-tabs').waitFor()
  await page.locator('#roomLoad').waitFor({state:'hidden'})
  return frame
}
async function leave(page){
  await page.frameLocator('#game iframe').locator('body').evaluate(()=>{
    if(document.pointerLockElement)document.exitPointerLock()
  })
  await page.click('#back')
  await page.locator('#accept:visible,#home:visible').first().waitFor()
  if(await page.isVisible('#accept'))await page.click('#accept')
  await page.locator('#home').waitFor()
}
async function value(frame,id,expected){
  await frame.locator('#'+id+' option:checked[value="'+expected+'"]').waitFor({state:'attached'})
}
async function preset(frame,action){
  await frame.locator('.room-actions button').getByText(action,{exact:true}).click()
}
async function visibleText(frame,text,count){
  const messages=frame.locator('.room-dock :text-is("'+text+'"):visible')
  if(count===1)await messages.waitFor()
  assert.equal(await messages.count(),count,text)
}

async function cableClash(host,guest,viewer){
  const h=await enter(host,'cableclash')
  await visibleText(h,'Lade jemanden ein oder füge einen Bot hinzu.',1)
  await h.locator('.room-tab').getByText('Hilfe',{exact:true}).click()
  await h.locator('.room-help dt').getByText('Wormholes',{exact:true}).waitFor()
  await h.locator('.room-tab').first().click()

  const w=await enter(viewer,'cableclash','watch')
  assert(await w.locator('#start').isHidden())
  assert(await w.locator('.room-actions button').last().isHidden())
  assert(await w.locator('#duration').isDisabled())
  await visibleText(w,'Du schaust zu.',1)

  const g=await enter(guest,'cableclash')
  await visibleText(h,'Lade jemanden ein oder füge einen Bot hinzu.',0)
  assert(await g.locator('.room-settings-pane #duration').isDisabled())
  await g.getByText('The room leader sets the game rules.',{exact:true}).waitFor()
  await g.locator('.room-tabs .room-player-keys').waitFor()
  await h.locator('.room-settings-pane #maps').waitFor()
  await h.locator('.room-lobby #level').waitFor()
  assert(await g.locator('.room-actions button').last().isHidden())
  await g.locator('.room-lobby-link').click()
  assert(await g.locator('.room-lobby-title').evaluate(heading=>heading===document.activeElement))
  await g.locator('.room-tab').getByText('Help',{exact:true}).click()
  await g.locator('.room-help dt').getByText('Round length',{exact:true}).waitFor()
  await g.locator('.room-tab').first().click()
  await h.locator('#maps label:has(input[value=infinity])').click()
  await g.locator('#maps input[value=infinity]:checked').waitFor({state:'attached'})
  await h.locator('#duration').selectOption('180')
  await value(g,'duration','180')
  await h.locator('.room-tab').nth(1).click()
  await h.locator('#wrap').uncheck()
  await g.locator('#wrap:not(:checked)').waitFor({state:'attached'})

  await preset(h,'Standard')
  await value(g,'duration','120')
  await g.locator('#maps input[value=classic]:checked').waitFor({state:'attached'})
  await h.locator('#maps label:has(input[value=infinity])').click()
  await g.locator('#maps input[value=infinity]:checked').waitFor({state:'attached'})
  await h.locator('#duration').selectOption('180')
  await value(g,'duration','180')
  await h.locator('.room-tab').nth(1).click()
  await h.locator('#wrap').uncheck()
  await g.locator('#wrap:not(:checked)').waitFor({state:'attached'})

  await h.locator('#level').selectOption('2')
  await h.locator('[data-bot-action=add]').click()
  await h.locator('.lc-bot-count b').getByText('1',{exact:true}).waitFor()
  for(const frame of [h,g]){
    assert.equal(await frame.locator('.room-lobby [data-room-ready=pending]').count(),2)
    assert.equal(await frame.locator('.room-lobby [data-room-ready]').count(),2)
  }
  await g.locator('#readyToggle').click()
  for(const frame of [h,g]){
    const ready=frame.locator('.room-lobby [data-room-ready=ready]').filter({hasText:'Mika'})
    const pending=frame.locator('.room-lobby [data-room-ready=pending]').filter({hasText:'Host'})
    const border=row=>row.evaluate(node=>getComputedStyle(node).borderInlineStartColor)
    await ready.waitFor()
    await pending.waitFor()
    assert.equal(await border(ready),'rgb(112, 236, 156)')
    assert.equal(await border(pending),'rgb(255, 207, 97)')
  }
  await g.locator('#readyToggle[aria-pressed=true]').click()
  await h.locator('.room-lobby [data-room-ready=pending]').getByText('Mika').waitFor()
  assert.equal(await h.locator('#players select').inputValue(),'2')
  await h.locator('[data-bot-action=remove]').click()
  await h.locator('.lc-bot-count b').getByText('0',{exact:true}).waitFor()
  assert(await g.locator('[data-bot-action=add]').isHidden())
  await readyAll(host,guest)
  await visibleText(g,'All ready · Waiting for the host',1)
  await h.locator('#start').click()
  await h.locator('.room-tabs').waitFor({state:'hidden'})
  const saved=await h.locator('body').evaluate(()=>JSON.parse(localStorage.getItem('lancade.round.cableclash')))
  assert.equal(saved.arena,'infinity')
  assert.equal(saved.wrap,false)
  assert.equal(saved.duration,'180')
  assert.equal(saved.level,undefined)

  await leave(viewer)
  await leave(guest)
  await leave(host)
  const reopened=await enter(host,'cableclash')
  await preset(reopened,'Letzte Runde')
  await value(reopened,'duration','180')
  await reopened.locator('#maps input[value=infinity]:checked').waitFor({state:'attached'})
  await reopened.locator('#wrap:not(:checked)').waitFor({state:'attached'})
  await leave(host)
}

async function brickstorm(host,guest){
  const h=await enter(host,'brickstorm')
  await visibleText(h,'Lade jemanden ein oder füge einen Bot hinzu.',1)
  const g=await enter(guest,'brickstorm')
  await h.locator('#strength').selectOption('3')
  await value(g,'strength','3')
  await h.locator('#rules button[value=classic]').click()
  await g.locator('#rules button[value=classic][aria-pressed=true]').waitFor()
  assert(await h.locator('#strength').isDisabled())
  await preset(h,'Standard')
  await g.locator('#rules button[value=storm][aria-pressed=true]').waitFor()
  await value(g,'strength','1')
  await leave(guest)
  await leave(host)
}

async function aimGott(host){
  const h=await enter(host,'aimgott')
  await h.locator('#mapChoices [data-map=random]').click()
  await h.locator('#mapChoices [data-map=random][aria-pressed=true]').waitFor()
  await h.locator('.room-tab').getByText('Hilfe',{exact:true}).click()
  await h.locator('#room-page-help #guideItems').waitFor()
  await h.locator('#room-page-help #rules').waitFor()
  await h.locator('.room-tab').getByText('Regeln',{exact:true}).click()
  await h.locator('#room-page-1 #ruleForm').waitFor()
  assert(await h.locator('#guideItems').isHidden())
  await h.locator('#roundGoal').fill('9')
  await h.locator('#applyRules').click()
  await h.locator('#openRules[aria-pressed=true]').waitFor()
  await h.locator('.room-tabs #audio').waitFor()
  await readyAll(host)
  await h.locator('#start').click()
  await h.locator('.room-tabs').waitFor({state:'hidden'})
  await h.locator('body > #audio').waitFor({state:'attached'})
  const saved=await h.locator('body').evaluate(()=>JSON.parse(localStorage.getItem('lancade.round.aimgott')))
  assert.equal(saved.custom.goal,9)
  assert.equal(saved.mapChoices,'random')
  await leave(host)
  const reopened=await enter(host,'aimgott')
  await preset(reopened,'Standard')
  await reopened.locator('#mapChoices [data-map=yard][aria-pressed=true]').waitFor()
  await preset(reopened,'Letzte Runde')
  await reopened.locator('#openRules[aria-pressed=true]').waitFor()
  await reopened.locator('#openRules').click()
  assert.equal(await reopened.locator('#roundGoal').inputValue(),'9')
  await reopened.locator('#closeRules').click()
  await leave(host)
}

async function clientColumns(host,guest){
  const h=await enter(host,'thronewars')
  const g=await enter(guest,'thronewars')
  assert(await g.locator('.room-settings-pane #duration').isDisabled())
  assert(await g.locator('.room-lobby [data-bot-action=add]').isHidden())
  assert(await h.locator('.room-lobby [data-bot-action=add]').isEnabled())
  const hostRace=h.locator('.room-choice #playerRace')
  const guestRace=g.locator('.room-choice #playerRace')
  assert(await hostRace.isEnabled())
  assert(await guestRace.isEnabled())
  const original=await guestRace.inputValue()
  const changed=original==='0'?'1':'0'
  await guestRace.selectOption(changed)
  await h.locator('.room-lobby .seat').filter({hasText:'Mika'}).locator('select[data-key=race]')
    .locator('option:checked[value="'+changed+'"]').waitFor({state:'attached'})
  await leave(guest)
  await leave(host)

  const golfHost=await enter(host,'rtminigolf')
  const golfGuest=await enter(guest,'rtminigolf')
  const seconds=golfGuest.locator('.room-settings-pane #seconds')
  assert(await seconds.isVisible()&&await seconds.isDisabled())
  await golfHost.locator('#seconds').selectOption('100')
  await value(golfGuest,'seconds','100')
  await leave(guest)
  await leave(host)
}

async function bugbusters(host,guest){
  const h=await enter(host,'bugbusters')
  const g=await enter(guest,'bugbusters')
  await h.locator('#mode').selectOption('short')
  await value(g,'mode','short')
  assert.equal(await g.locator('#mode option:checked').innerText(),'Short Circuit')
  assert(await g.locator('#mode').isDisabled())
  await h.locator('#bugs').selectOption('24')
  await value(g,'bugs','24')
  assert.equal(await h.locator('#bold').count(),0)
  await h.locator('#shell').selectOption('bubble')
  await h.locator('.room-tab').nth(1).click()
  assert.deepEqual(await h.locator('#seconds option').evaluateAll(all=>all.map(el=>el.value)),['60','120','180','300','420','600','0'])
  for(const time of ['600','0']){
    await h.locator('#seconds').selectOption(time)
    await value(g,'seconds',time)
  }
  assert.equal(await g.locator('#seconds option:checked').innerText(),'Endless')
  await h.locator('#four').check()
  await h.locator('#repeat').check()
  await g.locator('#four:checked:disabled').waitFor({state:'attached'})
  await g.locator('#repeat:checked:disabled').waitFor({state:'attached'})
  await h.locator('#split').uncheck()
  await g.locator('#split:not(:checked)').waitFor({state:'attached'})
  await preset(h,'Standard')
  await value(g,'mode','sprint')
  await value(g,'bugs','15')
  await value(g,'seconds','120')
  await g.locator('#split:checked').waitFor({state:'attached'})
  await g.locator('#four:not(:checked)').waitFor({state:'attached'})
  await g.locator('#repeat:not(:checked)').waitFor({state:'attached'})
  await value(h,'shell','bubble')
  await value(g,'shell','prism')
  await leave(guest)
  await leave(host)
}

async function jetoni(host,guest){
  const h=await enter(host,'jetoni')
  const g=await enter(guest,'jetoni')
  assert(await g.locator('.room-settings-pane #roundCash').isVisible())
  assert.equal(await g.locator('.room-settings-pane #startCash').count(),0)
  assert(await h.locator('.room-tabs #sound').isEnabled())
  await h.locator('#mins').fill('12 min')
  await h.locator('#mins').blur()
  await h.locator('#startCash').fill('30')
  await h.locator('#startCash').blur()
  await g.locator('#roundMinutes').getByText('12 min',{exact:true}).waitFor()
  await g.locator('#roundCash').getByText('30',{exact:true}).waitFor()
  assert(await g.locator('#readyToggle').isEnabled())
  await leave(guest)
  await leave(host)
}

async function run(){
  const address=await url
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({viewport:{width:1366,height:768}})
  const guest=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  const viewer=await browser.newPage({viewport:{width:844,height:390}})
  for(const [page,name] of [[host,'Host'],[guest,'Mika'],[viewer,'Jule']]){
    page.setDefaultTimeout(7500)
    page.on('pageerror',error=>pageErrors.push([name,error.message]))
    await page.goto(page===host?address:address.replace('127.0.0.1','localhost'))
    if(page!==host){
      await page.fill('#nick',name)
      await page.click('#saveName')
    }
    await page.locator('#who').waitFor({state:'hidden'})
    if(page===guest)await page.locator('button.language:visible').first().click()
  }
  await bugbusters(host,guest)
  await cableClash(host,guest,viewer)
  await brickstorm(host,guest)
  await aimGott(host)
  await clientColumns(host,guest)
  await jetoni(host,guest)
  assert.deepEqual(pageErrors,[])
  console.log('PASS room presets, dependencies, permissions, German/English notices, bots and launch')
}
run().catch(error=>{console.error(error,pageErrors);process.exitCode=1})
  .finally(async()=>{await browser?.close();server.kill()})
