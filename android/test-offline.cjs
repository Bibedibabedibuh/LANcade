const assert = require('node:assert/strict')
const {spawn} = require('node:child_process')
const path = require('node:path')
const fs = require('node:fs')
const {setTimeout: delay} = require('node:timers/promises')
const {chromium} = require('playwright')

async function test(dir, lan) {
  const marker = path.join(dir,'ready')
  const failed = path.join(dir,'failed')
  assert(fs.existsSync(path.join(dir,'start.cjs')) && !fs.existsSync(marker) && !fs.existsSync(failed),
    'Only test a fresh Android staging directory')
  assert(fs.existsSync(path.join(dir,'race-pack/data.json')))
  assert(fs.existsSync(path.join(dir,'../../lib/arm64-v8a/libturborally.so')))
  assert(fs.existsSync(path.join(dir,'jetoni-runtime/JetoniEngine.dll')))
  const server = spawn(process.execPath,['start.cjs','--handheld','--no-browser'],{
    cwd:dir,stdio:'inherit',env:{...process.env,LANCADE_HANDHELD_ADDRESS:lan||'',
      LANCADE_TEST_JETONI:path.resolve(__dirname,'../jetoni/JetoniEngine.exe'),
      LANCADE_TEST_RALLY:path.resolve(__dirname,'../resources/turbo-rally/windows-x64/fun_tracks_recomp.exe')}})
  let browser
  try {
    for(let i=0;i<1200&&!fs.existsSync(marker);i++) {
      if(server.exitCode!==null)throw Error('Android test server exited before startup: '+server.exitCode)
      if(fs.existsSync(failed)) throw Error(fs.readFileSync(failed,'utf8'))
      await delay(50)
    }
    assert(fs.existsSync(marker),'Android test server did not start in 60 seconds')
    const [port,key] = fs.readFileSync(marker,'utf8').split(' ')
    const url = 'http://127.0.0.1:'+port+'/'
    assert.equal((await fetch(url)).status,403)
    browser = await chromium.launch({channel:'chrome',headless:true})
    const page = await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:833,height:468},
      userAgent:'Mozilla/5.0 (Linux; Android 13; wv) AppleWebKit/537.36 Chrome/109.0.0.0 Safari/537.36 LANcadeHandheld/1'})
    await page.context().addCookies([{url,name:'lcOffline',value:key,httpOnly:true,sameSite:'Strict'}])
    page.setDefaultTimeout(8000)
    const errors = []
    page.on('pageerror',err=>errors.push(err.message))
    await page.goto(url)
    await page.waitForSelector('.enter:enabled')
    const cards = await page.locator('#gameCards article:not([data-incompatible])').evaluateAll(nodes=>nodes.map(el=>el.dataset.game))
    assert.equal(cards.length,25)
    assert(cards.includes('vectorfall'))
    assert(cards.includes('jetoni'))
    assert(cards.includes('funtracks'))
    assert.equal(await page.locator('#hostingActions').isVisible(),false)
    assert.equal(await page.locator('#handheldAddress').isVisible(),!!lan)
    assert.equal(await page.locator('#handheldTV').isVisible(),!!lan)
    assert.equal((await page.request.get(url+'tv')).status(),403)
    const reader=fs.readFileSync(path.join(dir,'../companion.js'),'utf8').trim()
    const snapshot=(action='')=>page.evaluate(reader+'('+JSON.stringify(action)+')')
    const panel=await browser.newPage({viewport:{width:538,height:468}})
    panel.on('pageerror',err=>errors.push(err.message))
    await panel.setContent(fs.readFileSync(path.join(dir,'../party-display.html'),'utf8'))
    const refresh=async()=>{
      const state=await snapshot()
      await panel.evaluate(value=>window.update(value),state)
      return state
    }
    const lobby=await refresh()
    assert.equal(lobby.offline,!lan)
    assert.deepEqual(lobby.games.map(g=>g.id),cards)
    assert.equal(await panel.getByRole('button',{name:'Chat'}).isVisible(),!!lan)
    await panel.getByRole('button',{name:'Spiele',exact:true}).click()
    assert.equal(await panel.locator('#list a').count(),cards.length)
    await page.tap('#profile')
    assert.equal(await page.locator('#dashboardOpen').isVisible(),!!lan)
    assert.equal(await page.locator('#hostSettings').isVisible(),false)
    assert.equal(await page.locator('#loginBrowser').getAttribute('target'),'_self')
    assert.equal((await snapshot()).locked,true)
    await page.tap('#cancelName')
    if(lan) {
      const address=await page.locator('#handheldAddress b').textContent()
      assert.equal(address.split(':')[0],lan)
      const guestUrl='http://'+address+'/'
      await page.tap('#handheldTV')
      assert.equal(await page.locator('#tvLink b').textContent(),guestUrl+'tv')
      const tv=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:832,height:468},
        userAgent:'Mozilla/5.0 (Linux; Android 13; wv) AppleWebKit/537.36 Chrome/130 Safari/537.36 LANcadeTV/1'})
      tv.setDefaultTimeout(10000)
      tv.on('pageerror',err=>errors.push(err.message))
      await tv.goto(guestUrl+'tv')
      await tv.waitForSelector('#broadcast[data-phase=lobby]')
      assert.equal(await tv.locator('#tvFull').count(),0)
      await page.locator('#tvCount').filter({hasText:'1 verbunden'}).waitFor()
      assert.equal(await page.locator('#total').textContent(),'1 online')
      await page.locator('#invite .x').click()
      await page.tap('#handheldAddress')
      assert.equal(await page.locator('#copyLink b').textContent(),guestUrl)
      await page.locator('#invite .x').click()
      const guest=await browser.newPage()
      guest.on('pageerror',err=>errors.push(err.message))
      guest.setDefaultTimeout(10000)
      await guest.goto(guestUrl)
      await guest.fill('#nick','LANTest')
      await guest.click('#saveName')
      await guest.locator('#who').waitFor({state:'hidden'})
      assert.equal(await guest.evaluate(()=>PARTY.host),false)
      assert.equal(await guest.locator('#handheldAddress').isVisible(),false)
      assert.equal(await guest.locator('#handheldTV').isVisible(),false)
      assert.equal(await guest.locator('[data-incompatible] .enter:disabled').count(),0)
      const enter='[data-game=brickstorm] .enter'
      await snapshot('game-brickstorm')
      await guest.click(enter)
      for (const player of [page,guest]) await player.waitForFunction(()=>PARTY.ready?.players.length===2)
      await page.frameLocator('#game iframe').locator('#readyToggle').waitFor()
      const room=await refresh()
      assert.equal(room.game,'brickstorm')
      assert.equal(room.players.length,2)
      assert(room.controls.length>0)
      assert(await panel.locator('#ready').isVisible())
      await snapshot('ready')
      await page.frameLocator('#game iframe').locator('#readyToggle[aria-pressed=true]').waitFor()
      await require('../tests/ready-all.cjs')(page,guest)
      await page.frameLocator('#game iframe').locator('#start').click()
      for (const player of [page,guest]) await player.frameLocator('#game iframe').locator('#play').waitFor()
      await tv.waitForSelector('#broadcast[data-phase=play]')
      await tv.locator('#tvPlayer').filter({hasText:/\S/}).waitFor()
      assert.equal(await tv.evaluate(()=>PARTY.watching&&!PARTY.host),true)
      console.log('OK Android LAN · LANcade TV folgt ohne Spielerplatz')
      assert.equal((await refresh()).canReady,false)
      await panel.getByRole('button',{name:'Tasten'}).click()
      assert(await panel.locator('.line').count()>0)
      console.log('OK Android Zweitdisplay · Auswahl, Spieler, Bereit und Tasten')
      console.log('OK Android LAN · '+address+' · Host + Gast spielen BRICKSTORM')
    } else for (const game of cards) {
      await page.tap('[data-game="'+game+'"] .enter')
      const frame = page.frameLocator('#game iframe')
      await frame.locator('body[data-ui="'+game+'"]').waitFor({state:'attached'})
      await frame.locator('.lc-start:visible, .room-lobby:visible, .lc-setup:visible').first().waitFor()
      if(game==='vectorfall'){
        await require('../tests/ready-all.cjs')(page)
        await frame.locator('#start').click()
        await frame.locator('#flight').waitFor()
        await frame.locator('#clock').filter({hasText:/0:0[1-8]/}).waitFor({timeout:20000})
      }
      if(game==='funtracks'){
        await require('../tests/ready-all.cjs')(page)
        await frame.locator('#start').click()
        await frame.locator('#play').waitFor({timeout:20000})
      }
      if(game==='jumpprix'){
        assert.deepEqual(await frame.locator('#contest option').evaluateAll(nodes=>nodes.map(el=>el.value)),['mixed','speed','missions'])
        assert.equal(await frame.locator('#track').count(),0)
        await require('../tests/ready-all.cjs')(page)
        await frame.locator('#start').click()
        await frame.locator('#snes[data-engine="wasm"]').waitFor({timeout:30000})
        await frame.locator('#snes').evaluate(async canvas=>{
          const value=Number(canvas.dataset.frame||0)
          for(let i=0;i<300;i++){
            if(Number(canvas.dataset.frame)>value+5)return
            await new Promise(resolve=>requestAnimationFrame(resolve))
          }
          throw Error('Jump Prix: Kein Bildfortschritt')
        })
      }
      console.log('OK',game)
      await page.goto(url)
      await page.waitForSelector('.enter:enabled')
    }
    assert.deepEqual(errors,[])
  } finally {
    await browser?.close()
    server.kill()
    await new Promise(resolve=>server.exitCode !== null || server.signalCode !== null ? resolve() : server.once('exit',resolve))
    for (const name of [marker,failed]) if (fs.existsSync(name)) fs.unlinkSync(name)
  }
}

const dir=path.resolve(process.argv[2])
test(dir).then(()=>process.env.LANCADE_TEST_ANDROID_LAN
  ? test(dir,process.env.LANCADE_TEST_ANDROID_LAN) : undefined
).catch(err=>{console.error(err);process.exitCode=1})
