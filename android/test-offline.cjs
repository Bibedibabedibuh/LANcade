const assert = require('node:assert/strict')
const {spawn} = require('node:child_process')
const path = require('node:path')
const fs = require('node:fs')
const {setTimeout: delay} = require('node:timers/promises')
const {chromium} = require('playwright')

async function test(dir) {
  const marker = path.join(dir,'ready')
  const failed = path.join(dir,'failed')
  assert(fs.existsSync(path.join(dir,'start.cjs')) && !fs.existsSync(marker) && !fs.existsSync(failed),
    'Only test a fresh Android staging directory')
  const server = spawn(process.execPath,['start.cjs','--handheld','--no-browser'],{cwd:dir,stdio:'inherit'})
  let browser
  try {
    for(let i=0;i<300&&!fs.existsSync(marker);i++) {
      if(fs.existsSync(failed)) throw Error(fs.readFileSync(failed,'utf8'))
      await delay(50)
    }
    const [port,key] = fs.readFileSync(marker,'utf8').split(' ')
    const url = 'http://127.0.0.1:'+port+'/'
    assert.equal((await fetch(url)).status,403)
    browser = await chromium.launch({channel:'chrome',headless:true})
    const page = await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:833,height:468},
      userAgent:'Mozilla/5.0 (Linux; Android 13; wv) AppleWebKit/537.36 Chrome/109.0.0.0 Safari/537.36 LANcadeHandheld/1'})
    await page.context().addCookies([{url,name:'lcOffline',value:key,httpOnly:true,sameSite:'Strict'}])
    page.setDefaultTimeout(8000)
    const errors = []
    page.on('pageerror',err=>errors.push(err.message))
    await page.goto(url)
    await page.waitForSelector('.enter:enabled')
    const cards = await page.locator('#gameCards article').evaluateAll(nodes=>nodes.map(el=>el.dataset.game))
    assert.equal(cards.length,21)
    assert(!cards.includes('jetoni') && !cards.includes('funtracks'))
    assert.equal(await page.locator('#hostingActions').isVisible(),false)
    for (const game of cards) {
      await page.tap('[data-game="'+game+'"] .enter')
      const frame = page.frameLocator('#game iframe')
      await frame.locator('body[data-ui="'+game+'"]').waitFor({state:'attached'})
      await frame.locator('.lc-start:visible, .room-lobby:visible, .lc-setup:visible').first().waitFor()
      console.log('OK',game)
      await page.goto(url)
      await page.waitForSelector('.enter:enabled')
    }
    assert.deepEqual(errors,[])
  } finally {
    await browser?.close()
    server.kill()
    await new Promise(resolve=>server.exitCode !== null || server.signalCode !== null ? resolve() : server.once('exit',resolve))
    for (const name of [marker,failed]) if (fs.existsSync(name)) fs.unlinkSync(name)
  }
}

test(path.resolve(process.argv[2])).catch(err=>{console.error(err);process.exitCode=1})
