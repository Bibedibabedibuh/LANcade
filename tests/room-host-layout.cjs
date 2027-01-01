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
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})

async function enter(page,id){
  await page.click('[data-game='+id+'] .enter')
  const frame=page.frameLocator('#game iframe')
  await frame.locator('.room-choice .room-player-title').waitFor()
  await page.waitForSelector('#roomLoad',{state:'hidden'})
  await frame.locator('#readyToggle[aria-pressed=false]').waitFor()
  return frame
}
async function checkBotSkills(id,h,g){
  const menu=f=>f.locator('.room-lobby select.room-skill')
  const ready=f=>f.locator('.room-lobby .room-lobby-count').filter({hasText:'12/12'})
  await h.locator('.room-lobby [data-bot-action=fill]').click()
  for(const frame of [h,g]){
    await ready(frame).waitFor()
    await menu(frame).nth(9).waitFor()
    assert.deepEqual(await menu(frame).evaluateAll(els=>els.map(e=>e.value)),Array(10).fill('1'),id)
    assert.equal(await menu(frame).locator('option').count(),30)
  }
  assert.equal(await g.locator('.room-lobby select.room-skill:enabled').count(),0)
  const name=await h.locator('.room-lobby .room-bot-name').first().textContent()
  const seat=f=>f.locator('.room-lobby .room-member').filter({hasText:name}).locator('select.room-skill')
  for(const level of ['0','2','1']){
    await seat(h).selectOption(level)
    for(const frame of [g,h]){
      await seat(frame).locator('option:checked[value="'+level+'"]').waitFor({state:'attached'})
      assert.equal(await menu(frame).evaluateAll(els=>els.filter(e=>e.value!=='1').length),level==='1'?0:1)
    }
  }
  await h.locator('.room-lobby .room-clear-bots').click()
  await menu(g).first().waitFor({state:'detached'})
}
async function strategyBots(id,h,g){
  const teams=id==='chaosconquer'
  const capacity=12
  const level='2'
  const bar=h.locator('.room-lobby .lc-bots')
  const action=name=>bar.locator('[data-bot-action='+name+']')
  const roster=f=>f.locator('#roster .room-member:has(.room-bot-name)')
  const skill='select[aria-label^="Bot-Stärke"]'
  const count=async n=>{
    for(const frame of [h,g]){
      await frame.locator('.room-lobby-count').filter({hasText:new RegExp('^'+(n+2)+'/'+capacity+'$')}).waitFor()
      assert.equal(await roster(frame).count(),n)
    }
    assert.equal(await bar.locator('.lc-bot-count b').textContent(),String(n))
    assert.equal(await action('remove').isDisabled(),!n)
    assert.equal(await h.locator('#clear').isDisabled(),!n)
    for(const cmd of ['add','fill'])assert.equal(await action(cmd).isDisabled(),n===capacity-2)
    assert.equal(await g.locator('.room-lobby :is(.lc-bots,#clear,.room-remove):visible').count(),0)
    assert.equal(await g.locator('#roster select:enabled').count(),0)
  }
  await count(0)
  await action('add').click()
  await count(1)
  const first=roster(h).first()
  const firstId=await first.getAttribute('data-room-player')
  if(teams){
    if(await h.locator('#battleMode').inputValue()==='ffa')await h.locator('#battleMode').selectOption('teams')
    await first.locator('.room-seat-toggle').click()
  }
  for(const frame of [h,g])assert.deepEqual(await roster(frame).first().locator(skill+' option').allTextContents(),['Leicht','Mittel','Schwer'])
  await first.locator(skill).selectOption(level)
  await roster(g).first().locator(skill+' option:checked[value="'+level+'"]').waitFor({state:'attached'})
  if(teams){
    if(await h.locator('#battleMode').inputValue()==='ffa')await h.locator('#battleMode').selectOption('teams')
    await first.locator('.room-seat-toggle').click()
  }
  await action('fill').click()
  await count(capacity-2)
  for(const frame of [h,g]){
    assert.ok(await roster(frame).evaluateAll(rows=>rows.every(r=>!r.hasAttribute('data-room-ready'))))
    assert.deepEqual(await roster(frame).locator(skill).evaluateAll(els=>els.map(e=>e.value)),Array(capacity-2).fill(level))
  }
  if(teams){
    const lastId=await roster(h).last().getAttribute('data-room-player')
    await first.locator('.room-seat-toggle').click()
    await first.locator('select[data-team=assign]').selectOption('s'+lastId)
    for(const frame of [h,g]){
      const seat=frame.locator('[data-room-player="'+firstId+'"]')
      if(await seat.locator('.room-seat-toggle').getAttribute('aria-expanded')==='false')await seat.locator('.room-seat-toggle').click()
      await seat.locator('small').filter({hasText:'T2'}).waitFor()
      assert.equal(await frame.locator('#roster small').filter({hasText:'T1'}).count(),capacity/2)
    }
  }else{
    for(const [mode,defenders] of [['team',6],['siege',1]]){
      await h.locator('#mode').selectOption(mode)
      await g.locator('#mode option:checked[value='+mode+']').waitFor({state:'attached'})
      assert.equal(await g.locator('#roster .room-name').filter({hasText:'①'}).count(),defenders)
    }
  }
  await action('remove').click()
  await count(capacity-3)
  // The last bot added, not the last visible seat after a swap, must be gone.
  await h.locator('[data-room-player="'+firstId+'"] .room-remove').click()
  await count(capacity-4)
  if(teams)await action('fill').click()
  await h.locator('#clear').click()
  await count(0)
  await action('add').click()
  await count(1)
  assert.equal(await first.locator(skill).inputValue(),'1')
  await h.locator('#clear').click()
  await count(0)
}
async function run(){
 const url=await address
 browser=await chromium.launch({channel:'chrome',headless:true})
 const viewport={width:1536,height:864}
 const host=await browser.newPage({viewport}),guest=await browser.newPage({viewport:{width:1024,height:768}})
 for(const page of [host,guest]){
   page.setDefaultTimeout(7500)
   page.on('pageerror',e=>errors.push(e.stack))
 }
 await host.goto(url)
 await host.click('#profile')
 await host.fill('#nick','Robin')
 await host.click('#saveName')
 await guest.goto(url.replace('127.0.0.1','localhost'))
 assert.equal(await guest.locator('#avatars [aria-pressed=true]').count(),1)
 const choices=guest.locator('#avatars button:not([hidden])')
 const filter=(key,value)=>guest.selectOption('.avatarFilters select[data-filter='+key+']',value)
 await filter('kind','game')
 assert.equal(await choices.count(),75)
 await filter('platform','console')
 await filter('era','1980')
 assert.ok(await choices.count()>0)
 assert.equal(await guest.locator('#avatars [title=Winamp]').isVisible(),false)
 await guest.click('#resetAvatars')
 await guest.fill('#avatarSearch','Winamp')
 assert.equal(await choices.count(),1)
 await guest.click('#rollAvatar')
 await guest.fill('#avatarSearch','not-a-match')
 assert.equal(await choices.count(),0)
 assert.ok(await guest.locator('#rollAvatar').isDisabled())
 await guest.click('#resetAvatars')
 assert.equal(await choices.count(),98)
 await guest.fill('#guestColor','#7846ea')
 await guest.fill('#nick','Mika')
 await guest.click('#saveName')
 await guest.locator('#who').waitFor({state:'hidden'})
 await host.locator('#people img[src="/avatars/winamp.png"]').first().waitFor({state:'attached'})
 await guest.click('#profile')
 assert.equal(await guest.locator('#avatars [aria-pressed=true]').getAttribute('title'),'Winamp')
 assert.equal(await guest.locator('#guestColor').inputValue(),'#7846ea')
 await guest.click('#cancelName')
 const games=await host.locator('.card[data-game]').evaluateAll(cs=>cs.map(c=>c.dataset.game))
 assert.equal(games.length,25)
 for(const id of games){
  if(process.env.LC_ONLY&&!process.env.LC_ONLY.split(',').includes(id))continue
  console.log('Checking',id)
  const h=await enter(host,id),g=await enter(guest,id)
  if(id==='brickstorm')for(const frame of [h,g]){
    const picture=frame.locator('.room-name .lc-portrait[src="/avatars/winamp.png"]').first()
    await picture.waitFor({state:'attached'})
    await picture.evaluate(img=>img.decode())
  }
  await g.locator('.room-player-keys').click()
  await guest.waitForSelector('#keySettings[open]')
  await guest.click('#keyGamepad')
  assert.deepEqual(await guest.locator('#keyGames button:visible').evaluateAll(tabs=>tabs.map(t=>t.dataset.bind)),[id])
  assert.ok(await guest.locator('#keyRows [data-action]:visible').count(),id+' gamepad bindings')
  await guest.click('#keyDone')
  if(id==='chaosconquer'||id==='kronenkrawall')await strategyBots(id,h,g)
  if(['dagebaem','tauziehen','jetoni','kickring','kart95','funtracks'].includes(id))await checkBotSkills(id,h,g)
  for(const frame of [h,g]){
    const average=frame.locator('.room-tabs .room-average[aria-disabled=true]')
    await average.waitFor()
    assert.equal(await frame.locator('.room-stars:visible,.room-rate-now:visible').count(),0)
    assert.equal(await frame.locator('.room-vote-count').textContent(),'(0)')
    assert.match(await average.getAttribute('aria-description'),/LANdash anmelden/)
    assert(await average.isDisabled())
    await average.dispatchEvent('click')
    assert.equal(await frame.locator('.room-stars:visible').count(),0)
  }
  const separate=['aimgott','brickstorm','cableclash','castle','kart95','triggerfriends'].includes(id)
  for(const frame of [h,g]){
    assert.equal(await frame.locator('.room-tab:visible').count(),separate?3:2,id)
    for(const n of separate?[1,0]:[0]){
      const page=frame.locator('#room-page-'+n)
      await frame.locator('.room-tab[aria-controls="room-page-'+n+'"]').click()
      assert.equal(await page.evaluate(el=>getComputedStyle(el).opacity),frame===g?'0.5':'1',id+' opacity '+n)
      assert.equal(await frame.locator('.room-readonly').count(),0,id+' no extra role hint')
      const unchanged=await frame.locator('.room-settings-title,.room-choice,.room-lobby,.room-tabs')
        .evaluateAll(nodes=>nodes.filter(el=>getComputedStyle(el).opacity!=='1').map(el=>el.className))
      assert.deepEqual(unchanged,[],id+' independent lobby areas')
      if(id==='rohrkrepierer'||id==='hoehenrausch'){
        const fields=id==='rohrkrepierer'?['wind','bounty','tiebreak']:['contact','powers','hazards','assist']
        const title=page.getByRole('heading',{name:'Zusatzregeln',exact:true})
        assert(await title.isVisible(),id+' extra rules heading')
        for(const key of fields){
          const field=page.locator('#'+key)
          assert(await field.isVisible(),id+' directly visible '+key)
          assert.equal(await field.isDisabled(),frame===g,id+' permissions '+key)
          assert.equal(await field.locator('xpath=ancestor::details').count(),0)
          assert(await field.evaluate(el=>el.getBoundingClientRect().bottom<=
            el.closest('.room-content').getBoundingClientRect().bottom+1),id+' fits without scrolling '+key)
        }
        if(id==='rohrkrepierer'){
          const layout=await page.locator('#tiebreak').evaluate(input=>{
            const label=input.closest('label')
            const text=document.createRange()
            text.selectNodeContents(label)
            const lines=[...text.getClientRects()].filter(r=>r.left>=input.getBoundingClientRect().right&&r.width>0)
            return {full:Math.abs(label.offsetWidth-label.parentElement.clientWidth)<=1,lines:lines.length}
          })
          assert.deepEqual(layout,{full:true,lines:1},'Sudden Death spans both columns on one line')
        }
      }
      for(const summary of await page.locator('details.host-fold:not([open])>summary:visible').all())await summary.click()
      if(frame===g){
        // Guests may inspect other courses. Only localSky changes their weather.
        const editable=await page.locator('select:visible:enabled,input:visible:enabled:not([readonly])').evaluateAll(fields=>fields.map(el=>el.id))
        assert.deepEqual(editable,id==='kart95'&&!n?['skyTrack']:[],id+' guest controls')
        const styles=el=>{
          const css=getComputedStyle(el)
          return [css.backgroundColor,css.borderStyle,css.borderWidth,css.borderStyle==='none'?null:css.borderColor,css.padding,css.appearance,css.height]
        }
        const field=':is(select,input[type=text],input[type=number],input[type=checkbox])[id]:visible'
        for(const input of await page.locator(field).all()){
          const key=await input.getAttribute('id')
          const hostField=h.locator('#room-page-'+n+' [id="'+key+'"]')
          if(await hostField.count()){
            assert.deepEqual(await input.evaluate(styles),await hostField.evaluate(styles),id+' field '+key)
          }
        }
      }
      const overflow=await page.evaluate(el=>{
        const area=el.closest('.room-content')
        return area.scrollWidth-area.clientWidth
      })
      assert(overflow<=2,id+' overflow '+overflow+' px')
      assert(await frame.locator('#room-page-2').isVisible())
      assert(await frame.locator('.room-player-title').isVisible())
    }
    await frame.locator('[aria-controls="room-page-help"]').click()
    assert.equal(await frame.locator('#room-page-help').evaluate(el=>getComputedStyle(el).opacity),'1',id+' help')
    const help=frame.locator('#room-page-help')
    const topics=await help.locator('.room-help-more:visible').evaluateAll(nodes=>nodes.map(el=>el.dataset.topic))
    assert.deepEqual(topics.slice(0,2),['mode','tips'],id+' shared guide')
    assert.equal(await help.locator('[data-topic=play],.room-action-table,.room-manual').count(),0,id)
    assert(await help.locator('.room-tips li').count()>=2,id+' tips')
    assert((await help.locator('.room-scoring p').textContent()).trim(),id+' scoring')
    const list=frame.locator('.room-mode-list').first()
    await list.waitFor()
    const groups=(await import('../app/public/room-modes.js')).modeGroups[id]
    if(groups){
      const selector=Object.keys(groups)[0]
      const controls=await frame.locator('#room-page-0 '+selector).evaluateAll(items=>items.map(el=>({
        key:el.dataset.mode??el.value,active:el.selected??(el.getAttribute('aria-pressed')==='true')
      })))
      const rows=await list.locator('.room-mode-row').evaluateAll(items=>items.map(el=>({
        key:el.dataset.modeKey,active:el.hasAttribute('aria-current'),tip:el.querySelector('p').textContent
      })))
      assert.equal(rows.filter(row=>row.active).length,1,id+' active mode')
      if(id==='chaosconquer'){
        const [duel]=rows.splice(rows.findIndex(row=>row.key==='duel'),1)
        assert.equal(duel.active,await frame.locator('#battleMode').getAttribute('data-duel')==='true')
        if(duel.active)for(const control of controls)control.active=false
      }
      controls.sort((a,b)=>Number(b.active)-Number(a.active))
      assert.deepEqual(rows.map(({key,active})=>({key,active})),controls,id+' mode order and selection')
      assert.equal(await list.locator('.room-mode-row').first().getAttribute('aria-current'),'true',id+' active first')
      for(const row of rows)assert.equal(row.tip,groups[selector][row.key][0],id+' '+row.key)
    }else{
      assert.equal(await list.locator('.room-mode-row').count(),id==='hoehenrausch'?2:1,id)
    }
    await frame.locator('[aria-controls="room-page-0"]').click()
  }
  const choices={
    aimgott:['#modeChoices [data-mode]',5],brickstorm:['#rules button,#goal button',6],
    bugbusters:['#mode option',9],cableclash:['#mode option',4],castle:['select[data-key=mode] option',3],
    dagebaem:['.mode-options [data-mode]',4],galaxy:['#modeChoices button',5],galopp:['#courseCards label',4],
    jetpackjumble:['#mode option',2],jumpprix:['#contest option',3],kart95:['#mode option,#format option,#balloons option',11],
    kronenkrawall:['#mode option',8],vectorfall:['#mode option',4],funtracks:['#raceMode option',4],motocross:['#raceMode option',4],panic:['#modes button',4],rohrkrepierer:['#variant option',4],
    rtminigolf:['#scoreMode option',2],
    toyboxtnt:['#mode option',4],triggerfriends:['#mode option,#teams option',7]
  }[id]
  if(choices){
    const [selector,count]=choices
    for(const frame of [h,g]){
      const rows=frame.locator(selector)
      const tips=await rows.evaluateAll(items=>items.map(el=>el.dataset.tip||el.title))
      assert.equal(tips.length,count,id+' modes '+selector)
      assert(tips.every(text=>text?.length>=12),id+' missing mode tooltip '+JSON.stringify(tips))
      assert.equal(new Set(tips).size,count,id+' distinct mode tooltips')
    }
  }
  if(id==='kickring'){
    await host.setViewportSize({width:1366,height:768})
    for(const frame of [h,g]){
      const sizes=frame.locator('#size button')
      assert.equal(await sizes.count(),3)
      assert(await sizes.evaluateAll(buttons=>buttons.every(button=>{
        const label=document.createRange()
        label.selectNodeContents(button)
        return label.getClientRects().length===1&&button.scrollWidth<=button.clientWidth+1
      })),'pitch sizes fit on one line')
      assert(await frame.locator('#stunMs').evaluate(el=>{
        const area=el.closest('.room-content')
        return area.scrollTop===0&&el.getBoundingClientRect().bottom<=area.getBoundingClientRect().bottom+1
      }),'tackle recovery visible before scrolling')
    }
    for(const ms of [1300,1900,820]){
      const selector='#stunMs button[data-value="'+ms+'"]'
      await h.locator(selector).click()
      await g.locator(selector+'[aria-pressed=true]:disabled').waitFor()
    }
    await host.setViewportSize(viewport)
  }
  if(id==='funtracks'){
    const mode=h.locator('#raceMode'),hint=h.locator('#lc-hint')
    await mode.click()
    for(const row of await mode.locator('option').all()){
      await row.hover()
      await hint.filter({hasText:await row.getAttribute('data-tip')}).waitFor()
    }
    await host.keyboard.press('Escape')
    await mode.click()
    await host.keyboard.press('ArrowDown')
    await hint.filter({hasText:await mode.locator('option').nth(1).getAttribute('data-tip')}).waitFor()
    await host.keyboard.press('Escape')
    assert.equal(await mode.inputValue(),'solo')
    await mode.selectOption('sprint')
    await h.locator('#sprintMinutes:enabled').waitFor()
    await h.locator('#sprintMinutes').selectOption('8')
    await g.locator('#sprintMinutes:disabled option[value="8"]:checked').waitFor({state:'attached'})
    assert.ok(await h.locator('#lapCount').isHidden())
    await mode.selectOption('solo')
    await h.locator('#lapCount:enabled').waitFor()
    const guestMode=g.locator('#raceMode:disabled')
    await guestMode.hover()
    await g.locator('#lc-hint').filter({hasText:await guestMode.locator('option:checked').getAttribute('data-tip')}).waitFor()
  }
  if(id==='motocross'){
    const mode=h.locator('#raceMode'),hint=h.locator('#lc-hint')
    const preview=h.locator('#racePreview')
    const pixels=()=>preview.evaluate(c=>c.toDataURL())
    const original=await pixels()
    await mode.click()
    for(const row of await mode.locator('option').all()){
      await row.hover()
      await hint.filter({hasText:await row.getAttribute('data-tip')}).waitFor()
      const a=await row.boundingBox(),b=await hint.boundingBox()
      assert(b.x>=a.x+a.width||b.x+b.width<=a.x,'keep the picker clear')
    }
    await host.keyboard.press('Escape')
    await mode.click()
    await host.keyboard.press('ArrowDown')
    await hint.filter({hasText:await mode.locator('option').nth(1).getAttribute('data-tip')}).waitFor()
    await host.keyboard.press('Escape')
    assert.equal(await mode.inputValue(),'classic')
    const guestMode=g.locator('#raceMode:disabled')
    await guestMode.hover()
    await g.locator('#lc-hint').filter({hasText:await guestMode.locator('option:checked').getAttribute('data-tip')}).waitFor()
    const design=h.locator('#trackDesign')
    const pursuit=h.locator('#pursuit')
    assert.equal(await pursuit.inputValue(),'normal')
    for(const value of ['off','extreme']){
      await pursuit.selectOption(value)
      await g.locator('#pursuit:disabled option[value='+value+']:checked').waitFor({state:'attached'})
    }
    await mode.selectOption('freestyle')
    await g.locator('#pursuit:disabled option[value=off]:checked').waitFor({state:'attached'})
    await pursuit.selectOption('normal')
    await g.locator('#pursuit:disabled option[value=normal]:checked').waitFor({state:'attached'})
    await h.locator('.room-actions button').getByText('Standard',{exact:true}).click()
    await g.locator('#raceMode:disabled option[value=classic]:checked').waitFor({state:'attached'})
    await g.locator('#pursuit:disabled option[value=normal]:checked').waitFor({state:'attached'})
    const designs=new Set([original])
    for(const value of ['canyon','forest','desert','random','city']){
      await design.selectOption(value)
      await g.locator('#trackDesign option[value='+value+']:checked').waitFor({state:'attached'})
      await h.locator('#trackDesign option[value='+value+']:checked').waitFor({state:'attached'})
      designs.add(await pixels())
    }
    assert.equal(designs.size,6,'distinct race scenes for every design')
    // Canvas backends can differ by one colour step after repeated reads.
    await preview.evaluate(c=>c.reference=c.getContext('2d').getImageData(0,0,c.width,c.height).data)
    const changes=()=>preview.evaluate(c=>{
      const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data
      let changed=0
      for(let i=0;i<data.length;i++)if(Math.abs(data[i]-c.reference[i])>12)changed++
      return changed
    })
    for(const key of ['names','mark','camera','opacity']){
      const control=h.locator('[data-personal='+key+']')
      await control.click({position:{x:4,y:5}})
      assert(await changes()>500,'redraw on '+key)
      await h.locator('.personal-reset').click()
      assert(await changes()<500,'restore race preview after '+key)
    }
    await design.selectOption('alpine')
  }
  if(id==='jetpackjumble'){
    await h.locator('#repeat').check()
    await g.locator('#repeat:checked:disabled').waitFor()
    await h.locator('#repeat').uncheck()
    await g.locator('#repeat:disabled:not(:checked)').waitFor()
  }
  if(id==='brickstorm'){
    for(const frame of [h,g])await frame.locator('[aria-controls="room-page-1"]').click()
    const buttons=h.locator('#powerRules button')
    assert.equal(await g.locator('#powerRules button:visible').count(),0)
    await buttons.last().click()
    await g.locator('#powerCount').filter({hasText:'0 / 24'}).waitFor()
    await buttons.first().click()
    await g.locator('#powerCount').filter({hasText:'24 / 24'}).waitFor()
    await h.locator('#chaos').check()
    await h.locator('#chaosSettings summary').click()
    await h.locator('#chaosSettings button').last().click()
    await g.locator('#chaosCount').filter({hasText:'0 / 8'}).waitFor()
  }
  if(id==='rohrkrepierer'){
    for(const map of [1,2,0]){
      await h.locator('#map').selectOption(String(map))
      for(const frame of [h,g]){
        const preview=frame.locator('.preview img[src="'+map+'.png"]')
        await preview.waitFor()
        await preview.evaluate(img=>img.decode())
        assert.equal(await frame.locator('#region').textContent(),['Funkstille','Eisbruch','Glutstrom'][map])
      }
    }
    await h.locator('#tiebreak').check()
    await g.locator('#tiebreak:disabled:checked').waitFor()
    await h.locator('.room-actions button').last().click()
    await g.locator('#tiebreak:not(:checked)').waitFor()
  }
  if(id==='jumpprix'&&await h.locator('#contest').count()){
    await h.locator('#zone').selectOption({index:1})
    await g.locator('#areaCount:disabled').waitFor()
    for(const [key,value] of [['weather','storm'],['daylight','night']]){
      await h.locator('#'+key).selectOption(value)
      await g.locator('#'+key+':disabled').waitFor()
      await g.locator('#'+key+' option[value="'+value+'"]:checked').waitFor({state:'attached'})
    }
    await h.locator('#contest').selectOption('missions')
    await g.locator('#targetCount:disabled').waitFor()
    for(const key of ['areaCount','events','minutes'])assert(await g.locator('#'+key).isHidden())
  }
  if(id==='kart95'){
    await h.locator('#mode').selectOption('arena')
    await g.locator('#balloons:disabled').waitFor()
    assert(await g.locator('#laps').isHidden())
    await h.locator('#mode').selectOption('series')
    await g.locator('#seriesPick:disabled').waitFor()
    await h.locator('#seriesPick').selectOption('random')
    await g.locator('#seriesPack:disabled').waitFor()
    assert(await g.locator('#track').isHidden())
  }
  if(id==='rtminigolf'){
    assert(await h.locator('#tour').isHidden())
    await h.locator('[data-world="3"]').click()
    await g.locator('#stages[data-tour="3"] figure').nth(41).waitFor()
  }
  if(id==='toyboxtnt'){
    await h.locator('#mode').selectOption('hot')
    await g.locator('#switches').waitFor({state:'hidden'})
    await h.locator('#mode').selectOption('classic')
    await g.locator('#switches:disabled').waitFor()
  }
  if(id==='triggerfriends'){
    for(const f of [h,g]){
      await f.locator('[aria-controls="room-page-help"]').click()
      await f.locator('details[data-topic=special]:not([open])>summary').click()
    }
    await h.locator('#briefing').filter({hasText:'Sichere A und B'}).waitFor()
    await h.locator('#missionHelp').selectOption('0')
    assert(await h.locator('#briefing').isHidden())
    await g.locator('#briefing').filter({hasText:'Bring die Bombe'}).waitFor()
    await h.locator('#missionHelp').selectOption('1')
    for(const f of [h,g])await f.locator('[aria-controls="room-page-0"]').click()
    await h.locator('#mode').selectOption('2')
    await g.locator('#layout:disabled').waitFor()
    assert(await g.locator('#briefing').evaluate(e=>e.hidden))
    assert(await h.locator('#missionHelp').isHidden())
    await g.locator('[aria-controls="room-page-1"]').click()
    await g.locator('#waveDuration:disabled').waitFor()
    assert(await g.locator('#fuse').isHidden())
    await h.locator('#mode').selectOption('4')
    await h.locator('#briefing').filter({hasText:'EVAC'}).waitFor({state:'attached'})
    assert(!await h.locator('#briefing').evaluate(e=>e.hidden))
    await g.locator('#winTarget:disabled').waitFor()
    assert(await g.locator('#room-page-1 .host-title:visible').filter({hasText:'Bombe'}).isHidden())
    await h.locator('#mode').selectOption('3')
    await g.locator('#fuse:disabled').waitFor()
    await g.locator('#room-page-1 .host-title').filter({hasText:'Bombe'}).waitFor()
  }
  if(id==='panic'){
    await h.locator('#gameLevel').selectOption('2')
    await h.locator('#speed').selectOption('4')
    for(const frame of [h,g]){
      const modes=frame.locator('#modes button')
      assert.deepEqual(await modes.allTextContents(),['Endless','Time Attack','Battle Royale','Training'])
      assert(await modes.evaluateAll(buttons=>buttons.every((b,i)=>!b.childElementCount&&
        b.offsetTop===buttons[i-i%2].offsetTop&&b.scrollWidth<=b.clientWidth+1)))
      assert.equal(await frame.locator('#modes button:disabled').count(),frame===g?4:0)
      assert.equal(await frame.locator('#playSettings small').count(),0)
      await frame.locator('[aria-controls="room-page-help"]').click()
      const rules=frame.locator('#room-page-help details[data-topic=options]')
      if(!await rules.evaluate(el=>el.open))await rules.locator('>summary').click()
      // Panel Panic, Time Attack level 4: 667 PAL frames at 20 ms each.
      await rules.locator('#pace').filter({hasText:'13,34 s pro Reihe'}).waitFor()
      await rules.locator('#levelInfo').filter({hasText:'6 Farben · 3 s Rettung'}).waitFor()
      await frame.locator('.room-mode-list .room-other-modes>summary').click()
      await frame.locator('.room-mode-name').filter({hasText:'Battle Royale · 2–12 Spieler'}).waitFor()
      await frame.locator('[aria-controls="room-page-0"]').click()
    }
    await h.locator('#room-page-2 #balanceToggle').click()
    await h.locator('#balanceList select').last().selectOption({index:0})
    await g.locator('#room-page-2 #balanceToggle').click()
    await g.locator('#balanceList select:disabled').last().waitFor()
  }
  for(const page of [guest,host]){
   await page.click('#back')
   if(await page.isVisible('#accept'))await page.click('#accept')
   await page.waitForSelector('#home:visible')
   const card=page.locator('.card[data-game='+id+'] .card-rating')
   await card.waitFor()
   assert.equal(await card.textContent(),'–(0)',id)
  }
  const end=host.locator('[data-game='+id+'] .end')
  if(await end.isVisible()){
    await end.click()
    await host.click('#accept')
  }
  await guest.waitForSelector('#home:visible')
  await end.waitFor({state:'hidden'})
 }
 assert.deepEqual(errors,[])
 console.log('PASS adaptive host settings, groups, dependencies and guest access')
}
run().catch(e=>{console.error(e.stack.slice(0,600),errors.slice(0,3));process.exitCode=1})
 .finally(async()=>{await browser?.close();server.kill()})


