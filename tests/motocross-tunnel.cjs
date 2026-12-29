// Render a repeatable, physics-derived tunnel approach in the real client.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {timing,launch}=require('./motocross-timing.cjs')
const log=timing('tunnel')
const errors=[]
const {address,stop}=launch(process.argv[2]&&path.resolve(process.argv[2]),log,e=>errors.push(e))
let browser

async function run(){
  const url=await address
  browser=await chromium.launch({channel:'chrome'})
  for(const english of [false,true]){
    const page=await browser.newPage()
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(en=>{
      if(en)localStorage.setItem('lancade.language','en')
      if(location.pathname==='/motocross/')window.WebSocket=class extends WebSocket{
        constructor(...args){super(...args);window.testLink=this}
      }
    },english)
    log.stage(english?'tunnel.en':'tunnel.de')
    await page.goto(url)
    await page.click('[data-game=motocross] .enter')
    await page.frameLocator('#game iframe').locator('#readyToggle').waitFor()
    await page.waitForSelector('#roomLoad',{state:'hidden'})
    const frame=page.frames()[1]
    await frame.evaluate(async()=>{
      const {step,createRider}=await import('/motocross/physics.js')
      const p=createRider({id:'s0'})
      for(let k=1;k<1500&&p.x<386;k++)
        step(p,{gas:true,back:k>=150&&k<190,nitro:p.x>=380&&p.x<381})
      if(!p.boost||p.crash||p.x<386)throw Error('Missing tunnel approach')
      const packet=m=>testLink.onmessage({data:JSON.stringify(m)})
      let round=0
      window.showApproach=(speed,watch=false)=>{
        packet({type:'welcome',id:watch?'viewer':'s0',watch})
        const ratio=speed==null?1:speed/(Math.hypot(p.vx,p.vy)*3.6)
        const players=Array.from({length:12},(_,i)=>({...p,vx:p.vx*ratio,vy:p.vy*ratio,
          id:'s'+i,rank:i+1,name:'Testpilot_Lang_'+(i+1),avatar:i,online:true,tricks:123456}))
        packet({type:'state',state:{phase:'running',round:++round,hostId:'s0',mode:'classic',
          design:'alpine',players,elapsed:p.elapsed,countdown:0,remaining:70,report:{}}})
      }
    })
    for(const [width,height] of [[1280,720],[740,360],[390,844]]){
      await page.setViewportSize({width,height})
      await frame.evaluate(()=>showApproach())
      const cue=frame.locator('#brakeCue')
      await cue.waitFor({state:'visible'})
      assert.equal((await cue.textContent()).trim(),english?'Brake':'Bremsen')
      await frame.locator('#warning').filter({hasText:english?'Rock tunnel':'Felstunnel'}).waitFor()
      const [box,sound]=await Promise.all([cue.boundingBox(),frame.locator('#audio').boundingBox()])
      assert(box.x>=0&&box.x+box.width<=width&&box.y+box.height<=height)
      assert(box.x+box.width<=sound.x||box.y>=sound.y+sound.height)
      log.mark('visible',{width,height,box})
      if(process.env.LC_MOTOCROSS_LOG){
        log.save()
        await page.screenshot({path:path.join(process.env.LC_MOTOCROSS_LOG,
          'tunnel-'+width+(english?'-en':'')+'.png')})
      }
      await frame.evaluate(()=>showApproach(80))
      assert(await cue.isHidden())
      await frame.evaluate(()=>showApproach(null,true))
      assert(await cue.isHidden())
    }
    await page.close()
  }
  assert.deepEqual(errors,[])
  console.log('PASS tunnel warning, two languages, three sizes, safe speed and spectator')
}
run().catch(e=>{log.fail(e);console.error(e);process.exitCode=1})
  .finally(async()=>{await browser?.close();await stop();log.save()})
