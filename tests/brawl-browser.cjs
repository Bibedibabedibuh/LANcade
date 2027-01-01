// Headless Chrome. Uses two fresh profiles and a loopback-only --test server.
// Run with node tests/brawl-browser.cjs [path/to/LANcade.exe].
const assert = require('node:assert/strict')
const {spawn} = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const {setTimeout: sleep} = require('node:timers/promises')
const {chromium} = require('playwright')

const exe = process.argv[2] && path.resolve(process.argv[2])
const source = path.resolve(__dirname, '../app/server.mjs')
const out = path.resolve(__dirname, '../shots')
fs.mkdirSync(out, {recursive:true})
const server = spawn(exe || process.execPath, exe ? ['--test'] : [source,'--test'],
  {windowsHide:true,cwd:path.dirname(exe || source)})
const errors = []
let log = '', browser, host, guest
server.stdout.on('data',d=>log+=d)
server.stderr.on('data',d=>errors.push(String(d)))
server.once('error',e=>errors.push(e.message))

async function until(test, label, timeout=8000) {
  const end = Date.now()+timeout
  do {
    if(errors.length) throw Error(errors.join('\n'))
    if(test()) return
    await sleep(20)
  } while(Date.now()<end)
  throw Error('Timeout waiting for '+label)
}
const control = id=>'#brawlControls [data-brawl="'+id+'"]'
const snap = (p,name)=>p.page.screenshot({path:path.join(out,'brawl-'+name+'.png'),fullPage:true})
async function join(url,name,mobile) {
  const viewport = mobile ? {width:390,height:844} : {width:1366,height:768}
  const page = await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile})
  const p = {page,frames:[],sent:[],id:null}
  p.player = who=>p.frames.at(-1)?.players.find(a=>a.id===who.id)
  page.setDefaultTimeout(9000)
  page.on('pageerror',e=>errors.push(name+' '+e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(name+' '+m.text())})
  page.on('response',r=>{if(r.status()>=400)errors.push(name+' HTTP '+r.status()+' '+r.url())})
  page.on('websocket',ws=>{
    if(!ws.url().endsWith('/socket/party'))return
    ws.on('framereceived',({payload})=>{
      const msg=JSON.parse(payload)
      if(msg.type==='brawl')p.frames.push(msg)
      if(msg.type==='me')p.id=msg.id
      if(msg.type==='error')errors.push(name+' '+msg.message)
    })
    ws.on('framesent',({payload})=>p.sent.push(JSON.parse(payload)))
  })
  await page.addInitScript(()=>{
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(node,...args){
      if(node===this.context.destination&&this instanceof GainNode&&this.gain.value===1)
        window.lobbyVolume=this.gain
      return connect.call(this,node,...args)
    }
  })
  await page.goto(url)
  if(!mobile)await page.click('#profile')
  await page.fill('#nick',name)
  await page.click('#saveName')
  await page.waitForSelector('#who',{state:'hidden'})
  await page.waitForSelector('#people .person.self')
  await until(()=>p.player(p),'own avatar for '+name)
  // Observe real buffer starts, not just calls to play() which may be muted.
  await page.evaluate(()=>{
    const play=BrawlAudio.play,start=AudioBufferSourceNode.prototype.start
    let action
    window.sounds=[]
    BrawlAudio.play=name=>{
      action=name
      try{play(name)}finally{action=null}
    }
    AudioBufferSourceNode.prototype.start=function(...args){
      start.apply(this,args)
      if(!action)return
      const samples=this.buffer.getChannelData(0)
      const rms=Math.sqrt(samples.reduce((sum,v)=>sum+v*v,0)/samples.length)
      window.sounds.push({action,rms,duration:this.buffer.duration})
    }
  })
  return p
}
async function controls(p) {
  for(const id of ['left','right','jump','punch','push','burp','fart','throw','beer']){
    const button=p.page.locator(control(id))
    assert(await button.isVisible(),id+' control missing')
    const box=await button.boundingBox()
    assert(box.x>=-1&&box.x+box.width<=p.page.viewportSize().width+1,id+' clipped')
  }
  assert(await p.page.isVisible('#partyAudio'))
  assert(await p.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow')
}
// Check what the other browser actually received. A short action might already
// have finished by the time the browser operation resolves.
async function observe(viewer, who, act, trigger, target) {
  const start=viewer.frames.length
  await trigger()
  await until(()=>viewer.frames.slice(start).some(frame=>{
    const player=frame.players.find(a=>a.id===who.id)
    if(act==='jump')return player?.y>0
    return player?.act===act&&(!target||frame.players.some(a=>a.id===target.id&&a.hit===act))
  }),'remote '+act)
}
async function run(){
  await until(()=>/http:\/\/127\.0\.0\.1:\d+\//.test(log),'loopback server',15000)
  const url=log.match(/http:\/\/127\.0\.0\.1:\d+\//)[0]
  browser=await chromium.launch({channel:'chrome',headless:true})
  host=await join(url,'Max',false)
  // There is exactly one prop in the shared arena. Pick it up via the
  // keyboard, throw it via the visible control and let it land before joining.
  const item=()=>host.frames.at(-1)?.item
  assert(item() && !item().owner && !item().flight)
  const floor=item().x
  await host.page.keyboard.press('e')
  await until(()=>item().owner===host.id,'pickup')
  await until(()=>!host.player(host).act,'pickup animation')
  await snap(host,'pickup')
  await host.page.click(control('throw'))
  await until(()=>!item().owner&&item().flight,'throw')
  await until(()=>!item().flight&&Math.abs(item().x-floor)>15,'item landing')
  guest=await join(url.replace('127.0.0.1','localhost'),'Lena',true)
  const h=host.page,g=guest.page
  await until(()=>host.player(guest)&&guest.player(host),'mutual presence')
  await controls(host)
  await controls(guest)
  await snap(host,'desktop')
  await snap(guest,'narrow')
  // Touch navigation must not accidentally trigger brawl commands.
  const initialSound=await g.getAttribute('#brawlSound','aria-pressed')
  guest.sent.length=0
  await g.tap(control('left'))
  await g.tap(control('punch'))
  await g.tap('#partyAudio')
  if(await g.isVisible('#audioSettings'))await g.click('#audioSettings .x')
  await g.tap('#chatToggle')
  await g.waitForSelector('#chatPanel:not([inert])')
  await g.tap('#chatClose')
  assert.equal(await g.getAttribute('#brawlSound','aria-pressed'),initialSound)
  assert.equal(await g.getAttribute('#chatToggle','aria-expanded'),'false')
  assert(!guest.sent.some(m=>m.type==='brawl'&&(m.attack||m.jump||m.dir)),'touch command leaked into brawl')

  // Typing in the profile or keyboard editor must not cause a fight.
  await h.click('#people .person.self')
  await h.waitForSelector('#who[open]')
  host.sent.length=0
  await h.locator('#nick').pressSequentially('jkbfad')
  await h.click('#cancelName')
  await h.click('#lobbyKeys')
  await h.click('#keyGames [data-bind="lobby"]')
  await h.click('#keyRows [data-action="punch"] [data-slot="0"]')
  await h.keyboard.press('v')
  await h.click('#keyDone')
  assert.equal(await h.evaluate(()=>PARTY.keys.action('lobby','KeyV')),'punch')
  assert.equal(await g.evaluate(()=>PARTY.keys.action('lobby','KeyJ')),'punch')
  await h.keyboard.press('j')
  await sleep(150)
  assert(!host.sent.some(m=>m.attack||m.jump||m.dir),'modal or old-key input leaked into lobby')

  const before=guest.player(guest).x
  const other='#people .person:not(.self)'
  const renderedX=(await h.locator(other).boundingBox()).x
  await observe(guest,host,'punch',()=>h.keyboard.press('v'),guest)
  await until(()=>Math.abs(guest.player(guest).x-before)>5,'punch knockback')
  await until(()=>!host.player(guest).hit&&!host.player(guest).y,'landing')
  await h.waitForFunction(([selector,x])=>Math.abs(document.querySelector(selector).getBoundingClientRect().x-x)>5,[other,renderedX])
  const direction=guest.player(guest).x>guest.player(host).x?'d':'a'
  const startX=guest.player(host).x
  await h.keyboard.down(direction)
  try {
    await until(()=>Math.abs(guest.player(host).x-startX)>5&&
      Math.abs(guest.player(guest).x-guest.player(host).x)<86,'walk towards guest')
  } finally {await h.keyboard.up(direction)}
  await until(()=>!guest.player(host).walk,'movement release')
  const oldX=host.player(host).x
  await observe(host,guest,'push',()=>g.click(control('push')),host)
  const readyAfterPush=Date.now()+720
  await until(()=>Math.abs(host.player(host).x-oldX)>5,'push knockback')
  await observe(host,guest,'jump',()=>g.click(control('jump')))
  await until(()=>!host.player(guest).y&&!host.player(host).hit,'landing after push')
  await sleep(Math.max(0,readyAfterPush-Date.now()))
  await Promise.all([
    observe(guest,host,'fart',()=>h.click(control('fart'))),
    observe(host,guest,'burp',()=>g.click(control('burp')))
  ])
  const nextEmote=Date.now()+2100
  await snap(guest,'emotes')
  for(const page of [h,g]){
    const actions=['punch','push','burp','fart']
    if(page===h)actions.push('throw')
    const sounds=await page.evaluate(()=>window.sounds)
    for(const action of actions){
      const clips=sounds.filter(s=>s.action===action)
      assert.equal(clips.length,1,action+' '+JSON.stringify(sounds))
      assert(clips[0].rms>.05&&clips[0].rms<1)
    }
    assert.equal(new Set(sounds.filter(s=>actions.includes(s.action)).map(s=>s.duration)).size,actions.length)
  }
  await g.click('#partyAudio')
  assert.equal(await g.inputValue('#partyTrack'),'shuffle')
  const audio=await g.getAttribute('#brawlSound','aria-pressed')
  assert(['true','false'].includes(audio))
  await g.click('#brawlSound')
  assert.equal(await g.getAttribute('#brawlSound','aria-pressed'),String(audio==='false'))
  assert(await g.isEnabled('#lobbyMusic'))
  await g.waitForFunction(()=>window.lobbyVolume?.value>.2)
  assert(await g.evaluate(()=>{
    const count=window.sounds.length
    BrawlAudio.play('throw')
    return count===window.sounds.length
  }))
  await g.click('#brawlSound')
  assert.equal(await g.getAttribute('#brawlSound','aria-pressed'),audio)
  await g.waitForFunction(()=>window.lobbyVolume?.value>.2)
  await g.click('#lobbyMusic')
  await g.waitForFunction(()=>window.lobbyVolume.value<.01)
  assert.equal(await g.getAttribute('#brawlSound','aria-pressed'),'true')
  await g.click('#audioSettings .x')
  for(const [width,height] of [[320,600],[844,390],[390,844]]){
    await g.setViewportSize({width,height})
    await controls(guest)
  }

  await h.waitForFunction(()=>window.lobbyVolume?.value>.2)
  await h.click('[data-game="kickring"] .enter')
  await h.frameLocator('iframe').locator('#start:enabled').waitFor()
  await h.waitForFunction(()=>window.lobbyVolume.value<.01)
  await until(()=>!guest.player(host)&&guest.player(guest),'in-game host excluded')
  host.sent.length=0
  await h.keyboard.press('v')
  await h.keyboard.press('b')
  await sleep(150)
  assert(!host.sent.some(m=>m.attack||m.jump||m.dir),'game input leaked into lobby')
  await h.click('#back')
  await h.waitForSelector('#people .person.self')
  await until(()=>guest.player(host)&&host.player(guest),'return to lobby')
  await h.waitForFunction(()=>window.lobbyVolume.value>.2)
  await sleep(Math.max(0,nextEmote-Date.now()))
  await observe(guest,host,'burp',()=>h.keyboard.press('b'))
  await g.reload()
  await g.waitForSelector('#people .person.self')
  assert.equal(await g.getAttribute('#lobbyMusic','aria-pressed'),'false')
  await observe(host,guest,'fart',()=>g.click(control('fart')))
  for(let i=0;i<25;i++)await h.keyboard.down('f')
  await h.keyboard.up('f')
  for(let i=0;i<18;i++)await h.keyboard.press('f')
  await until(()=>host.sent.filter(m=>m.attack==='fart').length>=19,'19 key presses')
  assert.equal(host.sent.filter(m=>m.attack==='fart').length,19)
  await observe(guest,host,'megaFart',()=>h.keyboard.press('f'))
  await g.locator('[data-action=megaFart] .gasCloud').first().waitFor({state:'attached'})
  await h.waitForFunction(()=>window.sounds.some(s=>s.action==='megaFart'))
  await sleep(280)
  await h.locator('#brawlStage').screenshot({path:path.join(out,'brawl-gas.png')})
  const blasts=await h.evaluate(()=>window.sounds.filter(s=>s.action==='megaFart'))
  assert.equal(blasts.length,1)
  assert(blasts[0].duration>1.5&&blasts[0].rms>.1)
  await g.locator('.gasCloud,.gasSpark').first().waitFor({state:'detached'})
  for(let n=1;n<=6;n++){
    if(n===1)await h.keyboard.press('g')
    else if(n%2)await h.click(control('beer'))
    else await g.click(control('beer'))
    for(const page of [h,g])await page.waitForSelector('#people[data-beers="'+n+'"]')
  }
  assert(await h.isDisabled(control('jump')))
  assert.equal(await g.textContent('#beerCount'),'6/6')
  assert.equal(await h.textContent(control('beer')+' span'),'Pizza für alle')
  assert(await h.isVisible(control('beer')+' .pizzaSlice'))
  await g.click('#language')
  await g.waitForFunction(()=>document.querySelector('[data-brawl=beer] span').textContent==='Pizza for everyone')
  await controls(guest)
  const crawlKey=host.player(host).x>560?'ArrowLeft':'ArrowRight'
  await h.keyboard.down(crawlKey)
  await h.waitForSelector('.person.self.walking')
  await sleep(220)
  await h.keyboard.up(crawlKey)
  assert.equal(host.player(host).y,0)
  await h.locator('#brawlStage').screenshot({path:path.join(out,'brawl-crawl.png')})
  await g.click(control('beer'))
  for(const page of [h,g])await page.waitForSelector('#people[data-beers="0"]')
  assert(guest.sent.some(m=>m.attack==='pizza'))
  assert.equal(await h.textContent('#brawlNotice'),'Pizza für alle! Wieder fit!')
  await g.waitForFunction(()=>document.querySelector('#brawlNotice').textContent==='Pizza for everyone! Back on your feet!')
  assert.equal(await h.textContent('.person.self .roundTreat'),'🍕')
  await h.waitForFunction(()=>window.sounds.some(s=>s.action==='pizza'&&s.rms>0))
  assert.equal(await g.textContent(control('beer')+' span'),'Buy a round')
  assert.equal(await h.textContent(control('beer')+' span'),'Bier ausgeben')
  assert(await h.isHidden(control('beer')+' .pizzaSlice'))
  assert(await h.isEnabled(control('jump')))
  assert(await g.isEnabled(control('jump')))
  assert.deepEqual(errors,[])
  console.log('PASS lobby brawl: desktop, narrow window, touch blocked, pickup and throw, shared hits, walking, jump, emotes, mute, remap, modal isolation, room round-trip, reload')
}

run().catch(async error=>{
  console.error(error,errors,host?.frames.at(-1),guest?.frames.at(-1))
  if(host)await snap(host,'error-host').catch(()=>{})
  if(guest)await snap(guest,'error-guest').catch(()=>{})
  process.exitCode=1
}).finally(async()=>{if(browser)await browser.close();server.kill()})

