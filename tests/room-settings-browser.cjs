const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const assert=require('node:assert/strict')
const path=require('node:path')
const readyAll=require('./ready-all.cjs')

const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
  {cwd:path.resolve(__dirname,'..'),windowsHide:true})
const url=new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>reject(Error('LANcade did not start')),30000)
  server.on('error',reject)
  server.stdout.on('data',data=>{
    const address=String(data).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(address){clearTimeout(timeout);resolve(address)}
  })
})

const pageErrors=[]
let browser

async function enter(page,id,action='enter'){
  await page.locator('.card[data-game='+id+'] .'+action).click()
  const frame=page.frameLocator('#game iframe')
  await frame.locator('.room-tabs').waitFor()
  await page.locator('#roomLoad').waitFor({state:'hidden'})
  return frame
}
async function leave(page){
  await page.frameLocator('#game iframe').locator('body').evaluate(()=>{
    if(document.pointerLockElement)document.exitPointerLock()
  })
  await page.click('#back')
  await page.locator('#accept:visible,#home:visible').first().waitFor()
  if(await page.isVisible('#accept'))await page.click('#accept')
  await page.locator('#home').waitFor()
}
async function value(frame,id,expected){
  await frame.locator('#'+id+' option:checked[value="'+expected+'"]').waitFor({state:'attached'})
}
async function preset(frame,action){
  await frame.locator('.room-actions button').getByText(action,{exact:true}).click()
}
async function visibleText(frame,text,count){
  const messages=frame.locator('.room-dock :text-is("'+text+'"):visible')
  if(count===1)await messages.waitFor()
  assert.equal(await messages.count(),count,text)
}

async function checkDropdown(host,select){
  const before=await select.evaluate(el=>el.selectedIndex)
  const highlighted=()=>select.locator('option').evaluateAll(options=>options
    .filter(o=>getComputedStyle(o).backgroundColor==='rgb(137, 255, 238)')
    .map(o=>[o.index,getComputedStyle(o).color]))
  const expected=index=>[[index,'rgb(14, 23, 44)']]
  await select.click()
  await select.locator('option:checked').waitFor()
  assert.deepEqual(await highlighted(),expected(before))
  await host.keyboard.press('ArrowDown')
  assert.deepEqual(await highlighted(),expected(before+1))
  await select.locator('option').first().hover()
  assert.deepEqual(await highlighted(),expected(0))
  await host.keyboard.press('Escape')
  assert.equal(await select.evaluate(el=>el.selectedIndex),before)
}

