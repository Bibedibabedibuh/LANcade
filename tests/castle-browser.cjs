const {chromium}=require('playwright')
const readyAll=require('./ready-all.cjs')
const {spawn}=require('node:child_process')
const assert=require('node:assert/strict')
const exe=process.argv[2]&&require('node:path').resolve(process.argv[2])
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
  for(const k of [0,1])for(const [action,pool] of Object.entries(voiceFor(k))){
   for(const clip of pool)clips.set(clip,(k?'female':'male')+' '+action)
  }
  window.calls=[]
  const decode=AudioContext.prototype.decodeAudioData,start=AudioBufferSourceNode.prototype.start
  AudioContext.prototype.decodeAudioData=async function(data){
   const cue=clips.get(btoa(String.fromCharCode(...new Uint8Array(data))))
   const buffer=await decode.call(this,data)
   if(cue&&buffer.getChannelData(0).some(x=>Math.abs(x)>.1))decoded.set(buffer,cue)
   return buffer
  }
  AudioBufferSourceNode.prototype.start=function(...args){
   if(decoded.has(this.buffer))window.calls.push(decoded.get(this.buffer))
   return start.apply(this,args)
  }
 })
}
async function controls(a,b,snap){
 const settings=a.locator('#settings select')
 assert.equal(await settings.count(),13)
 assert.equal(await a.locator('#identity .ability').count(),5)
 for(const select of await settings.all()){
  await select.hover()
  await a.locator('#lc-hint:popover-open').filter({hasText:await select.getAttribute('data-tip')}).waitFor()
 }
 await snap('tooltip')
 await a.locator('#players').focus()
 await host.keyboard.press('Tab')
 await a.locator('#enlarge:focus').waitFor()
 await host.keyboard.press('Tab')
 await a.locator('[data-key=mode][aria-describedby=lc-hint]').waitFor()
 await b.locator('#settings label').first().hover()
 await b.locator('#lc-hint:popover-open').waitFor()
 await a.locator('[data-key=mode]').selectOption('2')
 await b.locator('#players').click()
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
 await a.locator('#rules').click()
 await b.locator('#rules').click()
 await a.locator('[data-key=mode]').selectOption('0')
 await a.locator('[data-key=wait]').selectOption('60')
 await readyAll(browser)
 await a.locator('#start').click()
 await a.locator('#hud[data-selection=none]').waitFor()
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
 await area.click({position:{x:rect.width/2+(me.x-1000)*.78,y:rect.height/2+(me.y-620)*.78}})
 await a.locator('#hud[data-selection=hero]').waitFor()
 await host.waitForFunction(()=>window.frames[0].calls.length)
 assert.deepEqual(await area.evaluate(()=>window.calls),['male select'])
 assert.deepEqual(await b.locator('#world').evaluate(()=>window.calls),[])
 await area.hover({position:{x:125,y:170}})
 assert.equal(await area.getAttribute('data-cursor'),'move')
 await a.locator('#actions .ability').first().waitFor()
 assert.equal(await a.locator('#actions .ability').count(),6)
 await a.locator('[data-cmd="open orders"]').click()
 assert.equal(await a.locator('#panel .ability').count(),3)
 await a.locator('[data-cmd="open hero"]').click()
 assert.equal(await a.locator('#panel .skillInfo .ability').count(),5)
 assert.equal(await a.locator('#panel [data-cmd^="mastery "]:disabled').count(),3)
 await snap('held')
 await a.locator('[data-cmd="open build"]').click()
 await a.locator('[data-cmd="build 0"]').click({modifiers:['Shift']})
 const world=a.locator('#world'),box=await world.boundingBox()
 const scale=Math.max(box.width/2000,box.height/1200,.78)
 const x=box.x+box.width/2-150*scale,y=box.y+box.height/2+140*scale
 await world.evaluate(()=>{
  window.hammers=[]
  const start=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args){
   window.hammers.push(Math.round(this.buffer.duration*100))
   return start.apply(this,args)
  }
 })
 await world.click() // Burg bleibt gesperrt
 await a.getByText('Burg und Wege freihalten',{exact:true}).first().waitFor()
 await host.mouse.move(x,y)
 await host.mouse.wheel(0,-1000)
 await host.waitForTimeout(200)
 await host.mouse.click(x,y)
 await host.mouse.click(x-100*scale*1.65,y)
 await a.locator('#top').filter({hasText:'Gold 280'}).waitFor()
 assert.equal(state.team.heroes[0].buildQueue.length+state.team.buildings.length,2)
 await snap('mehrfachbau')
 await host.waitForFunction(()=>window.frames[0].hammers.filter(v=>v===38).length===2)
 const towers=state.team.buildings
 assert.equal(towers.length,2)
 assert.deepEqual(towers.map(t=>[t.x,t.y]),[[864,736],[736,736]])
 assert.equal(towers[0].time,0)
 await host.waitForFunction(()=>window.frames[0].hammers.includes(64))
 assert.ok(await world.evaluate(()=>window.hammers.includes(23)))
 await host.mouse.click(x,y,{button:'right'})
 assert.doesNotMatch(await a.locator('#hint').innerText(),/Mehrfachbau/)
 await host.mouse.wheel(0,1000)
 await host.waitForTimeout(200)
 await a.locator('[data-cmd="sound"]').click()
 const before=await world.evaluate(()=>window.hammers.length)
 await world.click({position:{x:140,y:175}})
 await host.keyboard.press('F1')
 await host.waitForTimeout(140)
 assert.deepEqual(await world.evaluate(()=>window.calls),['male select'])
 await host.keyboard.press('b')
 await a.locator('[data-cmd="build 0"]').click()
 await host.keyboard.down('Shift')
 await host.mouse.click(x-200*scale,y)
 await host.keyboard.up('Shift')
 await a.locator('#top').filter({hasText:'Gold 190'}).waitFor()
 assert.equal(state.team.heroes[0].buildQueue[0].x,672)
 assert.match(await a.locator('#hint').innerText(),/Bauplatz/)
 await host.keyboard.press('Escape')
 await a.locator('#hint').filter({hasText:'Unterwegs'}).waitFor()
 await a.locator('#hint').filter({hasText:'Bau läuft'}).waitFor()
 assert.equal(state.team.buildings[2].x,672)
 assert.equal(await world.evaluate(()=>window.hammers.length),before)
 await a.locator('[data-cmd="sound"]').click()
 const fade=await world.evaluate(async (el,s)=>{
  const {Field}=await import('./field.js'),{defaults}=await import('./rules.js')
  const canvas=el.cloneNode()
  el.parentNode.append(canvas)
  const field=new Field(canvas,document.createElement('canvas'),defaults)
  s.team.fx=[{type:'blood',r:1,x:900,y:420},{type:'level',r:70,x:800,y:480,color:'gold'}]
  field.update(s)
  const opacity=[],c=field.ctx,draw=c.drawImage
  c.drawImage=function(...args){
   if(args[0].width===90&&args[0].height===64)opacity.push(c.globalAlpha)
   draw.call(this,...args)
  }
  for(const ms of [-2,10000,12500,15000])field.draw(s.team.heroes[0],null,null,field.time+ms)
  canvas.remove()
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
   return c.getImageData(px-10,py-85,20,60).data
  }
  s.team.fx=[]
  field.update(s)
  const roof=frame(0)
  s.team.fx=[{type:'blood',r:2.3,x,y:y-70},{type:'blood',r:1.6,x:x+12,y:y-114}]
  field.update(s)
  // The WebP has some partially transparent pixels. Measure colour change
  // on the central tower, including while debris is in flight.
  const delta=[240,570,1000].map(ms=>{
   const current=frame(ms)
   return roof.reduce((sum,v,i)=>sum+Math.abs(v-current[i]),0)/roof.length
  })
  const shot=canvas.toDataURL().split(',')[1]
  canvas.remove()
  return {delta,shot}
 },state)
 require('node:fs').writeFileSync('shots/castle-burg-ebenen.png',Buffer.from(overlap.shot,'base64'))
 assert.ok(overlap.delta.every(v=>v<2),'Farbabweichung am Burgturm '+overlap.delta)
 await a.locator('[data-cmd="open reset"]').click()
 await a.locator('[data-cmd=reset]').click()
 await a.locator('#roster').waitFor()
}
async function expansion(a,b,snap){
 await a.locator('#rules').click()
 await a.locator('[data-cmd=pass]').click()
 await b.locator('#rules').click()
 await b.locator('[data-key=layout] option:checked[value="3"]').waitFor({state:'attached'})
 await b.locator('[data-key=gate] option:checked[value="1"]').waitFor({state:'attached'})
 await a.locator('[data-key=mode]').selectOption('2')
 await a.locator('[data-key=speed]').selectOption('300')
 await a.locator('[data-key=wait]').selectOption('5')
 for(const name of ['Bardin','Pionier','Sturmrufer']){
  await a.getByRole('button',{name,exact:true}).click()
  await a.locator('#identity h3').filter({hasText:name}).waitFor()
  assert.equal(await a.locator('#identity .legend').count(),5)
 }
 await snap('pass')
 await readyAll(browser)
 await a.locator('#start').click()
 await a.locator('[data-cmd=hero]').click()
 await a.locator('[data-cmd="open gear"]').click()
 await a.locator('[data-cmd="build 15"]').click()
 const world=a.locator('#world'),box=await world.boundingBox()
 // The camera is clamped at the eastern edge of the large map.
 const scale=Math.max(box.width/3000,box.height/1800,.78)
 await world.click({position:{x:box.width-470*scale,y:box.height/2+142*scale}})
 await a.locator('#top').filter({hasText:'Gold 345'}).waitFor()
 await a.locator('[data-cmd="open gear"]').click()
 await a.locator('[data-cmd="equip 1"]:enabled').click()
 await a.locator('#top').filter({hasText:'Gold 155'}).waitFor()
 assert.equal(state.team.heroes[0].gear[0],1)
 await snap('ausruestung')
 await a.locator('[data-cmd="open curse"]').click()
 await a.locator('[data-cmd="curse 2 2"]:enabled').waitFor()
 await snap('magie')
 await a.locator('[data-cmd="curse 2 2"]').click()
 await b.locator('#notice').filter({hasText:'Höllenpforte'}).waitFor()
 await b.locator('[data-cmd="open curse"]').click()
 await b.locator('[data-cmd="counter 0"]').click()
 await b.locator('#notice').filter({hasText:'Höllenpforte'}).waitFor({state:'hidden'})
 await a.locator('[data-cmd="open reset"]').click()
 await a.locator('[data-cmd=reset]').click()
 await a.locator('#roster').waitFor()
}
// Sample the rendered canvas, including camera scaling, after a real mouse command.
async function markerVisible(world,position,attack){
 return world.evaluate((el,{position,attack})=>{
  const {x,y}=position??{x:el.width/2,y:el.height/2}
  const pixels=el.getContext('2d').getImageData(x-66,y-66,132,132).data
  const [r,g,b]=attack?[255,52,41]:[88,255,56]
  let count=0
  for(let i=0;i<pixels.length;i+=4){
   if(pixels[i]===r&&pixels[i+1]===g&&pixels[i+2]===b)count++
  }
  return count>25
 },{position,attack})
}
async function valley(a,b,snap){
 await a.locator('#rules').click()
 await b.locator('#rules').click()
 await a.locator('[data-key=boss]').selectOption('1')
 for(const [id,name,key,ratio] of [[4,'Schleifental','tal',1/3],[5,'Spiralwacht','spirale',1400/1500],[6,'Kreuzpfade','kreuz',1876/1736]]){
  await a.locator('[data-key=layout]').selectOption({label:name})
  await b.locator('[data-key=layout] option:checked[value="'+id+'"]').waitFor({state:'attached'})
  await a.locator('#preview[data-route]').waitFor()
  await snap(key)
  await readyAll(browser)
  if(id===4){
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
  const box=await mini.boundingBox()
  assert.ok(Math.abs(box.width/box.height-ratio)<.035,JSON.stringify(box))
  await host.waitForTimeout(140)
  await snap(key+'-burg')
  await mini.click({position:{x:box.width*.15,y:6}})
  await host.waitForTimeout(150)
  await snap(key+'-portale')
  const world=a.locator('#world')
  await world.click({button:'right'})
  if(id===5){
   await host.waitForTimeout(140)
   assert.ok(await markerVisible(world,null,false),'Grüne Zielmarkierung fehlt')
   await snap('laufziel')
  }
  await host.waitForTimeout(350)
  assert.ok(state.team.heroes[0].goal.y<500)
  if(id===5){
   await host.waitForTimeout(220)
   assert.ok(!await markerVisible(world,null,false),'Laufziel bleibt sichtbar')
   await host.waitForFunction(()=>window.frames[0].calls.at(-1)==='male move')
   const area=await world.boundingBox(),scale=Math.max(area.width/1750,area.height/1875,.78)
   await world.click({position:{x:185*scale,y:88*scale}})
   await a.locator('#hud[data-selection=portal]').waitFor({timeout:1800})
   await host.keyboard.press('F1')
   await a.locator('#hud[data-selection=hero]').waitFor({timeout:1800})
   for(let i=0;i<120&&!state.team.mobs.length;i++)await host.waitForTimeout(100)
   const mob=state.team.mobs[0]
   assert.ok(mob)
   const pos=()=>{
    const m=state.team.mobs.find(a=>a.id===mob.id)
    return {x:m.x*scale,y:(m.y-28)*scale}
   }
   await world.hover({position:pos()})
   await a.locator('#world[data-cursor=attack]').waitFor({timeout:1500})
   assert.ok(await world.evaluate(el=>getComputedStyle(el).cursor.startsWith('url')))
   await world.click({button:'right',position:pos()})
   await host.waitForTimeout(180)
   assert.equal(state.team.heroes[0].target,mob.id)
   assert.ok(await markerVisible(world,pos(),true),'Rote Angriffsmarkierung fehlt')
   await host.waitForFunction(()=>window.frames[0].calls.at(-1)==='male attack')
   await snap('angriffsziel')
   await host.waitForTimeout(650)
   assert.ok(!await markerVisible(world,pos(),true),'Angriffsziel bleibt sichtbar')
   await world.click({position:pos()})
   await a.locator('#hud[data-selection=mobs]').waitFor({timeout:1800})
   await snap('gegner')
  }
  await a.locator('[data-cmd="open reset"]').click()
  await a.locator('[data-cmd=reset]').click()
  await a.locator('#roster').waitFor()
 }
}
async function towerFrames(a){
 const result=await a.locator('#world').evaluate(async el=>{
  const {towerMotion}=await import('./motion.js')
  const {effects}=await import('./rules.js')
  const atlas=new Image();atlas.src='towers.webp';await atlas.decode()
  const canvas=document.createElement('canvas'),s=148
  canvas.width=s*7;canvas.height=s*3
  const c=canvas.getContext('2d')
  c.fillStyle='#324321';c.fillRect(0,0,canvas.width,canvas.height)
  const changed=[]
  for(let k=0;k<7;k++){
   const track={angle:-.55,color:effects[k],attack:0}
   for(const [j,now] of [0,80,400].entries()){
    towerMotion(c,atlas,{x:k*s+s/2,y:j*s+108,k,id:k+1},116,track,now)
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
 await guest.click('[data-game=castle] .enter')
 await b.getByRole('button',{name:'Magier',exact:true}).click()
 await a.getByText('Aufstellung · 2/12').waitFor()
 await host.click('#gameKeys')
 await host.locator('[data-bind=castle][aria-pressed=true]').waitFor()
 await host.click('#keyDone')
 for(const land of [1,2,3,4,5,0]){
  await a.locator('[data-key=land]').selectOption(String(land))
  await b.locator('[data-key=land] option:checked').filter({hasText:['Grünwald','Frostpass','Totengrund','Glutberge','Dünenruinen','Blutreich'][land]}).waitFor({state:'attached'})
 }
 await host.mouse.move(20,20)
 await snap('wahl')
 await monitorVoices(a)
 await monitorVoices(b)
 await controls(a,b,snap)
 await towerFrames(a)
 await a.locator('[data-key=waves]').selectOption('1')
 await a.locator('[data-key=difficulty]').selectOption('0')
 await a.locator('[data-key=wait]').selectOption('5')
 await a.locator('#add').click()
 await a.getByText('Aufstellung · 3/12').waitFor()
 await readyAll(browser)
 await a.locator('#start').click()
 await b.locator('[data-cmd=hero]').click()
 await guest.waitForFunction(()=>window.frames[0].calls[0]==='female select')
 await a.locator('[data-cmd=hero]').click()
 await host.keyboard.press('b')
 await a.locator('[data-cmd="build 0"]').waitFor()
 await snap('bau')
 await a.locator('[data-cmd="build 0"]').click()
 const world=a.locator('#world'),box=await world.boundingBox()
 await world.click({position:{x:box.width*.415,y:box.height*.69}})
 await host.waitForTimeout(1000)
 assert.ok(state.team.buildings.some(o=>o.owner===state.team.heroes[0].id))
 await guest.keyboard.press('q')
 const g=b.locator('#world')
 await g.click()
 await host.waitForTimeout(500)
 assert.ok(state.team.heroes[1].cd[0]>0)
 await host.keyboard.press('e')
 await a.getByText('Attributpunkte',{exact:false}).waitFor()
 await host.keyboard.press('Escape')
 await host.waitForTimeout(9000)
 await snap('welle')
 await a.locator('#result').waitFor({timeout:50000})
 assert.ok(state.winners.includes(1))
 await a.locator('#skipReport').click()
 await b.locator('#nextAward').click()
 await a.getByText('Auszeichnung 1 von',{exact:false}).waitFor()
 await host.waitForTimeout(500)
 await snap('titel')
 await a.locator('#details').click()
 assert.equal(await a.locator('#statistics tbody tr').count(),6)
 await snap('statistik')
 await a.locator('#statistics button').click()
 while(await a.locator('#nextAward').isVisible()){
  await a.locator('#nextAward').click()
  await host.waitForTimeout(200)
 }
 await a.locator('#again').waitFor()
 await host.waitForTimeout(400)
 await b.locator('#reportNote').getByText('Warte auf den Spielleiter …').waitFor()
 assert.equal(await a.locator('#ranks').innerText(),await b.locator('#ranks').innerText())
 assert.equal(await a.locator('#ranks .rankLine.own').count(),1)
 await snap('finale')
 await a.locator('#again').click()
 await b.locator('#roster').waitFor()
 await a.locator('#rules').click()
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
 await valley(a,b,snap)
 assert.deepEqual(errors,[])
 console.log('Castle Carnage Browser OK')
}
run().catch(async e=>{console.error(e);process.exitCode=1;await host?.screenshot({path:'shots/castle-error.png'})}).finally(async()=>{await browser?.close();server.kill()})
