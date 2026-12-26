const {chromium}=require('playwright')
const readyAll=require('./ready-all.cjs')
const {spawn}=require('node:child_process')
const assert=require('node:assert/strict')
const exe=process.argv[2]&&require('node:path').resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
let browser
async function test(){
 const url=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Start fehlgeschlagen')),18000)
  server.stdout.on('data',d=>{
   const u=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
   if(u){clearTimeout(timer);resolve(u)}
  })
 })
 browser=await chromium.launch({channel:process.env.CW_BROWSER||'chrome',headless:true})
 const p=await browser.newPage({viewport:{width:1366,height:800}})
 await p.addInitScript(()=>{if(window===top&&!sessionStorage.browserOnly)window.LANcadeWindow=window.LANcadeDesktop=true})
 for(const desktop of [true,false]){
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  p.setDefaultTimeout(7500)
  if(!desktop)await p.evaluate(()=>{sessionStorage.browserOnly=1;localStorage.removeItem('lancade.mousePan')})
  await p.goto(url)
  await p.click('[data-game=thronewars] .enter')
  const a=p.frameLocator('iframe'),world=a.locator('#world')
  await a.locator('#start').waitFor()
  const bound=()=>p.evaluate(()=>PARTY.mouse.confined)
  assert.equal(await bound(),false)
  await readyAll(browser)
  await a.locator('#start').click()
  await a.locator('#mini').click()
  await p.mouse.move(480,380)
  await world.evaluate(async ()=>{
   const {WarView:MapView}=await import('./war-view.js'),draw=MapView.prototype.draw
   MapView.prototype.draw=function(...args){draw.apply(this,args);window.position=[this.x,this.y]}
  })
  const pos=()=>world.evaluate(()=>window.position)
  const deadline=Date.now()+7500
  while(!await pos()&&Date.now()<deadline)await p.waitForTimeout(30)
  assert.ok(await pos(),errors.join(', ')||'Kein Kamerabild')
  assert.equal(await bound(),desktop)
  async function pan(x,y,i,sign){
   const start=await pos()
   await p.mouse.move(x,y)
   await p.waitForTimeout(260)
   await p.mouse.move(500,350)
   const end=await pos()
   assert.ok((end[i]-start[i])*sign>12,JSON.stringify({x,y,start,end}))
  }
  await pan(550,1,1,-1)
  await pan(550,799,1,1)
  await pan(2,340,0,-1)
  await pan(1364,340,0,1)
  if(desktop){
   await p.keyboard.press('Escape')
   assert.equal(await bound(),false)
   await world.click()
   assert.equal(await bound(),true)
   await p.keyboard.press('F2')
   await p.click('#mouseOptions')
   assert.equal(await bound(),false)
   await p.selectOption('#mousePan','0')
   await p.selectOption('#mouseConfine','off')
   await p.click('#mouseSettings button')
   await p.click('#keyDone')
   const before=await pos()
   await p.mouse.move(440,799)
   await p.waitForTimeout(180)
   assert.deepEqual(await pos(),before)
   assert.equal(await bound(),false)
  }else{
   await a.locator('#capture').click()
   await a.locator('#mapCursor').waitFor()
   assert.equal(await world.evaluate(c=>c===document.pointerLockElement),true)
   assert.match(await a.locator('#mapCursor').evaluate(el=>el.style.backgroundImage),/castle\/art\//)
   const start=await pos()
   await p.mouse.move(550,5)
   await p.waitForTimeout(250)
   assert.ok((await pos())[1]<start[1]-10)
   await p.keyboard.press('Escape')
   await a.locator('#mapCursor').waitFor({state:'hidden'})
   assert.equal(await world.evaluate(()=>document.pointerLockElement===null),true)
  }
  assert.deepEqual(errors,[])
  console.log(desktop?'Windows-Bindungssignal, Esc, Klick und Einstellungen OK':'Browser-Mausfang und Freigabe OK','· vier Fensterränder')
  await a.locator('#reset').click()
  await a.locator('#reset').click()
  await a.locator('#start').waitFor()
 }
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
