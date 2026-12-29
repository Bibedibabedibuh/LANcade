const assert = require('node:assert/strict')
const {spawn} = require('node:child_process')
const path = require('node:path')
const {chromium} = require('playwright')
const {test} = require('node:test')

test('Castle Carnage · Odin controller, menu handoff and touch', async t => {
  const exe = process.env.LANCADE_TEST_EXE
  const server = spawn(exe || process.execPath, exe ? ['--test'] : [path.resolve(__dirname, '../app/server.mjs'), '--test'],
    {windowsHide:true, stdio:['ignore','pipe','inherit']})
  t.after(() => server.kill())
  const url = await new Promise((resolve,reject) => {
    server.once('error',reject)
    server.once('exit',code => reject(Error('Server exit '+code)))
    server.stdout.on('data', data => {
      const match = String(data).match(/http:\/\/127\.0\.0\.1:(\d+)\//)
      if (match) resolve('http://localhost:'+match[1]+'/')
    })
  })
  const browser = await chromium.launch({channel:'chrome',headless:true})
  t.after(() => browser.close())
  const p = await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:960,height:540},
    deviceScaleFactor:2,userAgent:'Mozilla/5.0 (Linux; Android 13; wv) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36 LANcadeHandheld/1'})
  p.setDefaultTimeout(10000)
  const errors = []
  p.on('pageerror',err => {errors.push(err.message);console.error(err.message)})
  // In the final input checks, unlock a targeted spell and a tower client-side.
  // Inspect outbound commands, leaving server validation and progression intact.
  await p.addInitScript(()=>{
    const parse=JSON.parse
    JSON.parse=function(...args){
      const packet=parse(...args)
      if(window.advanced&&packet?.type==='state'&&packet.team?.heroes){
        packet.team.castle=2
        for(const h of packet.team.heroes){h.gold=500;h.skills[0]=1}
      }
      return packet
    }
  })
  await p.goto(url)
  await p.fill('#nick','OdinTest')
  await p.tap('#saveName')
  await p.locator('#who').waitFor({state:'hidden'})
  await p.tap('[data-game=castle] .enter')
  const a=p.frameLocator('#game iframe'),world=a.locator('#world'),cursor=a.locator('#padCursor')
  await a.locator('[data-cmd=soloCastle]').tap()
  await a.locator('[data-key=wait]').selectOption('90')
  await require('./ready-all.cjs')(browser)
  const press=async (button,axes=[0,0,0,0],frames=4)=>{
    const buttons=Array(17).fill(0)
    if(button!=null)buttons[button]=1
    await p.evaluate(([b,a])=>window.LANcadePad(b,a),[buttons,axes])
    await world.evaluate(async (_,frames)=>{
      while(frames--)await new Promise(requestAnimationFrame)
    },frames)
  }
  const tap=async n=>{await press(n);await press()}
  await press()
  await a.locator('#start').tap()
  await world.waitFor()
  await world.evaluate(async ()=>{
    const {Field}=await import('./field.js')
    const draw=Field.prototype.draw
    Field.prototype.draw=function(h,mode,...args){
      window.scene=this;window.hero=h;window.mode=mode
      return draw.call(this,h,mode,...args)
    }
    const send=WebSocket.prototype.send
    window.sent=[]
    WebSocket.prototype.send=function(data){
      window.sent.push(JSON.parse(data))
      return send.call(this,data)
    }
  })
  await press(null,[.12,0,0,.1])
  assert.ok(await cursor.isHidden())
  await tap(3)
  await cursor.waitFor()
  const x=()=>cursor.evaluate(el=>el.getBoundingClientRect().x)
  const pos=await x()
  await press(null,[.75,0,0,0])
  await press()
  assert.ok(await x()>pos+8)
  const start=await world.evaluate(()=>scene.y)
  await press(null,[0,0,0,-1])
  await press()
  assert.ok(await world.evaluate(()=>scene.y)<start)
  await tap(5)
  assert.ok(await world.evaluate(()=>scene.zoom)>1)
  await tap(3)
  await press(null,[.75,0,0,0])
  await press()
  await press(7,undefined,8)
  await press()
  const moves=await world.evaluate(()=>sent.filter(c=>c.type==='move'))
  assert.equal(moves.length,1)
  assert.ok(moves[0].x>await world.evaluate(()=>hero.x))
  await tap(11)
  assert.ok(await world.evaluate(()=>sent.some(c=>c.type==='stop')))
  await tap(2)
  await a.locator('#panel').waitFor()
  await tap(1)
  await a.locator('#panel').waitFor({state:'hidden'})
  await tap(13)
  await a.locator('#panel').waitFor()
  await tap(1)
  await tap(8)
  await a.locator('.padHelp').waitFor()
  await tap(1)
  await tap(9)
  await a.locator('#battlePause').waitFor()
  await tap(0)
  await a.locator('#battlePause').waitFor({state:'hidden'})
  await tap(3)
  await cursor.waitFor()
  await world.evaluate(()=>{window.advanced=true})
  await a.locator('#actions [data-cmd="cast 0"]:enabled').waitFor()
  await tap(14)
  assert.equal(await world.evaluate(()=>mode?.type),'cast')
  await tap(0)
  assert.ok(await world.evaluate(()=>sent.some(c=>c.type==='cast'&&c.i===0)))
  await tap(2)
  await a.locator('#panel [data-cmd="build 0"]:enabled').waitFor()
  for(let i=0;i<5;i++){
    if(await world.evaluate(()=>document.activeElement.dataset.cmd==='build 0'))break
    await tap(13)
  }
  assert.equal(await world.evaluate(()=>document.activeElement.dataset.cmd),'build 0')
  await press(0,undefined,6)
  await press()
  assert.equal(await world.evaluate(()=>mode?.type),'build')
  assert.ok(!await world.evaluate(()=>sent.some(c=>c.type==='build')))
  for(let i=0;i<7;i++){
    if(await world.getAttribute('data-cursor')==='build')break
    await press(null,[-.65,0,0,0],3)
    await press()
  }
  assert.equal(await world.getAttribute('data-cursor'),'build')
  await tap(0)
  assert.ok(await world.evaluate(()=>sent.some(c=>c.type==='build'&&c.i===0)))
  await world.tap({position:{x:150,y:210}})
  assert.ok(await cursor.isHidden())
  assert.deepEqual(errors,[])
})
