// Local host. Check the ten pre-game screens in a desktop window and on a phone.
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const path=require('node:path')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const errors=[]
let browser
async function run(){
  const url=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('server timeout')),15000)
    let log=''
    server.stdout.on('data',d=>{
      log+=d
      const url=log.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
      if(url){clearTimeout(timer);resolve(url)}
    })
  })
  fs.mkdirSync('shots',{recursive:true})
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage()
  host.on('pageerror',e=>errors.push(e.message))
  host.setDefaultTimeout(7500)
  await host.goto(url)
  await host.waitForSelector('#profile')
  for(const game of ['kickring','dagebaem','jetoni','galopp','aimgott','galaxy','panic','brickstorm','castle','thronewars','tauziehen']){
    await host.setViewportSize({width:1366,height:768})
    await host.click('[data-game='+game+'] .enter')
    const frame=host.frameLocator('#game iframe')
    if(game==='jetoni')await frame.locator('#lan').click()
    const start=frame.locator(game==='dagebaem'?'#playBtn':game==='jetoni'?'#start,#lobby':'#start')
    await start.first().waitFor()
    for(const [width,height] of [[1366,768],[390,844],[844,390]]){
      await host.setViewportSize({width,height})
      await start.first().evaluate(async el=>{await el.ownerDocument.fonts.ready})
      await host.mouse.move(1,1)
      await host.waitForTimeout(300)
      await host.screenshot({path:'shots/start-'+game+'-'+width+'.png',animations:'disabled'})
      await start.first().scrollIntoViewIfNeeded()
      const info=await start.first().evaluate(el=>{
        const doc=el.ownerDocument,root=doc.documentElement,r=el.getBoundingClientRect()
        const style=getComputedStyle(el)
        const title=el.closest('.lc-setup')?.querySelector('.lc-heading,h2')
        return {overflow:root.scrollWidth-root.clientWidth,x:Math.round(r.left),right:Math.round(r.right),
          y:Math.round(r.top),bottom:Math.round(r.bottom),height:root.clientHeight,
          font:style.fontFamily,fill:style.backgroundColor,size:style.fontSize,
          heading:title&&getComputedStyle(title).borderLeftColor}
      })
      // Throne Wars deliberately overrides the two theme tokens in its setup panel.
      const [font,accent]=game==='thronewars'?['Georgia','rgb(255, 218, 121)']:['Barlow Condensed','rgb(120, 255, 209)']
      if(info.overflow>1||info.x<0||info.right>width||info.y<0||info.bottom>info.height+1||
         !info.font.includes(font)||info.size!=='19px'||info.fill!==accent||info.heading!==info.fill)
        errors.push({game,width,info})
    }
    await host.click('#back')
    if(await host.isVisible('#confirm'))await host.click('#accept')
    await host.waitForSelector('#home')
  }
  assert.deepEqual(errors,[])
  console.log('PASS start menus, 11 games × 3 viewports, themed headings, typography and reachable start actions')
}
run().catch(e=>{console.error(e,errors);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
