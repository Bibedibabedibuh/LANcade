// Node 24+, Playwright and local Chrome. Optional first argument: LANcade.exe.
const readyAll=require('./ready-all.cjs')
// The server listens only on loopback. Invite URLs are checked without contacting
// a LAN adapter. The test visits their path on localhost in a guest profile.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const {setTimeout:pause}=require('node:timers/promises')
const fs=require('node:fs')
const path=require('node:path')

const source=path.resolve(__dirname,'../app/server.mjs')
const out=path.resolve(__dirname,'../shots')
const exe=process.argv[2] && path.resolve(process.argv[2])
const card='[data-game="jetoni"]'
const errors=[]
fs.mkdirSync(out,{recursive:true})

async function until(test,label){
  const end=Date.now()+8500
  while(!test()){
    if(Date.now()>end)throw new Error('Timeout waiting for '+label)
    await pause(40)
  }
}
async function snap(page,name){
  await pause(320)
  await page.screenshot({path:path.join(out,'jetoni-'+name+'.png'),animations:'disabled',fullPage:true})
}
function start(child){
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('No local LANcade test server')),12000)
    let output=''
    child.once('error',e=>{clearTimeout(timer);reject(e)})
    child.stderr.on('data',data=>errors.push(String(data)))
    child.stdout.on('data',data=>{
      output+=data
      const url=output.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
      if(url){clearTimeout(timer);resolve(url)}
    })
  })
}
async function player(browser,url,name,width,height,touch=false){
  const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch})
  const frame=page.frameLocator('#game iframe')
  const p={page,frame,d:undefined,drops:[],connections:0}
  p.wait=(predicate,label)=>until(()=>p.d&&predicate(p.d),name+' '+label)
  page.setDefaultTimeout(8500)
  page.on('pageerror',e=>errors.push(name+' '+e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(name+' '+m.text())})
  page.on('response',r=>{if(r.status()>=400)errors.push(name+' HTTP '+r.status()+' '+r.url())})
  const check=u=>{
    const a=new URL(u),origin=new URL(url)
    if(a.host!==origin.host||a.pathname==='/api')errors.push('Unexpected request '+a.host+a.pathname)
  }
  page.on('request',req=>{if(/^https?:/.test(req.url()))check(req.url())})
  page.on('websocket',ws=>{
    check(ws.url())
    if(!ws.url().endsWith('/socket/jetoni'))return
    const connection=++p.connections
    ws.on('framereceived',({payload})=>{
      if(connection!==p.connections)return
      const d=JSON.parse(payload)
      if(d.error)errors.push(name+' '+d.error)
      if(d.key||d.urls)errors.push('Standalone credentials or address list in game state')
      if(d.trayAck){
        assert.deepEqual(Object.keys(d).sort(),['ack','clock','holdUntil','round','trayAck','trayAnchor'])
        return // The checks below deliberately wait for the next full game state.
      }
      if(p.d?.round!==d.round)p.winnings=0
      for(const e of d.events||[])if(e.a===d.me&&['win','prize','jack'].includes(e.type))p.winnings+=e.n
      p.d=d
      for(const e of d.events||[])if(e.type==='drop'&&e.a===d.me)p.drops.push(e.b)
    })
  })
  await page.goto(url)
  if(new URL(url).hostname==='127.0.0.1')await page.click('#profile')
  await page.fill('#nick',name)
  await page.click('#saveName')
  await page.locator('#who').waitFor({state:'hidden'})
  return p
}

// Drive the real iframe and WebSocket with a standard pad in the second slot.
async function controller(p){
  await p.page.bringToFront()
  await p.page.locator('#game iframe').focus()
  const board=p.frame.locator('#board')
  await board.evaluate(()=>{
    const pad={index:1,connected:true,mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false}))}
    for(const device of [navigator,parent.navigator])
      Object.defineProperty(device,'getGamepads',{configurable:true,value:()=>[null,pad]})
    window.padStep=async({button,axes,connected,frames})=>{
      pad.buttons.forEach((b,i)=>b.pressed=i===button)
      pad.axes=axes
      pad.connected=connected
      for(let i=0;i<frames;i++)await new Promise(requestAnimationFrame)
    }
  })
  const step=(button,axes=[0,0,0,0],connected=true,frames=3)=>
    board.evaluate((_,args)=>window.padStep(args),{button,axes,connected,frames})
  const tap=async button=>{await step(button);await step()}
  await step()
  return {step,tap,remove:()=>board.evaluate(()=>{
    delete navigator.getGamepads;delete parent.navigator.getGamepads;delete window.padStep
  })}
}

