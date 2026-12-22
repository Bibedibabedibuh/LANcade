// node tests/auto-start-browser.cjs [runtime/LANcade.exe]
// Two real host tabs on loopback. Do not fast-forward the server or browser clocks.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const path=require('node:path')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
  {cwd:path.resolve(__dirname,'..'),windowsHide:true})
const errors=[]
let browser
const address=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),30000)
  server.on('error',reject)
  server.stderr.on('data',d=>errors.push(String(d)))
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})

function monitor(page,id){
  const log={page,id,starts:0,adds:0,deadlines:new Set()}
  page.setDefaultTimeout(18000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('websocket',ws=>{
    const route=new URL(ws.url()).pathname
    if(route==='/socket/party')ws.on('framereceived',({payload})=>{
      const {active,serverNow}=JSON.parse(payload)
      const room=active?.[id],ready=room?.ready
      if(Number.isFinite(ready?.autoAt)){
        log.deadlines.add(ready.autoAt)
        log.initial??=serverNow
        if(ready.autoDue&&ready.all)log.due??=serverNow
      }
      if(room?.phase==='running')log.running??=serverNow
    })
    if(route==='/socket/'+id)ws.on('framesent',({payload})=>{
      const msg=JSON.parse(payload)
      if(msg.type==='start')log.starts++
      if(msg.type==='bot'&&msg.action==='add')log.adds++
    })
  })
  return log
}

async function enter(log,late=false){
  const {page,id}=log
  log.beforeOpen=await page.evaluate(()=>performance.now())
  await page.click('[data-game='+id+'] .enter')
  await page.frameLocator('#game iframe').locator('.lc-guide').waitFor()
  await page.waitForSelector('#roomLoad',{state:'hidden'})
  await page.waitForSelector('#readyToggle[aria-pressed=false]')
  await page.waitForFunction(()=>Number.isFinite(window.PARTY.ready?.autoAt))
  const deadline=await page.evaluate(()=>{
    // Sample text changes, not Playwright polling ticks. Background host tabs
    // may skip a displayed second under load.
    const timer=document.querySelector('#autoTimer')
    const digits=document.querySelector('#autoSeconds')
    const labels=window.autoLabels=[]
    function sample(){
      if(timer.hidden)return
      window.firstVisible??=performance.now()
      if(digits.textContent&&digits.textContent!==labels.at(-1))labels.push(digits.textContent)
    }
    new MutationObserver(sample).observe(timer,{attributeFilter:['hidden'],subtree:true,childList:true,characterData:true})
    sample()
    return window.PARTY.ready.autoAt
  })
  if(!late)assert.ok(await page.locator('#autoTimer[hidden]').count())
  return deadline
}

async function checkStart(log,deadline,guest=false){
  const {page,id}=log
  await page.waitForSelector('#readyStrip',{state:'hidden',timeout:42000})
  const action=id==='tauziehen'?'#pull':'#actions'
  await page.frameLocator('#game iframe').locator(action).waitFor()
  await page.waitForFunction(()=>!window.PARTY.ready)
  assert.ok(await page.isHidden('#autoTimer'))
  assert.deepEqual([...log.deadlines],[deadline],id+' deadline changed')
  assert.ok(log.due>=deadline&&log.due<deadline+5000,id+' ready signal outside deadline')
  assert.ok(log.running>=log.due&&log.running<deadline+10000,id+' started too early or too late')
  const {labels,firstVisible}=await page.evaluate(()=>({labels:window.autoLabels,firstVisible:window.firstVisible}))
  assert.ok(labels.every(v=>/^0:[0-3]\d$/.test(v)),id+' unexpected timer '+labels)
  const values=labels.map(v=>Number(v.slice(2)))
  assert.ok(values.every((n,i)=>n<=30&&(!i||n<values[i-1])),id+' timer jumped '+labels)
  assert.ok(values.length>5&&values.at(-1)<=2,id+' countdown cut short '+labels)
  if(!guest){
    assert.ok(firstVisible-log.beforeOpen>=30000,id+' countdown appeared before 30 seconds')
    assert.ok(deadline-log.initial>57000&&deadline-log.initial<=60000,id+' incorrect start delay')
    assert.ok(values[0]>=29,id+' incorrect initial timer '+labels)
  }
}

async function run(){
  const url=await address
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newContext({viewport:{width:1366,height:800}})
  const tug=monitor(await host.newPage(),'tauziehen')
  const race=monitor(await host.newPage(),'galopp')
  const phone=monitor(await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),'galopp')
  await Promise.all([tug.page.goto(url),race.page.goto(url),phone.page.goto(url.replace('127.0.0.1','localhost'))])
  await phone.page.fill('#nick','Mika')
  await phone.page.tap('#saveName')
  await phone.page.waitForSelector('#who',{state:'hidden'})
  const [solo,shared]=await Promise.all([enter(tug),enter(race)])
  assert.equal(await tug.page.frameLocator('iframe').locator('.lc-bot-count b').innerText(),'0')
  await Promise.all([tug,race].map(({page})=>page.waitForSelector('#autoTimer:visible',{timeout:42000})))
  assert.equal(await enter(phone,true),shared)
  await phone.page.waitForSelector('#autoTimer:visible')
  await race.page.locator('#readyCount').filter({hasText:'0 / 2'}).waitFor()
  const remaining=await Promise.all([race,phone].map(({page})=>page.evaluate(()=>Number(window.autoLabels.at(-1)?.slice(2)))))
  assert.ok(Math.abs(remaining[0]-remaining[1])<=1,'host and guest clocks differ '+remaining)
  for(const [role,{page}] of [['host',race],['phone',phone]]){
    await page.mouse.move(1,1)
    await page.screenshot({path:'shots/autostart-'+role+'.png',animations:'disabled'})
  }
  await Promise.all([checkStart(tug,solo),checkStart(race,shared),checkStart(phone,shared,true)])
  assert.deepEqual([tug.adds,tug.starts,race.starts,phone.starts],[1,1,1,0])
  assert.deepEqual(errors,[])
  console.log('PASS real one-minute countdown, solo opponent, two host tabs, late phone and one start per game')
}
run().catch(e=>{console.error(e,errors);process.exitCode=1})
  .finally(async()=>{await browser?.close();server.kill()})