async function cableClash(host,guest,viewer){
  const h=await enter(host,'cableclash')
  await visibleText(h,'Lade jemanden ein oder füge einen Bot hinzu.',1)
  await h.locator('.room-tab').getByText('Hilfe',{exact:true}).click()
  await h.locator('[data-topic=options]>summary').click()
  await h.locator('[data-group=round]>summary').click()
  await h.locator('.room-help dt').getByText('Wormholes',{exact:true}).waitFor()
  await h.locator('.room-tab').first().click()

  const w=await enter(viewer,'cableclash','watch')
  assert(await w.locator('#start').isHidden())
  assert(await w.locator('.room-actions button').last().isHidden())
  assert(await w.locator('#duration').isDisabled())
  await visibleText(w,'Du schaust zu.',1)
  assert(await w.locator('#cableStyle').isDisabled())
  assert(await w.locator('#gridStyle').isEnabled())

  const g=await enter(guest,'cableclash')
  await guest.click('#gameGraphics')
  assert.equal(await guest.innerText('#effectsReduced'),'Reduced')
  await guest.click('#effectsReduced')
  await guest.click('#retroApply')
  const reduced=frame=>frame.locator('html').evaluate(el=>el.hasAttribute('data-reduced-effects'))
  assert(await reduced(g))
  assert(!await reduced(h))
  assert(!await reduced(w))
  await visibleText(h,'Lade jemanden ein oder füge einen Bot hinzu.',0)
  assert(await g.locator('.room-settings-pane #duration').isDisabled())
  assert.equal(await g.getByText('The room leader sets the game rules.',{exact:true}).count(),0)
  assert.equal(await g.locator('#room-page-0').evaluate(e=>getComputedStyle(e).opacity),'0.5')
  await g.locator('.room-tabs .room-player-keys').waitFor()
  await h.locator('.room-settings-pane #maps').waitFor()
  for(const [frame,headings] of [[h,['Arenen','Parameter']],[g,['Arenas','Parameters']]]){
    assert.equal(await frame.locator('.room-choice #cablePrefs select:enabled').count(),5)
    assert.deepEqual(await frame.locator('#room-page-0 h3').allTextContents(),headings)
    assert.equal(await frame.locator('#maps label canvas').count(),4)
    assert.deepEqual(await frame.locator('#maps input[type=radio]').evaluateAll(inputs=>
      inputs.map(input=>getComputedStyle(input).opacity)),['0','0','0','0'])
    assert.equal(await frame.locator('#maps label:has(input:checked)').count(),1)
    assert.deepEqual(await frame.locator('#settings select:visible').evaluateAll(nodes=>nodes.map(el=>el.id)),['mode','duration','speed'])
    assert(await frame.locator('#parameterTitle').evaluate(title=>{
      const maps=document.getElementById('maps').getBoundingClientRect()
      return maps.bottom<=title.getBoundingClientRect().top&&
        title.getBoundingClientRect().bottom<=document.getElementById('duration').getBoundingClientRect().top
    }))
  }
  const personal={cableStyle:'neon',plugStyle:'fiber',highlight:'glow',nameTags:'all',gridStyle:'contrast'}
  const preview=()=>h.locator('#lookPreview').evaluate(canvas=>canvas.toDataURL())
  for(const [key,count] of [['cableStyle',5],['plugStyle',4],['gridStyle',3]]){
    const images=new Set()
    for(let index=0;index<count;index++){
      await h.locator('#'+key).selectOption({index})
      images.add(await preview())
    }
    assert.equal(images.size,count,key)
  }
  for(const [key,option] of Object.entries(personal))await h.locator('#'+key).selectOption(option)
  await g.locator('#gridStyle').selectOption('off')
  assert.equal(await h.locator('#maps label').evaluateAll(cards=>new Set(cards.map(el=>el.offsetTop)).size),1)
  assert(await h.locator('.room-lobby #level').isHidden())
  await checkDropdown(host,h.locator('#duration'))
  assert(await g.locator('.room-actions button').last().isHidden())
  await g.locator('.room-lobby-link').click()
  assert(await g.locator('.room-lobby-title').evaluate(heading=>heading===document.activeElement))
  await g.locator('.room-tab').getByText('Help',{exact:true}).click()
  assert.deepEqual(await g.locator('.room-quick-guide h3').allTextContents(),['How to play','Win conditions'])
  await g.locator('.room-mode-row[aria-current] .room-mode-active').filter({hasText:'✓ Active'}).waitFor()
  await g.locator('[data-topic=options]>summary').click()
  await g.locator('[data-group=round]>summary').click()
  await g.locator('.room-help dt').getByText('Round length',{exact:true}).waitFor()
  await w.locator('[aria-controls="room-page-help"]').click()
  for(const key of ['combined','lms','collected','length']){
    await h.locator('#mode').selectOption(key)
    for(const frame of [g,w]){
      await frame.locator('.room-mode-row[aria-current][data-mode-key='+key+']').waitFor()
      assert.equal(await frame.locator('.room-mode-row[aria-current]').count(),1)
      assert.equal(await frame.locator('.room-mode-overview :is(button,input,select)').count(),0)
      const score=await frame.locator('.room-scoring').textContent()
      assert.match(score,{combined:/60/,lms:/life|Leben/,collected:/collection total|Sammelsumme/,length:/whistle|Abpfiff/}[key])
    }
    assert.ok(await g.locator('[data-topic=options]').evaluate(d=>d.open))
    if(key==='lms'){
      await h.locator('#lives').selectOption('5')
      await value(g,'lives','5')
      await value(w,'lives','5')
      assert.match(await g.locator('[data-mode-key=lms]').textContent(),/1, 3 or 5 lives/)
      assert.ok(await g.locator('#lives').isDisabled())
      assert.ok(await w.locator('#lives').isDisabled())
    }
  }
  await w.locator('.room-tab').first().click()
  await g.locator('.room-tab').first().click()
  await h.locator('#maps label:has(input[value=infinity])').click()
  await g.locator('#maps input[value=infinity]:checked').waitFor({state:'attached'})
  await h.locator('#duration').selectOption('180')
  await value(g,'duration','180')
  await h.locator('.room-tab').nth(1).click()
  await h.locator('#wrap').uncheck()
  await g.locator('#wrap:not(:checked)').waitFor({state:'attached'})

  await preset(h,'Standard')
  for(const [key,option] of Object.entries(personal))await value(h,key,option)
  await value(g,'cableStyle','classic')
  await value(g,'gridStyle','off')
  await value(g,'duration','120')
  assert(await h.locator('#room-page-1').isVisible())
  await h.locator('.room-tab').first().click()
  await g.locator('#maps input[value=classic]:checked').waitFor({state:'attached'})
  await h.locator('#maps label:has(input[value=infinity])').click()
  await g.locator('#maps input[value=infinity]:checked').waitFor({state:'attached'})
  await h.locator('#duration').selectOption('180')
  await value(g,'duration','180')
  await h.locator('.room-tab').nth(1).click()
  await h.locator('#wrap').uncheck()
  await g.locator('#wrap:not(:checked)').waitFor({state:'attached'})

  await h.locator('[data-bot-action=add]').click()
  await h.locator('#players select').waitFor({state:'attached'})
  const seat=h.locator('#players .room-seat-toggle:visible')
  if(await seat.count())await seat.click()
  await checkDropdown(host,h.locator('#players select'))
  await h.locator('#players select').selectOption('2')
  await h.locator('.lc-bot-count b').getByText('1',{exact:true}).waitFor()
  assert.equal(await g.locator('.room-lobby #players select:enabled').count(),0)
  for(const frame of [h,g]){
    await frame.locator('.room-lobby-count').getByText('3/12',{exact:true}).waitFor()
    assert.equal(await frame.locator('.room-lobby [data-room-ready=pending]').count(),2)
    assert.equal(await frame.locator('.room-lobby [data-room-ready]').count(),2)
  }
  await g.locator('#readyToggle').click()
  for(const frame of [h,g]){
    const ready=frame.locator('.room-lobby [data-room-ready=ready]').filter({hasText:'Mika'})
    const pending=frame.locator('.room-lobby [data-room-ready=pending]').filter({hasText:'Host'})
    const border=row=>row.evaluate(node=>getComputedStyle(node).borderInlineStartColor)
    await ready.waitFor()
    await pending.waitFor()
    assert.equal(await border(ready),'rgb(112, 236, 156)')
    assert.equal(await border(pending),'rgb(255, 207, 97)')
  }
  await g.locator('#readyToggle[aria-pressed=true]').click()
  await h.locator('.room-lobby [data-room-ready=pending]').getByText('Mika').waitFor()
  assert.equal(await h.locator('#players select').inputValue(),'2')
  await h.locator('[data-bot-action=remove]').click()
  await h.locator('.lc-bot-count b').getByText('0',{exact:true}).waitFor()
  assert(await g.locator('[data-bot-action=add]').isHidden())
  await readyAll(host,guest)
  await visibleText(g,'All ready · Waiting for the host',1)
  await h.locator('#start').click()
  await h.locator('.room-tabs').waitFor({state:'hidden'})
  const saved=await h.locator('body').evaluate(()=>JSON.parse(localStorage.getItem('lancade.round.cableclash')))
  assert.equal(saved.arena,'infinity')
  assert.equal(saved.wrap,false)
  assert.equal(saved.duration,'180')
  assert.equal(saved.level,undefined)
  for(const key of Object.keys(personal))assert.ok(!(key in saved))

  await leave(viewer)
  await leave(guest)
  await leave(host)
  const reopened=await enter(host,'cableclash')
  await preset(reopened,'Letzte Runde')
  for(const [key,option] of Object.entries(personal))await value(reopened,key,option)
  await value(reopened,'duration','180')
  await reopened.locator('#maps input[value=infinity]:checked').waitFor({state:'attached'})
  await reopened.locator('#wrap:not(:checked)').waitFor({state:'attached'})
  await leave(host)
}