async function remapPad(host,{step,tap}){
  const {page,frame:h}=host
  const openKeys=async()=>{
    if(await page.isVisible('#gameKeys'))await page.click('#gameKeys')
    else await page.frameLocator('#game iframe').locator('.room-player-keys').click()
    await page.click('#keyGamepad')
  }
  const slot=id=>'#keyRows [data-action="'+id+'"] [data-slot="0"]'
  const assign=async(id,key)=>{
    await page.click(slot(id))
    await page.selectOption('#keyNote select',key)
  }
  const count=host.drops.length
  await openKeys()
  await page.click(slot('stepLeft'))
  await step(null,[0,-1,0,0])
  await page.locator(slot('stepLeft')).filter({hasText:'LS ↑'}).waitFor()
  await step()
  await assign('trayRight','Pad10')
  await page.click('[data-layout="jetoniMenu"]')
  await assign('confirm','Pad3')
  await assign('shopDrop','Pad6')
  await page.click('[data-layout="jetoni"]')
  await page.click(slot('drop'))
  await step(6)
  await page.locator(slot('drop')).filter({hasText:'LT'}).waitFor()
  await page.click('#keyDone')
  await step(6)
  await step()
  await tap(0)
  assert.equal(host.drops.length,count,'capture, held trigger and former A must not throw')
  await step(null,[0,-1,0,0])
  await step()
  await tap(6)
  await until(()=>host.drops.length===count+1,'live trigger reassignment')
  assert.equal(host.drops.at(-1),1,'remapped stick direction changed the lane once')
  await step(10)
  await host.wait(d=>d.holdUntil>d.clock&&d.trayAnchor>9,'button controls the tray')
  await step()
  await tap(2)
  await tap(0)
  await h.locator('#mobileGoods [data-pad-choice]').waitFor()
  await tap(3)
  await h.locator('[data-choice="beer"]').waitFor()
  assert.equal(await h.locator('#buyDropKey').textContent(),'LT')
  await tap(1)
  await tap(1)
  await tap(9)
  assert.match(await h.locator('#padGuide').textContent(),/LT \/ RT · Einwerfen/)
  await openKeys()
  await page.click('#keyReset')
  await page.click('[data-layout="jetoniMenu"]')
  await page.click('#keyReset')
  await page.click('#keyDone')
  await step()
  assert.match(await h.locator('#padGuide').textContent(),/A \/ RT · Einwerfen/)
  await tap(1)
}

// Check the rendered slot and chevron before any coins can obscure them.
async function expectLaneMarker(host,expected){
  const game=host.page.frames().find(frame=>frame.url().includes('/jetoni/'))
  await game.waitForFunction(expected=>{
    const board=document.querySelector('#board')
    const strip=board.getContext('2d').getImageData(0,256,board.width,25)
    const gold=(x,y)=>{
      const offset=4*(y*strip.width+Math.floor(x))
      const [r,g,b]=strip.data.subarray(offset,offset+3)
      return r>240&&g>215&&b<195
    }
    return [0,1,2,3,4].every(i=>{
      const x=235+107.5*i
      return gold(x,0)===(i===expected)&&gold(x,24)===(i===expected)
    })
  },expected)
}

