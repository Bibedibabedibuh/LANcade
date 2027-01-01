const {chromium}=require('playwright')
const readyAll=require('./ready-all.cjs')
const {spawn}=require('node:child_process')
const assert=require('node:assert/strict')
const exe=process.argv[2]&&!process.argv[2].startsWith('--')&&require('node:path').resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const url=new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>reject(Error('Start fehlgeschlagen')),18000)
 server.stderr.on('data',d=>console.log(String(d)))
 server.stdout.on('data',d=>{
  const u=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
  if(u){clearTimeout(timer);resolve(u)}
 })
})
let browser,host,state
const errors=[]
async function monitorVoices(frame){
 await frame.locator('#world').evaluate(async()=>{
  const {voiceFor}=await import('./voices.js')
  const clips=new Map(),decoded=new WeakMap()
  for(const k of [0,1,6])for(const [action,pool] of Object.entries(voiceFor(k))){
   for(const clip of pool)clips.set(clip,({0:'knight',1:'wizard',6:'storm'}[k])+' '+action)
  }
  window.calls=[];window.samples=[]
  const ids=new WeakMap(),bytes=Response.prototype.arrayBuffer
  Response.prototype.arrayBuffer=async function(){
   const data=await bytes.call(this)
   if(this.url.endsWith('.wav'))ids.set(data,this.url.split('/').pop().slice(0,-4))
   return data
  }
  const decode=AudioContext.prototype.decodeAudioData,start=AudioBufferSourceNode.prototype.start
  AudioContext.prototype.decodeAudioData=async function(data){
   const cue=ids.get(data)
   const buffer=await decode.call(this,data)
   if(cue&&buffer.getChannelData(0).some(x=>Math.abs(x)>.01))decoded.set(buffer,cue)
   return buffer
  }
  AudioBufferSourceNode.prototype.start=function(...args){
   const id=decoded.get(this.buffer)
   if(id)window.samples.push(id)
   if(clips.has(id))window.calls.push(clips.get(id))
   return start.apply(this,args)
  }
 })
}
// Use the last frame shown to the player. Server ticks can be ahead of the
// interpolated pose and a tilted mesh projects even flat roads non-linearly.
async function observeCamera(world){
 await world.evaluate(async el=>{
  const {Field}=await import('./field.js'),draw=Field.prototype.draw
  Field.prototype.draw=function(...args){
   const result=draw.apply(this,args)
   if(this.canvas===el)el.testView=this
   return result
  }
 })
}
async function screenPoint(world,point,offset=0){
 return world.evaluate((el,{point,offset})=>{
  const f=el.testView,p=point.id==null?point:f.poses.get(point.id)??point
  const {x,y}=f.depth?f.depth.project(p.x,p.y):{x:(p.x-f.left)*f.scale,y:(p.y-f.top)*f.scale}
  return {x,y:y+offset}
 },{point,offset})
}
async function checkHeroPanel(frame){
 await frame.locator('#panel .heroKit').waitFor()
 assert.equal(await frame.locator('#panel .heroKit>div').count(),5)
 assert.equal(await frame.locator('#panel .heroKit small').filter({hasText:'Passiv'}).count(),2)
}
async function controls(a,b,snap){
 const settings=a.locator('#settings select,#advancedSettings select')
 assert.equal(await settings.count(),15)
 assert.equal(await a.locator('#identity .ability').count(),5)
 for(const select of await settings.all()){
  if(await select.isHidden())await a.locator('.room-tab').nth(1).click()
  await select.hover({position:{x:12,y:12}})
  await a.locator('#lc-hint:popover-open').filter({hasText:await select.evaluate(el=>el.selectedOptions[0]?.dataset.tip||el.dataset.tip||el.closest('label').dataset.tip)}).waitFor()
 }
 await a.locator('.room-tab').nth(0).click()
 await snap('tooltip')
 await a.locator('#room-page-help #guide .room-option-help dt').first().waitFor({state:'attached'})
 await a.locator('[data-key=layout]').focus()
 await host.keyboard.press('Shift+Tab')
 await a.locator('[data-key=mode][aria-describedby=lc-hint]').waitFor()
 await b.locator('#settings label').first().hover()
 await b.locator('#lc-hint:popover-open').waitFor()
 await a.locator('[data-key=mode]').selectOption('2')
 await b.locator('#room-page-2').scrollIntoViewIfNeeded()
 await a.locator('#room-page-2').scrollIntoViewIfNeeded()
 await a.locator('#add').click()
 const bot=a.locator('[data-bot]')
 await bot.waitFor()
 assert.equal(await bot.inputValue(),'1')
 assert.deepEqual(await bot.locator('option').allTextContents(),['Leicht','Mittel','Schwer'])
 for(const level of ['0','2']){
  await bot.selectOption(level)
  await b.locator('[data-bot]:disabled option:checked[value="'+level+'"]').waitFor({state:'attached'})
 }
 await snap('ki')
 await a.locator('[data-cmd^="remove "]').click()
 await bot.waitFor({state:'detached'})
 await a.locator('.room-tab').first().click()
 await b.locator('.room-tab').first().click()
 await a.locator('[data-key=mode]').selectOption('0')
 await a.locator('[data-key=wait]').selectOption('5')
 await a.locator('.room-tab').nth(1).click()
 await a.locator('[data-key=gold]').selectOption('300')
 await a.locator('.room-tab').nth(0).click()
 await a.locator('[data-key=difficulty]').selectOption('0')
 await a.locator('.room-tab').nth(1).click()
 await a.locator('[data-key=fog]').selectOption('1')
 assert.ok(await b.locator('[data-key=fog]').isDisabled())
 await b.locator('[data-key=fog] option:checked[value="1"]').waitFor({state:'attached'})
 await readyAll(browser)
 await a.locator('#start').click()
 await a.locator('#hud[data-selection=none]').waitFor()
 assert.ok(state.team.vision)
 for(const client of [a,b]){
  await client.locator('[data-cmd="open help"]').click()
  await client.locator('#panel').filter({hasText:'Kriegsnebel · An'}).waitFor()
  assert.equal(await client.locator('[data-cmd^="fog "]').count(),0)
  await client.locator('#panel [data-cmd=close]').click()
 }
 await snap('nebel-an')
 await a.locator('#liveRank .mine').waitFor()
 assert.equal(await a.locator('#liveRank div').count(),3)
 assert.equal(await a.locator('#liveRank b').innerText(),state.team.hp.toLocaleString('de-DE'))
 assert.ok(await a.locator('#liveRank header').evaluate(el=>el.offsetHeight<40))
 assert.ok(await a.locator('#liveRank').evaluate(async el=>{
  const faces=await document.fonts.load('700 15px Grenze','ÄÖÜäöüß')
  return faces.length>0&&getComputedStyle(el).fontFamily.includes('Grenze')
 }))
 await host.keyboard.press('Tab')
 await a.locator('#scoreTable tbody tr').first().waitFor()
 assert.equal(await a.locator('#scoreTable tbody tr').count(),2)
 assert.equal(await a.locator('#scoreTable th[scope=rowgroup]').getAttribute('rowspan'),'2')
 assert.equal(await a.locator('#scoreTable .mine').count(),1)
 assert.ok(await a.locator('#scoreScroll').evaluate(el=>el.scrollWidth===el.clientWidth))
 await snap('bilanz')
 await host.keyboard.press('Tab')
 await a.locator('#panel').waitFor({state:'hidden'})
 await host.keyboard.press('b')
 assert.equal(await a.locator('#panel').isVisible(),false)
 const area=a.locator('#world'),rect=await area.boundingBox()
 await area.click()
 await a.locator('#hud[data-selection=castle]').waitFor()
 await snap('schloss')
 await area.click({button:'right',position:{x:120,y:170}})
 await host.waitForTimeout(170)
 assert.equal(state.team.heroes[0].goal,null)
 const me=state.team.heroes[0]
 const point=await screenPoint(area,me,-4)
 const hx=rect.x+point.x,hy=rect.y+point.y
 const drawBox=async sign=>{
  await host.mouse.move(hx-sign*80,hy-15-sign*62)
  await host.mouse.down()
  await host.mouse.move(hx+sign*80,hy-15+sign*62,{steps:5})
 }
 await drawBox(1)
 await host.keyboard.press('Escape')
 await host.mouse.up()
 await a.locator('#hud[data-selection=castle]').waitFor()
 await drawBox(-1)
 await snap('auswahlrechteck')
 assert.equal(await a.locator('#hud').getAttribute('data-selection'),'castle')
 await host.mouse.up()
 await a.locator('#hud[data-selection=hero]').waitFor()
 await host.waitForFunction(()=>window.frames[0].calls.length)
 assert.deepEqual(await area.evaluate(()=>window.calls),['knight select'])
 await host.mouse.move(rect.x+90,rect.y+100)
 await host.mouse.down()
 await host.mouse.move(rect.x+260,rect.y+220,{steps:4})
 await host.mouse.up()
 await a.locator('#hud[data-selection=none]').waitFor()
 await area.click({position:await screenPoint(area,me,-4)})
 await a.locator('#hud[data-selection=hero]').waitFor()
 await host.waitForFunction(()=>window.frames[0].calls.length)
 assert.deepEqual(await area.evaluate(()=>window.calls),['knight select'])
 assert.deepEqual(await b.locator('#world').evaluate(()=>window.calls),[])
 await area.hover({position:{x:125,y:170}})
 assert.equal(await area.getAttribute('data-cursor'),'move')
 await a.locator('#actions .ability').first().waitFor()
 assert.equal(await a.locator('#actions .ability').count(),9)
 const actions=a.locator('#actions')
 assert.deepEqual(await actions.locator('button').evaluateAll(nodes=>nodes.map(el=>el.dataset.cmd)),
  ['move','stop','attack','open build','hold','open hero','cast 0','cast 1','cast 2'])
 await actions.locator('[data-cmd=move]').click()
 await a.locator('#hint').filter({hasText:'Laufziel'}).waitFor()
 await actions.click({button:'right'})
 assert.doesNotMatch(await a.locator('#hint').innerText(),/Laufziel/)
 await actions.locator('[data-cmd=hold]').click()
 await actions.locator('[data-cmd=hold].on').waitFor()
 assert.equal(state.team.heroes[0].hold,true)
 // A terrain order through the hero cancels Hold (also covered by castle-input).
 await host.mouse.click(hx,hy,{button:'right'})
 await actions.locator('[data-cmd=hold].on').waitFor({state:'hidden'})
 assert.equal(state.team.heroes[0].hold,false)
 await actions.locator('[data-cmd=hold]').click()
 await actions.locator('[data-cmd=hold].on').waitFor()
 await actions.locator('[data-cmd=stop]').click()
 await actions.locator('[data-cmd=hold].on').waitFor({state:'hidden'})
 await a.locator('[data-cmd="open help"]').click()
 assert.equal(await a.locator('[data-cmd^="layout "]').count(),0)
 await a.locator('#match.sidebar #actions [data-cmd=move]').waitFor()
 await host.keyboard.press('Escape')
 await a.locator('[data-cmd="open hero"]').click()
 assert.equal(await a.locator('#panel .heroKit .ability').count(),5)
 assert.equal(await a.locator('#panel [data-cmd^="talent "]:disabled').count(),5)
 assert.equal(await a.locator('.heroStats b').count(),9)
 assert.equal(await a.locator('.heroKit small').filter({hasText:'Aktiv'}).count(),2)
 await snap('held')
 await host.keyboard.press('Escape')
 await b.locator('#top [data-cmd="open castle"]').click()
 await b.locator('#panel [data-cmd="expand 1"]:disabled').waitFor()
 const speed=async n=>{
  await a.locator('#top [data-cmd=tempo]').click()
  await a.locator('[data-cmd="tempo '+n+'"]').click()
  await a.locator('#top [data-cmd=tempo]').filter({hasText:n+'×'}).waitFor()
 }
 await speed(8)
 await b.locator('#panel [data-cmd="expand 1"]:enabled').waitFor({timeout:135000})
 await speed(1)
 await b.locator('#panel [data-cmd="expand 1"]:enabled').click()
 await a.locator('#top [data-clock="castle"]').waitFor({timeout:16000})
 await a.locator('[data-cmd="open build"]').click()
 await a.locator('[data-cmd="build 0"]').click({modifiers:['Shift']})
 const world=a.locator('#world'),box=await world.boundingBox()
 const plot=(x,y)=>screenPoint(world,{x,y})
 const first=await plot(672,2784)
 const x=box.x+first.x,y=box.y+first.y
 await world.evaluate(()=>window.samples=[])
 await world.click() // Burg bleibt gesperrt
 await a.locator('#hint').filter({hasText:'Burg und Wege freihalten'}).waitFor()
 await host.mouse.move(x,y)
 await host.mouse.wheel(0,-1000)
 await host.waitForTimeout(200)
 assert.equal(await world.evaluate(el=>el.testView.zoom),1.98)
 await world.click({position:await plot(672,2784)})
 await world.click({position:await plot(608,2784)})
 for(let i=0;i<30&&state.team.heroes[0].buildQueue.length+state.team.buildings.length<2;i++)await host.waitForTimeout(100)
 assert.equal(state.team.heroes[0].buildQueue.length+state.team.buildings.length,2)
 await snap('mehrfachbau')
 await host.waitForFunction(()=>window.frames[0].samples.filter(v=>v==='constrct').length===2,null,{timeout:16000})
 const towers=state.team.buildings
 assert.equal(towers.length,2)
 assert.deepEqual(towers.map(t=>[t.x,t.y]),[[672,2784],[608,2784]])
 assert.equal(towers[0].time,0)
 await host.waitForFunction(()=>window.frames[0].samples.includes('pswrkdon'))
 assert.ok(await world.evaluate(()=>window.samples.includes('thunk')&&window.samples.includes('peonatak')))
 await host.mouse.click(x,y,{button:'right'})
 assert.doesNotMatch(await a.locator('#hint').innerText(),/Mehrfachbau/)
 await host.mouse.wheel(0,1000)
 await host.waitForTimeout(200)
 await a.locator('[data-cmd="sound"]').click()
 const before=await world.evaluate(()=>window.samples.length)
 // An empty click keeps the hero selected. Select the castle explicitly
 // so the next F1 selects the hero without moving the camera.
 await world.click()
 await a.locator('#hud[data-selection=castle]').waitFor()
 await host.keyboard.press('F1')
 await host.waitForTimeout(140)
 assert.deepEqual(await world.evaluate(()=>window.calls),['knight select','knight move'])
 await host.keyboard.press('b')
 await a.locator('[data-cmd="build 0"]').click()
 await world.click({position:await plot(992,2784),modifiers:['Shift']})
 for(let i=0;i<30&&!state.team.heroes[0].buildQueue.length;i++)await host.waitForTimeout(100)
 assert.equal(state.team.heroes[0].buildQueue[0].x,992)
 assert.match(await a.locator('#hint').innerText(),/Bauplatz/)
 await host.keyboard.press('Escape')
 await a.locator('#hint').filter({hasText:'Unterwegs'}).waitFor()
 await a.locator('#hint').filter({hasText:'Bau läuft'}).waitFor()
 assert.equal(state.team.buildings[2].x,992)
 assert.equal(await world.evaluate(()=>window.samples.length),before)
 await a.locator('[data-cmd="sound"]').click()
 await world.click({position:await screenPoint(world,towers[0],-16)})
 await a.locator('#bag .upgradeInfo').filter({hasText:'Schaden 22 → 36'}).waitFor()
 assert.equal(await a.locator('[data-cmd="open priority"]').count(),0)
 await snap('turmausbau')
 const mask=await world.evaluate(async (el,s)=>{
  const {Fog}=await import('./fog.js')
  const fog=new Fog()
  fog.update(s.team.vision)
  const c=fog.canvas.getContext('2d')
  const alpha=(x,y)=>c.getImageData(x,y,1,1).data[3]
  const dest=document.createElement('canvas').getContext('2d')
  fog.draw(dest,1,1,0,true)
  const {x,y}=s.team.heroes[0]
  const before=[alpha(x/4,y/4),alpha(0,0)]
  fog.update({...s.team.vision,circles:[]})
  fog.draw(dest,1,1,400,true)
  return [...before,alpha(x/4,y/4)]
 },state)
 assert.deepEqual(mask,[0,255,255])
 await snap('kriegsnebel')
 const melee=await world.evaluate(async (el,s)=>{
  const {Field}=await import('./field.js'),{defaults}=await import('./rules.js'),{art}=await import('./art.js')
  const canvas=el.cloneNode()
  el.parentNode.append(canvas)
  const field=new Field(canvas,document.createElement('canvas'),defaults)
  const hero={...s.team.heroes[0],k:0,constructing:null},to={x:hero.x+56,y:hero.y}
  const c=field.ctx,draw=c.drawImage,frames=[]
  Object.assign(s.team,{heroes:[hero],mobs:[],buildings:[],pets:[],missiles:[],fx:[]})
  let frame
  const {playerTile}=await import('./art.js'),{heroColor}=await import('./rules.js')
  const rows=new Map(),base=hero.level>=6?48:0
  for(let p=5;p<=8;p++)for(let d=0;d<5;d++)
   rows.set(playerTile(art.actors,d*40,(base+p)*40,40,40,heroColor(hero),true),p)
  c.drawImage=function(...args){
   if(rows.has(args[0]))frame=rows.get(args[0])
   draw.call(this,...args)
  }
  for(let age=0;age<=3;age++){
   s.team.swings=age<3?[{actor:hero.id,to,ticks:3,age}]:[]
   if(age===3)s.team.fx=[{type:'contact',actor:hero.id,to,x:hero.x,y:hero.y,r:4}]
   field.update(s)
   // Compare the actual impact pixels against the same pose without contact.
   // The remaster paints material fragments directly, without a spark atlas.
   const now=field.time+50
   const sample=()=>{
    frame=null
    field.draw(hero,null,null,now)
    const x=Math.round((to.x-field.left)*field.scale),y=Math.round((to.y-field.top-8)*field.scale)
    return c.getImageData(x-18,y-18,36,36).data
   }
   const actual=sample(),pose=frame
   field.fx=field.fx.filter(f=>f.type!=='contact')
   const plain=sample()
   frames.push([pose,actual.some((v,i)=>Math.abs(v-plain[i])>35)])
  }
  field.dispose();canvas.remove()
  return frames
 },state)
 assert.deepEqual(melee,[[5,false],[6,false],[7,false],[8,true]])
 const flight=await world.evaluate(async (el,s)=>{
  const {Field}=await import('./field.js'),{defaults}=await import('./rules.js'),{art}=await import('./art.js')
  const canvas=el.cloneNode()
  el.parentNode.append(canvas)
  const field=new Field(canvas,document.createElement('canvas'),defaults)
  const hero=s.team.heroes[0],{x,y}=hero,to={x:x+180,y},c=field.ctx,draw=c.drawImage
  const shot={projectile:'arrow',x,y,to,windup:1,age:0,steps:2,height:25,endHeight:22}
  const arrows=[]
  c.drawImage=function(...args){
   if(args[0]===art.effects&&args[2]===0&&args[1]<5*144){
    const tr=c.getTransform()
    arrows.push(Math.round((tr.e/field.scale+field.left)-x))
   }
   draw.call(this,...args)
  }
  s.team.missiles=[shot]
  s.team.fx=[{...shot,type:'shot',actor:hero.id}]
  const counts=[]
  for(let age=0;age<=3;age++){
   if(age===3)s.team.missiles=[]
   shot.age=age
   field.update(s)
   field.draw(hero,null,null,field.time+50)
   counts.push(arrows.length)
   s.team.fx=[]
  }
  field.dispose();canvas.remove()
  return {counts,arrows}
 },state)
 assert.deepEqual(flight,{counts:[0,1,2,2],arrows:[45,135]})
 const fade=await world.evaluate(async (el,s)=>{
  const {Field}=await import('./field.js'),{defaults}=await import('./rules.js')
  const canvas=el.cloneNode()
  el.parentNode.append(canvas)
  const field=new Field(canvas,document.createElement('canvas'),defaults)
  s.team.fx=[{type:'blood',r:1,x:732,y:2508},{type:'level',r:70,x:632,y:2568,color:'gold'}]
  field.update(s)
  const opacity=[],c=field.ctx,draw=c.drawImage
  c.drawImage=function(...args){
   if(args[0].width===180&&args[0].height===128)opacity.push(c.globalAlpha)
   draw.call(this,...args)
  }
  for(const ms of [-2,10000,12500,15000])field.draw(s.team.heroes[0],null,null,field.time+ms)
  field.dispose();canvas.remove()
  return [opacity,field.stains.length]
 },state)
 assert.deepEqual(fade,[[1,1,.5],0])
 const overlap=await world.evaluate(async (el,s)=>{
  const {Field}=await import('./field.js'),{defaults}=await import('./rules.js')
  const canvas=el.cloneNode()
  el.parentNode.append(canvas)
  const field=new Field(canvas,document.createElement('canvas'),defaults)
  const {x,y}=field.map.end
  field.reduced={matches:true}
  const hero=s.team.heroes[0],c=field.ctx
  field.zoom=1.6
  const frame=ms=>{
   field.draw(hero,null,null,field.time+ms)
   const px=Math.round((x-field.left)*field.scale),py=Math.round((y-field.top)*field.scale)
   // Level one now has an open courtyard above its timber hall.
   // Sample only the opaque hall and tower instead of the visible ground.
   return c.getImageData(px-10,py-56,20,31).data
  }
  s.team.fx=[]
  field.update(s)
  const roof=frame(0)
  s.team.fx=[{type:'blood',r:2.3,x,y:y-70},{type:'blood',r:1.6,x:x+12,y:y-114}]
  field.update(s)
  // Measure colour change
  // on the central tower, including while debris is in flight.
  const delta=[240,570,1000].map(ms=>{
   const current=frame(ms)
   return roof.reduce((sum,v,i)=>sum+Math.abs(v-current[i]),0)/roof.length
  })
  const shot=canvas.toDataURL().split(',')[1]
  field.dispose();canvas.remove()
  return {delta,shot}
 },state)
 require('node:fs').writeFileSync('shots/castle-burg-ebenen.png',Buffer.from(overlap.shot,'base64'))
 assert.ok(overlap.delta.every(v=>v<2),'Farbabweichung am Burgturm '+overlap.delta)
 await a.locator('[data-cmd="open reset"]').click()
 await a.locator('[data-cmd=reset]').click()
 await a.locator('#roster').waitFor()
}
async function orders(a,snap){
 const area=a.locator('#world')
 await readyAll(browser)
 await a.locator('#start').click()
 await a.locator('#hud[data-selection=none]').waitFor()
 await host.keyboard.press('F1')
 const rect=await area.boundingBox()
 await host.keyboard.press('p')
 await a.locator('#hint').filter({hasText:'Patrouillenziel'}).waitFor()
 await area.click({position:{x:rect.width*.31,y:rect.height*.74}})
 await a.locator('#hint').filter({hasText:'Patrouille ·'}).waitFor()
 assert.ok(state.team.heroes[0].patrol)
 await host.keyboard.press('s')
 await a.locator('#bag [data-cmd=patrol]:not(.on)').waitFor()
 const ally=state.team.heroes[1]
 const pos=await screenPoint(area,ally,-4)
 await area.click({position:pos,button:'right'})
 await a.locator('#hint').filter({hasText:'Begleitschutz'}).waitFor()
 assert.equal(state.team.heroes[0].follow,ally.id)
 await host.keyboard.press('s')
 await area.click({position:{x:150,y:155}})
 await a.locator('#hud[data-selection=hero]').waitFor()
 await a.locator('#mini').click({position:{x:16,y:20},modifiers:['Alt']})
 await host.waitForTimeout(280)
 assert.equal(state.team.signals.length,1)
 await host.keyboard.press('g')
 await host.waitForTimeout(180)
 await snap('teamzeichen')
 await a.locator('#status [data-cmd=focus]').click()
 await host.waitForTimeout(140)
 await area.hover()
 // With the hero already selected, right-click passes through him.
 assert.equal(await area.getAttribute('data-cursor'),'move')
 await a.locator('#mini').click()
 await host.waitForTimeout(140)
 await host.keyboard.press('m')
 await a.locator('#hint').filter({hasText:'Laufziel'}).waitFor()
 await host.keyboard.press('Escape')
 await host.keyboard.press('b')
 await a.locator('#panel [data-cmd="expand 1"]:disabled').waitFor()
 assert.equal(await a.locator('#panel [data-cmd="build 0"]').count(),0)
 assert.equal(state.team.heroes[0].gold,460)
 await host.keyboard.press('Escape')
 await a.locator('[data-cmd="open reset"]').click()
 await a.locator('[data-cmd=reset]').click()
 await a.locator('#roster').waitFor()
}
async function expansion(a,b,snap){
 await a.locator('.room-tab').first().click()
 await a.locator('.room-tab').nth(1).click()
 await a.locator('[data-key=gate]').selectOption('1')
 await b.locator('.room-tab').first().click()
 assert.ok(await b.locator('[data-key=layout]').isDisabled())
 await b.locator('[data-key=gate] option:checked[value="1"]').waitFor({state:'attached'})
 await a.locator('.room-tab').nth(0).click()
 await a.locator('[data-key=mode]').selectOption('2')
 await a.locator('.room-tab').nth(1).click()
 await a.locator('[data-key=speed]').selectOption('300')
 await a.locator('.room-tab').nth(0).click()
 await a.locator('[data-key=wait]').selectOption('5')
 for(const name of ['Bardin','Pionier','Sturmrufer']){
  await a.getByRole('button',{name,exact:true}).click()
  await a.locator('#identity h3').filter({hasText:name}).waitFor()
  assert.equal(await a.locator('#identity .ability').count(),5)
 }
 await snap('pass')
 await readyAll(browser)
 await a.locator('#start').click()
 await a.locator('[data-cmd=hero]').click()
 await a.locator('[data-cmd="open gear"]').click()
 await a.locator('[data-cmd="build 15"]:disabled').waitFor()
 // Hold the real pointer over a countdown update. Replacing the whole top bar
 // during this interval used to lose both focus and the final click.
 const castleButton=a.locator('#top [data-cmd="open castle"]')
 await castleButton.focus()
 await castleButton.hover()
 await host.mouse.down()
 try{
  const time=await a.locator('#top .waveGroup').innerText()
  await host.waitForFunction(old=>window.frames[0].document.querySelector('#top .waveGroup').innerText!==old,time)
  assert.ok(await castleButton.evaluate(el=>document.activeElement===el),'Schloss verliert beim Taktwechsel den Fokus')
 }finally{await host.mouse.up()}
 await a.locator('#panel [data-cmd="expand 1"]:disabled').waitFor()
 await snap('ausbauplan')
 await a.locator('[data-cmd="open curse"]').click()
 await a.locator('[data-cmd="build 16"]:disabled').waitFor()
 await a.locator('[data-cmd="curse 2 2"]:disabled').waitFor()
 await snap('magie')
 await a.locator('[data-cmd="open reset"]').click()
 await a.locator('[data-cmd=reset]').click()
 await a.locator('#roster').waitFor()
}
// Sample the rendered canvas, including camera scaling, after a real mouse command.
async function markerVisible(world,target,attack,wait=false){
 return world.evaluate(async (el,{target,attack,wait})=>{
  const until=performance.now()+(wait?1000:0)
  // Sample the rendered seal at the interpolated unit, including its glow.
  // The halo and edge blending shift individual channels by a few levels.
  function visible(){
   const f=el.testView,p=target==null?null:f.poses.get(target)
   if(wait&&(f.marker?.status!=='accepted'||!!f.marker.attack!==attack||f.marker.target!==target))return false
   if(target!=null&&!p)return false
   const x=p?(p.x-f.left)*f.scale:el.width/2
   const y=p?(p.y-f.top-p.size*.33)*f.scale:el.height/2
   const pixels=el.getContext('2d').getImageData(x-44,y-44,88,88).data
   const [r,g,b]=attack?[239,72,58]:[88,255,56]
   let count=0
   for(let i=0;i<pixels.length;i+=4){
    if(Math.abs(pixels[i]-r)<=12&&Math.abs(pixels[i+1]-g)<=12&&Math.abs(pixels[i+2]-b)<=12)count++
   }
   return count>25
  }
  do{
   if(visible())return true
   if(wait)await new Promise(requestAnimationFrame)
  }while(performance.now()<until)
  return false
 },{target,attack,wait})
}
async function felsenpass(a,b,snap){
 await a.locator('.room-tab').first().click()
 await b.locator('.room-tab').first().click()
 await a.locator('.room-tab').nth(1).click()
 await a.locator('[data-key=boss]').selectOption('1')
 await a.locator('.room-tab').nth(0).click()
 const key='felsenpass',ratio=52/112
 assert.equal(await a.locator('[data-key=layout]').inputValue(),'8')
 await a.locator('#preview[data-route]').waitFor()
 await snap(key)
 await readyAll(browser)
 {
  await a.locator('#preview').click()
  await a.locator('#largeMap').waitFor()
  await snap('karte-gross')
  await a.locator('#closeMap').click()
 }
 await a.locator('#start').click()
 const mini=a.locator('#mini')
 await mini.waitFor()
 await a.locator('[data-cmd=hero]').click()
 await a.locator('#actions .ability').first().waitFor()
 await a.locator('#notice').filter({hasText:'Boss aus Nordwest'}).waitFor()
 // The pixel-coordinate checks below deliberately use an orthographic view.
 await a.locator('#top [data-cmd="open help"]').click()
 await a.locator('#panel [data-cmd=flat]').click()
 await host.keyboard.press('Escape')
 await host.waitForTimeout(620)
 const box=await mini.boundingBox()
 const frame=await a.locator('#mapBox').boundingBox()
 assert.ok(box.y>=frame.y&&box.y+box.height<=frame.y+frame.height,'Minikarte ragt über die Einfassung')
 assert.ok(Math.abs(box.width/box.height-ratio)<.035,JSON.stringify(box))
 await host.waitForTimeout(140)
 await snap(key+'-burg')
 await host.mouse.move(box.x+box.width*.8,box.y+box.height*.8)
 await host.mouse.down()
 // The extra forest now lets the camera scroll beyond the lane.
 const world=a.locator('#world')
 const halfWidth=await world.evaluate(el=>el.testView.w/(2*el.testView.map.W))
 await host.mouse.move(box.x+box.width*halfWidth,box.y+6,{steps:6})
 await host.mouse.up()
 assert.equal(state.team.heroes[0].goal,null)
 await host.waitForTimeout(150)
 await snap(key+'-portale')
 await world.click({button:'right'})
 {
  assert.ok(await markerVisible(world,null,false,true),'Grüne Zielmarkierung fehlt')
  await snap('laufziel')
 }
 await host.waitForTimeout(350)
 assert.ok(state.team.heroes[0].goal.y<500)
 {
  await host.waitForTimeout(220)
  assert.ok(!await markerVisible(world,null,false),'Laufziel bleibt sichtbar')
  await host.waitForFunction(()=>window.frames[0].calls.at(-1)==='storm move')
  const portal=await world.evaluate(el=>el.testView.map.paths[0][0])
  await world.click({position:await screenPoint(world,portal,-8)})
  await a.locator('#hud[data-selection=portal]').waitFor({timeout:1800})
  await host.keyboard.press('F1')
  await a.locator('#hud[data-selection=hero]').waitFor({timeout:1800})
  for(let i=0;i<120&&!state.team.mobs.length;i++)await host.waitForTimeout(100)
  const mob=state.team.mobs[0]
  assert.ok(mob)
  const pos=()=>screenPoint(world,mob,-6)
  await world.hover({position:await pos()})
  await a.locator('#world[data-cursor=attack]').waitFor({timeout:1500})
  assert.ok(await world.evaluate(el=>getComputedStyle(el).cursor.includes('url(')))
  await world.click({button:'right',position:await pos()})
  assert.ok(await markerVisible(world,mob.id,true,true),'Rote Angriffsmarkierung fehlt')
  // Acknowledgements precede the next 100 ms snapshot.
  await host.waitForFunction(id=>window.frames[0].document.querySelector('#world').testView.state.team.heroes[0].target===id,mob.id)
  assert.equal(state.team.heroes[0].target,mob.id)
  await host.waitForFunction(()=>window.frames[0].calls.at(-1)==='storm attack')
  await snap('angriffsziel')
  await host.waitForTimeout(650)
  assert.ok(!await markerVisible(world,mob.id,true),'Angriffsziel bleibt sichtbar')
  await world.click({position:await pos()})
  await a.locator('#hud[data-selection=mobs]').waitFor({timeout:1800})
  await snap('gegner')
 }
 await a.locator('[data-cmd="open reset"]').click()
 await a.locator('[data-cmd=reset]').click()
 await a.locator('#roster').waitFor()
}
async function towerFrames(a){
 const result=await a.locator('#world').evaluate(async el=>{
  const {towerMotion}=await import('./motion.js')
  const {effects}=await import('./rules.js')
  const {flyingShots,drawShot}=await import('./air.js')
  const {art,ready}=await import('./art.js');await ready
  const atlas=art.structures
  const canvas=document.createElement('canvas'),s=148
  canvas.width=s*7;canvas.height=s*3
  const c=canvas.getContext('2d')
  c.fillStyle='#324321';c.fillRect(0,0,canvas.width,canvas.height)
  const changed=[]
  for(let k=0;k<7;k++){
   const track={angle:-.55,color:effects[k],attack:0}
   for(const [j,now] of [0,80,400].entries()){
    const x=k*s+s/2,y=j*s+108
    towerMotion(c,atlas,{x,y,k,id:k+1},116,track,now)
    // The archer's tower remains stationary. Its shot is a separate layer.
    if(k===0&&now<400){
     const missile={projectile:'arrow',x,y,height:60,endHeight:20,to:{x:x+90,y:y-50},age:0,windup:0,steps:2}
     const view={canvas,scale:1,left:0,top:0,reduced:{matches:false}}
     for(const shot of flyingShots(view,{missiles:[missile]},.45+now/160))drawShot(c,shot)
    }
   }
   const fire=c.getImageData(k*s,0,s,s).data
   const resting=c.getImageData(k*s,s*2,s,s).data
   changed.push(fire.some((v,i)=>v!==resting[i]))
  }
  return {changed,image:canvas.toDataURL().split(',')[1]}
 })
 assert.deepEqual(result.changed,Array(7).fill(true))
 require('node:fs').writeFileSync('shots/castle-tower-frames.png',Buffer.from(result.image,'base64'))
}
async function run(){
 const u=await url
 browser=await chromium.launch({channel:'chrome',headless:true})
 host=await browser.newPage({viewport:{width:1366,height:820}})
 const guest=await browser.newPage({viewport:{width:1280,height:720}})
 for(const p of [host,guest]){
  p.setDefaultTimeout(7500)
  p.on('pageerror',err=>{errors.push(err.message);console.error(err)})
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 }
 host.on('websocket',ws=>{
  if(ws.url().endsWith('/socket/castle'))ws.on('framereceived',({payload})=>{
   const data=JSON.parse(payload)
   if(data.type==='state')state=data
  })
 })
 const snap=name=>host.screenshot({path:'shots/castle-'+name+'.png'})
 await host.goto(u);await guest.goto(u.replace('127.0.0.1','localhost'))
 await guest.fill('#nick','Sina');await guest.click('#saveName')
 await host.click('#seriesMode')
 assert.equal(await host.isVisible('[data-game=castle]'),false)
 await host.click('#soloMode')
 await host.click('[data-game=castle] .enter')
 const a=host.frameLocator('iframe'),b=guest.frameLocator('iframe')
 await a.locator('#roster button').first().waitFor()
 assert.equal(await a.locator('[data-key=mode]').inputValue(),'1')
 await guest.click('[data-game=castle] .enter')
 await b.getByRole('button',{name:'Magier',exact:true}).click()
 await a.locator('#room-lobby-title').filter({hasText:'2/12'}).waitFor()
 await host.frameLocator('#game iframe').locator('.room-player-keys').click()
 await host.locator('[data-bind=castle][aria-pressed=true]').waitFor()
 await host.click('#keyDone')
 for(const [id,title] of [['9','Zwillingsklamm'],['10','Natternhain'],['8','Felsenpass']]){
  await a.locator('[data-key=layout]').selectOption(id)
  await b.locator('[data-key=layout] option:checked').filter({hasText:title}).waitFor({state:'attached'})
 }
 for(const land of [1,2,3,4,5,0]){
  await a.locator('[data-key=land]').selectOption(String(land))
  await b.locator('[data-key=land] option:checked').filter({hasText:['Grünwald','Frostpass','Totengrund','Glutberge','Dünenruinen','Blutreich'][land]}).waitFor({state:'attached'})
 }
 await host.mouse.move(20,20)
 await snap('wahl')
 await observeCamera(a.locator('#world'))
 await monitorVoices(a)
 await monitorVoices(b)
 if(process.argv.includes('--maps')){
  await expansion(a,b,snap)
  await felsenpass(a,b,snap)
  assert.deepEqual(errors,[])
  console.log('Ausbau, Felsenpass, Minikarte und Zielmarkierungen OK')
  return
 }
 // Fast two-client regression, independent of the long economy scenario.
 if(process.argv.includes('--heroes')){
  await a.locator('[data-key=mode]').selectOption('0')
  await a.locator('[data-key=difficulty]').selectOption('0')
  await a.locator('.room-tab').nth(1).click()
  await a.locator('[data-key=xp]').selectOption('300')
  await a.locator('[data-key=base]').selectOption('20000')
  await a.locator('#room-page-2').scrollIntoViewIfNeeded()
  await a.locator('#add').click()
  await a.locator('[data-bot]').selectOption('2')
  await readyAll(browser)
  await a.locator('#start').click()
  for(const [client,page,attack] of [[a,host,'Schwertbogen'],[b,guest,'Glutkugel']]){
   await client.locator('[data-cmd=hero]').click()
   await client.locator('#actions [data-cmd="cast 2"]:disabled').waitFor()
   assert.equal(await client.locator('#actions [data-cmd^="cast "]:disabled').count(),3)
   await page.keyboard.press('e')
   await client.locator('#panel .training').filter({hasText:attack}).waitFor()
   assert.equal(await client.locator('.heroKit .locked').count(),5)
   await checkHeroPanel(client)
   await page.keyboard.press('Escape')
   await page.keyboard.press('q')
   await client.locator('#toast').filter({hasText:'Heldenstufe 2'}).waitFor()
  }
  assert.deepEqual(state.team.heroes.filter(h=>!h.bot).map(h=>h.k),[0,1])
  assert.equal(await b.locator('#top [data-cmd=tempo]').count(),0)
  async function pace(value){
   await a.locator('#top [data-cmd=tempo]').click()
   await a.locator('[data-cmd="tempo '+value+'"]').click()
   await a.locator('#top [data-cmd=tempo]').filter({hasText:value+'×'}).waitFor()
  }
  await pace(16)
  await a.locator('#decisions [data-cmd="open path"]:enabled').waitFor({timeout:60000})
  await pace(1)
  await a.locator('#decisions [data-cmd=train]').click()
  await a.locator('#panel [data-cmd="attr 1"]').click()
  await a.locator('#panel [data-cmd="attr 1"]').filter({hasText:'1 vergeben'}).waitFor()
  await a.locator('#panel [data-cmd="talent 3"]').click()
  await a.locator('.heroKit .learned').filter({hasText:'Passiv · Rang 2'}).waitFor()
  await a.locator('#panel [data-cmd="open path"]').click()
  await a.locator('#panel [data-cmd="path 0 0"]').click()
  await a.locator('#decisions [data-cmd="open path"]').waitFor({state:'hidden'})
  assert.equal(state.team.heroes[0].paths[0],0)
  assert.equal(state.team.heroes[0].attr[1],1)
  assert.equal(state.team.heroes[1].attr[1],0)
  assert.deepEqual(errors,[])
  console.log('Zwei Spieler, Grundangriffe, Tempo, manuelle Punkte und Fähigkeiten OK')
  return
 }
 async function tempo(n){
  await a.locator('#top [data-cmd=tempo]').click()
  await a.locator('[data-cmd="tempo '+n+'"]').click()
  await a.locator('#top [data-cmd=tempo]').filter({hasText:n+'×'}).waitFor()
 }
 if(process.argv.includes('--economy')){
  await a.locator('[data-key=mode]').selectOption('0')
  await b.locator('.room-tab').nth(1).click()
 }else{
  await controls(a,b,snap)
  await orders(a,snap)
  await towerFrames(a)
 }
 await a.locator('.room-tab').nth(1).click()
 await a.locator('[data-key=fog]').selectOption('0')
 await b.locator('[data-key=fog] option:checked[value="0"]').waitFor({state:'attached'})
 await a.locator('.room-tab').nth(0).click()
 // Allow the fixed gate after wave 6, the castle build and the shop.
 await a.locator('[data-key=waves]').selectOption('10')
 await a.locator('.room-tab').nth(1).click()
 // Extra stone from bosses on waves 3, 6 and 9 helps fund both shops.
 await a.locator('[data-key=boss]').selectOption('3')
 await a.locator('[data-key=base]').selectOption('20000')
 await a.locator('[data-key=gold]').selectOption('300')
 await a.locator('[data-key=xp]').selectOption('300')
 await a.locator('[data-key=speed]').selectOption('300')
 await a.locator('.room-tab').nth(0).click()
 await a.locator('[data-key=difficulty]').selectOption('0')
 await a.locator('[data-key=wait]').selectOption('5')
 await a.locator('#room-page-2').scrollIntoViewIfNeeded()
 await a.locator('#add').click()
 await a.locator('#room-lobby-title').filter({hasText:'3/12'}).waitFor()
 await a.locator('[data-bot]').selectOption('2')
 await readyAll(browser)
 await a.locator('#start').click()
 await b.locator('[data-cmd=hero]').click()
 assert.equal(state.team.vision,undefined)
 await snap('nebel-aus')
 await guest.waitForFunction(()=>window.frames[0].calls[0]==='wizard select')
 await a.locator('[data-cmd=hero]').click()
 assert.equal(await a.locator('#actions [data-cmd^="cast "]:disabled').count(),3)
 await guest.keyboard.press('q')
 const g=b.locator('#world')
 await b.locator('#toast').filter({hasText:'Heldenstufe 2'}).waitFor()
 assert.equal(state.team.heroes[1].cd[0],0)
 await tempo(8)
 await b.locator('#top [data-cmd="open castle"]').click()
 await b.locator('#panel [data-cmd="expand 1"]:enabled').click({timeout:135000})
 await guest.keyboard.press('Escape')
 await tempo(1)
 await a.locator('#top [data-clock="castle"]').waitFor()
 await host.keyboard.press('b')
 await a.locator('[data-cmd="build 0"]').waitFor()
 await snap('bau')
 assert.equal(await a.locator('#panel [data-cmd^="build "]:enabled').count(),2)
 await a.locator('[data-cmd="build 0"]').click()
 const world=a.locator('#world')
 await world.click({position:await screenPoint(world,{x:672,y:2784})})
 const hostBuilding=()=>state.team.buildings.find(o=>o.owner===state.team.heroes[0].id)
 for(let i=0;i<160&&!hostBuilding();i++)await host.waitForTimeout(100)
 assert.ok(hostBuilding())
 await host.keyboard.press('e')
 await checkHeroPanel(a)
 await host.keyboard.press('Escape')
 await host.waitForTimeout(9000)
 await snap('welle')
 assert.match(await a.locator('#waveTimer').innerText(),/^0:[0-4]\d$/)
 await b.locator('[data-cmd="cast 0"]:enabled').waitFor({timeout:120000})
 await guest.keyboard.press('q')
 await g.click()
 await host.waitForTimeout(350)
 assert.ok(state.team.heroes[1].cd[0]>0)
 await tempo(8)
 await a.locator('#top [data-cmd="open castle"].primary').waitFor({timeout:320000})
 await tempo(1)
 await a.locator('#top [data-cmd="open castle"]').click()
 await a.locator('#panel [data-cmd="expand 2"]:enabled').click()
 await a.locator('#panel .bar').filter({hasText:'Ausbau'}).waitFor()
 await snap('schlossausbau')
 await tempo(8)
 await b.locator('#top [data-cmd="open castle"]').filter({hasText:/2 · /}).waitFor({timeout:62000})
 await tempo(1)
 await a.locator('[data-cmd="open gear"]').click()
 await a.locator('[data-cmd="build 15"]:enabled').click({timeout:65000})
 await a.locator('#hint').filter({hasText:'Burghof'}).waitFor()
 await snap('burghof')
 await world.click({position:await screenPoint(world,{x:608,y:2720})})
 await a.locator('[data-cmd="open gear"]').click()
 await a.locator('#panel [data-cmd="store 15"]').click({timeout:80000})
 await a.locator('#panel [data-cmd="equip 0"]:enabled').click({timeout:80000})
 await a.locator('#panel [data-cmd="equip 0"]:disabled').waitFor()
 // A random boss drop can already occupy the first slot.
 const sword=state.team.heroes[0].bag.indexOf(9)
 assert.ok(sword>=0)
 await a.locator('#panel [data-cmd="open gear"]').click()
 const gear=a.locator('#panel [data-cmd^="swap "]')
 if(!await gear.filter({hasText:'Leer'}).count()){
  const idx=state.team.heroes[0].bag.findIndex(k=>k!=null&&k<9)
  assert.ok(idx>=0)
  await a.locator('[data-cmd="trade '+idx+'"]').click()
  await gear.filter({hasText:'Leer'}).first().waitFor()
 }
 await a.locator('[data-cmd="swap '+sword+'"]').click()
 const free=a.locator('#panel [data-cmd^="swap "]:enabled').filter({hasText:'Leer'}).first()
 const dest=Number((await free.getAttribute('data-cmd')).split(' ')[1])
 await free.click()
 await a.locator('[data-cmd="swap '+dest+'"]').filter({hasText:'Glutklinge'}).waitFor()
 assert.equal(state.team.heroes[0].bag[dest],9)
 await snap('ausruestung')
 await host.keyboard.press('Escape')
 await host.keyboard.press('b')
 await a.locator('#panel [data-cmd="build 15"]:disabled').filter({hasText:'Vorhanden'}).waitFor()
 await host.keyboard.press('Escape')
 await a.locator('#bag [data-cmd="open gear"]').click()
 await a.locator('#panel [data-cmd="build 19"]:enabled').click({timeout:65000})
 await world.click({position:await screenPoint(world,{x:1056,y:2720})})
 await a.locator('#bag [data-cmd="open gear"]').click()
 await a.locator('#panel [data-cmd="store 19"]').click({timeout:80000})
 await a.locator('#panel [data-cmd="buy 0"]:enabled').waitFor({timeout:40000})
 assert.equal(await a.locator('#panel .goods').count(),6)
 await snap('haendler')
 await a.locator('[data-cmd="buy 0"]').click()
 await host.keyboard.press('Escape')
 await host.keyboard.press('F1')
 await a.locator('#bag .goods').first().waitFor()
 await snap('trank')
 await tempo(16)
 await a.locator('#decision[open]').waitFor({timeout:310000})
 await b.locator('#decision[open]').waitFor()
 assert.equal(await b.locator('#showReport').isVisible(),false)
 assert.equal(await a.locator('#result').isVisible(),false)
 await snap('entscheidung')
 await a.locator('#showReport').click()
 await a.locator('#result').waitFor()
 assert.ok(state.winners.includes(1))
 await a.locator('#skipReport').click()
 await a.locator('#result[data-stage="1"] .lc-bonuses').waitFor()
 await b.locator('#result[data-stage="1"] .lc-bonuses').waitFor()
 assert.ok(await a.locator('#medals .lc-medal').count()>0)
 await snap('titel')
 await a.locator('body > #result.lc-show[data-stage="1"] .lc-kicker').filter({hasText:'Castle Carnage · Felsenpass'}).waitFor()
 await b.locator('#nextAward').click()
 await a.locator('#again').waitFor()
 await a.locator('#details').click()
 assert.equal(await a.locator('#statistics .tableWrap tbody tr').count(),6)
 assert.equal(await a.locator('#statistics details tbody tr').count(),3)
 assert.ok(await a.locator('#statistics tbody .star').count()>0)
 assert.equal(await a.locator('#statistics .placementRow').count(),3)
 assert.ok(await a.locator('#statistics').evaluate(d=>d.scrollWidth===d.clientWidth&&[...d.querySelectorAll('.tableWrap')].every(el=>el.scrollHeight===el.clientHeight)))
 await snap('statistik')
 await a.locator('#statistics button').click()
 while(await a.locator('#nextAward').isVisible()){
  await a.locator('#nextAward').click()
  await host.waitForTimeout(200)
 }
 await a.locator('#again').waitFor()
 await host.waitForTimeout(400)
 await b.locator('#reportNote').getByText('Warte auf die Raumleitung …').waitFor()
 const ranks=client=>client.locator('#ranks').evaluate(el=>{
  const copy=el.cloneNode(true)
  for(const label of copy.querySelectorAll('.lc-you'))label.remove()
  return copy.textContent
 })
 assert.equal(await ranks(a),await ranks(b))
 assert.equal(await a.locator('#ranks .rankLine.own').count(),1)
 await snap('finale')
 await a.locator('#details').click()
 assert.equal(await a.locator('#statistics .star').count(),await a.locator('#medals .lc-medal').count())
 await a.locator('#statistics .placement h3').filter({hasText:'Plätze vor und nach den Auszeichnungen'}).waitFor()
 await a.locator('#statistics button').click()
 await a.locator('#again').click()
 await b.locator('#roster').waitFor()
 await a.locator('.room-tab').first().click()
 await a.locator('[data-key=mode]').selectOption('2')
 await readyAll(browser)
 await a.locator('#start').click()
 await a.locator('[data-cmd="open reset"]').click()
 await a.locator('[data-cmd=finish]').click()
 await a.locator('#again').waitFor()
 assert.equal(await a.locator('#ranks .rankLine:not(.rankHead)').count(),2)
 assert.equal(await a.locator('.first').count(),2)
 await a.locator('#again').click()
 await expansion(a,b,snap)
 await felsenpass(a,b,snap)
 assert.deepEqual(errors,[])
 console.log('Castle Carnage Browser OK')
}
run().catch(async e=>{console.error(e);process.exitCode=1;await host?.screenshot({path:'shots/castle-error.png'})}).finally(async()=>{await browser?.close();server.kill()})