async function toybox(host,guest){
  const h=await enter(host,'toyboxtnt'),g=await enter(guest,'toyboxtnt')
  const grid='.room-choice #characters '
  for(const frame of [h,g]){
    await frame.locator(grid+'button:disabled').waitFor()
    assert.equal(await frame.locator(grid+'canvas').count(),12)
    assert.equal(await frame.locator(grid+'[aria-pressed=true]').count(),1)
  }
  for(const [a,b] of [[h,g],[g,h]]){
    const pick=a.locator(grid+'button:enabled[aria-pressed=false]').last()
    const avatar=await pick.getAttribute('data-avatar')
    const selected=grid+'[data-avatar="'+avatar+'"]'
    await pick.click()
    await a.locator(selected+'[aria-pressed=true]').waitFor()
    await b.locator(selected+':disabled').waitFor()
    assert.equal(await a.locator(grid+'[aria-pressed=true]').count(),1)
  }
  await readyAll(host,guest)
  await h.locator('#start').click()
  for(const frame of [h,g]){
    await frame.locator('#board').waitFor()
    await frame.locator('#characters').waitFor({state:'hidden'})
  }
  await leave(guest)
  await leave(host)
}

async function galaxy(host,guest){
  const h=await enter(host,'galaxy')
  const g=await enter(guest,'galaxy')
  assert.deepEqual(await h.locator('#room-page-0 h3').allTextContents(),['Startsektor','Spielmodus','Parameter'])
  assert.deepEqual(await g.locator('#room-page-0 h3').allTextContents(),['Starting sector','Game mode','Parameters'])
  const viewport=host.viewportSize()
  await host.setViewportSize({width:1200,height:650})
  assert.equal(await h.locator('#sectorChoices button').evaluateAll(cards=>new Set(cards.map(card=>card.offsetTop)).size),2)
  await host.setViewportSize(viewport)
  for(const [frame,access] of [[h,'enabled'],[g,'disabled']]){
    const summary=frame.locator('#sectorSettings summary')
    const choices=frame.locator('#sectorChoices')
    assert.equal(await choices.isVisible(),frame===h)
    if(frame===h){
      await summary.click()
      await choices.waitFor({state:'hidden'})
    }
    await summary.click()
    await choices.waitFor()
    const cards=frame.locator('#sectorChoices button:'+access)
    assert.equal(await cards.count(),10)
    assert.equal(await frame.locator('#modeChoices button:'+access).count(),5)
    const images=cards.locator('img')
    assert.equal(await images.evaluateAll(nodes=>new Set(nodes.map(n=>n.style.left+','+n.style.top)).size),10)
    await images.first().evaluate(img=>img.decode())
  }
  const sector=h.locator('#sectorChoices button[value="9"]')
  await sector.press('Enter')
  await g.locator('#sectorChoices button[aria-pressed=true]').filter({hasText:'Event Horizon'}).waitFor()
  assert(await sector.evaluate(n=>n===document.activeElement))
  await h.locator('#modeChoices button[value=survival]').click()
  await g.locator('#modeChoices button[value=survival][aria-pressed=true]').waitFor()
  await h.locator('#settings select[data-option=minutes]:disabled').waitFor()
  await preset(h,'Standard')
  for(const frame of [h,g]){
    await frame.locator('#sectorChoices button[value="0"][aria-pressed=true]').waitFor()
    await frame.locator('#modeChoices button[value=score][aria-pressed=true]').waitFor()
  }
  await h.locator('#settings select[data-option=minutes]:enabled').waitFor()
  await leave(guest)
  await leave(host)
}

