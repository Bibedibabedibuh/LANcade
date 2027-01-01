// Playwright with Chrome. Test the actual server or a packaged Windows build.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {spawn}=require('node:child_process')
const readyAll=require('./ready-all.cjs')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
  {cwd:path.resolve(__dirname,'..'),windowsHide:true})
let browser
const errors=[]
const address=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),15000)
  server.on('error',reject)
  server.stderr.on('data',d=>errors.push(String(d)))
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
async function player(url,name){
  const page=await browser.newPage(name?{viewport:{width:360,height:740},hasTouch:true,isMobile:true}:{viewport:{width:1366,height:840}})
  page.setDefaultTimeout(10000)
  page.on('pageerror',e=>errors.push(e.stack||e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  await page.addInitScript(()=>{
    if(window===parent)return
    window.WebSocket=class extends WebSocket{
      constructor(...args){
        super(...args)
        if(!String(args[0]).includes('/socket/tauziehen'))return
        window.duelSocket=this
        this.addEventListener('message',e=>{
          const msg=JSON.parse(e.data)
          if(msg.type==='state')window.duel=msg.state
        })
      }
    }
  })
  await page.goto(name?url.replace('127.0.0.1','localhost'):url)
  if(name){
    if(name==='Blau')await page.click('#who .language')
    await page.fill('#nick',name)
    await page.click('#saveName')
    await page.waitForSelector('#who',{state:'hidden'})
  }
  await page.click('[data-game=tauziehen] .enter')
  await page.frameLocator('#game iframe').locator('#readyToggle').waitFor()
  await page.waitForSelector('#roomLoad',{state:'hidden'})
  return page
}
async function rematch(host,h){
  if(await h.isVisible('#skipReport'))await h.click('#skipReport')
  await h.waitForSelector('#finishReport:visible, #again:visible')
  if(await h.isVisible('#finishReport'))await h.click('#finishReport')
  await h.waitForSelector('#again:visible',{timeout:20000})
  await h.click('#again')
  await host.frameLocator('#game iframe').locator('#readyToggle[aria-pressed=false]').waitFor()
  await h.waitForSelector('#start:disabled')
}
async function solo(host){
  const h=host.frames()[1],viewport=host.viewportSize()
  await h.locator('#room-page-2').scrollIntoViewIfNeeded()
  await h.waitForSelector('[data-bot-action=add]:enabled')
  assert(await h.isDisabled('#start'))
  await host.setViewportSize({width:390,height:844})
  await h.click('[data-bot-action=fill]')
  await h.waitForSelector('[data-bot-action=add]:disabled')
  assert.equal(await h.locator('.seat:not(.empty)').count(),12)
  assert(await h.evaluate(()=>document.querySelector('#setup').scrollWidth<=document.querySelector('#setup').clientWidth+1))
  for(let i=10;i>=0;i--){
    await h.click('[data-bot-action=remove]')
    await h.waitForFunction(count=>document.querySelector('.lc-bot-count b').textContent===String(count),i)
  }
  assert(await h.isDisabled('[data-bot-action=remove]'))
  await host.setViewportSize(viewport)
  await h.click('[data-bot-action=add]')
  const bot=h.locator('.seat:not(.me)').filter({has:h.locator('.room-bot-name')})
  await bot.locator('select.room-skill').waitFor()
  assert.equal(await bot.locator('select.room-skill').inputValue(),'1')
  assert.equal(await bot.locator('small').filter({hasText:/^BOT$/}).count(),1)
  assert(await h.isHidden('#bot'))
  assert(await h.isDisabled('#start'))
  await readyAll(host)
  assert.equal(await host.frameLocator('#game iframe').locator('#readyCount').textContent(),'1 / 1')
  // The host can be ready alone, but the banner must still say a rival is missing.
  await h.click('[data-bot-action=remove]')
  await h.waitForSelector('#start:disabled')
  await host.frameLocator('#game iframe').locator('#readyHint').filter({hasText:'Bot'}).waitFor()
  await h.click('[data-bot-action=add]')
  await host.frameLocator('#game iframe').locator('#readyHint').filter({hasText:'Du kannst starten'}).waitFor()
  await h.click('#start')
  await h.waitForSelector('#pull:enabled')
  // Let the opponent win on its own. The old balancing bot would wait forever.
  await h.waitForSelector('#results:visible')
  assert.equal(await h.textContent('#hits'),'0')
  assert.deepEqual((await h.locator('#scoreLeft,#scoreRight').allTextContents()).map(Number).sort((a,b)=>a-b),[0,18])
  await rematch(host,h)
  await h.locator('#room-page-2').scrollIntoViewIfNeeded()
  await h.click('[data-bot-action=remove]')
  await h.locator('.room-lobby-count').filter({hasText:'1/12'}).waitFor()
  assert.equal(await h.locator('.seat:not(.empty)').count(),1)
  assert.equal(await h.locator('.seat.empty').count(),1)
  assert(await h.isDisabled('#start'))
  console.log('PASS Tauziehen solo, fill and remove on mobile, independent bot victory and rematch')
}
async function run(){
  const url=await address
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await player(url)
  await solo(host)
  const [phone,third]=await Promise.all([player(url,'Blau'),player(url,'Lena')])
  const h=host.frames()[1],m=phone.frames()[1]
  await m.locator('#room-page-2').scrollIntoViewIfNeeded()
  await h.click('[aria-controls="room-page-help"]')
  await h.click('details[data-topic="mode"] summary')
  await h.waitForSelector('#bot:visible')
  await h.click('[aria-controls="room-page-0"]')
  assert(await m.isHidden('#botControls'))
  assert.equal(await h.locator('.seat').count(),4)
  assert.equal(await m.locator('.seat.me strong').textContent(),'Blau · You')
  assert.equal(await phone.frameLocator('#game iframe').locator('#readyToggle').textContent(),'Ready?')
  assert.equal(await host.frameLocator('#game iframe').locator('#readyToggle').textContent(),'Bereit?')
  assert.equal(await h.locator('#start').isEnabled(),false)
  for(const page of [phone,host])assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await h.click('.room-player-keys')
  await host.click('#keyRows [data-action="pull"] [data-slot="0"]')
  await host.keyboard.press('KeyV')
  await host.click('#keyGamepad')
  await host.click('#keyRows [data-action="pull"] [data-slot="0"]')
  await host.selectOption('#keyNote select','Pad2')
  await host.keyboard.press('Escape')
  await host.waitForSelector('#keySettings',{state:'hidden'})
  await h.evaluate(()=>{
    window.padDown=false
    const buttons=Array.from({length:17},(_,i)=>({
      get pressed(){return i===2&&window.padDown},
      get value(){return Number(this.pressed)}
    }))
    const pad={mapping:'standard',connected:true,index:0,axes:[0,0,0,0],buttons}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
  })
  await readyAll(host,phone,third)
  await h.click('#start')
  await h.waitForSelector('#pull:disabled')
  await host.focus('#game iframe')
  await host.keyboard.down('KeyV')
  await h.evaluate(()=>window.padDown=true)
  await m.waitForSelector('#pull:enabled')
  await h.waitForFunction(()=>duel.elapsed>120)
  await host.keyboard.down('KeyV')
  await host.keyboard.up('KeyV')
  await h.evaluate(()=>window.padDown=false)
  await h.locator('#pull .keyboard').filter({hasText:'V'}).waitFor()
  await h.locator('#pull .pad').filter({hasText:'X'}).waitFor()
  assert.equal(await h.textContent('#hits'),'0')
  await phone.screenshot({path:'shots/tauziehen-mobile.png'})
  await host.screenshot({path:'shots/tauziehen-game.png'})
  await m.click('#pull')
  await m.locator('#hits').filter({hasText:'1'}).waitFor()
  await host.focus('#game iframe')
  await host.keyboard.press('Space')
  // Measure from before the press. The server clock stops at the post, even
  // if the browser receives the final frame before the key command returns.
  const activeTime=()=>h.evaluate(()=>duel.elapsed)
  const waitNext=async(since)=>h.waitForFunction(
    t=>duel.phase==='finished'||duel.elapsed>=t+80,since??await activeTime())
  await waitNext()
  assert.equal(await h.textContent('#hits'),'0')
  await host.keyboard.down('KeyV')
  await h.waitForFunction(()=>document.querySelector('#hits').textContent==='1')
  await waitNext()
  await host.keyboard.down('KeyV')
  await host.keyboard.up('KeyV')
  await waitNext()
  assert.equal(await h.textContent('#hits'),'1')
  await h.evaluate(()=>window.padDown=true)
  await h.waitForFunction(()=>document.querySelector('#hits').textContent==='2')
  await waitNext()
  await h.evaluate(()=>window.padDown=false)
  assert.equal(await h.textContent('#hits'),'2')
  const lead=()=>h.evaluate(()=>Math.abs(duel.totals.left-duel.totals.right))
  for(let i=0;i<45&&await lead()<17;i++){
    await host.keyboard.press('KeyV')
    await waitNext()
  }
  assert.equal(await lead(),17)
  await h.waitForFunction(()=>Math.abs(duel.pull)===17/18)
  await h.evaluate(()=>duelSocket.close())
  await m.waitForSelector('#pause:visible')
  const frozen=await m.evaluate(()=>[duel.elapsed,duel.pull,duel.totals])
  await h.waitForSelector('#pull:enabled')
  await m.waitForSelector('#pause',{state:'hidden'})
  assert.deepEqual(await h.evaluate(()=>[duel.pull,duel.totals]),frozen.slice(1))
  assert(await h.evaluate(()=>duel.epoch===1))
  await waitNext()
  assert(await h.evaluate(()=>document.querySelector('#personal small').textContent===
    (1000*Number(document.querySelector('#hits').textContent)/duel.elapsed).toFixed(1)+'/s'))
  for(let i=0;i<2&&await lead()<18;i++){
    const since=await activeTime()
    await host.keyboard.press('KeyV')
    await waitNext(since)
  }
  assert.equal(await lead(),18)
  await h.waitForSelector('#results:visible')
  await m.waitForSelector('#results:visible')
  const end=f=>f.evaluate(()=>[duel.winner,duel.totals,duel.players.map(p=>p.rank)])
  assert.deepEqual(await end(h),await end(m))
  assert(+await h.textContent('#hits')>=18)
  await rematch(host,h)
  assert.equal(await host.frameLocator('#game iframe').locator('#readyCount').textContent(),'0 / 3')
  assert.deepEqual(errors.slice(0,3),[])
  console.log('PASS Tauziehen, English phone, German host, bot, tap, remap, key repeat, win, rematch')
}
run().catch(e=>{console.error(e,errors.slice(0,3));process.exitCode=1})
 .finally(async()=>{await browser?.close();server.kill()})
