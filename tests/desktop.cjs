// Check the Win32 subsystem and the host-only UI on a loopback test server.
// Inject the same flag as Desktop.cs, without requiring an interactive desktop.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {spawn} = require('node:child_process')
const {chromium} = require('playwright')
const exe = path.resolve(process.argv[2] || 'LANcade.exe')
const file = fs.readFileSync(exe)
assert.equal(file.readUInt16LE(file.readUInt32LE(60)+24+68), 2, 'Expected a Windows GUI executable')
for(const resource of ['PartyWifi.exe','party-wifi.mjs','WifiBroker','wifiDialog','hotspotSettings'])
  assert.equal(file.includes(resource),false,'Unexpected resource: '+resource)
const server = spawn(exe, ['--test'], {windowsHide:true})
const start = new Promise((resolve,reject)=>{
  const timer = setTimeout(()=>reject(Error('Server startup timeout')),15000)
  let log=''
  server.once('error',reject)
  server.stdout.on('data',d=>{
    log+=d
    const url=log.match(/Host\s+(http:\/\/127\.0\.0\.1:\d+\/)/)?.[1]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
let browser
async function check(){
  const url=await start
  const shots=path.resolve(__dirname,'../shots')
  fs.mkdirSync(shots,{recursive:true})
  const errors=[]
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({viewport:{width:1440,height:920}})
  const guest=await browser.newPage()
  for(const p of [host,guest]){
    p.setDefaultTimeout(7500)
    p.on('pageerror',e=>errors.push(e.message))
  }
  await host.addInitScript(()=>{ if(window===top)window.LANcadeDesktop=true })
  await host.goto(url)
  await host.waitForSelector('#serverBar')
  const version='v'+require('../app/package.json').version
  const title='LANcade '+version+' · Party-Lobby'
  assert.equal(await host.title(),title)
  assert.equal(await host.textContent('#lobbyVersion'),version)
  assert.equal(await host.textContent('#serverState'),'Server läuft')
  assert.equal(await host.textContent('#hostAddress b'),new URL(url).host)
  await host.click('#hosting')
  await host.locator('#invite[open]').waitFor()
  assert(await host.isVisible('#externalSettings'))
  assert.equal(await host.locator('#hotspotSettings').count(),0)
  await host.keyboard.press('Escape')
  await host.click('#miniInvite')
  await host.locator('#invite[open]').waitFor()
  assert.equal(await host.locator('#inviteStartWifi').count(),0)
  await host.keyboard.press('Escape')
  console.log('PASS LAN hosting and invitations without hotspot controls')
  await host.evaluate(()=>{window.open=(...args)=>{window.guestRequest=args}})
  await host.click('#localGuest')
  assert.deepEqual(await host.evaluate(()=>window.guestRequest),[url+'#lancade-guest','_blank','noopener'])
  await host.evaluate(()=>{delete window.open})
  const invite=await host.evaluate(()=>window.PARTY.url)
  if(invite)assert.equal(await host.textContent('#guestAddress b'),new URL(invite).host)
  else assert(await host.isHidden('#guestAddress'))
  await guest.goto(url.replace('127.0.0.1','localhost'))
  await guest.fill('#nick','Lena')
  await guest.click('#saveName')
  await host.getByText('1 Gast',{exact:true}).waitFor()
  assert(await guest.isHidden('#serverBar'))
  assert(await guest.isHidden('#localGuest'))
  assert.equal(await guest.evaluate(()=>window.PARTY.host),false)
  assert.equal(await host.evaluate(()=>window.PARTY.host),true)
  await host.screenshot({path:path.join(shots,'desktop-lobby.png')})
  const ids=await host.locator('.card[data-game]').evaluateAll(cards=>cards.map(c=>c.dataset.game))
  await host.evaluate(()=>document.fonts.ready)
  for(const width of [320,390,660,661,1024,1041,1366,1920]){
    await host.setViewportSize({width,height:920})
    const titles=await host.locator('.card[data-game] .art h3').evaluateAll(nodes=>nodes.map(el=>{
      const box=el.getBoundingClientRect(), art=el.parentElement.getBoundingClientRect()
      const size=parseFloat(getComputedStyle(el).fontSize)
      const natural=[el,...el.querySelectorAll('span')].every(part=>{
        const style=getComputedStyle(part)
        return style.transform==='none'&&style.scale==='none'
      })
      return {name:el.textContent,size,natural,fits:box.left>=art.left&&box.right<=art.right&&box.height<=size+1}
    }))
    assert.equal(titles.length,ids.length)
    for(const t of titles){
      assert.ok(Math.abs(t.size-titles[0].size)<.01,t.name+' font size at '+width)
      assert.ok(t.natural,t.name+' title distorted at '+width)
      assert.ok(t.fits,t.name+' title clipped or wrapped at '+width)
    }
  }
  await host.setViewportSize({width:1440,height:920})
  const bound=await host.locator('#keyGames [data-bind]').evaluateAll(items=>items.map(i=>i.dataset.bind))
  assert.deepEqual(ids.sort(),bound.filter(id=>id!=='lobby').sort())
  assert(ids.includes('aimgott'))
  await host.click('#lobbyKeys')
  await host.click('[data-bind=aimgott]')
  await host.locator('#keyRows [data-action=zoom]').first().waitFor()
  await host.click('#keyDone')
  await host.click('#seriesMode')
  await host.click('[data-game=aimgott] .enter')
  assert.equal(await host.locator('.orderList .gameName').first().textContent(),'Aim Gott')
  await host.click('#soloMode')
  await host.click('#help')
  await host.click('#readLicences')
  await host.locator('#licences pre').filter({hasText:'Microsoft WebView2 SDK'}).waitFor()
  await host.click('#licences .x')
  await host.click('#support .x')
  await host.click('[data-game=kickring] .enter')
  await host.frameLocator('iframe').locator('#start:enabled').waitFor()
  for(const width of [1440,1024,800]){
    await host.setViewportSize({width,height:720})
    assert(await host.evaluate(()=>{
      const bar=document.querySelector('#serverBar')
      return bar.getBoundingClientRect().top===document.querySelector('iframe').getBoundingClientRect().bottom &&
        bar.scrollWidth<=innerWidth && bar.getBoundingClientRect().bottom===innerHeight
    }), 'overlap at '+width)
  }
  await host.click('#max')
  await host.locator('#serverBar').waitFor({state:'hidden'})
  await host.click('#max')
  await host.waitForSelector('#serverBar')
  await host.click('#back')
  await host.waitForSelector('#lobbyVersion')
  assert.equal(await host.title(),title)
  await guest.close()
  await host.getByText('0 Gäste',{exact:true}).waitFor()
  assert.deepEqual(errors,[])
  console.log('PASS GUI subsystem, addresses, guests, licences, game layout and fullscreen')
}
check().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{
  await browser?.close()
  server.kill()
})
