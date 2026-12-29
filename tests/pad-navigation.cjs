// Real lobby and game iframes, with a simulated standard controller.
const readyAll=require('./ready-all.cjs')
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const path=require('node:path')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const errors=[]
let browser
const ready=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),15000)
  server.stderr.on('data',d=>errors.push(String(d)))
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
async function run(){
  const url=await ready
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({viewport:{width:1366,height:800}})
  const flight=[]
  host.on('websocket',ws=>{
    if(ws.url().endsWith('/socket/galaxy'))ws.on('framesent',({payload})=>{
      const m=JSON.parse(payload)
      if(m.type==='input')flight.push(...m.keys)
    })
  })
  host.setDefaultTimeout(6500)
  host.on('pageerror',err=>errors.push(err.stack))
  await host.addInitScript(()=>{
    window.pad={connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false}))}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[null,window.pad]})
  })
  await host.goto(url)
  const h=host.frameLocator('#game iframe')
  const press=async (button=-1,x=0)=>h.locator('body').evaluate(async(_,[button,x])=>{
    window.pad.buttons.forEach((b,i)=>b.pressed=button===i)
    window.pad.axes[2]=x
    for(let i=0;i<4;i++)await new Promise(requestAnimationFrame)
  },[button,x])
  const tap=async (button,x)=>{await press(button,x);await press()}
  for(const game of ['galaxy','castle','thronewars']){
    const setup=game==='galaxy'?'#hangar':'#setup'
    await host.click('[data-game="'+game+'"] .enter')
    await h.locator(setup+' #start:enabled').waitFor()
    await host.locator('#roomLoad').waitFor({state:'hidden'})
    await host.frameLocator('#game iframe').locator('.room-player-keys').click()
    await host.click('#keyGamepad')
    await host.click('[data-layout="'+game+'Menu"]')
    for(const [id,key] of [['confirm','Pad3'],['right','Pad37'],['start','Pad2'],['back','Pad11']]){
      await host.click('#keyRows [data-action="'+id+'"] [data-slot="0"]')
      await host.selectOption('#keyNote select',key)
    }
    await host.click('#keyDone')
    await press()
    await tap(13)
    // The shared tab bar is mounted outside the game-specific setup panel.
    assert.ok(await h.locator(setup+' :focus, body > .room-rail > .room-tabs .room-tab:focus').count(),game+' menu navigation')
    const select=h.locator(setup+' select:enabled:visible').first()
    await select.focus()
    await select.evaluate(el=>el.selectedIndex=Array.from(el.options).findIndex(o=>!o.disabled))
    const before=await select.inputValue()
    await tap(15)
    assert.equal(await select.inputValue(),before)
    await tap(-1,1)
    assert.notEqual(await select.inputValue(),before,game+' right stick')
    await host.waitForTimeout(100)
    assert.ok(await select.evaluate(el=>el===document.activeElement),game+' selection retained')
    if(game==='galaxy'){
      await h.locator('[aria-controls="room-page-help"]').focus()
      await tap(0)
      assert.ok(await h.locator('#room-page-help').isHidden())
      await tap(3)
      await h.locator('#room-page-help').waitFor()
      await h.locator('[aria-controls="room-page-0"]').focus()
      await tap(3)
      await h.locator('#room-page-help').waitFor({state:'hidden'})
      await h.locator('#bot').click()
    }
    if(game==='castle'){
      await h.locator('#enlarge').focus()
      await tap(3)
      await h.locator('#mapPreview').waitFor()
      await tap(11)
      await h.locator('#mapPreview').waitFor({state:'hidden'})
      await h.locator('#add').click()
      await h.locator('[data-bot]').first().waitFor({state:'attached'})
    }
    await tap(9)
    assert.ok(await h.locator(setup).isVisible())
    await readyAll(browser)
    await press(2)
    await h.locator(setup).waitFor({state:'hidden'})
    if(game==='galaxy'){
      await press(2)
      assert.ok(!flight.includes('nova'),'launch must not trigger the nova')
      await press()
      await tap(2)
      assert.ok(flight.includes('nova'),'a new press must trigger the nova')
    }
    await press()
    console.log('PASS '+game+' remapped menu, stick, start')
    await host.click('#back')
    if(await host.isVisible('#confirm'))await host.click('#accept')
    await host.locator('#game').waitFor({state:'hidden'})
    const end=host.locator('[data-game="'+game+'"] .end')
    if(await end.isVisible()){
      await end.click()
      await host.click('#accept')
      await end.waitFor({state:'hidden'})
    }
  }
  assert.deepEqual(errors,[])
}
run().catch(e=>{console.error(e,errors);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