async function brickstorm(host,guest){
  const h=await enter(host,'brickstorm')
  await visibleText(h,'Lade jemanden ein oder füge einen Bot hinzu.',1)
  const g=await enter(guest,'brickstorm')
  assert.deepEqual(await h.locator('#room-page-0 h3').allTextContents(),['Spielmodus','Spielziel','Arenen','Parameter'])
  assert.deepEqual(await g.locator('#room-page-0 h3').allTextContents(),['Game mode','Objective','Arenas','Parameters'])
  assert.equal(await h.locator('#scenes button:enabled canvas').count(),8)
  assert.equal(await g.locator('#scenes button:disabled').count(),8)
  await h.locator('#scenes button').filter({hasText:'Deep Space'}).press('Enter')
  await g.locator('#scenes button[aria-pressed=true]').filter({hasText:'Deep Space'}).waitFor()
  assert.equal(await g.locator('#genre').count(),0)
  assert.equal(await g.locator('#track option').count(),4)
  assert.equal(await g.locator('#track option').filter({hasText:/Tetris [ABC]/}).count(),3)
  await g.locator('.room-choice #track').selectOption({label:'Random'})
  await g.locator('.room-tab').nth(1).click()
  await g.locator('#powerRules summary').click()
  await g.locator('#powerChoices label:has(#powerLaser:disabled) b').hover()
  await g.locator('#lc-hint').filter({hasText:'Clear one column'}).waitFor()
  await g.locator('.room-tab').first().click()
  await h.locator('#strength').selectOption('3')
  await value(g,'strength','3')
  await h.locator('#rules button[value=classic]').click()
  await g.locator('#rules button[value=classic][aria-pressed=true]').waitFor()
  await h.locator('#strength:disabled').waitFor()
  await preset(h,'Standard')
  await g.locator('#rules button[value=storm][aria-pressed=true]').waitFor()
  await g.locator('#scenes button[aria-pressed=true]').filter({hasText:'Neon City'}).waitFor()
  assert.equal(await g.locator('#track').inputValue(),'-4')
  await value(g,'strength','1')
  for(const frame of [h,g]){
    await frame.locator('[aria-controls="room-page-help"]').click()
    await frame.locator('[data-topic=options]>summary').click()
    await frame.locator('[data-chapter=items]>summary').click()
    await frame.locator('[data-chapter=items] #items').waitFor()
    assert.equal(await frame.locator('#guide #items').count(),0)
  }
  await readyAll(host,guest)
  await h.locator('#start').click()
  for(const frame of [h,g]){
    await frame.locator('#guide #items').waitFor({state:'attached'})
    assert.equal(await frame.locator('#guide #titleList p').count(),23)
    assert.equal(await frame.locator('#items').count(),1)
  }
  await h.locator('nav .help').click()
  await h.locator('#guide #items').waitFor()
  await h.locator('#guide #close').click()
  await leave(guest)
  await leave(host)
}

