// Run from project root with Playwright and local Chrome. All Dashboard HTTP is mocked.
const {chromium}=require('playwright')
const readyAll=require('./ready-all.cjs')
const {spawn}=require('node:child_process')
const assert=require('node:assert/strict')
const {setTimeout:sleep}=require('node:timers/promises')
const token='a'.repeat(32)+'.'+'b'.repeat(64)
const source=`
  import {mock} from 'node:test'
  // Match Android's Node 18 runtime for login and profile refresh.
  delete String.prototype.toWellFormed
  import {Dashboard,postDashboard,profileColor} from './app/dashboard.mjs'
  class LocalDashboard extends Dashboard {
    constructor(opts){super({...opts,request:postDashboard})}
  }
  mock.module('./app/dashboard.mjs',{exports:{Dashboard:LocalDashboard,profileColor}})
  let renamed=false,polls=0
  globalThis.fetch=async (url,{body,headers})=>{
    if(url.startsWith('https://landash.dg-media.com/avatars/')){
      if(headers?.Authorization)throw Error('auth sent to avatar')
      const {readFileSync}=await import('node:fs')
      return new Response(readFileSync('app/public/aimgottArt.webp'),{headers:{'Content-Type':'image/webp'}})
    }
    if(url!=='https://landash.dg-media.com/?api&lancade=1')throw Error('wrong destination')
    const data=JSON.parse(body),secret=headers.Authorization?.slice(7)
    if(data.action==='loginStart')return Response.json({deviceToken:'f'.repeat(64),userCode:'A123B456',
      verificationUrl:'https://landash.dg-media.com/?login#lancade='+'d'.repeat(32),expiresIn:300,interval:3})
    if(data.action==='loginPoll'){
      if(secret!=='f'.repeat(64))throw Error('Missing device credential')
      if(++polls===1)return Response.json({status:'pending'})
      return Response.json({status:'approved',profileToken:'1'.repeat(64),profile:{profileId:'1'.repeat(32),nickname:'Alex',
        realName:'Privater Testname',avatarUrl:'https://landash.dg-media.com/avatars/1.webp',color:'#66eecc',checkedIn:true}})
    }
    if(data.action==='pair'||data.action==='profile'){
      const id=data.code?.slice(-1)||secret[0]
      return Response.json({profileToken:id.repeat(64),profile:{profileId:id.repeat(32),
        nickname:id==='1'?(renamed?'Alex der Flinke #77':'Alex'):'Bea',avatarUrl:'https://landash.dg-media.com/avatars/'+id+'.webp',
        color:id==='2'?'#100029':renamed?'#ffbd27':'#66eecc',checkedIn:true}})
    }
    if(secret!=='${token}')throw Error('missing auth')
    if(data.action==='status')renamed=true
    if(data.action==='status')return Response.json({connectionId:'a'.repeat(32),eventId:1,title:'Test-LAN',
      grant:{mode:'single',profileIds:['1'.repeat(32),'2'.repeat(32)],grantId:'e'.repeat(32),fun:false}})
    console.log('REPORT '+body)
    return Response.json({sessionId:data.sessionId,storedRevision:data.revision,result:'accepted'})
  }
  process.argv.push('fixture','--test')
  await import('./app/server.mjs')
`
const exe=process.argv[2]
const server=spawn(exe||process.execPath,exe?['--test']:['--experimental-test-module-mocks','--input-type=module','-e',source],{windowsHide:true})
let log='',browser
server.stdout.on('data',d=>log+=d)
server.stderr.pipe(process.stderr)
async function until(fn){
  for(let n=0;n<200;n++){const x=fn();if(x)return x;await sleep(50)}
  throw Error('Timeout '+fn+' '+log.slice(-600))
}
const reports=()=>log.split('\n').slice(0,-1).filter(l=>l.startsWith('REPORT ')).map(l=>JSON.parse(l.slice(7)))
async function mobileLogin(url,errors){
  const phone=await browser.newPage({viewport:{width:360,height:720},isMobile:true,hasTouch:true})
  phone.on('pageerror',e=>errors.push(e.message))
  phone.setDefaultTimeout(7500)
  await phone.addInitScript(()=>{
    window.WebSocket=class extends WebSocket{
      constructor(...args){
        super(...args)
        if(this.url.endsWith('/socket/party'))window.testPartySocket=this
      }
    }
  })
  await phone.context().route('https://landash.dg-media.com/**',r=>r.fulfill({body:'Test-Dashboard'}))
  await phone.goto(url.replace('127.0.0.1','localhost'))
  await phone.evaluate(()=>{
    window.openings=[]
    window.open=(url)=>{openings.push(url);return null}
    window.LANcadeWindow=true
  })
  await phone.click('#dashboardOpen')
  await phone.waitForSelector('#dashboardDialog[data-login] #loginBrowser[href]')
  assert.deepEqual(await phone.evaluate(()=>openings),[phone.url()+'#lancade-login'])
  await phone.evaluate(()=>{
    testPartySocket.addEventListener('close',()=>{
      window.interrupted=document.querySelector('#dashboardFeedback').textContent
      document.querySelector('#dashboardDialog .x').click()
    })
    testPartySocket.close()
  })
  await phone.waitForSelector('#dashboardDialog[data-login]',{state:'detached'})
  assert.match(await phone.evaluate(()=>window.interrupted),/unterbrochen/)
  await phone.waitForFunction(()=>window.testPartySocket.readyState===1)
  await phone.evaluate(()=>window.LANcadeWindow=false)
  await sleep(3200)
  assert(await phone.isVisible('#who'))
  await phone.click('#dashboardOpen')
  await phone.locator('#loginHint').filter({hasText:'LANDashboard'}).waitFor()
  assert.equal(await phone.locator('#loginQr').count(),0)
  assert(await phone.locator('#dashboardDialog').evaluate(d=>d.scrollWidth<=d.clientWidth))
  const tab=phone.context().waitForEvent('page')
  await phone.click('#loginBrowser')
  const fallback=await tab
  await fallback.waitForURL('https://landash.dg-media.com/?login#lancade='+'d'.repeat(32))
  assert(await fallback.evaluate(()=>window.opener===null))
  await phone.locator('#dashboardDialog').waitFor({state:'hidden'})
  await phone.locator('#username').filter({hasText:'Alex'}).waitFor()
  assert(await phone.isHidden('#who'))
  assert.equal(await phone.evaluate(()=>openings.length),2)
  await phone.waitForFunction(()=>document.querySelector('#icon img')?.naturalWidth>0)
  await phone.click('#profile')
  await phone.click('#profileRefresh')
  await phone.locator('#username').filter({hasText:'Alex der Flinke #77'}).waitFor()
  await phone.waitForFunction(()=>document.querySelector('#icon img')?.naturalWidth>0)
  assert.equal(await phone.textContent('#dashboardFeedback'),'')
  await phone.click('#dashboardDialog .x')
  await phone.reload()
  await phone.locator('#username').filter({hasText:'Alex'}).waitFor()
  assert.equal(await phone.evaluate(()=>PARTY.linked),true)
  await phone.context().close()
  console.log('PASS desktop handoff, cancellation, blocked popup, manual link and mobile profile restore')
}
async function run(){
  const url=await until(()=>log.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0])
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({viewport:{width:1366,height:768}})
  const guest=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true})
  let flight
  const errors=[]
  for(const [i,page] of [host,guest].entries()){
    await page.context().route('https://landash.dg-media.com/**',r=>r.fulfill({
      contentType:'text/html',body:'<title>Test-Dashboard</title>'
    }))
    page.setDefaultTimeout(7500)
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
    page.on('response',r=>{if(r.status()>=400)console.error(r.status(),r.url())})
    page.on('websocket',ws=>ws.on('framereceived',({payload})=>{
      if(!i&&!flight&&ws.url().endsWith('/socket/galaxy')){
        const state=JSON.parse(payload)
        if(state.phase==='running')flight=state.rows
      }
      if([token,'1'.repeat(64),'2'.repeat(64),'f'.repeat(64),...(i?['Privater Testname']:[])].some(v=>String(payload).includes(v)))errors.push('secret in browser')
    }))
    await page.goto(i?url.replace('127.0.0.1','localhost'):url)
    if(!i){
      await page.waitForSelector('#profile')
      assert.equal(await page.textContent('#username'),'Anmelden')
      await page.click('#profile')
    }
    assert.equal(await page.isVisible('#hostSettings'),!i)
    if(process.env.LC_SHOTS)await page.locator('#who').screenshot({path:process.env.LC_SHOTS+'-'+i+'.png'})
    if(!i||exe){
      const tab=exe?null:page.context().waitForEvent('page')
      await page.click('#dashboardOpen')
      if(exe){
        await page.locator('#dashboardFeedback').filter({hasText:'Anmeldung nicht verfügbar'}).waitFor()
        await page.click('#dashboardDialog .x')
      }else{
        const dashboard=await tab
        await dashboard.waitForURL('https://landash.dg-media.com/?login#lancade='+'d'.repeat(32))
        assert(await dashboard.evaluate(()=>window.opener===null))
        assert.equal(await dashboard.evaluate(()=>document.referrer),'')
        await page.waitForSelector('#loginBrowser')
        assert.equal(await page.textContent('#loginCode'),'A123 B456')
        assert.equal(await page.getAttribute('#loginBrowser','href'),'https://landash.dg-media.com/?login#lancade='+'d'.repeat(32))
        if(process.env.LC_SHOTS)await page.locator('#dashboardDialog').screenshot({path:process.env.LC_SHOTS+'-login.png'})
        await page.locator('#dashboardDialog').waitFor({state:'hidden',timeout:12000})
        await page.locator('#toast').filter({hasText:'Angemeldet als Alex'}).waitFor()
        assert.equal(page.context().pages().length,2)
        await dashboard.close()
        await page.click('#profile')
      }
    }
    if(i||exe){
      await page.click('#openCode')
      await page.fill('#pairCode','00000'+(i+1))
      await page.click('#pairForm button')
    }
    if(exe){
      await page.locator('#dashboardFeedback').filter({hasText:'Kopplung fehlgeschlagen'}).waitFor()
      assert.equal(await page.inputValue('#pairCode'),'')
      await page.click('#dashboardDialog .x')
      if(i){
        await page.fill('#nick','Bea')
        await page.click('#saveName')
      }else await page.click('#cancelName')
      continue
    }
    await page.waitForSelector('#linkActions')
    assert.equal(await page.isVisible('#dashboardHost'),!i)
    if(!i){
      assert.equal(await page.textContent('#accountName'),'Privater Testname')
      await page.waitForFunction(()=>document.querySelector('#icon img')?.naturalWidth>0)
      if(process.env.LC_SHOTS)await page.locator('#dashboardDialog').screenshot({path:process.env.LC_SHOTS+'-me.png'})
    }
    await page.waitForSelector('#who',{state:'hidden'})
    assert.equal(await page.textContent('#username'),i?'Bea':'Alex')
    assert.equal(await page.textContent('#accountColor span'),i?'#100029':'#66EECC')
    assert(await page.locator('#dashboardDialog').evaluate(el=>el.scrollWidth<=el.clientWidth))
    if(i)await page.click('#dashboardDialog .x')
  }
  if(exe){
    await host.getByText('2 online').waitFor()
    assert.deepEqual(errors,[])
    console.log('PASS packaged dashboard login, offline pairing, guest restrictions and local play')
    return
  }
  await host.click('#dashboardDialog .x')
  await host.waitForFunction(()=>document.querySelector('#icon img')?.naturalWidth>0)
  await guest.waitForFunction(()=>document.querySelectorAll('#people .dashboardAvatar').length===2)
  const accent=locator=>locator.evaluate(el=>getComputedStyle(el).getPropertyValue('--lc-player-color').trim())
  for(const page of [host,guest]){
    const alex=page.locator('#people .person b').filter({hasText:'Alex'})
    const bea=page.locator('#people .person b').filter({hasText:'Bea'})
    assert.equal(await accent(alex),'#66eecc')
    assert.equal(await accent(bea),'#100029')
    assert.notEqual(await bea.evaluate(el=>getComputedStyle(el).color),'rgb(16, 0, 41)')
    assert.equal(await accent(page.locator('#onlinePlayers b span').filter({hasText:'Bea'})),'#100029')
    const guestLook=await page.evaluate(()=>{
      const local=avatarFor({avatar:1})
      const withoutPhoto=avatarFor({avatar:1,profileColor:'#ffffff'})
      return [local.classList.contains('lc-tint'),withoutPhoto.tagName,withoutPhoto.style.getPropertyValue('--lc-player-color')]
    })
    assert.deepEqual(guestLook,[false,'CANVAS','#ffffff'])
  }
  await host.click('#seriesMode')
  for(const game of ['galopp','kickring'])await host.click('[data-game='+game+'] .enter')
  await host.click('#publishPlan')
  await host.click('[data-priority="0"]')
  await guest.click('[data-priority="1"]')
  for(const page of [host,guest]){
    const names=page.locator('#series .rankRow:not(.waiting) .scoreName b')
    await names.nth(1).waitFor()
    assert.equal(await accent(names.filter({hasText:'Bea'})),'#100029')
    assert.equal(await accent(names.filter({hasText:'Alex'})),'#66eecc')
  }
  if(process.env.LC_SHOTS)await host.locator('#series .standings').screenshot({path:process.env.LC_SHOTS+'-standings.png'})
  await host.click('#endSeries')
  await host.click('#accept')
  await host.waitForSelector('#endSeries',{state:'detached'})
  async function checkFace(face,game,color='#66eecc',outline='rgb(102, 238, 204)'){
    await face.waitFor({state:'attached'})
    await face.evaluate(img=>img.decode())
    assert.match(await face.getAttribute('src'),/^\/player-avatar\/[a-f0-9-]{36}$/,game)
    assert.equal(await accent(face),color,game)
    assert.equal(await face.evaluate(img=>getComputedStyle(img).outlineColor),outline,game)
  }
  async function openOptions(page){
    await page.locator('#game iframe').waitFor()
    await page.locator('#roomLoad').waitFor({state:'hidden',timeout:20000})
    const frame=page.frameLocator('#game iframe')
    return frame
  }
  const actions={}
  for(const id of await host.locator('[data-game]').evaluateAll(nodes=>nodes.map(el=>el.dataset.game))){
    console.log('Checking '+id)
    const card=host.locator('[data-game='+id+']')
    await card.locator('.enter').click()
    const frame=await openOptions(host)
    await frame.locator('#room-page-2').scrollIntoViewIfNeeded()
    // Kart95 pairs the nickname with its grid number. Its profile photo is in the game bar.
    if(id==='kart95'){
      const row=frame.locator('#players > div').filter({hasText:'Alex · Du'})
      await row.waitFor()
      assert.equal(await row.locator('b').textContent(),'1')
    }
    const face=id==='kart95'?host.locator('#gameProfile img.dashboardAvatar'):
      frame.locator('[data-lc-player]').filter({hasText:'Alex'}).locator('img.lc-portrait').first()
    await checkFace(face,id)
    assert.equal(await accent(host.locator('#gameProfile span')),'#66eecc')
    assert.equal(await host.locator('#gameProfile').textContent(),'Alex')
    assert.equal(await frame.locator('input[type=color],#paints,#paintName').count(),0,id)
    if(id==='galopp')assert.equal(await face.evaluate(img=>getComputedStyle(img).getPropertyValue('--silk').trim()),'#66eecc')
    if(id==='castle')assert.equal(await face.evaluate(img=>img.parentElement.style.color),'rgb(102, 238, 204)')
    if(id==='jetoni')assert.equal(await frame.locator('html').evaluate(el=>el.style.getPropertyValue('--a')),'#66eecc')
    if(id==='kickring')assert.equal(await frame.locator('#nick').count(),0)
    await frame.locator('body').press('F2')
    await host.locator('#keySettings[open] [data-bind='+id+'][aria-pressed=true]').waitFor()
    const row=host.locator('#keyRows [data-action]').first()
    actions[id]=await row.getAttribute('data-action')
    await row.locator('[data-slot="0"]').click()
    await host.keyboard.press('y')
    assert.equal(await host.evaluate(id=>PARTY.keys.action(id,'KeyY'),id),actions[id])
    await host.click('#keyDone')
    await host.click('#back')
    await card.locator('.end').click()
    await host.click('#accept')
    await card.locator('.end').waitFor({state:'hidden'})
  }
  await host.reload()
  await host.waitForFunction(()=>document.querySelector('#icon img')?.naturalWidth>0)
  for(const [id,action] of Object.entries(actions))
    assert.equal(await host.evaluate(id=>PARTY.keys.action(id,'KeyY'),id),action)
  await host.click('#profile')
  await host.waitForSelector('#dashboardDialog[open]')
  await host.fill('#eventToken',token)
  await host.click('#eventForm button')
  await host.waitForSelector('#eventActions').catch(async e=>{throw Error(e.message+' '+await host.textContent('#dashboardFeedback'))})
  await host.click('#dashboardDialog .x')
  await guest.waitForSelector('#dashboardBanner')
  for(const p of [host,guest])await p.click('[data-game=galaxy] .enter')
  const h=await openOptions(host)
  const flightGuest=await openOptions(guest)
  for(const frame of [h,flightGuest])await frame.locator('#room-page-2').scrollIntoViewIfNeeded()
  await h.locator('#start:enabled').waitFor()
  // Compact rosters hide the inline portrait. Check both images actually
  // decode and verify the profile shown in the game bar on both devices.
  for(const [page,frame] of [[host,h],[guest,flightGuest]]){
    for(const i of [0,1]){
      const img=frame.locator('#pilots .lc-portrait').nth(i)
      await img.waitFor({state:'attached'})
      await img.evaluate(el=>el.decode())
    }
    await page.locator('#gameProfile img.dashboardAvatar').waitFor()
  }
  for(const frame of [h,guest.frameLocator('iframe')]){
    const paint=name=>frame.locator('#pilots .person').filter({hasText:name}).locator(':scope > i').evaluate(el=>el.style.backgroundColor)
    assert.equal(await paint('Alex'),'rgb(102, 238, 204)')
    assert.equal(await paint('Bea'),'rgb(16, 0, 41)')
    assert.equal(await frame.locator('#paints,input[type=color]').count(),0)
  }
  await readyAll(host,guest)
  await h.locator('#start').click()
  const first=await until(()=>reports()[0])
  assert.equal(first.grantId,'e'.repeat(32))
  assert.equal(first.players.length,2)
  await until(()=>flight)
  assert.equal(flight.find(p=>p.name.startsWith('Alex')).color,'#ffbd27')
  assert.equal(flight.find(p=>p.name==='Bea').color,'#100029')
  assert(first.players.some(p=>p.nickname==='Alex der Flinke #77'.slice(0,14)))
  assert.equal(await host.evaluate(()=>PARTY.keys.action('galaxy','KeyY')),actions.galaxy)
  await sleep(4200)
  host.once('dialog',d=>d.accept())
  await h.locator('#stop').click()
  const last=await until(()=>reports().find(r=>r.status==='completed'))
  await h.locator('#ranks .lc-portrait').nth(1).waitFor()
  assert.equal(await accent(h.locator('#ranks [data-lc-player]').filter({hasText:'Alex'}).first()),'#ffbd27')
  assert.match(await h.locator('#ranks').textContent(),/Alex der Flinke #77/)
  await host.click('#gameProfile')
  await host.click('#profileUnlink')
  await host.locator('#gameProfile').waitFor({state:'hidden'})
  await guest.frameLocator('iframe').locator('#ranks .lc-portrait').nth(1).waitFor({state:'detached'})
  assert.equal(await accent(guest.frameLocator('iframe').locator('#ranks [data-lc-player]').filter({hasText:'Alex'}).first()),'')
  assert.ok(!JSON.stringify(reports()).includes('profileColor'))
  assert.equal(await host.textContent('#username'),'Anmelden')
  assert.ok(!JSON.stringify(reports()).includes('Privater Testname'))
  assert.equal(last.sessionId,first.sessionId)
  assert.equal(last.rounds[0].participantIds.length,2)
  assert.ok(last.rounds[0].durationSeconds>0)
  await mobileLogin(url,errors)
  assert.deepEqual(errors,[])
  console.log('PASS private login, avatar, profile colours, series, preflight, Galaxy result, receipt and token isolation')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
