// Playwright + Chrome. Exercise all rooms and their invitation dialog.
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
  if(process.env.LC_ROOM_AUDIO)await require('./room-audio.cjs').instrument(host)
  await host.goto(url)
  await host.click('#profile')
  const avatars=host.locator('#avatars button')
  const catalog=require('node:fs').readdirSync(path.join(__dirname,'../app/public/avatars')).filter(f=>f.endsWith('.png'))
  assert.equal(catalog.length,97)
  assert.equal(await avatars.count(),catalog.length+1)
  assert.deepEqual(await avatars.locator('img').evaluateAll(nodes=>nodes.map(img=>img.src.split('/').pop()).sort()),catalog.sort())
  await avatars.first().focus()
  await host.keyboard.press('End')
  await host.keyboard.press('Enter')
  assert.equal(await avatars.last().getAttribute('aria-pressed'),'true')
  await host.fill('#nick','Mika')
  await host.click('#saveName')
  const ids=await host.locator('.card[data-game]').evaluateAll(cards=>cards.map(e=>e.dataset.game))
  assert.equal(new Set(ids).size,25)
  assert.ok(ids.includes('motocross'))
  const targets=process.env.LC_ONLY?ids.filter(id=>process.env.LC_ONLY.split(',').includes(id)):ids
  assert.ok(targets.length)
  for(const id of targets){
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
    assert.equal(await frame.locator('button#fx,input#reduced,input#reduce,button#calm,#shake,#speedFx').count(),0,id+' effect switches')
    await frame.waitForSelector('.lc-config #room-page-2 .lc-bots:not([hidden])',{state:'attached'})
    const toolbar=frame.locator('.room-lobby .lc-bots:visible')
    assert.equal(await toolbar.count(),1,id+' shared bot toolbar')
    assert.deepEqual(await toolbar.locator('[data-bot-action]').evaluateAll(list=>list.map(b=>b.dataset.botAction)),
      ['add','remove','fill'],id+' shared bot actions')
    assert.equal(await toolbar.locator('.lc-bot-count').count(),1,id+' shared bot counter')
    if(id==='bugbusters')assert.equal(await frame.locator('#touch:visible').count(),0,id)
    else assert.equal(await frame.locator('#touch,#touchControls,#dpad,#stickZone,#touchPause,#mobile,.hand .stick,#adventure #pad,.dpad,.abxy').count(),0,id)
    assert(await host.locator('#gameGraphics').isVisible(),id)
    await frame.locator('.room-player-keys').click()
    await host.waitForSelector('#keySettings[open]')
    assert.deepEqual(await host.locator('#keyGames button:visible').evaluateAll(tabs=>tabs.map(t=>t.dataset.bind)),[id])
    assert.ok(await host.locator('#keyRows [data-action]:visible').count(),id+' bindings')
    await host.click('#keyDone')
    // Touch-enabled games also accept taps in their setup panes.
    const tab=frame.locator('.room-tab:visible').nth(1)
    await frame.evaluate(()=>{
      window.touchEventsSeen=[]
      for(const type of ['pointerdown','pointerup','mousedown','click']){
        document.addEventListener(type,()=>window.touchEventsSeen.push(type),{capture:true,once:true})
      }
    })
    await tab.tap()
    const events=await frame.evaluate(()=>window.touchEventsSeen)
    if(['jetoni','kronenkrawall'].includes(id)){
      assert.deepEqual(events,['pointerdown','pointerup','mousedown','click'],id)
      await frame.locator('.room-tab').first().click()
    }else assert.deepEqual(events,[],id)
    if(id==='jumpprix'){
      await frame.locator('.room-tab').first().click()
      if(await frame.locator('#zone').count())await frame.locator('#zone').selectOption('vanilla')
      else await frame.locator('#track').selectOption('grove')
    }
    const toggle=frame.locator('.room-tabs .room-sound')
    assert.equal(await toggle.getAttribute('aria-pressed'),'true',id)
    await toggle.click()
    assert.equal(await toggle.getAttribute('aria-pressed'),'false',id)
    await toggle.click()
    assert.equal(await toggle.getAttribute('aria-pressed'),'true',id)
    if(process.env.LC_ROOM_AUDIO)await require('./room-audio.cjs').check(frame,id,toggle)
    const tabs=frame.locator('.room-tab')
    const separate=['aimgott','brickstorm','cableclash','castle','kart95','triggerfriends'].includes(id)
    assert.deepEqual(await frame.locator('.room-tab:visible').allTextContents(),
      separate?['Einstellungen','Regeln','Hilfe']:['Einstellungen','Hilfe'],id)
    assert.equal(await frame.locator('.room-player-title').textContent(),'Deine Einstellungen',id)
    for(const index of separate?[2,1,0]:[2,0]){
      await tabs.nth(index).click()
      assert.equal(await frame.locator('.room-settings-title').textContent(),['Einstellungen','Regeln','Hilfe'][index],id)
      const page=frame.locator(index===2?'#room-page-help':'#room-page-'+index)
      assert(await page.isVisible(),id+' tab '+index)
      assert((await page.innerText()).trim(),id+' empty tab '+index)
      if(index!==2){
        const issues=await frame.evaluate(()=>{
          const columns='.room-settings-pane,.room-choice'
          const issues=[]
          for(const el of document.querySelectorAll('select:enabled:not([multiple],[size])')){
            if(!el.offsetWidth)continue
            const style=getComputedStyle(el)
            if(style.appearance!=='base-select'||!style.display.includes('flex')||style.alignItems!=='center')
              issues.push(el.id+' dropdown layout')
            const selected=el.selectedOptions[0]
            if(selected?.matches(':enabled')&&getComputedStyle(selected).backgroundColor!=='rgb(137, 255, 238)')
              issues.push(el.id+' selected option')
          }
          for(const el of document.querySelectorAll(':is('+columns+') :is(select,input,label,button)')){
            if(!el.offsetWidth||el.type==='radio'||el.querySelector('input[type=radio]'))continue
            const s=getComputedStyle(el)
            if(el.matches('input[type=checkbox]')){
              if(el.offsetWidth!==18||el.offsetHeight!==18)issues.push(el.id+' checkbox size')
            }else if(el.matches('select,input[type=text],input[type=number],input[type=range]')){
              if(el.offsetHeight!==38)issues.push(el.id+' field height')
            }else if(!el.matches('label,.room-actions button'))continue
            if(!el.matches('input')&&(!s.fontFamily.includes('Barlow')||s.fontSize!=='15px'))issues.push(el.id+' font')
          }
          return issues
        })
        assert.deepEqual(issues,[],id+' controls')
      }
      if(index===2){
        const intro=page.locator('.room-quick-guide')
        assert.equal(await intro.locator('h3').first().textContent(),'So spielst du',id)
        const text=await intro.locator(':scope > p').textContent()
        assert.equal([...new Intl.Segmenter('de',{granularity:'sentence'}).segment(text)].length,2,id)
        assert.ok(await intro.locator('.room-mode-row:visible').count(),id+' mode list')
        assert.equal(await intro.evaluate(e=>e.scrollWidth>e.clientWidth+1),false,id+' guide overflow')
        for(const group of await intro.locator('.room-mode-list').all()){
          assert.equal(await group.locator('.room-mode-row:visible').count(),1,id+' compact selection')
          if(await group.locator('.room-mode-row').count()>1){
            const expand=group.locator('.room-other-modes>summary')
            await expand.click()
            assert.equal(await group.locator('.room-mode-row:visible').count(),await group.locator('.room-mode-row').count(),id+' alternatives')
            await expand.click()
          }
        }
        const headings=await page.locator('.room-help-more:visible > summary').allTextContents()
        assert.deepEqual(headings.slice(0,2),['Wertung','Tipps und Tricks'],id+' shared help sections')
        assert.ok(headings.length<=4,id+' no more than one special section')
        assert.equal(await page.locator('.room-reference .room-other-modes').count(),0,id)
        assert.equal(await page.locator('.room-tips li').count()<=3,true,id)
        assert.equal(new Set(headings).size,headings.length,id+' duplicate help section')
        const score=await page.locator('.room-scoring p').textContent()
        assert.ok(score.trim()&&score!==text,id+' missing or duplicate scoring')
        if(id==='kart95'){
          const entries=page.locator('#itemGuide > div:not([hidden])')
          assert.ok(await entries.count()>0,id+' available items')
          assert.ok(await entries.evaluateAll(nodes=>nodes.every(row=>row.querySelector('canvas')&&row.querySelector('strong').textContent&&row.querySelector('span').textContent)))
        }
        assert.equal(await page.locator('[data-topic=play],.room-action-table,.room-manual,#settingTips').count(),0,id)
        assert.equal(await frame.locator('.room-player-keys:visible').count(),1,id)
        if(id!=='tauziehen'){
          assert.equal(headings.at(-1),'Regeln und Extras',id)
          const rules=page.locator('[data-topic=options]')
          await rules.locator('>summary').click()
          const labels=await rules.locator('details:visible > summary').allTextContents()
          assert.equal(new Set(labels).size,labels.length,id+' duplicate chapter')
          if(id==='brickstorm'){
            assert.equal(await rules.locator('[data-chapter=items] #items').count(),1)
            assert.equal(await rules.locator('[data-chapter=awards] #titleList p').count(),23)
          }
          await rules.locator('>summary').click()
        }
        const more=page.locator('details.room-help-more:visible').first()
        await more.locator('>summary').click()
        assert(await more.locator('>.room-help-section').isVisible(),id+' guide details')
        assert(await more.locator('.room-scoring p').first().isVisible(),id+' score')
        await more.locator('>summary').click()
      }
      assert(await frame.locator('.room-lobby #room-page-2').isVisible(),id+' persistent player lobby')
      assert(await frame.locator('.room-lobby .lc-bots').isVisible(),id+' bot controls on tab '+index)
      assert(await frame.locator('.lc-config .lc-start').isVisible(),id+' start on tab '+index)
    }
    assert.equal(await frame.locator('.lc-guide,.lc-lineup,.lc-options,.lc-compact').count(),0,id)
    assert.equal(await host.locator('#roomOptions,#autoTimer').count(),0,id)
    if(id==='aimgott')assert(await frame.locator('#mapChoices [data-map]').evaluateAll(buttons=>
      buttons.length>0&&buttons.every(button=>getComputedStyle(button).backgroundImage.includes('url('))),id+' map artwork')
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
    // Compare the same lobby before and after the roster starts scrolling.
    const seats=frame.locator('.room-lobby .room-member:visible')
    const seatHeight=async()=>{
      const heights=await seats.evaluateAll(rows=>{
        const lobby=document.querySelector('.room-lobby')
        const count=parseInt(lobby.querySelector('.room-lobby-count').textContent,10)
        const occupied=rows.filter(row=>!row.classList.contains('empty')).length
        if(count!==occupied)throw Error('Occupancy '+count+' for '+occupied+' seats')
        const toolbar=lobby.querySelector('.lc-bots')
        const management=lobby.querySelector('.room-management')
        const boxes=rows.map(row=>(row.closest('.room-seats,#teams')||row.closest('.room-list')||row).getBoundingClientRect())
        if(!toolbar?.offsetHeight)throw Error('Missing host bot actions')
        const bar=toolbar.getBoundingClientRect()
        if(boxes.some(box=>box.bottom>bar.top+1))throw Error('Bot actions above last seat')
        const clear=lobby.querySelector('#clear,#clearBots')
        if(!clear?.offsetHeight||!clear.classList.contains('room-clear-bots'))throw Error('Missing clear button')
        const gap=clear.getBoundingClientRect().top-bar.bottom
        if(gap<0||gap>13)throw Error('Clear bots must follow bot actions, gap '+gap)
        const area=lobby.querySelector('.room-roster').getBoundingClientRect()
        if(bar.top<area.top-1||clear.getBoundingClientRect().bottom>area.bottom+1)
          throw Error('Bot actions outside the visible player area')
        if(management?.offsetHeight&&management.getBoundingClientRect().top<bar.bottom-1)
          throw Error('Room management above bot actions')
        if(management?.offsetHeight&&boxes.some(box=>box.bottom>management.getBoundingClientRect().top+1))
          throw Error('Room management above last seat')
        for(const toggle of lobby.querySelectorAll('.room-seat-toggle')){
          if(toggle.offsetWidth&&toggle.scrollWidth>toggle.clientWidth+1)
            throw Error('Clipped seat details button')
        }
        for(const button of lobby.querySelectorAll('.room-remove')){
          if(button.offsetHeight&&(button.offsetHeight!==30||button.offsetWidth!==30||!button.ariaLabel))
            throw Error('Remove button size or accessible name')
        }
        return rows.map(row=>row.offsetHeight)
      }).catch(error=>{throw Error(id+' '+error.message)})
      assert(heights[0]===41,id+' missing or nonstandard seats '+heights)
      assert(heights.every(h=>h===heights[0]),id+' mixed seat heights '+heights)
      return heights[0]
    }
    const originalHeight=await seatHeight()
    const globalLevel=frame.locator('.room-lobby select:is(#level,#botLevel,#difficulty):visible')
    assert.equal(await globalLevel.count(),0,id+' global bot strength')
    const expectedLevels=['Leicht','Mittel','Schwer']
    if(id==='motocross'||id==='panic'){
      const before=await seats.count()
      await frame.locator('.room-lobby [data-bot-action=add]').click()
      await seats.nth(before).waitFor()
      await frame.locator('.room-lobby .room-remove').last().click()
      await seats.nth(before).waitFor({state:'hidden'})
      assert.equal(await seatHeight(),originalHeight,id+' after removing a bot')
    }
    if(id==='brickstorm'){
      assert.equal(originalHeight,41)
      for(const size of [2,3,4,3,2,1]){
        const action=size>await seats.count()?'add':'remove'
        await frame.locator('.room-lobby [data-bot-action='+action+']').click()
        await frame.waitForFunction(n=>document.querySelectorAll('.room-lobby .room-member').length===n,size)
        assert.equal(await seatHeight(),originalHeight,id+' seats '+size)
      }
    }
    const fill=frame.locator('.room-lobby [data-bot-action=fill]')
    if(await fill.isVisible()&&await fill.isEnabled()){
      const add=frame.locator('.room-lobby [data-bot-action=add]')
      const skill='select:is([aria-label*="Stufe"],[aria-label*="Stärke"],[aria-label*="Schwierigkeit"])'
      const inherited=[]
      {
        const editable=seats.filter({has:frame.locator('select.room-skill')})
        const index=await editable.count()
        await add.click()
        const previous=editable.nth(index)
        await previous.waitFor()
        const details=previous.locator('.room-seat-toggle:visible')
        if(await details.count()){
          await details.click()
          assert(await previous.evaluate(row=>row.offsetHeight>41&&row.scrollHeight<=row.clientHeight+1),id+' seat details must fit')
        }
        const special={brickstorm:'.handicap',castle:'[data-hero]',galaxy:'select[aria-label^="Schiff"]'}
        for(const selector of [skill,special[id]].filter(Boolean)){
          const field=previous.locator(selector)
          const value=await field.evaluate(el=>el.options[el.selectedIndex===0?1:0].value)
          await field.selectOption(value)
          inherited.push([selector,value])
        }
        if(await details.count())await details.click()
        await add.click()
        await editable.nth(index+1).waitFor()
        for(const [selector,value] of inherited){
          assert.equal(await editable.nth(index+1).locator(selector).inputValue(),value,id+' add inherits '+selector)
        }
      }
      const before=await seats.count()
      await fill.click()
      await seats.nth(before).waitFor()
      assert.equal(await seatHeight(),originalHeight,id+' filled seats')
      // Change a real bot after filling. Team, vehicle and handicap selectors
      // may share the same row, so locate the difficulty by accessible name.
      {
        for(const [selector,value] of inherited){
          assert.equal(await seats.last().locator(selector).inputValue(),value,id+' fill inherits '+selector)
        }
        const level=frame.locator('.room-member').getByRole('combobox',{name:/Stufe|Stärke|Schwierigkeit/i}).first()
        await level.waitFor({timeout:3000})
        assert.deepEqual(await level.locator('option').allTextContents(),expectedLevels,id+' individual skill names')
        assert(await level.evaluate(el=>{
          const css=getComputedStyle(el)
          return css.display.includes('flex')&&css.alignItems==='center'&&css.flexDirection==='row'
        }),id+' bot difficulty and arrow alignment')
        const next=await level.evaluate(el=>el.options[(el.selectedIndex+1)%el.options.length].value)
        assert.notEqual(await level.inputValue(),next,id+' difficulty choices')
        await level.selectOption(next)
        assert.equal(await level.inputValue(),next,id+' individual bot strength')
      }
      const deviations=await frame.evaluate(()=>{
        // Network updates can replace the rows between resolving a locator and measuring it.
        const rows=[...document.querySelectorAll('.room-lobby .room-member')].filter(row=>row.offsetWidth)
        const botNames=new Set()
        const errors=[]
        for(const row of rows){
          const box=row.getBoundingClientRect()
          const name=row.querySelector('.room-name')
          const remove=row.querySelector('.room-remove')
          if(row.classList.contains('empty'))continue
          if(!name){errors.push('missing name');continue}
          const offset=name.getBoundingClientRect().left-box.left
          if(Math.abs(offset-(remove?8:11))>1)errors.push('name offset '+offset)
          if(!remove)continue
          if(!name.classList.contains('room-bot-name'))errors.push('missing BOT badge')
          const nick=name.textContent.trim()
          if(!/^BOT [A-Za-z][A-Za-z0-9]+$/.test(nick)||name.querySelectorAll('.room-bot-prefix').length!==1)errors.push('invalid bot name '+nick)
          if(botNames.has(nick))errors.push('duplicate bot name '+nick)
          botNames.add(nick)
          const x=remove.getBoundingClientRect()
          if(Math.abs(box.right-x.right-8)>1)errors.push('remove alignment')
          const skill=row.querySelector('.room-skill')
          if(!skill||!skill.offsetWidth){errors.push('missing inline level');continue}
          if(!skill.matches('select:enabled'))errors.push('not directly editable')
          const s=skill.getBoundingClientRect()
          if(s.height!==34||Math.abs(x.left-s.right-6)>1||Math.abs(s.top+17-box.top-20.5)>1)
            errors.push('level alignment')
        }
        return errors
      })
      assert.deepEqual(deviations,[],id+' Vector Fall roster')
      const removals=frame.locator('.room-lobby .room-remove:visible')
      const total=Number(await frame.locator('.lc-bot-count b').innerText())
      assert.equal(await removals.count(),total,id+' one removal per bot')
      await removals.first().click()
      await frame.waitForFunction(n=>Number(document.querySelector('.lc-bot-count b').innerText)<n,total,{timeout:3500})
      const clear=frame.locator('.room-lobby .room-clear-bots')
      await clear.click()
      await frame.locator('.room-lobby .room-clear-bots:disabled').waitFor({timeout:3500})
      assert.equal(await seatHeight(),originalHeight,id+' after clearing')
    }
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
  await host.click('#lobbyKeys')
  assert.equal(await host.locator('#keyGames button:visible').count(),ids.length+1,'all games and lobby restored')
  assert.deepEqual(errors,[])
  console.log('PASS',targets.length,'game launchers, art, metadata, nine viewport sizes, start controls and invitations')
}
run().catch(e=>{console.error(e.message,JSON.stringify(errors));process.exitCode=1})
 .finally(async()=>{await browser?.close();server.kill()})
