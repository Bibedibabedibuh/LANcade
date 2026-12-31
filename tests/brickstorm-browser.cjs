const {chromium}=require('playwright')
const readyAll=require('./ready-all.cjs')
const {spawn}=require('node:child_process')
const path=require('node:path')
const assert=require('node:assert/strict')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const errors=[]
let browser,state
const ready=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),15000)
  server.stderr.on('data',d=>errors.push(String(d)))
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
const snap=(p,name)=>p.screenshot({path:'shots/brickstorm-'+name+'.png',fullPage:true})
async function checkRendering(page,player){
  await page.evaluate(async player=>{
    const {draw,queue,drawPreview}=await import('./render.js')
    const {spritesFor}=await import('./art.js')
    const {CORE}=await import('./pieces.js')
    const check=(ok,message)=>{if(!ok)throw Error(message)}
    check(getComputedStyle(document.querySelector('#sky')).objectFit==='cover','arena keeps its aspect ratio')
    for(const size of [12,24,36]){
      const sheet=spritesFor(size)
      check(sheet===spritesFor(size)&&sheet.length===15,'reuse all tile materials')
      check(sheet.slice(1).every(t=>t.width===size&&t.height===size),'native sprite resolution')
      const designs=Array.from({length:6},(_,style)=>spritesFor(size,style))
      for(let id=1;id<=11;id++){
        check(new Set(designs.map(s=>s[id].toDataURL())).size===6,'distinct styles for piece '+id+' at '+size)
      }
      check(designs.every(s=>s.slice(12).every((t,i)=>t===sheet[12+i])),'preserve boulder, debris and floor')
    }
    const preview=document.createElement('canvas')
    preview.width=600;preview.height=168
    drawPreview(preview,{ghost:false})
    const plain=preview.toDataURL()
    drawPreview(preview,{ghost:true})
    check(plain!==preview.toDataURL(),'settings preview shows landing position')
    drawPreview(preview,{ghost:false,symbols:true})
    check(plain!==preview.toDataURL(),'settings preview shows symbols')
    const c=document.createElement('canvas'),g=c.getContext('2d')
    c.width=120;c.height=240
    let stamps=0,clears=0
    const stamp=g.drawImage.bind(g),clear=g.clearRect.bind(g)
    g.drawImage=(...args)=>{stamps++;stamp(...args)}
    g.clearRect=(...args)=>{clears++;clear(...args)}
    const redraw=(p,main=false)=>{stamps=0;draw(c,p,main);return stamps>0}
    player.core=-1
    check(redraw(player)&&!redraw({...player}),'idle rival should reuse the canvas')
    c.dispatchEvent(new Event('contextrestored'))
    check(redraw(player),'restored rival needs pixels')
    check(redraw({...player,x:player.x+1}),'moving rival')
    const magic={...player,grid:btoa(atob(player.grid).slice(0,-1)+String.fromCharCode(CORE|1))}
    check(redraw(magic)&&redraw(magic),'buried core must keep pulsing')
    const shield={...player,effects:{Schild:1000}}
    check(redraw(shield)&&redraw(shield)&&redraw(player)&&!redraw(player),'shield transition')
    check(redraw(player,true)&&redraw(player,true),'always redraw main')
    queue(c,[1,2]);queue(c,[1,2])
    check(clears===1,'reuse preview')
    queue(c,[1,2],1,0);queue(c,[1,2],1,0);queue(c,[])
    check(clears===4,'animated preview and blackout')
    queue(c,[1,2],1,-1,true)
    check(c.width===600&&clears===5,'portrait finale')
    const arcs=[],arc=g.arc.bind(g)
    g.arc=(x,y,r,...args)=>{arcs.push([r,g.getLineDash().length]);arc(x,y,r,...args)}
    for(const width of [120,360]){
      c.width=width;c.height=width*2
      arcs.length=0
      draw(c,{...player,blast:{x:0,y:19,time:42}})
      const [[inner,solid],[outer,dashed]]=arcs.slice(-2)
      check(Math.abs(inner-width*.3)<.1&&outer===2*inner,'blast radii must scale with cells')
      check(!solid&&dashed&&!g.getLineDash().length,'only the settling wave is dashed')
    }
    const old=window.lcPersonal
    try{
      const next=document.createElement('canvas'),queues=new Set(),fields=new Set()
      for(let blockStyle=0;blockStyle<6;blockStyle++){
        window.lcPersonal={blockStyle}
        queue(next,[3,11])
        queues.add(next.toDataURL())
        draw(c,player)
        fields.add(c.toDataURL())
      }
      check(queues.size===6&&fields.size===6,'rival and queue cache must follow block style')
      window.lcPersonal={...old,ghost:false}
      draw(c,player,true)
      const pixel=()=>g.getImageData((player.x+1)*36+18,player.ghost*36+18,1,1).data[2]
      const empty=pixel()
      window.lcPersonal.ghost=true
      draw(c,player,true)
      check(pixel()>empty,'ghost interior is brighter only when enabled')
      const samples=()=>[player.y,player.ghost].map(y=>
        Array.from(g.getImageData(player.x*36,y*36,144,36).data).join())
      const clear=samples()
      const tiles=btoa(String.fromCharCode(6).repeat(20))
      draw(c,{...player,flash:{time:480,rows:[player.y,player.ghost],tiles}},true)
      check(samples().every((row,i)=>row===clear[i]),'clear flash must spare active piece and landing cells')
      const {fallingRows}=await import('./row-clear.js')
      const flash={rows:[16,18],tiles}
      const source=fallingRows(flash,40)
      check(source[17]===15&&source[18]===17&&source[19]===19,'non-adjacent rows slide independently')
      check(fallingRows(flash,250)[17]>15&&fallingRows(flash,250)[17]<17,'stack in motion')
      check(!fallingRows(flash,300)&&!fallingRows({...flash,chain:true},40),'no stale shift or fake cascade')
      const green=(age,x)=>{
        draw(c,{...player,flash:{...flash,time:520-age}},true)
        return g.getImageData(x*36+18,16*36+8,1,1).data[1]
      }
      check(green(40,4)>150,'filled line is visible')
      check(green(156,4)<green(156,0)-60,'middle clears before the ends')
      check(green(400,0)<100,'no stale line after the flash')
      const grid=mode=>{
        window.lcPersonal.grid=mode
        draw(c,player,true)
        return g.getImageData(36,8*36+10,1,1).data[2]
      }
      const off=grid(2),dim=grid(0),high=grid(1)
      check(high>dim&&dim>off&&grid(2)===off,'cached well tracks grid contrast and off')
    }finally{window.lcPersonal=old}
  },{...player,type:1,x:3,y:1,rotation:0,ghost:12})
}
// Replay real simulation frames at a fixed moment to check the otherwise random attacks.
async function preview(url){
  const {Match,defaults}=await import('../app/games/brickstorm/match.mjs')
  const {CORE}=await import('../app/public/brickstorm/pieces.js')
  const m=new Match(['Ada','Mika','Bo'].map((name,i)=>({name,id:'p'+i,handicap:2+i})),
    {...defaults,arena:3,sudden:true,minutes:1})
  m.elapsed=3000
  const [a,b]=m.players
  a.board.inventory=['Schild','Zeitmaschine','Meteoritenschauer']
  const page=await browser.newPage({viewport:{width:1280,height:760}})
  page.setDefaultTimeout(4500)
  page.on('pageerror',err=>errors.push(err.message))
  await page.addInitScript(()=>{
    const keys={hold:'Leertaste',drop:'↑',slot1:'1',slot2:'2',slot3:'3',left:'A / ←',right:'D / →',up:'W',down:'S / ↓',ccw:'E / Z',target:'Q'}
    window.PARTY={host:true,portrait(){},gameSocket:()=>new WebSocket('ws://'+location.host+'/socket/brickstorm'),
      keys:{label:(_,action)=>keys[action],action:(_,code)=>({Digit1:'slot1',Digit2:'slot2',Numpad3:'slot3',ArrowRight:'right',ArrowLeft:'left',ArrowUp:'drop',KeyQ:'target'})[code]}}
    const connect=AudioNode.prototype.connect
    window.meters=[]
    window.fxNotes=0
    const buses=[]
    AudioNode.prototype.connect=function(node,...args){
      if(node===buses[1])window.fxNotes++
      if(node===this.context.destination){
        buses.push(this)
        const meter=this.context.createAnalyser()
        window.meters.push(meter)
        connect.call(this,meter)
      }
      return connect.call(this,node,...args)
    }
  })
  let send,decision
  await page.routeWebSocket('**/socket/brickstorm',ws=>{
    send=(game=m,scoreChoice)=>ws.send(JSON.stringify({...game.view(),options:game.options,gameNo:1,scoreChoice}))
    ws.onMessage(raw=>{
      if(JSON.parse(raw).type==='scoreChoice'){
        decision=JSON.parse(raw)
        return send(decisionGame)
      }
      const {action,column}=JSON.parse(raw)
      m.input(a,action,undefined,column)
      send()
    })
    ws.send(JSON.stringify({you:a.id}))
    send()
  })
  await page.goto(url+'brickstorm/')
  await page.locator('#field').waitFor()
  const framesOfSlots=()=>page.locator('#slots button').evaluateAll(buttons=>buttons.map(b=>getComputedStyle(b).borderTopColor))
  const greenFrame='rgb(69, 237, 148)',redFrame='rgb(255, 83, 105)'
  assert.deepEqual(await framesOfSlots(),[greenFrame,greenFrame,redFrame])
  await checkRendering(page,m.view().players[0])
  await page.locator('nav .sound').click()
  assert.equal(await page.locator('#track').inputValue(),'-4')
  await page.locator('#audio form button').click()
  await page.waitForFunction(()=>window.meters.length===2)
  await page.waitForFunction(()=>window.meters[1].context.state==='running')
  await page.evaluate(()=>window.fxNotes=0)
  for(const time of [-3000,-2000,-1000,0]){
    m.elapsed=time
    send()
    send()
    await page.waitForFunction(n=>window.fxNotes===n,time===0?16:(4+time/1000)*2)
  }
  m.elapsed=3000
  await page.evaluate(()=>window.fxNotes=0)
  a.board.inventory=['Schild','Laser','Zeitlupe']
  send()
  await page.locator('#slots button').nth(1).filter({hasText:'Spalte löschen'}).waitFor()
  await page.keyboard.press('2')
  await page.locator('#aim').waitFor()
  await snap(page,'laser')
  await page.setViewportSize({width:390,height:844})
  // The responsive leaderboard applies its media-query change on the next state.
  const mediaFrame=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  await mediaFrame()
  send()
  await page.locator('#playingRanks').waitFor({state:'hidden'})
  const portraitField=await page.locator('#field').boundingBox()
  a.board.chance={ms:40,rows:1}
  send()
  await page.locator('#chance').filter({hasText:'0,1 s'}).waitFor()
  for(const id of ['chance','aim']){
    const hint=page.locator('#'+id)
    assert.ok(await hint.isVisible())
    assert.ok(await hint.evaluate(el=>el.scrollWidth<=el.clientWidth))
  }
  assert.deepEqual(await page.locator('#field').boundingBox(),portraitField)
  a.board.chance=null
  send()
  await page.setViewportSize({width:1280,height:760})
  await mediaFrame()
  send()
  await page.locator('#playingRanks').waitFor()
  await page.keyboard.press('Escape')
  assert.equal(a.board.inventory[1],'Laser')
  await page.keyboard.press('2')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowUp')
  await page.locator('#slots button').nth(1).filter({hasText:'—'}).waitFor()
  assert.equal(a.board.beam.column,5)
  assert.ok(await page.evaluate(()=>window.fxNotes>=5))
  await page.keyboard.press('Numpad3')
  await page.locator('#slots button').last().filter({hasText:'—'}).waitFor()
  assert.ok(![greenFrame,redFrame].includes((await framesOfSlots())[2]),'empty slot is neutral')
  assert.ok(a.board.effects.Zeitlupe)
  await page.keyboard.press('1')
  await page.locator('#field.shield').waitFor()
  assert.ok(await page.evaluate(()=>window.fxNotes>=10))
  a.board.effects={}
  a.board.beam=null
  a.board.inventory=['Schild','Zeitmaschine','Meteoritenschauer']
  send()
  const screens=[[1280,760],[1024,680],[844,390],[390,804],[360,640]]
  async function measure(){
    const boxes=[]
    for(const [width,height] of screens){
      await page.setViewportSize({width,height})
      const box=await page.locator('#center').boundingBox()
      const nav=await page.locator('nav').boundingBox()
      assert.ok(box.y>=nav.y+nav.height,'Board overlaps header at '+width)
      const feedback=await page.locator('#feedback').boundingBox()
      assert.ok(feedback.y>=box.y+box.height,'Feedback covers blocks at '+width)
      assert.ok(feedback.y+feedback.height<=(await page.locator('#slots').boundingBox()).y,'Feedback overlaps inventory at '+width)
      boxes.push([width,box.x,box.y,box.width,box.height])
    }
    await page.setViewportSize({width:1280,height:760})
    return boxes
  }
  // Pin the leaderboard so the simulated resizes do not change the user's layout.
  await page.locator('#showRanks').click()
  await page.locator('#showRanks').click()
  send()
  await page.locator('#playingRanks').waitFor()
  const fieldBefore=await measure()
  // Compare the same grounded block at contact, during the pulse and near lock.
  const light=await page.evaluate(async player=>{
    const {draw}=await import('./render.js')
    const {shapes}=await import('./pieces.js')
    const c=document.createElement('canvas')
    c.width=360;c.height=720
    player.y=player.ghost
    const [x,y]=shapes[player.type][player.rotation].cells[0]
    return [0,150,300,480].map(lock=>{
      draw(c,{...player,lock},true)
      const pixel=c.getContext('2d').getImageData((x+player.x)*36+18,(y+player.y)*36+18,1,1)
      return pixel.data[0]+pixel.data[1]+pixel.data[2]
    })
  },m.view().players[0])
  assert.ok(light[0]<light[1]&&light[1]>light[2]&&light[3]>light[1],JSON.stringify(light))
  m.hit(b,'Meteoritenschauer',0,a)
  send()
  await page.locator('#counter').filter({hasText:/Meteoritenschauer.*Mika/}).waitFor()
  assert.equal(await page.locator('#counter i').evaluate(el=>el.style.width),'100%')
  await page.waitForFunction(()=>window.meters.some(m=>{
    const data=new Float32Array(m.fftSize)
    m.getFloatTimeDomainData(data)
    return data.some(n=>Math.abs(n)>.001)
  }))
  const fieldWarning=await measure()
  await snap(page,'attack')
  await page.setViewportSize({width:390,height:804})
  await snap(page,'phone-attack')
  assert.equal(await page.locator('#pad').count(),0)
  for(let i=0;i<34;i++)m.step(40)
  send()
  await page.locator('#counter').waitFor({state:'hidden'})
  a.board.inventory[2]=null
  send()
  await page.locator('#slots button').last().filter({hasText:'—'}).waitFor()
  const fieldImpact=await measure()
  console.log('Checking fixed board size across '+screens.length+' viewports')
  assert.deepEqual(fieldWarning,fieldBefore)
  assert.deepEqual(fieldImpact,fieldBefore)
  m.input(a,'slot2')
  send()
  await page.locator('#callout').filter({hasText:'ZEITSPRUNG'}).waitFor()
  a.board.effects.Schild=12000
  a.board.effects.Frost=1500
  a.board.effects.Nebel=3000
  a.board.effects.Spiegel=5000
  a.board.blast={x:4,y:18,time:400}
  send()
  await page.locator('#field.shield').waitFor()
  assert.deepEqual(await measure(),fieldBefore)
  m.elapsed=59960
  m.step(40)
  send()
  await page.locator('#timer.sudden').waitFor()
  assert.deepEqual(await measure(),fieldBefore)
  await page.locator('nav .sound').click()
  await page.locator('#nowPlaying').filter({hasText:/Tetris [ABC]/}).waitFor()
  await page.locator('#genre').selectOption('modern')
  await page.locator('#nowPlaying').filter({hasText:'Alarmstufe Rot'}).waitFor()
  await page.locator('#audio form button').click()
  const board=a.board
  a.message=''
  board.inventory.fill(null)
  board.effects={}
  board.anim={}
  board.blast=board.flash=null
  board.grid.fill(0)
  board.grid.fill(6,190,193)
  board.grid.fill(3,197)
  board.grid[190]|=CORE
  board.grid[181]=6
  board.spawn(1,1)
  board.y=9
  board.combo=1
  board.untilCore=2
  send()
  await page.locator('#coreHint').filter({hasText:'Magischer Kern'}).waitFor()
  await snap(page,'core')
  await page.evaluate(()=>window.fxNotes=0)
  // Observe the short pickup flight immediately, before the audio and DOM checks.
  const pickupFlight=page.waitForFunction(()=>{
    const c=document.querySelector('#trails')
    return c.width===innerWidth&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(n=>n>0)
  })
  board.input('drop')
  send()
  await pickupFlight
  await page.locator('#callout').filter({hasText:'COMBO ×2'}).waitFor()
  await page.locator('#notice').filter({hasText:'2 Extras'}).waitFor()
  assert.equal(await page.locator('#slots .charged').count(),2)
  await page.waitForFunction(()=>{
    const meter=window.meters[1],data=new Float32Array(meter.fftSize)
    meter.getFloatTimeDomainData(data)
    return data.some(n=>Math.abs(n)>.001)
  })
  const notes=await page.evaluate(()=>window.fxNotes)
  assert.ok(notes>3,'unique core chime replaces the regular row sound')
  board.tick(160,m.elapsed+160)
  send()
  await snap(page,'combo')
  assert.equal(await page.evaluate(()=>window.fxNotes),notes,'pickup plays once per event')
  assert.deepEqual(await measure(),fieldBefore)
  board.tick(1500,m.elapsed+1660)
  send()
  await page.locator('#slots .charged').waitFor({state:'hidden'})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.locator('nav .sound').click()
  await page.locator('#mute').click()
  await page.locator('#audio form button').click()
  board.grid.fill(1,190)
  board.grid[194]|=CORE
  board.resolve()
  send()
  await page.locator('#slots button.charged').last().waitFor()
  await page.evaluate(async player=>{
    const {draw}=await import('./render.js')
    const c=document.createElement('canvas')
    c.width=240;c.height=480
    const g=c.getContext('2d')
    const pixels=x=>g.getImageData(x,468,1,1).data.join()
    draw(c,{...player,flash:null})
    const edge=pixels(1),center=pixels(120)
    draw(c,player)
    if(edge===pixels(1)||center!==pixels(120))throw Error('reduced motion needs a steady edge marker only')
  },{...board.view(),id:'reduced'})
  assert.equal(await page.evaluate(()=>window.fxNotes),notes,'muted pickup')
  assert.equal(await page.locator('#slots .charged').evaluate(el=>el.getAnimations().length),0)
  assert.equal(await page.locator('#center :is(#callout,#notice,#aim)').count(),0)
  const {Chaos}=await import('../app/games/brickstorm/chaos.mjs')
  m.options.chaos=true;m.options.minutes=3
  const {chaosOptions}=await import('../app/public/brickstorm/chaos-options.js')
  for(const {key} of chaosOptions)m.options[key]=false
  m.chaos=Chaos.create(m.options)
  send()
  await page.locator('#eventBar').waitFor({state:'hidden'})
  m.options.chaosBlitzduell=true
  m.chaos=Chaos.create(m.options)
  m.sudden=false;m.elapsed=36000
  m.players[2].board.out=true
  m.chaos.update(30000,m.players)
  board.pickup=board.flash=null
  board.grid.fill(0)
  for(let y=4;y<20;y++)for(let x=0;x<10;x++){
    if(x===4||x===5||x===6||x===3||y<8&&x<8)continue
    board.grid[y*10+x]=1+(Math.floor(y/2)+Math.floor(x/2))%7
  }
  board.spawn(1,1)
  board.fever=8200
  board.effects.Stromausfall=8000
  m.step(40)
  send()
  await page.locator('#arena.finale').waitFor()
  await page.locator('#fever.hot').waitFor()
  await page.locator('#preview.blackout').waitFor()
  await page.locator('#chance').filter({hasText:'Letzte Chance'}).waitFor()
  await page.locator('#eventName').filter({hasText:'Blitzduell'}).waitFor()
  await page.mouse.move(2,2)
  await page.waitForTimeout(740)
  await snap(page,'fever')
  for(const [width,height] of screens){
    await page.setViewportSize({width,height})
    send()
    const mine=await page.locator('#field').boundingBox(),other=await page.locator('#east canvas').boundingBox()
    assert.ok(Math.abs(mine.height-other.height)<1&&Math.abs(mine.width-other.width)<1,JSON.stringify({width,mine,other}))
    assert.ok(Math.abs(mine.height-2*mine.width)<1,JSON.stringify({width,mine}))
    assert.ok(mine.x+mine.width<other.x&&other.x+other.width<=width,'final boards at '+width)
    if(width===390)await snap(page,'final-phone')
  }
  console.log('BRICKSTORM preview, rewind, audio signal and Sudden Death OK')
  await page.setViewportSize({width:1366,height:768})
  for(const reduced of [false,true]){
    await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'})
    await page.waitForFunction(value=>window.LANcadeMotion.matches===value,reduced)
    const game=new Match(Array.from({length:8},(_,i)=>({id:'p'+i,name:'Test '+i})),defaults)
    game.round=reduced?3:2
    game.elapsed=0
    const [me,target]=game.players
    send(game)
    await page.locator('.rival').nth(6).waitFor()
    const bounds=await page.locator('#field').boundingBox()
    for(const p of game.players)game.hit(p,'Störreihen',2)
    send(game)
    await page.locator('#counter').filter({hasText:'Störreihen ×2'}).waitFor()
    assert.equal(await page.locator('.rival .player-name').filter({hasText:'◷'}).count(),7)
    assert.equal(await page.locator('#sendEdge').isVisible(),!reduced)
    const edge=await page.locator('#attackEdge').boundingBox()
    assert.ok(edge.x+edge.width<=bounds.x)
    for(let i=0;i<5;i++)game.step(40)
    target.board.inventory[0]='Schild'
    game.input(target,'slot1')
    me.board.grid.fill(4,190)
    me.board.resolve()
    game.step(40)
    send(game)
    await page.locator('#counter').filter({hasText:'Störreihen ×1'}).waitFor()
    await page.locator('#notice').filter({hasText:'Test 1 blockt!'}).waitFor()
    assert.equal(await page.locator('#sendEdge').isVisible(),false)
    assert.equal(await page.locator('#outcome').isVisible(),false)
    assert.equal(await page.locator('#attackEdge').evaluate(el=>el.style.height),'5%')
    await page.waitForTimeout(460)
    assert.equal(await page.locator('#trails').evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(n=>n>0)),false)
    for(let i=0;i<69;i++)game.step(40)
    send(game)
    await page.locator('#outcome').filter({hasText:'Treffer · +1 Reihe'}).waitFor()
    assert.equal(await page.locator('#counter').isVisible(),false)
    assert.deepEqual(await page.locator('#field').boundingBox(),bounds)
    if(reduced)assert.equal(await page.locator('#attackEdge').evaluate(el=>el.getAnimations().length),0)
    for(let i=0;i<75;i++)game.step(40)
    game.hit(target,'Frost',0,me)
    send(game)
    await page.locator('#counter').filter({hasText:'Frost'}).waitFor()
    me.board.inventory[0]='Schild'
    game.input(me,'slot1')
    game.step(40)
    send(game)
    await page.locator('#outcome').filter({hasText:'Abgewehrt'}).waitFor()
    assert.equal(await page.locator('#attackEdge').getAttribute('data-kind'),'block')
    assert.equal(await page.locator('#counter').isVisible(),false)
    assert.deepEqual(await page.locator('#field').boundingBox(),bounds)
  }
  console.log('BRICKSTORM eight simultaneous attacks, partial counter, shield and reduced effects OK')
  for(const [width,height,reduced=false] of [...screens,[1280,760,true]]){
    await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'})
    await page.setViewportSize({width,height})
    // Let resize and motion preference events finish before the elimination.
    await page.waitForFunction(value=>window.LANcadeMotion.matches===value,reduced)
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
    const game=new Match(['Ada','Mika','Bo'].map((name,i)=>({name,id:'p'+i})),defaults)
    game.elapsed=1600
    game.round=width+(reduced?1:0)
    send(game)
    await page.locator('#arena:not(.finale) #field').waitFor()
    const field=await page.locator('#field').elementHandle()
    const before=await field.boundingBox()
    game.players[2].board.out=true
    game.step(40)
    send(game)
    await page.locator('#arena.finale').waitFor()
    const [start,mid,end]=await field.evaluate(canvas=>{
      const arena=canvas.closest('#arena')
      const animations=arena.getAnimations({subtree:true}).filter(a=>a.constructor===Animation)
      const frames=[0,270,540].map(ms=>{
        for(const a of animations){a.pause();a.currentTime=ms}
        const {x,y,width,height}=canvas.getBoundingClientRect()
        return {x,y,width,height,opacity:Number(getComputedStyle(document.getElementById('east')).opacity)}
      })
      for(const a of animations)a.finish()
      return frames
    })
    if(reduced)assert.deepEqual(start,end)
    else{
      for(const key of ['x','y','width','height']){
        assert.ok(Math.abs(start[key]-before[key])<.1,'continuous duel entry '+key+' at '+width)
        assert.ok(mid[key]>=Math.min(start[key],end[key])-.1&&mid[key]<=Math.max(start[key],end[key])+.1)
      }
      assert.ok(mid.width<start.width&&mid.width>end.width&&start.opacity===0&&mid.opacity>0&&mid.opacity<1&&end.opacity===1,
        JSON.stringify({width,start,mid,end}))
    }
  }
  console.log('BRICKSTORM continuous three-to-two duel entry OK')
  // An ordinary elimination keeps the well stationary. After the local
  // player loses, the live duel keeps the same surviving canvas and side.
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.waitForFunction(()=>!window.LANcadeMotion.matches)
  const liveGame=new Match(Array.from({length:5},(_,i)=>({id:'p'+i,name:'Live '+i})),{...defaults,goal:'score'})
  liveGame.elapsed=2400
  liveGame.round=9
  send(liveGame)
  await page.locator('.rival').nth(3).waitFor()
  const originalField=await page.locator('#field').boundingBox()
  const eliminate=id=>{
    liveGame.players.find(p=>p.id===id).board.out=true
    liveGame.step(40)
    send(liveGame)
  }
  eliminate('p4')
  await page.locator('.rival.out').waitFor()
  assert.deepEqual(await page.locator('#field').boundingBox(),originalField)
  assert.equal(await page.locator('.rival.out').evaluate(b=>getComputedStyle(b).transitionProperty),'opacity')
  eliminate('p0')
  await page.locator('#watch').waitFor()
  await page.waitForTimeout(1100)
  send(liveGame)
  const pair=page.locator('#pair canvas')
  await pair.nth(1).waitFor()
  const survivor=await pair.nth(1).elementHandle()
  eliminate(await pair.first().getAttribute('data-id'))
  await page.locator('#duel h2').filter({hasText:'Finale'}).waitFor()
  assert.ok(await survivor.evaluate(c=>document.querySelectorAll('#pair canvas')[1]===c))
  eliminate(await pair.first().getAttribute('data-id'))
  await page.locator('#duel h2').filter({hasText:'Letztes Feld'}).waitFor()
  assert.ok(await survivor.evaluate(c=>document.querySelector('#pair canvas')===c&&c.parentElement.getAnimations().length>0))
  await page.waitForFunction(()=>!document.querySelector('#play > canvas[data-id]'))
  console.log('BRICKSTORM stable multiplayer well, live pair replacement and last field OK')
  // Score Attack continues after the last opponent falls. Seek the actual
  // CSS transitions so the assertions do not depend on screenshot timing.
  let round=10,decisionGame
  for(const [width,height,reduced=false] of [...screens,[1280,760,true]]){
    await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'})
    await page.setViewportSize({width,height})
    if(width===1024||width===390)await page.locator('#showRanks').click()
    const game=new Match([{id:'p0',name:'Ada'},{id:'p1',name:'Mika'}],{...defaults,goal:'score'})
    game.round=round++
    game.elapsed=1200
    send(game)
    await page.locator('#arena.finale:not(.solo) #east canvas').waitFor()
    const mine=await page.locator('#field').boundingBox()
    const other=await page.locator('#east canvas').boundingBox()
    const opponent=await page.locator('#east canvas').elementHandle()
    game.players[1].board.out=true
    game.step(40)
    send(game)
    await page.locator('#arena.solo').waitFor()
    assert.ok(await opponent.evaluate(c=>c.isConnected),'retain the rival canvas for the fade')
    const frames=await page.evaluate(()=>{
      const field=document.querySelector('#field'),east=document.querySelector('#east')
      const animations=document.querySelector('#arena').getAnimations({subtree:true})
        .filter(a=>['translate','visibility','opacity'].includes(a.transitionProperty))
      return [0,240,610,920].map(ms=>{
        for(const a of animations){a.pause();a.currentTime=ms}
        const {x,y,width,height}=field.getBoundingClientRect()
        return {x,y,width,height,opacity:Number(getComputedStyle(east).opacity)}
      })
    })
    const [start,fade,move,end]=frames
    assert.ok(frames.every(f=>f.y===mine.y&&Math.abs(f.width-mine.width)<.001&&f.height===mine.height),'fixed size at '+width)
    assert.equal(start.x,mine.x)
    assert.equal(fade.x,mine.x)
    assert.equal(end.opacity,0)
    if(reduced)assert.ok(frames.every(f=>f.x===mine.x))
    else{
      assert.ok(fade.opacity>0&&fade.opacity<1)
      assert.ok(move.x>start.x&&move.x<end.x)
      assert.ok(Math.abs(end.x-(mine.x+other.x)/2)<1,JSON.stringify({width,mine,other,frames}))
    }
    game.input(game.players[0],'drop')
    send(game)
    await page.locator('#score').filter({hasText:/[1-9]/}).waitFor()
    assert.ok(Math.abs((await page.locator('#field').boundingBox()).x-end.x)<.001)
    if(width===1280&&!reduced)await snap(page,'duel-won')
    if(width===1280||width===390){
      decisionGame=game
      send(game,{id:'p0',win:!reduced,ms:10000})
      await page.locator('#scorePrompt').waitFor()
      assert.equal(await page.locator('#continueScore').evaluate(b=>b===document.activeElement),true)
      if(reduced)await page.keyboard.press('Escape')
      else if(width===390)await page.locator('#finishScore').click()
      else{
        await snap(page,'score-choice')
        await page.keyboard.press('Enter')
      }
      await page.locator('#scorePrompt').waitFor({state:'hidden'})
      assert.deepEqual(decision,{type:'scoreChoice',finish:width===390,round:game.round,gameNo:1})
    }
  }
  console.log('BRICKSTORM duel fade, smooth centering, next drop and reduced motion OK')
  await page.close()
}
async function run(){
  const url=await ready
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({viewport:{width:1280,height:800}})
  const guest=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  for(const p of [host,guest]){
    p.setDefaultTimeout(7500)
    p.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
    p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  }
  let roomSocket
  host.on('websocket',ws=>{
    if(!ws.url().endsWith('/socket/brickstorm'))return
    roomSocket=ws
    ws.on('framereceived',({payload})=>{
      const m=JSON.parse(payload)
      if(m.phase)state=m
    })
  })
  await preview(url)
  // Saved cycle settings should become random picks within the original genre.
  for(const [p,track] of [[host,-3],[guest,-1]])await p.addInitScript(track=>{
    if(!localStorage.getItem('brickstorm.audio.v1'))localStorage.setItem('brickstorm.audio.v1',JSON.stringify({track}))
  },track)
  await host.addInitScript(()=>{
    window.pad={connected:true,mapping:'standard',axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[null,window.pad]})
  })
  await host.goto(url)
  const padSlot=(action,index=0)=>host.locator('#keyRows [data-action="'+action+'"] [data-slot="'+index+'"]')
  const padLayout=()=>host.evaluate(()=>PARTY.keys.padLayout('brickstorm'))
  const openPad=async()=>{
    await host.click('#lobbyKeys')
    await host.click('[data-bind=brickstorm]')
    await host.click('#keyGamepad')
  }
  await host.waitForSelector('#profile')
  await host.bringToFront()
  await openPad()
  assert.equal(await host.locator('#keyRows [data-action]').count(),13)
  await padSlot('hold').click()
  await host.evaluate(()=>window.pad.buttons[0].pressed=true)
  await padSlot('hold').filter({hasText:'A'}).waitFor()
  await host.evaluate(()=>window.pad.buttons[0].pressed=false)
  assert.deepEqual((await padLayout()).up,[2])
  await padSlot('hold',1).click()
  await host.evaluate(()=>window.pad.axes=[0,0,.9,0])
  await padSlot('hold',1).filter({hasText:'RS →'}).waitFor()
  await host.evaluate(()=>window.pad.axes=[0,0,0,0])
  await padSlot('drop',1).click()
  await host.selectOption('#keyNote select','Pad10')
  await snap(host,'gamepad-settings')
  for(const [phase,changes] of [
    ['brickstormMenu',{up:3,start:10,ccw:11}],
    ['brickstormWatch',{up:11,right:5,hold:3}]
  ]){
    await host.click('[data-layout="'+phase+'"]')
    for(const [action,button] of Object.entries(changes)){
      await padSlot(action).click()
      await host.selectOption('#keyNote select','Pad'+button)
    }
  }
  await snap(host,'gamepad-watch')
  await host.click('#keyDone')
  await host.reload()
  await host.waitForSelector('#profile')
  assert.deepEqual((await padLayout()).hold,[0,37])
  assert.deepEqual((await padLayout()).drop,[12,10])
  await openPad()
  await padSlot('hold',1).click()
  await host.keyboard.press('Delete')
  assert.deepEqual((await padLayout()).hold,[0])
  await padSlot('hold').click()
  await host.keyboard.press('Escape')
  await host.click('#keyReset')
  assert.deepEqual((await padLayout()).hold,[2])
  assert.deepEqual((await padLayout()).drop,[12,6])
  assert.deepEqual(await host.evaluate(()=>PARTY.keys.padLayout('brickstormMenu').up),[3])
  assert.deepEqual(await host.evaluate(()=>PARTY.keys.padLayout('brickstormWatch').up),[11])
  await host.click('#keyKeyboard')
  assert.equal(await padSlot('hold').textContent(),'Leertaste')
  await host.click('#keyDone')
  await guest.goto(url.replace('127.0.0.1','localhost'))
  await guest.fill('#nick','Mika');await guest.click('#saveName')
  await host.getByText('2 online').waitFor()
  await guest.click('#lobbyKeys')
  await guest.click('[data-bind=brickstorm]')
  await guest.click('#keyGamepad')
  await guest.click('[data-action=hold] [data-slot="0"]')
  await guest.selectOption('#keyNote select','Pad11')
  assert.deepEqual(await guest.evaluate(()=>PARTY.keys.padLayout('brickstorm').hold),[11])
  assert.deepEqual((await padLayout()).hold,[2])
  for(const [width,height] of [[320,600],[844,390],[390,844]]){
    await guest.setViewportSize({width,height})
    assert.ok(await guest.locator('#keyRows').evaluate(r=>{
      const d=r.closest('dialog')
      return r.clientHeight>=55&&r.scrollWidth<=r.clientWidth+1&&d.scrollWidth<=d.clientWidth+1&&d.scrollHeight<=d.clientHeight+1
    }),'Brickstorm gamepad layout '+width)
  }
  await guest.click('#keyDone')
  await snap(host,'lobby')
  const h=host.frameLocator('iframe'),g=guest.frameLocator('iframe')
  async function ceremony(frame,skip){
    await frame.locator('#results').waitFor()
    if(skip)await frame.locator('#skipReport').click()
    assert.ok(state.awards.length>=1)
    for(let i=0;i<=state.awards.length;i++){
      await frame.locator('#nextAward:enabled').click()
      if(i===0)await frame.locator('#medals span').first().waitFor()
    }
  }
  await host.click('[data-game=brickstorm] .enter')
  await h.locator('#start:disabled').waitFor()
  const tab=async(frame,index)=>index===2?frame.locator('#room-page-2').scrollIntoViewIfNeeded():frame.locator('.room-tab').nth(index).click()
  await tab(h,1)
  assert.equal(await h.locator('#powerChoices input:checked').count(),24)
  const tip=h.locator('#lc-hint')
  assert.deepEqual(await h.locator('#powerChoices label').evaluateAll(rows=>rows.map(row=>row.dataset.tip)),
    await h.locator('#items small').allTextContents())
  await h.locator('#powerRules summary').click()
  await h.locator('#powerChoices label').first().hover()
  await tip.filter({hasText:'Radius 3'}).waitFor()
  await h.locator('#powerMutation').hover()
  await tip.filter({hasText:'Extraformen'}).waitFor()
  await h.locator('#powerMutation').focus()
  await host.keyboard.press('Tab')
  await tip.filter({hasText:'Löscht eine Spalte'}).waitFor()
  await h.locator('#powerLaser').uncheck()
  await h.locator('#powerCount').filter({hasText:'23 / 24'}).waitFor()
  await snap(host,'powers')
  await h.locator('#powerLaser').check()
  const rules=[['feverMode','Fever','10 Sekunden'],['comeback','Comeback','untersten spielbaren Reihen'],['finale','Finale','45 Sekunden']]
  for(const [id] of rules){
    const box=h.locator('#'+id)
    assert.ok(await box.isChecked())
    await box.uncheck()
    await h.locator('#'+id+':not(:checked)').waitFor({state:'attached'})
  }
  await snap(host,'rules-options')
  assert.ok(await h.locator('#chaosSettings').isHidden())
  await h.locator('#chaos').check()
  const chaosSummary=h.locator('#chaosSettings summary')
  await chaosSummary.click()
  await h.locator('#chaosErdbeben').uncheck()
  await h.locator('#chaosCount').filter({hasText:'7 / 8'}).waitFor()
  assert.equal(await h.locator('#chaosChecks input:checked').count(),7)
  assert.ok(!await h.locator('#chaosErdbeben').isChecked())
  await h.locator('#chaosErdbeben').check()
  await h.locator('#chaosBlitzduell').hover()
  await tip.filter({hasText:'1.000 Punkte'}).waitFor()
  await snap(host,'chaos-events')
  await tab(h,0)
  await h.locator('[value=classic]').click()
  await tab(h,1)
  await h.locator('#chaosKernschmelze:disabled:not(:checked)').waitFor()
  await tab(h,0)
  await h.locator('[value=storm]').click()
  await tab(h,1)
  await h.locator('#chaosKernschmelze:enabled:checked').waitFor()
  for(const input of await h.locator('#chaosChecks input').all())await input.uncheck()
  await h.locator('.room-tab').nth(2).click()
  await h.locator('[data-topic=mode]>summary').click()
  await h.locator('#chaosEmpty').waitFor()
  await tab(h,1)
  await h.locator('#chaosGoldrausch').check()
  await chaosSummary.click()
  await h.locator('#chaos').uncheck()
  for(const [id,,hint] of rules){
    const control=h.locator('#'+id)
    assert.ok(!await control.isChecked())
    await control.hover()
    await tip.filter({hasText:hint}).waitFor()
    await control.check()
  }
  await h.locator('.room-tab').nth(2).click()
  await h.locator('[data-topic=extra]>summary').click()
  await h.locator('#menu .help').click()
  await h.locator('#titleGuide summary').click()
  assert.equal(await h.locator('#titleList p').count(),23)
  await h.locator('#close').click()
  await tab(h,1)
  await snap(host,'menu')
  const tips=h.locator('#setup .choices button,#settings select,#options input[data-tip]:not(#powerChoices input)')
  assert.equal(await tips.count(),27)
  for(const control of await tips.all())assert.ok((await control.getAttribute('data-tip')).length>35)
  await h.locator('#chain').hover()
  await tip.filter({hasText:'einzelne Quadrate'}).waitFor()
  await snap(host,'tooltip')
  await tab(h,0)
  await h.locator('#speed').hover()
  await tip.filter({hasText:'30 Sekunden'}).waitFor()
  await h.locator('button[value=battle]').hover()
  await tip.filter({hasText:'4 Störreihen'}).waitFor()
  await tab(h,1)
  await h.locator('#same').focus()
  await host.keyboard.press('Tab')
  await tip.filter({hasText:'Sonderformen'}).waitFor()
  await host.keyboard.press('Escape')
  await tip.waitFor({state:'hidden'})
  await h.locator('.room-tabs .room-sound').click()
  assert.equal(await h.locator('.room-choice #genre').inputValue(),'tetris')
  assert.equal(await h.locator('#track option').count(),4)
  assert.equal(await h.locator('#track').inputValue(),'-4')
  assert.equal(await h.locator('#speaker,#voiceVolume,#testVoice').count(),0)
  await h.locator('.room-tabs .room-sound[aria-pressed=false]').waitFor()
  await h.locator('.room-tabs .room-sound').click()
  const soundtrack=h.locator('.room-choice #track'),genre=h.locator('.room-choice #genre')
  await soundtrack.selectOption({label:'Zufällig'})
  await h.locator('#nowPlaying').filter({hasText:/Tetris [ABC]/}).waitFor({state:'attached'})
  await genre.selectOption('modern')
  assert.equal(await h.locator('#track option').count(),10)
  await soundtrack.selectOption({label:'Zufällig'})
  assert.doesNotMatch(await h.locator('#nowPlaying').textContent(),/Tetris/)
  await genre.selectOption('tetris')
  assert.equal(await soundtrack.inputValue(),'-4')
  await genre.selectOption('modern')
  assert.equal(await soundtrack.inputValue(),'-5')
  await soundtrack.selectOption('-2')
  await snap(host,'audio')
  const pad=async (button,pressed=true)=>h.locator('#field').evaluate((_,[i,value])=>{
    window.pad.buttons[i].pressed=value
    return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))
  },[button,pressed])
  const tapPad=async i=>{await pad(i);await pad(i,false)}
  // The shared lobby exposes bot settings on each seat.
  async function seatField(label,frame=h){
    const select=frame.getByLabel(label,{exact:true})
    if(!await select.isVisible())await select.locator('..').locator('.room-seat-toggle').click()
    return select
  }
  const seat=async(label,value)=>(await seatField(label)).selectOption(value)
  await host.bringToFront()
  await tab(h,2)
  await h.locator('#add').focus()
  await pad(15,false)
  await tapPad(0)
  await host.waitForTimeout(100)
  assert.equal(await h.locator('#count').textContent(),'1 / 12')
  await tapPad(3)
  await h.locator('.room-lobby-count').filter({hasText:'2/12'}).waitFor()
  const botName=i=>h.locator('#roster .room-bot-name').nth(i).textContent()
  async function removeFirstBot(){
    const remove=h.getByLabel((await botName(0))+' entfernen',{exact:true})
    await remove.click()
    // Wait for the updated roster before reading the next bot's name.
    await remove.waitFor({state:'detached'})
  }
  const firstBot=await botName(0)
  const botLevel=await seatField('Stufe '+firstBot)
  await botLevel.focus()
  await tapPad(15)
  await botLevel.locator('option:checked[value="2"]').waitFor({state:'attached'})
  await h.locator('#add').click()
  await h.locator('.room-lobby-count').filter({hasText:'3/12'}).waitFor()
  const secondBot=await botName(1)
  await tab(h,0)
  await h.locator('[value=classic]').click()
  await h.locator('#strength:disabled').hover()
  await tip.filter({hasText:'In Klassisch'}).waitFor()
  await readyAll(browser)
  await tapPad(10)
  await h.locator('#field').waitFor()
  await h.locator('#banner').waitFor({state:'hidden'})
  await pad(9,false)
  await tapPad(9)
  await h.locator('#guide').waitFor()
  assert.match(await h.locator('#padNavigation').textContent(),/Bestätigen mit Y/)
  assert.match(await h.locator('#padSpectator').textContent(),/R3 wechselt/)
  await tapPad(11)
  await h.locator('#guide').waitFor({state:'hidden'})
  assert.ok(await h.locator('#fast').isHidden())
  // The target key and the spectator speed key share Y. Crossing the knockout
  // while holding Y must not start fast-forward until the next deliberate press.
  await pad(3)
  for(let i=0;i<20;i++)await host.keyboard.press('ArrowUp')
  await h.locator('#spectator').waitFor()
  assert.equal(await h.locator('#fast').getAttribute('aria-pressed'),'false')
  await pad(3,false)
  await tapPad(0)
  assert.ok(await h.locator('#spectator').isVisible())
  await tapPad(5)
  await h.locator('#finalName').filter({hasText:firstBot}).waitFor()
  await tapPad(5)
  await h.locator('#finalName').filter({hasText:secondBot}).waitFor()
  await tapPad(11)
  await h.locator('#spectator').waitFor()
  await tapPad(3)
  await h.locator('#timer[data-speed*="60×"]').waitFor()
  // Wait for the authoritative fast-forward snapshot even if rendering stalls.
  // The deterministic room test separately checks the exact 60x simulation rate.
  const {elapsed:before,gameNo,round}=state
  await roomSocket.waitForEvent('framereceived',{timeout:1500,predicate:({payload})=>{
    const frame=JSON.parse(payload)
    return frame.gameNo===gameNo&&frame.round===round&&frame.fast&&frame.elapsed-before>=2400
  }})
  await h.locator('#fast').filter({hasText:'Normaltempo'}).click()
  await h.locator('#timer[data-speed=""]').waitFor()
  await h.locator('#abort').click()
  await h.locator('#stop').click()
  await tab(h,2)
  for(let i=1;i<=2;i++)await removeFirstBot()
  await tab(h,0)
  await h.locator('[value=storm]').click()
  await tab(h,1)
  await h.locator('#chaos').check()
  for(const [id] of rules)await h.locator('#'+id).uncheck()
  await guest.click('[data-game=brickstorm] .enter')
  await tab(g,2)
  await g.getByText('Mika · du').waitFor()
  await tab(g,1)
  assert.equal(await g.locator('#powerChoices input:disabled').count(),24)
  assert.equal(await g.locator('#genre').inputValue(),'modern')
  assert.equal(await g.locator('#track').inputValue(),'-5')
  await g.locator('#powerRules summary').click()
  await g.locator('#powerChoices label').first().locator('b').hover()
  await g.locator('#lc-hint').filter({hasText:'Radius 3'}).waitFor()
  await g.locator('#chaos:checked:disabled').waitFor()
  await g.locator('#chaosSettings summary').click()
  await g.locator('#chaosGoldrausch:checked:disabled').waitFor()
  assert.equal(await g.locator('#chaosChecks input:disabled:not(:checked)').count(),7)
  await g.locator('#chaosBlitzduell').scrollIntoViewIfNeeded()
  await snap(guest,'phone-chaos')
  await g.locator('#chaosSettings summary').click()
  for(const [id] of rules)await g.locator('#'+id+':disabled:not(:checked)').waitFor()
  await tab(h,0)
  await tab(g,0)
  assert.equal(await h.locator('#scenes canvas').count(),8)
  assert.equal(await h.locator('#gallery').count(),0)
  await snap(host,'arenas')
  await h.locator('#scenes button').filter({hasText:'Frozen Peak'}).click()
  await g.locator('#scenes button[aria-pressed=true]').filter({hasText:'Frozen Peak'}).waitFor()
  await h.locator('#nowPlaying').filter({hasText:'Wolkenhafen'}).waitFor({state:'attached'})
  assert.equal(await g.locator('#scenes button:disabled').count(),8)
  await snap(guest,'arenas-mobile')
  await tab(h,2)
  await tab(g,2)
  await seat('Handicap von Host','3')
  assert.ok(await g.getByLabel('Handicap von Mika').isDisabled())
  await seatField('Handicap von Host',g)
  await g.locator('.handicap:has(option[value="3"]:checked)').waitFor()
  await g.locator('#start').waitFor({state:'hidden'})
  await snap(guest,'phone-menu')
  await g.locator('.room-tab').nth(2).click()
  await g.locator('[data-topic=extra]>summary').click()
  await g.locator('#settingTips').click()
  await g.locator('#settingGuide').waitFor()
  assert.equal(await g.locator('#settingGuide dd').count(),27)
  await g.locator('#settingGuide dd').filter({hasText:'Bei Gleichstand bekommen alle Schnellsten'}).waitFor()
  for(const [,,hint] of rules)await g.locator('#settingGuide dd').filter({hasText:hint}).first().waitFor()
  await g.locator('#settingGuide dt').filter({hasText:'Sudden Death'}).scrollIntoViewIfNeeded()
  await snap(guest,'phone-tips')
  await g.locator('#settingGuide button').click()
  await h.locator('[value=team]').click()
  await tab(h,1)
  await h.locator('#auto').check()
  await h.locator('#sudden').check()
  await tab(h,2)
  await h.locator('#fill').click()
  await h.locator('.room-lobby-count').filter({hasText:'12/12'}).waitFor()
  for(const team of [0,1])assert.equal(state.players.filter(p=>p.team===team).length,6)
  const teamBot=await botName(0)
  await seat('Stufe '+teamBot,'2')
  await seat('Handicap von '+teamBot,'5')
  await seat('Handicap von Mika','1')
  await snap(host,'team')
  const startBox=await h.locator('#start').boundingBox()
  assert.ok(startBox.y+startBox.height<=800,'Start button outside viewport')
  await readyAll(browser)
  await h.locator('#start').click()
  await h.locator('#field').waitFor()
  await g.locator('#field').waitFor()
  for(const frame of [h,g])assert.ok(await frame.locator('#fever').isHidden())
  assert.equal(await h.locator('#focusName abbr').textContent(),'H3')
  assert.equal(await g.locator('#focusName abbr').textContent(),'H1')
  assert.equal(await h.locator('.rival abbr').count(),2)
  assert.equal(await h.locator('.rival.target abbr').textContent(),'H1')
  assert.equal(await h.locator('#target abbr').textContent(),'H1')
  assert.equal(await h.locator('.rival .player-name[title*="'+teamBot+' · Handicap"] abbr').textContent(),'H5')
  assert.equal(await g.locator('.rival abbr[title="Handicap 3"]').count(),1)
  assert.deepEqual(state.players.slice(0,4).map(p=>Buffer.from(p.grid,'base64').filter(Boolean).length),[27,9,45,0])
  await h.locator('#playingRanks').waitFor()
  assert.equal(await h.locator('#scoreRows>div').count(),13)
  await g.locator('#showRanks').click()
  await g.locator('#playingRanks').waitFor()
  await snap(guest,'phone-rank')
  await g.locator('#showRanks').click()
  await h.locator('nav .sound').click()
  await h.getByText('Wolkenhafen',{exact:true}).waitFor()
  await h.locator('#audio form button').click()
  await h.locator('#banner').waitFor({state:'hidden'})
  assert.equal(state.players[0].type,state.players[1].type)
  assert.deepEqual(state.players[0].next,state.players[1].next)
  assert.equal(state.players[2].cpu,2)
  assert.equal(await h.locator('.rival').count(),11)
  assert.equal(await h.locator('#hold kbd').textContent(),'Leertaste')
  assert.equal(await h.locator('[data-key=drop]').count(),0)
  await host.keyboard.press('c')
  await host.keyboard.press('ShiftLeft')
  await host.waitForTimeout(140)
  assert.equal(state.players[0].hold,0)
  const beforeHold=state.players[0]
  await host.keyboard.press('Space')
  await h.locator('#hold:disabled').waitFor()
  assert.equal(state.players[0].hold,beforeHold.type)
  assert.equal(state.players[0].grid,beforeHold.grid)
  await host.keyboard.press('ArrowUp')
  await g.locator('#field').press('ArrowUp')
  await g.locator('#score').filter({hasText:/[1-9]/}).waitFor()
  await h.locator('#score').filter({hasText:/[1-9]/}).waitFor()
  await h.locator('.rival.enemy:not(.target)').first().click()
  await h.getByText('Fixiert').waitFor()
  assert.equal(await h.locator('#target abbr').count(),0)
  assert.notEqual(state.players.find(p=>p.id===state.players[0].target).team,state.players[0].team)
  await host.waitForTimeout(2100)
  assert.ok(state.players.some(p=>p.cpu!==undefined&&p.score>0))
  assert.ok(await h.locator('#scoreRows .own').count())
  await snap(host,'play');await snap(guest,'phone')
  await guest.setViewportSize({width:844,height:390})
  await snap(guest,'landscape')
  await guest.setViewportSize({width:390,height:844})
  const viewer=await browser.newPage({viewport:{width:1280,height:800}})
  viewer.setDefaultTimeout(7500)
  viewer.on('pageerror',err=>errors.push(err.message))
  await viewer.goto(url.replace('127.0.0.1','localhost'))
  await viewer.fill('#nick','Beobachter');await viewer.click('#saveName')
  await viewer.click('[data-game=brickstorm] .enter')
  const v=viewer.frameLocator('iframe')
  await v.locator('#pair canvas').nth(1).waitFor()
  assert.equal(await v.locator('#liveRows button').count(),12)
  await snap(viewer,'watch')
  await viewer.setViewportSize({width:390,height:844})
  await snap(viewer,'watch-mobile')
  await v.locator('#liveRows button').first().click()
  await v.locator('#field').waitFor()
  await v.locator('#watch').click()
  await v.locator('#spectator').waitFor()
  await viewer.close()
  await h.locator('#abort').click();await h.locator('#stop').click()
  await h.locator('.room-player-keys').click()
  await host.locator('[data-bind=brickstorm][aria-pressed=true]').waitFor()
  await host.click('#keyDone')
  assert.equal(await h.getByLabel('Handicap von Host').inputValue(),'3')
  await tab(h,1)
  for(const [id] of rules)await h.locator('#'+id).check()
  await tab(h,2)
  await seat('Handicap von Host','0')
  await seat('Handicap von Mika','0')
  for(let i=1;i<=10;i++)await removeFirstBot()
  await tab(h,0)
  await h.locator('[value=last]').click()
  await h.locator('[value=classic]').click()
  await readyAll(browser)
  await h.locator('#start').click()
  await h.locator('#field').waitFor()
  await h.locator('#banner').waitFor({state:'hidden'})
  await snap(host,'duel')
  assert.equal(await h.locator('#play .player-name abbr').count(),0)
  await host.bringToFront()
  await h.locator('#field').click()
  await pad(0,false)
  await pad(0)
  await h.locator('#hold kbd').filter({hasText:'X'}).waitFor()
  await host.waitForTimeout(250)
  assert.equal(state.players[0].rotation,1)
  await pad(0,false)
  await pad(1)
  await pad(1,false)
  await host.waitForTimeout(140)
  assert.equal(state.players[0].rotation,0)
  // Rebind during a live duel. Capture must never send a move to the board.
  await host.click('#gameKeys')
  await host.click('#keyGamepad')
  await padSlot('hold').click()
  await host.selectOption('#keyNote select','Pad0')
  await h.locator('#hold kbd').filter({hasText:'A'}).waitFor()
  assert.equal(await host.evaluate(()=>window.PARTY.keys.padLabel('brickstorm','up')),'X')
  assert.equal(await host.evaluate(()=>window.PARTY.keys.label('brickstorm','up')),'W')
  await host.click('#keyDone')
  await pad(0,false)
  await tapPad(2)
  await host.waitForTimeout(140)
  assert.equal(state.players[0].rotation,1)
  assert.equal(state.players[0].hold,0)
  await tapPad(0)
  await h.locator('#hold:disabled').waitFor()
  await pad(14)
  await host.waitForTimeout(280)
  assert.ok(state.players[0].x<=2)
  await h.locator('#field').evaluate(()=>{window.pad.connected=false})
  await h.locator('#hold kbd').filter({hasText:'Leertaste'}).waitFor()
  await host.waitForTimeout(120)
  const stoppedX=state.players[0].x
  await host.waitForTimeout(200)
  assert.equal(state.players[0].x,stoppedX)
  await h.locator('nav .help').click()
  assert.equal(await h.locator('#diagnosticsEnabled').isChecked(),false)
  await h.locator('#diagnosticsEnabled').check()
  await h.locator('#close').click()
  await h.locator('#field').click()
  await host.keyboard.press('w')
  await h.locator('#latency').filter({hasText:/#\d+ · \d+ ms · Netz ≈ \d+ ms/}).waitFor()
  assert.equal(state.players[0].rotation,1)
  await host.keyboard.press('ArrowUp')
  await h.locator('#score').filter({hasText:/[1-9]/}).waitFor()
  assert.equal(state.players[0].rotation,0)
  assert.ok(Buffer.from(state.players[0].grid,'base64').some(Boolean))
  await h.locator('#field').evaluate(()=>{window.pad.buttons[14].pressed=false;window.pad.connected=true})
  await pad(6)
  await host.waitForTimeout(260)
  const droppedGrid=state.players[0].grid
  await host.waitForTimeout(240)
  assert.equal(state.players[0].grid,droppedGrid)
  assert.ok(Buffer.from(droppedGrid,'base64').filter(Boolean).length===8)
  await pad(6,false)
  await h.locator('nav .help').click()
  await h.locator('#timingCount').filter({hasText:'3 Züge · 0 blockiert · 0 unbestätigt'}).waitFor()
  assert.equal(await h.locator('#timingTable tbody tr').count(),5)
  assert.equal(await h.locator('#timingTable').getByText('–',{exact:true}).count(),0)
  await snap(host,'diagnostics')
  await h.locator('#diagnosticsEnabled').uncheck()
  assert.equal(await h.locator('#latency').isHidden(),true)
  await h.locator('#diagnosticsEnabled').check()
  await h.locator('#timingCount').filter({hasText:'0 Züge'}).waitFor()
  await h.locator('#diagnosticsEnabled').uncheck()
  await h.locator('#close').click()
  await h.locator('#field').click()
  for(let i=0;i<20;i++)await host.keyboard.press('ArrowUp')
  await ceremony(h,true)
  await h.locator('.champ').filter({hasText:'Mika'}).waitFor()
  await snap(host,'results')
  await h.locator('#details').click()
  await h.locator('#statistics table').waitFor()
  for(const title of ['Messi','Abrissbirne','Panikspieler','Phönix','Pazifist','Dauerbrenner','Fotofinish','Eiskalt','Architekt','Underdog','Nerven aus Stahl','Doppelagent','Serientäter']){
    assert.equal(await h.locator('#statTable tbody th').filter({hasText:title}).count(),1)
  }
  await h.locator('#statTable tbody th').filter({hasText:'Fotofinish'}).scrollIntoViewIfNeeded()
  await h.locator('#statTable tr').filter({hasText:'Panikspieler'}).locator('.star').waitFor()
  await snap(host,'stats')
  await h.locator('#statistics form button').click()
  await h.locator('#again').click()
  await h.locator('#start').waitFor()
  assert.equal(await h.getByLabel('Handicap von Mika').inputValue(),'1')
  // The random handicap holes sometimes yield an extra clear on the first drop.
  await h.locator('[value=score]').click()
  await tab(h,1)
  await h.locator('#sudden:disabled').waitFor()
  await tab(h,2)
  await seat('Handicap von Host','9')
  await seat('Handicap von Mika','0')
  await readyAll(browser)
  await h.locator('#start').click()
  await h.locator('#field').waitFor()
  await h.locator('#banner').waitFor({state:'hidden'})
  await h.locator('nav .sound').click()
  await h.getByText('Finale · Gewitterfront').waitFor()
  await h.locator('#audio form button').click()
  for(let i=0;i<20;i++)await host.keyboard.press('ArrowUp')
  await h.locator('#spectator').waitFor()
  await host.waitForTimeout(2800)
  for(let i=0;i<20;i++)await guest.keyboard.press('ArrowUp')
  await g.locator('#roundFinish:visible,#scorePrompt[open]').first().waitFor()
  if(await g.locator('#scorePrompt').isVisible()){
    await g.locator('#continueScore').click()
    await g.locator('#scorePrompt').waitFor({state:'hidden'})
    for(let i=0;i<20;i++)await guest.keyboard.press('ArrowUp')
  }
  await Promise.all([h,g].map(frame=>frame.locator('#roundFinish').waitFor()))
  await host.waitForTimeout(500)
  await snap(host,'round-finish')
  await h.locator('#skipReport').click()
  const {standings}=await import('../app/public/brickstorm/standings.js')
  const leaderAt=paid=>standings(state.players,'score',state.awards,paid)[0].id
  const leaderName=paid=>state.players.find(p=>p.id===leaderAt(paid)).name
  await h.locator('#ranks>div:nth-child(2)').filter({hasText:leaderName(0)}).waitFor()
  await h.locator('#nextAward:enabled').click()
  for(const frame of [h,g]){
    await frame.locator('#ranks>div:nth-child(2)').filter({hasText:leaderName(1)}).waitFor()
    if(leaderAt(0)!==leaderAt(1))await frame.locator('#ranks .up').waitFor()
  }
  await host.waitForTimeout(500)
  await snap(host,'overtake')
  for(let i=0;i<state.awards.length;i++)await g.locator('#nextAward:enabled').click()
  // Later awards (e.g. Architect) can reverse the first overtake.
  const totals=state.players.map(p=>({p,points:p.score+state.awards.filter(a=>a.id===p.id).reduce((s,a)=>s+a.points,0)}))
  const winner=totals.sort((a,b)=>b.points-a.points)[0].p
  await h.locator('.champ').waitFor()
  for(const {p,points} of totals){
    const row=h.locator('#ranks .rankLine').filter({hasText:p.name})
    const values=await row.locator(':scope > span').allTextContents()
    assert.equal(Number(values[1].replace(/\D/g,'')),points-p.score)
    assert.equal(Number(values[2].replace(/\D/g,'')),points)
  }
  assert.ok(state.places[0].includes(winner.id))
  await h.locator('.champ').filter({hasText:winner.name}).waitFor()
  await h.locator('#again').click()
  await h.locator('#start').waitFor()
  await host.click('#back')
  await host.click('#seriesMode')
  for(let i=0;i<2;i++)await host.click('[data-game=brickstorm] .enter')
  await host.click('#publishPlan')
  await host.click('#accept')
  await host.click('[data-priority="0"]')
  await guest.click('[data-priority="0"]')
  await guest.locator('.rankRow:not(.waiting)').nth(1).waitFor()
  await host.click('#seriesStart')
  await h.locator('#start:enabled').waitFor()
  await h.locator('[value=classic]').click()
  await readyAll(browser)
  await h.locator('#start').click()
  await h.locator('#field').waitFor()
  await h.locator('#banner').waitFor({state:'hidden'})
  for(let i=0;i<20;i++)await host.keyboard.press('ArrowUp')
  await ceremony(g,false)
  await g.locator('.champ').filter({hasText:'Mika'}).waitFor()
  await host.locator('#seriesStart').waitFor({timeout:10000})
  const ranks=await host.locator('#series .rankRow').allTextContents()
  assert.match(ranks[0],/Mika.*10/)
  await host.click('#seriesStart')
  await h.locator('#start:enabled').waitFor()
  await tab(g,2)
  await g.getByText('Mika · du').waitFor()
  assert.deepEqual(errors,[])
  console.log('BRICKSTORM browser OK')
}
run().catch(e=>{console.error(e,errors);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
