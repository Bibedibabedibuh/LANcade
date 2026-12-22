const {chromium}=require('playwright')
const readyAll=require('./ready-all.cjs')
const {spawn}=require('node:child_process')
const assert=require('node:assert/strict')
const exe=process.argv[2]
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
let browser
async function run(){
 const url=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Start fehlgeschlagen')),18000)
  server.stdout.on('data',d=>{
   const u=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
   if(u){clearTimeout(timer);resolve(u)}
  })
 })
 browser=await chromium.launch({channel:'chrome',headless:true})
 const host=await browser.newPage({viewport:{width:1366,height:820}})
 const errors=[]
 host.on('pageerror',e=>errors.push(e.message))
 host.setDefaultTimeout(11000)
 await host.goto(url)
 await host.click('#soloMode')
 await host.click('[data-game=castle] .enter')
 const a=host.frameLocator('iframe')
 const roster=a.locator('#roster')
 await roster.locator('.nativeFace').first().waitFor()
 await roster.screenshot({path:'shots/castle-portraits.png'})
 const ratio=await roster.locator('.nativeFace').first().evaluate(el=>[el.offsetWidth/46,el.offsetHeight/38])
 assert.equal(ratio[0],ratio[1])
 assert.ok(Number.isInteger(ratio[0]))
 const {shot,changes,dots}=await roster.evaluate(async()=>{
  const {art,ready,structure,playerTile}=await import('./art.js')
  const {towerMotion,actorFrame}=await import('./motion.js')
  const {castShadow}=await import('./shadows.js')
  const {bossAura}=await import('./aura.js')
  const {debris,splatter}=await import('./gore.js')
  await ready
  const cv=document.createElement('canvas')
  cv.width=960;cv.height=600
  const c=cv.getContext('2d')
  c.imageSmoothingEnabled=false
  c.fillStyle='#426324';c.fillRect(0,0,960,600)
  const changes=[]
  const colors=['#63bdff','#ff5555','#69ef83','#ffcd57']
  for(let k=0;k<17;k++){
   const x=k%8*120+60,y=k===16?545:Math.floor(k/8)*120+95
   castShadow(c,art.structures,k*128,0,128,x,y-80,100)
   structure(c,art.structures,0,k,x,y,100,false,false,colors[k%4])
   const tiles=colors.slice(0,2).map(t=>playerTile(art.structures,k*128,0,128,128,t).toDataURL())
   changes.push(tiles[0]!==tiles[1])
  }
  for(let i=0;i<8;i++){
   const x=i*120+60
   towerMotion(c,art.structures,{x,y:327,k:1},100,{angle:i*Math.PI/4,attack:-Infinity},0,0,colors[i%4])
   bossAura(c,x,418,55,200*i,false)
   actorFrame(c,art.actors,6,0,0,x,418,55)
   actorFrame(c,art.actors,7,0,0,x,476,44,colors[i%4])
   const f={x,y:565,r:.85}
   splatter(c,f,i*120);debris(c,f,i/5)
  }
  const pixels=x=>c.getImageData(x,389,110,56).data
  const first=pixels(5),second=pixels(125)
  changes.push(first.some((v,i)=>v!==second[i]))
  const soil=art.forts.getContext('2d').getImageData(25,89,6,12).data
  let dots=0
  for(let i=0;i<soil.length;i+=4)if(!soil[i]&&!soil[i+1]&&!soil[i+2]&&soil[i+3])dots++
  return {changes,dots,shot:cv.toDataURL().split(',')[1]}
 })
 require('node:fs').writeFileSync('shots/castle-render.png',Buffer.from(shot,'base64'))
 assert.deepEqual(changes,Array(18).fill(true))
 assert.ok(dots<4,'Raster im Burgfundament · '+dots)
 const sample=await roster.evaluate(async()=>{
  const {mapFor}=await import('./rules.js')
  const {tileLayer}=await import('./tiles.js')
  const {landmark}=await import('./landmarks.js')
  const {missile}=await import('./motion.js')
  const {projectiles}=await import('./projectiles.js')
  const {stronghold,structure,art}=await import('./art.js')
  const {fortFire}=await import('./feedback.js')
  const {rangeMark,supportAura}=await import('./indicators.js')
  const map=mapFor(8,0),layer=tileLayer(map,0)
  const cv=document.createElement('canvas'),c=cv.getContext('2d')
  cv.width=760;cv.height=600;c.imageSmoothingEnabled=false
  for(const [top,y,height] of [[1690,0,146],[1180,146,238],[2630,384,216]]){
   c.save();c.beginPath();c.rect(0,y,760,height);c.clip();c.translate(-452,y-top)
   layer.draw(c,452,top,760,height);c.restore()
  }
  rangeMark(c,380,326,146,'jade')
  landmark(c,'shrine',380,309,98)
  for(const [x,k] of [[150,9],[610,12]]){
   supportAura(c,{x,y:300,k,id:k,level:1},700,false)
   structure(c,art.structures,0,k,x,300,72,false,false,'#3399ff')
  }
  landmark(c,'ruin',623,481,192)
  stronghold(c,0,2,146,481,188)
  fortFire(c,{x:146,y:521},420,3000,350)
  let x=32
  for(const projectile of Object.keys(projectiles)){
   missile(c,{x,y:182,sprite:projectiles[projectile].sprite,angle:.5,u:.4},projectile)
   x+=54
  }
  return cv.toDataURL().split(',')[1]
 })
 require('node:fs').writeFileSync('shots/castle-landmarks.png',Buffer.from(sample,'base64'))
 const nickname='Nebelritter'
 await a.locator('#nickProfile').click()
 await host.fill('#nick',nickname)
 await host.click('#saveName')
 await a.locator('#nickProfile').filter({hasText:nickname}).waitFor()
 await host.click('#gameKeys')
 await host.click('#keyRows [data-action="KeyF"] [data-slot="0"]')
 await host.keyboard.press('j')
 await host.click('#keyDone')
 await a.locator('#identity .spells em').filter({hasText:'J'}).waitFor()
 assert.equal(await host.evaluate(()=>PARTY.keys.action('castle','KeyJ')),'KeyF')
 await a.locator('#players').click()
 await a.locator('#add').click()
 await a.locator('#add').click()
 await a.locator('#rules').click()
 assert.equal(await a.locator('[data-key=layout], [data-cmd=pass]').count(),0)
 await a.locator('#enlarge').click()
 assert.equal(await a.locator('#mapName').textContent(),'Felsenpass')
 await a.locator('#closeMap').click()
 await a.locator('[data-key=finale]').selectOption('1')
 await readyAll(browser)
 await a.locator('#start').click()
 const ownRank=a.locator('#liveRank .mine')
 await ownRank.waitFor()
 assert.ok((await ownRank.innerText()).includes(nickname))
 assert.equal(await ownRank.locator('button').getAttribute('aria-label'),'Ansicht von '+nickname)
 await host.keyboard.press('F1')
 await a.locator('#actions .ability').first().waitFor()
 await host.screenshot({path:'shots/castle-pass.png'})
 // Simulate changing health and a bank of points on the client. The
 // server's own point validation is covered by the progression tests.
 await a.locator('#world').evaluate(()=>{
  const parse=JSON.parse,stringify=JSON.stringify
  window.allocations=[]
  window.restoreHud=()=>{JSON.parse=parse;JSON.stringify=stringify}
  JSON.parse=function(...args){
   const state=parse(...args)
   if(state?.team?.heroes){
    // A cached score frame may still contain the initial host placeholder.
    state.scores[0].players[0][0]='Host'
    const hero=state.team.heroes[0]
    state.team.castle=4
    state.team.buildings.push({id:9999,k:13,owner:hero.id,x:hero.x+160,y:hero.y,level:1,paid:170,shot:0,time:0,
     study:{i:0,time:12,owner:hero.id},queue:[{i:1,time:30,owner:hero.id}]})
    Object.assign(hero,{gold:500,level:13,points:12,talents:3,skills:[3,2,1,2,2,1],hp:100+state.tick%40,bag:[0,1,2,3,4,5]})
   }
   return state
  }
  JSON.stringify=function(obj,...rest){
   if(['attr','talent'].includes(obj?.type))window.allocations.push([obj.type,obj.i,obj.bulk])
   return stringify(obj,...rest)
  }
 })
 await a.locator('#status .buffs b').first().waitFor()
 assert.ok((await ownRank.innerText()).includes(nickname))
 await host.keyboard.press('Tab')
 assert.equal(await a.locator('#scoreTable .mine span').innerText(),nickname)
 await host.keyboard.press('Tab')
 await a.locator('#hud').screenshot({path:'shots/castle-hud.png'})
 await a.locator('#actions [data-cmd="open hero"]').click()
 for(const [cmd,modifiers] of [['attr 0',[]],['attr 1',['Shift']],['talent 0',[]]]){
  await a.locator('#panel [data-cmd="'+cmd+'"]').click({delay:320,modifiers})
 }
 assert.deepEqual(await a.locator('#world').evaluate(()=>window.allocations),[['attr',0,false],['attr',1,true],['talent',0,false]])
 assert.equal(await a.locator('.talents .skillKind').filter({hasText:'Passiv'}).count(),2)
 assert.equal(await a.locator('.talents .improved').count(),6)
 await a.locator('#panel').screenshot({path:'shots/castle-skills.png'})
 await host.keyboard.press('Escape')
 await host.keyboard.press('Space')
 const world=a.locator('#world'),box=await world.boundingBox()
 await world.click({position:{x:box.width/2+125,y:box.height/2-14}})
 await a.locator('#actions [data-cmd="open service"]').click()
 await a.locator('#panel .studyQueue').waitFor()
 assert.match(await a.locator('#panel .studyQueue').innerText(),/Runenkunde/)
 assert.equal(await a.locator('.research button:enabled').count(),2)
 assert.match(await a.locator('[data-cmd="research 2"]').innerText(),/Einreihen/)
 await a.locator('#panel').screenshot({path:'shots/castle-forge.png'})
 await a.locator('#world').evaluate(()=>window.restoreHud())
 await host.keyboard.press('Escape')
 const watching=a.locator('#view[data-watching]')
 let nameColors
 const checkRank=async color=>{
  assert.ok((await ownRank.innerText()).includes(nickname))
  const rows=await a.locator('#liveRank .viewPlayer').evaluateAll(buttons=>buttons.map(eye=>{
   const style=getComputedStyle(eye.parentElement)
   return {player:eye.dataset.cmd,nameColor:getComputedStyle(eye.nextElementSibling).color,
    active:eye.getAttribute('aria-pressed')==='true',color:getComputedStyle(eye).color,edge:style.boxShadow,fill:style.backgroundImage}
  }))
  const marked=rows.filter(row=>row.edge!=='none'&&row.fill!=='none')
  assert.equal(marked.length,1)
  assert.ok(marked[0].active&&marked[0].edge.includes(color),JSON.stringify({color,rows}))
  assert.equal(marked[0].color,color)
  assert.equal(marked[0].nameColor,color)
  const colors=Object.fromEntries(rows.map(row=>[row.player,row.nameColor]))
  assert.equal(new Set(Object.values(colors)).size,3)
  nameColors??=colors
  assert.deepEqual(colors,nameColors)
 }
 assert.equal(await watching.count(),0)
 await host.keyboard.press('F1')
 await a.locator('#hud[data-selection=hero]').waitFor()
 const ownColor=await a.locator('#status h3').evaluate(el=>getComputedStyle(el).color)
 await checkRank(ownColor)
 await a.locator('#liveRank .viewPlayer[aria-pressed=false]').first().click()
 await a.locator('#status[inert]').waitFor()
 const checkBorder=async()=>{
  const border=await watching.evaluate(el=>{
   const style=getComputedStyle(el,'::after')
   return [style.borderTopColor,style.borderTopWidth,style.pointerEvents]
  })
  assert.deepEqual(border,[await a.locator('#status h3').evaluate(el=>getComputedStyle(el).color),'4px','none'])
  await checkRank(border[0])
  return border[0]
 }
 const firstColor=await checkBorder()
 await host.screenshot({path:'shots/castle-view.png'})
 const next='#liveRank .viewPlayer[data-cmd="view 2"]'
 await a.locator(next).click()
 await a.locator(next+'[aria-pressed=true]').waitFor()
 assert.notEqual(await checkBorder(),firstColor)
 await host.keyboard.press('F1')
 await watching.waitFor({state:'detached'})
 await checkRank(ownColor)
 await a.locator('#liveRank .viewPlayer[aria-pressed=false]').first().click()
 await watching.waitFor()
 await a.locator('[data-cmd=pause]').click()
 await a.locator('#battlePause[open]').waitFor()
 await a.locator('#battlePause').screenshot({path:'shots/castle-pause.png'})
 await a.locator('#resumeBattle').click()
 await a.locator('#battlePause').waitFor({state:'hidden'})
 const mini=a.locator('#mini')
 await mini.evaluate(el=>{
  const ctx=el.getContext('2d'),rect=ctx.strokeRect
  ctx.strokeRect=function(...args){
   if(this.strokeStyle==='#ffffff')el.camera=args
   return rect.apply(this,args)
  }
 })
 const camera=()=>mini.evaluate(el=>el.camera)
 await host.waitForTimeout(300)
 const start=await camera()
 await mini.click({position:{x:14,y:16}})
 await host.waitForTimeout(600)
 const moved=await camera()
 assert.ok(Math.abs(start[1]-moved[1])>20)
 await host.keyboard.press('Space')
 await host.waitForTimeout(200)
 assert.ok(Math.abs((await camera())[1]-start[1])<10)
 await host.keyboard.press('F1')
 await a.locator('#status:not([inert])').waitFor()
 assert.deepEqual(errors,[])
 console.log('Castle Carnage Grafik und Kamera OK')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
