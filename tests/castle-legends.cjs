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
 const roster=a.locator('#roster button[data-cmd^="choose "]')
 assert.equal(await a.locator('#roster [data-cmd=randomHero]').count(),1)
 assert.equal(await roster.count(),9)
 const identities=new Set()
 for(const k of [1,2,3,4,5,6,7,8,0]){
  await roster.nth(k).click()
  await a.locator('#roster button[aria-pressed=true][data-cmd="choose '+k+'"]').waitFor()
  assert.equal(await a.locator('#identity .ability').count(),5)
  assert.equal(await a.locator('#identity .spells .ability').count(),3)
  identities.add(await a.locator('#identity .spells').innerText())
 }
 assert.equal(identities.size,9)
 await a.locator('#room-page-2').scrollIntoViewIfNeeded()
 await a.locator('#add').click()
 await a.locator('.room-tab').first().click()
 await readyAll(browser)

 await world.evaluate(async()=>{
  const {Field}=await import('./field.js'),focus=Field.prototype.focus
  Field.prototype.focus=function(p){focus.call(this,p);window.returnFlight=this.travel?.duration}
  const parse=JSON.parse
  JSON.parse=function(...args){
   const s=parse(...args)
   if(s?.team?.heroes&&s.view==null){
    const t=s.team,h=t.heroes[0]
    h.level=12;h.chests=[101];h.skills=[3,2,1,3,2]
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
 // Render independently so a missing sprite cannot be hidden by map pixels.
 const missing=await world.evaluate(async()=>{
  const {classFields,classStrike,classStatus}=await import('./hero-effects.js')
  const {drawShot}=await import('./air.js')
  const {ready}=await import('./art.js')
  await ready
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const c=canvas.getContext('2d',{willReadFrequently:true}),empty=[]
  const check=(name,draw)=>{
   c.clearRect(0,0,256,256);draw()
   if(!c.getImageData(0,0,256,256).data.some((v,i)=>i%4===3&&v))empty.push(name)
  }
  const hero={id:'a',x:96,y:140,bones:[],k:0}
  for(const shape of ['arc','cone','quake','crack','ice','roots','dash','sun','pierce','vine','chain','thread','shatter','growth','break','note']){
   check(shape,()=>classStrike(c,{...hero,shape,r:45,color:'#ffdb79',to:{x:181,y:128}},.4,true))
  }
  for(const kind of ['trap','poison','meteor','tree','gust','silence','fuse','shards','gun']){
   const f={...hero,kind,r:62,time:.5,d:{x:1,y:0},owner:hero.id}
   check(kind,()=>classFields(c,null,{heroes:[hero],fields:[f]},hero,null,500))
  }
  for(let k=0;k<9;k++)check('Meister '+k,()=>classStatus(c,{k,level:30},100,100))
  check('Klangscheibe',()=>drawShot(c,{p:{angle:1},head:{x:128,y:128,k:1},trail:[],color:'#ff92d2',kind:'disc'}))
  return empty
 })
 assert.deepEqual(missing,[])
 await tab.keyboard.press('F1')
 await a.locator('#actions [data-cmd="cast 2"]').waitFor()
 assert.equal(await a.locator('#actions [data-cmd^="cast "]').count(),3)
 await tab.keyboard.press('e')
 await a.locator('#panel .heroKit').waitFor()
 assert.equal(await a.locator('#panel .heroKit>div').count(),5)
 await tab.keyboard.press('Escape')
 await a.locator('.bagLock').first().waitFor()
 assert.equal(await a.locator('.bagLock').count(),2)
 for(const [key,n] of [['path',2],['prize',3],['rescue',4]]){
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
