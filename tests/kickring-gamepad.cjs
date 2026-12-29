// Headless Chrome, local server or packaged EXE, simulated standard gamepads.
const {chromium}=require('playwright')
const {startServer}=require('./kickring-server.cjs')
const {setTimeout:wait}=require('node:timers/promises')
const path=require('node:path')
const assert=require('node:assert/strict')
const file=process.argv.slice(2).find(arg=>arg.endsWith('.exe'))
const exe=file&&path.resolve(file)
const server=startServer(exe)
let browser
const errors=[]
async function until(fn,label){
 for(let i=0;i<300;i++){
  if(errors.length)throw Error(errors.join('\n'))
  const result=fn()
  if(result)return result
  await wait(50)
 }
 throw Error('Timeout: '+label+' '+server.log())
}
async function player(url,name,host,watching=false){
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 page.setDefaultTimeout(6000)
 const sent=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('websocket',ws=>{
  if(ws.url().endsWith('/socket/kickring'))ws.on('framesent',e=>sent.push(JSON.parse(e.payload)))
 })
 await page.addInitScript(()=>{
  const pad={index:2,connected:true,mapping:'standard',axes:[0,0],buttons:[]}
  const idle={...pad,index:1}
  window.input=({buttons=[],axes=[0,0],connected=true,trigger=0})=>{
   pad.axes=axes
   pad.connected=connected
   pad.buttons=Array.from({length:17},(_,i)=>({pressed:buttons.includes(i),value:i===7?trigger:0}))
  }
  Object.defineProperty(navigator,'getGamepads',{value:()=>[null,idle,pad]})
 })
 await page.goto(url)
 if(host){await page.waitForSelector('#profile');await page.click('#profile')}
 await page.fill('#nick',name)
 await page.click('#saveName')
 await page.click('[data-game=kickring] .enter')
 const frame=page.frameLocator('iframe')
 const el=id=>frame.locator('#'+id)
 if(watching||host)await el(watching?'hud':'start:enabled').waitFor()
 else{
  // The shared room dock hides the host action from guests once mounted.
  await el('readyToggle:enabled').waitFor()
  await el('start:disabled').waitFor({state:'attached'})
  await el('start').waitFor({state:'hidden'})
 }
 async function input(options={}){
  await el('pitch').evaluate((_,value)=>window.input(value),options)
  await wait(85)
 }
 async function tap(button){
  await input({buttons:[button]})
  await input()
 }
 return {page,el,input,tap,sent,last:()=>sent.findLast(m=>m.type==='input')}
}
async function keyboardActions(h){
 const {page,el,sent,last}=h
 const keyboard=page.keyboard
 assert.equal(await el('bottom [data-key=shoot]').textContent(),'J')
 assert.equal(await el('bottom [data-key=tackle]').textContent(),'K')
 sent.length=0
 await keyboard.down('j')
 await until(()=>last()?.shoot,'dedicated shot')
 await keyboard.up('j')
 await until(()=>!last().shoot,'release shot')
 assert(!sent.some(m=>m.tackle||m.a))
 sent.length=0
 await keyboard.down('k')
 await keyboard.down('k') // OS repeat must never trigger another tackle.
 await wait(400)
 await keyboard.up('k')
 assert.equal(sent.filter(m=>m.tackle).length,1)
 assert(!last().tackle&&!sent.some(m=>m.shoot||m.a))
 await keyboard.press('Space')
 await until(()=>sent.some(m=>m.a),'combined action')
 await keyboard.press('F2')
 for(const [action,key,index] of [['shoot','u',0],['shoot','o',1],['tackle','l',0]]){
  await page.click('#keyRows [data-action="'+action+'"] [data-slot="'+index+'"]')
  await keyboard.press(key)
 }
 await page.click('#keyDone')
 await page.waitForFunction(()=>document.activeElement?.tagName==='IFRAME')
 sent.length=0
 await keyboard.press('j')
 await keyboard.press('k')
 await keyboard.down('u')
 await until(()=>last()?.shoot,'rebound shot')
 assert(!sent.some(m=>m.tackle||m.a))
 await keyboard.down('o')
 await keyboard.up('u')
 await keyboard.press('l')
 await until(()=>sent.some(m=>m.tackle&&m.shoot),'tackle during held shot')
 assert(last().shoot)
 await keyboard.up('o')
 await until(()=>!last().shoot,'release second shot key')
 await el('help').click()
 assert.equal(await el('body [data-key=shoot]').textContent(),'U / O')
 assert.equal(await el('body [data-key=tackle]').textContent(),'L')
 await el('close').click()
 console.log('PASS separate keyboard actions, repeat, combined action, remapping and held aliases')
}
async function bindPhase(page,phase,bindings){
 await page.click('[data-layout="kickring'+phase+'"]')
 for(const [id,code,index=0] of bindings){
  await page.click('#keyRows [data-action="'+id+'"] [data-slot="'+index+'"]')
  await page.selectOption('#keyNote select','Pad'+code)
 }
}
async function configureMenus(h){
 const {page}=h
 await page.keyboard.press('F2')
 await page.click('#keyGamepad')
 const titles=await page.locator('#keyPadPhase button:visible').allTextContents()
 for(const title of ['Spiel','Menü','Zuschauen','Siegerehrung'])assert(titles.includes(title))
 await bindPhase(page,'Menu',[['start',0],['right',37,1],['close',4]])
 await bindPhase(page,'Report',[['nextAward',3],['details',0],['reportBack',7],['again',2],['skipReport',6]])
 await page.click('#keyDone')
 await h.tap(9)
 assert(!h.sent.some(m=>m.type==='start'))
 await h.tap(2)
 await h.el('modal').waitFor()
 await h.tap(1)
 assert(await h.el('modal').isVisible())
 await h.tap(4)
 await h.el('modal').waitFor({state:'hidden'})
 assert.match(await h.el('padHorizontal').textContent(),/RS →/)
 assert.equal(await h.el('bottom [data-pad=start]').textContent(),'A')
}
async function checkSpectator(url){
 const viewer=await player(url,'Ben',false,true)
 const {page,el,tap,sent}=viewer
 await el('alert').waitFor()
 await page.keyboard.press('F2')
 await page.click('#keyGamepad')
 await bindPhase(page,'Watch',[['ranks',0]])
 await page.click('#keyDone')
 await tap(3)
 assert(await el('rankPanel').isHidden())
 await tap(0)
 await el('rankPanel').waitFor()
 assert.equal(await el('bottom .watchHint kbd').textContent(),'A')
 await tap(0)
 await el('rankPanel').waitFor({state:'hidden'})
 assert(!sent.some(m=>m.type==='input'||m.type==='pause'))
 await page.close()
 console.log('PASS custom spectator ranking without player input')
}
async function rebind(h,g){
 const {page}=h
 const slot=(action,index=0)=>'#keyRows [data-action="'+action+'"] [data-slot="'+index+'"]'
 const label=(p,id)=>p.evaluate(id=>PARTY.keys.padLabel('kickring',id),id)
 const assign=async(action,code,index)=>{
  await page.click(slot(action,index))
  await page.selectOption('#keyNote select',code)
 }
 await page.keyboard.press('F2')
 await page.click('#keyGamepad')
 assert.equal(await label(page,'sprint'),'RT / RB')
 await assign('shoot','Pad0')
 assert.equal(await label(page,'play'),'X')
 await assign('sprint','remove',1)
 await assign('sprint','Pad4',1)
 await assign('pause','Pad8')
 await assign('tackle','Pad6')
 await page.click(slot('right',1))
 await page.evaluate(()=>window.input({axes:[0,0,1,0]}))
 await page.waitForFunction(()=>PARTY.keys.padLabel('kickring','right').includes('RS'))
 await page.evaluate(()=>window.input({}))
 await page.click(slot('ranks'))
 await page.evaluate(()=>window.input({buttons:[10]}))
 await page.waitForFunction(()=>PARTY.keys.padLabel('kickring','ranks')==='L3')
 await page.evaluate(()=>window.input({}))
 await page.click('#keyDone')
 assert.equal(await label(g.page,'shoot'),'X')
 assert.equal(await h.el('bottom [data-pad=shoot]').textContent(),'A')
 await h.input({buttons:[0,4],axes:[0,0,.61,0]})
 await until(()=>h.last().shoot&&!h.last().a&&h.last().run&&h.last().x===.5,'remapped shoot, sprint, right stick')
 await h.input({buttons:[2,5],axes:[1,0]})
 await until(()=>!h.last().shoot&&h.last().a&&!h.last().run&&!h.last().x,'old mappings released')
 const tackles=h.sent.filter(m=>m.tackle).length
 await h.tap(6)
 assert.equal(h.sent.filter(m=>m.tackle).length,tackles+1)
 await h.tap(10)
 await h.el('rankPanel').waitFor()
 await h.tap(10)
 await h.tap(8)
 await h.el('overlay').waitFor()
 await h.tap(8)
 assert(await h.el('overlay').isVisible(),'a short tap must not abandon the match')
 await h.tap(0)
 await h.el('overlay').waitFor({state:'hidden'})
 await h.el('help').click()
 assert.equal(await h.el('body [data-pad=sprint]').textContent(),'RT / LB')
 await h.tap(4)
 await h.el('modal').waitFor({state:'hidden'})
 console.log('PASS custom buttons, stick, swap, secondary, live hints, controls and guest isolation')
}
async function main(){
 const url=await server.ready
 browser=await chromium.launch({channel:'chrome',headless:true})
 const h=await player(url,'Anna',true)
 const g=await player(url.replace('127.0.0.1','localhost'),'Max',false)
 await g.tap(9)
 assert(!g.sent.some(m=>m.type==='start'))
 await configureMenus(h)
 await h.el('goalMs [data-value="2050"].active').waitFor()
 assert(await g.el('goalMs [data-value="1050"]').isDisabled())
 await h.el('goalMs [data-value="1050"]').click()
 await g.el('goalMs [data-value="1050"].active').waitFor()
 await h.tap(13)
 await h.tap(13)
 await h.input({axes:[0,0,1,0]})
 await h.input()
 await h.el('ballCount [data-value="2"].active').waitFor()
 await h.el('goalOption').waitFor({state:'hidden'})
 await h.tap(12)
 await h.tap(12)
 await h.tap(14)
 await h.el('minutes [data-value="60"].active').waitFor()
 // The shared setup screen hides the footer until kick-off.
 await h.el('minutes.padFocus').waitFor()
 await h.el('roster .mine .ace').waitFor()
 await h.el('readyAll:enabled').click()
 await h.el('start:enabled:not([inert])').waitFor()
 await h.input({buttons:[0]})
 await h.el('hud').waitFor()
 await h.el('bottom.gamepad .padHints b').waitFor()
 await h.el('table .mine .ace').waitFor()
 await wait(150)
 assert(!h.sent.some(m=>m.a),'holding Anpfiff must not trigger the combined action')
 await h.input()
 await g.el('hud').waitFor()
 assert.equal(h.sent.filter(m=>m.type==='start').length,1)
 await h.input({buttons:[0],axes:[.61,0],trigger:.4})
 await until(()=>h.last()?.a&&h.last().run&&h.last().x===.5,'analog movement, A, RT')
 await h.input({buttons:[2,5,12,14],axes:[1,0]})
 await until(()=>h.last().shoot&&!h.last().a&&h.last().run&&h.last().x===-1&&h.last().y===-1,'D-pad, X, RB')
 await h.input({buttons:[1],axes:[.12,.1]})
 await wait(400)
 assert.equal(h.sent.filter(m=>m.tackle).length,1)
 const packets=h.sent.filter(m=>m.type==='input')
 assert(packets.every((m,i)=>Number.isSafeInteger(m.seq)&&m.seq>(packets[i-1]?.seq||0)))
 assert.deepEqual(h.last(),{type:'input',round:1,seq:packets.at(-1).seq,x:0,y:0,a:false,shoot:false,tackle:false,run:false})
 await h.input({buttons:[0,7],axes:[1,0]})
 await h.input({connected:false})
 await until(()=>!h.last().a&&!h.last().run&&!h.last().x,'disconnect')
 await g.input({axes:[0,1]})
 await until(()=>g.last()?.y===1,'guest movement')
 await g.tap(9)
 assert(!g.sent.some(m=>m.type==='pause'))
 await h.input({buttons:[3]})
 await h.el('rankPanel').waitFor()
 await h.input()
 await h.tap(3)
 await h.el('rankPanel').waitFor({state:'hidden'})
 await h.input({buttons:[9]})
 await h.el('overlay').waitFor()
 await wait(200)
 assert.equal(h.sent.filter(m=>m.type==='pause').length,1)
 await h.input()
 await h.tap(0)
 await h.el('overlay').waitFor({state:'hidden'})
 await h.el('help').click()
 await h.input({buttons:[0,9],axes:[1,0]})
 assert(!h.last().a&&!h.last().x)
 assert.equal(h.sent.filter(m=>m.type==='pause').length,2)
 await h.tap(4)
 await h.el('modal').waitFor({state:'hidden'})
 await h.page.keyboard.down('d')
 await until(()=>h.last().x===1,'keyboard fallback')
 await h.page.keyboard.up('d')
 await keyboardActions(h)
 await rebind(h,g)
 await checkSpectator(url.replace('127.0.0.1','localhost'))
 if(process.argv.includes('--full')){
  await h.el('results').waitFor({timeout:95000})
  await h.tap(6)
  for(let i=0;i<4&&await h.el('again').isHidden();i++){
   await h.el('nextAward:enabled').waitFor()
   await h.tap(3)
  }
  await h.el('again').waitFor()
  await h.tap(0)
  await h.el('statistics').waitFor()
  assert.equal(await h.el('statTable caption').textContent(),'Tore + Bonus − Gegentore = Punkte')
  const balances=await h.el('statTable tbody tr').evaluateAll(rows=>rows.map(r=>r.cells[2].textContent))
  assert(balances.length>=2)
  for(const text of balances){
   const parts=text.match(/^(\d+) \+ (\d+) − (\d+) = (−?\d+)$/)
   assert(parts,text)
   assert.equal(+parts[1]+Number(parts[2])-parts[3],Number(parts[4].replace('−','-')))
  }
  await h.tap(7)
  await h.el('statistics').waitFor({state:'hidden'})
  // The result screen starts a fresh readiness vote for the rematch.
  await h.el('readyAll:enabled').click()
  await h.page.waitForFunction(()=>PARTY.ready?.all)
  await h.tap(2)
  await h.el('results').waitFor({state:'hidden'})
  await h.el('hud').waitFor()
  console.log('PASS full round, ceremony, statistics and rematch')
 }
 await h.page.reload()
 await h.page.waitForSelector('#profile',{state:'attached'})
 await h.page.waitForFunction(()=>PARTY.keys.padLabel('kickring','shoot')==='A')
 assert.equal(await h.page.evaluate(()=>PARTY.keys.padLabel('kickring','right')),'Kreuz → / RS →')
 // Profile restoration precedes the game socket handshake. F2 is blocked by the loading dialog.
 await h.el('hud').waitFor()
 await h.page.locator('#roomLoad').waitFor({state:'hidden'})
 await h.page.keyboard.press('F2')
 await h.page.click('#keyGames [data-bind=kickring]')
 await h.page.click('#keyGamepad')
 await h.page.click('#keyReset')
 assert.equal(await h.page.evaluate(()=>PARTY.keys.padLabel('kickring','shoot')),'X')
 const phaseLabels=()=>h.page.evaluate(()=>[PARTY.keys.padLabel('kickringMenu','start'),PARTY.keys.padLabel('kickringReport','again')])
 assert.deepEqual(await phaseLabels(),['A','X'])
 await h.page.click('[data-layout=kickringMenu]')
 await h.page.click('#keyReset')
 assert.deepEqual(await phaseLabels(),['Start','X'])
 await h.page.click('[data-layout=kickringReport]')
 await h.page.click('#keyReset')
 assert.deepEqual(await phaseLabels(),['Start','Start'])
 assert.equal(await h.page.evaluate(()=>PARTY.keys.label('kickring','play')),'Leertaste')
 assert.equal(await h.page.evaluate(()=>PARTY.keys.label('kickring','shoot')),'U / O')
 console.log('PASS saved Gamepad profile and independent reset')
 // Simulate an existing profile that already assigned both new defaults.
 await h.page.evaluate(()=>{
  const key='lancade.keys.v1.anna'
  const saved=JSON.parse(localStorage.getItem(key))
  const keys=saved.bindings.kickring
  delete keys.shoot
  delete keys.tackle
  keys.play=['Space','KeyJ']
  keys.ranks=['KeyK',null]
  localStorage.setItem(key,JSON.stringify(saved))
 })
 await h.page.reload()
 await h.el('hud').waitFor()
 const actions=await h.page.evaluate(()=>['play','ranks','shoot','tackle'].map(id=>PARTY.keys.codes('kickring',id)))
 assert.deepEqual(actions.slice(0,2),[['Space','KeyJ'],['KeyK']])
 assert.equal(new Set(actions.flat()).size,5)
 console.log('PASS old Kickring profile with J and K already assigned')
 assert.deepEqual(errors,[])
 console.log('PASS Kickring gamepad: setup, host/guest, movement, actions, disconnect, ranks, pause, help and keyboard')
}
main().catch(e=>{console.error(e,errors,server.log());process.exitCode=1})
 .finally(async()=>{await browser?.close();await server.close()})
