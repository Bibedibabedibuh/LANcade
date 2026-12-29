// Real room and sockets, virtual standard controllers in two browser contexts.
const {chromium}=require('playwright')
const readyAll=require('./ready-all.cjs')
const {spawn}=require('node:child_process')
const {setTimeout:sleep}=require('node:timers/promises')
const assert=require('node:assert/strict')
const path=require('node:path')
const file=process.argv.slice(2).find(arg=>arg&&!arg.startsWith('--'))
const exe=file&&path.resolve(file)
const remap=process.argv.includes('--remap')
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
let browser,url='',state,gate=Infinity
const errors=[]
server.stdout.on('data',d=>url+=d)
server.stderr.on('data',d=>errors.push(String(d)))
async function until(check,label,attempts=500){
  for(let i=0;i<attempts;i++){
    assert.deepEqual(errors,[])
    const result=check()
    if(result)return result
    await sleep(20)
  }
  throw Error('Timeout '+label)
}
async function player(address,guest=false){
  const page=await browser.newPage({viewport:guest?{width:375,height:720}:{width:1280,height:800}})
  const sent=[]
  page.setDefaultTimeout(8000)
  page.on('pageerror',e=>errors.push(e.stack))
  page.on('websocket',ws=>{
    if(!ws.url().endsWith('/socket/galopp'))return
    ws.on('framesent',({payload})=>sent.push(JSON.parse(payload)))
    if(!guest)ws.on('framereceived',({payload})=>{
      const m=JSON.parse(payload)
      if(m.type!=='state')return
      state=m.state
      if(state.startAt!=null)gate=Math.min(gate,performance.now()+state.startAt-state.now)
    })
  })
  await page.addInitScript(()=>{
    const pad={index:2,mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:32},()=>({pressed:false}))}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[null,null,pad.connected?pad:null]})
    window.setPad=buttons=>{
      pad.connected=buttons!==null
      pad.buttons.forEach((b,i)=>b.pressed=!!buttons?.includes(i))
      pad.axes=pad.axes.map((_,i)=>buttons?.includes(32+i*2)?-1:buttons?.includes(33+i*2)?1:0)
      return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))
    }
  })
  await page.goto(address)
  if(guest){
    await page.fill('#nick','Mika')
    await page.click('#saveName')
  }
  await page.click('[data-game=galopp] .enter')
  const game=page.frameLocator('iframe')
  await game.locator('body.gamepad #panel:visible').waitFor()
  const frame=page.frames().find(f=>f.url().endsWith('/galopp/'))
  const set=buttons=>frame.evaluate(b=>window.setPad(b),buttons)
  const press=async i=>{await set([i]);await set([])}
  return {page,game,set,press,sent}
}
async function changeLayout(host){
  const {page,game}=host
  await page.click('#keyGamepad')
  const change=async(phase,map)=>{
    await page.click('#keyPadPhase [data-layout="'+phase+'"]')
    for(const [action,code] of Object.entries(map)){
      await page.click('#keyRows [data-action="'+action+'"] [data-slot="0"]')
      await page.selectOption('#keyNote select','Pad'+code)
    }
  }
  await change('galoppMenu',{start:32,crop:7,training:10,padTest:6})
  await change('galopp',{turbo:6,crop:2,jump:39,right:7})
  await change('galoppReport',{crop:3,details:6,start:4})
  assert.equal(await game.locator('#start').getAttribute('data-pad'),'LS ←')
  assert.equal(await game.locator('#listen span').getAttribute('data-pad'),'RT')
  assert.equal(await game.locator('#trainJump').getAttribute('data-pad'),'L3')
  assert.equal(await game.locator('#again').getAttribute('data-pad'),'LB')
  assert.deepEqual(await game.locator('#actions kbd').allTextContents(),['LT','LB','X','RS ↓','RT'])
}
async function test(){
  const address=await until(()=>url.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0],'server',3000)
  browser=await chromium.launch({channel:process.env.LANCADE_BROWSER||'chrome',headless:true})
  const host=await player(address)
  await host.press(4)
  await host.press(3)
  await until(()=>state.players[1]?.botLevel===0,'easy bot by gamepad')
  await host.press(1)
  await until(()=>state.players.length===1,'remove by gamepad')
  await host.press(3)
  await until(()=>state.players.length===2,'first bot')
  await host.press(3)
  await until(()=>state.players.length===3,'second bot')
  const setLevel=async(level)=>{
    const row=host.game.locator('#riders li.bot').last()
    const select=row.locator('select:not([data-style])')
    if(!await select.isVisible())await row.locator('.room-seat-toggle').click()
    await select.selectOption(level)
    await until(()=>state.players.at(-1).botLevel===Number(level),'updated level')
  }
  await setLevel('1')
  await host.press(3)
  await until(()=>state.players.length===4,'solo with three bots')
  await setLevel('2')
  await until(()=>state.players[3].botLevel===2,'individual difficulty')
  const strengths=()=>state.players.filter(p=>p.botLevel!=null).map(p=>p.botLevel)
  assert.deepEqual(strengths(),[0,1,2])
  if(process.argv.includes('--shots'))await host.game.locator('#panel').screenshot({path:'shots/galopp-bots.png'})
  host.sent.length=0
  const guest=await player(address.replace('127.0.0.1','localhost'),true)
  await until(()=>state?.players.length===5,'guest')
  assert.equal(await guest.game.locator('#botSetup').isVisible(),false)
  assert.deepEqual(await guest.game.locator('#riders .bot small').allTextContents(),['Leicht · Sprinterin','Mittel · Taktikerin','Schwer · Domina'])
  assert.deepEqual(guest.sent,[{type:'portrait',index:0}])
  guest.sent.length=0
  await guest.press(3)
  await guest.press(9)
  assert.deepEqual(guest.sent,[])
  await host.press(8)
  await host.game.locator('#padDialog[open]').waitFor()
  await host.set([0])
  await host.set([0])
  await host.set([])
  assert.equal(await host.game.locator('#padCount').textContent(),'1 / 10')
  assert.match(await host.game.locator('#padTime').textContent(),/ms$/)
  await host.press(3)
  await host.press(9)
  await host.press(1)
  await host.game.locator('#padDialog').waitFor({state:'hidden'})
  assert.deepEqual(host.sent,[])
  await host.press(0)
  assert.equal(await host.game.locator('#listen').getAttribute('aria-pressed'),'true')
  await host.press(0)
  assert.match(await host.game.locator('#listen b').textContent(),/!$/)
  await host.game.locator('#tapAck').filter({hasText:/^\d+ ms$/}).waitFor()
  assert.deepEqual(host.sent,[{type:'rehearse',seq:1},{type:'rehearse',seq:2}])
  assert.deepEqual(guest.sent,[])
  host.sent.length=0
  await host.page.keyboard.press('F2')
  await host.page.locator('dialog[open]').waitFor()
  if(remap)await changeLayout(host)
  await host.set([remap?32:9])
  await host.page.keyboard.press('Escape')
  await host.page.locator('dialog[open]').waitFor({state:'hidden'})
  await host.set([remap?32:9])
  await host.set([])
  if(remap)await host.press(9)
  assert.deepEqual(host.sent,[])
  await host.press(remap?10:2)
  await host.game.locator('#jumpDialog[open]').waitFor()
  await host.press(remap?39:1)
  await host.game.locator('#trainAction').filter({hasText:'Warten'}).waitFor()
  await host.press(remap?39:1)
  assert.ok(await host.game.locator('#trainAction').isDisabled())
  await host.press(remap?2:0)
  await host.game.locator('#jumpDialog').waitFor({state:'hidden'})
  assert.deepEqual(host.sent,[])
  await readyAll(browser)
  await host.press(remap?32:9)
  await until(()=>state.phase==='countdown','start')
  const hit=remap?2:0,jump=remap?39:1,right=remap?7:5
  await host.set([hit,jump,right])
  await until(()=>state.phase==='race','gate')
  await host.set([])
  if(remap)await host.press(0)
  assert.deepEqual(host.sent,[{type:'start'}])
  assert.deepEqual(await guest.game.locator('#actions kbd').allTextContents(),['X','LB','A','B','RB'])
  await sleep(Math.max(0,gate+985-performance.now()))
  await host.set([hit])
  await until(()=>state.players[0].hitCount===1,'timed stroke')
  await host.set([hit,jump])
  await until(()=>state.players[0].jumpAt!=null,'jump')
  await sleep(1250)
  const {startAt}=state
  assert.deepEqual(host.sent,[{type:'start'},{type:'hit',startAt},{type:'jump',startAt}])
  await host.set(null)
  assert.equal(await host.game.locator('#crop kbd').textContent(),'Leertaste')
  await host.set([hit])
  await host.set([])
  await host.press(4) // no rider on the left
  await host.press(right)
  await until(()=>state.players[1].attackedBy===state.players[0].id,'right attack')
  assert.deepEqual(host.sent.slice(3),[{type:'attack',side:'right',startAt}])
  await guest.game.locator('#left:enabled').waitFor()
  await guest.press(12)
  await guest.press(14)
  await until(()=>state.players[0].attackedBy===state.players[1].id,'left attack')
  assert.deepEqual(guest.sent,[{type:'jump',startAt},{type:'attack',side:'left',startAt}])
  await until(()=>state.players[4].hitCount>0,'AI riding')
  assert.deepEqual(strengths(),[0,1,2])
  console.log('PASS mixed AI, host controls, gamepad setup and guest view')
  assert.deepEqual(errors,[])
  console.log('PASS gamepad practice, host start, dialog, countdown, rhythm, held buttons, reconnect, jump and both attacks')
  if(process.argv.includes('--full')){
    // The report is already mounted under a possible 3.8 s photo finish.
    // Its skip command is accepted only once the presentation starts.
    await host.game.locator('#skipReport:visible').waitFor({timeout:120000})
    assert.ok(state.players.slice(2).every(p=>p.nextHurdle===8&&p.place&&p.hitCount>0))
    await host.press(remap?3:0)
    await until(()=>host.sent.some(m=>m.type==='skipReport'),'skip presentation by gamepad')
    await host.game.locator('#nextAward:visible:enabled').waitFor()
    await host.press(remap?6:2)
    await host.game.locator('#statistics[open]').waitFor()
    const step=state.report.step
    await host.press(remap?3:0)
    assert.equal(state.report.step,step)
    await host.press(1)
    await host.game.locator('#statistics').waitFor({state:'hidden'})
    for(let i=0;i<=state.report.awards.length;i++){
      if(i)await sleep(500) // server unlocks the following title after 450 ms
      await host.game.locator('#nextAward:visible:enabled').waitFor()
      await host.press(remap?3:0)
      await until(()=>state.report.step===i+1,'award')
    }
    await host.game.locator('#again:visible').waitFor()
    await readyAll(browser)
    await host.press(remap?4:9)
    await until(()=>state.phase==='countdown','rematch')
    assert.deepEqual(strengths(),[0,1,2])
    assert.ok(state.players.every(p=>!p.hitCount&&!p.attackUsed))
    console.log('PASS gamepad ceremony, statistics and rematch')
  }
}
test().catch(error=>{console.error(error,errors);process.exitCode=1})
  .finally(async()=>{await browser?.close();server.kill()})
