// Real-time rhythm check in isolated Chrome. Optional first argument: LANcade.exe.
const {chromium}=require('playwright')
const readyAll=require('./ready-all.cjs')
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
  assert.match(await listen.locator('b').textContent(),/^(Göttlich|Perfekt|Im Takt|Zu früh|Zu spät|Pause)!$/)
  assert.equal(hits,0)
  // Keep the player, lane, frame and silks fixed. A portrait switch must
  // invalidate the rider image in every pose, including the side-hit replay.
  const variants=await game.locator('body').evaluate(async()=>{
    const {drawHorse,replay,tile}=await import('./sprites.js')
    const player={avatar:0,lane:0,distance:0,attackSide:'right'}
    const poses=[{}, {lastHitAt:900}, {jumpAt:600}, {kickAt:800}, {attackAt:900}]
    const c=tile(112,122),cut=tile(156,82)
    return [...poses,null].map(pose=>{
      const render=portrait=>{
        const p={...player,...pose,portrait}
        if(!pose){
          replay(cut.canvas,p,{...player,lane:1},160)
          return cut.canvas.toDataURL()
        }
        c.clearRect(0,0,112,122)
        c.save()
        c.translate(56,114)
        drawHorse(c,p,1000,true,1,40)
        c.restore()
        return c.canvas.toDataURL()
      }
      const images=[render(0),...Array.from({length:12},(_,i)=>render(10+i))]
      return [new Set(images).size,images[0]===render(0)]
    })
  })
  for(const pose of variants)assert.deepEqual(pose,[13,true])
  await game.locator('.personal-gallery > summary').click()
  await game.locator('.personal-card').getByText('Elsa Jean').click()
  await until(()=>rider.portrait===12,'portrait broadcast')
  await readyAll(browser)
  await game.locator('#start').click()
  await game.locator('#commentary:visible').waitFor()
  assert.equal(await game.locator('.race-badge span').textContent(),'Elsa Jean')
  // The shared room UI restores the in-game sound button at countdown.
  assert.equal(await listen.getAttribute('aria-pressed'),'false')
  await audio.click()
  assert.equal(await audio.getAttribute('aria-pressed'),'false')
  await audio.click()
  assert.equal(await audio.getAttribute('aria-pressed'),'true')
  await until(()=>state?.phase==='race','gate')
  assert.equal(state.players.length,1)
  assert.equal(state.interval,500)
  const beat=(n,offset=0)=>sleep(Math.max(0,start+n*state.interval+offset-performance.now()-4))
  const snap=name=>host.screenshot({path:path.join(shots,'galopp-'+name+'.png')})
  const play=async(first,count)=>{
    for(let n=first;n<first+count;n++){
      await beat(n)
      await keys.press('Space')
    }
  }
  await play(1,4)
  await beat(5)
  await keys.down('Space')
  // The repeated keydown falls on a musical beat in the first two-beat rest.
  // Holding Space must neither increase the streak nor cause a miss.
  await beat(6)
  await keys.down('Space')
  await beat(6,100)
  assert.ok(await game.locator('#pulse.rest').isVisible())
  assert.match(await game.locator('#crop.rest small').textContent({timeout:300}),/pause/i)
  assert.equal(hits,5)
  assert.equal(rider.combo,5)
  assert.equal(rider.kickAt,null)
  await snap('rest')
  await keys.up('Space')
  await play(8,3)
  await until(()=>rider.bestCombo===8,'five plus three hits')
  assert.equal(rider.level,9)
  await game.locator('#commentary').filter({hasText:'Achtmal'}).waitFor({timeout:300})
  await beat(10,75)
  await snap('ride')
  // This fresh press lands exactly on a quarter note, but the chart calls
  // for silence. An uninterrupted metronome would wrongly reward it.
  await beat(11)
  await keys.press('Space')
  await until(()=>rider.missAt!=null,'rest penalty')
  assert.equal(rider.kickAt,rider.missAt)
  assert.equal(rider.restMiss,true)
  assert.equal(hits,9)
  assert.equal(rider.hitCount,8)
  assert.equal(rider.level,8)
  assert.equal(rider.combo,0)
  await beat(11,80)
  await snap('miss')
  await beat(12,200)
  assert.ok(await game.locator('#jump').isEnabled())
  await keys.press('w')
  await until(()=>rider.jumpAt!=null,'jump')
  await play(13,5)
  await until(()=>rider.hitCount===13,'next five hits')
  assert.equal(rider.combo,5)
  assert.equal(rider.bestCombo,8)
  assert.equal(rider.level,13)
  // Keep the 120 BPM test on the real server grid until a boost is available.
  for(let n=0;n<12&&rider.energy<100;n++){
    const times=rider.groups.flatMap(([ms,count])=>Array.from({length:count},(_,i)=>ms+i*state.interval))
    const next=times.find(t=>start+t>performance.now()+120)
    if(!next)break
    await beat(next/state.interval)
    await keys.press('Space')
    await sleep(100)
  }
  await game.locator('#turbo:enabled').waitFor()
  await keys.press('e')
  await until(()=>rider.turboUntil>state.now,'turbo')
  assert.equal(rider.energy,0)
  assert.ok(rider.speed>rider.cruise)
  await game.locator('#turbo.boost').waitFor()
  await snap('boost')
  assert.deepEqual(errors,[])
  console.log('PASS 12 rider styles, replay, commentary, solo, practice, sound toggle, 5 / rest / 3 / rest / 5, streak bonus, held Space, rest penalty and W jump')
}
test().catch(error=>{
  console.error(error,errors,{hits,rider})
  process.exitCode=1
}).finally(async()=>{await browser?.close();server.kill()})
