const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const readyAll=require('./ready-all.cjs')
const exe=process.argv[2]&&require('node:path').resolve(process.argv[2])
const server=require('child_process').spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
let browser
;(async()=>{
 const url=await new Promise(ok=>server.stdout.on('data',d=>{const u=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];if(u)ok(u)}))
 browser=await chromium.launch({channel:'chrome',headless:true})
 const tab=await browser.newPage({viewport:{width:1366,height:820}})
 tab.setDefaultTimeout(7500)
 await tab.goto(url)
 await tab.click('#soloMode');await tab.click('[data-game=castle] .enter')
 const a=tab.frameLocator('iframe'),world=a.locator('#world')
 await a.locator('#players').click()
 await a.locator('.lc-bots [data-bot-action=add]').click()
 await a.locator('#players').filter({hasText:'2/12'}).waitFor({state:'attached'})
 await readyAll(browser)
 await a.locator('#start').click()
 await a.locator('#liveRank .mine').waitFor()
 const help=a.locator('[data-cmd="open help"]'),close=a.locator('#panel [data-cmd=close]')
 const pitch=a.locator('#cameraPitch')
 await world.evaluate(async()=>{
  const {Field}=await import('./field.js'),draw=Field.prototype.draw
  Field.prototype.draw=function(...args){draw.apply(this,args);window.activeField=this}
 })
 await help.click()
 await pitch.fill('28')
 assert.equal(await a.locator('#tiltDegrees').textContent(),'28°')
 await close.click()
 const mini=a.locator('#mini'),box=await mini.boundingBox()
 async function checkPortal(pitch){
  await world.evaluate(()=>window.activeField.center({x:9999,y:0}))
  await tab.waitForTimeout(500)
  const bounds=await world.evaluate(()=>{
   const f=window.activeField,p=f.map.paths[1][0]
   const x=f.depth?f.depth.project(p.x,p.y).x:(p.x-f.left)*f.scale
   return [x,document.querySelector('#battleInfo').getBoundingClientRect().left-f.canvas.getBoundingClientRect().left]
  })
  assert.ok(bounds[0]>60&&bounds[0]+60<bounds[1],JSON.stringify(bounds))
  await tab.locator('iframe').screenshot({path:'shots/castle-portal-'+pitch+'.png'})
  // Sample an entire network tick, comparing the actual blue ring to the
  // drawn enemy at each frame. Keep the synthetic command local to this test.
  const frames=await world.evaluate(()=>{
   const f=window.activeField,t=f.state.team,c=f.ctx,ellipse=c.ellipse
   const enemy={id:99999,x:1340,y:300,k:0,skin:0,hp:100,max:100}
   const hero={...t.heroes[0],target:enemy.id,orders:[]}
   t.mobs.push(enemy)
   f.prev.set(enemy.id,{x:1320,y:280})
   f.motion.update(t,f.prev,f.time)
   let ring
   c.ellipse=function(x,y,r,...args){
    if(r===12)ring=[x,y]
    return ellipse.call(this,x,y,r,...args)
   }
   try{
    return [0,25,50,75,100].map(ms=>{
     ring=null
     f.draw(hero,null,{kind:'heroes',id:hero.id},f.time+ms,null)
     const p=f.poses.get(enemy.id)
     return [ring,p.x,p.y]
    })
   }finally{
    c.ellipse=ellipse
    t.mobs.pop()
    f.prev.delete(enemy.id)
    f.motion.tracks.delete(enemy.id)
   }
  })
  for(const [i,[ring,x,y]] of frames.entries()){
   assert.deepEqual(ring,[1320+5*i,280+5*i])
   assert.deepEqual(ring,[x,y])
  }
 }
 await mini.click({position:{x:box.width/2,y:box.height*55/112}})
 await world.hover()
 await tab.waitForTimeout(500)
 assert.equal(await world.evaluate(()=>!!window.activeField.depth),true)
 await world.screenshot({path:'shots/castle-perspective-28.png'})
 await checkPortal(28)
 await tab.keyboard.down('Shift')
 await tab.mouse.wheel(0,120)
 await tab.keyboard.up('Shift')
 await tab.waitForTimeout(250)
 assert.equal(await world.evaluate(()=>localStorage.getItem('castle.pitch')),'25')
 await help.click()
 assert.equal(await pitch.inputValue(),'25')
 await a.locator('[data-cmd=flat]').click()
 assert.equal(await pitch.inputValue(),'0')
 await close.click()
 await world.hover()
 await tab.waitForTimeout(2200)
 assert.equal(await world.evaluate(()=>!!window.activeField.depth),false)
 await world.screenshot({path:'shots/castle-perspective-0.png'})
 await checkPortal(0)
 const fallback=await world.evaluate(()=>{
  const f=window.activeField
  f.renderer.release()
  f.pitch=10
  f.camera()
  return f.noDepth&&!f.depth&&f.pitch===0
 })
 assert.ok(fallback)
 console.log('Kameraneigung, Umschalt + Mausrad, Speicherung und Draufsicht OK')
})().catch(err=>{console.error(err);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
