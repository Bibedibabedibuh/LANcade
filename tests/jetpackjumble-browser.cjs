// Real browser and real clock. Run with NODE_PATH pointing to Playwright.
const readyAll=require('./ready-all.cjs')
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const fs=require('node:fs'),assert=require('node:assert/strict')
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
  const {course}=await import('../app/public/jetpackjumble/rules.js')
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({viewport:{width:1600,height:940}})
  function watch(page,out){
    page.setDefaultTimeout(13000)
    page.on('pageerror',e=>errors.push(e.message+' '+e.stack))
    page.on('websocket',ws=>{
      if(!ws.url().endsWith('/socket/jetpackjumble'))return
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
  const open='[data-game=jetpackjumble] .enter',h=host.frameLocator('iframe')
  const snap=(name,page=host)=>page.screenshot({path:'shots/jetpackjumble-'+name+'.png'})
  fs.mkdirSync('shots',{recursive:true})
  const card=host.locator('article[data-game=jetpackjumble]')
  assert.equal(await card.locator('h3').textContent(),'JETPACK JUMBLE')
  assert.equal(await host.locator('[data-bind=jetpackjumble]').textContent(),'Jetpack Jumble')
  if(mode==='quick'){
    await host.waitForFunction(()=>document.querySelector('#jetpackjumbleArt').getContext('2d').getImageData(240,150,1,1).data[3]>0)
    await host.evaluate(()=>document.fonts.ready)
    await card.screenshot({path:'shots/jetpackjumble-karte.png'})
    for(const [old,current] of [['duesenchaos/','jetpackjumble/'],['duesenArt.webp','jetpackjumbleArt.webp']]){
      const a=await host.request.get(url+old),b=await host.request.get(url+current)
      assert.equal(a.status(),200)
      assert.ok((await a.body()).equals(await b.body()))
    }
    const migrated=await host.evaluate(()=>{
      localStorage.setItem('duesenchaos.v1',JSON.stringify({music:false,large:true}))
      const key='lancade.keys.v1.pilot'
      localStorage.setItem(key,JSON.stringify({
        bindings:{duesenchaosMenu:{start:['KeyP',null],add:['KeyB',null]}},
        padBindings:{duesenchaos:{thrust:['Pad7',null]},duesenchaosWatch:{left:['Pad5',null]},
          duesenchaosReport:{next:['Pad6',null]},jetpackjumbleReport:{next:['Pad8',null]}}
      }))
      const keys=PARTY.keys
      keys.profile('Pilot')
      const check=[keys.action('jetpackjumbleMenu','KeyP'),keys.padLayout('jetpackjumble').thrust,
        keys.padLayout('jetpackjumbleWatch').left,keys.padLayout('jetpackjumbleReport').next,
        localStorage.getItem(key).includes('duesenchaos')]
      keys.profile('Host')
      return check
    })
    assert.deepEqual(migrated,['start',[7],[5],[8],false])
  }
  let guest,phone
  if(mode==='session'){
    guest=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
    watch(guest,guestMoves)
    await guest.emulateMedia({reducedMotion:'reduce'})
    await guest.goto(invite);await guest.fill('#nick','Mika');await guest.click('#saveName')
    await host.getByText('2 online').waitFor()
    await host.click('#seriesMode');await host.click(open)
    await host.click('[data-game=galopp] .enter')
    await host.click('#publishPlan')
    await host.click('[data-priority="0"]')
    await guest.click('[data-priority="0"]')
    await host.locator('#series .rankRow:not(.waiting)').nth(1).waitFor()
    await host.click('#seriesStart')
    phone=guest.frameLocator('iframe')
    await phone.locator('#setup').waitFor()
  }else await host.click(open)
  await h.locator('#setup').waitFor()
  if(mode==='feedback'){
    const frame=host.frames().find(f=>f.url().includes('/jetpackjumble/'))
    const checks=await frame.evaluate(async()=>{
      const {runner}=await import('./rules.js'),{draw}=await import('./paint.js')
      const sheet=new Image()
      sheet.src='sprites.png'
      await sheet.decode()
      const canvas=document.createElement('canvas')
      canvas.width=1440;canvas.height=810
      const c=canvas.getContext('2d',{willReadFrequently:true})
      const coin={kind:'coin',x:91,y:16}
      const snap=(items,picked=[],shieldPop=null,reduced=false)=>{
        const p={...runner({id:'r',avatar:0},0),x:100,next:items.length,picked,shieldPop}
        draw(canvas,{items,hazards:[],events:[]},[p],p,520,{opacity:95,reduced})
        // A patch nine metres behind the pilot, centred on the world event.
        return c.getImageData(45,180,246,258).data
      }
      const diff=(a,b)=>a.reduce((n,v,i)=>n+(Math.abs(v-b[i])>30),0)
      const empty=snap([]),miss=snap([coin]),gone=snap([coin],[[0,495]])
      const dense=[coin,...Array.from({length:21},(_,i)=>({...coin,x:92+i/3,y:0}))]
      const reduced=snap([],[],null,true)
      return {
        missed:diff(miss,empty),hidden:diff(gone,empty),dense:diff(miss,snap(dense)),
        sparkle:diff(snap([coin],[[0,514]]),empty),
        pop:diff(snap([],[],{at:512,x:91,y:16}),empty),
        reducedSparkle:diff(snap([coin],[[0,514]],null,true),reduced),
        reducedPop:diff(snap([],[],{at:512,x:91,y:16},true),reduced)
      }
    })
    console.log(checks)
    assert.equal(checks.hidden,0)
    assert.equal(checks.dense,0)
    for(const k of ['missed','sparkle','pop','reducedSparkle','reducedPop'])assert.ok(checks[k]>20,k)
    return
  }
  await h.getByRole('heading',{name:'JETPACK JUMBLE',exact:true}).waitFor()
  if(mode==='quick'){
    assert.equal(await h.locator('#music').isChecked(),false)
    assert.equal(await h.locator('#large').isChecked(),true)
    assert.equal(await host.evaluate(()=>localStorage.getItem('duesenchaos.v1')),null)
    assert.ok(await host.evaluate(()=>JSON.parse(localStorage.getItem('jetpackjumble.v1')).large))
  }
  if(mode==='session'){
    await phone.locator('#options').click()
    assert.equal(await phone.locator('#reduced').count(),0)
    assert.equal(await guest.evaluate(()=>JSON.parse(localStorage.getItem('jetpackjumble.v1')).reduced),true)
    await phone.locator('#settings form button').click()
  }
  await h.locator('#mode').waitFor()
  assert.equal(await h.locator('#mode').inputValue(),'party')
  await snap('modi')
  if(mode==='solo'||mode==='session'){
    await h.locator('#mode').selectOption('classic')
    await until(()=>state.mode==='classic')
  }
  if(mode!=='session'&&mode!=='solo'){
    if(mode==='full')await h.locator('#repeat').check()
    await h.locator('#room-page-2').scrollIntoViewIfNeeded()
    await h.locator('#level').selectOption('2')
    await h.locator('#add').click()
    await h.locator('#start:enabled').waitFor()
    await snap('menue')
    if(mode==='gruppe'){
      for(let n=3;n<=8;n++){
        await h.locator('#level').selectOption(n%2?'0':'1')
        await h.locator('#add').click()
        await until(()=>state.players.length===n)
      }
    }else if(mode==='full'){
      await h.locator('#level').selectOption('0')
      await h.locator('#add').click()
      await h.locator('#level').selectOption('1')
      await h.locator('#fill').click()
      await until(()=>state?.players.length===12)
    }
  }
  await readyAll(browser)
  await h.locator('#start:enabled').click()
  await until(()=>state?.phase==='running')
  assert.equal(state.players.length,mode==='full'?12:mode==='gruppe'?8:mode==='solo'?1:2)
  assert.equal(state.mode,mode==='solo'||mode==='session'?'classic':'party')
  await h.locator('#race').waitFor()
  await h.locator('#ranking .rank.me').waitFor()
  assert.equal(await h.locator('#ranking .rank').count(),state.players.length)
  assert.equal(await h.locator('#ranking .rank.me b').textContent(),'Du')
  assert.ok(await h.locator('#ranking .rank:first-child.leader').isVisible())
  const field=await h.locator('#race').boundingBox(),board=await h.locator('.board').boundingBox()
  assert.ok(board.x>=field.x+field.width-1&&board.y+board.height<=host.viewportSize().height)
  await host.keyboard.press('Tab')
  await h.locator('#jobs').waitFor()
  await h.locator('#closeRanks').click()
  assert.ok(await h.locator('#ranking').isVisible())
  await host.keyboard.down('Space');await until(()=>moves.some(m=>m.down))
  await host.keyboard.up('Space')
  await until(()=>moves.at(-1)?.down===false)
  const frame=host.frames().find(f=>f.url().includes('/jetpackjumble/'))
  await frame.evaluate(()=>window.mockButtons[0]={pressed:true})
  await until(()=>moves.at(-1)?.down===true)
  await frame.evaluate(()=>window.mockButtons=[])
  await until(()=>moves.at(-1)?.down===false)
  if(phone){
    await guest.focus('#game iframe')
    await guest.keyboard.down('Space')
    await until(()=>guestMoves.some(m=>m.down))
    await guest.keyboard.up('Space')
    await until(()=>guestMoves.at(-1)?.down===false)
  }
  await until(()=>state.tick>64)
  const distances=await h.locator('#ranking .rank strong').allTextContents()
  const metres=distances.map(s=>parseFloat(s.replace(',','.')))
  assert.ok(metres.every((m,i)=>m>0&&(!i||m<=metres[i-1])))
  if(mode==='session'){
    await snap('handy',guest)
    await snap('duell')
    await guest.reload()
    await phone.locator('#race').waitFor()
    await until(()=>state.players[1].online)
  }
  if(mode==='quick'||mode==='gruppe'){
    await snap('probe')
    const rect=await h.locator('#race').boundingBox()
    await host.mouse.move(rect.x+rect.width*.7,rect.y+100)
    await host.mouse.down()
    await until(()=>moves.at(-1)?.down===true)
    await host.mouse.up()
    await until(()=>moves.at(-1)?.down===false)
    if(mode==='quick'){
      await sleep(2500);await snap('quick')
      await host.keyboard.down('Space')
      await until(()=>state.players[0].y===23)
      await snap('decke')
      await host.keyboard.up('Space')
      return
    }
  }
  if(mode==='full'){
    const viewer=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    watch(viewer,[])
    await viewer.goto(invite);await viewer.fill('#nick','Toni');await viewer.click('#saveName')
    await viewer.click(open)
    await viewer.frameLocator('iframe').locator('#watch').waitFor()
    await viewer.frameLocator('iframe').locator('#next').click()
    await snap('zuschauer',viewer)
    await viewer.close()
    await host.keyboard.press('F2')
    await host.waitForSelector('#keySettings[open]')
    await host.click('#keyDone')
    await h.locator('#race').click()
  }
  const track=course(state.seed,state.mode)
  let held=false,nextShot=0
  const taken=new Set()
  while(state.phase==='running'){
    assert.deepEqual(errors,[])
    const p=state.players[0]
    if(mode==='full'&&p.chain>=18&&!taken.has('wake')){
      taken.add('wake')
      await snap('windschatten')
    }
    if(mode==='full'&&p.shot&&!taken.has('shot')){
      taken.add('shot')
      await snap('rakete')
    }
    if(mode==='full'&&p.ride&&!taken.has(p.ride)){
      taken.add(p.ride)
      await snap('fahrzeug-'+p.ride)
    }
    if(mode==='full'&&state.tick>110&&!taken.has('start')){
      taken.add('start')
      await snap('start')
    }
    const danger=track.hazards.find(a=>a.x>p.x-5)
    let goal=track.items.find(a=>a.x>p.x+7)?.y??10
    if(danger&&danger.x-p.x<20)goal=danger.high?15:4
    const press=p.ride===3?(!held&&p.y<goal):p.ride===4?(!held&&p.invert!==(goal>p.y)):p.y+.18*p.vy<goal
    if(press!==held){
      if(press)await host.keyboard.down('Space')
      else await host.keyboard.up('Space')
      held=press
    }
    if(nextShot<4&&state.tick>nextShot*1800+310){
      await snap(mode+'-'+nextShot)
      if(phone)await snap('mobil-'+nextShot,guest)
      nextShot++
    }
    await sleep(45)
  }
  if(held)await host.keyboard.up('Space')
  console.log(mode,state.players.map(p=>[p.x,p.coins,p.drafts,p.hits]))
  assert.equal(state.tick,7200)
  assert.ok(state.report.awards.every(a=>a.honor&&a.points===0))
  if(mode==='solo'||mode==='full'){
    await sleep(1150)
    await snap('finish-'+mode)
  }
  await h.locator('#results').waitFor()
  if(mode==='session'){
    await h.locator('#details').waitFor()
    const awards=state.report.awards.length
    for(let i=0;awards&&i<=awards;i++){
      await h.locator('#nextAward:enabled').click()
      await until(()=>state.report.step>i)
      if(i===0)await snap('achievement')
    }
    await host.waitForSelector('#seriesStart:visible')
    await snap('session-punkte')
    await host.click('#seriesStart')
    await h.locator('#listen').waitFor()
  }else{
    await h.locator('#skipReport').click()
    await h.locator('#details').waitFor()
    if(state.report.awards.length)await h.locator('#finishReport').click()
    await h.locator('#again').waitFor()
    await sleep(600)
    await snap('endstand')
    await h.locator('#details').click()
    await h.locator('#statistics[open]').waitFor()
    await h.locator('#statistics button').click()
    const seed=state.seed
    await readyAll(browser)
    await h.locator('#again').click()
    await until(()=>state.round===2&&state.phase==='running')
    if(mode==='full')assert.equal(state.seed,seed)
    await host.click('#back')
    await host.getByRole('button',{name:'Zur Lobby',exact:true}).click()
    await host.locator(open).waitFor()
  }
}
run().then(()=>{assert.deepEqual(errors,[]);console.log('OK',mode)})
.catch(e=>{console.error(e,errors,log);process.exitCode=1})
.finally(async()=>{await browser?.close();server.kill()})
