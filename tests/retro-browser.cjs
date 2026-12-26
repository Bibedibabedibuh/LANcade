const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {spawn}=require('node:child_process')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
  {cwd:path.resolve(__dirname,'..'),windowsHide:true})
const ready=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),30000)
  server.on('error',reject)
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
const errors=[]
let browser
async function run(){
  const url=await ready
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({hasTouch:true,viewport:{width:1366,height:768}})
  host.on('pageerror',e=>errors.push(e.message))
  host.setDefaultTimeout(15000)
  if(process.env.RETRO_CPU)await host.addInitScript(()=>{
    const ctx=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl'?null:ctx.call(this,type,...args)}
  })
  await host.goto(url)
  await host.click('#profile')
  await host.fill('#nick','Mika')
  await host.click('#saveName')
  host.on('console',m=>{if(m.type()==='warning'&&/retro|shader|ERROR:/.test(m.text()))console.log(m.text())})
  await host.waitForSelector('#who',{state:'hidden'})
  await host.click('#lobbyGraphics')
  await host.waitForSelector('#retroPreview canvas')
  console.log('Renderer',await host.locator('#retroPreview canvas').getAttribute('data-retro-surface'))
  if(process.env.RETRO_CPU)assert.equal(await host.locator('#retroPreview canvas').getAttribute('data-retro-surface'),'software')
  assert.equal(await host.locator('#retroProfiles button').count(),9)
  await host.click('#retroExtra summary')
  assert.equal(await host.locator('#retroDialog input[type=range]').count(),10)
  for(const p of await host.locator('#retroProfiles button').all()){
    await p.click()
    assert.equal(await p.getAttribute('aria-pressed'),'true')
  }
  await host.click('[data-preset=arcade]')
  await host.check('#retroMenu')
  await host.locator('#retro-lines').press('ArrowRight')
  await host.waitForTimeout(300)
  if(process.env.LC_INSPECT)await host.screenshot({path:'shots/retro-dialog.png'})
  await host.click('#retroApply')
  await host.reload()
  await host.click('#lobbyGraphics')
  assert.equal(await host.getAttribute('[data-preset=arcade]','aria-pressed'),'true')
  assert.equal(await host.inputValue('#retro-lines'),'36')
  await host.click('#retroCancel')
  for(const name of ['Kira','Mika']){
    await host.click('#profile');await host.fill('#nick',name);await host.click('#saveName')
    await host.waitForSelector('#who',{state:'hidden'})
    await host.click('#lobbyGraphics')
    assert.equal(await host.getAttribute('[data-preset=arcade]','aria-pressed'),String(name==='Mika'))
    await host.keyboard.press('Escape')
  }
  for(const width of [390,768,1366]){
    await host.setViewportSize({width,height:768})
    await host.click('#lobbyGraphics')
    assert(await host.locator('#retroDialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'dialog overflow '+width)
    await host.click('#retroCancel')
  }
  const ids=await host.locator('.card[data-game]').evaluateAll(cards=>cards.map(e=>e.dataset.game))
  assert.equal(ids.length,21)
  for(const id of ids){
    if(process.env.RETRO_ONLY&&!process.env.RETRO_ONLY.split(',').includes(id))continue
    console.log('Retro',id)
    await host.click('[data-game='+id+'] .enter')
    await host.waitForSelector('#game iframe')
    await host.waitForSelector('#roomLoad',{state:'hidden'})
    const frame=host.frames()[1]
    await frame.waitForSelector('.lc-wall [data-profile=arcade]')
    if(id==='galaxy'){
      await host.keyboard.press('F4')
      await host.waitForSelector('#retroDialog[open]')
      assert.equal(await host.inputValue('#retro-lines'),'36')
      await host.click('[data-preset=original]')
      await frame.waitForSelector('[data-retro-surface]',{state:'detached'})
      await host.click('#retroCancel')
      await frame.waitForSelector('.lc-wall [data-profile=arcade]')
      await host.click('#gameGraphics')
      assert.equal(await host.getAttribute('#retroGlobal','aria-pressed'),'true')
      await host.click('[data-preset=green]')
      assert.equal(await host.getAttribute('#retroCustom','aria-pressed'),'true')
      await host.click('#retroApply')
      await frame.waitForSelector('.lc-wall [data-profile=green]')
    }
    if(id==='jumpprix')await frame.locator('#zone').selectOption('all')
    await frame.locator('#room-page-2').scrollIntoViewIfNeeded()
    await frame.locator('.lc-bots button').first().click()
    await require('./ready-all.cjs')(host)
    await frame.locator('.lc-config .lc-start:visible').first().click()
    const field=frame.locator('canvas[data-retro-source]')
    try{
      await field.waitFor({state:'attached',timeout:8500})
      await host.waitForTimeout(320)
      const result=await field.evaluate(el=>{
        const layer=el.nextElementSibling,a=el.getBoundingClientRect(),b=layer.getBoundingClientRect()
        return {key:el.id,profile:layer.dataset.profile,delta:Math.max(...['x','y','width','height'].map(k=>Math.abs(a[k]-b[k]))),width:b.width}
      })
      console.log(result.key,result.delta,result.width)
      if(id==='galaxy'){
        await host.keyboard.press('F4')
        await host.click('[data-preset=tv]')
        await frame.waitForSelector('[data-profile=tv]')
        await host.keyboard.press('Escape')
        await frame.waitForSelector('[data-profile=green]')
      }
      if(result.profile!==(id==='galaxy'?'green':'arcade')||result.delta>6||result.width<60)errors.push([id,result])
      if(process.env.LC_INSPECT)await host.screenshot({path:'shots/retro-'+id+'.png'})
    }catch(e){errors.push([id,e.message.slice(0,100)])}
    await host.evaluate(()=>{document.exitPointerLock();document.querySelector('#back').click()})
    if(await host.isVisible('#accept'))await host.evaluate(()=>document.querySelector('#accept').click())
    await host.waitForSelector('#home:visible')
  }
  if(!process.env.RETRO_ONLY||process.env.RETRO_ONLY.split(',').includes('galaxy')){
    for(const [preset,expected,mode] of [['amber','green','Global'],['crt','crt','Custom']]){
      await host.click('#lobbyGraphics')
      await host.click('[data-preset='+preset+']')
      await host.click('#retroApply')
      await host.reload()
      await host.click('[data-game=galaxy] .enter')
      await host.waitForSelector('#game iframe')
      await host.waitForSelector('#roomLoad',{state:'hidden'})
      const frame=host.frames()[1]
      await frame.waitForSelector('[data-profile='+expected+']')
      await host.click('#gameGraphics')
      await host.click('#retro'+mode)
      const next=mode==='Global'?preset:'green'
      await frame.waitForSelector('[data-profile='+next+']')
      await host.click('#retroApply')
      await frame.waitForSelector('[data-profile='+next+']')
      await host.click('#back')
      if(await host.isVisible('#accept'))await host.click('#accept')
      await host.waitForSelector('#home:visible')
    }
    await host.click('[data-game=brickstorm] .enter')
    await host.waitForSelector('#game iframe')
    await host.waitForSelector('#roomLoad',{state:'hidden'})
    await host.click('#gameGraphics')
    await host.click('[data-preset=amber]')
    await host.click('#retroApply')
    await host.click('#back')
    if(await host.isVisible('#accept'))await host.click('#accept')
    await host.waitForSelector('#home:visible')
    await host.click('#lobbyGraphics')
    const overrides=host.locator('[data-override]')
    assert.deepEqual(await overrides.evaluateAll(nodes=>nodes.map(n=>n.dataset.override)),['brickstorm','galaxy'])
    assert.match(await host.innerText('.retro-overrides'),/Game Boy/)
    await host.click('#retroAll')
    assert.equal(await host.locator('.retro-overrides .pending').count(),2)
    await host.click('#retroCancel')
    await host.click('#lobbyGraphics')
    assert.equal(await overrides.count(),2)
    await host.click('[data-override=galaxy]')
    await host.click('#retroApply')
    await host.reload()
    await host.click('#lobbyGraphics')
    assert.equal(await overrides.count(),1)
    assert.equal(await overrides.getAttribute('data-override'),'brickstorm')
    await host.click('#retroAll')
    await host.click('#retroApply')
    await host.reload()
    await host.click('#lobbyGraphics')
    assert.equal(await overrides.count(),0)
    await host.click('#retroCancel')
    await host.click('[data-game=galaxy] .enter')
    await host.waitForSelector('#game iframe')
    await host.waitForSelector('#roomLoad',{state:'hidden'})
    await host.click('#gameGraphics')
    assert.equal(await host.getAttribute('#retroGlobal','aria-pressed'),'true')
    await host.click('#retroCustom')
    assert.equal(await host.getAttribute('[data-preset=green]','aria-pressed'),'true')
  }
  assert.deepEqual(errors,[])
  console.log('PASS retro presets, game overrides, preview, cancel and rendering')

}
run().catch(e=>{console.error(e.message,JSON.stringify(errors));process.exitCode=1})
 .finally(async()=>{await browser?.close();server.kill()})