// Sample the stationary coin bed, excluding the moving tray and pusher.
async function checkCoinStyles(host){
  const game=host.page.frames().find(frame=>frame.url().includes('/jetoni/'))
  const style=host.frame.locator('[data-personal="token"]')
  const original=await game.evaluate(()=>LANcadeMotion.matches)
  await game.evaluate(()=>LANcadeMotion.use(true))
  const sample=async value=>{
    await style.selectOption(value)
    return game.evaluate(async()=>{
      const start=performance.now()
      while(performance.now()-start<180)await new Promise(requestAnimationFrame)
      const image=document.querySelector('#board').getContext('2d').getImageData(310,620,280,140)
      return image.data.reduce((sum,v)=>sum+v,0)
    })
  }
  try{
    const classic=await sample('0')
    assert.equal(new Set([classic,await sample('1'),await sample('2')]).size,3)
    assert.equal(await sample('0'),classic)
  }finally{
    await game.evaluate(value=>LANcadeMotion.use(value),original)
  }
}

async function trainingPad(host){
  const h=host.frame
  const pad=await controller(host)
  const {step,tap,remove}=pad
  await step(null,[.12,0,.1,0])
  await step(null,[-1,0,0,0])
  await step()
  await step(0,undefined,true,12)
  await until(()=>host.drops.length,'pad launch')
  assert.deepEqual(host.drops,[1])
  await step()
  await step(null,[0,0,1,0])
  await host.wait(d=>d.holdUntil>d.clock&&d.trayAnchor>9,'analog tray')
  await step()
  await tap(3)
  await host.wait(d=>d.auto,'pad auto on')
  await tap(5)
  await host.wait(d=>d.lane===2,'auto lane change')
  await tap(3)
  await host.wait(d=>!d.auto,'pad auto off')
  await tap(2)
  await h.locator('#mobileGoods [data-product="beer"][data-pad-choice]').waitFor()
  await tap(13)
  await step(0,undefined,true,10)
  await h.locator('[data-choice="whiskey"] [data-send="1"][data-pad-choice]').waitFor()
  assert.equal(host.d.players[1].fx.alcohol,0)
  await step()
  await tap(0)
  await host.wait(d=>d.players[1].fx.alcohol>0,'pad purchase')
  await tap(12)
  await h.locator('#loan[data-pad-choice]').waitFor()
  await tap(13)
  await tap(0)
  await tap(15)
  await tap(13)
  await tap(15)
  assert.equal(await h.locator('#sum').inputValue(),'2')
  assert.equal(await h.locator('#target').inputValue(),'1')
  await tap(1)
  await tap(1)
  await tap(1)
  await h.locator('#gotIt').waitFor()
  await tap(1)
  await tap(9)
  await h.locator('#padResume').waitFor()
  await snap(host.page,'gamepad')
  await tap(1)
  await host.page.locator('#share').focus()
  await step(3)
  await host.page.locator('#game iframe').focus()
  await step(3)
  await step()
  assert.equal(host.d.auto,false)
  await step(null,undefined,false)
  await step(3)
  await step()
  assert.equal(host.d.auto,false)
  await remapPad(host,pad)
  await remove()
  host.drops.length=0
}

