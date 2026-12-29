// Playwright + local Chrome. Optional argument points at the built Windows EXE.
const readyAll=require('./ready-all.cjs')
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path')
const assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..'),shots=path.join(root,'shots')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{cwd:root,windowsHide:true})
const errors=[]
server.stderr.on('data',d=>errors.push(String(d)))
const start=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Kein Server')),12000)
  server.on('error',reject)
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
const snap=async(p,name)=>{
  await p.screenshot({path:path.join(shots,'series-'+name+'.png'),fullPage:true,animations:'disabled'})
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow '+name)
}
let host,guest,browser
async function test(){
  fs.mkdirSync(shots,{recursive:true})
  const url=await start
  browser=await chromium.launch({channel:'chrome',headless:true})
  host=await browser.newPage({viewport:{width:1440,height:940}})
  guest=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  for(const p of [host,guest]){
    p.setDefaultTimeout(10000)
    p.on('pageerror',err=>errors.push(err.message))
    p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  }
  await host.goto(url)
  await guest.goto(url.replace('127.0.0.1','localhost'))
  await guest.fill('#nick','Mika');await guest.click('#saveName')
  await host.getByText('2 online').waitFor()
  await host.click('#seriesMode')
  const add=game=>host.click('[data-game='+game+'] .enter')
  for(const id of ['galopp','kickring','galopp','jetoni','dagebaem'])await add(id)
  await host.locator('.orderList .rise').nth(2).click()
  await host.locator('.orderList .smallAction:last-child').nth(4).click()
  await host.locator('.orderList .smallAction:last-child').nth(3).click()
  assert.deepEqual(await host.locator('.orderList .gameName').allTextContents(),['Galopp Blitz','Galopp Blitz','Kickring'])
  await snap(host,'plan')
  await host.click('#publishPlan')
  assert(await host.locator('#seriesStart').isDisabled())
  await host.click('[data-priority="1"]')
  await guest.click('[data-priority="0"]')
  await host.click('[data-priority="0"]')
  await guest.locator('.rankRow:not(.waiting)').nth(1).waitFor()
  await guest.reload()
  await guest.waitForSelector('[data-priority="0"][aria-pressed=true]')
  await snap(guest,'prio');await snap(host,'prio-host')
  let guestRider
  guest.on('websocket',ws=>{
    if(!ws.url().endsWith('/socket/galopp'))return
    let id
    ws.on('framereceived',({payload})=>{
      const m=JSON.parse(payload)
      if(m.type==='welcome')id=m.id
      if(m.type==='state')guestRider=m.state.players.find(p=>p.id===id)
    })
  })
  await host.click('#seriesStart')
  const h=host.frameLocator('iframe'),g=guest.frameLocator('iframe')
  await h.locator('#riders li').nth(1).waitFor()
  await g.locator('#riders li').nth(1).waitFor()
  await guest.click('#scoreButton')
  await guest.locator('#scoresDialog[open] .totalScore').nth(1).waitFor()
  await guest.click('#scoresDialog .x')
  await snap(host,'gates')
  await readyAll(browser)
  await h.locator('#start').click()
  await h.locator('#right:enabled').waitFor()
  await h.locator('#right').click()
  await g.locator('#impact').waitFor()
  await snap(guest,'impact')
  await g.locator('#crop:enabled').waitFor()
  await g.locator('#crop').click()
  await snap(host,'track')
  console.log('PASS playlist, priority, reconnect, gates, opponent hit and mobile controls')
  // React to the start of the actual cue. A locator's automatic retry can
  // otherwise poll as slowly as once per 500 ms and tap on the last frame.
  const gameFrame=await (await guest.locator('iframe').elementHandle()).contentFrame()
  await gameFrame.waitForFunction(()=>document.querySelector('#jump.now:enabled'),null,
    {polling:'raf',timeout:75000})
  await new Promise(resolve=>setTimeout(resolve,150))
  assert.equal(guestRider.nextHurdle,0)
  await g.locator('#jump.now:enabled').click({timeout:300})
  console.log('Touch jump at',guestRider.distance.toFixed(2),'m before fence at 880 m')
  // The actual takeoff determines the feedback. A perfect jump must pass
  // only with the corresponding server grade and the matching visible label.
  const feedback=g.locator('#jump small')
  await feedback.filter({hasText:/^(Geschafft!|Perfekt!|Knapp! \+6%|Gerissen!)$/}).waitFor()
  const age=guestRider.clearAt-guestRider.jumpAt
  assert.ok(age>=125-1e-6&&age<=640+1e-6)
  const grade=age<=195+1e-6?'risk':age>=320-1e-6&&age<=440+1e-6?'perfect':'safe'
  assert.equal(guestRider.jumpGrade,grade)
  assert.equal(await feedback.textContent(),{risk:'Knapp! +6%',perfect:'Perfekt!',safe:'Geschafft!'}[grade])
  console.log('Confirmed jump',grade,age.toFixed(2),'ms')
  assert.ok(guestRider.cleared>=1)
  assert.ok(guestRider.distance>800)
  await snap(guest,'jump')
  console.log('PASS mobile jump, second-half hurdle and server-confirmed clearance')
  // Up to 115 seconds for the last rider, plus the results and room transition.
  await h.locator('.lc-show').waitFor({timeout:135000})
  await h.locator('.lc-show:not([data-stage="0"])').waitFor()
  while(await h.locator('#nextAward').isVisible()) {
    await h.locator('#nextAward').click()
    await host.waitForTimeout(100)
  }
  await host.locator('#seriesStart').waitFor({timeout:10000})
  await guest.locator('#series .totalScore').nth(1).waitFor()
  const scores=()=>host.locator('#series .totalScore').allTextContents()
  const before=await scores()
  assert.deepEqual(before,['10','6'])
  assert.deepEqual(await guest.locator('#series .totalScore').allTextContents(),before)
  await snap(host,'scores');await snap(guest,'break')
  await host.click('#seriesStart')
  await h.locator('#riders li').nth(1).waitFor()
  await host.click('#back')
  await host.getByRole('button',{name:'Überspringen',exact:true}).click()
  await host.click('#accept')
  await host.locator('#seriesStart').waitFor()
  await host.click('#seriesStart')
  await h.locator('#start:enabled').waitFor()
  // Guests vote via the shared readiness control. Their start button can be hidden.
  await readyAll(host,guest)
  await g.locator('#start:disabled').waitFor({state:'attached'})
  assert.equal(await guest.evaluate(()=>window.PARTY.host),false)
  await host.click('#back')
  await host.getByRole('button',{name:'Überspringen',exact:true}).click()
  await host.click('#accept')
  await guest.locator('#series').getByText('Endstand',{exact:true}).waitFor()
  assert.deepEqual(await scores(),before)
  await snap(host,'end')
  await host.click('#endSeries')
  await guest.locator('#series').waitFor({state:'hidden'})
  await host.locator('#modes').waitFor()
  assert.deepEqual(errors,[])
  console.log('PASS 10 / 6, repeated game, game change, skip, final scoreboard and reset')
}
test().catch(async e=>{
  console.error(e,errors)
  for(const [p,key] of [[host,'host'],[guest,'guest']])if(p)await snap(p,key+'-error').catch(()=>{})
  process.exitCode=1
}).finally(async()=>{await browser?.close();server.kill()})
