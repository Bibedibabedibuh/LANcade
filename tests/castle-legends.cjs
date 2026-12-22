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
 const errors=[]
 tab.on('pageerror',e=>errors.push(e.message))
 await tab.goto(url)
 await tab.click('#soloMode');await tab.click('[data-game=castle] .enter')
 const a=tab.frameLocator('iframe'),world=a.locator('#world')
 await a.locator('#roster button').first().waitFor()
 await a.locator('#players').click()
 await a.locator('#add').click()
 await a.locator('#rules').click()
 await readyAll(browser)

 await world.evaluate(async()=>{
  const {Field}=await import('./field.js'),focus=Field.prototype.focus
  Field.prototype.focus=function(p){focus.call(this,p);window.returnFlight=this.travel?.duration}
  const parse=JSON.parse
  JSON.parse=function(...args){
   const s=parse(...args)
   if(s?.team?.heroes&&s.view==null){
    const t=s.team,h=t.heroes[0]
    h.level=12;h.chests=[101];h.skills=[4,2,0,2,1,1]
    t.hp=495;t.castle=3;s.scores[0].hp=495;s.wave=5;s.pause=0;s.waveLeft=35;s.tick+=400
    t.bosses=[{skin:24,k:3,role:'mage',boss:true,id:77,crown:0,trait:'Regeneration',max:3000,hp:2455}]
    t.drops=[{x:h.x+50,y:h.y+30,item:0,until:1990},{x:h.x-50,y:h.y+30,gold:75,until:1990}]
    if(window.dead){h.dead=8;h.hp=0}
    if(window.fallen){t.hp=0;s.scores[0].hp=0;t.bosses=[]}
   }
   return s
  }
 })
 await a.locator('#start').click()
 const boss=a.locator('#bossCards article')
 await boss.waitFor()
 assert.match(await boss.innerText(),/Knochenkönig/)
 await tab.keyboard.press('F1')
 await a.locator('.bagLock').first().waitFor()
 assert.equal(await a.locator('.bagLock').count(),3)
 for(const [key,n] of [['path',3],['prize',3],['rescue',4]]){
  await a.locator('#decisions [data-cmd="open '+key+'"]').click()
  assert.equal(await a.locator('#panel .rewardChoices button').count(),n)
  await tab.screenshot({path:'shots/castle-choice-'+key+'.png'})
  await a.locator('#panel [data-cmd=close]').click()
 }
 await world.evaluate(()=>window.dead=true)
 await a.locator('#decisions [data-cmd="open prize"]:disabled').waitFor()
 await world.evaluate(()=>window.dead=false)
 await a.locator('#decisions [data-cmd="open prize"]:enabled').waitFor()
 assert.equal(await world.evaluate(()=>window.returnFlight),.52)
 await world.evaluate(()=>window.fallen=true)
 await boss.waitFor({state:'hidden'})
 assert.ok(await a.locator('#actions').evaluate(el=>el.inert))
 await a.locator('#decisions [data-cmd^="view "]').click()
 await a.locator('#liveRank [data-cmd="view 1"][aria-pressed=true]').waitFor()
 await a.locator('#decisions [data-cmd="look battle"]').click()
 assert.ok(await a.locator('#actions').evaluate(el=>el.inert))
 assert.deepEqual(errors,[])
 console.log('Bosskarte, drei Dialoge, Inventar und Beobachter geprüft')
})().catch(err=>{console.error(err);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
