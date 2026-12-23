// Requires Node 24+ and Playwright with Chrome. This test never runs a real
// WLAN helper. The fixture has no child-process permission and binds loopback.
const {chromium} = require('playwright')
const {fork} = require('node:child_process')
const {setTimeout:delay} = require('node:timers/promises')
const path = require('node:path')
const fs = require('node:fs')
const assert = require('node:assert/strict')

const out = path.resolve(__dirname,'../shots')
fs.mkdirSync(out,{recursive:true})
const execArgv = ['--permission','--allow-fs-read=*']
if(process.allowedNodeEnvironmentFlags.has('--allow-net'))execArgv.push('--allow-net')
const server = fork(path.join(__dirname,'wifi-fixture.mjs'),[],{execArgv,windowsHide:true})
const events = [], errors = [], guestFrames = []
server.on('message',m=>events.push(m))
const received = name => events.filter(m=>m.event===name)
async function until(name,index,timeout=5000) {
  const end = Date.now()+timeout
  while(!received(name)[index]) {
    if(Date.now()>end || server.exitCode!==null)throw Error('Missing fixture event '+name+' #'+index)
    await delay(50)
  }
  return received(name)[index]
}
async function setMode(mode) {
  const index = received('mode').length
  server.send({mode})
  assert.equal((await until('mode',index)).mode,mode)
}
const waitUrl = (page,url)=>page.waitForFunction(value=>window.PARTY?.url===value,url)
async function expectNoCredentials(page) {
  await page.waitForFunction(()=>!document.querySelector('#wifiNetworkQr').getAttribute('src'))
  for(const entry of received('start'))assert(!(await page.content()).includes(entry.password))
}
async function rejectGuest(page,action) {
  const result = await page.evaluate(action=>new Promise(resolve=>{
    const ws = new WebSocket('ws://'+location.host+'/socket/party')
    const done = status=>{ws.close();resolve(status)}
    ws.onopen = ()=>ws.send(JSON.stringify({type:'wifi',action}))
    ws.onmessage = ({data})=>{
      const m = JSON.parse(data)
      if(m.type==='error'||m.type==='wifi')done(m.type)
    }
    setTimeout(()=>done('timeout'),2500)
  }),action)
  assert.equal(result,'error','Guest command '+action+' must be denied')
}

