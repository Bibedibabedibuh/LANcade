// Headless Chrome against the actual game server. No accelerated clock.
const readyAll=require('./ready-all.cjs')
const {chromium}=require('playwright')
const WebSocket=require('../app/node_modules/ws')
const extraSockets=[]
const {spawn}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..'),shots=path.join(root,'out','trigger-squad')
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
  if(name){await p.fill('#nick',name);await p.click('#saveName');await p.locator('#who').waitFor({state:'hidden'})}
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
    const {calls:animals}=await import('/triggerfriends/operations.js')
    await ready
    const canvas=document.querySelector('canvas'),board=renderer(canvas,{use3d:false})
    const ctx=canvas.getContext('2d'),draw=ctx.drawImage.bind(ctx),prefs={gore:0,sound:0}
    // Observe the actual image, source cell and mirroring sent to Canvas.
    const seen=[]
    ctx.drawImage=(img,...args)=>{
      if(img.src?.endsWith('/operators.png')){
        const m=ctx.getTransform()
        const dir=(Math.round(Math.atan2(m.b,m.a)*4/Math.PI)+8)%8
        seen.push([Math.round(args[0]*4/img.width)+4*Math.round(args[1]*3/img.height),dir])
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
        if(seen.length!==1||seen[0][0]!==i%2*4+i%4||seen[0][1]!==dir)throw Error('Local '+i+'/'+dir+' '+seen)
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
      if(seen.length!==12||seen.some(([avatar,d],i)=>avatar!==i%2*4+i%4||d!==dir))throw Error('Remote '+deg+' '+JSON.stringify(seen))
    }
    return poster.toDataURL()
  })
  fs.writeFileSync(path.join(shots,'Blickrichtungen.png'),Buffer.from(png.split(',')[1],'base64'))
  console.log('PASS 12 Plätze × 8 lokale Ansichten und je 24 übertragene Zielwinkel')
}
// Separate canvas so the steady-state frame test never changes the match.
async function loadTest(url,mobile){
  const p=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1550,height:940},hasTouch:mobile})
  p.on('pageerror',e=>errors.push(e.stack))
  await p.route('**/htf-load',r=>r.fulfill({contentType:'text/html',body:'<body style="margin:0;background:#24170d"><main style="width:100vw;height:100vh;display:grid;place-items:center"><canvas></canvas></main></body>'}))
  await p.goto(url+'htf-load')
  if(!mobile){
    await checkHeadings(p)
    const spatial=await p.evaluate(async()=>{
      // Render the shipped Sound sample to two isolated channels.
      const Original=window.AudioContext
      try{
        const results=[]
        for(const [pan,band,wall,volume] of [[-1,0,0,100],[1,0,0,100],[1,2,1,100],[1,0,0,0]]){
          const ctx=new OfflineAudioContext(2,24000,24000)
          // The offline context processes the graph only once startRendering runs.
          Object.defineProperty(ctx,'state',{value:'running'})
          window.AudioContext=class{constructor(){return ctx}}
          const {unlock,sound}=await import('/triggerfriends/sound.js?check='+results.length)
          unlock()
          await sound('step',0,{sound:volume},pan,band,wall)
          const buffer=await ctx.startRendering()
          results.push([0,1].map(i=>buffer.getChannelData(i).reduce((s,v)=>s+v*v,0)))
        }
        return results
      }finally{window.AudioContext=Original}
    })
    const [left,right,far,mute]=spatial
    assert(left[0]>left[1]*3&&right[1]>right[0]*3)
    assert(far[1]>0&&far[1]<right[1]*.2)
    assert.deepEqual(mute,[0,0])
    console.log('PASS Stereo, Entfernung, Dämpfung und Stummschaltung')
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
        c.fillText(['Lächerlich viel','Normal','Keins'][i],160+320*i,702)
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
  const result=await p.evaluate(async ()=>{
    const {renderer,ready}=await import('/triggerfriends/board.js')
    const {animals}=await import('/triggerfriends/rules.js')
    await ready
    const prefs={gore:2,sound:0},board=renderer(document.querySelector('canvas'))
    const positions=[[18,13.4],[24.6,10.6],[13,13.6],[34,6.6],[22,13.2],[17,4],[33,19],[38,12],[13,22],[6,17],[42,3],[40,18]]
    const players=positions.map(([x,y],i)=>({id:i,name:animals[i],avatar:i,k:i%10,x:x+12,y:y+6,a:i?3:-.23,alive:true,hp:75,hit:-99,shot:-99,shield:0,walk:true}))
    const s={seed:481,t:100,players,broken:0,open:0,events:[],shots:[],pads:[[4,0],[2,0],[1,0],[3,0],[5,0],[1,0],[1,0]]}
    const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d')
    let first,last,subframes=0
    // Keep the crosshair beyond the north wall while moving along the edge.
    const cursor={x:.75,y:.20}
    for(let i=0;i<180;i++){
      const me={...players[0],x:20+i*.1,y:1}
      const sample={...s,players:[me,...players.slice(1)],t:i}
      board.accept(sample,0,prefs,()=>{})
      // Feed 60 Hz packets to a simulated 120 Hz display and check that
      // the camera also moves on the refresh without a fresh packet.
      for(let j=0;j<2;j++){
        const next=board.prepare(sample,0,(2*i+j)*1000/120)
        board.draw(sample,0,next,prefs,Math.atan2(-.3,.5),false,cursor)
        const scroll=ctx.getTransform().e
        if(!i)first=scroll
        if(i>100&&j&&scroll<last)subframes++
        last=scroll
      }
      const m=ctx.getTransform()
      if(i===179){
        if(subframes<75)throw Error('Fehlende Zwischenbilder '+subframes)
        if(first-m.e<10*m.a)throw Error('Kamera scrollt nicht')
        if(Math.abs(m.f+me.y*m.d-canvas.height/2)>.01)throw Error('Figur am Rand versetzt')
        const x=canvas.width*cursor.x,y=canvas.height*cursor.y
        const unit=canvas.width/parseFloat(canvas.style.width)
        const pixel=(dx,dy)=>ctx.getImageData(Math.floor(x+dx*unit),Math.floor(y+dy*unit),1,1).data
        if(pixel(0,0)[0]>20)throw Error('Hintergrund außerhalb der Arena')
        for(const [dx,dy] of [[7,0],[-7,0],[0,7],[0,-7]]){
          if(pixel(dx,dy)[0]<110)throw Error('Fadenkreuz verschoben '+dx+' '+dy)
        }
      }
    }
    s.seed++
    let serial=0
    function render(t,stress){
      const current={...s,t,events:[],traps:[[32.5,17,t-10,false],[35,18,t+30,true]]}
      if(stress&&t%12===0){
        for(let i=0;i<6;i++)current.events.push([++serial,t,'out',32+i*1.21,17.4+(i%3)*1.25,(i+t)%10,Math.sin(t+i),(i+1)%10])
        current.events.push([++serial,t,'burst',37,19,4,0])
      }
      current.shots=Array.from({length:stress?42:5},(_,i)=>[31.8+(i%6)*1.22,16.2+(i%7)*.7,i===2?4:[3,0,6,9][i%4],-.17,t+35,i])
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
  assert.equal(await card.locator('h3').textContent(),'TRIGGER SQUAD')
  assert.equal(await card.locator('.end').getAttribute('aria-label'),'Trigger Squad schließen')
  assert.equal(await host.locator('[data-bind=triggerfriends]').textContent(),'Trigger Squad')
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
  const arcade=['deathmatch12','last12','survival12'].indexOf(mode)
  const benchmark=mode==='squad'||mode==='office'||arcade>=0
  const network=benchmark&&process.env.HTF_NET==='12'
  if(mode==='de'||mode==='cs'||mode==='classic'||benchmark){ 
    guest=await page(local,'Mira')
    // Track only actual Web Audio starts. Preloading a file alone is insufficient.
    await host.addInitScript(()=>{
      if(!location.pathname.includes('/triggerfriends/'))return
      window.startedClips=[]
      const names=new WeakMap()
      const read=Response.prototype.arrayBuffer,decode=BaseAudioContext.prototype.decodeAudioData
      const start=AudioBufferSourceNode.prototype.start
      Response.prototype.arrayBuffer=async function(){
        const data=await read.call(this)
        names.set(data,this.url.split('/').pop())
        return data
      }
      BaseAudioContext.prototype.decodeAudioData=async function(data,...args){
        const buffer=await decode.call(this,data,...args)
        names.set(buffer,names.get(data))
        return buffer
      }
      AudioBufferSourceNode.prototype.start=function(...args){
        start.apply(this,args)
        if(names.has(this.buffer))window.startedClips.push(names.get(this.buffer))
      }
    })
    await host.click(enter)
    await wait(()=>state?.phase==='lobby')
    await guest.click(enter)
    await wait(()=>state.players.length===2)
    assert.equal(state.mode,3)
    const target=mode==='de'||mode==='squad'?3:mode==='cs'||mode==='office'?4:Math.max(0,arcade)
    const tactical=target>=3
    const g=frame(guest)
    await h.locator('#mode').selectOption(String(target))
    await wait(()=>state.mode===target)
    if(tactical){
      for(const f of [h,g]){
        await f.locator('[aria-controls="room-page-help"]').click()
        await f.locator('details[data-topic=special]:not([open])>summary').click()
      }
      await h.locator('#briefing').filter({hasText:target===3?'Sichere A und B':'EVAC'}).waitFor()
      await g.locator('#briefing').filter({hasText:target===3?'Bring die Bombe':'Bewache beide'}).waitFor()
      assert.match(await h.locator('#briefing').textContent(),/E \/ RB/)
      for(const f of [h,g])await f.locator('[aria-controls="room-page-0"]').click()
    }else assert(await h.locator('#briefing').evaluate(e=>e.hidden))
    const change=async (key,value)=>{
      const el=h.locator('#'+key)
      if(!await el.isVisible())await h.locator('.room-tab').nth(1).click()
      if(key==='friendlyFire')await el.setChecked(!!value)
      else await el.selectOption(String(value))
      await wait(()=>state[key]===value)
    }
    const selected=process.env.HTF_ARENA==null?null:Number(process.env.HTF_ARENA)
    if(selected!=null)assert(network&&Number.isInteger(selected)&&selected>=0&&selected<(tactical?5:10))
    for(const a of selected==null?[4,3,2,1,0]:[selected]){
      await h.locator('#arenaChoice').selectOption(String(a))
      await wait(()=>state.arena===a)
      if(tactical){
        await h.locator('#preview[data-map^="'+target+'-56-'+a+'-"]').waitFor({state:'attached'})
        const title=await h.locator('#arenaChoice option:checked').textContent()
        const png=await h.locator('#preview').evaluate(el=>el.toDataURL())
        fs.writeFileSync(path.join(shots,(target===3?'DE':'CS')+'-'+title+'-Map.png'),Buffer.from(png.split(',')[1],'base64'))
      }
    }
    if(target===4&&selected==null){
      await h.locator('#arenaChoice').selectOption('1')
      await wait(()=>state.arena===1)
    }
    const clients=network?await Promise.all(Array.from({length:10},(_,i)=>joinGuest(local,i+1))):[]
    if(benchmark){
      if(!network)await h.locator('#fill').click()
      await wait(()=>state.players.length===12)
      if(!network)assert.equal(state.players.filter(p=>p.level===0).length,10)
    }
    await snap(host,mode+'-Lobby')
    if(tactical){
      assert.equal(state.friendlyFire,0)
      await change('friendlyFire',1)
      assert(await g.locator('#friendlyFire').isDisabled())
      await g.locator('#friendlyFire').evaluate(el=>{if(!el.checked)throw Error('Missing rule on guest')})
      await change('winTarget',1)
      await change('buyTime',5)
      await change('roundTime',45)
      assert(await g.locator('#winTarget').isDisabled())
      assert.equal(await h.locator('#fuse').isHidden(),target===4)
    }else if(target===0)await change('duration',30)
    await snap(host,mode+'-Regeln')
    await readyAll.socketPlayers(host,'triggerfriends',clients)
    await readyAll(browser)
    await h.locator('#start').click()
    await wait(()=>state.phase==='play')
    if(tactical){
      assert.equal(await h.locator('#shopItems section').count(),3)
      assert.equal(await h.locator('#shopItems [data-order]:visible').count(),target===3?10:9)
      assert.equal(await h.locator('#shopItems canvas.pattern:visible').count(),5)
      assert(await g.locator('#shop [data-order=buy14]').isVisible())
      assert(await g.locator('#shop [data-order=buy4]').isHidden())
      await g.locator('#packages button').first().waitFor()
      assert.equal(await h.locator('#packages button').count(),3)
      assert.match(await h.locator('#packages').textContent(),target===3?/Entschärfungskit/:/Blendgranate/)
      assert.doesNotMatch(await g.locator('#packages').textContent(),/Entschärfungskit/)
      await snap(host,mode+'-Auftrag')
      if(network){
        // Simulate a standard pad on the second client. Merely moving the
        // selection must never trigger the purchase.
        await g.locator('#packages').evaluate(async el=>{
          const pad={connected:true,buttons:[],axes:[]}
          Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]})
          const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
          try{
            for(const i of [15,14,0]){
              pad.buttons[i]={pressed:true}
              await frame();await frame()
              if(i!==0&&document.activeElement!==el.children[i===15?1:0])throw Error('Missing pad focus')
              pad.buttons[i].pressed=false
              await frame()
            }
          }finally{delete navigator.getGamepads}
        })
      }else await g.locator('#packages button').first().click()
      await g.locator('#packages').filter({hasText:'Ausgerüstet'}).waitFor()
      assert.match(await g.locator('#wallet').textContent(),/\$0 /)
      if(target===4)assert(await h.locator('#shop [data-order=buy7]').isHidden())
      await h.locator('#shop [data-order=buy6]').click()
      await wait(()=>state.players[0].armor===100)
      assert.equal(await h.locator('#shop [data-order=buy4] b').evaluate(el=>getComputedStyle(el).color),'rgb(255, 112, 104)')
      assert.equal(await h.locator('#shop [data-order=buy9] b').evaluate(el=>getComputedStyle(el).color),'rgb(255, 212, 125)')
      assert(state.players[0].helmet)
      await h.locator('#shop [data-order=buy4]').hover()
      await h.locator('#shopDetail strong').filter({hasText:'M4A1'}).waitFor()
      assert.match(await h.locator('#shopDetail b').textContent(),/Fehlen/)
      await snap(host,mode+'-Kauf')
      await wait(()=>state.stage==='live')
      assert.equal(state.radio.text,'Move out')
      if(network){
        await h.locator('#shop').waitFor({state:'hidden'})
        await host.keyboard.press('b')
        await h.locator('#shop [data-order=buy9]').click({timeout:4000})
        await wait(()=>state.players[0].utility[0]===9)
        await host.keyboard.press('b')
        const field=h.locator('#board')
        const rect=await field.boundingBox()
        await field.hover({position:{x:rect.width*(target===3?.34:.66),y:rect.height*.5}})
        await host.keyboard.down('4')
        await host.waitForTimeout(140)
        assert.deepEqual(state.players[0].utility,[9])
        await snap(host,mode+'-Wurf')
        await host.keyboard.up('4')
        await wait(()=>state.players[0].utility.length===0)
        await wait(()=>state.zones.some(z=>z.k===9),2500)
        await field.hover()
        await host.mouse.wheel(0,-120)
        await wait(()=>state.players[0].slot===2,2500)
        await host.mouse.wheel(0,120)
        await wait(()=>state.players[0].slot===0,2500)
        await host.keyboard.down('Control')
        await host.mouse.wheel(0,-120)
        await host.keyboard.up('Control')
        await h.locator('#notice').filter({hasText:'Kamera · 114 %'}).waitFor({timeout:3000})
        await host.keyboard.down('Shift')
        await host.mouse.wheel(0,120)
        await host.keyboard.up('Shift')
        await h.locator('#notice').filter({hasText:'Kameraneigung · 21°'}).waitFor({timeout:3000})
        await host.keyboard.down('Shift')
        await host.mouse.wheel(0,-120)
        await host.keyboard.up('Shift')
        await host.keyboard.down('Control')
        await host.mouse.wheel(0,180)
        await host.keyboard.up('Control')
        await h.locator('#notice').filter({hasText:'Kamera · 100 %'}).waitFor({timeout:3000})
        await h.locator('#options').click()
        const help=h.locator('#preferences #missionHelp')
        for(const value of ['0','1']){
          await help.selectOption(value)
          assert.equal(await help.evaluate(el=>localStorage.getItem('htf.missionHelp')),value)
        }
        const intensity=h.locator('#preferences #gore')
        await intensity.waitFor()
        assert.deepEqual(await intensity.locator('option').allTextContents(),['Keins','Normal','Lächerlich viel'])
        assert.equal(await intensity.inputValue(),'1')
        for(const value of ['0','1','2']){
          await intensity.selectOption(value)
          assert.equal(await intensity.evaluate(el=>el.ownerDocument.defaultView.localStorage.getItem('htf.gore')),value)
        }
        await h.locator('#preferences button').click()
        await h.locator('#list').click()
        assert.equal(await h.locator('#rankings div').count(),12)
        assert.equal(await h.locator('#rankings strong').count(),2)
        assert.equal(await h.locator('#rankings .local').count(),1)
        await snap(host,mode+'-Teams')
        await h.locator('#list').click()
      }
      assert.equal(await h.locator('#board').evaluate(el=>!!el.ownerDocument.defaultView.speechSynthesis?.speaking),false)
    }
    if(!tactical)await wait(()=>state.t>=0)
    const startX=state.players[0].x
    await h.locator('#board').focus()
    let seq=0
    const load=network&&setInterval(()=>{
      seq++
      clients.forEach((ws,i)=>{
        const a=i*Math.PI/5+seq*.035
        ws.cmd({type:'input',seq,tick:state.t,seed:state.seed,x:Math.cos(a),y:Math.sin(a),a,fire:seq%6===0})
      })
    },33)
    load?.unref?.()
    if(benchmark){
      assert.equal(state.players.length,12)
      for(const client of [h,g]){
        assert.equal(await client.locator('#board').getAttribute('data-renderer'),'webgl2')
        assert.equal(await client.locator('#board').getAttribute('data-actors'),'3d')
      }
      await h.locator('#board').evaluate(el=>{
        const ctx=el.getContext('2d'),draw=ctx.drawImage
        window.frames3d=[]
        // Count only completed composites of the actual WebGL playfield.
        ctx.drawImage=function(...args){
          const result=draw.apply(this,args)
          if(args.length===5&&args[0] instanceof HTMLCanvasElement&&args[0].getContext('webgl2'))window.frames3d.push(performance.now())
          return result
        }
        window.finish3d=()=>{
          ctx.drawImage=draw
          const t=window.frames3d
          const dt=t.slice(1).map((v,i)=>v-t[i]).sort((a,b)=>a-b)
          const ms=t.at(-1)-t[0]
          return {gpu:el.dataset.gpu,canvas:[el.width,el.height],frames:t.length,ms:Math.round(ms),
            fps:+(1000*dt.length/ms).toFixed(1),p95ms:+dt[Math.floor(dt.length*.95)].toFixed(2),maxMs:+dt.at(-1).toFixed(2)}
        }
      })
    }
    await host.keyboard.down(target===3?'a':'d')
    await host.waitForTimeout(1800)
    await host.keyboard.up(target===3?'a':'d')
    if(tactical)assert((state.players[0].x-startX)*(target===3?-1:1)>1)
    await snap(host,mode+'-Einsatz')
    await host.keyboard.press('Space')
    if(tactical){
      await host.keyboard.down('m')
      await snap(host,mode+'-Karte')
      await host.keyboard.up('m')
      await wait(()=>state.players[0].guns[0].ammo<12||!state.players[0].alive)
    }
    if(benchmark){
      for(const key of (network?['w','s','s','w','a','d','w','s']:['w','s','s','w'])){
        await host.keyboard.down(key)
        await host.waitForTimeout(1450)
        await host.keyboard.up(key)
      }
      const result=await h.locator('#board').evaluate(()=>window.finish3d())
      assert(result.frames>0&&result.ms>=7000)
      console.log('3D',mode,result)
      if(network){
        clearInterval(load)
        assert(clients.every(ws=>ws.state.state.phase==='play'&&ws.traffic>10000))
        assert.deepEqual(errors,[])
        console.log('PASS',mode,'12 connected clients',seq,'commands per socket')
      }
      if(selected!=null)assert.equal(state.arena,selected)
      const filename=mode+(selected??'')+(network?'-network':'')+'-12.json'
      fs.writeFileSync(path.join(shots,filename),JSON.stringify({actors:'3d',players:12,clients:network?12:2,bots:network?0:10,...result},null,2))
      if(network)return
    }else console.log('FPS',await measure(host))
    await wait(()=>state.phase==='finished',102000)
    await host.waitForTimeout(1000)
    await snap(host,mode+'-Ergebnis')
    if(tactical){
      const clips=await h.locator('#board').evaluate(el=>el.ownerDocument.defaultView.startedClips)
      console.log('Audio starts',clips?.length,'distinct',new Set(clips).size)
      for(const file of ['locknload.wav','weapon_confirm.wav','moveout.wav','usp_unsil-1.wav',target===3?'lightwind.wav':'air_conditioner_loop_1.wav']){
        assert(clips?.includes(file),'Missing playback '+file+' / '+[...new Set(clips)])
      }
      if(mode==='squad'){
        assert(clips.some(file=>['guarding_a.wav','guarding_b.wav'].includes(file)),'No defence call')
        assert(clips.some(file=>['roger.wav','roger_that.wav','affirmative.wav'].includes(file)),'No team acknowledgement')
      }
      assert.equal(clips.filter(file=>file==='moveout.wav').length,1)
      assert(clips.some(file=>['ctwin.wav','terwin.wav','bombdef.wav','rescued.wav'].includes(file)))
    }
    assert.deepEqual(errors,[])
    console.log('PASS',mode,state.verdict)
    return
  }
  if(['zombie','coop','team','last'].includes(mode)){
    const coop=mode==='zombie'||mode==='coop',last=mode==='last'
    if(mode!=='zombie')guest=await page(local,'Mira')
    await host.click(enter)
    await h.locator('#mode').waitFor()
    assert(await h.locator('#survivalOptions').isHidden())
    if(guest&&coop){
      await guest.click(enter)
      await wait(()=>state?.players.length===2)
    }
    if(guest&&!coop){
      await h.locator('#mode').selectOption('0')
      await guest.click(enter)
      await wait(()=>state?.players.length===2)
      assert(await frame(guest).locator('#mode').isDisabled())
      await h.locator('#teams').selectOption('1')
      await wait(()=>state.teamPlay)
      await h.locator('#room-page-2').scrollIntoViewIfNeeded()
      await h.locator('#players .team').nth(1).selectOption('0')
      await wait(()=>state.players.every(p=>p.team===0))
      assert(await h.locator('#start').isDisabled())
      await h.locator('#balance').click()
      await wait(()=>state.players[1].team===1)
      await h.locator('#fill').click()
      await wait(()=>state.players.length===12)
      assert.equal(state.players.filter(p=>p.level===0).length,10)
      const difficulty=h.locator('#players select[aria-label^="Stärke "]').first()
      assert.deepEqual(await difficulty.evaluate(el=>Array.from(el.options,o=>o.text)),['Leicht','Mittel','Schwer'])
      assert.equal(state.players.filter(p=>p.team===0).length,6)
      if(last){
        // Keep the two idle test clients on the same side so two stationary
        // human players cannot stalemate after all bots have been eliminated.
        await h.locator('#players .team').nth(1).selectOption('0')
        await wait(()=>state.players[1].team===0)
        await h.locator('#players .team').nth(2).selectOption('1')
        await wait(()=>state.players[2].team===1)
      }
      await snap(host,mode+'-Teams')
      await h.locator('.room-tab').first().click()
    }
    await h.locator('#mode').selectOption(coop?'2':last?'1':'0')
    await wait(()=>state.mode===(coop?2:last?1:0))
    if(!coop)await h.locator('.room-tab').nth(1).click()
    if(last){
      await h.locator('#lives').selectOption('1')
      await wait(()=>state.lives===1)
    }else if(!coop){
      await h.locator('#goal').selectOption('2')
      await wait(()=>state.target===2)
    }
    if(mode==='coop'){
      await h.locator('#room-page-2').scrollIntoViewIfNeeded()
      for(let i=3;i<=4;i++){
        await h.locator('#add').click()
        await wait(()=>state.players.length===i)
      }
      await h.locator('.room-tab').first().click()
    }
    if(coop){
      await h.locator('.room-tab').nth(1).click()
      assert(await h.locator('#teams').isHidden())
      const multi=mode==='coop'
      assert.equal(await h.locator('#waveDuration option:checked').textContent(),multi?'Auto · 20 s':'Auto · 25 s')
      assert.equal(await h.locator('#strength option:checked').textContent(),multi?'Auto · 70 %':'Auto · 55 %')
      const autoCount=multi?23:11
      assert.equal(state.firstWave,autoCount)
      assert.equal(await h.locator('#zombieCount option:checked').textContent(),'Auto · '+autoCount+' in Welle 1')
      await snap(host,mode+'-Automatik')
      await h.locator('#zombieCount').selectOption('50')
      await wait(()=>state.firstWave===50&&!state.growHorde)
      await h.locator('#zombieCount').selectOption('0')
      await wait(()=>state.firstWave===autoCount&&state.growHorde)
      if(multi){
        await h.locator('#zombieCount').selectOption('12')
        await wait(()=>state.firstWave===12&&!state.growHorde)
      }
      await h.locator('#waveDuration').selectOption('10')
      await wait(()=>state.waveSeconds===10)
      await h.locator('#strength').selectOption('125')
      await wait(()=>state.zombiePower===125)
      if(guest){
        const g=frame(guest)
        await g.locator('#strength option[value="125"]:checked').waitFor({state:'attached'})
        assert(await g.locator('#waveDuration').isDisabled())
        assert(await g.locator('#strength').isDisabled())
        assert(await g.locator('#zombieCount').isDisabled())
        assert.equal(await g.locator('#zombieCount').inputValue(),'12')
        assert.equal(await g.locator('#waveDuration').inputValue(),'10')
        await h.locator('#strength').selectOption('0')
        await wait(()=>state.zombiePower===70&&state.waveSeconds===10)
      }
    }else assert(await h.locator('#survivalOptions').isHidden())
    if(last||coop)assert(await h.locator('#roundOptions').isHidden())
    await snap(host,mode+'-Werkbank')
    await readyAll(browser)
    await h.locator('#start').click()
    await wait(()=>state.phase==='play'&&state.t>=0)
    if(coop){
      assert.equal(state.players.length,mode==='coop'?4:1)
      assert.equal(state.waveSize,mode==='coop'?12:11)
      assert.equal(state.growHorde,mode==='zombie')
      assert.equal(state.waveSeconds,10)
      assert.equal(state.zombiePower,mode==='coop'?70:125)
      assert.match(await h.locator('#leader').textContent(),/Welle 1 · noch \d+ s/)
      await wait(()=>state.zombies?.length>0)
      await host.waitForTimeout(300)
    }else{
      assert(state.teamPlay)
      assert.match(await h.locator('#leader').textContent(),/Blau.+Orange/)
    }
    await snap(host,mode+'-Spiel')
    if(mode==='coop'){
      await wait(()=>state.watching||state.phase==='finished',120000)
      if(state.watching){
        await h.locator('#load').filter({hasText:'Du folgst'}).waitFor()
        await snap(host,'Koop-Zuschauen')
      }
    }
    await wait(()=>state.phase==='finished',last?240000:coop?120000:65000)
    if(coop){
      assert.equal(state.wave,1+Math.floor(state.t/600))
      if(mode==='coop')assert.equal(state.waveSize,12)
      assert.equal(state.players[0].lives,0)
      assert(state.verdict.startsWith('Welle '+state.wave+' ·'))
    }
    else for(const p of state.players)assert.equal(p.rank,state.players.find(v=>v.team===p.team).rank)
    await h.locator('#skipReport').click()
    if(state.report.awards.length)await h.locator('#finishReport').click()
    await h.locator('#again').waitFor()
    await snap(host,mode+'-Endstand')
    assert.deepEqual(errors,[])
    console.log('PASS',mode,state.verdict)
    return
  }
  if(!solo)guest=await page(local,'Mira')
  if(!full&&!solo){
    await host.click('#seriesMode')
    await host.click(enter);await host.click('[data-game=galopp] .enter')
    await host.click('#publishPlan')
    await host.click('[data-priority="0"]');await guest.click('[data-priority="0"]')
    await host.click('#seriesStart')
  }else await host.click(enter)
  await h.locator('#arenaChoice').waitFor()
  await h.locator('#mode').selectOption('0')
  assert.equal(await host.locator('#playing').textContent(),'Trigger Squad')
  assert.equal(await h.locator('#cover h1').textContent(),'Trigger Squad')
  assert.equal(await h.locator('title').textContent(),'Trigger Squad · LANcade')
  if(full)await guest.click(enter)
  if(solo){await h.locator('#room-page-2').scrollIntoViewIfNeeded();await h.locator('#fill').click();await h.locator('.room-tab').first().click()}
  if(guest)await frame(guest).locator('#players .line').nth(1).waitFor({state:'attached'})
  const others=full?await Promise.all(Array.from({length:10},(_,i)=>joinGuest(local,i+1))):[]
  await wait(()=>state?.players.length===(full||solo?12:2))
  const watcher=full||solo?await page(local,'Gast'):null
  if(watcher){
    await watcher.click(solo?'[data-game=triggerfriends] .watch':enter)
    await frame(watcher).locator('#wait').filter({hasText:'Du schaust zu'}).waitFor()
  }
  await host.bringToFront()
  const chosen=full?4:solo?3:0
  if(guest){assert(await frame(guest).locator('#arenaChoice').isDisabled());assert(await frame(guest).locator('#layout').isDisabled())}
  for(const layout of full?[0,1]:[0])for(const arena of full?Array.from({length:10},(_,i)=>i):[chosen]){
    await h.locator('#layout').selectOption(String(layout))
    await wait(()=>state.layout===layout)
    await h.locator('#arenaChoice').selectOption(String(arena))
    await wait(()=>state.arena===arena)
    const key='0-'+(full||solo?92:56)+'-'+arena+'-'+layout
    await h.locator('#preview[data-map="'+key+'"]').waitFor({state:'attached'})
    if(guest)await frame(guest).locator('#preview[data-map="'+key+'"]').waitFor({state:'attached'})
    const png=await h.locator('#preview').evaluate(el=>el.toDataURL())
    fs.writeFileSync(path.join(shots,'Karte-'+key+'.png'),Buffer.from(png.split(',')[1],'base64'))
  }
  const seats=state.players.length
  assert.deepEqual([state.seconds,state.target],seats===12?[150,14]:[120,6])
  if(guest)for(const id of ['duration','goal'])assert(await frame(guest).locator('#'+id).isDisabled())
  await h.locator('.room-tab').nth(1).click()
  await h.locator('#duration').selectOption('30')
  await wait(()=>state.seconds===30&&state.target===(seats===12?3:2))
  await h.locator('#goal').selectOption('-1')
  await wait(()=>state.target===0)
  if(guest)await frame(guest).locator('#goal option[value="-1"]:checked').waitFor({state:'attached'})
  if(full){
    await h.locator('#duration').selectOption('0')
    await h.locator('#goal').selectOption('0')
    await wait(()=>state.seconds===150&&state.target===14)
  }
  await h.locator('.room-tab').last().click()
  await h.locator('[data-topic=options]>summary').click()
  await h.locator('[data-chapter=weapons]>summary').click()
  assert.equal(await h.locator('#arsenal canvas').count(),10)
  await h.locator('#arsenal').screenshot({path:path.join(shots,'Waffen.png')})
  await h.locator('[data-topic=options]>summary').click()
  await h.locator('.room-tab').first().click()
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
  const board=h.locator('#board')
  assert.deepEqual([state.seconds,state.target],full?[150,14]:[30,0])
  assert.equal(await h.locator('#mouseAim').inputValue(),'1')
  if(full){
    const f=await source(host)
    await h.locator('#options').click()
    await h.locator('#sensitivity').evaluate(el=>{el.value='150';el.dispatchEvent(new Event('input'))})
    assert.equal(await h.locator('#gain').textContent(),'150 %')
    await h.locator('#preferences button').click()
    const box=await board.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2
    for(const [dx,dy] of [[0,-100],[0,100],[-100,-75],[150,70]]){
      await host.mouse.move(x+dx,y+dy)
      await wait(()=>Math.abs(state.players[0].a-Math.atan2(dy,dx))<.02)
    }
    await snap(host,'Freies-Fadenkreuz')
    await host.keyboard.press('f')
    await host.mouse.move(x,y-20)
    await host.waitForTimeout(100)
    assert(Math.abs(state.players[0].a-Math.atan2(70,150))<.02)
    await host.keyboard.press('f')
    await board.click({position:{x:box.width/2+120,y:box.height/2}})
    await f.waitForFunction(()=>document.pointerLockElement?.id==='board')
    await f.evaluate(()=>document.querySelector('#board').dispatchEvent(new MouseEvent('mousemove',{movementX:0,movementY:-80})))
    await wait(()=>Math.abs(state.players[0].a+Math.PI/4)<.025)
    const origin=state.players[0].x
    await host.keyboard.down('d')
    await wait(()=>state.players[0].x>origin+.25)
    await host.keyboard.up('d')
    assert(Math.abs(state.players[0].a+Math.PI/4)<.025,'Kamerabewegung verschiebt das freie Fadenkreuz')
    await host.keyboard.press('Escape')
    await f.waitForFunction(()=>!document.pointerLockElement)
    await h.locator('#options').click()
    await h.locator('#mouseAim').selectOption('0')
    assert(await h.locator('#speedLabel').isHidden())
    await h.locator('#preferences button').click()
    await host.mouse.move(x+150,y)
    await host.mouse.move(x+150,y-70)
    await wait(()=>Math.abs(state.players[0].a+Math.PI/2)<.001)
    await host.mouse.move(x+150,y)
    await wait(()=>Math.abs(state.players[0].a-Math.PI/2)<.001)
    assert.equal(await f.evaluate(()=>localStorage.getItem('htf.mouseAim')),'0')
    await h.locator('#options').click()
    await h.locator('#mouseAim').selectOption('1')
    assert.equal(await h.locator('#sensitivity').inputValue(),'150')
    await h.locator('#preferences button').click()
    console.log('PASS Freies Fadenkreuz im Lauf, Fixierung, 150 % Empfindlichkeit, Mausbindung und klassische Mausrichtung')
  }else await board.click({position:{x:125,y:96}})
  if(full){
    const labels=await host.evaluate(()=>['quiet','bomb','slot0','slot1','slot2'].map(key=>PARTY.keys.label('triggerfriends',key)))
    assert.deepEqual(labels,['C','G','1','2','3'])
  }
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
    await g.locator('#board').waitFor()
    assert.equal(await g.locator('#aim').count(),0)
    await g.locator('#board').click()
    await guest.keyboard.press('Escape')
    await g.locator('#options').click()
    await g.locator('#gore').selectOption('0')
    await g.locator('#preferences button').click()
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
    await late.click(enter)
    const l=frame(late)
    await l.locator('#preferences').waitFor()
    assert(await l.locator('#board').isHidden())
    await l.locator('#gore').selectOption('1')
    await l.locator('#preferences button').click()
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
    await h.locator('.lc-extra').filter({hasText:'Serie'}).waitFor()
    const recap=await h.locator('.lc-extra').boundingBox()
    const actions=await h.locator('.lc-actions').boundingBox()
    assert(recap.y+recap.height<=actions.y,'Serienstand verdeckt')
    await snap(host,'Endstand')
    await h.locator('#details').click()
    await h.locator('#statistics button').click()
    await readyAll(browser)
    await h.locator('#again').click()
    await wait(()=>state.phase==='play')
    assert.deepEqual([state.seconds,state.target],[30,0])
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
    await host.click('#seriesStart')
    await h.locator('#riders li').nth(1).waitFor({state:'attached'})
    await h.locator('#room-page-2').scrollIntoViewIfNeeded()
    await h.locator('#riders li').nth(1).waitFor()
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
