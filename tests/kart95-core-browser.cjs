const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true})
  const errors=[]
  try{
    const c=await browser.newContext({viewport:{width:1080,height:790},offline:true})
    c.on('page',p=>p.on('pageerror',e=>errors.push(e.message.slice(0,200))))
    c.on('requestfailed',r=>errors.push(r.url().slice(0,100)))
    c.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    const p=await c.newPage()
    p.setDefaultTimeout(7500)
    await p.goto(pathToFileURL('out/Kart95-Core/Super-Kart-95.html').href)
    await p.waitForSelector('#start:enabled')
    assert.equal(await p.locator('#drivers button').count(),8)
    await p.waitForTimeout(300)
    await p.screenshot({path:'out/k95-core.png'})
    const checkScreen=async(page,selector)=>page.waitForFunction(selector=>{
      const c=document.querySelector(selector)
      if(!c||!c.width||!c.height)return false
      const rgba=c.getContext('2d').getImageData(0,0,c.width,c.height).data
      return new Set(new Uint32Array(rgba.buffer)).size>5
    },selector,{timeout:6000})
    for(const [mode,count,pair] of [['cup',4,false],['trial',20,false],['race',20,true],['arena',4,true],['cup',4,true]]){
      await p.selectOption('#mode',mode)
      if(mode==='cup'&&pair)await p.selectOption('#human','2')
      assert.equal(await p.locator('#track option').count(),count)
      if(pair)await p.locator('#drivers button').nth(3).click()
      const popup=pair?c.waitForEvent('page',{timeout:5000}):null
      await p.click('#start')
      const q=await popup
      await checkScreen(p,'#screen')
      if(q){
        await checkScreen(q,'#screen')
        assert.notEqual(await q.innerText('#status'),await p.innerText('#status'))
        if(mode==='arena'){
          // The 2P slot uses transparency, black, cyan and white only.
          await q.waitForFunction(()=>{
            const hud=document.getElementById('hud').getContext('2d')
            const badge=new Uint32Array(hud.getImageData(216,7,16,14).data.buffer)
            return badge.includes(0xff000000)&&badge.some(v=>v!==0xff000000&&v>>>24===255)
          },null,{polling:100,timeout:3000})
          await q.screenshot({path:'out/k95-battle2.png'})
        }
        if(mode==='arena')assert.match(await q.innerText('#status'),/3 Ballons/)
      }
      if(mode==='cup'&&!pair){
        await checkScreen(p,'#hud')
        await p.keyboard.press('Escape')
        assert.equal(await p.innerText('#pause'),'Weiter')
        await p.keyboard.press('Escape')
        await p.waitForTimeout(5100)
        await p.keyboard.down('ArrowUp')
        await p.waitForTimeout(2200)
        await p.keyboard.up('ArrowUp')
        await p.screenshot({path:'out/k95-play.png'})
      }
      console.log(mode,await p.innerText('#status'),q?await q.innerText('#status'):'')
      await p.click('#exit')
      await p.waitForSelector('#setup')
      if(q)assert.ok(q.isClosed())
      assert.deepEqual(errors,[])
    }
  }finally{await browser.close();if(errors.length)console.error(errors)}
})()
