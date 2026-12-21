// Real race with two riders, a bot, and a late spectator on a touch device.
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const assert=require('node:assert/strict')
const {setTimeout:sleep}=require('node:timers/promises')
const file=process.argv.slice(2).find(arg=>!arg.startsWith('--'))
const exe=file&&require('node:path').resolve(file)
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const errors=[],sent=[]
let browser,url='',state,gate=Infinity
server.stdout.on('data',d=>url+=d)
server.stderr.on('data',d=>errors.push(String(d)))
async function until(check,label,ms=8000){
  const end=performance.now()+ms
  while(performance.now()<end){
    assert.deepEqual(errors,[])
    const result=check()
    if(result)return result
    await sleep(20)
  }
  throw Error('Timeout '+label)
}
async function test(){
  const address=await until(()=>url.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0],'server')
  browser=await chromium.launch({channel:process.env.LANCADE_BROWSER||'chrome',headless:true})
  const host=await browser.newPage()
  const rider=await browser.newPage()
  const viewer=await browser.newPage({viewport:{width:375,height:720},hasTouch:true})
  for(const page of [host,rider,viewer]){
    page.setDefaultTimeout(8000)
    page.on('pageerror',err=>errors.push(err.message))
  }
  host.on('websocket',ws=>{
    if(!ws.url().endsWith('/socket/galopp'))return
    ws.on('framereceived',({payload})=>{
      const m=JSON.parse(payload)
      if(!m.state)return
      state=m.state
      if(state.startAt!=null)gate=Math.min(gate,performance.now()+state.startAt-state.now)
    })
  })
  viewer.on('websocket',ws=>{
    if(new URL(ws.url()).pathname==='/socket/galopp')ws.on('framesent',({payload})=>sent.push(JSON.parse(payload)))
  })
  await viewer.addInitScript(()=>{
    const pad={index:1,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[null,pad]})
    window.setPad=async code=>{
      pad.buttons.forEach((b,i)=>b.pressed=i===code)
      pad.axes[0]=code===32?-1:0
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))
    }
  })
  await host.goto(address)
  for(const [page,name] of [[rider,'Mika'],[viewer,'Toni']]){
    await page.goto(address.replace('127.0.0.1','localhost'))
    await page.fill('#nick',name)
    await page.click('#saveName')
  }
  const enter='[data-game=galopp] .enter'
  const h=host.frameLocator('iframe'),v=viewer.frameLocator('iframe')
  const toggle=v.locator('#toggleStandings'),list=v.locator('#liveRanks')
  const row=lane=>list.locator('button').filter({hasText:state.players[lane-1].name})
  await host.click(enter)
  await rider.click(enter)
  await h.locator('#riders li').filter({hasText:'Mika'}).waitFor()
  await h.locator('#botLevel').selectOption('2')
  await h.locator('#addBot').click()
  await h.locator('#riders .bot').waitFor()
  await h.locator('#start').click()
  await viewer.locator(enter).filter({hasText:'Zuschauen'}).click()
  const check=async lane=>{
    await v.locator('#watchTitle').filter({hasText:'Bahn '+lane}).waitFor()
    assert.equal(await v.locator('#watchName').textContent(),state.players[lane-1].name)
    assert.equal(await v.locator('#markers .you').evaluate(dot=>[...dot.parentNode.children].indexOf(dot)),lane-1)
    assert.equal(await v.locator('#actions').isVisible(),false)
    assert.equal(await list.locator('[aria-pressed=true] span').textContent(),state.players[lane-1].name)
    assert.equal(await list.locator('[aria-pressed=true] b').textContent(),await v.locator('#rank').textContent())
  }
  await check(1)
  assert.equal(await h.locator('#standings').isVisible(),false)
  assert.equal(await list.isVisible(),false)
  await toggle.tap()
  assert.deepEqual(await list.locator('b').allTextContents(),['1','1','1'])
  await row(2).tap()
  await check(2)
  assert.equal(await list.isVisible(),false)
  await viewer.keyboard.press('r')
  await row(1).click()
  await check(1)
  await viewer.keyboard.press('ArrowLeft')
  await check(3)
  await until(()=>state.phase==='race','race')
  await check(3)
  if(process.argv.includes('--full')){
    // Let the host finish early enough to watch the remaining rider.
    for(let i=1;i<=5;i++){
      await sleep(Math.max(0,gate+500*i-performance.now()))
      await host.keyboard.press('Space')
    }
  }
  await v.locator('#watchRight').tap()
  await check(1)
  await viewer.keyboard.down('d')
  await viewer.keyboard.down('d')
  await viewer.keyboard.up('d')
  await check(2)
  const frame=viewer.frames().find(f=>f.url().endsWith('/galopp/'))
  const pad=code=>frame.evaluate(n=>window.setPad(n),code)
  await pad(5)
  await check(3)
  await sleep(150)
  await check(3)
  await pad(null)
  await pad(14)
  await pad(null)
  await check(2)
  await viewer.keyboard.press('F2')
  await viewer.click('[data-layout=galoppWatch]')
  await viewer.click('#keyRows [data-action=right] [data-slot="0"]')
  await viewer.keyboard.press('k')
  await viewer.click('#keyRows [data-action=ranks] [data-slot="0"]')
  await viewer.keyboard.press('l')
  await viewer.click('#keyGamepad')
  await viewer.click('[data-layout=galoppWatch]')
  await viewer.click('#keyRows [data-action=left] [data-slot="0"]')
  await viewer.selectOption('#keyNote select','Pad32')
  await pad(32)
  await viewer.click('#keyDone')
  await pad(32)
  await pad(null)
  await pad(4)
  await pad(null)
  await viewer.keyboard.press('d')
  await check(2)
  assert.equal(await v.locator('#watchLeft kbd').textContent(),'LS ←')
  await pad(32)
  await pad(null)
  await check(1)
  await viewer.keyboard.press('k')
  await check(2)
  assert.equal(await v.locator('#watchRight kbd').textContent(),'K')
  assert.equal(await viewer.evaluate(()=>PARTY.keys.label('galopp','right')),'D / →')
  assert.deepEqual(await viewer.evaluate(()=>PARTY.keys.padLayout('galopp').left),[4,14])
  assert.equal(await h.locator('#watch').isVisible(),false)
  await viewer.keyboard.press('r')
  assert.equal(await list.isVisible(),false)
  await viewer.keyboard.press('l')
  await list.waitFor()
  await list.locator('button:first-child span').filter({hasText:'KI 1'}).waitFor()
  await check(2)
  await viewer.keyboard.press('ArrowDown')
  await check(3)
  await pad(12)
  await pad(null)
  await check(2)
  await pad(3)
  await pad(null)
  assert.equal(await list.isVisible(),false)
  await toggle.tap()
  await row(3).tap()
  await check(3)
  await v.locator('#watchLeft').tap()
  await check(2)
  console.log('PASS live places, direct selection, rank navigation, independent toggle and active rider')
  if(process.argv.includes('--shots')){
    for(const [width,height] of [[375,720],[720,375],[1280,800]]){
      await viewer.setViewportSize({width,height})
      if(!await list.isVisible())await toggle.tap()
      await list.waitFor()
      await viewer.screenshot({path:'shots/galopp-watch-'+width+'.png'})
    }
  }
  await viewer.setViewportSize({width:1280,height:800})
  await list.waitFor()
  await row(1).click()
  await check(1)
  await row(2).click()
  await check(2)
  if(process.argv.includes('--full')){
    await v.locator('#watchRight').tap()
    await check(3)
    await until(()=>state.players[2].finishAt!=null,'AI finish',115000)
    await check(1)
    assert.ok(await row(3).isDisabled())
    assert.match(await row(3).locator('small').textContent(),/✓ .* s/)
    await h.locator('#watchTime').waitFor({timeout:50000})
    await check(2)
    await v.locator('#watchRight:disabled').waitFor()
    await h.locator('#watchName').filter({hasText:'Mika'}).waitFor()
    assert.ok(await h.locator('#standings').isVisible())
    assert.equal(await h.locator('#actions').isVisible(),false)
    await v.locator('#results:visible').waitFor({timeout:30000})
  }else{
    await rider.click('#back')
    await rider.click('#accept')
    await check(3)
    assert.ok(await row(2).isDisabled())
    assert.equal(await row(2).locator('small').textContent(),'Aus')
    await v.locator('#watchLeft').tap()
    await check(1)
  }
  assert.deepEqual(sent,[])
  assert.deepEqual(errors,[])
  console.log('PASS spectator camera, rider markers, touch, keyboard, controller, live remap, no riding commands, '+(process.argv.includes('--full')?'finish':'forfeit'))
}
test().catch(error=>{console.error(error,errors);process.exitCode=1})
  .finally(async()=>{await browser?.close();server.kill()})
