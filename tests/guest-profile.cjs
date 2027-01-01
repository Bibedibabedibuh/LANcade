// Playwright + Chrome. Restart server and browser with an isolated, persistent profile.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lancade-guest-'))
const key='lancade.guestProfile.v1'
let server,context,origin,guest,host
const errors=[]

async function start(){
  server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{
    cwd:path.resolve(__dirname,'..'),windowsHide:true
  })
  const url=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('server timeout')),30000)
    server.once('error',reject)
    server.stdout.on('data',data=>{
      const match=String(data).match(/http:\/\/127\.0\.0\.1:\d+\//)
      if(match){clearTimeout(timer);resolve(match[0])}
    })
  })
  origin??=url
  assert.equal(url,origin,'same local address after restart')
  context=await chromium.launchPersistentContext(dir,{channel:'chrome',headless:true})
  context.setDefaultTimeout(7000)
  host=context.pages()[0]
  guest=await context.newPage()
  for(const page of [host,guest])page.on('pageerror',e=>errors.push(e.message))
  await host.goto(url)
  await host.click('#profile')
  await guest.goto(url.replace('127.0.0.1','localhost'))
  await guest.locator('#who[open]').waitFor()
}
async function stop(){
  await context?.close()
  context=null
  if(server&&server.exitCode===null&&server.signalCode===null){
    const done=once(server,'exit')
    server.kill()
    await done
  }
  server=null
}
async function check(page,name,motif,color){
  assert.equal(await page.inputValue('#nick'),name)
  assert.equal(await page.getAttribute('#avatars [aria-pressed=true]','title'),motif)
  assert.equal(await page.inputValue('#guestColor'),color)
}
async function edit(page,name,motif,color){
  await page.fill('#nick',name)
  await page.fill('#avatarSearch',motif)
  await page.click('#avatars [title="'+motif+'"]')
  await page.fill('#guestColor',color)
  await page.click('#saveName')
}
async function run(){
  await start()
  await edit(host,'Robin','Pizza','#8cd830')
  await host.waitForSelector('#who',{state:'hidden'})
  await edit(guest,'  Mika  M. ','Winamp','#7846ea')
  await guest.waitForSelector('#who',{state:'hidden'})
  await guest.click('#profile')
  await guest.fill('#nick','Abgebrochen')
  await guest.click('#cancelName')
  await stop()

  await start()
  await check(host,'Robin','Pizza','#8cd830')
  await check(guest,'Mika M.','Winamp','#7846ea')
  assert.equal(await guest.inputValue('#avatarSearch'),'')
  assert.equal(await guest.textContent('#saveName'),'Als Gast spielen')
  await edit(guest,'Host','AFK','#ffeebb')
  await guest.locator('#nameError').filter({hasText:'vergeben'}).waitFor()
  await guest.reload()
  await guest.locator('#who[open]').waitFor()
  await check(guest,'Mika M.','Winamp','#7846ea')
  await edit(guest,'Nova','Initialen','#1b76fa')
  await guest.waitForSelector('#who',{state:'hidden'})
  await stop()

  await start()
  await check(guest,'Nova','Initialen','#1b76fa')
  assert.equal(await guest.textContent('#avatars [aria-pressed=true] span'),'NO')
  await guest.evaluate(key=>localStorage.setItem(key,'{broken'),key)
  await guest.reload()
  await guest.locator('#who[open]').waitFor()
  assert.equal(await guest.inputValue('#nick'),'')
  await guest.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}}))
  await guest.reload()
  await guest.locator('#who[open]').waitFor()
  await edit(guest,'Sven','Winamp','#8645dd')
  await guest.waitForSelector('#who',{state:'hidden'})
  assert.deepEqual(errors,[])
  console.log('PASS guest profile after two restarts, host isolation, cancel, rejected name, initials, unavailable storage')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{
  await stop()
  if(path.dirname(dir)===path.resolve(os.tmpdir())&&path.basename(dir).startsWith('lancade-guest-'))
    fs.rmSync(dir,{recursive:true,force:true,maxRetries:5})
})