async function aimGott(host){
  const h=await enter(host,'aimgott')
  const veil=()=>h.locator('body').evaluate(async()=>{
    const {vision}=await import('./perk-view.js')
    const c=document.createElement('canvas').getContext('2d')
    vision(c,1,1,{debuff:{kind:'flash',start:0,until:5000}},150)
    return Array.from(c.getImageData(0,0,1,1).data)
  })
  const normal=await veil()
  await host.click('#gameGraphics')
  await host.click('#effectsReduced')
  const muted=await veil()
  assert(normal[0]>240&&muted[0]<60&&muted[3]===normal[3]&&normal[3]>160,'same opacity, dark veil')
  await host.click('#retroCancel')
  await h.locator('html[data-reduced-effects]').waitFor({state:'detached'})
  assert.deepEqual(await veil(),normal)
  await h.locator('#value').fill('4.7')
  await h.locator('#speed').press('ArrowRight')
  assert.equal(await h.locator('#testSpeed').textContent(),'4,8')
  await h.locator('#mapChoices [data-map=random]').click()
  await h.locator('#mapChoices [data-map=random][aria-pressed=true]').waitFor()
  await h.locator('.room-tab').getByText('Hilfe',{exact:true}).click()
  await h.locator('[data-topic=options]>summary').click()
  assert(await h.locator('[data-topic=extra]').isHidden())
  await h.locator('[aria-controls="room-page-0"]').click()
  await h.locator('#modeChoices [data-mode=arcade]').click()
  await h.locator('#modeChoices [data-mode=arcade][aria-pressed=true]').waitFor()
  await h.locator('[aria-controls="room-page-help"]').click()
  await h.locator('[data-topic=extra]>summary').click()
  await h.locator('#guideItems tr[data-active=true]').first().waitFor()
  assert.equal(await h.locator('#guideItems tr[data-active=false]:visible').count(),0)
  assert(await h.locator('#room-page-help #rules').isHidden())
  await h.locator('.room-tab').getByText('Regeln',{exact:true}).click()
  await h.locator('#room-page-1 #ruleForm').waitFor()
  assert(await h.locator('#guideItems').isHidden())
  await h.locator('#roundGoal').fill('9')
  await h.locator('#openRules[aria-pressed=true]').waitFor({state:'attached'})
  await h.locator('.room-tabs .room-sound').waitFor()
  await readyAll(host)
  await h.locator('#start').click()
  await h.locator('.room-tabs').waitFor({state:'hidden'})
  await h.locator('body > #audio').waitFor({state:'attached'})
  const saved=await h.locator('body').evaluate(()=>JSON.parse(localStorage.getItem('lancade.round.aimgott')))
  assert.equal(saved.custom.goal,9)
  assert.equal(saved.mapChoices,'random')
  await leave(host)
  const reopened=await enter(host,'aimgott')
  await preset(reopened,'Standard')
  assert.equal(await reopened.locator('#value').inputValue(),'4.8')
  assert.equal(await reopened.locator('#speed').inputValue(),'4.8')
  assert.equal(await reopened.locator('#testSpeed').textContent(),'4,8')
  await reopened.locator('#mapChoices [data-map=yard][aria-pressed=true]').waitFor()
  assert.equal(await reopened.locator('#roundGoal').inputValue(),'3')
  await preset(reopened,'Letzte Runde')
  await reopened.locator('#openRules[aria-pressed=true]').waitFor()
  await reopened.locator('#openRules').click()
  assert.equal(await reopened.locator('#roundGoal').inputValue(),'9')
  assert.equal(await reopened.locator('#value').inputValue(),'4.8')
  await leave(host)
}

