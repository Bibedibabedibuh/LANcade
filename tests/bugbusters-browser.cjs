const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const path=require('node:path')
const readyAll=require('./ready-all.cjs')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const errors=[]
const seats=Number(process.env.PIXEL_SEATS)
let browser,host
const frame=p=>p.frameLocator('#game iframe')
const shot=async label=>{if(process.env.BUG_SHOTS)await host.screenshot({path:'out/bugbusters-'+label+'.png'})}
async function run(){
 const url=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),30000)
  server.stderr.on('data',d=>console.log(String(d)))
  server.stdout.on('data',d=>{const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
   if(url){clearTimeout(timer);resolve(url)}})
 })
 browser=await chromium.launch({channel:'chrome'})
 async function player(name){
  const page=await browser.newPage({viewport:{width:1366,height:768},hasTouch:!seats})
  if(process.env.PIXEL_FAST)await require('./room-audio.cjs').instrument(page)
  if(process.env.PIXEL_FAST)await page.addInitScript(()=>{
   window.musicChanges=[]
   const target=AudioParam.prototype.setTargetAtTime
   AudioParam.prototype.setTargetAtTime=function(value,time,ramp){
    if(ramp===.012)window.musicChanges.push(value)
    return target.call(this,value,time,ramp)
   }
  })
  if(process.env.PIXEL_REMATCH)await page.addInitScript(()=>{
   const active=new Set(),schedule=window.setInterval,cancel=window.clearInterval
   window.setInterval=(callback,delay,...args)=>{
    const timer=schedule(callback,delay,...args)
    if(delay===90&&callback.name==='render')active.add(timer)
    return timer
   }
   window.clearInterval=timer=>{active.delete(timer);cancel(timer)}
   window.activeReveals=()=>active.size
  })
  if(seats===2)await page.addInitScript(()=>localStorage.setItem('lancade.language','en'))
  page.setDefaultTimeout(10500)
  page.on('pageerror',e=>{errors.push(e.stack);console.log(e.stack)})
  page.on('dialog',d=>d.accept())
  await page.goto(name?url.replace('127.0.0.1','localhost'):url)
  if(!name)await page.click('#profile')
  await page.fill('#nick',name||'Test Alpha');await page.click('#saveName')
  return page
 }
 const enter=async(p,watch=false)=>{
  const card=p.locator('[data-game=bugbusters].card')
  await card.locator(watch?'.watch:visible,.enter[data-watch]':'.enter').click()
  await frame(p).locator('.lc-show').waitFor({state:'attached'})
 }
 host=await player()
 assert.equal((await host.locator('[data-game=bugbusters] h3').textContent()).trim(),'PIXEL PLAGUE')
 await enter(host)
 const h=frame(host)
 const addBot=async(level,i=0)=>{
  await h.locator('[data-bot-action=add]').click()
  const row=h.locator('#roster .player:has(select[data-bot])').nth(i)
  const field=row.locator('select.room-skill[data-bot]')
  await field.selectOption(level)
  await field.locator('option[value="'+level+'"]:checked').waitFor({state:'attached'})
 }
 await h.locator('.room-settings-title').waitFor()
 assert.equal(await h.locator('title').textContent(),'Pixel Plague')
 assert.equal(await h.locator('#split,#roster .assist').count(),0)
 assert.deepEqual(await host.evaluate(()=>{
  const keys=window.LANcadeKeys
  return [keys.action('bugbusters','KeyC'),keys.action('bugbusters','Space'),
   Object.hasOwn(keys.padLayout('bugbusters'),'split'),keys.codes('bugbusters','hold'),keys.padLayout('bugbusters').hold]
 }),[null,'drop',false,['ShiftLeft','ShiftRight'],[2]])
 const checkTips=async room=>{
  const hint=room.locator('#lc-hint')
  const field=room.locator('#ghost')
  const tip=await field.getAttribute('aria-description')
  assert.ok(tip?.length>30)
  await field.locator('..').hover()
  await hint.filter({hasText:tip}).waitFor()
  await room.locator('.room-settings-title').hover()
  await room.locator('#shell').press('Tab')
  await hint.filter({hasText:tip}).waitFor()
  const modes=await room.locator('#mode option').evaluateAll(options=>options.map(o=>[o.textContent,o.dataset.tip]))
  assert.equal(modes.length,9)
  await room.locator('[aria-controls="room-page-help"]').click()
  const rows=room.locator('.room-mode-row')
  assert.equal(await rows.count(),modes.length)
  for(const [i,[name,tip]] of modes.entries()){
    const row=rows.filter({hasText:name})
    assert.ok(tip.length>15&&(await row.count())===1,name)
    assert.equal(await row.locator('p').textContent(),tip)
  }
  await room.locator('[aria-controls="room-page-0"]').click()
  await room.locator('#mode').hover({force:true})
  const selected=await room.locator('#mode option:checked').getAttribute('data-tip')
  await hint.filter({hasText:selected}).waitFor()
  await room.locator('.room-settings-title').hover()
 }
 await checkTips(h)
 if(process.env.PIXEL_COOP){
  const guest=await player('WWW')
  await enter(guest)
  const g=frame(guest)
  assert.equal(await h.locator('#wins').inputValue(),'1')
  assert.equal(await h.locator('#hold').isChecked(),false)
  await h.locator('#wins').selectOption('3')
  await h.locator('#hold').check()
  await g.locator('#wins:disabled option[value="3"]:checked').waitFor({state:'attached'})
  await g.locator('#hold:disabled:checked').waitFor({state:'attached'})
  for(const id of ['hold','wins'])assert.ok((await g.locator('#'+id).getAttribute('aria-description'))?.length>30)
  await h.locator('#bugs').selectOption('9')
  await h.locator('#mode').selectOption('swap')
  await h.locator('#seconds').selectOption('60')
  await h.locator('[data-bot-action=fill]').click()
  for(const room of [h,g]){
   await room.locator('#teamLoad').filter({hasText:'108'}).waitFor({state:'attached'})
   await room.locator('#seconds option:checked').filter({hasText:/3 (Wechsel|swaps)/}).waitFor({state:'attached'})
   assert.match(await room.locator('#seconds option[value="120"]').textContent(),/7 (Wechsel|swaps)/)
   assert.equal(await room.locator('#seconds').inputValue(),'60')
  }
  assert.ok(await g.locator('#seconds').isDisabled())
  await shot('swap-time')
  await h.locator('#mode').selectOption('shared')
  await h.locator('#seconds').selectOption('120')
  for(const room of [h,g]){
   await room.locator('#seconds option:checked').filter({hasText:/54 (Viren|viruses)/}).waitFor({state:'attached'})
   assert.equal(await room.locator('#seconds option').count(),7)
  }
  await shot('shared-time')
  await h.locator('#seconds').selectOption('0')
  await g.locator('#seconds option[value="0"]:checked').waitFor({state:'attached'})
  await h.locator('#mode').selectOption('rush')
  await g.locator('#seconds option[value="120"]:checked').waitFor({state:'attached'})
  assert.equal(await h.locator('#teamLoad').isVisible(),false)
  assert.doesNotMatch(await g.locator('#seconds option:checked').textContent(),/·/)
  assert.deepEqual(errors,[])
  return console.log('Coop clock, host, guest, 12 seats, endless, rush OK')
 }
 if(process.env.PIXEL_INPUTS){
  await h.locator('#mode').selectOption('shared')
  await h.locator('#hold').check()
  const guest=await player('Probe')
  const leaked=[]
  guest.on('websocket',socket=>{
   if(socket.url().includes('/socket/bugbusters'))socket.on('framereceived',({payload})=>{
    const packet=JSON.parse(payload)
    if(packet.replies)leaked.push(packet.replies)
   })
  })
  await enter(guest)
  await frame(guest).locator('#mode option[value=shared]:checked').waitFor({state:'attached'})
  await readyAll(host,guest)
  await h.locator('#start').click()
  await h.locator('#field').waitFor()
  await host.bringToFront()
  await h.locator('#field').click()
  await host.waitForTimeout(3300)
  const status=h.locator('#inputStatus')
  await status.evaluate(async()=>{
   const pad={mapping:'standard',connected:true,axes:[],buttons:Array.from({length:16},()=>({pressed:false}))}
   Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
   const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
   await tick();await tick()
   pad.buttons[2].pressed=true
   await tick();await tick()
   pad.buttons[2].pressed=false
  })
  await h.locator('#feedback').filter({hasText:'GEHALTEN'}).waitFor({state:'attached'})
  await host.keyboard.press('Shift')
  await h.locator('#feedback').filter({hasText:'RESERVE GESPERRT'}).waitFor({state:'attached'})
  await status.evaluate(el=>{
   window.messages=[]
   new MutationObserver(()=>{if(el.textContent)window.messages.push(el.textContent)}).observe(el,{childList:true})
  })
  for(const key of ['a','a','a','w']){
   await host.keyboard.press(key)
   await host.waitForTimeout(175)
  }
  await host.keyboard.press('Space')
  await host.waitForTimeout(300)
  const messages=await status.evaluate(()=>window.messages)
  assert.deepEqual(messages,['Bewegung ausgeführt.','Bewegung ausgeführt.','Bewegung blockiert.','Drehung ausgeführt.'])
  assert.deepEqual(leaked,[])
  assert.deepEqual(errors,[])
  return console.log('Shared Memory input feedback OK')
 }
 if(process.env.PIXEL_PRACTICE){
  await h.locator('#mode').selectOption('short')
  await h.locator('[aria-controls="room-page-help"]').click()
  await shot('help')
  await h.locator('#room-page-help [data-topic=mode] summary').click()
  await h.locator('#modeHint').filter({hasText:/2,5 Sekunden|2.5 seconds/}).waitFor()
  await h.locator('#modeHint').scrollIntoViewIfNeeded()
  await shot('counter-help')
  await h.locator('#practiceStart').click()
  const prompt=h.locator('#practiceGoal')
  await shot('pair')
  await host.keyboard.press('Space')
  await prompt.filter({hasText:/Versuch|Drehe|Turn the pair/}).waitFor()
  await host.keyboard.press('Space')
  for(const key of ['a','w','Space'])await host.keyboard.press(key)
  await prompt.filter({hasText:/Geschafft|Four in a row!/}).waitFor()
  await host.keyboard.press('Space')
  await shot('bridge')
  await host.setViewportSize({width:390,height:844})
  await shot('practice-small')
  await host.setViewportSize({width:1366,height:768})
  for(const key of ['a','e','e','Space'])await host.keyboard.press(key)
  await prompt.filter({hasText:/Zweierkette! Erst|Chain of two!/}).waitFor()
  await host.keyboard.press('Escape')
  await h.locator('#practice').waitFor({state:'hidden'})
  await h.locator('#practiceStart').click()
  await h.locator('#practice').evaluate(()=>{
   window.LANcadeMotion.use(true)
   const pad={mapping:'standard',connected:true,axes:[],buttons:Array.from({length:16},()=>({pressed:false}))}
   Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
   window.pressPad=async n=>{
    const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    await tick();await tick()
    pad.buttons[n].pressed=true
    await tick();await tick()
    pad.buttons[n].pressed=false
    await tick()
   }
  })
  const pad=async n=>h.locator('#practice').evaluate((_,n)=>window.pressPad(n),n)
  for(const n of [3,14,0,1,1,1,12])await pad(n)
  await host.waitForTimeout(850)
  await prompt.filter({hasText:/Solange|One supported/}).waitFor()
  for(let i=0;i<7;i++)await pad(12)
  await prompt.filter({hasText:/Zweierkette! Erst|Chain of two!/}).waitFor()
  await pad(8)
  await h.locator('#practice').waitFor({state:'hidden'})
  const guest=await player('Probe')
  await enter(guest)
  const g=frame(guest)
  await readyAll(host,guest)
  await g.locator('[aria-controls="room-page-help"]').click()
  await g.locator('#practiceStart').click()
  await g.locator('#practiceBridge').click()
  await g.locator('#practiceNext').click()
  await h.locator('#start').click()
  await g.locator('#play').waitFor()
  await g.locator('#practice').waitFor({state:'hidden'})
  await host.waitForTimeout(3200)
  await shot('shield')
  assert.deepEqual(errors,[])
  return console.log('Practice OK')
 }
 if(process.env.PIXEL_FAST){
  await h.locator('#track').selectOption('fever')
  const {plan}=await import('../app/games/bugbusters/cpu.mjs')
  const frames=[]
  const watch=page=>page.on('websocket',socket=>{
   if(socket.url().includes('/socket/bugbusters'))socket.on('framereceived',({payload})=>{
    const s=JSON.parse(payload)
    if(s.phase==='running')frames.push(s)
   })
  })
  await h.locator('#bugs').selectOption('9')
  await addBot('0')
  await h.locator('#roster .player').nth(1).waitFor()
  await readyAll(host)
  await h.locator('#start').click()
  await h.locator('#play').waitFor()
  const spectator=await player('Test Spectator')
  watch(spectator);await enter(spectator,true)
  const speed=h.locator('#botSpeed'),remote=frame(spectator).locator('#botSpeed')
  await h.locator('#field').click()
  assert.ok(await speed.isHidden())
  const keys={left:'a',right:'d',cw:'w',ccw:'e',drop:'Space'}
  let pair=0
  const deadline=Date.now()+50000
  while(Date.now()<deadline){
   const s=frames.at(-1),p=s?.players[0]
   if(s?.canSpeed)break
   if(s?.time>=0&&p.active&&p.pair!==pair){
    pair=p.pair
    const board={grid:new Uint8Array(Buffer.from(p.grid,'base64')),active:p.active,opt:s.options,pairs:p.next,index:0}
    for(const action of plan(board,2,()=>0))await host.keyboard.press(keys[action])
   }
   await host.waitForTimeout(30)
  }
  await speed.waitFor()
  assert.equal(await h.locator('#nowPlaying').textContent(),'Fever')
  assert.equal(await h.locator('#field').evaluate(()=>window.roomSignal()),true)
  assert.equal(frames.at(-1).players[0].left,0)
  const music=()=>h.locator('#field').evaluate(()=>window.musicChanges)
  assert.deepEqual(await music(),[1])
  await shot('bots')
  await host.keyboard.press('Space')
  await remote.waitFor()
  await speed.filter({hasText:'Zurück auf 1×'}).waitFor()
  assert.ok(await remote.isDisabled())
  assert.equal(frames.at(-1).rate,8)
  await speed.click()
  await remote.waitFor({state:'hidden'})
  await h.locator('#botSpeed[aria-pressed=false]').waitFor()
  assert.equal(frames.at(-1).rate,1)
  assert.deepEqual(await music(),[1])
  await speed.click()
  await remote.waitFor()
  await speed.filter({hasText:'Zurück auf 1×'}).waitFor()
  await shot('fast')
  await speed.waitFor({state:'hidden',timeout:4500})
  assert.deepEqual(await music(),[1,0])
  await h.locator('.lc-show').waitFor()
  await host.waitForTimeout(1150)
  assert.equal(await h.locator('#field').evaluate(()=>window.roomSignal()),true)
  assert.deepEqual(errors,[])
  return console.log('Pixel Plague music and bot speed OK')
 }
 if(process.env.PIXEL_FINALE){
  const guest=await player('Test Beta')
  await enter(guest)
  const g=frame(guest)
  await g.locator('#mode:disabled').waitFor()
  const fuse=process.env.PIXEL_FINALE==='fuse'
  await h.locator('#mode').selectOption(fuse?'sprint':'last')
  await g.locator('#mode option[value="'+(fuse?'sprint':'last')+'"]:checked').waitFor({state:'attached'})
  await readyAll(host,guest)
  await h.locator('#start').click()
  await h.locator('#play').waitFor()
  await h.locator('#field').click()
  await host.waitForTimeout(3150)
  for(let n=0;n<18;n++){
   await host.keyboard.press('Space')
   await host.waitForTimeout(130)
   if(/NIEDERLAGE|Sicherung/.test(await h.locator('#feedback').textContent()))break
  }
  if(fuse){
   await h.locator('#feedback').filter({hasText:'Sicherung.'}).waitFor({state:'attached'})
   await host.waitForTimeout(1150)
   await shot('fuse')
   await h.locator('#feedback').filter({hasText:'Sicherung zurückgesetzt'}).waitFor({state:'attached'})
   await shot('reset')
  }else{
   await h.locator('#feedback').filter({hasText:'NIEDERLAGE'}).waitFor({state:'attached'})
   await g.locator('#feedback').filter({hasText:'SIEG'}).waitFor({state:'attached'})
   await host.waitForTimeout(1350)
   assert(await h.locator('.lc-show').isHidden())
   assert(await g.locator('.lc-show').isHidden())
   await shot('defeat')
   if(process.env.BUG_SHOTS)await guest.screenshot({path:'out/bugbusters-victory.png'})
   await h.locator('.lc-show').waitFor()
   await g.locator('.lc-show').waitFor()
   assert(await h.locator('#play').isHidden())
  }
  assert.deepEqual(errors,[])
  return console.log('Pixel Plague transition OK',process.env.PIXEL_FINALE)
 }
 const mode=process.env.PIXEL_MODE
 if(mode){
  await h.locator('#mode').selectOption(mode)
  await h.locator('#start:disabled').waitFor()
  await h.locator('#bugs').selectOption('9')
  await addBot('2')
  await h.locator('[aria-controls="room-page-0"]').click()
  await h.locator('#four').check()
  await h.locator('#seconds').selectOption('60')
  await readyAll(host)
  await h.locator('#start').click()
  await h.locator('#play').waitFor()
  await host.waitForTimeout(3800)
  await h.locator('#field').click()
  for(const key of ['a','w','Space'])await host.keyboard.press(key)
  await host.waitForTimeout(500)
  await shot(mode)
  await host.setViewportSize({width:390,height:844})
  await h.locator('#field[width="720"]').waitFor()
  await shot(mode+'-mobile')
  await host.setViewportSize({width:1366,height:768})
  if(!process.env.PIXEL_PREVIEW){
   await h.locator('.lc-show').waitFor({timeout:84000})
   await h.locator('#skipReport').click()
   await host.waitForTimeout(400)
   if(await h.locator('#finishReport').isVisible())await h.locator('#finishReport').click()
   await h.locator('#again').waitFor()
   await shot(mode+'-result')
   await h.locator('#details').click()
   await h.locator('#statistics table').waitFor()
  }
  assert.deepEqual(errors,[])
  return console.log('Pixel Plague OK',mode)
 }
 if(process.env.PIXEL_REMATCH){
  assert.equal(await h.locator('#track').inputValue(),'random')
  const firstTrack=await h.locator('#nowPlaying').textContent()
  assert.ok(['Chill','Fever'].includes(firstTrack))
  await h.locator('#bugs').selectOption('9')
  for(let i=0;i<2;i++)await addBot('2',i)
  for(const start of ['#start','#again']){
   await readyAll(host)
   await h.locator(start).click()
   await h.locator('#play').waitFor()
   const report=h.locator('.lc-show')
   await report.waitFor({timeout:135000})
   const currentTrack=await h.locator('#nowPlaying').textContent()
   assert.equal(currentTrack,start==='#start'?firstTrack:firstTrack==='Chill'?'Fever':'Chill')
   assert.equal(await report.getAttribute('data-stage'),'2')
   assert.ok(await h.locator('#skipReport').isHidden())
   await h.locator('#again').waitFor()
   assert.equal(await report.evaluate(()=>window.activeReveals()),0)
   const champion=await report.locator('.champ').elementHandle()
   await host.waitForTimeout(650)
   assert.ok(await champion.evaluate(el=>el.isConnected))
   console.log(start,'stable podium',await h.locator('#medalTitle').innerText())
  }
  await h.locator('#reportBack').click()
  await h.locator('#setup').waitFor()
  assert.deepEqual(errors,[])
  return
 }
 if(seats){
  assert.ok([1,2,12].includes(seats))
  if(seats>1){
   await h.locator('#mode').selectOption('short')
   await h.locator('[data-bot-action='+(seats===2?'add':'fill')+']').click()
   await h.locator('#roster .player').nth(seats-1).waitFor({state:'attached'})
  }
  if(seats===2)assert.equal(await h.locator('#bugs option:checked').innerText(),'15 viruses')
  if(seats===12){
   await h.locator('[aria-controls="room-page-0"]').click()
   await h.locator('#seconds').selectOption('0')
   await h.locator('#four').check()
  }
  await readyAll(host)
  await h.locator('#start').click()
  await h.locator('#play').waitFor()
  await host.waitForTimeout(3930)
  const field=h.locator('#field')
  assert.ok(await field.evaluate(c=>{
   const ctx=c.getContext('2d')
   const {width:w,height:h}=c
   // The graphics filter must receive a complete image, including the
   // boss halo and both outer edges on wide screens.
   return Math.abs(w/h-innerWidth/innerHeight)<.005&&
    [0,Math.floor(w*.12),w-1].every(x=>ctx.getImageData(x,h/2,1,1).data[3]===255)
  }))
  await shot('view-'+seats)
  if(seats===1){
   const face=()=>field.evaluate(c=>c.getContext('2d').getImageData(80,210,346,312).data.join(''))
   const a=await face()
   await host.waitForTimeout(260)
   assert.ok(await face()!==a,'The virus should animate during play')
   await host.emulateMedia({reducedMotion:'reduce'})
   await host.waitForTimeout(300)
   const b=await face()
   await host.waitForTimeout(260)
   assert.ok(await face()===b,'The idle pose should be still with reduced motion')
  }
  if(seats===12){
   await field.click()
   await host.keyboard.press('q')
   await shot('rival')
  }
  await host.setViewportSize({width:390,height:844})
  await h.locator('#field[width="720"]').waitFor()
  await shot('mobile-'+seats)
  assert.deepEqual(errors,[])
  return console.log('Pixel Plague view OK',seats)
 }
 await shot('setup')
 await h.locator('#mode').selectOption('short')
 await h.locator('#seconds').selectOption('60')
 await h.locator('#start:disabled').waitFor()
 await addBot('2')
 const guest=await player('Test Beta')
 await enter(guest)
 const g=frame(guest)
 await g.locator('#mode:disabled').waitFor()
 assert.equal(await g.locator('#mode').inputValue(),'short')
 assert.equal(await g.locator('#split,#roster .assist').count(),0)
 await checkTips(g)
 await h.locator('#bugs').selectOption('9')
 if(process.env.PIXEL_FOCUS){
  await h.locator('#mode').selectOption('focus')
  await h.locator('[aria-controls="room-page-0"]').click()
  await h.locator('#four').check()
  await h.locator('#repeat').check()
  await h.locator('#seconds').selectOption('60')
  await g.locator('#four:disabled:checked').waitFor({state:'attached'})
  await shot('focus-rules')
 }
 await readyAll(host,guest)
 await h.locator('#start').click()
 await h.locator('#play').waitFor()
 await g.locator('#play').waitFor()
 const spectator=await player('Test Gamma')
 await enter(spectator,true)
 await frame(spectator).locator('#play').waitFor()
 await host.waitForTimeout(3300)
 await shot('play')
 if(process.env.PIXEL_FOCUS)await shot('focus')
 await h.locator('#field').click()
 for(const key of ['a','w','s','e','Space','q'])await host.keyboard.press(key)
 await host.keyboard.down('Tab')
 await h.locator('#table').waitFor()
 await host.keyboard.up('Tab')
 await host.setViewportSize({width:390,height:844})
 assert.equal(await h.locator('#touch,#switch,[data-act]').count(),0)
 await host.keyboard.press('Space')
 await host.keyboard.press('q')
 await host.keyboard.press('q')
 await shot('small')
 await host.setViewportSize({width:1366,height:768})
 await h.locator('.lc-show').waitFor({timeout:110000})
 await g.locator('.lc-show').waitFor()
 await frame(spectator).locator('.lc-show').waitFor()
 await h.locator('#skipReport').click()
 await host.waitForTimeout(350)
 if(await h.locator('#finishReport').isVisible())await h.locator('#finishReport').click()
 await h.locator('#again').waitFor()
 await shot('result')
 if(process.env.PIXEL_FOCUS)assert.match(await h.locator('.lc-show').innerText(),/Restherde/i)
 await h.locator('#details').click()
 await h.locator('#statistics table').waitFor()
 await shot('stats')
 await h.locator('#statistics button').click()
 await readyAll(host,guest)
 await h.locator('#again').click()
 await g.locator('#play').waitFor()
 assert.deepEqual(errors,[])
 console.log('Pixel Plague browser OK')
}
run().catch(async e=>{
 console.error(e);process.exitCode=1
 if(host){await shot('error');console.log(await frame(host).locator('body').innerText({timeout:1500}).catch(()=>''))}
}).finally(async()=>{await browser?.close();server.kill()})
