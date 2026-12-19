// Node 24+, Playwright and local Chrome. Optional first argument: LANcade.exe.
// The server listens only on loopback. QR URLs are checked without contacting
// a LAN adapter. The test visits their path on localhost in a guest profile.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const {setTimeout:pause}=require('node:timers/promises')
const fs=require('node:fs')
const path=require('node:path')

const source=path.resolve(__dirname,'../app/server.mjs')
const out=path.resolve(__dirname,'../shots')
const exe=process.argv[2] && path.resolve(process.argv[2])
const card='[data-game="jetoni"]'
const errors=[]
fs.mkdirSync(out,{recursive:true})

async function until(test,label){
  const end=Date.now()+8500
  while(!test()){
    if(Date.now()>end)throw new Error('Timeout waiting for '+label)
    await pause(40)
  }
}
async function snap(page,name){
  await pause(320)
  await page.screenshot({path:path.join(out,'jetoni-'+name+'.png'),animations:'disabled',fullPage:true})
}
function start(child){
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('No local LANcade test server')),12000)
    let output=''
    child.once('error',e=>{clearTimeout(timer);reject(e)})
    child.stderr.on('data',data=>errors.push(String(data)))
    child.stdout.on('data',data=>{
      output+=data
      const url=output.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
      if(url){clearTimeout(timer);resolve(url)}
    })
  })
}
async function player(browser,url,name,width,height,touch=false){
  const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch})
  const frame=page.frameLocator('#game iframe')
  const p={page,frame,d:undefined,drops:[],connections:0}
  p.wait=(predicate,label)=>until(()=>p.d&&predicate(p.d),name+' '+label)
  page.setDefaultTimeout(8500)
  page.on('pageerror',e=>errors.push(name+' '+e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(name+' '+m.text())})
  page.on('response',r=>{if(r.status()>=400)errors.push(name+' HTTP '+r.status()+' '+r.url())})
  const check=u=>{
    const a=new URL(u),origin=new URL(url)
    if(a.host!==origin.host||a.pathname==='/api')errors.push('Unexpected request '+a.host+a.pathname)
  }
  page.on('request',req=>{if(/^https?:/.test(req.url()))check(req.url())})
  page.on('websocket',ws=>{
    check(ws.url())
    if(!ws.url().endsWith('/socket/jetoni'))return
    const connection=++p.connections
    ws.on('framereceived',({payload})=>{
      if(connection!==p.connections)return
      const d=JSON.parse(payload)
      if(d.error)errors.push(name+' '+d.error)
      if(d.key||d.urls)errors.push('Standalone credentials or address list in game state')
      p.d=d
      for(const e of d.events||[])if(e.type==='drop'&&e.a===d.me)p.drops.push(e.b)
    })
  })
  await page.goto(url)
  if(!touch)await page.click('#profile')
  await page.fill('#nick',name)
  if(touch)await page.tap('#saveName')
  else await page.click('#saveName')
  await page.locator('#who').waitFor({state:'hidden'})
  return p
}

