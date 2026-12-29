// Browser round trip, same monotonic clock for input, receipt and frame.
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const path=require('node:path')
const assert=require('node:assert/strict')
const readyAll=require('./ready-all.cjs')
const explicit=process.argv.includes('--explicit')
const executable=process.argv[2]&&!process.argv[2].startsWith('--')&&path.resolve(process.argv[2])
const server=spawn(executable||process.execPath,executable?['--test']:['app/server.mjs','--test'],{windowsHide:true})
let browser
;(async()=>{
 const url=await new Promise((ok,fail)=>{
  const timer=setTimeout(()=>fail(Error('Kein Testserver')),60000)
  server.on('error',fail)
  server.stdout.on('data',d=>{
   const u=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
   if(u){clearTimeout(timer);ok(u)}
  })
 })
 browser=await chromium.launch({channel:'chrome',headless:true})
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url);await page.click('#soloMode');await page.click('[data-game=castle] .enter')
 const a=page.frameLocator('iframe'),world=a.locator('#world')
 await a.locator('[data-cmd=soloCastle]').click()
 await a.locator('[data-key=wait]').selectOption('90')
 await readyAll(browser);await a.locator('#start').click()
 await world.waitFor()
 await world.evaluate(async el=>{
  const {OrderTiming}=await import('./order-feedback.js')
  const {Field}=await import('./field.js')
  const {pick}=await import('./selection.js')
  const render=Field.prototype.draw
  Field.prototype.draw=function(hero,...args){
   const result=render.call(this,hero,...args)
   window.battleField=this
   window.localHero=hero
   return result
  }
  el.addEventListener('mousedown',e=>{
   const f=window.battleField,box=el.getBoundingClientRect()
   const hit=pick(f.state.team,f.map,f.position(e),f.poses,f.depth)
   window.targetClick={x:e.clientX-box.left,y:e.clientY-box.top,self:hit?.id===window.localHero.id}
  },true)
  const original=OrderTiming.prototype.toggle
  // Independently check pixels in the frame that the diagnostic counted.
  const drawn=OrderTiming.prototype.drawn
  window.markers=[]
  OrderTiming.prototype.drawn=function(seq,now,next){
   drawn.call(this,seq,now,done=>next(t=>{
    done(t)
    const {x,y}=window.targetClick
    const data=el.getContext('2d').getImageData(x-42,y-42,84,84).data
    let green=0
    for(let i=0;i<data.length;i+=4)if(data[i]===88&&data[i+1]===255&&data[i+2]===56)green++
    window.markers.push(green)
   }))
  }
  OrderTiming.prototype.toggle=function(){window.probe=this;original.call(this)}
 })
 const help=a.locator('#top [data-cmd="open help"]')
 const toggle=a.locator('#panel [data-cmd=timing]')
 await help.click()
 assert.match(await toggle.innerText(),/Aus/)
 await toggle.click()
 await a.locator('#orderTiming').waitFor()
 await page.keyboard.press('Escape')
 await page.keyboard.press('F1')
 const box=await world.boundingBox()
 for(let n=1;n<=100;n++){
  if(explicit)await page.keyboard.press('m')
  await page.mouse.click(box.x+box.width*(n%2?.36:.62),box.y+box.height*.59,{button:explicit?'left':'right'})
  await page.waitForFunction(count=>{
   const samples=window.frames[0].probe.samples
   return samples.length===count&&samples.at(-1).frame!=null
  },n,{timeout:3500}).catch(async err=>{
   console.error('Eingabe',n,await world.evaluate(()=>({tail:window.probe.samples.slice(-3),hidden:document.hidden})),errors)
   if(process.env.CASTLE_TRACE_DIR)await page.screenshot({path:path.join(process.env.CASTLE_TRACE_DIR,'input-error.png')})
   throw err
  })
 }
 const {rows,markers}=await world.evaluate(()=>({rows:window.probe.samples,markers:window.markers}))
 console.log('Grüne Zielmarkierungen',markers.filter(n=>n>25).length,'/ 100')
 assert.equal(markers.filter(n=>n>25).length,100)
 assert.equal(new Set(rows.map(r=>r.seq)).size,100)
 assert.ok(rows.every(r=>r.type==='move'&&r.status==='accepted'))
 assert.ok(rows.every(r=>Number.isInteger(r.tick)&&r.send>=0&&r.ack>=r.send&&r.draw>=r.ack&&r.frame>=r.draw))
 await help.click()
 const summary=await a.locator('#orderTiming').innerText()
 assert.match(summary,/100 von 100/)
 console.log(summary)
 if(process.env.CASTLE_TRACE_DIR){
  const dir=process.env.CASTLE_TRACE_DIR
  require('node:fs').writeFileSync(path.join(dir,'timing.json'),JSON.stringify(rows,null,2))
  await page.screenshot({path:path.join(dir,'timing.png')})
 }
 await toggle.click()
 assert.equal(await world.evaluate(()=>window.probe.samples.length),0)
 if(!explicit){
  // Deliberately cover the ground with our hero. Depending on tick phase the
  // 100 alternating orders alone may never hit the selection ellipse.
  await toggle.click()
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>!window.frames[0].localHero.goal,null,{timeout:6500})
  const point=await world.evaluate(()=>{
   const f=window.battleField,p=f.poses.get(window.localHero.id)
   const {x,y}=f.depth?f.depth.project(p.x,p.y):{x:(p.x-f.left)*f.scale,y:(p.y-f.top)*f.scale}
   return {x,y:y-6}
  })
  await page.mouse.click(box.x+point.x,box.y+point.y,{button:'right'})
  assert.equal(await world.evaluate(()=>window.targetClick.self),true)
  await page.waitForFunction(()=>window.frames[0].probe.samples[0]?.frame!=null,null,{timeout:3500})
  const last=await world.evaluate(()=>({row:window.probe.samples[0],green:window.markers.at(-1)}))
  assert.equal(last.row.type,'move')
  assert.equal(last.row.status,'accepted')
  assert.ok(last.green>25)
  console.log('Rechtsklick durch den eigenen Helden bestätigt und sichtbar')
 }
 assert.deepEqual(errors,[])
})().catch(err=>{console.error(err);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
