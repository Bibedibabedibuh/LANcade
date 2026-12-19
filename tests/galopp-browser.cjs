// Real-time rhythm check in isolated Chrome. Optional first argument: LANcade.exe.
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const {setTimeout:sleep}=require('node:timers/promises')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'..'),shots=path.join(root,'shots')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{cwd:root,windowsHide:true})
const errors=[]
let browser,log='',start=Infinity,state,rider,hits=0
server.stdout.on('data',d=>log+=d)
server.stderr.on('data',d=>errors.push(String(d)))
server.on('error',e=>errors.push(e.message))
async function until(test,label){
  for(let n=0;n<600;n++){
    if(errors.length)throw Error(errors.join('\n'))
    const value=test()
    if(value)return value
    await sleep(20)
  }
  throw Error('Timeout '+label)
}
async function test(){
  const url=await until(()=>log.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0],'server')
  fs.mkdirSync(shots,{recursive:true})
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({viewport:{width:1440,height:940}})
  host.setDefaultTimeout(10000)
  host.on('pageerror',err=>errors.push(err.message))
  host.on('websocket',ws=>{
    if(!ws.url().endsWith('/socket/galopp'))return
    ws.on('framesent',({payload})=>{if(JSON.parse(payload).type==='hit')hits++})
    ws.on('framereceived',({payload})=>{
      const m=JSON.parse(payload)
      if(m.type!=='state')return
      state=m.state
      rider=state.players[0]
      // Use the least delayed packet to map the gate time onto the test clock.
      if(state.startAt!=null)start=Math.min(start,performance.now()+state.startAt-state.now)
    })
  })
  await host.goto(url)
  await host.click('[data-game=galopp] .enter')
  const game=host.frameLocator('iframe'),keys=host.keyboard
  const listen=game.locator('#listen'),audio=game.locator('#audio')
  await game.locator('#start:enabled').waitFor()
  await listen.click()
  assert.equal(await listen.getAttribute('aria-pressed'),'true')
  await keys.press('Space')
  assert.match(await listen.locator('b').textContent(),/^(Perfekt|Im Takt|Zu früh|Zu spät)!$/)
  await audio.click()
  assert.equal(await audio.getAttribute('aria-pressed'),'false')
  assert.equal(await listen.getAttribute('aria-pressed'),'false')
  await audio.click()
  assert.equal(await audio.getAttribute('aria-pressed'),'true')
  assert.equal(hits,0)
  await game.locator('#start').click()
  await until(()=>state?.phase==='race','gate')
  assert.equal(state.players.length,1)
  assert.equal(state.interval,500)
  const beat=(n,offset=0)=>sleep(Math.max(0,start+n*state.interval+offset-performance.now()-4))
  for(let n=1;n<=7;n++){
    await beat(n)
    await keys.press('Space')
  }
  await beat(8)
  await keys.down('Space')
  await game.locator('#pulse.fire').waitFor({timeout:1000})
  assert.equal(rider.bestCombo,8)
  assert.equal(rider.level,9)
  await host.screenshot({path:path.join(shots,'galopp-ride.png')})
  // A second keydown while held carries event.repeat. Even on a beat it must be ignored.
  await beat(9)
  await keys.down('Space')
  await keys.up('Space')
  await beat(9,180)
  await keys.press('Space')
  await until(()=>rider.kickAt!=null,'offbeat penalty')
  assert.equal(hits,9)
  assert.equal(rider.hitCount,8)
  assert.equal(rider.level,8)
  assert.equal(rider.combo,0)
  assert.ok(Math.abs(rider.offset)>state.window)
  await game.locator('#jump:enabled').waitFor()
  await keys.press('w')
  await until(()=>rider.jumpAt!=null,'jump')
  assert.deepEqual(errors,[])
  console.log('PASS solo, practice, sound toggle, eight 120 BPM strokes, combo bonus, held Space, offbeat penalty and W jump')
}
test().catch(error=>{
  console.error(error,errors,{hits,rider})
  process.exitCode=1
}).finally(async()=>{await browser?.close();server.kill()})
