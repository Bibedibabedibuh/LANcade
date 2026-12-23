// Simulate the marker injected by the Windows shell. No real desktop cursor is moved.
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
 browser=await chromium.launch({channel:'chrome',headless:true})
 const p=await browser.newPage({viewport:{width:1280,height:800}})
 const errors=[]
 p.on('pageerror',err=>{errors.push(err.message);console.error(err)})
 p.on('response',r=>{if(r.status()>=400)console.error(r.status(),r.url())})
 p.setDefaultTimeout(7500)
 await p.addInitScript(()=>{if(window===top)window.LANcadeWindow=window.LANcadeDesktop=true})
 await p.goto(url)
 await p.click('[data-game=castle] .enter')
 const a=p.frameLocator('iframe'),world=a.locator('#world')
 await a.locator('.lc-guide').waitFor()
 await p.waitForSelector('#roomLoad',{state:'hidden'})
 const isBound=()=>p.evaluate(()=>PARTY.mouse.confined)
 assert.equal(await isBound(),false)
 async function settings(){
  await p.keyboard.press('F2')
  await p.click('#mouseOptions')
  assert.equal(await isBound(),false)
 }
 async function done(){await p.click('#mouseSettings button');await p.click('#keyDone')}
 await settings()
 assert.equal(await p.inputValue('#mouseConfine'),'auto')
 await p.selectOption('#mouseConfine','room')
 await p.selectOption('#mousePan','1080')
 await p.screenshot({path:'shots/castle-maus.png'})
 await done()
 assert.equal(await isBound(),true)
 await settings()
 await p.selectOption('#mouseConfine','auto')
 await done()
 assert.equal(await isBound(),false)
 await a.locator('.lc-options summary').click()
 await a.locator('.lc-options select').filter({hasText:'Gemeinsame Burg'}).selectOption({label:'Gemeinsame Burg'})
 assert.deepEqual(await a.locator('[data-key=layout] option').allTextContents(),['Felsenpass','Zwillingsklamm','Natternhain'])
 await a.locator('.lc-options summary').click()
 await readyAll(browser)
 await a.locator('#start').click()
 await world.waitFor()
 await p.waitForFunction(()=>PARTY.mouse.confined)
 const coverage=await world.evaluate(async ()=>{
  const {tileLayer}=await import('./tiles.js'),{mapFor}=await import('./rules.js')
  const {draw}=tileLayer(mapFor(4),0,['#abcdee','#bdd162','#114233','#eedd77','#663311','#a87233','#fffaaa'])
  const el=document.createElement('canvas')
  el.width=412;el.height=323
  const c=el.getContext('2d',{willReadFrequently:true})
  const original=c.drawImage
  let count=0
  c.drawImage=function(...args){count++;original.apply(this,args)}
  for(const zoom of [.78,1.15,1.63]){
   c.reset();c.setTransform(zoom,0,0,zoom,-108.6*zoom,-222.85*zoom)
   draw(c,108.6,222.85,el.width/zoom,el.height/zoom)
   if(!c.getImageData(0,0,el.width,el.height).data.every((v,i)=>i%4!==3||v===255))return false
  }
  return count>0&&count<600
 })
 assert.ok(coverage,'Kacheln müssen den sichtbaren Bereich ohne Lücken abdecken')
 await world.evaluate(async ()=>{
  const {Field}=await import('./field.js'),draw=Field.prototype.draw
  Field.prototype.draw=function(...args){draw.apply(this,args);window.cameraPos=[this.left,this.top,this.scale]}
 })
 const camera=()=>world.evaluate(()=>window.cameraPos)
 await world.hover()
 await p.mouse.wheel(0,-520)
 await p.waitForTimeout(140)
 const start=await camera()
 await p.mouse.move(1279,1)
 await p.waitForTimeout(300)
 const end=await camera()
 assert.ok(end[0]>start[0]&&end[1]<start[1],JSON.stringify({start,end}))
 assert.ok(Math.abs((end[0]-start[0])+(end[1]-start[1]))<1)
 await p.keyboard.press('Escape')
 assert.equal(await isBound(),false)
 const still=await camera()
 await p.waitForTimeout(120)
 assert.deepEqual(await camera(),still)
 await world.click()
 assert.equal(await isBound(),true)
 await a.locator('[data-cmd="open help"]').click()
 const paused=await camera()
 await p.mouse.move(1,799)
 await p.waitForTimeout(140)
 assert.deepEqual(await camera(),paused)
 await a.locator('#panel [data-cmd=close]').click()
 await settings()
 await p.selectOption('#mousePan','0')
 await p.selectOption('#mouseConfine','off')
 await done()
 assert.equal(await isBound(),false)
 const before=await camera()
 await p.mouse.move(1,799)
 await p.waitForTimeout(200)
 assert.deepEqual(await camera(),before)
 await p.reload()
 await p.waitForSelector('#mouseOptions',{state:'attached'})
 assert.equal(await p.inputValue('#mousePan'),'0')
 assert.equal(await p.inputValue('#mouseConfine'),'off')
 assert.deepEqual(errors,[])
 console.log('Mausoptionen, Bindungssignal, diagonales Scrollen, Esc, Klick und Speicherung OK')
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
