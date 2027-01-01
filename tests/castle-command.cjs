const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const readyAll=require('./ready-all.cjs')
const exe=process.argv[2]&&require('node:path').resolve(process.argv[2])
const server=require('child_process').spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
let browser
;(async()=>{
 const url=await new Promise(ok=>server.stdout.on('data',d=>{const u=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];if(u)ok(u)}))
 browser=await chromium.launch({channel:'chrome',headless:true})
 const tab=await browser.newPage({viewport:{width:1440,height:900}})
 tab.setDefaultTimeout(7500)
 const errors=[]
 tab.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 await tab.addInitScript(()=>localStorage.setItem('castle.hud','split'))
 await tab.goto(url)
 await tab.click('#soloMode');await tab.click('[data-game=castle] .enter')
 const a=tab.frameLocator('iframe'),world=a.locator('#world')
 await a.locator('#roster button').first().waitFor()
 await a.locator('#room-page-2').scrollIntoViewIfNeeded()
 await a.locator('#add').click()
 await a.locator('.room-tab').first().click()
 await readyAll(browser)
 // Exercise the command column with a full mid-match HUD.
 await world.evaluate(()=>{
  const parse=JSON.parse
  JSON.parse=function(...args){
   const s=parse(...args)
   if(s?.team?.heroes){
    const t=s.team,h=t.heroes[0]
    Object.assign(h,{level:19,gold:786,skills:[4,3,1,2,2,1],hp:632,max:780,cap:240,mp:147,xp:132,points:3,bag:[0,1,5,7,null,null],paths:[0,0],chests:[33]})
    if(window.xpProbe!=null){
     h.combatTicks=window.xpProbe
     h.xpHalf=1
     if(window.xpProbe===-1)h.dead=12
     if(window.xpProbe===-2)h.level=30
    }
    Object.assign(t,{castle:3,hp:2470,stone:37,crystals:2,horde:19,kills:153})
    s.scores[0].hp=2470;s.scores[0].kills=153;s.scores[1].hp=2100;s.scores[1].kills=140
    s.wave=window.testWave||5;s.pause=0;s.waveLeft=32;s.tick+=410
    if(window.rain){
     t.fx.push({type:'boneRain',actor:77,x:832,y:2870,color:'#b5a2ff',r:46,action:'summon'})
     window.rain=false
    }
    t.bosses=[{skin:24,k:3,role:'mage',boss:true,id:77,crown:0,trait:'Regeneration',max:3000,hp:2455}]
    for(const [j,[k,x,y]] of [[17,608,2592],[16,1056,2592],[0,672,2784],[1,992,2784],[2,736,2848],[3,928,2848],[7,1056,2720],[13,608,2720]].entries()){
     t.buildings.push({id:900+j,k,owner:h.id,x,y,level:k<7||k===17?2:1,paid:20,shot:0,time:0,mana:250})
    }
    t.mobs=[...t.bosses,...Array.from({length:9},(_,j)=>({id:100+j,skin:24,k:3,role:'mage',max:420,hp:345}))].map((m,j)=>({...m,x:832+(j?j%2?25:-25:0),y:2870+Math.ceil(j/2)*45,path:0}))
   }
   if(s?.team?.heroes&&window.testWave===23){
    const t=s.team
    const [a,b,c,other]=t.mobs
    Object.assign(a,{raid:0,skin:7,k:0,role:'tank',crown:undefined,x:720,y:2660})
    Object.assign(b,{raid:1,skin:19,k:5,role:'mage',boss:true,call:25,x:920,y:2710})
    Object.assign(c,{raid:2,skin:8,k:1,role:'archer',boss:true,call:65,x:820,y:2520})
    Object.assign(other,{fury:true,x:755,y:2570})
    t.bosses=[a,b,c]
    for(const boss of t.bosses)boss.trait='Beschworen'
   }
   return s
  }
 })
 await a.locator('#start').click()
 await a.locator('#bossCards article').waitFor()
 await tab.keyboard.press('F1')
 await a.locator('#hud[data-selection=hero]').waitFor()
 await tab.waitForTimeout(1700)
 const fit=async()=>{
  const sizes=await world.evaluate(()=>{
   const box=k=>document.querySelector(k).getBoundingClientRect()
   const overflow=['#actions','#bag','#status','#bossCards'].map(k=>{
    const el=document.querySelector(k)
    return Math.max(el.scrollHeight-el.clientHeight,el.scrollWidth-el.clientWidth)
   })
   return [document.querySelector('#top').scrollWidth-innerWidth,box('#decisions').bottom-box('#view').bottom,Math.abs(box('#hud').right-box('#view').left),...overflow]
  })
  assert.ok(sizes.every(n=>n<2),JSON.stringify(sizes))
 }
 await a.locator('#match.sidebar #actions [data-cmd=move]').waitFor()
 await a.locator('#top [data-cmd=tempo]').click()
 assert.equal(await a.locator('#paceMenu button').count(),5)
 await a.locator('[data-cmd="tempo 4"]').click()
 await a.locator('#top [data-cmd=tempo]').filter({hasText:'4×'}).click()
 await a.locator('[data-cmd="tempo 1"]').click()
 await a.locator('#top [data-cmd=tempo]').filter({hasText:'1×'}).waitFor()
 await a.locator('#top [data-cmd="open help"]').click()
 assert.equal(await a.locator('[data-cmd^="layout "]').count(),0)
 await tab.keyboard.press('Escape')
 for(const [width,height,file] of [[1440,900,'left'],[1024,700,'left-medium'],[800,600,'left-small']]){
  await tab.setViewportSize({width,height})
  await tab.mouse.move(10,16)
  await tab.waitForTimeout(350)
  await world.evaluate(()=>window.xpProbe=0)
  await a.locator('#status .xpState.watching').filter({hasText:'Turmwache · 50 % EP'}).waitFor()
  await fit()
  await a.locator('#status .xpInfo .bar').filter({hasText:'132,5 /'}).waitFor()
  if(width===1440)await a.locator('#status').screenshot({path:'shots/castle-xp-passive.png'})
  await world.evaluate(()=>window.xpProbe=43)
  await a.locator('#status .xpState.fighting').filter({hasText:'Im Kampf · 100 % EP'}).waitFor()
  await fit()
  const meter=a.locator('#status .xpState.fighting')
  if(width===1440)await a.locator('#status').screenshot({path:'shots/castle-xp-active.png'})
  assert.equal(await meter.locator('span').textContent(),'5 s')
  assert.equal(await meter.evaluate(e=>Number(e.style.getPropertyValue('--remaining'))),43/80)
  assert.ok(await meter.evaluate(e=>e.scrollWidth<=e.clientWidth))
  assert.equal(await a.locator('#actions .ability').count(),9)
  await tab.locator('iframe').screenshot({path:'shots/castle-'+file+'.png'})
 }
 await tab.setViewportSize({width:1440,height:900})
 await a.locator('#status .xpInfo').hover()
 await a.locator('#lc-hint').filter({hasText:'Aus 12 EP werden 6'}).waitFor()
 await world.evaluate(()=>window.xpProbe=-1)
 await a.locator('#status .xpState.fallen').filter({hasText:'0 % EP'}).waitFor()
 await world.evaluate(()=>window.xpProbe=-2)
 await a.locator('#status .bar').filter({hasText:'Meister'}).waitFor()
 assert.equal(await a.locator('#status .xpState').count(),0)
 await world.evaluate(()=>window.xpProbe=null)
 await a.locator('#status .xpState').waitFor()
 assert.equal(await a.locator('#forecast .nextUnit').count(),3)
 await world.evaluate(()=>{window.testWave=3;window.rain=true})
 await a.locator('#forecast .nextUnit').filter({hasText:'Wyvern'}).hover()
 await a.locator('#lc-hint').filter({hasText:'Kanonen 0 %'}).waitFor()
 await tab.locator('iframe').screenshot({path:'shots/castle-forecast.png'})
 await a.locator('#top [data-cmd="open curse"]').click()
 for(const name of ['Knochenregen','Goldfluch','Runenzauber','Zeitspalte'])assert.match(await a.locator('#panel').innerText(),new RegExp(name))
 await a.locator('#panel .raidChoice summary').first().click()
 await a.locator('#panel [data-cmd^="raid 1 "]').first().click()
 await a.locator('#view[data-watching] #decisions').filter({hasText:'Glutvergelter'}).waitFor()
 await tab.keyboard.press('Escape')
 await a.locator('#view:not([data-watching])').waitFor()
 await world.evaluate(()=>window.testWave=4)
 await a.locator('#waveAlert').filter({hasText:'fliegende Einheiten'}).waitFor()
 await world.evaluate(()=>window.testWave=23)
 await a.locator('#waveAlert').filter({hasText:'Wachauge'}).waitFor()
 await a.locator('#bossCards').filter({hasText:'Komet in 3 s'}).waitFor()
 assert.doesNotMatch(await a.locator('#bossCards').textContent(),/undefined/)
 await tab.waitForTimeout(300)
 await tab.locator('iframe').screenshot({path:'shots/castle-spellbringer-bosses.png'})
 await tab.keyboard.press('b')
 await a.locator('[data-cmd="build 17"]').filter({hasText:'Steinbruch'}).waitFor()
 for(const [width,height] of [[1440,900],[1024,700],[800,600]]){
  await tab.setViewportSize({width,height})
  await tab.waitForTimeout(200)
  const [gap,extra]=await a.locator('#panel').evaluate(p=>[document.querySelector('#battleInfo').getBoundingClientRect().left-p.getBoundingClientRect().right,p.scrollWidth-p.clientWidth])
  assert.ok(gap>=0&&gap<=14&&extra<=1,JSON.stringify({gap,extra,width}))
 }
 assert.deepEqual(errors,[])
 console.log('Burgwache in drei Fenstergrößen, Ressourcen, Wellenvorschau, Flüche und Baukatalog geprüft')
})().catch(err=>{console.error(err);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
