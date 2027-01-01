const {chromium}=require('playwright')
const readyAll=require('./ready-all.cjs')
const {spawn}=require('node:child_process')
const path=require('node:path')
const assert=require('node:assert/strict')
const WebSocket=require('../app/node_modules/ws')
const {once}=require('node:events')
const guests=[]
async function join(url,i){
  const {origin}=new URL(url.replace('127.0.0.1','localhost'))
  const res=await fetch(origin)
  await res.text()
  const Cookie=res.headers.get('set-cookie').split(';')[0]
  function connect(id){
    const ws=new WebSocket(origin.replace('http','ws')+'/socket/'+id,{origin,headers:{Cookie}})
    guests.push(ws)
    return ws
  }
  const party=connect('party')
  await once(party,'open')
  const named=new Promise(resolve=>party.on('message',raw=>{
    const m=JSON.parse(raw)
    if(m.type==='me'&&m.name)resolve()
  }))
  party.send(JSON.stringify({type:'name',name:'Spieler '+i}))
  await named
  const player=connect('panic')
  player.party=party
  await once(player,'open')
  return player
}
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
let browser,state
const errors=[]
const ready=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),12000)
  server.stderr.on('data',d=>errors.push(String(d)))
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
const snap=(p,name)=>p.screenshot({path:'shots/panic-'+name+'.png',fullPage:true})
async function run(){
  const url=await ready
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'no-preference'})
  const guest=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  for(const p of [host,guest]){
    p.setDefaultTimeout(6500)
    p.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
    p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  }
  let swaps=0
  host.on('websocket',ws=>{
    if(ws.url().endsWith('/socket/panic'))ws.on('framesent',({payload})=>{
      if(JSON.parse(payload).action==='swap')swaps++
    })
    if(ws.url().endsWith('/socket/panic'))ws.on('framereceived',({payload})=>{
      const m=JSON.parse(payload)
      if(m.phase)state=m
    })
  })
  await host.goto(url)
  await guest.goto(url.replace('127.0.0.1','localhost'))
  await guest.fill('#nick','Mika');await guest.click('#saveName')
  await host.getByText('2 online').waitFor()
  await snap(host,'lobby')
  const h=host.frameLocator('iframe'),g=guest.frameLocator('iframe')
  const seats=n=>h.locator('.room-lobby-count').filter({hasText:new RegExp('^'+n+'\\s*/\\s*12$')}).waitFor()
  const botLevel=async(n,level)=>{
    const row=h.locator('#botList .room-member').nth(n-1)
    const field=row.getByLabel(/^Stufe BOT /)
    await field.waitFor()
    await field.selectOption(String(level))
    await field.locator('option:checked').filter({hasText:['Leicht','Mittel','Schwer'][level]}).waitFor({state:'attached'})
  }
  async function waitState(condition){
    const end=Date.now()+6500
    while(!condition(state)){
      if(Date.now()>end)throw Error('Missing game state: '+condition)
      await host.waitForTimeout(20)
    }
  }
  const options=async(page=host)=>{
    await page.frameLocator('iframe').locator('#modes').waitFor()
  }
  const add=()=>host.click('[data-game=panic] .enter')
  await add()
  await h.locator('#start').waitFor()
  await options()
  assert.equal(await h.locator('#guide #code').count(),0)
  assert.equal(await h.getByRole('button',{name:/Einladen/i}).count(),0)
  await host.click('#share')
  await host.locator('#invite[open]').waitFor()
  await host.click('#invite .x')
  await host.locator('#invite').waitFor({state:'hidden'})
  assert.equal(await h.locator('#speed option').count(),99)
  assert.equal(await h.locator('#guide :is(#directions,#swapKey)').count(),0)
  const checkGuide=async(frame,goal)=>{
    await frame.locator('[aria-controls="room-page-help"]').click()
    const play=frame.locator('details[data-topic=mode]')
    if(!await play.evaluate(el=>el.open))await play.locator('summary').click()
    const guide=play.locator('#guide p,.room-scoring p').filter({hasText:goal})
    await guide.waitFor()
    const text=await guide.textContent()
    await frame.locator('[aria-controls="room-page-0"]').click()
    assert.match(await frame.locator(".room-quick-guide > p").textContent(),/waagerecht oder senkrecht/)
    assert.doesNotMatch(text,/Gamepad|Strg|W A S D|Wische/i)
  }
  // Inject a standard pad in a non-zero slot in this isolated browser.
  await host.bringToFront()
  await h.locator('body').evaluate(el=>{
    const pad={index:1,connected:true,axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))}
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[null,pad.connected?pad:null]})
    el.pad=pad
  })
  const pad=async(buttons=[],axes=[0,0],connected=true)=>{
    await h.locator('body').evaluate(async(el,{buttons,axes,connected})=>{
      el.pad.axes=axes;el.pad.connected=connected
      el.pad.buttons.forEach((b,i)=>b.pressed=buttons.includes(i))
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    },{buttons,axes,connected})
  }
  await h.locator('body.pad-connected').waitFor()
  await checkGuide(h,/110 Punkte/)
  assert.equal(await h.locator('#gameLevel option').count(),3)
  await h.locator('#gameLevel').selectOption('2')
  await h.locator('#speed').selectOption('4')
  await h.locator('[aria-controls="room-page-help"]').click()
  const currentRules=h.locator('details[data-topic=options]')
  if(!await currentRules.evaluate(el=>el.open))await currentRules.locator('>summary').click()
  await currentRules.getByText('6 Farben · 3 s Rettung').waitFor()
  await currentRules.getByText('13,34 s pro Reihe').waitFor()
  await h.locator('[aria-controls="room-page-0"]').click()
  await h.locator('#addBot').click()
  await seats(2)
  await botLevel(1,2)
  await h.locator('#balanceToggle').click()
  const cpuName=i=>h.locator('#botList .bot-name').nth(i).textContent()
  const initialBot=await cpuName(0)
  await h.getByLabel('Handicap '+initialBot,{exact:true}).selectOption('-10')
  await h.locator('#balanceSummary').filter({hasText:initialBot+' −10 %'}).waitFor()
  await snap(host,'handicap')
  await h.locator('#balanceReset').click()
  await h.locator('#balanceSummary').filter({hasText:'Alle normal'}).waitFor()
  await h.locator('#balanceToggle').click()
  await snap(host,'menu')
  await readyAll(browser)
  await h.locator('#start').click()
  await h.locator('#banner').waitFor({state:'visible'})
  await h.locator('#banner').waitFor({state:'hidden'})
  assert.equal(state.mode,'time')
  assert.ok(state.players.every(p=>p.level===4&&p.grace===3000))
  assert.equal(state.players[1].cpuLevel,2)
  // Render the rare high tiers at fixed simulation times, including the
  // compact message when the stack reaches the top of the field.
  await h.locator('#field').evaluate(async(field,p)=>{
    const {draw}=await import('/panic/render.js')
    const {popTiming,popAt}=await import('/panic/rules.js')
    const {sprites,miniSprite,scaledArt}=await import('/panic/art.js')
    const {tileArt}=await import('/panic/tile-sets.js')
    for(const id of [1,2,3,4,5,7,9]){
      for(const size of [16,62]){
        const tiles=new Set()
        for(let style=0;style<=5;style++){
          const tile=tileArt(id,style,size,size===16)
          if(tile!==tileArt(id,style,size,size===16))throw Error('Tile cache miss')
          tiles.add(tile.toDataURL())
        }
        if(tiles.size!==6)throw Error('Missing design for tile '+id+' at '+size+'px')
      }
    }
    const panel=scaledArt(sprites[1],62)
    if(panel.width!==64||panel!==scaledArt(sprites[1],60)||scaledArt(sprites[1],200)!==sprites[1])
      throw Error('Unexpected sprite resolution or uncached level')
    // Narrow thumbnails use cached silhouettes. Even at that width the
    // player, zoom and final pair must retain full-size sprite artwork.
    const sample=document.createElement('canvas'),parent=document.createElement('div')
    parent.style.cssText='position:fixed;left:-600px;top:0'
    parent.append(sample);document.body.append(parent)
    const brush=sample.getContext('2d')
    let first
    brush.drawImage=image=>{first??=image}
    for(const [size,cls,main,finale,small] of [
      [90,'other',false,false,true],[130,'other',false,false,false],
      [90,'',true,false,false],[90,'',false,false,false],[90,'other',false,true,false]
    ]){
      sample.style.width=size+'px';sample.className=cls;parent.classList.toggle('finale',finale)
      first=null
      draw(sample,{...p,cells:'1'+'0'.repeat(71),motions:[],blocks:[],warnings:[]},0,0,main)
      if(first!==scaledArt(small?miniSprite(1):sprites[1],sample.width/6.2))
        throw Error('Incorrect tile detail at '+size+'px')
    }
    // Both layers share one plate. Metal needs a separate warning pattern.
    sample.className='';sample.style.width='310px'
    const plates=[]
    brush.drawImage=image=>plates.push(image)
    const empty={...p,cells:'0'.repeat(72),next:'000000',motions:[],warnings:[],rise:0}
    for(const type of [6,8,6])
      draw(sample,{...empty,blocks:[{i:36,w:6,h:2,type}]},0,0,false)
    if(plates.length!==6||plates[0]!==plates[1]||plates[0]!==plates[4]||plates[0]===plates[2])
      throw Error('Incorrect cached barrier layers')
    // A snapshot midway through the sweep shows colours on the bottom
    // only. Rebuilt upper cells must expose the plate, never a new tile.
    const sweep=popTiming(3,1,12,'royale',1)
    const group={...sweep,kind:'pop',chain:1,serial:1,indices:[42,43,44,...Array.from({length:12},(_,i)=>41-i)],
      count:3,cleared:3,colors:'111',left:3*sweep.interval,revealed:'123459000'}
    const tiles=[]
    brush.drawImage=(image,x,y,w)=>{if(w===100)tiles.push([image,x,y])}
    draw(sample,{...empty,blocks:[{i:36,w:6,h:2,type:6}],motions:[group]},0,0,false)
    if(tiles.length!==6||tiles.some(([image,x,y],i)=>x!==i*100||y!==0||
      image!==tileArt(+'954321'[i],0,sample.width/6.2)))throw Error('Incorrect sweep direction or retained layer')
    const motion=window.LANcadeMotion,original=motion.matches
    try{
      const timing=popTiming(3,1)
      const pop={...timing,kind:'pop',chain:1,serial:1,indices:[36,37,38],count:3,
        colors:'222',left:timing.duration-popAt(timing,1)+80}
      const strikes=reduced=>{
        motion.use(reduced)
        const c=document.createElement('canvas')
        c.style.width='310px';parent.append(c)
        const g=c.getContext('2d')
        let count=0
        g.stroke=()=>count++
        draw(c,{...empty,blocks:[],serial:1,motions:[pop],online:true},500,0,true)
        return count
      }
      if(strikes(false)!==strikes(true)+1)throw Error('Incorrect pre-pop rim or reduced motion')
    }finally{motion.use(original)}
    parent.remove()
    const canvas=document.createElement('canvas')
    canvas.id='chainSample'
    canvas.style.cssText='position:fixed;top:0;left:0;width:310px;height:660px;z-index:999'
    document.body.append(canvas)
    const ctx=canvas.getContext('2d'),labels=[]
    const text=ctx.fillText.bind(ctx)
    ctx.fillText=(value,...args)=>{labels.push(String(value));text(value,...args)}
    for(const [chain,title] of [[2,'KETTE ×2'],[3,'KETTE ×3'],[4,'KETTE ×4'],[5,'FANTASTISCH!'],[7,'UNGLAUBLICH!'],[10,'PANEL PANIC!']]){
      const timing=popTiming(3,1)
      const pop={...timing,kind:'pop',chain,serial:chain,indices:[36,37,38],count:3,cleared:1,
        colors:'222',bonus:1000,left:timing.duration-popAt(timing,1)-100}
      labels.length=0
      draw(canvas,{...p,serial:chain,motions:[pop],y:8,rise:0,cells:'0'.repeat(37)+'22'+p.cells.slice(39)},chain*3000,0,true)
      if(!labels.includes(title))throw Error('Missing chain label '+title)
    }
    const combo=document.createElement('canvas')
    combo.id='comboSample'
    combo.style.cssText=canvas.style.cssText
    combo.style.left='630px'
    document.body.append(combo)
    const comboCtx=combo.getContext('2d'),write=comboCtx.fillText.bind(comboCtx)
    comboCtx.fillText=(value,...args)=>{labels.push(String(value));write(value,...args)}
    const timing=popTiming(6,1)
    const hit={...timing,kind:'pop',chain:3,serial:11,indices:[42,43,44,48,49,50],
      count:6,cleared:0,colors:'111222',bonus:500,left:timing.duration-300}
    for(const reduced of [true,false]){
      motion.use(reduced)
      labels.length=0
      draw(combo,{...p,serial:11,motions:[hit],x:3,y:9,rise:0,
        cells:'0'.repeat(42)+'111345222451345251254315345251'},300,0,true)
      if(!['6','×3'].every(s=>labels.includes(s)))throw Error('Missing simultaneous count or chain card')
    }
    motion.use(original)
    const rescue=document.createElement('canvas')
    rescue.id='rescueSample'
    rescue.style.cssText=canvas.style.cssText
    rescue.style.left='315px'
    document.body.append(rescue)
    const high={...p,cells:'000000'+'010000'.repeat(5)+p.cells.slice(36),freeze:920,
      motions:[],rescue:{id:1,close:true,bonus:1000,left:1020}}
    const hud=rescue.getContext('2d'),hudText=hud.fillText.bind(hud)
    hud.fillText=(value,...args)=>{labels.push(String(value));hudText(value,...args)}
    draw(rescue,high,40000,0,true)
    if(!labels.includes('GERETTET!'))throw Error('Missing last-second rescue')
  },state.players[0])
  await h.locator('#chainSample').screenshot({path:'shots/panic-chain.png'})
  await h.locator('#comboSample').screenshot({path:'shots/panic-combo.png'})
  await h.locator('#rescueSample').screenshot({path:'shots/panic-rescue.png'})
  await h.locator('#rescueSample,#chainSample,#comboSample').evaluateAll(nodes=>nodes.forEach(n=>n.remove()))
  await host.waitForTimeout(2400)
  assert.ok(state.players[1].score>0)
  assert(await h.locator('#links').isHidden())
  await h.locator('#reset').click();await h.locator('#stop').click()
  await options()
  await h.locator('#clearBots').click()
  await seats(1)
  await h.locator('[data-mode=training]').click()
  await checkGuide(h,/Stapel.*anhebst/)
  await h.locator('#cpu').waitFor({state:'hidden'})
  assert(await h.locator('#speedRow').isHidden())
  await h.locator('#gameLevel').selectOption('1')
  await readyAll(browser)
  await pad([9]);await pad()
  await h.locator('#field').waitFor()
  // Cursor movement must not replace unrelated HUD nodes on every snapshot.
  await h.locator('#hud').evaluate(el=>{
    el.stableLabels=['score','chain','level','pause'].map(id=>document.getElementById(id).firstChild)
  })
  await host.keyboard.down('ArrowLeft')
  await waitState(s=>s.players[0].x===0&&s.players[0].cursorSeq>=2)
  await host.keyboard.up('ArrowLeft')
  assert.equal(state.players[0].x,0)
  assert.ok(state.players[0].cursorSeq>=2)
  assert(await h.locator('#hud').evaluate(el=>el.stableLabels.every(n=>n?.isConnected)))
  assert.equal(await h.locator('#swap small').textContent(),'Strg L / Strg R')
  await host.keyboard.press('Space')
  await host.keyboard.press('Enter')
  await host.waitForTimeout(100)
  assert.equal(swaps,0)
  await pad([2]);await pad()
  await h.getByText('Tausche das markierte Paar!').waitFor()
  await h.locator('#field').evaluate(c=>{
    const start=OscillatorNode.prototype.start
    c.tones=[]
    OscillatorNode.prototype.start=function(at){
      c.tones.push({hz:this.frequency.value,at})
      return start.call(this,at)
    }
    c.restoreAudio=()=>{OscillatorNode.prototype.start=start}
  })
  await host.keyboard.press('ControlLeft')
  await h.locator('#score').filter({hasText:/[1-9]/}).waitFor()
  // The first three PAL beats are 1.12, 1.28 and 1.44 s after recognition.
  await waitState(s=>!s.players[0].motions.some(m=>m.kind==='pop'&&m.serial===1))
  const tones=await h.locator('#field').evaluate(c=>{c.restoreAudio();return c.tones})
  assert.equal(tones.filter(t=>t.hz===286).length,1,'one click for the confirmed exchange')
  const beats=tones.filter(t=>[390,458,526].includes(t.hz))
  assert.ok(beats.length>=3,JSON.stringify(tones))
  assert.ok(beats[0].hz<beats[1].hz&&beats[1].hz<beats[2].hz)
  assert.ok(Math.abs(beats[2].at-beats[0].at-.32)<.09,JSON.stringify(beats))
  assert.equal(swaps,1)
  await host.keyboard.press('ControlRight')
  await host.waitForTimeout(100)
  assert.equal(swaps,2)
  await pad([15])
  await waitState(s=>s.players[0].x===4)
  await pad()
  await host.waitForTimeout(60)
  assert.equal(state.players[0].x,4)
  await pad([],[-1,0]);await pad()
  await host.waitForTimeout(80)
  assert.ok(state.players[0].x<4)
  await pad([0]);await host.waitForTimeout(160);await pad()
  await pad([1]);await pad()
  await host.waitForTimeout(80)
  assert.equal(swaps,4)
  assert.equal(await h.locator('#swap small').textContent(),'A / B')
  await pad([4]);await host.waitForTimeout(150)
  assert.equal(state.players[0].raising,true)
  await pad([],[0,0],false)
  await waitState(s=>!s.players[0].raising)
  assert.equal(state.players[0].raising,false)
  await pad([9]);await pad()
  await h.getByRole('button',{name:'Weiter',exact:true}).waitFor()
  await pad([9]);await pad()
  await h.getByRole('button',{name:'Pause',exact:true}).waitFor()
  await h.locator('#pause').click()
  await h.getByRole('button',{name:'Weiter',exact:true}).waitFor()
  await snap(host,'training')
  await h.locator('#pause').click()
  await h.getByRole('button',{name:'Pause',exact:true}).waitFor()
  await host.keyboard.down('ShiftLeft')
  await host.waitForTimeout(350)
  assert.equal(state.players[0].raising,true)
  await host.keyboard.up('ShiftLeft')
  await waitState(s=>!s.players[0].raising)
  assert.equal(state.players[0].raising,false)
  // A normal release finishes the row. Training must then stay still.
  await waitState(s=>s.players[0].rise===0)
  const stopped=state.players[0].rowSeq
  await host.waitForTimeout(420)
  assert.equal(state.players[0].rise,0)
  assert.equal(state.players[0].rowSeq,stopped)
  await host.click('#gameKeys')
  await host.locator('[data-bind=panic][aria-pressed=true]').waitFor()
  await host.click('#keyGamepad')
  await host.click('#keyRows [data-action=right] [data-slot="1"]')
  await host.selectOption('#keyNote select','Pad37')
  await host.evaluate(()=>{
    const pad=document.querySelector('iframe').contentDocument.body.pad
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[null,pad]})
  })
  await pad([4])
  await host.click('#keyRows [data-action=swap] [data-slot="0"]')
  await pad([4])
  assert(await host.isVisible('#keyNote select'))
  await pad()
  await pad([7])
  await host.getByRole('button',{name:'Steine tauschen · Taste · RT',exact:true}).waitFor()
  const bindPad=async(id,code)=>{
    await host.click('#keyRows [data-action="'+id+'"] [data-slot="0"]')
    await host.selectOption('#keyNote select','Pad'+code)
  }
  await host.click('#keyPadPhase [data-layout=panicMenu]')
  await bindPad('x',10)
  await bindPad('b',11)
  await host.click('#keyPadPhase [data-layout=panicWatch]')
  await bindPad('right',5)
  await bindPad('preview',7)
  await bindPad('fast',6)
  await bindPad('pause',10)
  await bindPad('back',11)
  await host.click('#keyDone')
  await host.waitForFunction(()=>document.activeElement?.tagName==='IFRAME')
  await host.waitForTimeout(100)
  assert.equal(swaps,4)
  await pad()
  await pad([0]);await pad()
  assert.equal(swaps,4)
  await pad([7]);await pad()
  await host.waitForTimeout(100)
  assert.equal(swaps,5)
  assert.equal(await h.locator('#swap small').textContent(),'RT / B')
  await pad([14]);await waitState(s=>s.players[0].x===0);await pad()
  await host.waitForTimeout(80)
  assert.equal(state.players[0].x,0)
  await pad([],[1,0]);await pad()
  await host.waitForTimeout(80)
  assert.equal(state.players[0].x,0)
  await pad([],[0,0,1,0]);await pad()
  await host.waitForTimeout(80)
  assert.ok(state.players[0].x>0)
  await h.locator('#reset').click();await h.locator('#trainingResult').click()
  await h.getByText('Training beendet',{exact:true}).waitFor()
  await pad([2]);await pad()
  assert(await h.locator('#statistics').isHidden())
  await pad([10]);await pad()
  await h.getByText('Steine abgeräumt',{exact:true}).waitFor()
  await pad([1]);await pad()
  assert(await h.locator('#statistics').isVisible())
  await pad([11]);await pad()
  await h.locator('#statistics').waitFor({state:'hidden'})
  await h.locator('#again').click()
  await options()
  await h.locator('[data-mode=endless]').click()
  await checkGuide(h,/Kette.*Anstieg/)
  await readyAll(browser)
  await h.locator('#start').click()
  await h.locator('#field').waitFor()
  await h.locator('#banner').waitFor({state:'hidden'})
  // Fill the board through normal controls, then follow the real game-over transition.
  for(let i=0;i<6&&!state.players[0].danger;i++){
    const row=state.players[0].rowSeq
    await h.locator('#raise').click()
    await waitState(s=>s.players[0].rowSeq>row||s.players[0].danger>0)
  }
  await waitState(s=>s.players[0].danger>0)
  assert.ok(state.players[0].danger>0)
  await h.locator('#field').evaluate(c=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{observer.disconnect();reject(Error('Missing shake'))},5500)
    const observer=new MutationObserver(()=>{
      if(!c.style.translate)return
      clearTimeout(timer)
      observer.disconnect()
      resolve()
    })
    observer.observe(c,{attributes:true,attributeFilter:['style']})
  }))
  assert.equal(state.phase,'finished')
  assert(await h.locator('#results').isHidden())
  await host.waitForTimeout(530)
  await h.locator('#field').screenshot({path:'shots/panic-tumble.png'})
  await h.locator('#again').waitFor()
  assert(await h.locator('#play').isHidden())
  assert.equal(await h.locator('#field').evaluate(c=>c.style.translate),'')
  await h.locator('#again').click()
  await options()
  await h.locator('[data-mode=royale]').click()
  await checkGuide(h,/Störblöcke.*Metall/)
  await h.locator('#speed').selectOption('1')
  await readyAll(browser)
  await h.getByRole('button',{name:'Runde starten'}).click()
  await h.locator('#target').filter({hasText:/BOT [A-Za-z]/}).waitFor()
  assert.equal(state.players[1].cpuLevel,1)
  await h.locator('#reset').click();await h.locator('#stop').click()
  await options()
  await h.locator('#clearBots').click()
  await seats(1)
  assert.equal(await h.locator('[data-mode]').count(),4)
  await h.locator('#addBot').click()
  await seats(2)
  await botLevel(1,2)
  await h.locator('#addBot').click()
  await seats(3)
  await botLevel(2,0)
  const targetBot=await cpuName(0),attackerBot=await cpuName(1)
  await snap(host,'bots')
  await readyAll(browser)
  await h.locator('#start').click()
  await h.locator('#target').filter({hasText:targetBot}).waitFor()
  await h.locator('#attacker').filter({hasText:attackerBot}).waitFor()
  assert.equal(await h.locator('.other[data-role=target]').count(),1)
  assert.equal(await h.locator('.other[data-role=attacker]').count(),1)
  await h.locator('#banner').waitFor({state:'hidden'})
  await host.waitForTimeout(2700)
  assert.ok(state.players[1].score>0)
  await snap(host,'ring')
  // Eliminate the host while both bots remain. Watch controls must also
  // work while the host pauses the AI final.
  await pad([4])
  await h.locator('#fast').waitFor({timeout:10000})
  await pad()
  await pad([10]);await pad()
  await h.locator('#banner').filter({hasText:'Pause'}).waitFor()
  await h.locator('#play.finalWatch').waitFor()
  await h.locator('#field').waitFor({state:'hidden'})
  const views=await h.locator('.other:visible').evaluateAll(nodes=>nodes.map(c=>c.clientWidth))
  assert.equal(views.length,2)
  assert.equal(views[0],views[1])
  await snap(host,'final-watch')
  assert.match(await h.locator('#rule').textContent(),/RT vergrößern/)
  await pad([5]);await pad()
  await pad([5]);await pad()
  assert(await h.locator('.other:nth-child(2):focus').count())
  await pad([0]);await pad()
  assert(await h.locator('#preview').isHidden())
  await pad([7]);await pad()
  assert.equal(await h.locator('#preview[open]').getAttribute('data-id'),state.players[2].id)
  await pad([11]);await pad()
  await h.locator('#preview').waitFor({state:'hidden'})
  await pad([14]);await pad()
  assert(await h.locator('.other:first-child:focus').count())
  await pad([6]);await pad()
  await h.locator('#fast').filter({hasText:'Normales Tempo'}).waitFor()
  await pad([11]);await pad()
  await h.locator('#cancel[open] #stop').click()
  await options()
  await h.getByLabel(attackerBot+' entfernen').click()
  await h.getByLabel(targetBot+' entfernen').click()
  await h.getByRole('button',{name:'Runde starten'}).waitFor()
  await guest.click('[data-game=panic] .enter')
  await seats(2)
  await h.locator('#balanceToggle').click()
  await h.getByLabel('Handicap Mika',{exact:true}).selectOption('-15')
  await g.locator('#balanceSummary').filter({hasText:'Mika −15 %'}).waitFor()
  await g.locator('#balanceToggle').click()
  assert(await g.getByLabel('Handicap Mika',{exact:true}).isDisabled())
  await g.locator('#balanceToggle').click()
  await h.locator('#balanceReset').click()
  await h.locator('#balanceToggle').click()
  await options(guest)
  await g.getByText(/Mika · du/i).waitFor()
  await checkGuide(g,/Störblöcke.*Metall/)
  await h.locator('[data-mode=time]').click()
  await checkGuide(g,/110 Punkte/)
  await h.locator('[data-mode=royale]').click()
  await checkGuide(g,/Störblöcke.*Metall/)
  assert(await g.locator('#speed').isDisabled())
  assert(await g.locator('#gameLevel').isDisabled())
  assert.equal(await g.locator('#speed').inputValue(),'1')
  await h.getByRole('button',{name:'Runde starten'}).waitFor()
  await snap(guest,'phone-menu')
  await readyAll(browser)
  await h.locator('#start').click()
  await g.locator('#field').waitFor()
  await g.locator('#banner').waitFor({state:'hidden'})
  assert.equal(state.players[0].cells,state.players[1].cells)
  await snap(host,'duel');await snap(guest,'phone')
  for(const frame of [h,g]){
    const sizes=await frame.locator('#play.finale :is(#field,.other):visible').evaluateAll(nodes=>nodes.map(c=>c.clientWidth))
    assert.equal(sizes.length,2)
    assert.ok(Math.abs(sizes[0]-sizes[1])<=1)
  }
  await h.locator('#field').evaluate(async field=>{
    const {drawFlights}=await import('/panic/rivalry.js')
    const layer=document.createElement('div')
    const boards=new Map([['a',field],['b',document.querySelector('.other')]])
    const roster=[{id:'b',flights:[{from:'a',w:6,h:1,type:6,delay:400,flight:500}]}]
    drawFlights(layer,roster,boards,'a',0,false)
    const first=layer.querySelector('.outgoing').style.transform
    drawFlights(layer,roster,boards,'a',200,false)
    if(first===layer.firstChild.style.transform)throw Error('Stationary attack')
    drawFlights(layer,roster,boards,'a',200,true)
    if(layer.childElementCount)throw Error('Attack with reduced motion')
  })
  // Render the rare combination of both attack types at a fixed animation frame.
  await h.locator('#field').evaluate(async(field,p)=>{
    const {draw,LOSS_MS}=await import('/panic/render.js')
    const sample=document.createElement('canvas')
    sample.id='attackSample'
    sample.style.cssText='position:fixed;top:0;left:0;width:310px;height:660px;z-index:999'
    document.body.append(sample)
    // Keep pixel comparisons on a single rendering backend across readbacks.
    const ctx=sample.getContext('2d',{willReadFrequently:true})
    p.rise=0
    // At the same stack height, only the threatened column should bounce.
    const warning={...p,cells:'000000'+'100000'.repeat(5)+p.cells.slice(36),rise:0}
    const column=x=>ctx.getImageData(x,350,48,192).data
    // Prime the readback path for the scaled canvases. Chrome otherwise
    // rounds a few colour channels differently on the first frame.
    draw(sample,warning,0,0,false)
    column(6)
    draw(sample,warning,0,0,false)
    const high=column(6),low=column(206)
    draw(sample,warning,165,0,false)
    const lifted=column(6),steady=column(206)
    if(!high.some((v,i)=>v!==lifted[i])||low.some((v,i)=>v!==steady[i]))throw Error('Column bounce')
    p.blocks=[{i:18,w:6,h:1,type:8},{i:30,w:6,h:2,type:6}]
    p.cells='0'.repeat(18)+'8'.repeat(6)+'6'.repeat(12)+p.cells.slice(36)
    p.freeze=2400
    // Both kinds of barrier and every tile must clear the field before results.
    p.out=true
    // Compare the playfield, excluding the antialiased outer frame.
    const pixels=()=>ctx.getImageData(6,36,298,618).data
    draw(sample,p,0,0,true,LOSS_MS-1)
    const before=pixels()
    draw(sample,{...p,blocks:[],cells:'0'.repeat(72),next:'000000'},0,0,true,LOSS_MS)
    const after=pixels()
    const difference=before.findIndex((value,i)=>value!==after[i])
    if(difference!==-1)throw Error('Tiles remain after game over at byte '+difference+' ('+before[difference]+' vs '+after[difference]+')')
    p.out=false
    p.warnings=[{w:6,h:3,type:6,chain:true,building:true},{w:3,h:1,type:6,building:true},
      {w:6,h:1,type:8,building:true}]
    draw(sample,p,0,0,true)
  },state.players[0])
  await h.locator('#attackSample').screenshot({path:'shots/panic-attacks.png'})
  await h.locator('#attackSample').evaluate(c=>c.remove())
  const r=await g.locator('#field').boundingBox(),tile=r.width/6.2
  await guest.mouse.click(r.x+tile*.6,r.y+tile*11.2)
  await host.keyboard.press('ArrowRight')
  await host.waitForTimeout(200)
  assert.equal(state.players[0].x,3)
  assert.equal(state.players[1].x,0)
  const before=state.players[1].cells
  const x=[0,1,2,3,4].find(i=>before[66+i]!==before[67+i])
  const sx=r.x+(x+.6)*tile,sy=r.y+(12.2-state.players[1].rise)*tile
  // The shared browser UI reserves touch for the handheld. Exercise the
  // same drag gesture via the desktop pointer on a narrow guest screen.
  await guest.mouse.move(sx,sy)
  await guest.mouse.down()
  await guest.mouse.move(sx+tile,sy)
  await guest.mouse.up()
  await waitState(s=>s.players[1].cells!==before)
  assert.notEqual(state.players[1].cells,before)
  await guest.reload()
  await g.locator('#field').waitFor()
  await guest.click('#back');await guest.click('#accept')
  await h.locator('.champ').filter({hasText:'Host'}).waitFor()
  await snap(host,'result')
  await h.locator('#again').click()
  await options()
  await h.locator('[data-mode=royale]').click()
  await guest.click('[data-game=panic] .enter')
  const players=await Promise.all(Array.from({length:10},(_,i)=>join(url,i+3)))
  const [player]=players
  await seats(12)
  await h.locator('#speed').selectOption('99')
  await readyAll.socketPlayers(host,'panic',players)
  await readyAll(browser)
  await h.locator('#start').click()
  await g.locator('.other').nth(10).waitFor()
  await g.locator('#banner').waitFor({state:'hidden'})
  const {hint}=await import('../app/games/panic/board.mjs')
  const match=hint([...state.players[0].cells].map(Number))
  player.send(JSON.stringify({type:'input',action:'swap',x:match%6,y:Math.floor(match/6)}))
  await snap(host,'royale');await snap(guest,'phone-royale')
  await g.locator('.other').first().click()
  await g.locator('#preview[open] button').click()
  for(const frame of [h,g]){
    assert(await frame.locator('#rivals').evaluate(el=>el.scrollHeight<=el.clientHeight+1))
  }
  await h.locator('#skipReport').waitFor({timeout:12000})
  assert.ok(state.awards.length>=2)
  await h.locator('#skipReport').click()
  await g.locator('.lc-featured-bonuses .lc-medal').first().waitFor()
  await g.locator('#nextAward:enabled').click()
  await h.locator('#allAwards').click()
  await h.locator('#medals span').first().waitFor()
  await snap(host,'award');await snap(guest,'phone-award')
  await h.locator('#reportAwards button').click()
  await guest.reload()
  await g.locator('#allAwards').click()
  await g.locator('#medals span').first().waitFor()
  assert.equal(await g.locator('#medals span').count(),state.awards.length)
  await g.locator('#reportAwards button').click()
  await g.locator('#details').click()
  // The shared ceremony can also display a second table for pre-bonus scores.
  assert.equal(await g.locator('#statTable > table thead th').count(),13)
  for(const name of ['Kettenkönig','Comeback Kid','Abrissbirne','Überraschungsgast','Präzisionsarbeit','Blitzableiter'])
    assert.equal(await g.locator('#statTable').getByText(name,{exact:true}).count(),1)
  await snap(guest,'phone-statistics')
  await g.locator('#statistics button').click()
  await h.locator('#again').waitFor()
  await snap(host,'end');await snap(guest,'phone-end')
  for(const frame of [h,g]){
    assert(await frame.locator('#results').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  }
  await h.locator('#again').click()
  await h.locator('#start').waitFor()
  for(const guest of guests)guest.close()
  await host.click('#back')
  await host.click('[data-game=panic] .end');await host.click('#accept')
  // The guest already dismissed a rating after the duel. Closing the room
  // remotely can return directly to the lobby without another offer.
  await guest.locator('#home').waitFor()
  await host.click('#seriesMode')
  await add();await add()
  await host.click('#publishPlan')
  await host.click('[data-priority="0"]')
  await guest.click('[data-priority="1"]')
  await host.locator('.rankRow:not(.waiting)').nth(1).waitFor()
  await host.click('#seriesStart')
  await options()
  await h.locator('#names').getByText('Mika',{exact:true}).waitFor()
  await h.locator('[data-mode=royale]').click()
  await readyAll(browser)
  await h.locator('#start').click()
  await g.locator('#field').waitFor()
  await guest.click('#back');await guest.click('#accept')
  await h.locator('.champ').filter({hasText:'Host'}).waitFor()
  const {sessionFinalMs}=await import('../app/public/reveal.js')
  await host.locator('#seriesStart').waitFor({timeout:sessionFinalMs+3000})
  await host.locator('#series .totalScore').filter({hasText:'10'}).first().waitFor()
  await host.click('#seriesStart')
  await h.locator('#start').waitFor()
  assert.equal(state.phase,'waiting')
  assert.deepEqual(errors,[])
  console.log('PASS lobby, hint, match, pause, controls, shake, falling tiles and barriers, results, mouse, reconnect, AI, target ring, duel, session priority and repeat')
}
run().catch(e=>{console.error(e,errors);process.exitCode=1}).finally(async()=>{server.kill();await browser?.close()})