async function main(){
  const server=spawn(exe||process.execPath,exe?['--test']:[source,'--test'],{
    cwd:path.dirname(exe||source),windowsHide:true
  })
  let browser,host,guest
  try{
    const url=await start(server)
    const guestUrl=url.replace('127.0.0.1','localhost')
    browser=await chromium.launch({channel:'chrome',headless:true})
    host=await player(browser,url,'Jörg',1440,900)
    guest=await player(browser,guestUrl,'Lena',390,844,true)
    const h=host.frame,g=guest.frame
    assert(await guest.page.locator(card+' .enter').isEnabled())
    await host.page.click(card+' .enter')
    await host.wait(d=>d.mode==='lobby','initial lobby')
    const marker=h.locator('[data-personal="lane"]')
    await expectLaneMarker(host,2)
    await marker.uncheck()
    await expectLaneMarker(host,-1)
    await marker.check()
    await checkCoinStyles(host)
    await h.locator('#room-page-2').scrollIntoViewIfNeeded()
    await h.locator('#practice').click()
    await host.wait(d=>d.mode==='demo'&&d.training,'training')
    await h.locator('#goods .goods').first().waitFor()
    assert.equal(await h.locator('#app #invite, #miniQR').count(),0)
    assert.equal(host.d.me,0)
    assert.equal(host.d.players[0].name,'Jörg')
    assert.equal(host.d.players.filter(p=>p.bot).length,3)
    assert.equal(host.d.startCash,50)
    await expectLaneMarker(host,2)
    for(const lane of [3,4,0,1,2]){
      await h.locator('#drop').press('ArrowRight')
      await expectLaneMarker(host,lane)
    }
    await snap(host.page,'training')
    await trainingPad(host)

    await host.page.click('#share')
    await host.page.waitForSelector('#invite[open]')
    const link=await host.page.evaluate(()=>window.PARTY.url)
    if(link){
      assert.equal(new URL(link).search,'?spiel=jetoni')
      await host.page.locator('#invite[open]').waitFor()
      await snap(host.page,'link')
    }
    await host.page.click('#invite .x')
    await guest.page.click(card+' .enter')
    await guest.wait(d=>d.mode==='lobby'&&d.me===1,'seat')
    await h.locator('#start:enabled').waitFor()
    await g.locator('#waiting').waitFor()
    assert.equal(await g.locator('#start').count(),0)
    assert.deepEqual(guest.d.players.map(p=>p.name),['Jörg','Lena'])
    for(const frame of [h,g]){
      assert.equal(await frame.locator('#qr, #partyLink, #partyInvite, #miniQR').count(),0)
    }
    await host.page.click('#share')
    await host.page.waitForSelector('#invite[open]')
    if(link){
      await host.page.locator('#invite[open]').waitFor()
      assert.equal(await host.page.evaluate(()=>window.PARTY.url),link)
    }
    await host.page.click('#invite .x')
    const direct=guestUrl+(link?new URL(link).search:'?spiel=jetoni')
    const other=await player(browser,direct,'Tobi',800,920,true)
    await other.wait(d=>d.mode==='lobby'&&d.me===2,'direct join')
    await host.wait(d=>d.players.length===3,'third seat')
    await snap(host.page,'lobby')
    await other.page.locator('#back').click()
    await other.page.waitForSelector('#home:visible')
    await host.wait(d=>d.players.length===2,'guest quit')
    const pad=await controller(host)
    // Shared room controls also participate in D-pad traversal.
    async function selectSetting(id,button=13){
      for(let i=0;i<36;i++){
        if(await h.locator('#'+id+'[data-pad-choice]').isVisible())return
        await pad.tap(button)
      }
      throw Error('Gamepad cannot select '+id+' from '+await h.locator('[data-pad-choice]').evaluateAll(els=>els.map(el=>el.id||el.className)))
    }
    await selectSetting('rubberBand',12)
    await selectSetting('startCash',12)
    await pad.tap(14)
    assert.equal(await h.locator('#startCash').inputValue(),'49')
    await selectSetting('practice')
    await pad.tap(0)
    await h.locator('#confirmPractice').waitFor()
    await pad.tap(1)
    await selectSetting('start')
    await selectSetting('mins')
    await pad.remove()
    await h.locator('#mins').fill('20min')
    await h.locator('#pushHint').waitFor()
    await g.locator('#rubberBand:disabled').waitFor({state:'attached'})
    assert(await h.locator('#rubberBand').isChecked())
    await h.locator('#rubberBand').uncheck()
    await h.locator('#startCash').fill('35')
    await readyAll(browser)
    await h.locator('#start').click()
    for(const p of [host,guest]){
      await p.wait(d=>d.mode==='run'&&d.players.length===2,'round')
      assert.equal(p.d.startCash,35)
      assert.equal(p.d.rubberBand,false)
      assert.equal(p.d.minutes,20)
      assert.equal(p.d.players[p.d.me].cash,35)
      await p.frame.locator('#overlay').waitFor({state:'hidden'})
      await p.frame.locator('#board').waitFor()
      assert.equal(await p.frame.locator('#app #invite, #miniQR').count(),0)
    }
    assert(await g.locator('#restart').isHidden())
    await other.page.locator(card+' .enter:enabled').filter({hasText:'Zuschauen'}).waitFor()
    await snap(host.page,'table')
    await snap(guest.page,'handy')
    await h.locator('#drop').press('ArrowLeft')
    await h.locator('#drop').press('Space')
    await until(()=>host.drops.length,'keyboard launch')
    assert.deepEqual(host.drops,[1])
    await g.locator('#tray').click()
    await guest.wait(d=>d.holdUntil>d.clock,'mouse catch tray')
    await g.locator('#drop').click()
    await until(()=>guest.drops.length,'mouse launch')
    await h.locator('[data-product="beer"]').click()
    await h.locator('[data-send="1"]').click()
    await guest.wait(d=>d.fx.alcohol>0&&d.fx.cap===2,'targeted purchase')
    assert.equal(guest.d.fx.debuffs,1)
    assert(guest.d.fx.debuffWait>0&&guest.d.fx.debuffWait<=12000)
    await h.locator('[data-product="whiskey"]').click()
    const locked=h.locator('[data-send="1"].waiting:disabled')
    await locked.waitFor()
    assert.match(await locked.locator('.slotsTaken').textContent(),/1\/2 Debuffs/)
    assert.match(await locked.locator('b').textContent(),/\d+ s/)
    await snap(host.page,'cooldown')
    await h.locator('#close').click()
    await snap(host.page,'game')
    await snap(guest.page,'mobile')
    await g.locator('#pocketShop').click()
    await g.locator('#mobileGoods [data-product="coffee"]').click()
    await g.locator('[data-send="1"]').click()
    await guest.wait(d=>d.fx.alcohol===0&&d.fx.cap===3,'mobile shop')
    assert.equal(guest.d.fx.debuffs,0)
    assert(guest.d.fx.cureWait>0&&guest.d.fx.cureWait<=6000)

    const round=guest.d.round,connections=guest.connections
    await guest.page.reload()
    await guest.wait(d=>guest.connections>connections&&d.mode==='run'&&d.me===1,'reconnect')
    assert.equal(guest.d.round,round)
    assert.equal(guest.d.players[1].name,'Lena')
    assert.equal(guest.d.players.length,2)
    await g.locator('#board').waitFor()
    await h.locator('#restart').click()
    await h.locator('#restartNow').click()
    await host.wait(d=>d.mode==='lobby','restart requires confirmation')
    await readyAll(browser)
    await h.locator('#start').click()
    await host.wait(d=>d.round!==round&&d.mode==='run'&&d.players.every(p=>p.cash===35),'restart')
    await guest.wait(d=>d.round===host.d.round,'restart broadcast')
    assert.equal(guest.d.fx.debuffWait,0)
    assert.equal(guest.d.fx.buffWait,0)
    await h.locator('[data-gift="1"]').click()
    await h.locator('#sum').fill('35')
    assert.equal(await h.locator('#sum').getAttribute('max'),'34')
    assert(await h.locator('#send').isDisabled())
    await h.locator('#sum').fill('34')
    assert.match(await h.locator('#giftPreview').textContent(),/1 verfügbar · 1 netto/)
    await h.locator('#sum').fill('33')
    await h.locator('#send').click()
    await host.wait(d=>d.players[0].cash===2&&d.players[1].cash===68,'gift leaves playable cash')
    await h.locator('[data-product="coffee"]').click()
    await h.locator('[data-send="0"]').click()
    await h.locator('#skipReport').waitFor()
    const reportPad=await controller(host)
    await reportPad.tap(0)
    await g.locator('#nextAward').click()
    await h.locator('.lc-medal').filter({hasText:'Lena'}).waitFor()
    await h.locator('#nextAward').click()
    for(const p of [host,guest]){
      await p.wait(d=>d.mode==='done'&&d.survivor===1,'last player wins')
      await p.frame.locator('.champ').waitFor()
      assert.equal(await p.frame.locator('.champ').textContent(),'Lena')
    }
    await snap(host.page,'finale')
    await g.locator('#again').click()
    await host.wait(d=>d.players[1].ready,'rematch request')
    await host.page.locator('#game iframe').focus()
    await reportPad.tap(0)
    await reportPad.remove()
    await g.locator('.lc-pre .lc-config').waitFor()
    await h.locator('#start:enabled').waitFor()
    await other.page.waitForSelector(card+' .enter:enabled')
    await h.locator('#rubberBand').check()
    const timed=process.env.JETONI_TIMED==='1'
    if(timed)await h.locator('#mins').fill('1min')
    await readyAll(browser)
    await h.locator('#start').click()
    await guest.wait(d=>d.mode==='run'&&d.rubberBand===true,'re-enable catch-up')
    if(timed){
      assert.equal(guest.d.minutes,1)
      await h.locator('#social').click()
      await h.locator('#loan').click()
      assert.equal(await h.locator('#sum').getAttribute('max'),'34')
      await h.locator('#sum').fill('35')
      assert(await h.locator('#send').isDisabled())
      await h.locator('#sum').fill('10')
      await h.locator('#send').click()
      await guest.wait(d=>d.notes.some(n=>n.type==='loan'),'loan pending')
      await g.locator('#social').click()
      await g.locator('[data-a="rate"]').click()
      assert.match(await g.locator('#total').textContent(),/25 verfügbar · 36 netto/)
      await g.locator('#send').click()
      await host.wait(d=>d.notes.some(n=>n.type==='offer'),'loan offered')
      await h.locator('#social').click()
      assert.match(await h.locator('[data-transfer]').textContent(),/45 verfügbar · 34 netto/)
      await h.locator('[data-a="ok"]').click()
      await guest.wait(d=>d.players[1].cash===25,'loan paid')
      await h.locator('#close').click()
      await g.locator('#close').click()
      await h.locator('#clock.closing').waitFor({timeout:65000})
      await host.wait(d=>d.left<=1100,'last second')
      await h.locator('#auto').click()
      await host.wait(d=>d.players[0].cash===44&&d.occupied===1,'last throw paid')
      await g.locator('#social').click()
      for(const p of [host,guest]){
        await p.wait(d=>d.lastPush,'settling')
        assert.equal(p.d.mode,'run')
        assert.equal(p.d.movingBoards,1)
        assert.equal(p.d.auto,false)
        await p.frame.locator('#drop:disabled').waitFor()
        assert.equal(await p.frame.locator('#dropText').textContent(),'Letzter Schub')
        assert(await p.frame.locator('#overlay').isHidden())
      }
      await h.locator('#tray').press('KeyD')
      await host.wait(d=>d.holdUntil>d.clock,'steer after gong')
      await Promise.all([snap(host.page,'last-push'),snap(guest.page,'last-push-mobile')])
      for(const p of [host,guest]){
        await p.wait(d=>d.mode==='done','timed finish')
        assert.equal(p.d.survivor,-1)
        assert.equal(p.d.players[0].inserted,1)
        // A redirected coin may pay the neighbour instead of the thrower.
        assert.deepEqual(p.d.players.map(a=>a.score),[33+host.winnings,36+guest.winnings])
        assert.equal(p.d.notes.length,0)
      }
      assert.deepEqual(host.d.players.map(p=>p.score),guest.d.players.map(p=>p.score))
      assert.deepEqual(errors,[])
      console.log('PASS Jetoni loan, last push, steering and timed results')
      return
    }
    await host.page.click('#back')
    await host.page.click('#accept')
    await host.page.waitForSelector('#home:visible')
    await host.page.click(card+' .end')
    await host.page.click('#accept')
    await guest.page.waitForSelector('#home:visible')
    await guest.page.waitForSelector(card+':not(.open) .enter:enabled')
    assert.equal(await guest.page.locator('iframe').count(),0)
    assert.equal(await guest.page.locator('#username').textContent(),'Lena')
    assert.deepEqual(errors,[])
    console.log('PASS Jetoni Wars Finale: training, invitation, direct join, gamepad, mouse and keyboard, shop, reload, restart, win, rematch, room closure')
  }catch(error){
    if(host)await snap(host.page,'error-host').catch(()=>{})
    if(guest)await snap(guest.page,'error-guest').catch(()=>{})
    if(errors.length)console.error(errors)
    throw error
  }finally{
    server.kill()
    if(browser)await browser.close()
  }
}
module.exports={start,player,card,errors,source,out}
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1})
