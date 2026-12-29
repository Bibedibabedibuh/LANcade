// node tests/kickring-timing.cjs [runtime/LANcade.exe] [--full] [--json=...]
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {startServer}=require('./kickring-server.cjs')
const server=startServer(process.argv.slice(2).find(a=>a.endsWith('.exe')),{timing:true})
const count=process.argv.includes('--full')?100:4
const output=process.argv.find(a=>a.startsWith('--json='))?.slice(7)
let browser
const errors=[]
async function join(url,host){
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{
  const buttons=Array.from({length:17},()=>({pressed:false,value:0}))
  window.setButton=(i,on)=>buttons[i]={pressed:on,value:+on}
  Object.defineProperty(navigator,'getGamepads',{value:()=>[{mapping:'standard',connected:true,index:0,buttons,axes:[0,0]}]})
 })
 await page.goto(url)
 if(host)await page.click('#profile')
 await page.fill('#nick',host?'Test A':'Test B')
 await page.click('#saveName')
 await page.click('[data-game=kickring] .enter')
 const room=page.frameLocator('#game iframe')
 await room.locator(host?'#readyAll:enabled':'#readyToggle:enabled').waitFor()
 const frame=await (await page.locator('#game iframe').elementHandle()).contentFrame()
 await frame.waitForFunction(()=>typeof window.kickringTiming==='function')
 return {page,frame,room}
}
async function sample({page,frame,room}){
 await page.bringToFront()
 await room.locator('#hud').waitFor()
 await frame.evaluate(async()=>{window.liveScene=await import('./render.js')})
 await frame.waitForFunction(()=>liveScene.scene.delay<=0&&liveScene.me>=0)
 await room.locator('#pitch').focus()
 let seq=0
 async function edge(pressed,pad){
  if(pad)await frame.evaluate(on=>setButton(2,on),pressed)
  else await page.keyboard[pressed?'down':'up']('j')
  await frame.waitForFunction(prev=>{
   const last=kickringTiming().at(-1)
   return last?.seq>prev&&last.drawn
  },seq,{timeout:4000}).catch(async e=>{
   console.error({pressed,pad,seq},await frame.evaluate(()=>[document.hasFocus(),document.activeElement?.id,kickringTiming().slice(-3)]))
   throw e
  })
  const row=await frame.evaluate(()=>kickringTiming().at(-1))
  assert.equal(row.action,pressed?'press':'release')
  assert.equal(row.device,pad?'gamepad':'keyboard')
  assert(row.step>0&&row.drawn>=row.received&&row.received>=row.sent&&row.sent>=row.at)
  assert(row.wait>=0&&row.publish>=0)
  seq=row.seq
 }
 for(let i=0;i<count;i++){
  await edge(true,!!(i%2))
  await edge(false,!!(i%2))
 }
 const rows=await frame.evaluate(()=>kickringTiming())
 assert.equal(rows.length,count*2)
 assert.equal(new Set(rows.map(r=>r.seq)).size,rows.length)
 return rows
}
async function powerShot({page,frame,room}){
 // Two stationary players leave the centre ball free for a real shot.
 await page.bringToFront()
 await room.locator('#pitch').focus()
 await page.keyboard.down('d')
 await frame.waitForFunction(()=>liveScene.scene.b[2]===0)
 await page.keyboard.up('d')
 await page.keyboard.down('j')
 await room.locator('#actionMeter.full').waitFor()
 await page.keyboard.up('j')
 await frame.waitForFunction(()=>{
  const row=kickringTiming().at(-1)
  return row.action==='release'&&row.drawn&&liveScene.scene.ev.some(e=>e[1]==='super'&&e[4]===0)
 })
 const release=await frame.evaluate(()=>kickringTiming().at(-1))
 assert(release.step>0&&release.total>0)
 console.log('PASS live power shot at step',release.step,'drawn after',release.total.toFixed(1),'ms')
 return release
}
async function tackle({page,frame,room}){
 await page.bringToFront()
 await room.locator('#pitch').focus()
 await frame.waitForFunction(()=>liveScene.scene.delay<=0&&!liveScene.scene.b[3])
 await page.keyboard.press('k')
 await frame.waitForFunction(()=>kickringTiming().at(-1)?.action==='tackle'&&kickringTiming().at(-1).drawn)
 return frame.evaluate(()=>kickringTiming().at(-1))
}
async function run(){
 const url=await server.ready
 browser=await chromium.launch({channel:'chrome',headless:true})
 const host=await join(url,true),guest=await join(url.replace('127.0.0.1','localhost'),false)
 await host.page.bringToFront()
 await host.room.locator('#readyAll:enabled').click()
 await host.room.locator('#start:enabled:not([inert])').click()
 const results={host:await sample(host),guest:await sample(guest)}
 for(const [role,rows] of Object.entries(results)){
  const releases=rows.filter(r=>r.action==='release')
  const exact=releases.filter(r=>r.exact).length
  console.log(role,exact,'/',count,'releases drawn in original snapshot')
  assert.equal(releases.length,count)
  assert(releases.every(r=>r.step&&r.drawn),'missing simulation or drawing time')
 }
 results.shot=await powerShot(host)
 results.tackles=[await tackle(guest),await tackle(host)]
 if(output)require('node:fs').writeFileSync(output,JSON.stringify(results,null,2))
 assert.deepEqual(errors,[])
 console.log('PASS keyboard, standard pad, release and two-packet tackle traced for host and guest')
}
run().catch(e=>{console.error(e,errors);process.exitCode=1})
 .finally(async()=>{await browser?.close();await server.close()})
