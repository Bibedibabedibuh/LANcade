// Playwright + Chrome. Exercise all 22 rooms and their invitation dialog.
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
  await host.goto(url)
  await host.click('#profile')
  await host.fill('#nick','Mika')
  await host.click('#saveName')
  const ids=await host.locator('.card[data-game]').evaluateAll(cards=>cards.map(e=>e.dataset.game))
  assert.equal(new Set(ids).size,22)
  assert.ok(ids.includes('motocross'))
  for(const id of ids){
    console.log('Checking launcher',id)
    await host.click('[data-game='+id+'] .enter')
    await host.waitForSelector('#game iframe')
    await host.waitForSelector('#roomLoad',{state:'hidden'})
    const frame=host.frames()[1]
    await frame.locator('.room-lobby [data-room-ready=pending]').waitFor()
    await require('./ready-all.cjs')(host)
    await frame.locator('.room-lobby [data-room-ready=ready]').waitFor()
    assert.equal(await frame.locator('.room-lobby [data-room-ready]').count(),1,id+' human readiness marker')
    await frame.waitForSelector('.lc-pre .lc-identity')
    assert.equal(await frame.locator('.room-choice :is(.room-binding,.room-shortcuts,kbd:visible)').count(),0,id+' personal bindings')
    assert.equal(await frame.locator('button#fx,input#reduced,input#reduce,button#calm').count(),0,id+' effect switches')
    await frame.waitForSelector('.lc-config #room-page-2 .lc-bots:not([hidden])',{state:'attached'})
    if(id==='bugbusters')assert.equal(await frame.locator('#touch:visible').count(),0,id)
    else assert.equal(await frame.locator('#touch,#touchControls,#dpad,#stickZone,#touchPause,#mobile,.hand .stick,#adventure #pad,.dpad,.abxy').count(),0,id)
    assert(await host.locator('#gameGraphics').isVisible(),id)
    // Every setup pane ignores touch input, including synthetic mouse clicks.
    const tab=frame.locator('.room-tab').nth(1)
    await frame.evaluate(()=>{
      window.touchEventsSeen=[]
      for(const type of ['pointerdown','pointerup','mousedown','click']){
        document.addEventListener(type,()=>window.touchEventsSeen.push(type),{capture:true,once:true})
      }
    })
    await tab.tap()
    const events=await frame.evaluate(()=>window.touchEventsSeen)
    assert.deepEqual(events,[],id)
    if(id==='jumpprix'){
      await frame.locator('.room-tab').first().click()
      if(await frame.locator('#zone').count())await frame.locator('#zone').selectOption('vanilla')
      else await frame.locator('#track').selectOption('grove')
    }
    const tabs=frame.locator('.room-tab')
    assert.deepEqual(await tabs.allTextContents(),['Einstellungen','Regeln','Hilfe'],id)
    assert.equal(await frame.locator('.room-player-title').textContent(),'Deine Einstellungen',id)
    for(const index of [2,1,0]){
      await tabs.nth(index).click()
      assert.equal(await frame.locator('.room-settings-title').textContent(),['Einstellungen','Regeln','Hilfe'][index],id)
      const page=frame.locator(index===2?'#room-page-help':'#room-page-'+index)
      assert(await page.isVisible(),id+' tab '+index)
      assert((await page.innerText()).trim(),id+' empty tab '+index)
      assert(await frame.locator('.room-lobby #room-page-2').isVisible(),id+' persistent player lobby')
      assert(await frame.locator('.room-lobby .lc-bots').isVisible(),id+' bot controls on tab '+index)
      assert(await frame.locator('.lc-config .lc-start').isVisible(),id+' start on tab '+index)
    }
    assert.equal(await frame.locator('.lc-guide,.lc-lineup,.lc-options,.lc-compact').count(),0,id)
    assert.equal(await host.locator('#roomOptions,#autoTimer').count(),0,id)
    if(id==='castle')assert.equal(await frame.locator('#settings select,#advancedSettings select').count(),15)
    await frame.evaluate(async()=>{
      await document.fonts.ready
      await document.querySelector('.lc-wall img').decode()
    })
    for(const [width,height] of [[1920,1080],[1920,600],[1366,768],[1101,680],[1024,768],[960,600],[844,390],[390,844],[320,640]]){
      await host.setViewportSize({width,height})
      await frame.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      const issues=await frame.evaluate(id=>{
        const failures=[],find=s=>document.querySelector(s)
        const box=find('.lc-config')
        box.scrollTop=0
        const b=box.getBoundingClientRect()
        const info=parent.PARTY.gameInfo(id)
        const hero=find('.lc-identity').getBoundingClientRect()
        if(find('.lc-identity h1').getAttribute('aria-label')!==info.title.toUpperCase()||
          !find('.lc-capacity').textContent.includes(info.range)||find('.lc-genre').textContent!==info.genre)failures.push('metadata')
        const railStyle=getComputedStyle(find('.lc-identity'))
        const inset=parseFloat(railStyle.paddingInlineEnd)
        const edge=hero.right-inset
        const caption=['.lc-genre','.lc-identity h1','.lc-capacity span','.room-goal'].map(find).filter(Boolean)
        if(inset<12||caption.some(el=>getComputedStyle(el).textAlign!=='right'||
          Math.abs(el.getBoundingClientRect().right-edge)>1))failures.push('metadata alignment')
        const settings=find('.room-settings-pane').getBoundingClientRect()
        const personal=find('.room-choice').getBoundingClientRect()
        const lobby=find('.room-lobby').getBoundingClientRect()
        const nav=find('.room-tabs').getBoundingClientRect()
        const wide=innerWidth>=960&&innerHeight>=520
        if(wide){
          const title=find('.room-settings-title').getBoundingClientRect()
          if(Math.abs(nav.top-title.bottom-8)>1)failures.push('tab offset '+(nav.top-title.bottom))
          if(hero.top<nav.bottom+5||Math.abs(hero.bottom-b.bottom)>1)failures.push('metadata bottom '+(hero.bottom-b.bottom))
        }else if(nav.top<hero.bottom+5)failures.push('navigation overlaps metadata')
        const tools=['.room-player-keys','.room-sound'].map(s=>find('.room-tabs '+s).getBoundingClientRect())
        if(!tools[0].width||!tools[1].width||tools[0].right>tools[1].left||Math.abs(tools[1].top-tools[0].top)>1)
          failures.push('keyboard and audio controls')
        for(const button of find('.room-player-tools').querySelectorAll(':scope > button')){
          const icon=getComputedStyle(button,'::before')
          if(icon.position!=='absolute'||Math.abs(parseFloat(icon.marginTop)-parseFloat(icon.marginBottom))>1||
            Math.abs(parseFloat(icon.height)+2*parseFloat(icon.marginTop)-button.clientHeight)>1)
            failures.push('icon alignment '+button.className)
        }
        const styles=['.room-settings-pane','.room-choice','.room-lobby'].map(s=>getComputedStyle(find(s)))
        if(styles.some(style=>style.backgroundColor!=='rgba(0, 0, 0, 0)'||style.boxShadow!=='none'||style.padding!==styles[0].padding))
          failures.push('column surfaces and padding')
        if(wide){
          const headings=['.room-settings-title','.room-player-title','.room-lobby-title'].map(s=>find(s).getBoundingClientRect().top)
          if(Math.max(...headings)-Math.min(...headings)>2)failures.push('column headings '+headings)
          if(styles.slice(1).some(style=>style.borderInlineStartWidth!=='1px'))failures.push('column dividers')
          const panelStyle=getComputedStyle(box),tabsStyle=getComputedStyle(find('.room-tabs'))
          if(nav.right<b.left+parseFloat(panelStyle.borderLeftWidth)||tabsStyle.borderRightWidth!=='0px'||
             tabsStyle.backgroundImage!==panelStyle.backgroundImage||!tabsStyle.backgroundAttachment.includes('fixed')||
             tabsStyle.backgroundAttachment!==panelStyle.backgroundAttachment)
            failures.push('tab and settings surface seam')
          if(nav.right>b.left+3||settings.right>personal.left+2||personal.right>lobby.left+2)
            failures.push('host, player and lobby columns')
          if(parseFloat(getComputedStyle(find('.room-choice')).paddingInlineStart)<12)
            failures.push('player column padding')
          if(lobby.width>=personal.width)failures.push('player lobby too wide')
        }else if(nav.bottom>settings.top+2||settings.bottom>personal.top+2||personal.bottom>lobby.top+2){
          failures.push('stacked sections')
        }
        if(box.scrollWidth>box.clientWidth+2)failures.push('horizontal overflow '+(box.scrollWidth-box.clientWidth))
        if(b.left<0||b.right>innerWidth+1||b.top<0||b.bottom>innerHeight+1)failures.push('panel bounds')
        const start=find('.lc-config .lc-start:not([hidden])')
        if(!start)return [...failures,'start missing']
        if(!find('.room-lobby .lc-bots').getClientRects().length)failures.push('bot controls missing')
        if(wide&&start.getBoundingClientRect().bottom>b.bottom+1)
          failures.push('settings displaced start ('+Math.round(start.getBoundingClientRect().bottom)+' > '+Math.round(b.bottom)+')')
        start.scrollIntoView({block:'center',behavior:'instant'})
        const r=start.getBoundingClientRect()
        const target=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
        if(!r.width||r.y<b.top-1||r.bottom>b.bottom+1||!start.contains(target))failures.push('start obstructed by '+(target?.id||target?.className||target?.tagName)+' at '+Math.round(r.top)+'–'+Math.round(r.bottom))
        if(parent.document.querySelector('#stage nav').scrollWidth>parent.innerWidth+1)failures.push('navigation overflow')
        box.scrollTop=0
        return failures
      },id)
      if(issues.length)errors.push([id,width,issues])
      if(id==='kickring'&&width<960){
        if(await frame.evaluate(()=>document.querySelector('#fieldOptions').getBoundingClientRect().bottom>document.querySelector('.room-lobby').getBoundingClientRect().top+1))errors.push([id,width,'arena overlap'])
      }
    }
    await host.setViewportSize({width:1366,height:768})
    await host.click('#share')
    assert.equal(await host.locator('#invite[open] .inviteOptions>section').count(),2)
    assert.equal(await frame.locator('.roomInvite,#qr,script[src*=\"room-qr\"]').count(),0,id)
    const link=await host.evaluate(()=>window.PARTY.url)
    if(link)assert(link.endsWith('?spiel='+id))
    await host.click('#invite .x')
    await host.click('#back')
    if(await host.isVisible('#accept'))await host.click('#accept')
    await host.waitForSelector('#home:visible')
  }
  assert.deepEqual(errors,[])
  console.log('PASS',ids.length,'game launchers, art, metadata, nine viewport sizes, start controls and invitations')
}
run().catch(e=>{console.error(e.message,JSON.stringify(errors));process.exitCode=1})
 .finally(async()=>{await browser?.close();server.kill()})
