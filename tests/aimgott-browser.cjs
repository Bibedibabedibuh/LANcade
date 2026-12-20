const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {setTimeout:sleep}=require('node:timers/promises')
const root=path.resolve(__dirname,'..')
const shots=path.join(root,'shots')
fs.mkdirSync(shots,{recursive:true})
const server=spawn(process.execPath,['app/server.mjs','--test'],{cwd:root,windowsHide:true})
let log='',browser,host,guest,game,state,other,errors=[],messages=[]
server.stdout.on('data',d=>log+=d)
server.stderr.on('data',d=>errors.push(String(d)))
async function wait(check,label,ms=10000){
  const stop=Date.now()+ms
  do{
    if(errors.length)throw Error(errors.join('\n'))
    const value=await check()
    if(value)return value
    await sleep(20)
  }while(Date.now()<stop)
  throw Error('Timeout '+label)
}
function watch(page){
  page.setDefaultTimeout(7500)
  page.on('pageerror',err=>errors.push(err.stack))
  page.on('websocket',ws=>{
    if(!ws.url().endsWith('/socket/aimgott'))return
    ws.on('framereceived',({payload})=>{
      const msg=JSON.parse(payload)
      if(msg.type==='state'){
        if(page===host)state=msg.state
        else other=msg.state
      }
    })
    if(page===host)ws.on('framesent',e=>messages.push(JSON.parse(e.payload)))
  })
}
async function snap(page,name){
  await page.screenshot({path:path.join(shots,'aim-'+name+'.png')})
}
async function run(){
  const url=await wait(()=>log.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0],'server')
  browser=await chromium.launch({channel:'chrome',headless:true})
  host=await browser.newPage({viewport:{width:1366,height:840}})
  watch(host)
  await host.goto(url)
  await host.click('[data-game=aimgott] .enter')
  game=host.frameLocator('iframe')
  await game.locator('#start:enabled').waitFor()
  guest=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  watch(guest)
  await guest.goto(url.replace('127.0.0.1','localhost')+'?spiel=aimgott')
  await guest.fill('#nick','Kira')
  await guest.click('#saveName')
  const phone=guest.frameLocator('iframe')
  await wait(()=>state?.players.length===2,'phone')
  await phone.locator('[data-side=t]').tap()
  await wait(()=>state.players[1].side==='t','side')
  await phone.locator('#value').fill('1.7')
  await phone.locator('#value').blur()
  await game.locator('#value').fill('3.2')
  await game.locator('#value').blur()
  await host.click('#gameKeys')
  await host.click('#keyRows [data-action=zoom] [data-slot="0"]')
  await host.keyboard.press('v')
  await host.click('#keyDone')
  assert.equal(await game.locator('#zoomKey').textContent(),'V')
  await game.locator('#audio').click()
  assert.equal(await game.locator('#audio').getAttribute('aria-pressed'),'false')
  await game.locator('#audio').click()
  await host.bringToFront()
  await snap(host,'intro')
  await snap(guest,'phone-intro')
  // Measure the actual reticle, including the scale of the main game view.
  const preview=game.locator('#testField')
  const fieldBox=await preview.boundingBox()
  const reticle=()=>preview.evaluate(canvas=>{
    const c=canvas.getContext('2d')
    const {data}=c.getImageData(0,0,canvas.width,canvas.height)
    let min=Infinity,max=0
    for(let i=0;i<data.length;i+=4){
      if(data[i]===109&&data[i+1]===255&&data[i+2]===132){
        const x=i/4%canvas.width
        min=Math.min(min,x);max=Math.max(max,x)
      }
    }
    return (min+max+1)/2
  })
  const middle=await reticle()
  assert.ok(Math.abs(middle-fieldBox.width/2)<=1)
  await host.mouse.move(fieldBox.x+fieldBox.width/2,fieldBox.y+fieldBox.height/2)
  await host.mouse.down()
  await wait(()=>preview.evaluate(el=>document.pointerLockElement===el),'practice mouse capture')
  const moveTest=()=>preview.evaluate(()=>document.dispatchEvent(new MouseEvent('mousemove',{movementX:60})))
  await moveTest()
  const delta=await reticle()-middle
  assert.ok(delta>20&&delta<60,'practice moves at 3.2, got '+delta)
  await host.mouse.up()
  await wait(()=>preview.evaluate(()=>!document.pointerLockElement),'practice release')
  await game.locator('#value').fill('6.4')
  await game.locator('#value').blur()
  assert.equal(await game.locator('#testSpeed').textContent(),'6,4')
  assert.equal(await reticle(),middle)
  await preview.evaluate(el=>el.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',isPrimary:true,movementX:60})))
  assert.ok(Math.abs((await reticle()-middle)-delta*2)<3,'preview uses live sensitivity')
  await game.locator('#value').fill('3.2')
  await game.locator('#value').blur()
  assert.ok(!messages.some(m=>m.type==='shoot'||m.type==='start'))
  await guest.reload()
  await wait(async()=>await phone.locator('#value').inputValue()==='1.7','local sensitivity')
  assert.equal(await game.locator('#value').inputValue(),'3.2')
  await host.bringToFront()
  await game.locator('#start').click()
  const locked=()=>game.locator('#range').evaluate(el=>document.pointerLockElement===el)
  await wait(locked,'mouse capture')
  // Unlocking the pointer must not cause a settings popup on either client.
  await game.locator('#range').evaluate(()=>document.exitPointerLock())
  await game.locator('#tune:visible').waitFor()
  assert.equal(await game.locator('#settings').isVisible(),false)
  assert.equal(await phone.locator('#settings').isVisible(),false)
  await game.locator('#tune').click()
  assert.equal(await game.locator('#controls #settings').isVisible(),true)
  const slider=await game.locator('#settings').boundingBox()
  const field=await game.locator('#range').boundingBox()
  assert.ok(slider.y>=field.y+field.height,'settings must stay clear of targets')
  await game.locator('#tune').click()
  await game.locator('#resume').click()
  await wait(locked,'mouse recapture')
  assert.equal(await game.locator('#settings').isVisible(),false)
  await wait(()=>state?.target&&state.target.id===other?.target?.id,'simultaneous target')
  await snap(host,'pistol')
  await snap(guest,'phone')
  const touch=async()=>{
    const hit=other.players[1].score
    await wait(()=>state.target?.id&&other.target?.id===state.target.id,'same target on phone')
    await phone.locator('#disc:visible').waitFor()
    const box=await phone.locator('#disc').boundingBox()
    assert.ok(box&&box.x>0&&box.y>0&&box.x+box.width<390)
    await guest.touchscreen.tap(box.x+box.width/2,box.y+box.height/2)
    await wait(()=>other.players[1].score===hit+1,'touch hit',1800)
  }
  await touch()
  // Move the real game camera with relative pointer deltas. Only shoot when the
  // projected disc covers the reticle. Never change the game or server state.
  let yaw=0,pitch=0
  async function hit(zoom=1){
    const target=await wait(()=>state.target,'spawn',8000)
    const kills=state.players[0].score
    // Track the first turn of the path. Only fire if the actual rendered
    // moving plate reaches that point while the sight is on it.
    const x=target.x+(target.motion?.dx||0),y=target.y+(target.motion?.dy||0)
    const a=Math.atan((x-.5)*2),b=Math.atan((y-.5)*1.125*Math.cos(a))
    const speed=.022*3.2*Math.PI/180/zoom
    const dx=Math.round((a-yaw)/speed),dy=Math.round((b-pitch)/speed)
    await game.locator('#range').evaluate((el,[x,y])=>{
      document.dispatchEvent(new MouseEvent('mousemove',{movementX:x,movementY:y}))
    },[dx,dy])
    yaw+=dx*speed; pitch+=dy*speed
    const field=await game.locator('#range').boundingBox()
    await wait(async()=>{
      const disk=await game.locator('#disc').boundingBox()
      return disk&&Math.abs(disk.x+disk.width/2-field.x-field.width/2)<2.5&&Math.abs(disk.y+disk.height/2-field.y-field.height/2)<2.5
    },'crosshair and projected target',target.motion?target.motion.period+750:1800)
    await wait(()=>state.now>=state.players[0].cooldownUntil+75,'weapon ready')
    await host.mouse.down()
    await host.mouse.up()
    await wait(()=>state.players[0].score===kills+1,'ray hit',2000)
  }
  for(let leg=1;leg<=6;leg++){
    const stage=Math.ceil(leg/2),moving=leg%2===0
    await wait(()=>state.leg===leg&&state.target,'round '+leg)
    assert.equal(state.stage,stage)
    assert.equal(!!state.target.motion,moving)
    await wait(async()=>await game.locator('#number').textContent()===String(leg),'HUD round '+leg)
    assert.equal(await game.locator('#mode').textContent(),moving?'Bewegt':'Statisch')
    assert.equal(await game.locator('#zoom').textContent(),'Zoom')
    assert.equal(await phone.locator('#zoom').textContent(),'Zoom')
    assert.equal(await game.locator('#settings').isVisible(),false)
    assert.equal(await phone.locator('#settings').isVisible(),false)
    await wait(async()=>await game.locator('#metres').textContent()===state.target?.depth+' m','target distance')
    yaw=pitch=0
    if(leg===2){
      const before=await phone.locator('#disc').boundingBox()
      await sleep(350)
      const after=await phone.locator('#disc').boundingBox()
      assert.ok(Math.abs(after.x-before.x)>6,'phone shows movement between frames')
      await snap(host,'moving')
      await touch()
      await wait(()=>!state.target,'moving tap on both screens')
    }
    if(leg===3){
      await snap(host,'rifle')
      assert.equal(await game.locator('#status').textContent(),'M4')
      assert.equal(await phone.locator('#status').textContent(),'Kalaschnikow')
      await touch()
      await wait(()=>!state.target,'rifle tap on both screens')
    }
    if(leg===5){
      assert.equal(await game.locator('#status').textContent(),'AWP')
      await snap(host,'awp')
      await phone.locator('#disc:visible').waitFor()
      const size=async()=>(await phone.locator('#disc').boundingBox()).width
      const normal=await size()
      await phone.locator('#zoom').tap()
      await wait(async()=>await size()>normal*2,'phone zoom 1')
      await phone.locator('#zoom').tap()
      await wait(async()=>await size()>normal*4,'phone zoom 2')
      await phone.locator('#zoom').tap()
      await wait(async()=>Math.abs(await size()-normal)<.5,'phone zoom reset')
      await host.mouse.down({button:'right'});await host.mouse.up({button:'right'})
      assert.equal(await game.locator('#zoom').textContent(),'Zoom 1×')
      await host.keyboard.press('v')
      assert.equal(await game.locator('#zoom').textContent(),'Zoom 2×')
      await snap(host,'scope')
      await host.keyboard.press('v')
      assert.equal(await game.locator('#zoom').textContent(),'Zoom')
      await host.keyboard.press('v')
      await phone.locator('#zoom').tap()
    }
    if(leg===6)await host.keyboard.press('v')
    for(let i=0;i<3;i++)await hit(stage===3?2.25:1)
    await game.locator('#change:visible').waitFor()
    assert.match(await game.locator('#change').textContent(),new RegExp('gewinnt Runde '+leg))
    if(leg===1)await snap(host,'change')
  }
  await wait(()=>state.phase==='finished','result')
  await wait(async()=>!(await locked()),'mouse released')
  await snap(host,'result')
  assert.deepEqual(state.players.map(p=>p.score),[18,3])
  assert.equal(state.winners.length,6)
  assert.equal(messages.filter(m=>m.type==='shoot'&&Number.isFinite(m.aimAt)).length,9)
  await game.locator('#start').click()
  await wait(()=>state.phase==='countdown','replay')
  assert.equal(await game.locator('#zoom').textContent(),'Zoom')
  assert.equal(state.players[0].score,0)
  assert.deepEqual(errors,[])
  console.log('PASS reticle test and live sensitivity, PC pointer lock, mobile tap, reload, CT/T, 6 rounds, motion, AWP zoom reset, remapped key, results and rematch')
}
run().catch(e=>{console.error(e,errors,{phase:state?.phase,stage:state?.stage,leg:state?.leg,log:log.slice(-180),last:messages.slice(-3)});process.exitCode=1})
 .finally(async()=>{server.kill();await browser?.close()})
