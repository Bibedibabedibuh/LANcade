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
  assert.equal(await host.textContent('#serverState'),'Server läuft')
  assert.equal(await host.textContent('#hostAddress b'),new URL(url).host)
  const invite=await host.evaluate(()=>window.PARTY.url)
  if(invite)assert.equal(await host.textContent('#guestAddress b'),new URL(invite).host)
  else assert(await host.isHidden('#guestAddress'))
  await guest.goto(url.replace('127.0.0.1','localhost'))
  await guest.fill('#nick','Lena')
  await guest.click('#saveName')
  await host.getByText('1 Gast',{exact:true}).waitFor()
  assert(await guest.isHidden('#serverBar'))
  await host.screenshot({path:path.join(shots,'desktop-lobby.png')})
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
  await guest.close()
  await host.getByText('0 Gäste',{exact:true}).waitFor()
  assert.deepEqual(errors,[])
  console.log('PASS GUI subsystem, addresses, guests, licences, game layout and fullscreen')
}
check().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{
  await browser?.close()
  server.kill()
})