async function main(){
  const server=spawn(exe||process.execPath,exe?['--test']:[source,'--test'],{
    cwd:path.dirname(exe||source),windowsHide:true
  })
  let browser,host,guest
  try{
    const url=await start(server)
    const guestUrl=url.replace('127.0.0.1','localhost')
    browser=await chromium.launch({channel:'chrome',headless:true})
    host=await player(browser,url,'Jörg',1440,900)
    guest=await player(browser,guestUrl,'Lena',390,844,true)
    const h=host.frame,g=guest.frame
    assert(await guest.page.locator(card+' .enter').isDisabled())
    await host.page.click(card+' .enter')
    await host.wait(d=>d.mode==='demo'&&d.training,'training')
    await h.locator('#goods .goods').first().waitFor()
    assert.equal(host.d.me,0)
    assert.equal(host.d.players[0].name,'Jörg')
    assert.equal(host.d.players.filter(p=>p.bot).length,3)
    assert.equal(host.d.startCash,50)
    await snap(host.page,'training')

    await host.page.click('#share')
    await host.page.waitForSelector('#invite[open]')
    const link=await host.page.evaluate(()=>window.PARTY.url)
    if(link){
      assert.equal(new URL(link).search,'?spiel=jetoni')
      await host.page.locator('#bigQr').evaluate(img=>img.decode())
      assert(await host.page.evaluate(()=>document.querySelector('#bigQr').src===window.PARTY.qr()))
      await snap(host.page,'qr')
      await host.page.locator('#bigQr').screenshot({path:path.join(out,'jetoni-code.png')})
    }
    await host.page.click('#invite .x')
    await guest.page.tap(card+' .enter')
    await guest.wait(d=>d.mode==='lobby'&&d.me===1,'seat')
    await h.locator('#start:enabled').waitFor()
    await g.locator('#waiting').waitFor()
    assert.equal(await g.locator('#start').count(),0)
    assert.deepEqual(guest.d.players.map(p=>p.name),['Jörg','Lena'])
    if(link){
      await h.locator('#qr').evaluate(img=>img.decode())
      assert.equal(await h.locator('#qr').getAttribute('src'),await host.page.evaluate(()=>window.PARTY.qr()))
      await h.locator('#partyInvite').click()
      await host.page.waitForSelector('#invite[open] #bigQr')
      await host.page.click('#invite .x')
    }
    const direct=guestUrl+(link?new URL(link).search:'?spiel=jetoni')
    const other=await player(browser,direct,'Tobi',800,920,true)
    await other.wait(d=>d.mode==='lobby'&&d.me===2,'direct join')
    await host.wait(d=>d.players.length===3,'third seat')
    await snap(host.page,'lobby')
    await other.frame.locator('#leave').tap()
    await other.page.waitForSelector('#home:visible')
    await host.wait(d=>d.players.length===2,'guest quit')
    await h.locator('#mins').fill('20min')
    assert.equal(await g.locator('#rubberBand').count(),0)
    assert(await h.locator('#rubberBand').isChecked())
    await h.locator('#rubberBand').uncheck()
    await h.locator('#startCash').fill('35')
    await h.locator('#start').click()
    for(const p of [host,guest]){
      await p.wait(d=>d.mode==='run'&&d.players.length===2,'round')
      assert.equal(p.d.startCash,35)
      assert.equal(p.d.rubberBand,false)
      assert.equal(p.d.minutes,20)
      assert.equal(p.d.players[p.d.me].cash,35)
      await p.frame.locator('#overlay').waitFor({state:'hidden'})
      await p.frame.locator('#board').waitFor()
    }
    assert(await g.locator('#restart').isHidden())
    await other.page.waitForSelector(card+' .enter:disabled')
    assert.match(await other.page.textContent(card+' .enter'),/Nächste Runde/)
    await snap(host.page,'table')
    await snap(guest.page,'handy')
    await h.locator('#drop').press('ArrowLeft')
    await h.locator('#drop').press('Space')
    await until(()=>host.drops.length,'keyboard launch')
    assert.deepEqual(host.drops,[1])
    await g.locator('#tray').tap()
    await guest.wait(d=>d.holdUntil>d.clock,'touch catch tray')
    await g.locator('#drop').tap()
    await until(()=>guest.drops.length,'touch launch')
    await h.locator('[data-product="beer"]').click()
    await h.locator('[data-send="1"]').click()
    await guest.wait(d=>d.fx.alcohol>0&&d.fx.cap===2,'targeted purchase')
    assert.equal(guest.d.fx.debuffs,1)
    assert(guest.d.fx.debuffWait>0&&guest.d.fx.debuffWait<=12000)
    await h.locator('[data-product="whiskey"]').click()
    const locked=h.locator('[data-send="1"].waiting:disabled')
    await locked.waitFor()
    assert.match(await locked.locator('.slotsTaken').textContent(),/1\/2 Debuffs/)
    assert.match(await locked.locator('b').textContent(),/\d+ s/)
    await snap(host.page,'cooldown')
    await h.locator('#close').click()
    await snap(host.page,'game')
    await snap(guest.page,'mobile')
    await g.locator('#pocketShop').tap()
    await g.locator('#mobileGoods [data-product="coffee"]').tap()
    await g.locator('[data-send="1"]').tap()
    await guest.wait(d=>d.fx.alcohol===0&&d.fx.cap===3,'mobile shop')
    assert.equal(guest.d.fx.debuffs,0)
    assert(guest.d.fx.cureWait>0&&guest.d.fx.cureWait<=6000)

    const round=guest.d.round,connections=guest.connections
    await guest.page.reload()
    await guest.wait(d=>guest.connections>connections&&d.mode==='run'&&d.me===1,'reconnect')
    assert.equal(guest.d.round,round)
    assert.equal(guest.d.players[1].name,'Lena')
    assert.equal(guest.d.players.length,2)
    await g.locator('#board').waitFor()
    await h.locator('#restart').click()
    await h.locator('#restartNow').click()
    await host.wait(d=>d.round!==round&&d.mode==='run'&&d.players.every(p=>p.cash===35),'restart')
    await guest.wait(d=>d.round===host.d.round,'restart broadcast')
    assert.equal(guest.d.fx.debuffWait,0)
    assert.equal(guest.d.fx.buffWait,0)
    await h.locator('[data-gift="1"]').click()
    await h.locator('#sum').fill('35')
    await h.locator('#send').click()
    for(const p of [host,guest]){
      await p.wait(d=>d.mode==='done'&&d.survivor===1,'last player wins')
      await p.frame.locator('.champ').waitFor()
      assert.equal(await p.frame.locator('.champ').textContent(),'Lena')
    }
    await snap(host.page,'finale')
    await g.locator('#again').tap()
    await host.wait(d=>d.players[1].ready,'rematch request')
    await h.locator('#again').click()
    await g.locator('#waiting').waitFor()
    await h.locator('#start:enabled').waitFor()
    await other.page.waitForSelector(card+' .enter:enabled')
    await h.locator('#rubberBand').check()
    await h.locator('#start').click()
    await guest.wait(d=>d.mode==='run'&&d.rubberBand===true,'re-enable catch-up')
    await host.page.click('#back')
    await host.page.waitForSelector('#home:visible')
    await host.page.click(card+' .end')
    await host.page.click('#accept')
    await guest.page.waitForSelector('#home:visible')
    await guest.page.waitForSelector(card+' .enter:disabled')
    assert.equal(await guest.page.locator('iframe').count(),0)
    assert.equal(await guest.page.locator('#username').textContent(),'Lena')
    assert.deepEqual(errors,[])
    console.log('PASS Jetoni Wars Finale: training, invitation, direct join, touch and keyboard, shop, reload, restart, win, rematch, room closure')
  }catch(error){
    if(host)await snap(host.page,'error-host').catch(()=>{})
    if(guest)await snap(guest.page,'error-guest').catch(()=>{})
    if(errors.length)console.error(errors)
    throw error
  }finally{
    server.kill()
    if(browser)await browser.close()
  }
}
main().catch(error=>{console.error(error);process.exitCode=1})