async function run() {
  let browser
  try{
    // Cold start imports all games and indexes the public assets on Windows.
    const {port} = await until('listening',0,30000)
    const local = 'http://127.0.0.1:'+port+'/'
    const prior = 'http://10.77.0.23:'+port+'/'
    const url = 'http://192.168.221.1:'+port+'/'
    browser = await chromium.launch({channel:'chrome',headless:true})
    async function open(url,guest=false) {
      const page = await browser.newPage({viewport:guest?{width:390,height:844}:{width:1366,height:768}})
      page.setDefaultTimeout(6000)
      page.on('pageerror',err=>errors.push(err.message))
      if(guest)page.on('websocket',ws=>ws.on('framereceived',({payload})=>guestFrames.push(String(payload))))
      await page.goto(url)
      if(guest){
        await page.fill('#nick','Mika')
        await page.click('#saveName')
      }
      await page.waitForSelector('#profile')
      return page
    }

    const host = await open(local)
    const guestUrl = local.replace('127.0.0.1','localhost')
    const guest = await open(guestUrl,true)
    assert(await guest.locator('#wifiStart').isHidden())
    assert(await guest.locator('#wifiReset').isHidden())
    await rejectGuest(guest,'start')
    assert.equal(received('start').length,0)
    await host.click('#networks')
    await host.selectOption('#network',prior)
    await waitUrl(host,prior)
    assert(await host.isHidden('#copyWifi'))
    assert(await host.isVisible('#missingWifi'))
    await host.evaluate(()=>{navigator.clipboard.writeText=async link=>window.copiedLink=link})
    async function checkLinks(suffix){
      for(const [button,base] of [['#copyLink',prior],['#copyWifi',url]]){
        assert.equal(await host.textContent(button+' b'),base+suffix)
        await host.click(button)
        assert.equal(await host.evaluate(()=>window.copiedLink),base+suffix)
      }
      assert(await host.isVisible('#lanLabel'))
      assert(await host.isVisible('#wifiLabel'))
      assert(await host.isHidden('#missingWifi'))
    }
    await host.click('#invite .x')

    // Both visible codes must refer to the same ephemeral network. Save only
    // simulated credentials, for an independent QR decoder in offline tests.
    await host.click('#hosting')
    await host.click('#wifiStart')
    await waitUrl(host,url)
    await host.waitForSelector('#wifiDialog[open]')
    assert(await host.locator('#wifiJoined').isHidden())
    // Keep an ordinary LAN player and a separate, restricted hotspot guest.
    const phone=await browser.newPage({viewport:{width:390,height:844}})
    const phoneFrames=[],closed=[]
    phone.on('websocket',ws=>{
      ws.on('framereceived',({payload})=>phoneFrames.push(JSON.parse(payload)))
      ws.on('close',()=>closed.push(ws.url()))
    })
    await phone.goto(guestUrl)
    await phone.waitForSelector('#nick')
    assert(await phone.isHidden('#dashboardOpen'))
    assert(!(await phone.context().cookies()).some(c=>c.name==='lancadeDevice'))
    await phone.fill('#nick','Robin')
    await phone.click('#saveName')
    await phone.waitForSelector('#profile')
    assert(phoneFrames.some(m=>m.type==='me'&&m.playOnly&&!m.host))
    await phone.evaluate(()=>new Promise((resolve,reject)=>{
      const ws=new WebSocket('ws://'+location.host+'/socket/party')
      const timeout=setTimeout(()=>reject(Error('Missing guest pong')),5000)
      ws.onopen=()=>{
        ws.send(JSON.stringify({type:'dashboard',action:'profile'}))
        ws.send(JSON.stringify({type:'ping'}))
      }
      ws.onmessage=({data})=>{
        if(JSON.parse(data).type==='pong'){clearTimeout(timeout);ws.close();resolve()}
      }
    }))
    assert(!phoneFrames.some(m=>m.type==='dashboard'||m.type==='wifi'))
    await host.waitForSelector('#wifiJoined:visible')
    assert((await host.textContent('#wifiJoined')).includes('1 Gast'))
    const {ssid,password} = await until('start',0)
    assert.equal(ssid,'LANCADE join')
    assert.equal(await host.textContent('#wifiName'),ssid)
    for(const [selector,name] of [['#wifiNetworkQr','wifi-code.png'],['#wifiGameQr','wifi-url.png']]){
      const qr = host.locator(selector)
      await qr.waitFor()
      await qr.evaluate(img=>img.decode())
      await qr.screenshot({path:path.join(out,name),animations:'disabled'})
    }
    await host.screenshot({path:path.join(out,'wifi-fixture.png'),animations:'disabled'})
    fs.writeFileSync(path.join(out,'wifi-expected.json'),JSON.stringify({
      wifi:'WIFI:T:WPA;S:'+ssid+';P:'+password+';;',url
    }))
    await rejectGuest(phone,'stop')
    await rejectGuest(phone,'status')
    await expectNoCredentials(phone)
    await expectNoCredentials(guest)
    for(const file of ['server.mjs','party-wifi.mjs','windows/PartyWifi.exe','__lancade']){
      assert.equal((await guest.request.get(guestUrl+file)).status(),404)
    }
    assert.equal((await guest.request.post(guestUrl)).status(),405)
    assert.equal(received('closed').length,0)
    await host.click('#wifiDialog .x')
    await host.click('.qrBox')
    await checkLinks('')
    await host.click('#invite .x')
    await host.click('[data-game=kickring] .enter')
    await host.click('#share')
    await checkLinks('?spiel=kickring')
    await host.click('#inviteStartWifi')
    await host.waitForSelector('#wifiDialog[open] #wifiGameQr')
    await waitUrl(host,url+'?spiel=kickring')
    assert((await host.textContent('#wifiLink')).includes('?spiel=kickring'))
    await host.click('#wifiDialog .x')
    await host.click('#back')
    await host.click('#hosting')
    await host.click('#wifiStart')
    assert.equal(received('start').length,1)
    await host.click('#wifiStop')
    assert.equal((await until('closed',0)).reason,'stop')
    for(let i=0;i<60&&!closed.length;i++)await delay(20)
    assert(closed.some(url=>url.endsWith('/socket/party')))
    await phone.close()
    await waitUrl(host,prior)
    assert.equal(await host.textContent('#copyWifi b'),'')
    assert.equal(await host.textContent('#copyLink b'),prior)
    await expectNoCredentials(host)
    await host.locator('#wifiDialog').waitFor({state:'hidden'})

    // Network menu reset and new session credentials.
    await host.click('#hosting')
    await host.click('#wifiStart')
    await waitUrl(host,url)
    assert((await until('start',1)).password!==password)
    await host.click('#wifiDialog .x')
    await host.click('#hosting')
    await host.click('#wifiReset')
    assert.equal((await until('closed',1)).reason,'stop')
    await waitUrl(host,prior)
    await expectNoCredentials(host)

    // Starting can be cancelled even while waiting for the OS.
    await setMode('stall')
    await host.click('#hosting')
    await host.click('#wifiStart')
    await until('start',2)
    await host.click('#wifiStop')
    assert.equal((await until('closed',2)).reason,'stop')
    await expectNoCredentials(host)
    await host.locator('#wifiDialog').waitFor({state:'hidden'})

    // Protection failure must not display codes or select an unprotected IP.
    await setMode('protection')
    await host.click('#hosting')
    await host.click('#wifiStart')
    await until('closed',3)
    await host.waitForSelector('#wifiDialog[open] #wifiRetry')
    assert((await host.textContent('#wifiStatus')).trim().length>0)
    await expectNoCredentials(host)
    assert(await host.locator('#wifiGameQr').isHidden())
    await waitUrl(host,prior)
    await setMode('ok')
    await host.click('#wifiRetry')

    // Keep Wi-Fi for reloads and other host tabs. Guests cannot hold it open.
    await waitUrl(host,url)
    await host.reload()
    await waitUrl(host,url)
    await host.click('#hosting')
    await host.waitForSelector('#wifiReset')
    const other = await open(local)
    await waitUrl(other,url)
    await host.close()
    await delay(5500)
    assert.equal(received('closed').length,4)
    assert.equal(received('start').length,5)
    const t = Date.now()
    await other.close()
    const last = await until('closed',4,9000)
    assert.equal(last.reason,'stop')
    assert(last.time-t>=4750 && last.time-t<9000,'Expected a five-second grace period')
    assert(await guest.locator('#profile').isVisible())
    const restored = await open(local)
    await waitUrl(restored,prior)
    await expectNoCredentials(restored)
    // Windows may expose an adapter before its protection is verified.
    // It must not be offered as a regular LAN invitation during that gap.
    await setMode('delayed')
    await restored.click('#hosting')
    await restored.click('#wifiStart')
    await restored.waitForFunction(()=>document.querySelector('#wifiTitle').textContent.includes('ermittelt'))
    assert(!(await restored.locator('#network').evaluate((node,url)=>[...node.options].some(o=>o.value===url),url)))
    await expectNoCredentials(restored)
    await restored.click('#wifiStop')
    await restored.locator('#wifiDialog').waitFor({state:'hidden'})
    await setMode('unconfirmed')
    await restored.click('#hosting')
    await restored.click('#wifiStart')
    await waitUrl(restored,url)
    await restored.click('#wifiStop')
    await restored.waitForSelector('#wifiDialog[open] #wifiRetry')
    assert.equal(await restored.textContent('#wifiTitle'),'WLAN-Status unklar')
    await expectNoCredentials(restored)
    await waitUrl(restored,prior)
    assert(guestFrames.length>0)
    for(const data of guestFrames){
      const m = JSON.parse(data)
      assert(m.type!=='wifi')
      if(m.type==='state'){
        assert.deepEqual(m.origins,[])
        assert.equal(m.chosen,'')
        assert.equal(m.homeOrigin,undefined)
      }
      for(const entry of received('start')){
        assert(!data.includes(entry.password))
        assert(!data.includes(entry.ssid))
      }
    }
    assert.deepEqual(errors,[])
    console.log('PASS mock WLAN, two QR images, game URL, guest restrictions, reset, cancellation, protection failure, host reload and last-tab cleanup')
  }finally{
    server.kill()
    if(browser)await browser.close()
  }
}
run().catch(error=>{console.error(error);process.exitCode=1})
