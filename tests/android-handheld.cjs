const assert = require('node:assert/strict')
const {spawn} = require('node:child_process')
const path = require('node:path')
const {chromium} = require('playwright')
const {test} = require('node:test')

test('Android handheld can join by touch and use its gamepad in a room', async t => {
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
  p.on('pageerror',err => errors.push(err.message))
  await p.goto(url)
  await p.fill('#nick','OdinTest')
  await p.tap('#saveName')
  await p.locator('#who').waitFor({state:'hidden'})
  assert.equal(await p.evaluate(() => innerWidth),1280)
  assert.ok(await p.locator('#hostingActions').isHidden())
  await p.tap('[data-game=brickstorm] .enter')
  const room = p.frameLocator('#game iframe')
  await room.locator('body[data-ui=brickstorm]').waitFor({state:'attached'})
  await p.evaluate(() => window.LANcadePad([1,...Array(16).fill(0)],[-.75,0,0,0]))
  const state = await room.locator('body').evaluate(() => {
    const pad = navigator.getGamepads()[0]
    return [pad.mapping,pad.buttons[0].pressed,pad.axes[0]]
  })
  assert.deepEqual(state,['standard',true,-.75])
  await p.evaluate(() => window.LANcadePad(Array(17).fill(0),[0,0,0,0]))
  assert.equal(await room.locator('body').evaluate(() => navigator.getGamepads()[0].buttons[0].pressed),false)
  assert.deepEqual(errors,[])
})
