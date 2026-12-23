// Real browser and real clock. Run with NODE_PATH pointing to Playwright.
const readyAll=require('./ready-all.cjs')
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const mode=process.argv[2]||'full',exe=process.argv[3]
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const errors=[]
let browser,log='',state,moves=[],guestMoves=[]
server.stdout.on('data',d=>log+=d)
server.stderr.on('data',d=>errors.push(String(d)))
server.on('error',e=>errors.push(e.message))
async function until(fn,ms=15000){
  const limit=Date.now()+ms
  do{
    assert.deepEqual(errors,[])
    if(fn())return
    await sleep(45)
  }while(Date.now()<limit)
  throw Error('Timeout '+fn+' '+log)
}
async function run(){
  await until(()=>/http:\/\/127\.0\.0\.1:\d+\//.test(log))
  const url=log.match(/http:\/\/127\.0\.0\.1:\d+\//)[0],invite=url.replace('127.0.0.1','localhost')
  const {tower,delta,stable,charged,scale,goal,FINAL}=await import('../app/public/hoehenrausch/rules.js')
  browser=await chromium.launch({channel:'chrome',headless:true})
  const mobile=mode==='pickups-mobile'
  const host=await browser.newPage(mobile?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{viewport:{width:1600,height:940}})
  function watch(page,out){
    page.setDefaultTimeout(13000)
    page.on('pageerror',e=>errors.push(e.message+' '+e.stack))
    page.on('websocket',ws=>{
      if(!ws.url().endsWith('/socket/hoehenrausch'))return
      ws.on('framesent',({payload})=>{const m=JSON.parse(payload);if(m.type==='move')out.push(m)})
      if(page===host)ws.on('framereceived',({payload})=>{const m=JSON.parse(payload);if(m.state)state=m.state})
    })
  }
  watch(host,moves)
  await host.addInitScript(()=>{
    window.mockButtons=[]
    Object.defineProperty(navigator,'getGamepads',{value:()=>[{mapping:'standard',connected:true,buttons:window.mockButtons,axes:[]}]})
  })
  await host.goto(url)
  const open='[data-game=hoehenrausch] .enter',h=host.frameLocator('iframe')
  const snap=(name,page=host)=>page.screenshot({path:'shots/hoehenrausch-'+name+'.png'})
  fs.mkdirSync('shots',{recursive:true})
  const card=host.locator('[data-game=hoehenrausch]')
  assert.equal(await card.locator('h3').textContent(),'POGO RUSH')
  assert.equal(await card.locator('.end').getAttribute('aria-label'),'POGO RUSH schließen')
  assert.equal(await host.locator('[data-bind=hoehenrausch]').textContent(),'POGO RUSH')
  if(mode==='quick')await card.screenshot({path:'shots/pogo-rush-karte.png'})
  let guest,phone,touch,buttons,pressed=0
  if(mode==='session'){
    guest=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    watch(guest,guestMoves)
    await guest.goto(invite);await guest.fill('#nick','Mika');await guest.tap('#saveName')
    await host.getByText('2 online').waitFor()
    await host.click('#seriesMode');await host.click(open)
    await host.click('[data-game=galopp] .enter')
    await host.click('#publishPlan')
    await host.click('[data-priority="0"]')
    await guest.tap('[data-priority="0"]')
    await host.locator('#series .rankRow:not(.waiting)').nth(1).waitFor()
    await host.click('#seriesStart')
    phone=guest.frameLocator('iframe')
    await phone.locator('#setup').waitFor()
  }else await host.click(open)
  await h.locator('#setup').waitFor()
  assert.equal(await host.locator('#playing').textContent(),'POGO RUSH')
  assert.equal(await h.locator('.lc-identity h1').getAttribute('aria-label'),'POGO RUSH')
  assert.equal(await h.locator('title').textContent(),'POGO RUSH · LANcade')
  assert.equal(await h.locator('#results .lc-kicker').textContent(),'POGO RUSH')
  if(mode!=='session'){
    await host.click('#roomOptions[aria-pressed=false]')
    await h.locator('#level').selectOption('2')
    await h.locator('#add').click()
    await h.locator('#start:enabled').waitFor()
    if(mode==='assist'){
      for(const value of [0,2]){
        await h.locator('#assist').selectOption(String(value))
        await until(()=>state.settings.assist===value)
      }
    }
    if(mode==='pickups'||mobile){
      await h.locator('#course').fill('0000003')
      await h.locator('#course').press('Tab')
      await until(()=>state.course==='0000003')
      await h.locator('#help').click()
      const icons=h.locator('#legend img')
      assert.equal(await icons.count(),10)
      await icons.evaluateAll(list=>Promise.all(list.map(img=>img.decode())))
      await snap(mobile?'legende-mobil':'legende')
      await h.locator('#guide button').click()
    }
    await snap('menue')
    if(mode==='rush'){
      await h.locator('#course').fill('0012345')
      await h.locator('#course').press('Tab')
      await until(()=>state.course==='0012345')
    }else if(mode==='gruppe'){
      for(let n=3;n<=8;n++){
        await h.locator('#level').selectOption(n%2?'0':'1')
        await h.locator('#add').click()
        await until(()=>state.players.length===n)
      }
    }else if(mode==='full'){
      await h.locator('#seconds').selectOption('60')
      await until(()=>state.settings.seconds===60)
      await h.locator('#course').fill('ZZZZZZZ')
      await readyAll(browser)
      await h.locator('#start').click()
      await h.locator('#notice').waitFor()
      assert.equal(state.phase,'lobby')
      await h.locator('#course').fill('0012345')
      await h.locator('#course').press('Tab')
      await until(()=>state.course==='0012345')
      await h.locator('#level').selectOption('0')
      await h.locator('#add').click()
      await h.locator('#level').selectOption('1')
      await h.locator('#fill').click()
      await until(()=>state?.players.length===12)
    }
  }else assert.equal(await h.locator('#courseRow').isVisible(),false)
  await readyAll(browser)
  await h.locator('#start:enabled').click()
  await until(()=>state?.phase==='running')
  if(mode==='full'){
    assert.equal(state.seed,parseInt('0012345',36))
    assert.equal(await h.locator('#notice').isVisible(),false)
    await snap('countdown')
    assert.equal(await h.locator('#countdown').isVisible(),false)
  }
  assert.equal(state.players.length,mode==='full'?12:mode==='gruppe'?8:2)
  await h.locator('#tower').waitFor()
  await host.keyboard.down('ArrowLeft');await until(()=>moves.some(m=>m.dir===-1))
  await host.keyboard.up('ArrowLeft')
  await until(()=>moves.at(-1)?.dir===0)
  const frame=host.frames().find(f=>f.url().includes('/hoehenrausch/'))
  await frame.evaluate(()=>window.mockButtons[15]={pressed:true})
  await until(()=>moves.at(-1)?.dir===1)
  await frame.evaluate(()=>window.mockButtons=[])
  await until(()=>moves.at(-1)?.dir===0)
  if(phone){
    touch=await guest.context().newCDPSession(guest)
    const b=await phone.locator('#right').boundingBox()
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+25,y:b.y+25}]})
    await until(()=>guestMoves.some(m=>m.dir===1))
    await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await until(()=>guestMoves.at(-1)?.dir===0)
  }
  await until(()=>state.tick>64)
  if(mode==='session'){
    await snap('handy',guest)
    await snap('duell')
    await guest.reload()
    await phone.locator('#tower').waitFor()
    await until(()=>state.players[1].online)
    buttons=await Promise.all(['#left','#right'].map(id=>phone.locator(id).boundingBox()))
    assert.ok(buttons.every(b=>b&&b.height>=44))
  }
  if(mode==='quick'||mode==='gruppe'){
    await snap('probe')
    const rect=await h.locator('#tower').boundingBox()
    await host.mouse.move(rect.x+rect.width*.7,rect.y+100)
    await host.mouse.down()
    await until(()=>moves.at(-1)?.dir===1)
    await host.mouse.up()
    await until(()=>moves.at(-1)?.dir===0)
    if(mode==='quick')return
  }
  if(mode==='full'){
    const viewer=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    watch(viewer,[])
    await viewer.goto(invite);await viewer.fill('#nick','Toni');await viewer.tap('#saveName')
    await viewer.click(open)
    await viewer.frameLocator('iframe').locator('#watch').waitFor()
    await viewer.frameLocator('iframe').locator('#next').tap()
    await snap('zuschauer',viewer)
    await viewer.close()
    await host.keyboard.press('F2')
    await host.waitForSelector('#keySettings[open]')
    await host.click('#keyDone')
    await h.locator('#tower').click()
  }
  if(mode==='assist'){
    await until(()=>state.players[0].assist===2)
    await h.locator('#wind').waitFor()
    assert.match(await h.locator('#wind').innerText(),/60 %/)
    await snap('aufholhilfe')
    return
  }
  // Follow the permanent route using ordinary keyboard events.
  let finalShot=false,flowShot=false,branchShot=false
  let held='',shot=false,second=false,split=false
  const zones=new Map([[26,'wald'],[60,'gipfel'],[108,'wolken'],[152,'orbit']].map(([y,name])=>[y*scale(state.settings),name]))
  let dock=goal(state.settings),shipShot=false
  if(mode==='session')assert.equal(await h.locator('#target').textContent(),dock+'+ m')
  let pads=tower(state.seed,state.settings)
  function steer(p){
    const height=p.y+Math.max(0,p.vy)**2/40
    const a=pads.findLast(a=>stable(a)&&a.y<=height+.001)
    const dx=a?delta(a.x,p.x)-p.vx*Math.abs(p.vx)/96:0
    return Math.abs(dx)<.33||p.finish!=null?0:Math.sign(dx)
  }
  while(state.phase==='running'){
    if(state.settings.target&&state.settings.target!==dock){
      dock=state.settings.target
      pads=tower(state.seed,state.settings)
    }
    assert.deepEqual(errors,[])
    const p=state.players[0]
    if(mode==='pickups'||mobile){
      assert.ok(state.tick<1200,'Fangnetz nicht erreicht')
      if(p.net){
        await h.locator('#pickups .power').waitFor()
        assert.match(await h.locator('#pickups .power').innerText(),/Fangnetz/)
        assert.ok(p.uranium>0)
        await sleep(270)
        await snap(mobile?'aufnahme-mobil':'aufnahme')
        await sleep(2200)
        assert.equal(await h.locator('#pickups .power').count(),0)
        return
      }
    }
    if(mode!=='pickups'&&!mobile&&p.finish==null&&charged(p,state.tick)&&!p.armed)await host.keyboard.press('Space')
    if(p.cannon||p.stock)await host.keyboard.press('KeyE')
    if(mode==='session'&&!finalShot&&state.end-state.tick<=FINAL){
      await h.locator('#countdown').waitFor()
      assert.equal(await h.locator('#target').textContent(),dock+' m')
      await snap('langstrecke')
      finalShot=true
    }
    if(mode==='session'&&!shipShot&&p.y>=dock-5){
      await snap('schiff')
      shipShot=true
    }
    if(mode==='session')for(const [height,name] of zones)if(p.y>=height){
      zones.delete(height)
      await snap(name)
    }
    if(mode==='full'){
      if(!branchShot&&p.y>14){
        await h.locator('#ranking .leader').waitFor()
        await snap('gabelung')
        branchShot=true
      }
      if(!flowShot&&p.flow>=15){
        await snap('flow')
        flowShot=true
      }
      if(!finalShot&&state.end-state.tick<12*60){
        await h.locator('#countdown').waitFor()
        assert.match(await h.locator('#countdown').textContent(),/^Finale · (?:[1-9]|1[0-5]) s$/)
        await snap('finale')
        finalShot=true
      }
    }
    const direction=steer(p)
    const key=direction<0?'ArrowLeft':direction>0?'ArrowRight':''
    if(key!==held){
      if(held)await host.keyboard.up(held)
      if(key)await host.keyboard.down(key)
      held=key
    }
    if(phone){
      if(state.players[1].cannon)await phone.locator('#action').tap()
      const next=steer(state.players[1])
      if(next!==pressed){
        if(pressed)await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
        if(next){
          const b=buttons[next<0?0:1]
          await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]})
        }
        pressed=next
      }
    }
    if(mode==='rush'&&p.type==='super'&&state.tick-p.launch>=10){
      assert.ok(moves.some(m=>m.key==='jump'))
      await snap('super')
      return
    }
    if(!shot&&state.tick>500){await snap(mode);shot=true}
    if(phone&&!split&&state.players[1].splits.length){
      await snap('handy-rennen',guest)
      split=true
    }
    if((mode==='full'||mode==='gruppe')&&!split&&p.splits.length){
      await h.locator('#split').waitFor()
      await snap(mode==='full'?'zwischenzeit':'gruppe-zwischenzeit')
      split=true
    }
    if(!second&&state.tick>2320){await snap(mode+'-mitte');second=true}
    if(mode==='gruppe'&&state.tick>2530){
      await snap('moosmond')
      await host.click('#back')
      await host.click('#accept')
      await host.waitForSelector(open)
      await host.click(open)
      await h.locator('#tower').waitFor()
      assert.equal(state.round,1)
      return
    }
    await sleep(32)
  }
  if(mode==='full'){
    assert.ok(finalShot&&branchShot)
    assert.ok(state.players.some(p=>p.flowJumps>0))
    assert.ok(state.report.awards.every(a=>a.honor&&a.points===0))
    await h.locator('#liftOff').waitFor({timeout:1500})
    assert.equal(await h.locator('#beam img').count(),state.players.filter(p=>!p.dnf&&p.finish==null).length)
    await sleep(350)
    await snap('traktorstrahl')
    // The ceremony makes all background nodes inert, so hit testing skips the animation.
    assert.ok(await frame.evaluate(()=>{
      const ship=getComputedStyle(document.getElementById('liftOff'))
      return Number(ship.opacity)>.9&&Number(ship.zIndex)>Number(getComputedStyle(document.getElementById('results')).zIndex)
    }))
  }
  if(held)await host.keyboard.up(held)
  console.log(mode,state.players.map(p=>[p.best,p.finish,p.boosts,p.falls]))
  await h.locator('#results').waitFor()
  if(mode==='session'){
    assert.ok(finalShot)
    assert.ok(state.players.every(p=>p.best>goal(state.settings)*70))
    assert.equal(zones.size,0)
    assert.ok(guestMoves.length>100)
    await h.locator('#details').waitFor()
    const awards=state.report.awards.length
    if(awards)for(let step=0;step<=awards;step++){
      await h.locator('#nextAward:enabled').click()
      await until(()=>state.report.step>step)
      await sleep(500)
    }
    await host.waitForSelector('#seriesStart:visible')
    await snap('session-punkte')
    await host.click('#seriesStart')
    await h.locator('body[data-ui=galopp] #listen').waitFor({state:'attached'})
    await h.locator('.lc-guide').waitFor()
  }else{
    await h.locator('#skipReport').click()
    await h.locator('#details').waitFor()
    if(state.report.awards.length)await h.locator('#finishReport').click()
    await h.locator('#again').waitFor()
    await sleep(600)
    const checkbox=await h.locator('#rematch').boundingBox()
    assert.ok(checkbox&&checkbox.y+checkbox.height<=host.viewportSize().height)
    await snap('endstand')
    await h.locator('#details').click()
    await h.locator('#statistics[open]').waitFor()
    assert.ok(split)
    assert.match(await h.locator('#statTable').innerText(),/Zwischenzeiten · Turm 0012345/)
    await h.locator('#statTable').evaluate(el=>el.scrollTop=el.scrollHeight)
    await snap('statistik')
    await h.locator('#statistics button').click()
    await h.locator('#rematch input').check()
    await readyAll(browser)
    await h.locator('#again').click()
    await until(()=>state.round===2&&state.phase==='running')
    assert.equal(state.seed,parseInt('0012345',36))
  }
}
run().then(()=>{assert.deepEqual(errors,[]);console.log('OK',mode)})
.catch(e=>{console.error(e,errors,log);process.exitCode=1})
.finally(async()=>{await browser?.close();server.kill()})
