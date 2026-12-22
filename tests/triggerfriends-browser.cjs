// Headless Chrome against the actual game server. No accelerated clock.
const readyAll=require('./ready-all.cjs')
const {chromium}=require('playwright')
const WebSocket=require('../app/node_modules/ws')
const extraSockets=[]
const {spawn}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..'),shots=path.join(root,'out','trigger-tails')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{cwd:root,windowsHide:true})
const errors=[]
let browser,host,guest,state,bytes=0,messages=0
const ready=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),15000)
  server.on('error',reject)
  server.stderr.on('data',d=>errors.push(String(d)))
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
const frame=p=>p.frameLocator('iframe')
const snap=(p,name)=>p.screenshot({path:path.join(shots,name+'.png')})
const wait=async(test,limit=12000)=>{
  const until=Date.now()+limit
  while(!test()){
    if(errors.length||Date.now()>until)throw Error('timeout '+test+' '+state?.phase+' '+state?.t+' '+errors.join(','))
    await new Promise(resolve=>setTimeout(resolve,25))
  }
}
async function page(url,name){
  const p=await browser.newPage(name?{viewport:{width:844,height:390},isMobile:true,hasTouch:true}:{viewport:{width:1550,height:940}})
  p.setDefaultTimeout(12000)
  p.on('pageerror',e=>errors.push(e.stack))
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  if(!name)p.on('websocket',ws=>{
    if(ws.url().endsWith('/socket/triggerfriends'))ws.on('framereceived',({payload})=>{
      const msg=JSON.parse(payload)
      if(msg.state){state=msg.state;bytes+=Buffer.byteLength(payload);messages++}
    })
  })
  await p.goto(url)
  if(name){await p.fill('#nick',name);await p.tap('#saveName');await p.locator('#who').waitFor({state:'hidden'})}
  return p
}
async function joinGuest(local,index){
  const origin=new URL(local).origin
  const page=await fetch(origin)
  await page.text()
  const Cookie=page.headers.get('set-cookie').split(';')[0]
  function channel(game){
    const ws=new WebSocket(origin.replace('http','ws')+'/socket/'+game,{origin,headers:{Cookie}})
    ws.traffic=0
    extraSockets.push(ws)
    ws.on('error',e=>errors.push(e.message))
    ws.on('message',raw=>{
      ws.traffic+=raw.length
      const m=JSON.parse(raw)
      ws[m.type]=m
      if(m.type==='error')errors.push(m.message)
    })
    ws.cmd=m=>ws.send(JSON.stringify(m))
    return ws
  }
  const party=channel('party'),name='Holz'+index
  await wait(()=>party.me)
  party.cmd({type:'name',name})
  await wait(()=>party.me.name===name)
  party.cmd({type:'open',game:'triggerfriends'})
  await wait(()=>party.enter)
  const game=channel('triggerfriends')
  await wait(()=>game.state)
  game.party=party
  return game
}
async function checkHeadings(page){
  const png=await page.evaluate(async()=>{
    const {renderer,ready,face}=await import('/triggerfriends/board.js')
    const {animals}=await import('/triggerfriends/rules.js')
    await ready
    const canvas=document.querySelector('canvas'),board=renderer(canvas)
    const ctx=canvas.getContext('2d'),draw=ctx.drawImage.bind(ctx),prefs={gore:0,sound:0}
    // Observe the actual image, source cell and mirroring sent to Canvas.
    const seen=[]
    ctx.drawImage=(img,...args)=>{
      if(img.src?.includes('/toyboxtnt/animals')||img.src?.includes('/triggerfriends/animals-')){
        const m=ctx.getTransform()
        const dir=img.src.endsWith('-back.webp')?0:
          img.src.endsWith('-ne.webp')?(m.a<0?7:1):
          img.src.endsWith('-side.webp')?(m.a<0?6:2):
          img.src.endsWith('-se.webp')?(m.a<0?5:3):4
        seen.push([Math.round(args[0]/362)+4*args[1]/362,dir])
      }
      draw(img,...args)
    }
    const poster=document.createElement('canvas'),c=poster.getContext('2d')
    poster.width=1060;poster.height=1560
    c.fillStyle='#101d22';c.fillRect(0,0,poster.width,poster.height)
    c.textAlign='center';c.font='bold 17px Arial';c.fillStyle='#ffd182'
    const titles=['Oben','Rechts oben','Rechts','Rechts unten','Unten','Links unten','Links','Links oben']
    for(const [i,title] of titles.entries())c.fillText(title,157+120*i,33)
    const state={seed:37,arena:0,t:100,broken:0,open:0,events:[],shots:[],pads:[]}
    const p={id:'a',hp:100,alive:true,x:24,y:12,a:0,k:0,hit:-99,shot:-99,shield:0,slide:0}
    for(let i=0;i<12;i++){
      const top=48+i*126
      c.fillStyle='#fff3d4';c.fillText(animals[i],48,top+77)
      c.drawImage(face(i),24,top+9,48,48)
      for(let dir=0;dir<8;dir++){
        const a=(dir-2)*Math.PI/4
        const s={...state,players:[{...p,avatar:i,name:animals[i],a:a+Math.PI,k:i%6}]}
        board.accept(s,'a',prefs,()=>{})
        const next=board.prepare(s,'a',0)
        seen.length=0
        board.draw(s,'a',next,prefs,a,false)
        if(seen.length!==1||seen[0][0]!==i||seen[0][1]!==dir)throw Error('Local '+i+'/'+dir+' '+seen)
        const size=canvas.width/24*2.95
        c.drawImage(canvas,(canvas.width-size)/2,(canvas.height-size)/2,size,size,99+dir*120,top,116,116)
      }
    }
    // Spectators use rounded server angles. Include strafing, slides,
    // hit reactions and the four exact keyboard diagonals.
    for(let dir=0;dir<8;dir++)for(const delta of [-22,0,22]){
      const deg=((dir*45+90+delta)%360)-180
      const a=Math.round(deg*Math.PI/180*1000)/1000
      const players=animals.map((name,i)=>({...p,name,avatar:i,id:i,x:6+i%4*18,y:6+Math.floor(i/4)*12,
        a,walk:true,slide:i%2?108:0,hit:i%3===0?99:-99}))
      const s={...state,seed:38,players}
      board.accept(s,null,prefs,()=>{})
      seen.length=0
      board.draw(s,null,board.prepare(s,null,0),prefs,0,false)
      if(seen.length!==12||seen.some(([avatar,d],i)=>avatar!==i||d!==dir))throw Error('Remote '+deg+' '+JSON.stringify(seen))
    }
    return poster.toDataURL()
  })
  fs.writeFileSync(path.join(shots,'Blickrichtungen.png'),Buffer.from(png.split(',')[1],'base64'))
  console.log('PASS 12 Tiere × 8 lokale Ansichten und je 24 übertragene Zielwinkel')
}
// Separate canvas so the steady-state frame test never changes the match.
async function loadTest(url,mobile){
  const p=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1550,height:940},hasTouch:mobile})
  p.on('pageerror',e=>errors.push(e.stack))
  await p.route('**/htf-load',r=>r.fulfill({contentType:'text/html',body:'<body style="margin:0;background:#24170d"><main style="width:100vw;height:100vh;display:grid;place-items:center"><canvas></canvas></main></body>'}))
  await p.goto(url+'htf-load')
  if(!mobile){
    await checkHeadings(p)
    const sample=await p.evaluate(async()=>{
      const {effects,fxReady}=await import('/triggerfriends/effects.js')
      const {woodReady,wood,gate,pickup}=await import('/triggerfriends/wood.js')
      await Promise.all([fxReady,woodReady])
      const canvas=document.createElement('canvas'),c=canvas.getContext('2d',{willReadFrequently:true})
      canvas.width=960;canvas.height=720
      c.fillStyle='#192e30';c.fillRect(0,0,960,720)
      c.fillStyle='#fff0c9';c.font='bold 18px Arial';c.textAlign='center'
      for(let i=0;i<6;i++)pickup(c,i,80+i*160,82,126)
      for(let i=0;i<3;i++){
        c.save();c.translate(160+320*i,268);c.scale(54,54)
        for(const x of [-2.4,1.7])wood(c,'teal',x,-.4,.7,.8)
        gate(c,0,0,3.4,i/2);c.restore()
        c.fillText(['Geschlossen','Öffnet sich','Offen'][i],160+320*i,404)
      }
      const fx=effects(),s={broken:0,players:[]},counts=[]
      for(let i=0;i<3;i++){
        const prefs={gore:2-i}
        fx.add([123,0,'out',0,0,3,-.4],[],prefs)
        c.save();c.beginPath();c.rect(i*320,426,320,244);c.clip()
        c.translate(160+i*320,568);c.scale(36,36)
        // Advance on a clean layer without leaving trails.
        for(let t=0;t<=20;t++){
          wood(c,'oak',-5,-5,10,10)
          fx.draw(c,t,s,prefs,[],null,false)
        }
        c.restore()
        c.fillText(['Volle Effekte','Reduziert','Blutfrei'][i],160+320*i,702)
        const layer=document.createElement('canvas'),g=layer.getContext('2d')
        layer.width=layer.height=160
        g.translate(80,80);g.scale(35,35)
        fx.draw(g,240,s,prefs,[],null,false)
        const data=g.getImageData(0,0,160,160).data
        let stain=0
        for(let j=3;j<data.length;j+=4)stain+=data[j]
        counts.push(stain)
      }
      const layer=document.createElement('canvas'),g=layer.getContext('2d')
      layer.width=layer.height=160
      g.translate(80,80);g.scale(35,35)
      fx.add([35,0,'out',0,0,2,0],[],{gore:2})
      fx.draw(g,1,s,{gore:0},[],null,false)
      const clear=()=>g.getImageData(0,0,160,160).data.every(v=>v===0)
      const cleared=clear()
      // Only full effects leave splashes from non-lethal hits. All marks expire.
      for(const gore of [2,1,0]){
        const prefs={gore}
        fx.reset()
        fx.add([44,0,'hit',0,0,1,0],[],prefs)
        g.clearRect(-3,-3,6,6)
        fx.draw(g,180,s,prefs,[],null,false)
        if(clear()!==(gore!==2))throw Error('Trefferspuren Stufe '+gore)
        fx.add([45,181,'out',0,0,4,.7],[],prefs)
        g.clearRect(-3,-3,6,6)
        fx.draw(g,1300,s,prefs,[],null,false)
        if(!clear())throw Error('Veraltete Spuren Stufe '+gore)
      }
      return {counts,cleared,png:canvas.toDataURL()}
    })
    fs.writeFileSync(path.join(shots,'Werkbank.png'),Buffer.from(sample.png.split(',')[1],'base64'))
    assert(sample.cleared)
    const [full,reduced,clean]=sample.counts
    assert(full>reduced&&reduced>clean&&clean===0,JSON.stringify(sample.counts))
  }
  const result=await p.evaluate(async touch=>{
    const {renderer,ready}=await import('/triggerfriends/board.js')
    const {animals}=await import('/triggerfriends/rules.js')
    await ready
    document.body.classList.toggle('touch',touch)
    const prefs={gore:2,sound:0},board=renderer(document.querySelector('canvas'))
    const positions=[[18,13.4],[24.6,10.6],[13,13.6],[34,6.6],[22,13.2],[17,4],[33,19],[38,12],[13,22],[6,17],[42,3],[40,18]]
    const players=positions.map(([x,y],i)=>({id:i,name:animals[i],avatar:i,k:i%6,x:x+12,y:y+6,a:i?3:-.23,alive:true,hp:75,hit:-99,shot:-99,shield:0,walk:true}))
    const s={seed:481,t:100,players,broken:0,open:0,events:[],shots:[],pads:[[4,0],[2,0],[1,0],[3,0],[5,0],[1,0],[1,0]]}
    const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d')
    let first,last,subframes=0
    // Cross the right margin in a clear aisle. Reproject a mouse target using
    // the actual world transform left by the renderer after scrolling.
    for(let i=0;i<180;i++){
      const me={...players[0],x:20+i*.1,y:1}
      const sample={...s,players:[me,...players.slice(1)],t:i}
      board.accept(sample,0,prefs,()=>{})
      // Feed 60 Hz packets to a simulated 120 Hz display and check that
      // the camera also moves on the refresh without a fresh packet.
      for(let j=0;j<2;j++){
        const next=board.prepare(sample,0,(2*i+j)*1000/120)
        board.draw(sample,0,next,prefs,0,false)
        const scroll=ctx.getTransform().e
        if(!i)first=scroll
        if(i>100&&j&&scroll<last)subframes++
        last=scroll
      }
      const m=ctx.getTransform()
      if(i===179){
        if(subframes<75)throw Error('Fehlende Zwischenbilder '+subframes)
        if(first-m.e<10*m.a)throw Error('Kamera scrollt nicht')
        const r=canvas.getBoundingClientRect()
        const cursor={x:r.left+(m.e+me.x*m.a)*r.width/canvas.width,y:r.top+r.height/2}
        if(Math.abs(board.mouseAngle(cursor,me)-Math.PI/2)>.045)throw Error('Mausziel verschoben')
      }
    }
    s.seed++
    let serial=0
    function render(t,stress){
      const current={...s,t,events:[]}
      if(stress&&t%12===0){
        for(let i=0;i<6;i++)current.events.push([++serial,t,'out',32+i*1.21,17.4+(i%3)*1.25,i,Math.sin(t+i)])
        current.events.push([++serial,t,'burst',37,19,4,0])
      }
      current.shots=Array.from({length:stress?42:5},(_,i)=>[31.8+(i%6)*1.22,16.2+(i%7)*.7,i===2?4:i%2?3:0,-.17,t+35,i])
      board.accept(current,0,prefs,()=>{})
      board.draw(current,0,board.prepare(current,0,performance.now()),prefs,-.23,false)
    }
    render(0,false)
    const times=[]
    await new Promise(resolve=>{
      let n=0
      function step(now){
        times.push(now);render(n++,true)
        if(now-times[0]<4000)requestAnimationFrame(step)
        else resolve()
      }
      requestAnimationFrame(step)
    })
    const frames=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
    return {fps:Math.round((times.length-1)*1000/(times.at(-1)-times[0])),p95:Math.round(frames[Math.floor(frames.length*.95)])}
  },mobile)
  console.log('Effektlast',mobile?'Touch':'PC',result)
  assert(result.fps>0)
  await snap(p,mobile?'Last-Handy':'Last-PC')
  await p.close()
}
async function test(){
  const url=await ready,local=url.replace('127.0.0.1','localhost')
  fs.mkdirSync(shots,{recursive:true})
  browser=await chromium.launch({channel:'chrome',headless:true,args:[...process.env.HTF_FAST?['--disable-frame-rate-limit','--disable-gpu-vsync']:[],'--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']})
  host=await page(url)
  const enter='[data-game=triggerfriends] .enter',h=frame(host)
  const card=host.locator('article[data-game=triggerfriends]')
  assert.equal(await card.locator('h3').textContent(),'TRIGGER TAILS')
  assert.equal(await card.locator('.end').getAttribute('aria-label'),'Trigger Tails schließen')
  assert.equal(await host.locator('[data-bind=triggerfriends]').textContent(),'Trigger Tails')
  await card.screenshot({path:path.join(shots,'Spielkarte.png')})

  const mode=process.env.HTF||'duel',solo=mode==='solo',full=mode==='full'
  const source=async p=>(await p.locator('iframe').elementHandle()).contentFrame()
  const measure=async p=>(await source(p)).evaluate(()=>new Promise(resolve=>{
    let n=0,prev=performance.now(),start=prev,max=0
    function step(t){
      max=Math.max(max,t-prev);prev=t;n++
      if(t-start>=4000)resolve({fps:Math.round(n*1000/(t-start)),maxFrameMs:Math.round(max)})
      else requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }))
  if(!solo)guest=await page(local,'Mira')
  if(!full&&!solo){
    await host.click('#seriesMode')
    await host.click(enter);await host.click('[data-game=galopp] .enter')
    await host.click('#publishPlan')
    await host.click('[data-priority="0"]');await guest.tap('[data-priority="0"]')
    await host.click('#seriesStart')
  }else await host.click(enter)
  await h.locator('#help').waitFor()
  assert.equal(await host.locator('#playing').textContent(),'Trigger Tails')
  assert.equal(await h.locator('#cover h1').textContent(),'Trigger Tails')
  assert.equal(await h.locator('title').textContent(),'Trigger Tails · LANcade')
  if(full)await guest.tap(enter)
  if(solo)await h.locator('#fill').click()
  if(guest)await frame(guest).locator('#players .line').nth(1).waitFor()
  const others=full?await Promise.all(Array.from({length:10},(_,i)=>joinGuest(local,i+1))):[]
  await wait(()=>state?.players.length===(full||solo?12:2))
  const watcher=full||solo?await page(local,'Gast'):null
  if(watcher){
    await watcher.tap(solo?'[data-game=triggerfriends] .watch':enter)
    await frame(watcher).locator('#wait').filter({hasText:'Du schaust zu'}).waitFor()
  }
  await host.bringToFront()
  const chosen=full?2:solo?1:0
  if(guest)assert(await frame(guest).locator('#arenaChoice').isDisabled())
  for(const arena of full?[0,1,2]:[chosen]){
    await h.locator('#arenaChoice').selectOption(String(arena))
    await wait(()=>state.arena===arena)
    const key=(full||solo?72:48)+'-'+arena
    await h.locator('#preview[data-map="'+key+'"]').waitFor({state:'attached'})
    if(guest)await frame(guest).locator('#preview[data-map="'+key+'"]').waitFor({state:'attached'})
    const png=await h.locator('#preview').evaluate(el=>el.toDataURL())
    fs.writeFileSync(path.join(shots,'Karte-'+key+'.png'),Buffer.from(png.split(',')[1],'base64'))
  }
  await h.locator('#help').click()
  assert.equal(await h.locator('#arsenal canvas').count(),6)
  await h.locator('#arsenal').screenshot({path:path.join(shots,'Waffen.png')})
  await h.locator('#rules button').click()
  await host.keyboard.press('F2')
  await host.click('[data-action="slide"] [data-slot="0"]')
  await host.keyboard.press('KeyJ')
  await host.click('#keyDone')
  await snap(host,mode+'-Menü')
  await readyAll.socketPlayers(host,'triggerfriends',others)
  await readyAll(browser)
  await h.locator('#start').click()
  await wait(()=>state.phase==='play'&&state.t>=0)
  assert.equal(state.arena,chosen)
  assert.equal(state.players.filter(p=>p.x!=null).length,1)
  await h.locator('#board').click({position:{x:125,y:96}})
  if(full){
    await host.keyboard.press('ArrowLeft')
    await wait(()=>Math.abs(state.players[0].a-Math.PI)<.001)
    const before=state.players[0].x
    await host.keyboard.down('d')
    await wait(()=>state.players[0].x>before+.15)
    assert(Math.abs(state.players[0].a-Math.PI)<.001,'Rückwärtslaufen hat das Ziel verändert')
    await host.keyboard.press('ArrowUp')
    await wait(()=>Math.abs(state.players[0].a+Math.PI/2)<.001)
    const t=state.t
    await wait(()=>state.t>=t+5)
    assert(Math.abs(state.players[0].a+Math.PI/2)<.001,'Seitwärtslaufen hat das Ziel verändert')
  }else await host.keyboard.down('d')
  await host.keyboard.press('j')
  await wait(()=>state.players[0].recover>state.t)
  await host.keyboard.up('d')
  if(guest){
    const g=frame(guest)
    await g.locator('#aim').waitFor()
    const r=await g.locator('#aim').boundingBox()
    await guest.touchscreen.tap(r.x+r.width*.9,r.y+r.height*.5)
    await g.locator('#options').tap()
    await g.locator('#gore').selectOption('0')
    await g.locator('#preferences button').tap()
    await snap(guest,mode+'-Handy')
  }
  if(full){
    assert.equal(new Set(others.map(ws=>ws.welcome.id)).size,10)
    for(const ws of others)ws.cmd({type:'input',seq:1,tick:state.t,seed:state.seed,x:0,y:0,a:1,fire:true})
    await wait(()=>others.every(ws=>ws.state.state.players.some(p=>p.id===ws.welcome.id&&p.bag[0][1]<10)))
  }
  await host.bringToFront()
  const f=await source(host)
  await f.evaluate(()=>{
    window.padInput=[]
    Object.defineProperty(navigator,'getGamepads',{value:()=>[{connected:true,axes:[0,0,0,1],buttons:Array.from({length:16},(_,i)=>({pressed:window.padInput.includes(i)}))}]})
  })
  await f.evaluate(()=>window.padInput=[7,12])
  await wait(()=>state.players[0].shot>0&&Math.abs(state.players[0].a-Math.PI/2)<.01)
  await f.evaluate(()=>window.padInput=[])
  const start=Date.now();bytes=messages=0
  for(const ws of others)ws.traffic=0
  await snap(host,mode+'-Spiel')
  if(watcher)await snap(watcher,mode+'-Zuschauer')
  const fps=await Promise.all([measure(host),...guest?[measure(guest)]:[],...watcher?[measure(watcher)]:[]])
  console.log(mode,'PC, Touch/Zuschauer',fps,'Host-Empfang',Math.round(bytes/(Date.now()-start)),'kB/s',Math.round(messages*1000/(Date.now()-start)),'Pakete/s')
  if(full){
    console.log('10 LAN-Clients zusammen',Math.round(others.reduce((sum,ws)=>sum+ws.traffic,0)/(Date.now()-start)),'kB/s')
    await h.locator('#list').click()
    assert.equal(await h.locator('#rankings div').count(),12)
    await h.locator('#list').click()
    const late=await page(local,'Nachzügler')
    await late.tap(enter)
    const l=frame(late)
    await l.locator('#preferences').waitFor()
    assert(await l.locator('#board').isHidden())
    await l.locator('#gore').selectOption('1')
    await l.locator('#preferences button').tap()
    await l.locator('#board').waitFor()
    await late.close()
  }
  if(guest){
    await guest.reload()
    await frame(guest).locator('#board').waitFor()
    assert.equal(await frame(guest).locator('#board').getAttribute('aria-label'),await h.locator('#board').getAttribute('aria-label'))
    assert.equal(await frame(guest).locator('#health').textContent()!=='Zuschauen',true)
  }
  if(solo){
    await wait(()=>state.phase==='finished',165000)
    assert(state.players.every(p=>p.rank))
    await h.locator('#skipReport').click()
    if(state.report.awards.length)await h.locator('#finishReport').click()
    await h.locator('#again').waitFor()
    await snap(host,'Endstand')
    await h.locator('#details').click()
    await h.locator('#statistics button').click()
    await readyAll(browser)
    await h.locator('#again').click()
    await wait(()=>state.phase==='play')
  }else if(!full){
    await wait(()=>state.phase==='finished',165000)
    const deadline=Date.now()+32000
    while(await host.locator('#seriesStart').isHidden()){
      const btn=h.locator('#nextAward')
      if(await btn.isVisible()&&await btn.isEnabled())await btn.click()
      if(Date.now()>deadline)throw Error('session timeout')
      await host.waitForTimeout(100)
    }
    const scores=await host.locator('#series .totalScore').allTextContents()
    assert.equal(scores.length,2);assert.equal(scores[0],'10')
    await host.click('#seriesStart');await h.locator('#riders li').nth(1).waitFor()
    console.log('Prio und Rundenwechsel',scores)
  }
  if(full){
    await loadTest(url,false)
    await loadTest(url,true)
  }
  assert.deepEqual(errors,[])
  console.log('PASS',mode)
}
test().catch(async e=>{
  console.error(e,errors)
  if(host)await snap(host,'Fehler-'+(process.env.HTF||'duel')).catch(()=>{})
  if(guest)await snap(guest,'FehlerGast-'+(process.env.HTF||'duel')).catch(()=>{})
  process.exitCode=1
}).finally(async()=>{for(const ws of extraSockets)ws.terminate();await browser?.close();server.kill()})
