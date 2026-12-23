// Run from the repository root with Playwright and local Chrome.
const readyAll=require('./ready-all.cjs')
// node tests/rtminigolf-browser.cjs [runtime/LANcade.exe] [--series|--full|--bots|--play|--tour=1|--tour=2|--tour=3|--tour=4|--tour=5 [--solo]]
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {setTimeout:sleep}=require('node:timers/promises')
const exe=process.argv.slice(2).find(a=>!a.startsWith('--'))
const full=process.argv.includes('--full'), series=process.argv.includes('--series'),bots=process.argv.includes('--bots')
const server=spawn(exe?path.resolve(exe):process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const tour=Number(process.argv.find(a=>a.startsWith('--tour='))?.split('=')[1])
const solo=process.argv.includes('--solo')
const holeCount=tour===5?1:tour===4?3:9
const play=process.argv.includes('--play')
const folder=path.resolve('out/rtminigolf',exe?'runtime':'source',solo?'solo':tour?'tour'+tour:full?'full':series?'series':bots?'bots':play?'play':'duel')
fs.mkdirSync(folder,{recursive:true})
let address='',browser,state,host,guest,spectator
const errors=[],pages=[]
server.stdout.on('data',d=>address+=d)
server.stderr.on('data',d=>errors.push(String(d)))
async function until(test,label,timeout=14000){
  const end=Date.now()+timeout
  do{
    assert.deepEqual(errors,[])
    if(await test())return
    await sleep(30)
  }while(Date.now()<end)
  throw Error('Timeout '+label+' '+JSON.stringify([state?.phase,state?.hole,state?.tick]))
}
const frame=p=>p.frameLocator('iframe')
const el=(p,q)=>frame(p).locator(q)
const enter='[data-game=rtminigolf] .enter'
async function snap(p,name){
  await p.screenshot({path:path.join(folder,name+'.png')})
}
async function create(name,mobile=false){
  const p=await browser.newPage({viewport:mobile?{width:390,height:844}:name?{width:900,height:630}:{width:1440,height:875},isMobile:mobile,hasTouch:mobile})
  pages.push(p)
  p.setDefaultTimeout(10000)
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  p.on('websocket',ws=>{
    if(!ws.url().includes('/socket/rtminigolf'))return
    p.game=ws
    ws.on('framereceived',({payload})=>{
      const msg=JSON.parse(payload)
      if(msg.type==='welcome')p.uid=msg.id
      if(msg.state){
        p.golf=msg.state
        if(!name)state=msg.state
      }
    })
  })
  if(!name)await p.addInitScript(()=>{
    const pad={mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
    window.mockPad=pad
  })
  const url=address.match(/http:\/\/127\.0\.0\.1:\d+\//)[0]
  await p.goto(name?url.replace('127.0.0.1','localhost'):url)
  if(name){await p.fill('#nick',name);await p.click('#saveName')}
  await p.locator(enter).waitFor()
  return p
}
async function retire(p){
  await el(p,'#options').click()
  await el(p,'#giveup').click()
  await el(p,'#yes').click()
}
// Drive the client with the same limited shot search as a strong bot.
// The server still sees an ordinary gamepad / keyboard player.
async function puttCourseHole(){
  const {botPlan}=await import('../app/games/rtminigolf/bots.mjs')
  const f=await (await host.locator('iframe').elementHandle()).contentFrame()
  await host.bringToFront()
  await f.evaluate(()=>window.focus())
  let seed=501
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  while(!state.players[0].done){
    const player=state.players[0]
    const sample=tour===4&&!player.shots
    const {angle,power}=sample?[{angle:0,power:85},{angle:-8,power:68},{angle:4.5,power:90}][state.index]:
      botPlan({...state,random},{...player,level:2})
    const a=angle*Math.PI/180,r=Math.max(power,18)/100
    await f.evaluate(async axes=>{
      window.mockPad.axes=axes
      for(let i=0;i<5;i++)await new Promise(requestAnimationFrame)
      window.mockPad.axes=[0,0,0,0]
    },[r*Math.cos(a),r*Math.sin(a),0,0])
    if(power<18){
      await host.keyboard.down('Shift')
      for(let i=power;i<18;i++)await host.keyboard.press('ArrowDown')
      await host.keyboard.up('Shift')
    }
    await until(async()=>await el(host,'#percent').textContent()===power+' %','power '+power)
    await host.keyboard.press('Space')
    await until(()=>state.players[0].shots>player.shots,'stroke')
    if(sample){
      if(state.index===0){
        await until(()=>state.events.some(e=>['pass','blade'].includes(e.type)),'windmill')
        await snap(host,'windmill')
      }else if(state.index===1){
        await until(()=>state.players[0].inside&&state.players[0].x>760,'tunnel')
        await snap(host,'tunnel')
      }else{
        await until(()=>state.players[0].z>50,'airborne')
        await snap(host,'jump')
        await until(()=>state.events.some(e=>e.type==='land'),'landing')
      }
    }
    await until(()=>!state.players[0].rolling&&!state.players[0].reset,'settle')
  }
  assert(state.players[0].holed,'failed to sink '+state.hole)
  console.log('PASS holed',state.hole,state.players[0].shots)
}
async function playThrough(){
  const shots=[[[27,90]],[[0,70],[-44.25,33],[4.75,27]],[[-14.5,67],[-25.75,55],[-56,23]]]
  for(let i=0;i<3;i++){
    await until(()=>state.hole===i&&state.phase==='playing','start '+i,20000)
    const box=await el(host,'#course').boundingBox()
    const scale=Math.min(box.width/1672,box.height/941)
    for(let n=0;n<shots[i].length;n++){
      const [a,power]=shots[i][n],angle=a*Math.PI/180
      await until(()=>!state.players[0].rolling&&!state.players[0].reset,'settle')
      const p=state.players[0]
      const x=box.x+box.width/2+scale*(p.x-836+power*5.3*Math.cos(angle))
      const y=box.y+box.height/2+scale*(p.y-470.5+power*5.3*Math.sin(angle))
      await host.mouse.move(x,y)
      await sleep(100)
      assert.equal(await el(host,'#percent').textContent(),power+' %')
      await snap(host,'aim-'+(i+1)+'-'+(n+1))
      await host.mouse.click(x,y)
      await until(()=>state.players[0].shots===n+1,'stroke')
      await until(()=>!state.players[0].rolling,'settle')
    }
    assert(state.players[0].holed,'failed to sink '+JSON.stringify(state.players[0]))
    await el(host,'#replay').click()
    await sleep(420)
    await snap(host,'replay-'+i)
    await retire(guest)
    console.log('PASS holed',i+1,state.players[0].shots)
  }
  await el(host,'#skipReport').click()
  await el(host,'#nextAward').click()
  await sleep(550)
  await snap(host,'award')
  await el(host,'#nextAward').click()
  await el(host,'#again').waitFor()
  await sleep(500)
  await snap(host,'final')
  assert.equal(state.players[0].holes,3)
  assert.deepEqual(errors,[])
}
async function harbor(){
  const box=await el(host,'#course').boundingBox()
  const scale=Math.min(box.width/1672,box.height/941)
  const point=(x,y)=>[box.x+box.width/2+scale*(x-836),box.y+box.height/2+scale*(y-470.5)]
  await host.bringToFront()
  await host.mouse.move(...point(1340,688))
  await host.mouse.down()
  await host.mouse.move(...point(1440,688),{steps:5})
  await host.mouse.up()
  await until(()=>Math.abs(state.players[0].x-1440)<=1,'drag to B')
  assert.equal(state.players[0].shots,0)
  await host.keyboard.down('f')
  await host.keyboard.press('ArrowLeft')
  await host.keyboard.up('f')
  await until(()=>state.players[0].x<1437,'keyboard placement')
  const game=await (await host.locator('iframe').elementHandle()).contentFrame()
  await game.evaluate(()=>{window.mockPad.buttons[3].pressed=true;window.mockPad.axes[0]=-1})
  await until(()=>state.players[0].x<1410,'gamepad placement')
  await game.evaluate(()=>{window.mockPad.buttons[3].pressed=false;window.mockPad.axes[0]=0})
  await host.mouse.click(...point(1440,688))
  await until(()=>Math.abs(state.players[0].x-1440)<=1,'return to B')
  if(guest){
    const b=await el(guest,'#course').boundingBox()
    const s=Math.min(b.width/941,(b.height-250)/1672)
    await guest.touchscreen.tap(b.x+b.width/2+s*(688-470.5),b.y+63+(b.height-250)/2-s*(1235-836))
    await until(()=>Math.abs(state.players[1].x-1235)<4,'touch placement')
    await snap(guest,'portrait')
    assert.equal(state.players[1].shots,0)
    await guest.setViewportSize({width:844,height:390})
    await sleep(220)
    await snap(guest,'landscape')
  }
  await host.mouse.move(...point(1440,317))
  await until(async()=>await el(host,'#percent').textContent()==='70 %','power')
  await snap(host,'aim')
  await host.mouse.click(...point(1440,317))
  await until(()=>state.players[0].transit?.index===1,'B')
  await snap(host,'passage')
  await until(()=>state.players[0].holed,'ace')
  if(guest)await retire(guest)
  await until(()=>state.phase==='finished','harbor end')
  assert.equal(state.players[0].total,1)
  await el(host,'#skipReport').click()
  await el(host,'#again').waitFor()
  await snap(host,'result')
  await el(host,'#again').click()
  await until(()=>state.round===2&&state.phase==='countdown','harbor rematch')
  assert.equal(state.players[0].x,1340)
  assert.deepEqual(errors,[])
  console.log('PASS harbor, placement, B, ace, results, rematch')
}
async function run(){
  await until(()=>address.includes('http://127.0.0.1:'),'server')
  browser=await chromium.launch({channel:'chrome',headless:true})
  host=await create()
  const card=host.locator('article[data-game=rtminigolf]')
  assert.equal(await card.locator('h3').textContent(),'MINIGOLF MAYHEM')
  assert.equal(await card.locator('.end').getAttribute('aria-label'),'Minigolf Mayhem schließen')
  assert.equal(await host.locator('[data-bind=rtminigolf]').textContent(),'Minigolf Mayhem')
  if(tour===4){
    await host.evaluate(()=>document.fonts.ready.then(()=>true))
    for(const width of [320,390,661,1024,1920,1440]){
      await host.setViewportSize({width,height:875})
      const fits=await card.locator('h3').evaluate(title=>{
        const art=title.closest('.art').getBoundingClientRect(),box=title.getBoundingClientRect()
        return box.width>0&&box.left>=art.left&&box.right<=art.right
      })
      assert(fits,'Minigolf Mayhem card title at '+width)
    }
    await card.screenshot({path:path.join(folder,'card.png')})
  }
  if(!bots&&!solo)guest=await create('Jule',true)
  if(series){
    await host.click('#seriesMode')
    await host.click(enter);await host.click(enter)
    await host.click('#publishPlan')
    await host.click('[data-priority="0"]')
    await guest.click('[data-priority="1"]')
    await host.click('#seriesStart')
  }else{
    await host.click(enter)
    if(guest)await guest.click(enter)
  }
  await el(host,'#start').waitFor()
  assert.equal(await el(host,'#setup h1').textContent(),'Minigolf Mayhem')
  await el(host,'.room-tab').nth(2).click()
  if(guest)await el(host,'.who').nth(1).waitFor()
  if(full)for(let i=3;i<=12;i++){
    const p=await create('Gast '+i)
    await p.click(enter)
    await el(p,'.room-tab').nth(2).click()
    await el(p,'#roster').waitFor()
  }
  if(bots){
    await el(host,'#level').selectOption({index:2})
    await el(host,'#fillBots').click()
    await el(host,'select[data-bot]').first().selectOption({index:0})
    await el(host,'select[data-bot]').nth(1).selectOption({index:1})
  }
  await until(()=>state?.players.length===(full||bots?12:solo?1:2),'roster')
  if(!series&&!full&&!bots){
    await el(host,'.room-tab').nth(1).click()
    await el(host,'#bindings').click()
    await host.locator('#keySettings[open]').waitFor()
    await host.click('#keyDone')
  }
  await el(host,'.room-tab').first().click()
  if(tour){
    await el(host,'#tour').selectOption(String(tour))
    await until(()=>state.tour===tour,'host course')
  }
  if(tour&&guest){
    await until(()=>guest.golf?.tour===tour,'guest course')
    await el(host,'#contacts').uncheck()
    await until(()=>guest.golf?.contacts===false,'guest contacts')
    assert(await el(guest,'#tour').isDisabled())
    assert(await el(guest,'#contacts').isDisabled())
    assert.equal(await el(guest,'#stages span').count(),holeCount)
    await sleep(350)
  }
  await snap(host,'setup')
  await readyAll(browser)
  await el(host,'#start').click()
  if(!series&&!bots&&!solo){
    spectator=await create('Möwe')
    await spectator.click(enter)
    await el(spectator,'#play').waitFor()
    assert(!state.players.some(p=>p.id===spectator.uid))
  }
  await until(()=>state?.phase==='playing','start')
  if(tour===5){
    await snap(host,'start')
    return harbor()
  }
  if(tour){
    const ids=new Set()
    for(let i=0;i<holeCount;i++){
      await until(()=>state.index===i&&state.phase==='playing','hole '+i,20000)
      assert.equal(state.contacts,false)
      ids.add(state.hole)
      await sleep(350)
      await snap(host,'bahn-'+(i+1))
      if(i===2){
        await snap(guest,'portrait')
        await el(guest,'#overview').tap()
        await sleep(180)
        await snap(guest,'overview')
      }
      await puttCourseHole()
      await retire(guest)
    }
    await until(()=>state.phase==='finished','course end')
    assert.equal(ids.size,holeCount)
    assert.equal(state.players[0].holes,holeCount)
    assert(state.players.every(p=>p.cards.length===holeCount))
    await el(host,'#skipReport').click()
    await el(host,'#details').click()
    await sleep(300)
    await snap(host,'stats')
    assert.deepEqual(errors,[])
    console.log('PASS',tour,Array.from(ids),'guest, no contacts, all holes and results')
    return
  }
  if(play)return playThrough()
  await snap(host,'tee')
  if(guest){
    await el(guest,'#hit:enabled').waitFor()
    await snap(guest,'portrait')
    await el(guest,'#overview').tap()
    await sleep(180)
    assert.equal(await el(guest,'#overview').getAttribute('aria-pressed'),'true')
    await snap(guest,'overview')
    await el(guest,'#overview').tap()
    const stick=await el(guest,'#stick').boundingBox()
    await guest.touchscreen.tap(stick.x+stick.width*.6,stick.y+stick.height*.22)
    await el(guest,'#hit').tap()
    await until(()=>state.players[1].shots===1,'touch')
  }
  await host.bringToFront()
  const f=await (await host.locator('iframe').elementHandle()).contentFrame()
  await f.evaluate(()=>window.focus())
  await host.keyboard.press('ArrowUp')
  await host.keyboard.press('Space')
  await until(()=>state.players[0].shots===1,'keyboard')
  if(full){
    await Promise.all(pages.slice(2,12).map(async p=>el(p,'#course').click({position:{x:570,y:320}})))
    await until(()=>state.players.every(p=>p.shots===1),'12 shots')
    await snap(host,'twelve')
    console.log('PASS 12 browser sessions, one spectator, all shots accepted')
    return
  }
  await sleep(850)
  await snap(host,'feierabend')
  if(!series&&!bots&&!solo){
    const uid=guest.uid
    guest.golf=null
    await guest.reload()
    await until(()=>guest.golf?.phase==='playing','reconnect')
    assert.equal(guest.uid,uid)
    assert.equal(guest.golf.players[1].shots,1)
    await guest.setViewportSize({width:844,height:390})
    await snap(guest,'landscape')
    await el(spectator,'#next').click()
    await snap(spectator,'watch')
    console.log('PASS F2, reconnect, touch, spectator')
  }
  for(let i=0;i<3;i++){
    await until(()=>state?.hole===i&&state.phase==='playing','course '+i,120000)
    if(i===1){
      await host.bringToFront()
      await f.evaluate(()=>window.focus())
      await sleep(350)
      await f.evaluate(()=>window.mockPad.buttons[0].pressed=true)
      await until(()=>state.players[0].shots===1,'pad')
      await f.evaluate(()=>window.mockPad.buttons[0].pressed=false)
      await sleep(480)
      if(guest)await el(guest,'#hit').tap()
      await snap(host,'kippsteg')
      if(guest)await snap(guest,'kippsteg-phone')
    }else if(i===2){
      await el(host,'#course').click({position:{x:610,y:444}})
      await until(()=>state.players[0].shots===1,'mouse')
      await snap(host,'rinne')
    }
    await sleep(600)
    for(const p of guest?[host,guest]:[host]){
      if(!state.players.find(q=>q.id===p.uid).done)await retire(p)
    }
    console.log('PASS hole',i+1, state.tick)
  }
  await until(()=>state.phase==='finished','end',110000)
  await el(host,'#results').waitFor()
  if(!series&&await el(host,'#skipReport').isVisible())await el(host,'#skipReport').click()
  await el(host,'#details').waitFor()
  if(series){
    while(await el(host,'#nextAward').isVisible()){await el(host,'#nextAward').click();await sleep(300)}
  }else if(await el(host,'#finishReport').isVisible())await el(host,'#finishReport').click()
  await snap(host,'end')
  await el(host,'#details').click()
  await snap(host,'stats')
  await el(host,'#statistics button').click()
  if(series){
    await host.locator('#seriesStart').waitFor()
    const totals=await host.locator('#series .totalScore').allTextContents()
    assert(totals.some(t=>+t>0))
    console.log('Series totals',totals)
    await host.click('#seriesStart')
    await el(host,'#start:enabled').waitFor()
  }else{
    await readyAll(browser)
    await el(host,'#again').click()
    await until(()=>state.round===2&&state.phase==='countdown','rematch')
  }
  console.log('PASS three holes, mouse, simulated pad, ceremony, stats, '+(series?'round transition':'rematch'))
}
run().catch(async e=>{
  console.error(e,errors)
  if(host)await snap(host,'failure').catch(()=>{})
  process.exitCode=1
}).finally(async()=>{await browser?.close();server.kill()})