async function clientColumns(host,guest){
  const golfHost=await enter(host,'rtminigolf')
  const golfGuest=await enter(guest,'rtminigolf')
  const seconds=golfGuest.locator('.room-settings-pane #seconds')
  assert(await seconds.isVisible()&&await seconds.isDisabled())
  await golfHost.locator('#seconds').selectOption('100')
  await value(golfGuest,'seconds','100')
  await leave(guest)
  await leave(host)
}

async function bugbusters(host,guest){
  const h=await enter(host,'bugbusters')
  const g=await enter(guest,'bugbusters')
  await h.locator('#mode').selectOption('short')
  await value(g,'mode','short')
  assert.equal(await g.locator('#mode option:checked').innerText(),'Short Circuit')
  assert(await g.locator('#mode').isDisabled())
  await h.locator('#bugs').selectOption('24')
  await value(g,'bugs','24')
  assert.equal(await h.locator('#bold').count(),0)
  for(const frame of [h,g]){
    assert.equal(await frame.locator('.room-player-tools button:visible').count(),2)
    assert.equal(await frame.locator('.room-mix-open,.room-mixer,#mix-lan,#mix-music,#mix-effects').count(),0)
  }
  await h.locator('.room-sound').click()
  await h.locator('.room-sound[aria-pressed=false]').waitFor()
  await g.locator('.room-sound[aria-pressed=true]').waitFor()
  await h.locator('.room-sound').click()
  await h.locator('#shell').selectOption('bubble')
  assert(await h.locator('#room-page-0 #seconds').isVisible())
  assert.deepEqual(await h.locator('#seconds option').evaluateAll(all=>all.map(el=>el.value)),['60','120','180','300','420','600','0'])
  for(const time of ['600','0']){
    await h.locator('#seconds').selectOption(time)
    await value(g,'seconds',time)
  }
  assert.equal(await g.locator('#seconds option:checked').innerText(),'Endless')
  await h.locator('#four').check()
  await h.locator('#repeat').check()
  await g.locator('#four:checked:disabled').waitFor({state:'attached'})
  await g.locator('#repeat:checked:disabled').waitFor({state:'attached'})
  for(const room of [h,g])assert.equal(await room.locator('#split,#roster .assist').count(),0)
  await preset(h,'Standard')
  await value(g,'mode','sprint')
  await value(g,'bugs','15')
  await value(g,'seconds','120')
  await g.locator('#four:not(:checked)').waitFor({state:'attached'})
  await g.locator('#repeat:not(:checked)').waitFor({state:'attached'})
  await value(h,'shell','bubble')
  await value(g,'shell','prism')
  await leave(guest)
  await leave(host)
}

