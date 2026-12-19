// Headless Chrome, isolated profiles, loopback only. Optional argument: LANcade.exe.
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {setTimeout:sleep}=require('node:timers/promises')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const source=path.resolve(__dirname,'../app/server.mjs')
const out=path.resolve(__dirname,'../shots')
fs.mkdirSync(out,{recursive:true})
const server=spawn(exe||process.execPath,exe?['--test']:[source,'--test'],{windowsHide:true})
const errors=[],sent=[]
let browser,host,guest,log=''
server.stderr.on('data',d=>errors.push(String(d)))
server.stdout.on('data',d=>log+=d)
async function until(test,label){
  for(let n=0;n<200;n++){
    if(errors.length)throw Error(errors.join('\n'))
    const value=test()
    if(value)return value
    await sleep(50)
  }
  throw Error('Timeout '+label)
}
const choose=(p,id)=>p.click('#keyGames [data-bind="'+id+'"]')
const slot=(action,index=0)=>'#keyRows [data-action="'+action+'"] [data-slot="'+index+'"]'
const label=(p,game,id)=>p.evaluate(([g,k])=>PARTY.keys.label(g,k),[game,id])
async function bind(p,action,key,index=0){
  await p.click(slot(action,index));await p.keyboard.press(key)
}
async function name(p,nick){
  if(await p.isVisible('#profile')&&!(await p.isVisible('#who')))await p.click('#profile')
  await p.fill('#nick',nick);await p.click('#saveName')
  await p.waitForSelector('#who',{state:'hidden'})
  await p.waitForSelector('#profile')
}
const snap=(p,file)=>p.screenshot({path:path.join(out,file+'.png'),animations:'disabled'})
async function done(p){
  await p.click('#keyDone')
  await p.waitForSelector('#keySettings',{state:'hidden'})
}
async function main(){
  const url=await until(()=>log.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0],'server')
  browser=await chromium.launch({channel:'chrome',headless:true})
  host=await browser.newPage({viewport:{width:1366,height:768}})
  guest=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  for(const p of [host,guest]){
    p.setDefaultTimeout(9500)
    p.on('pageerror',e=>errors.push(e.message))
  }
  host.on('websocket',ws=>{
    if(!ws.url().endsWith('/party'))ws.on('framesent',e=>sent.push(JSON.parse(e.payload)))
  })
  await host.goto(url);await host.waitForSelector('#profile')
  await name(host,'Chris')
  await guest.goto(url.replace('127.0.0.1','localhost'))
  await name(guest,'Sam')
  await host.click('#lobbyKeys')
  await choose(host,'kickring')
  await bind(host,'up','a')
  assert.equal(await label(host,'kickring','left'),'W / ←')
  assert.equal(await label(host,'kickring','up'),'A / ↑')
  await host.click('#keyReset')
  assert.equal(await label(host,'kickring','up'),'W / ↑')
  await bind(host,'up','i')
  await bind(host,'play','v',1)
  await bind(host,'play','Delete',1)
  assert.equal(await label(host,'kickring','play'),'Leertaste')
  await bind(host,'play','Escape')
  assert(await host.isVisible('#keySettings'))
  await choose(host,'dagebaem')
  await bind(host,'normal','g')
  await choose(host,'jetoni')
  await bind(host,'slot4','b')
  await bind(host,'drop','x')
  await host.mouse.move(10,10)
  await snap(host,'keys-jetoni')
  await done(host)
  await host.reload();await host.waitForSelector('#profile')
  assert.equal(await label(host,'kickring','up'),'I / ↑')
  assert.equal(await label(host,'dagebaem','normal'),'G')
  assert.equal(await label(host,'jetoni','drop'),'X / Leertaste')
  await name(host,'Zoe')
  assert.equal(await label(host,'dagebaem','normal'),'J')
  await name(host,'Chris')
  assert.equal(await label(host,'dagebaem','normal'),'G')
  await guest.tap('#lobbyKeys')
  assert.equal(await guest.getAttribute('[data-bind=lobby]','aria-pressed'),'true')
  await choose(guest,'kickring')
  assert.equal(await label(guest,'kickring','up'),'W / ↑')
  await bind(guest,'up','u')
  await snap(guest,'keys-guest')
  for(const [width,height] of [[320,600],[844,390],[390,844]]){
    await guest.setViewportSize({width,height})
    await choose(guest,'jetoni')
    assert(await guest.evaluate(()=>{
      const d=document.getElementById('keySettings'),r=document.getElementById('keyRows')
      return d.scrollWidth<=d.clientWidth+1&&r.scrollWidth<=r.clientWidth+1&&d.scrollHeight<=d.clientHeight+1
    }),'Layout '+width)
  }
  await done(guest)
  assert.equal(await label(host,'kickring','up'),'I / ↑')
  const h=host.frameLocator('iframe')
  const start=async(game,target)=>{
    await host.click('[data-game="'+game+'"] .enter')
    if(game!=='jetoni')await h.locator(game==='kickring'?'#start:enabled':'#playBtn:enabled').click()
    await h.locator(target).first().waitFor()
    await host.click('#gameKeys')
    assert.equal(await host.getAttribute('[data-bind="'+game+'"]','aria-pressed'),'true')
  }
  const exit=async game=>{
    await host.click('#back')
    await host.click('[data-game="'+game+'"] .end')
    await host.click('#accept')
    await host.waitForSelector('[data-game="'+game+'"] .end',{state:'hidden'})
  }
  async function check(old,key,match){
    await host.waitForFunction(()=>document.activeElement?.tagName==='IFRAME')
    sent.length=0
    await host.keyboard.down(old);await sleep(175);await host.keyboard.up(old)
    assert(!sent.some(match),'old binding still active '+old)
    await host.keyboard.down(key)
    await until(()=>sent.some(match),'new binding '+key)
    await host.keyboard.up(key)
  }
  await start('kickring','body.playing')
  await bind(host,'pause','t')
  await done(host)
  await check('w','i',m=>m.type==='input'&&m.y<0)
  await check('p','t',m=>m.type==='pause')
  await exit('kickring')
  await start('dagebaem','#matchHud')
  await done(host)
  await check('j','g',m=>m.type==='input'&&m.normal)
  await exit('dagebaem')
  await start('jetoni','#goods .goods')
  sent.length=0
  await bind(host,'trayLeft','h')
  assert(!sent.some(m=>m.cmd==='tray'||m.cmd==='drop'))
  await done(host)
  await check('4','b',m=>m.cmd==='drop'&&m.lane===3)
  await check('a','h',m=>m.cmd==='tray')
  await host.click('#gameKeys')
  await host.click('#keyReset')
  assert.equal(await label(host,'jetoni','trayLeft'),'A')
  assert.equal(await label(host,'kickring','up'),'I / ↑')
  await done(host)
  await h.locator('#help').click()
  assert.match(await h.locator('#body').textContent(),/Aufholhilfe/)
  assert.deepEqual(errors,[])
  console.log('PASS keys: all games on wire, per-name storage, reload, guest isolation, swap, alternate, reset, modal, responsive layouts')
}
main().catch(async e=>{
  console.error(e,errors,sent.slice(-3))
  if(host)await snap(host,'keys-error').catch(()=>{})
  process.exitCode=1
}).finally(async()=>{if(browser)await browser.close();server.kill()})

