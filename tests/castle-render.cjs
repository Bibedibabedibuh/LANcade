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
 const pictures=selector=>a.locator(selector).evaluateAll(icons=>icons.map(icon=>{
  const style=getComputedStyle(icon)
  return style.backgroundImage+' '+style.backgroundPosition
 }))
 await roster.locator('.nativeFace').first().waitFor()
 const book=a.locator('#symbolHost')
 await a.locator('#editSymbols').click()
 assert.equal(await book.locator('[data-slot]').count(),127)
 await book.locator('#group').selectOption('crests')
 assert.equal(await book.locator('[data-slot] .crests').count(),39)
 await book.locator('#group').selectOption('Auren')
 assert.equal(await book.locator('[data-slot] .crests').count(),5)
 await book.locator('#group').selectOption('')
 assert.match((await pictures('#roster .nativeFace'))[0],/portrait[.]png/)
 assert.match((await pictures('#roster .nativeFace'))[3],/warrior[.]png/)
 await a.locator('#symbolEditor').screenshot({path:'shots/castle-symbol-editor.png'})
 const shield=book.locator('[data-slot="1043"]')
 await shield.click()
 assert.equal(await book.locator('[data-pick]').count(),225)
 await book.locator('#pool').selectOption('crests')
 assert.equal(await book.locator('[data-pick]').count(),40)
 await book.locator('#pool').selectOption('free')
 assert.equal(await book.locator('[data-pick]').count(),98)
 await book.locator('[data-pick="0"]').click()
 await book.locator('#apply').click()
 assert.match(await shield.innerText(),/P000/)
 await book.locator('#transfer').click()
 assert.equal(await book.locator('#code').inputValue(),'CC1 1043=0')
 await book.locator('#code').fill('CC1 1043=200 200=1043')
 await book.locator('#load').click()
 await book.locator('#done').click()
 assert.equal(await a.locator('#identity .ability.goods').count(),1)
 await a.locator('#editSymbols').click()
 await book.locator('[data-slot="200"]').click()
 await book.locator('[data-pick="200"]').click()
 assert.equal(await book.locator('#apply').innerText(),'Tauschen')
 await book.locator('#apply').click()
 await book.locator('#done').click()
 assert.equal(await a.locator('#identity .ability.goods').count(),0)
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
  for(let k=0;k<18;k++){
   const x=k%8*120+60,y=k>=16?545:Math.floor(k/8)*120+95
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
 assert.deepEqual(changes,Array(19).fill(true))
 assert.ok(dots<4,'Raster im Burgfundament · '+dots)
 const sample=await roster.evaluate(async()=>{
  const {mapFor}=await import('./rules.js')
  const {tileLayer}=await import('./tiles.js')
  const {landmark}=await import('./landmarks.js')
  const {missile,impactFlash}=await import('./motion.js')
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
  landmark(c,'shrine',380,309,84)
  for(const [x,k] of [[150,9],[610,12]]){
   supportAura(c,{x,y:300,k,id:k,level:1},700,false)
   structure(c,art.structures,0,k,x,300,72,false,false,'#3399ff')
  }
  const {ruinTile,smoulder}=await import('./ruins.js')
  c.drawImage(ruinTile(0,3,'#63bdff'),529,387,188,188)
  smoulder(c,{x:623,y:521},680)
  stronghold(c,0,2,146,481,188)
  fortFire(c,{x:146,y:521},420,3000,350)
  for(const [i,type] of ['arrow','ice','lightning','bolt'].entries()){
   if(!impactFlash(c,type,283+i*64,478,.52))throw Error('Treffer fehlt für '+type)
  }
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
 const layouts=a.locator('[data-key=layout]')
 assert.deepEqual(await layouts.locator('option').allTextContents(),['Felsenpass','Zwillingsklamm','Natternhain'])
 for(const [id,title,land] of [['9','Zwillingsklamm','1'],['10','Natternhain','0'],['8','Felsenpass','0']]){
  await layouts.selectOption(id)
  await a.locator('#enlarge[aria-label="'+title+' vergrößern"]').waitFor()
  assert.equal(await a.locator('[data-key=land]').inputValue(),land)
  await host.screenshot({path:'shots/castle-'+title+'-setup.png'})
  await a.locator('#enlarge').click()
  assert.equal(await a.locator('#mapName').textContent(),title)
  await a.locator('#largeMap').screenshot({path:'shots/castle-'+title+'.png'})
  await a.locator('#closeMap').click()
  if(id==='8')break
  await readyAll(browser)
  await a.locator('#start').click()
  await a.locator('#liveRank .mine').waitFor()
  await a.locator('[data-cmd="open help"]').click()
  await a.locator('#panel').filter({hasText:title}).waitFor()
  await host.keyboard.press('Escape')
  const miniMap=a.locator('#mini'),bounds=await miniMap.boundingBox()
  await miniMap.click({position:{x:bounds.width*(id==='9'?5:26)/52,y:bounds.height*(id==='9'?57:33)/112}})
  await host.waitForTimeout(300)
  await host.screenshot({path:'shots/castle-'+title+'-Bruecke.png'})
  await a.locator('[data-cmd="open reset"]').click()
  await a.locator('[data-cmd=finish]').click()
  await a.locator('#result .lc-kicker').filter({hasText:'Castle Carnage · '+title}).waitFor()
  await a.locator('#again').click()
  await a.locator('#rules').click()
 }
 await a.locator('#enlarge').click()
 assert.equal(await a.locator('#mapName').textContent(),'Felsenpass')
 await a.locator('#galleryToggle').click()
 const choices=a.locator('#spriteChoice')
 assert.equal(await choices.locator('option').count(),80)
 assert.equal(await choices.locator('option[value="gnoll"]').textContent(),'Gegnertyp · Gnoll · Risszahn')
 assert.ok(!(await choices.textContent()).includes('undefined'))
 const drawn=()=>a.locator('#spriteFrame').evaluate(el=>el.getContext('2d').getImageData(0,0,256,256).data.some(v=>v))
 await a.locator('#spriteIndex').fill('74')
 for(let i=0;i<60&&!await drawn();i++)await host.waitForTimeout(30)
 assert.ok(await drawn())
 await a.locator('#mapPreview').screenshot({path:'shots/castle-gallery.png'})
 await choices.selectOption('orc-transp')
 await a.locator('#spritePrev').click()
 assert.equal(await a.locator('#spriteCount').textContent(),'15 / 15')
 await a.locator('#spriteNext').click()
 assert.equal(await a.locator('#spriteIndex').inputValue(),'1')
 await choices.selectOption('portrait-l_port')
 assert.equal(await a.locator('#spriteCount').textContent(),'1 / 196')
 await choices.selectOption('symbols')
 const cells=a.locator('#symbolGrid button')
 assert.equal(await cells.count(),24)
 await cells.filter({hasText:'#1041'}).click()
 assert.match(await a.locator('#symbolCaption').textContent(),/Angriffsaura.*Kriegsbanner/)
 assert.equal(await cells.locator('.crests').count(),5)
 assert.ok(await drawn())
 await cells.filter({hasText:'#1115'}).click()
 assert.equal(await a.locator('#symbolGrid [aria-pressed=true]').textContent(),'#1115')
 assert.match(await a.locator('#symbolCaption').textContent(),/^#1115 · .*Pionier · Überladung · ab Rang 6/)
 for(let i=0;i<60&&!await drawn();i++)await host.waitForTimeout(30)
 assert.ok(await drawn())
 await a.locator('#mapPreview').screenshot({path:'shots/castle-symbolbibliothek.png'})
 await a.locator('#spriteNext').click()
 assert.equal(await a.locator('#symbolGrid [aria-pressed=true]').textContent(),'#1116')
 await choices.selectOption('human-knight')
 assert.ok(await a.locator('#symbolGrid').isHidden())
 await a.locator('#galleryToggle').click()
 assert.ok(await a.locator('#largeMap').isVisible())
 await a.locator('#closeMap').click()
 const waves=a.locator('[data-key=waves]')
 await waves.selectOption({label:'Endlos'})
 await a.locator('[data-key=finale]:disabled').waitFor()
 await waves.selectOption('30')
 await a.locator('[data-key=finale]:enabled').waitFor()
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
 await host.keyboard.press('b')
 await a.locator('#panel [data-cmd="expand 1"]:disabled').waitFor()
 assert.match(await a.locator('#panel').innerText(),/Vorposten/i)
 await host.keyboard.press('Escape')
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
    if(window.engineer)hero.k=8
    state.team.castle=4
    state.team.spellCD=4.2
    state.team.buildings.push({id:9998,k:16,owner:hero.id,x:hero.x-160,y:hero.y,level:1,paid:190,shot:0,time:0,mana:250})
    hero.cd[0]=2.4
    state.team.buildings.push({id:9999,k:13,owner:hero.id,x:hero.x+160,y:hero.y,level:1,paid:170,shot:0,time:0,
     study:{i:0,time:12,owner:hero.id},queue:[{i:1,time:30,owner:hero.id}]})
    Object.assign(hero,{gold:500,level:15,points:12,talents:3,skills:[3,2,1,2,2,1],hp:100+state.tick%40,bag:[0,1,2,3,4,5]})
    if(window.engineer)hero.skills=[3,3,6,2,2,1]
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
 assert.equal(await a.locator('#actions .levelBadge').innerText(),'4')
 const sector=a.locator('#actions [data-clock="0"]')
 assert.equal(await sector.innerText(),'')
 assert.equal(await a.locator('#actions .ultimate[data-cmd="cast 2"]').count(),1)
 assert.match(await a.locator('#actions .ultimate').getAttribute('data-tip'),/60 s/)
 assert.equal(await sector.evaluate(el=>getComputedStyle(el).getPropertyValue('--remaining')),String(2.4/5*360)+'deg')
 assert.match(await sector.evaluate(el=>getComputedStyle(el).backgroundImage),/conic-gradient/)
 await a.locator('#actions [data-cmd="open hero"]').click()
 for(const [cmd,modifiers] of [['attr 0',[]],['attr 1',['Shift']],['talent 0',[]]]){
  await a.locator('#panel [data-cmd="'+cmd+'"]').click({delay:320,modifiers})
 }
 assert.deepEqual(await a.locator('#world').evaluate(()=>window.allocations),[['attr',0,false],['attr',1,true],['talent',0,false]])
 assert.equal(await a.locator('.talents .skillKind').filter({hasText:'Passiv'}).count(),2)
 assert.equal(await a.locator('.talents .improved').count(),6)
 await a.locator('#panel').screenshot({path:'shots/castle-skills.png'})
 await a.locator('#world').evaluate(()=>window.engineer=true)
 await a.locator('.talents [data-cmd="talent 2"] .libraryIcon').waitFor()
 const talents=await pictures('.talents .ability')
 assert.equal(new Set(talents).size,6)
 for(const i of [1,2]){
  const [img]=await pictures('#actions [data-cmd="cast '+i+'"] .ability')
  assert.match(img,/symbols[.]png/)
  assert.deepEqual([img],await pictures('.talents [data-cmd="talent '+i+'"] .ability'))
 }
 await host.keyboard.press('Escape')
 await a.locator('#bag [data-cmd="open gear"]').click()
 await a.locator('[data-cmd="equip 0"] .libraryIcon').waitFor()
 const gear=await pictures('[data-cmd^="equip "] .ability')
 assert.equal(new Set(gear).size,9)
 await a.locator('#world').evaluate(()=>window.engineer=false)
 await host.keyboard.press('Escape')
 await a.locator('#top [data-cmd="open curse"]').click()
 await a.locator('#panel .spellWait').filter({hasText:'5 s'}).waitFor()
 assert.equal(await a.locator('#panel [data-cmd^="counter "]:disabled [data-clock="spell"]').count(),2)
 await a.locator('#panel').screenshot({path:'shots/castle-spellbringer.png'})
 await host.keyboard.press('Escape')
 await host.keyboard.press('Space')
 const world=a.locator('#world'),box=await world.boundingBox()
 await world.click({position:{x:box.width/2+125,y:box.height/2-14}})
 await a.locator('#actions [data-cmd=sell] .ability').waitFor()
 await a.locator('#actions [data-cmd="open service"]').click()
 await a.locator('#panel .studyQueue').waitFor()
 assert.match(await a.locator('#panel .studyQueue').innerText(),/Runenkunde/)
 assert.equal(await a.locator('.research button:enabled').count(),2)
 const research=await pictures('.research .ability')
 assert.equal(new Set(research).size,6)
 assert.match(research[3],/crests[.]png/)
 assert.deepEqual(await pictures('.studyQueue .ability'),[research[1]])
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
 // The heading is replaced on a HUD update. Read it inside the stable status element.
 const statusColor=()=>a.locator('#status').evaluate(el=>getComputedStyle(el.querySelector('h3')).color)
 const ownColor=await statusColor()
 await checkRank(ownColor)
 await a.locator('#liveRank .viewPlayer[aria-pressed=false]').first().click()
 await a.locator('#status[inert]').waitFor()
 const checkBorder=async()=>{
  const border=await watching.evaluate(el=>{
   const style=getComputedStyle(el,'::after')
   return [style.borderTopColor,style.borderTopWidth,style.pointerEvents]
  })
  assert.deepEqual(border,[await statusColor(),'4px','none'])
  const glow=await watching.evaluate(el=>{
   const style=getComputedStyle(el,'::before')
   const animation=el.getAnimations({subtree:true}).find(anim=>anim.animationName==='viewGlow')
   return {shadow:style.boxShadow,events:style.pointerEvents,opacity:animation?.effect.getKeyframes().map(f=>Number(f.opacity))}
  })
  assert.ok(glow.shadow.includes('inset')&&glow.shadow.includes(border[0]),glow.shadow)
  assert.equal(glow.events,'none')
  assert.ok(glow.opacity[0]<glow.opacity[1]&&glow.opacity[0]===glow.opacity[2])
  await checkRank(border[0])
  return border[0]
 }
 const firstColor=await checkBorder()
 await host.screenshot({path:'shots/castle-view.png'})
 const next='#liveRank .viewPlayer[data-cmd="view 2"]'
 await a.locator(next).click()
 await a.locator(next+'[aria-pressed=true]').waitFor()
 assert.notEqual(await checkBorder(),firstColor)
 await host.emulateMedia({reducedMotion:'reduce'})
 assert.equal(await watching.evaluate(el=>getComputedStyle(el,'::before').animationName),'none')
 await host.emulateMedia({reducedMotion:'no-preference'})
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
  const ctx=el.getContext('2d'),rect=ctx.strokeRect,line=ctx.lineTo
  ctx.lineTo=function(...args){
   if(this.strokeStyle==='#ffffff')el.camera=args
   return line.apply(this,args)
  }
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
 const rect=await mini.boundingBox()
 await mini.click({position:{x:rect.width/2,y:rect.height*42.5/112}})
 await host.waitForTimeout(200)
 await world.click({position:{x:box.width/2,y:box.height/2-12}})
 await a.locator('#hud[data-selection=shrine] #status .tower').waitFor()
 assert.match(await a.locator('#status').innerText(),/Heilungsschrein/)
 await host.mouse.move(24,22)
 await host.screenshot({path:'shots/castle-shrine.png'})
 // Capture one server frame and exercise the real renderer without changing the match.
 const preview=await world.evaluate(async()=>{
  const {Field}=await import('./field.js'),{defaults}=await import('./rules.js')
  const state=await new Promise(resolve=>{
   const parse=JSON.parse
   JSON.parse=function(...args){
    const packet=parse(...args)
    if(packet?.team?.heroes){JSON.parse=parse;resolve(structuredClone(packet))}
    return packet
   }
  })
  const canvas=document.createElement('canvas')
  canvas.style.cssText='position:fixed;left:-1200px;width:1040px;height:370px'
  document.body.append(canvas)
  const field=new Field(canvas,document.createElement('canvas'),defaults)
  const {x,y}=field.map.shrine,t=state.team,hero=t.heroes[0]
  field.center({x,y});field.zoom=1.6
  t.heroes=[-256,75,256].map((dx,slot)=>({...hero,id:slot?'ally'+slot:hero.id,slot,k:slot,
   name:[hero.name,'Magier','Hexenmeister'][slot],x:x+dx,y:y+30,hp:hero.max-50}))
  t.buildings=[9,12].map((k,i)=>({id:900+i,owner:hero.id,k,x:x+(i?340:-340),y,level:1,time:0}))
  field.update(state)
  const render=ms=>{
   field.draw(t.heroes[0],null,null,field.time+ms)
   return canvas.toDataURL().split(',')[1]
  }
  const sources=[...field.regeneration.values()]
  const shot=render(300)
  for(const a of t.heroes)a.y+=400
  field.update(state)
  const {reinforcements}=await import('./reinforcements.js')
  t.mobs=Object.entries(reinforcements).map(([skin,model],i)=>({
   id:300+i,skin:+skin,x:x+(i%6-2.5)*125,y:y-32+125*Math.floor(i/6),
   k:0,hp:100,max:100,boss:true,role:'grunt',trait:['Panzer','Eile','Regeneration'][i%3]
  }))
  t.buildings=[];t.fx=[];t.missiles=[]
  state.tick=200
  field.zoom=1.38
  field.update(state)
  const day=render(300)
  state.tick=1240
  field.update(state)
  const night=render(300)
  canvas.remove()
  return {sources,shot,after:field.regeneration.size,day,night}
 })
 assert.deepEqual(preview.sources,[{life:true,mana:false},{life:true,mana:false},{life:false,mana:true}])
 assert.equal(preview.after,0)
 assert.notEqual(preview.day,preview.night)
 for(const light of ['day','night'])require('node:fs').writeFileSync('shots/castle-'+light+'.png',Buffer.from(preview[light],'base64'))
 require('node:fs').writeFileSync('shots/castle-regeneration.png',Buffer.from(preview.shot,'base64'))
 await world.evaluate(()=>{
  const parse=JSON.parse
  JSON.parse=function(...args){
   const state=parse(...args)
   if(state?.team?.heroes){
    if(window.lost){
     state.team.hp=0
     state.team.castle=3
     state.winners=[]
    }else if(!window.resetResult)state.winners=[state.team.id]
   }
   return state
  }
 })
 await a.locator('#battleEnd[data-result=won]:visible').waitFor()
 await host.waitForTimeout(1250)
 await host.screenshot({path:'shots/castle-victory.png'})
 await world.evaluate(()=>window.resetResult=true)
 await host.waitForTimeout(350)
 await world.evaluate(()=>window.lost=true)
 await a.locator('#battleEnd[data-result=lost]:visible').waitFor()
 await host.waitForTimeout(1250)
 await host.screenshot({path:'shots/castle-defeat.png'})
 assert.deepEqual(errors,[])
 console.log('Castle Carnage Grafik und Kamera OK')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