async function jetoni(host,guest,viewer){
  const h=await enter(host,'jetoni')
  const g=await enter(guest,'jetoni')
  const w=await enter(viewer,'jetoni','watch')
  assert(await w.locator('#start').isHidden())
  assert(await w.locator('#mins').isDisabled())
  await w.locator('[aria-controls="room-page-help"]').click()
  await w.locator('.room-mode-name').filter({hasText:'Münzschieber'}).waitFor()
  await w.locator('[data-topic=mode]>summary').click()
  await w.locator('.room-scoring p').filter({hasText:'letzten Schub'}).waitFor()
  await leave(viewer)
  for(const key of ['mins','startCash','rubberBand','cashLess','cashMore']){
    const field=g.locator('.room-settings-pane #'+key)
    assert(await field.isVisible()&&await field.isDisabled(),key)
  }
  assert(await h.locator('.room-tabs .room-sound').isEnabled())
  await h.locator('#mins').fill('12 min')
  await h.locator('#mins').blur()
  await h.locator('#startCash').fill('30')
  await h.locator('#startCash').blur()
  await guest.frames().find(frame=>frame.url().includes('/jetoni/')).waitForFunction(()=>
    document.getElementById('mins').value==='12 min'&&document.getElementById('startCash').value==='30')
  assert(await g.locator('#readyToggle').isEnabled())
  await leave(guest)
  await leave(host)
}

async function run(){
  const address=await url
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({reducedMotion:'no-preference',viewport:{width:1366,height:768}})
  const guest=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  const viewer=await browser.newPage({reducedMotion:'no-preference',viewport:{width:844,height:390}})
  for(const [page,name] of [[host,'Host'],[guest,'Mika'],[viewer,'Jule']]){
    page.setDefaultTimeout(7500)
    page.on('pageerror',error=>pageErrors.push([name,error.message]))
    await page.goto(page===host?address:address.replace('127.0.0.1','localhost'))
    if(page!==host){
      await page.fill('#nick',name)
      await page.click('#saveName')
    }
    await page.locator('#who').waitFor({state:'hidden'})
    if(page===guest)await page.locator('button.language:visible').first().click()
  }
  await bugbusters(host,guest)
  await cableClash(host,guest,viewer)
  await toybox(host,guest)
  await brickstorm(host,guest)
  await galaxy(host,guest)
  await aimGott(host)
  await clientColumns(host,guest)
  await jetoni(host,guest,viewer)
  assert.deepEqual(pageErrors,[])
  console.log('PASS room presets, dependencies, permissions, German/English notices, bots and launch')
}
run().catch(error=>{console.error(error,pageErrors);process.exitCode=1})
  .finally(async()=>{await browser?.close();server.kill()})
