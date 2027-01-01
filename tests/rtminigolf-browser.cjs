// Run from the repository root with Playwright and local Chrome.
const readyAll=require('./ready-all.cjs')
// node tests/rtminigolf-browser.cjs [runtime/LANcade.exe] [--feel|--art|--modes|--series|--full|--bots|--play|--tour=1..4 [--solo]]
// Source only: append --clock to --modes or --full for controlled match time.
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {setTimeout:sleep}=require('node:timers/promises')
const exe=process.argv.slice(2).find(a=>!a.startsWith('--'))
const full=process.argv.includes('--full'), series=process.argv.includes('--series'),bots=process.argv.includes('--bots')
const controlled=process.argv.includes('--clock')
if(controlled&&(exe||(!full&&!process.argv.includes('--modes'))))
  throw Error('--clock requires --modes or --full with the source server')
const server=spawn(exe?path.resolve(exe):process.execPath,exe?['--test']:
  [controlled?'tests/rtminigolf-clock-server.mjs':'app/server.mjs','--test'],
  {windowsHide:true,stdio:controlled?['ignore','pipe','pipe','ipc']:'pipe'})
let virtualMs=0
function advance(ms){
  return new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('No test clock acknowledgement')),5000)
    server.once('message',now=>{
      clearTimeout(timeout)
      virtualMs+=ms
      if(now!==virtualMs)reject(Error('Golf clock drift'))
      else resolve()
    })
    server.send(ms)
  })
}
const tour=Number(process.argv.find(a=>a.startsWith('--tour='))?.split('=')[1])
const feel=process.argv.includes('--feel')
const solo=process.argv.includes('--solo')||feel
const holeCount=tour===4?42:14
const play=process.argv.includes('--play')
const modes=process.argv.includes('--modes')
const art=process.argv.includes('--art')
const folder=path.resolve('out/rtminigolf',exe?'runtime':controlled?'clock':'source',art?'courses-42':modes?'modes':feel?'feel':solo?'solo':tour?'tour'+tour:full?'full':series?'series':bots?'bots':play?'play':'duel')
fs.mkdirSync(folder,{recursive:true})
let address='',browser,state,host,guest,spectator
const errors=[],pages=[]
server.stdout.on('data',d=>address+=d)
server.stderr.on('data',d=>errors.push(String(d)))
async function until(test,label,timeout=14000){
  const end=Date.now()+timeout
  do{
    assert.deepEqual(errors,[])
    if(await test())return
    await sleep(30)
  }while(Date.now()<end)
  throw Error('Timeout '+label+' '+JSON.stringify([state?.phase,state?.hole,state?.tick]))
}
const frame=p=>p.frameLocator('iframe')
const el=(p,q)=>frame(p).locator(q)
const enter='[data-game=rtminigolf] .enter'
async function snap(p,name){
  await p.screenshot({path:path.join(folder,name+'.png')})
}
async function create(name,mobile=false){
  const p=await browser.newPage({viewport:mobile?{width:390,height:844}:name?{width:900,height:630}:{width:1440,height:875},isMobile:mobile,hasTouch:mobile})
  pages.push(p)
  p.setDefaultTimeout(10000)
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  p.on('websocket',ws=>{
    if(!ws.url().includes('/socket/rtminigolf'))return
    p.game=ws
    ws.on('framereceived',({payload})=>{
      const msg=JSON.parse(payload)
      if(msg.type==='welcome')p.uid=msg.id
      if(msg.state){
        p.golf=msg.state
        if(!name)state=msg.state
      }
    })
  })
  if(!name)await p.addInitScript(()=>{
    const pad={mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
    window.mockPad=pad
  })
  const url=address.match(/http:\/\/127\.0\.0\.1:\d+\//)[0]
  await p.goto(name?url.replace('127.0.0.1','localhost'):url)
  if(name){await p.fill('#nick',name);await p.click('#saveName')}
  await p.locator(enter).waitFor()
  return p
}
async function retire(p){
  await el(p,'#options').click()
  await el(p,'#giveup').click()
  const {seconds,scoring}=p.golf
  assert.equal(await el(p,'#penalty strong').textContent(),scoring==='time'?seconds+' s · 11 Schläge':'11 Schläge · '+seconds+' s')
  await el(p,'#yes').click()
}
// Drive the client with the same limited shot search as a strong bot.
// The server still sees an ordinary gamepad / keyboard player.
async function puttCourseHole(){
  const {botPlan}=await import('../app/games/rtminigolf/bots.mjs')
  const f=await (await host.locator('iframe').elementHandle()).contentFrame()
  await host.bringToFront()
  await f.evaluate(()=>window.focus())
  let seed=501
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  while(!state.players[0].done){
    const player=state.players[0]
    const {angle,power,wait}=botPlan({...state,random},{...player,level:2})
    if(wait){await sleep(wait*1000/120);continue}
    const a=angle*Math.PI/180,r=Math.max(power,18)/100
    await f.evaluate(async axes=>{
      window.mockPad.axes=axes
      for(let i=0;i<5;i++)await new Promise(requestAnimationFrame)
      window.mockPad.axes=[0,0,0,0]
    },[r*Math.cos(a),r*Math.sin(a),0,0])
    if(power<18){
      await host.keyboard.down('Shift')
      for(let i=power;i<18;i++)await host.keyboard.press('ArrowDown')
      await host.keyboard.up('Shift')
    }
    await until(async()=>await el(host,'#percent').textContent()===power+' %','power '+power)
    await host.keyboard.press('Space')
    await until(()=>state.players[0].shots>player.shots,'stroke')
    await until(()=>!state.players[0].rolling&&!state.players[0].reset,'settle')
  }
  assert(state.players[0].holed,'failed to sink '+state.hole)
  console.log('PASS holed',state.hole,state.players[0].shots)
}
async function scenery(){
  const page=await browser.newPage({viewport:{width:1440,height:810}})
  page.on('pageerror',e=>errors.push(e.message))
  const url=address.match(/http:\/\/127\.0\.0\.1:\d+\//)[0]+'rtminigolf/render-test'
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<link rel="stylesheet" href="/ui-tokens.css"><body style="margin:0"><canvas id="course" style="width:100%;height:100%"></canvas></body>'}))
  await page.goto(url)
  const holes=await page.evaluate(async()=>{
    await Promise.all(['800 19px Barlow','900 20px Barlow'].map(font=>document.fonts.load(font)))
    const {courses,tours}=await import('./courses.js')
    const {site}=await import('./world-art.js')
    const view=await import('./view.js')
    const {sphere}=await import('./equipment.js')
    const {rollBy}=await import('./roll.js')
    // Sample at playing size. A change in the trajectory or camera alone
    // must not be enough to pass this check.
    const tile=document.createElement('canvas')
    tile.width=tile.height=32
    const ctx=tile.getContext('2d',{willReadFrequently:true})
    ctx.translate(16,16)
    function skin(q){
      ctx.clearRect(-16,-16,32,32)
      sphere(ctx,13,view.colors[0],1,q)
      return ctx.getImageData(0,0,32,32).data
    }
    const initial=[0,0,0,1],still=skin(initial)
    for(const [x,y] of [[4,0],[0,4],[-10,6],[12,-5]]){
      const current=skin(rollBy(initial,x,y))
      let changed=0
      for(let k=0;k<still.length;k+=4)if(Math.abs(still[k]-current[k])>50)changed++
      if(changed<20)throw Error('Ball markings barely move '+[x,y,changed])
    }
    const holes=tours[3].holes
    await Promise.all(holes.map(h=>site(courses[h].scene).decode()))
    const canvas=document.querySelector('#course')
    function render(id,player,events=[],tick=120,less=false,practice=false){
      const hole=courses.findIndex(c=>c.plan===id)
      const p=player&&{z:0,slot:0,shots:1,gate:0,rolling:false,...player}
      view.draw({hole,players:p?[p]:[],tick,events,contacts:true,phase:'playing',session:!practice},null,null,null,less,1000,true)
      return canvas.toDataURL()
    }
    for(const id of [5,18,37]){
      for(const less of [true,false]){
        if((render(id,null,[],0,less)===render(id,null,[],80,less))!==less)
          throw Error('Incorrect wind/water animation '+id)
      }
    }
    if(render(20,null,[],0)===render(20,null,[],270)||render(20,null,[],270)===render(20,null,[],340))
      throw Error('Missing hinge motion')
    if(render(20,{x:848,y:477,reset:390},[],270)===render(20,null,[],270))
      throw Error('Falling ball invisible')
    if(render(29,{x:450,y:470,convey:{kind:'drain',n:65,sx:529,sy:474}})!==render(29,null))
      throw Error('Drained ball crosses course on return')
    const trainingBall={x:270,y:470}
    for(const less of [true,false]){
      for(const tick of [150,196,222]){
        const same=render(2,trainingBall,[],tick,less,true)===render(2,trainingBall,[],tick,less,false)
        if(same===(tick===196))throw Error('Incorrect training warning at '+tick)
      }
    }
    window.detail=(id,player,tick)=>{render(id,player,[],tick,false,true)}
    if(render(8,null)!==render(8,{x:820,y:400,inside:true,transit:{index:0}}))
      throw Error('Tunnel passenger visible')
    if(render(39,null)===render(39,{x:590,y:650,inside:true,transit:{index:0}}))
      throw Error('Ferry passenger invisible')
    // A rising ferry must reuse its painted boards, shadow masks and water
    // texture, even though its position, scale and penumbra keep changing.
    const create=document.createElement
    let allocations=0
    document.createElement=function(name,...args){
      if(name==='canvas')allocations++
      return create.call(this,name,...args)
    }
    try{
      const hole=courses.findIndex(c=>c.plan===39)
      for(let tick=145;tick<340;tick+=6)
        view.draw({hole,players:[],tick,events:[]},null,null,null,false,tick,true)
    }finally{document.createElement=create}
    if(allocations)throw Error('Ferry created '+allocations+' canvases in motion')
    const splash=(age,less)=>{
      const hole=courses.findIndex(c=>c.plan===5)
      const pool=courses[hole].parts.find(p=>p.k==='w')
      const event={type:'water',x:pool.x,y:pool.y,slot:0,start:1000-age,duration:360,t:120}
      view.draw({hole,players:[],tick:120,events:[event]},null,null,null,less,1000,true,[event].values())
      if(canvas.getContext('2d').globalAlpha!==1)throw Error('Splash opacity leaked into next frame')
      return canvas.toDataURL()
    }
    if(splash(45,false)===splash(210,false)||splash(45,true)!==splash(210,true))
      throw Error('Splash timing or reduced motion')
    window.splash=splash
    if(render(19,{x:260,y:467,tilt:-1})===render(19,{x:260,y:467,tilt:1}))
      throw Error('Seesaw does not tilt')
    const bumper=courses.find(c=>c.plan===10).posts[0]
    if(render(10,null)===render(10,null,[{type:'bumper',t:114,x:bumper.x-bumper.r-14,y:bumper.y}]))
      throw Error('Bumper impact invisible')
    const [cx,cy]=courses[0].cup
    const sample=()=>{
      const x=Math.round((cx+20)*canvas.width/1672),y=Math.round((cy-78)*canvas.height/941)
      return canvas.getContext('2d').getImageData(x,y,1,1).data.toString()
    }
    render(1,null)
    const fabric=sample()
    render(1,{x:cx+20,y:cy-78})
    if(sample()!==fabric)throw Error('Ball covers flag')
    window.show=(hole,tick,reduced)=>{
      const c=courses[hole],[x,y]=c.tee
      const p={x,y,z:0,slot:0,shots:0,gate:0,rolling:false}
      view.draw({hole,players:[p],tick,events:[],contacts:false},p,null,{angle:c.angle,power:c.power??68},reduced,1000,true)
      return c.sails||c.mills.length||c.parts?.some(o=>'mprl'.includes(o.k))||['door','shutter','lift','jaw'].includes(c.feature?.kind)
    }
    window.gallery=i=>{
      document.body.style.cssText='margin:0;display:grid;grid-template-columns:repeat(3,480px)'
      document.body.replaceChildren(...tours[i].holes.map(h=>view.courseCard(h)))
    }
    return holes
  })
  assert.equal(holes.length,42)
  await page.evaluate(()=>{window.splash(145,false)})
  await snap(page,'splash')
  for(const [name,id,p,t] of [
    ['warning',2,{x:270,y:470},196],['warning-gate',50,{x:270,y:470},414],
    ['grass',39,{x:1226,y:275},120],['ferry',39,{x:844,y:464,inside:true,transit:{index:0}},243],
    ['trapdoor',20,{x:848,y:477,reset:390},271],['switch',47,{x:692,y:218},120]
  ]){
    await page.evaluate(args=>window.detail(...args),[id,p,t])
    await snap(page,name)
  }
  for(const [i,h] of holes.entries()){
    await page.evaluate(h=>{
      // Suppress cosmetic motion in both frames so the fluttering flag
      // cannot mask a stalled mechanical obstacle.
      if(window.show(h,0,true)){
        const canvas=document.querySelector('#course')
        const first=canvas.toDataURL()
        window.show(h,335,true)
        if(first===canvas.toDataURL())throw Error('Missing motion '+h)
      }
      window.show(h,123,false)
    },h)
    await snap(page,'hole-'+(i+1))
  }
  for(const [width,height] of [[1440,810],[390,844],[320,568],[833,468]]){
    await page.setViewportSize({width,height})
    await page.evaluate(async()=>{
      const {courses}=await import('./courses.js'),{draw}=await import('./view.js')
      const canvas=document.querySelector('#course'),ctx=canvas.getContext('2d')
      const {mat,angle}=courses[0],players=Array.from({length:12},(_,slot)=>({
        slot,shots:0,gate:0,z:0,rolling:false,vx:0,vy:0,x:mat.x,y:mat.y
      }))
      const state={hole:0,players,tick:10,events:[],contacts:false}
      const paint=()=>draw(state,players[0],null,{angle,power:100},false,1000,false)
      const proto=CanvasRenderingContext2D.prototype,original=proto.fillText
      let labels=[],numbers=0
      proto.fillText=function(t,...args){
        if(t===1)numbers++
        if(this===ctx&&typeof t==='string'&&/DU|%|●●|\+11/.test(t)){
          const m=ctx.getTransform(),w=(ctx.measureText(t).width+parseFloat(ctx.font.split(' ')[1])*1.1)*m.a
          if(m.e-w/2<1||m.e+w/2>canvas.width-1||m.f<12||m.f>canvas.height-12)
            throw Error('Clipped tee label '+[t,m.e,m.f,w,canvas.width])
          labels.push(t)
        }
        return original.call(this,t,...args)
      }
      try{
        for(const [mark,power,text] of [[true,true,'DU · 100 % · ●● 11'],[false,true,'100 % · ●● 11'],[true,false,'DU · ●● 11'],[false,false,'●● 11']]){
          window.lcPersonal={mark,power}
          for(const dx of [0,mat.w])for(const dy of [0,mat.h]){
            for(const p of players){p.x=mat.x+dx;p.y=mat.y+dy}
            labels=[];paint()
            if(labels.length!==1||labels[0]!==text)throw Error('Tee labels '+JSON.stringify(labels))
          }
        }
        window.lcPersonal={power:true}
        paint();numbers=0;paint()
        if(numbers)throw Error('Stationary ball redrawn')
        players[0].rolling=true;players[0].shots=1
        draw(state,players[0],null,null,false,1000,false)
        if(numbers!==1)throw Error('Rolling ball served from cache')
        players[0].rolling=false;players[0].shots=0
        paint()
      }finally{proto.fillText=original;delete window.lcPersonal}
    })
    await snap(page,'tee-12-'+width)
  }
  await page.setViewportSize({width:1440,height:1350})
  for(let i=0;i<3;i++){
    await page.evaluate(i=>window.gallery(i),i)
    assert.equal(await page.locator('canvas[data-ready]').count(),14)
    await snap(page,['dust-and-docks','road-to-empire','runes-of-dusk'][i])
  }
  await page.evaluate(async()=>{
    const {mechanisms,legacyProps}=await import('./world-art.js')
    if(mechanisms.src)throw Error('Legacy sheet requested by current courses')
    await legacyProps().decode()
    if(!mechanisms.naturalWidth)throw Error('Missing legacy artwork')
  })
  assert.deepEqual(errors,[])
  console.log('PASS 42 courts, wind, water, hatch, drain, flag, tunnel, ferry, seesaw, bumper, reduced motion, moving obstacles, 3 preview grids, lazy sheet, ball cache and 12-player tee labels')
}
async function feedbackTest(){
  const f=await (await host.locator('iframe').elementHandle()).contentFrame()
  await f.evaluate(()=>{
    window.focus()
    const send=WebSocket.prototype.send,start=OscillatorNode.prototype.start
    window.probe={shots:0,commands:[],counts:[],signals:[]}
    OscillatorNode.prototype.start=function(...args){
      if(this.frequency.value===390)probe.shots++
      return start.apply(this,args)
    }
    WebSocket.prototype.send=function(data){
      const cmd=JSON.parse(data)
      if(probe.manual&&cmd.type==='place')return
      if(cmd.type!=='shot')return send.call(this,data)
      probe.commands.push(cmd)
      if(probe.manual)return this.onmessage({data:JSON.stringify({type:'reject',seq:cmd.seq})})
      if(probe.reject)cmd.version--
      setTimeout(()=>send.call(this,JSON.stringify(cmd)),probe.delay)
    }
    const counter=document.querySelector('#shots')
    new MutationObserver(()=>{
      if(probe.counts.at(-1)!==counter.textContent)probe.counts.push(counter.textContent)
      if(probe.signals.at(-1)!==counter.dataset.signal)probe.signals.push(counter.dataset.signal)
    }).observe(counter,{childList:true,attributes:true})
  })
  const samples=await f.evaluate(async()=>{
    // Capture one animation callback, then drive the actual client at known times.
    const raf=window.requestAnimationFrame
    let paint
    window.requestAnimationFrame=fn=>{
      if(fn.name==='render'){paint=fn;return 0}
      return raf.call(window,fn)
    }
    for(let i=0;i<60&&!paint;i++)await new Promise(r=>raf.call(window,r))
    if(!paint)throw Error('Missing client animation callback')
    const values=[]
    probe.manual=true
    let t=performance.now()
    function key(code,pressed,at){
      const e=new KeyboardEvent(pressed?'keydown':'keyup',{code,cancelable:true})
      Object.defineProperty(e,'timeStamp',{value:at})
      dispatchEvent(e)
    }
    try{
      for(const fps of [15,30,60,120]){
        dispatchEvent(new Event('blur'))
        key('Escape',true,t);key('Escape',false,t)
        key('ArrowLeft',true,t);key('ArrowUp',true,t)
        for(let i=1;i<fps*.6;i++)paint(t+i*1000/fps)
        key('ArrowLeft',false,t+600)
        key('Space',true,t+600)
        key('ArrowUp',false,t+600)
        key('Space',false,t+600)
        t+=700
      }
      key('Escape',true,t);key('Escape',false,t)
      key('ArrowLeft',true,t);dispatchEvent(new Event('blur'))
      for(let i=1;i<=9;i++)paint(t+i*60)
      key('Space',true,t+600);key('Space',false,t+600)
      for(const c of probe.commands)values.push([c.angle,c.power])
      const positions=[]
      for(const fps of [15,30,60,120]){
        t+=700
        key('Escape',true,t);key('Escape',false,t)
        key('ShiftLeft',true,t);key('KeyF',true,t)
        key('ArrowRight',true,t)
        for(let i=1;i<fps*.6;i++)paint(t+i*1000/fps)
        key('ArrowRight',false,t+600)
        key('Space',true,t+600);key('Space',false,t+600)
        const from=probe.commands.at(-1).tee
        t+=700
        paint(t-20)
        mockPad.buttons[3].pressed=true
        mockPad.axes[1]=.5
        for(let i=0;i<fps*.6;i++)paint(t+i*1000/fps)
        mockPad.axes[1]=0
        mockPad.buttons[3].pressed=false
        paint(t+600)
        key('Space',true,t+600);key('Space',false,t+600)
        const to=probe.commands.at(-1).tee
        positions.push([from.x,from.y,to.x,to.y])
        // Move back to the same tee coordinates before changing refresh rate.
        t+=700
        paint(t-20)
        mockPad.buttons[3].pressed=true
        mockPad.axes[1]=-.5
        key('ShiftLeft',true,t);key('KeyF',true,t);key('ArrowLeft',true,t)
        for(let i=0;i<fps*.6;i++)paint(t+i*1000/fps)
        mockPad.axes[1]=0;mockPad.buttons[3].pressed=false
        key('ArrowLeft',false,t+600);key('ShiftLeft',false,t+600);key('KeyF',false,t+600)
        paint(t+600)
      }
      return {values,positions}
    }finally{
      probe.manual=false
      window.requestAnimationFrame=raf
      requestAnimationFrame(paint)
    }
  })
  assert.deepEqual(samples.values,[[-26,94],[-26,94],[-26,94],[-26,94],[-2,68]])
  assert.deepEqual(samples.positions,Array(4).fill([267,691,267,748]))
  console.log('PASS client commands, keyboard and stick placement at 15/30/60/120 Hz and no extra motion after blur')
  await host.keyboard.press('ArrowDown')
  await f.evaluate(()=>{
    for(let i=0;i<34;i++)for(const type of ['keydown','keyup'])
      dispatchEvent(new KeyboardEvent(type,{code:'ArrowDown',cancelable:true}))
  })
  await until(async()=>await el(host,'#percent').textContent()==='3 %','minimum power')
  for(const [delay,reject] of [[0,true],[80,true],[180,true],[0,false],[80,false],[180,false],[400,false]]){
    const n=state.players[0].shots
    await f.evaluate(opts=>Object.assign(probe,opts),{delay,reject,signals:[],commands:[]})
    await host.keyboard.press('Space')
    if(delay===400){
      await el(host,'#callout:text-is("Gesendet")').waitFor({timeout:1500})
      assert.equal(await el(host,'#shots').textContent(),String(n))
      await host.keyboard.press('Space')
    }
    if(reject){
      await el(host,'#toast:text-is("Neu zielen")').waitFor()
      await f.evaluate(()=>document.querySelector('#toast').hidden=true)
    }else{
      await until(()=>state.players[0].shots===n+1&&!state.players[0].rolling,'settle')
      await until(()=>f.evaluate(()=>probe.signals.includes('ready')),'ready ring')
    }
    const log=await f.evaluate(()=>probe)
    assert.equal(log.commands.length,1)
    assert.equal(log.shots,reject?n:n+1,'confirmed shot sounds')
    assert.equal(await el(host,'#shots').textContent(),String(log.shots))
    if(reject)assert(!log.signals.includes('accepted'))
    if(delay===400)assert(log.signals.includes('pending'))
  }
  assert.deepEqual(await f.evaluate(()=>probe.counts.filter(v=>v!=='0')),['1','2','3','4'])
  console.log('PASS accepted and rejected shots, counter, audio, pending, duplicate suppression and ready')

  const {match,shoot,step}=await import('../app/games/rtminigolf/match.mjs')
  const m=match(Array.from({length:8},(_,id)=>({id})),1)
  while(m.phase==='countdown')step(m)
  const shots=[[-13,96],[-11.5,96],[-11.25,96],[-11.5,98],[-13.5,99],[-11,93],[-12.5,97],[-12.75,98]]
  for(const [i,[angle,power]] of shots.entries())
    assert(shoot(m,m.players[i],{angle,power,version:m.players[i].version,round:1,hole:0}))
  const frames=[]
  while(m.tick<=492&&m.phase==='playing'){
    if(m.tick%2===0)frames.push(structuredClone({hole:m.hole,tick:m.tick,players:m.players,events:m.events,contacts:true}))
    step(m)
  }
  assert(frames.length>160)
  const page=await browser.newPage()
  const url=address.match(/http:\/\/127\.0\.0\.1:\d+\//)[0]+'rtminigolf/labels-test'
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<link rel="stylesheet" href="/ui-tokens.css"><body style="margin:0"><canvas id="course" style="width:100%;height:100%"></canvas></body>'}))
  await page.goto(url)
  await page.evaluate(async samples=>{
    await document.fonts.load('800 19px Barlow')
    const {draw}=await import('./view.js'),{W,H,courses}=await import('./courses.js')
    const [cx,cy]=courses[0].cup,canvas=document.querySelector('#course'),ctx=canvas.getContext('2d')
    const fill=ctx.fillText
    window.check=(fps,less)=>{
      const w=canvas.clientWidth,h=canvas.clientHeight,rot=h>w
      const scale=rot?Math.min(w/H,(h-151)/W):Math.min(w/W,h/H)
      const x=w/2+(rot?cy-H/2:cx-W/2)*scale,y=(rot?(h-25)/2:h/2)+(rot?W/2-cx:cy-H/2)*scale
      let labels=0,tick
      ctx.fillText=function(t,...args){
        if(typeof t==='string'&&/^(?:[1-8]|DU|●● \d+)$/.test(t)){
          labels++
          const m=ctx.getTransform(),z=parseFloat(ctx.font.split(' ')[1])
          const dx=Math.abs(m.e-x)-scale*((ctx.measureText(t).width+z*1.1)/2+1)
          const dy=Math.abs(m.f-y)-scale*(z*.75+1)
          if(Math.hypot(Math.max(0,dx),Math.max(0,dy))<Math.max(32*scale,20))
            throw Error('Cup obscured '+[w,h,fps,less,tick,t])
        }
        return fill.apply(this,arguments)
      }
      for(const s of samples){
        tick=s.tick
        if(tick%(120/fps)===0)draw(s,s.players[0],null,null,less,tick*1000/120,true)
      }
      return labels
    }
  },frames)
  for(const [width,height] of [[1280,720],[390,844]]){
    await page.setViewportSize({width,height})
    for(const fps of [15,60])for(const less of [true,false])
      assert(await page.evaluate(([fps,less])=>check(fps,less),[fps,less])>0)
  }
  assert.deepEqual(errors,[])
  console.log('PASS 8 players, cup clearance in landscape and portrait, 15/60 Hz and reduced motion')
}
async function run(){
  await until(()=>address.includes('http://127.0.0.1:'),'server')
  browser=await chromium.launch({channel:'chrome',headless:true})
  if(art)return scenery()
  host=await create()
  const card=host.locator('article[data-game=rtminigolf]')
  assert.equal(await card.locator('h3').textContent(),'MINIGOLF MAYHEM')
  assert.equal(await card.locator('.end').getAttribute('aria-label'),'Minigolf Mayhem schließen')
  assert.equal(await host.locator('[data-bind=rtminigolf]').textContent(),'Minigolf Mayhem')
  if(modes){
    await host.evaluate(()=>document.fonts.ready.then(()=>true))
    await until(()=>card.locator('#golfArt').evaluate(canvas=>{
      const ctx=canvas.getContext('2d')
      return [[1,1],[480,247],[958,492]].every(([x,y])=>ctx.getImageData(x,y,1,1).data[3]===255)
    }),'complete lobby artwork')
    for(const width of [320,390,661,1024,1920,1440]){
      await host.setViewportSize({width,height:875})
      const fits=await card.locator('h3').evaluate(title=>{
        const art=title.closest('.art').getBoundingClientRect(),box=title.getBoundingClientRect()
        return box.width>0&&box.left>=art.left&&box.right<=art.right
      })
      assert(fits,'Minigolf Mayhem card title at '+width)
      if(width===390)await card.screenshot({path:path.join(folder,'card-mobile.png')})
    }
    await card.screenshot({path:path.join(folder,'card.png')})
  }
  if(!bots&&!solo)guest=await create('Jule',true)
  if(series){
    await host.click('#seriesMode')
    await host.click(enter);await host.click(enter)
    await host.click('#publishPlan')
    await host.click('[data-priority="0"]')
    await guest.click('[data-priority="1"]')
    await host.click('#seriesStart')
  }else{
    await host.click(enter)
    if(guest)await guest.click(enter)
  }
  await el(host,'#start').waitFor()
  if(modes){
    const wallpaper=await el(host,'.lc-wall img').evaluate(async img=>{
      await img.decode()
      return {url:new URL(img.src).pathname,width:img.naturalWidth}
    })
    assert.equal(wallpaper.url,'/rtminigolf/wallpaper.webp')
    assert(wallpaper.width>960)
  }
  assert.equal(await el(host,'#setup h1').textContent(),'Minigolf Mayhem')
  await el(host,'#room-page-2').waitFor()
  if(guest)await el(host,'.who').nth(1).waitFor()
  if(full)for(let i=3;i<=12;i++){
    const p=await create('Gast '+i)
    await p.click(enter)
    await el(p,'#room-page-2').waitFor()
    await el(p,'#roster').waitFor()
  }
  if(bots){
    await el(host,'#level').selectOption({index:2})
    await el(host,'#fillBots').click()
    await el(host,'select[data-bot]').first().selectOption({index:0})
    await el(host,'select[data-bot]').nth(1).selectOption({index:1})
  }
  await until(()=>state?.players.length===(full||bots?12:solo?1:2),'roster')
  if(!series&&!full&&!bots){
    await el(host,'#room-page-0 .host-fold summary').click()
    await el(host,'.room-player-keys:visible,#bindings:visible').first().click()
    await host.locator('#keySettings[open]').waitFor()
    await host.click('#keyDone')
  }
  await el(host,'.room-tab').first().click()
  if(modes){
    const {courses,tours}=await import('../app/public/rtminigolf/courses.js')
    assert.equal(state.tour,0)
    for(const page of [host,guest]){
      await el(page,'[aria-controls="room-page-help"]').click()
      await el(page,'details[data-topic=options]>summary').click()
      await el(page,'details[data-topic=extra]>summary').click()
      assert(await el(page,'#room-page-help #golfLegend').isVisible())
      await el(page,'[aria-controls="room-page-0"]').click()
      assert.match(await el(page,'#golfLegend').textContent(),/2 weitere Bälle/)
      assert.deepEqual(await el(page,'#tour option').allTextContents(),[
        'Dust & Docks · 14 Löcher','Road to Empire · 14 Löcher','Runes of Dusk · 14 Löcher','Mayhem Marathon · 42 Löcher'
      ])
      assert.equal(await el(page,'#tour optgroup').count(),1)
      assert.equal(await el(page,'[data-world]').count(),4)
    }
    for(const [i,t] of tours.entries()){
      const key='[data-world="'+i+'"]'
      assert(await el(guest,key).isDisabled())
      await el(host,key).click()
      for(const page of [host,guest]){
        await until(async()=>await el(page,'#stages[data-tour="'+i+'"] canvas[data-ready]').count()===t.holes.length,'previews '+i)
        assert.deepEqual(await el(page,'#stages span').allTextContents(),t.holes.map(h=>courses[h].name))
        if(await el(page,'#stages').isVisible()){
          const clipped=await el(page,'#stages figure').evaluateAll(rows=>rows.filter(r=>r.scrollHeight>r.clientHeight+1).map(r=>r.innerText))
          assert.deepEqual(clipped,[],'full preview captions for '+t.name)
        }
        const data=await el(page,'#stages canvas').evaluateAll(nodes=>nodes.map(c=>c.toDataURL()))
        assert(data.every(image=>image.length>15000))
        assert.equal(new Set(data).size,t.holes.length)
      }
      await snap(host,'preview-'+i)
      if(i===0){
        if(!await el(host,'#stages').isVisible())await el(host,'#room-page-0 .host-fold summary').click()
        await el(host,'#stages figure').nth(4).click()
        assert((await el(host,'#detail h2').textContent()).includes(courses[t.holes[4]].name))
        await el(host,'#nextHole').click()
        await el(host,'#nextHole').click()
        assert((await el(host,'#detail h2').textContent()).includes(courses[t.holes[6]].name))
        await el(host,'#detail form button').click()
        await el(host,'.room-tab').first().click()
      }
    }
    await el(host,'[data-world="0"]').click()
    await el(host,'#scoreMode').selectOption('time')
    await until(()=>guest.golf.scoring==='time','guest scoring')
    assert(await el(guest,'#scoreMode').isDisabled())
    await el(host,'#addBot').click()
    await until(()=>state.players.length===3,'bot added')
  }
  if(tour){
    await el(host,'[data-world="'+(tour-1)+'"]').click()
    await until(()=>state.tour===tour-1,'host course')
  }
  if(solo){
    await el(host,'#scoreMode').selectOption('time')
    await until(()=>state.scoring==='time','solo time')
  }
  if((tour||play)&&guest){
    await until(()=>guest.golf?.tour===(tour?tour-1:0),'guest course')
    await el(host,'.room-tab').first().click()
    await el(host,'#contacts').uncheck()
    await el(host,'.room-tab').first().click()
    await until(()=>guest.golf?.contacts===false,'guest contacts')
    assert(await el(guest,'#tour').isDisabled())
    assert(await el(guest,'#contacts').isDisabled())
    assert.equal(await el(guest,'#stages span').count(),holeCount)
    await sleep(350)
  }
  await snap(host,'setup')
  await readyAll(browser)
  if(modes)spectator=await create('Möwe')
  await el(host,'#start').click()
  if(!series&&!bots&&!solo&&!modes){
    spectator=await create('Möwe')
    await spectator.click(enter)
    await el(spectator,'#play').waitFor()
    assert(!state.players.some(p=>p.id===spectator.uid))
  }
  if(controlled){
    await until(()=>state?.phase==='countdown','controlled start')
    await advance(2999)
    await until(()=>state.tick===-1,'last countdown tick')
    await advance(1)
    await until(()=>(modes?[host,guest]:pages).every(p=>p.golf?.tick===0),'all joined clients at tick 0')
  }
  await until(()=>state?.phase==='playing','start')
  if(feel)return feedbackTest()
  if(modes){
    // Test speed while the bot is on the course. On a busy host the
    // screenshots and dialog round-trip can outlast the first hole.
    const giveUpNow=async page=>{
      // Exercise the same three buttons without waiting for pointer movement
      // and the animation of two modal dialogs on each of the two clients.
      const penalty=await el(page,'#options').evaluate(button=>{
        const byId=id=>document.getElementById(id)
        button.click()
        if(!byId('help').open||byId('giveup').hidden)throw Error('Missing give up action')
        byId('giveup').click()
        if(!byId('confirm').open)throw Error('Missing confirmation')
        const text=byId('penalty').querySelector('strong').textContent
        byId('yes').click()
        return text
      })
      assert.equal(penalty,'80 s · 11 Schläge')
    }
    await giveUpNow(host)
    await until(()=>state.players[0].done,'host retired')
    assert(await el(host,'#speed').isHidden())
    await giveUpNow(guest)
    await el(host,'#speed').click()
    await until(()=>guest.golf.speed===8,'8x')
    assert(await el(guest,'#speed').isHidden())
    await spectator.click(enter)
    await el(spectator,'#play').waitFor()
    assert(!state.players.some(p=>p.id===spectator.uid))
    if(controlled){
      const {recordEvents}=await import('./rtminigolf-clock.mjs')
      const traces=pages.map(()=>[])
      function record(){pages.forEach((p,i)=>recordEvents(traces[i],p.golf))}
      await until(()=>pages.every(p=>p.golf?.speed===8),'all clients ready for 8x')
      record()
      await advance(125)
      await until(()=>pages.every(p=>p.golf.tick===120),'one second at 8x')
      record()
      for(let i=0;i<250&&state.phase==='playing';i++){
        const tick=state.tick
        await advance(40)
        await until(()=>pages.every(p=>p.golf.tick>tick&&p.golf.tick===state.tick),'8x frame')
        record()
      }
      const [trace]=traces
      assert.deepEqual(trace.map(e=>e[0]),trace.map((_,i)=>i+1))
      assert.equal(trace.at(-1)[1],'cup')
      for(const other of traces)assert.deepEqual(other,trace)
      console.log('Clock trace',JSON.stringify(trace))
    }
    await until(()=>state.phase==='break','break')
    assert.equal(state.speed,1)
    await until(async()=>/80,000 s/.test(await el(host,'#midRanks').textContent()),'time penalty')
    // Let the last cup animation complete before inspecting the overlay.
    await el(host,'#continueHole').waitFor({state:'visible'})
    await el(guest,'#awaitHost').waitFor({state:'visible'})
    for(const page of [host,guest,spectator]){
      await el(page,'#bestLegend').waitFor()
      assert.equal(await el(page,'#midRanks .golfBest').count(),1)
      assert.match(await el(page,'#midRanks>div:has(.golfBest) strong').textContent(),/^BOT [A-Za-z]/)
    }
    await el(guest,'#midRanks .rankInfo').first().click()
    assert.match(await el(guest,'#rankNote').textContent(),/80 s · 11 Schläge/)
    await snap(guest,'break-mobile')
    await snap(host,'break')
    for(const dir of ['Up','Down'])assert(await el(host,'#ranks'+dir).isHidden())
    assert(await el(guest,'#continueHole').isHidden())
    assert(await el(guest,'#awaitHost').isVisible())
    if(controlled)await advance(6500)
    else await sleep(6500)
    assert.equal(state.phase,'break')
    await el(host,'#continueHole').click()
    await until(()=>state.index===1,'new hole')
    await el(guest,'#rankNote').waitFor({state:'hidden'})
    assert.equal(state.speed,1)
    if(controlled){
      assert.equal(state.tick,-360)
      await advance(3000)
      await until(()=>pages.every(p=>p.golf.tick===0),'new hole at tick 0')
    }
    await until(()=>state.phase==='playing'&&state.index===1,'second hole at normal speed')
    await snap(host,'play')
    await snap(guest,'phone')
    await el(host,'#options').click()
    await el(host,'#showHand').uncheck()
    await el(host,'#help form button').click()
    await el(host,'#options').click()
    assert(!await el(host,'#showHand').isChecked())
    await el(host,'#showHand').check()
    await el(host,'#help form button').click()
    for(const p of [host,guest])assert(await el(p,'#course').evaluate(()=>
      !performance.getEntriesByType('resource').some(e=>e.name.endsWith('/mechanisms.png'))))
    await el(host,'#liveRanks').click()
    await until(async()=>/ s · Σ /.test(await el(host,'#scores').textContent()),'live times')
    await el(host,'#board form button').click()
    assert.deepEqual(errors,[])
    console.log('PASS all course previews, time scoring, host 8x and reset')
    return
  }
  if(tour||play){
    const ids=new Set()
    for(let i=0;i<holeCount;i++){
      await until(()=>state.index===i&&state.phase==='playing','hole '+i,20000)
      if(guest)assert.equal(state.contacts,false)
      ids.add(state.hole)
      await sleep(350)
      await snap(host,'bahn-'+(i+1))
      if(guest&&i===2){
        await snap(guest,'portrait')
        await el(guest,'#overview').click()
        await sleep(180)
        await snap(guest,'overview')
      }
      await puttCourseHole()
      if(guest)await retire(guest)
      if(i+1<holeCount)await el(host,'#continueHole').click()
    }
    await until(()=>state.phase==='finished','course end')
    assert.equal(ids.size,holeCount)
    assert.equal(state.players[0].holes,holeCount)
    assert(state.players.every(p=>p.cards.length===holeCount))
    await el(host,'#skipReport').click()
    await el(host,'#details').click()
    await sleep(300)
    if(solo){
      assert.equal(await el(host,'#statTable td .golfBest').count(),holeCount)
      await el(host,'#myBest').click()
      assert(await el(host,'#statTable td:nth-child(2)').evaluate(td=>td===document.activeElement))
    }
    await snap(host,'stats')
    assert.deepEqual(errors,[])
    console.log('PASS',tour,Array.from(ids),'all holes and results')
    return
  }
  await snap(host,'tee')
  if(guest){
    await el(guest,'#course').waitFor()
    // Free placement starts in the overview. Check both directions.
    assert.equal(await el(guest,'#overview').getAttribute('aria-pressed'),'true')
    await snap(guest,'overview')
    await el(guest,'#overview').click()
    await sleep(180)
    assert.equal(await el(guest,'#overview').getAttribute('aria-pressed'),'false')
    await snap(guest,'portrait')
    await el(guest,'#overview').click()
    assert.equal(await el(guest,'#overview').getAttribute('aria-pressed'),'true')
    assert.equal(await el(guest,'#stick').count(),0)
    await el(guest,'#course').press('ArrowUp')
    await el(guest,'#course').press('Space')
    await until(()=>state.players[1].shots===1,'keyboard shot')
  }
  await host.bringToFront()
  const f=await (await host.locator('iframe').elementHandle()).contentFrame()
  await f.evaluate(()=>window.focus())
  await host.keyboard.press('ArrowUp')
  await host.keyboard.press('Space')
  await until(()=>state.players[0].shots===1,'keyboard')
  if(full){
    await Promise.all(pages.slice(2,12).map(async p=>el(p,'#course').click({position:{x:570,y:320}})))
    await until(()=>state.players.every(p=>p.shots===1),'12 shots')
    await snap(host,'twelve')
    if(controlled)await advance(5000)
    await until(()=>state.players.every(p=>!p.rolling),'12 at rest')
    await Promise.all(pages.slice(0,12).map(p=>retire(p)))
    if(controlled){
      await until(()=>state.players.every(p=>p.done),'12 scores')
      await advance(10)
    }
    await until(()=>pages.every(p=>p.golf?.phase==='break'),'shared break')
    for(const p of pages){
      assert.deepEqual(p.golf.ranking,state.ranking)
      assert.equal(await el(p,'#midRanks>div').count(),12)
    }
    for(const [width,height] of [[844,390],[1280,720],[390,844],[1920,1080]]){
      await host.setViewportSize({width,height})
      await el(host,'#continueHole').waitFor()
      assert(await el(host,'#continueHole').evaluate(button=>{
        const panel=document.querySelector('#interlude').getBoundingClientRect()
        const row=document.querySelector('#midRanks .ownScore')
        const b=button.getBoundingClientRect()
        return row&&b.top>=panel.top&&b.bottom<=panel.bottom&&b.bottom<=innerHeight&&
          document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)===button
      }),'continue button clipped '+width)
      const up=el(host,'#ranksUp'),down=el(host,'#ranksDown'),list=el(host,'#midRanks')
      await list.evaluate(box=>box.scrollTop=0)
      await up.waitFor({state:'hidden'})
      if(width===844){
        await down.waitFor()
        const hidden=await list.evaluate(box=>Array.from(box.children).filter(row=>
          row.getBoundingClientRect().bottom>box.getBoundingClientRect().bottom+1).length)
        assert.equal(await down.textContent(),hidden+' ↓')
        await snap(host,'ranks-top')
        for(let i=0;i<12&&await down.isVisible();i++)await down.click()
        assert(await up.isVisible()&&await down.isHidden())
        assert(await list.evaluate(box=>box.lastElementChild.getBoundingClientRect().bottom<=box.getBoundingClientRect().bottom+1))
        await snap(host,'ranks-bottom')
        await up.click()
        await down.waitFor()
        await list.focus()
        await list.press('Home')
        await up.waitFor({state:'hidden'})
        assert.equal(state.phase,'break')
      }
      if(width===1920)await down.waitFor({state:'hidden'})
    }
    assert.deepEqual(errors,[])
    console.log('PASS 12 browser sessions, one spectator, all shots accepted')
    return
  }
  await sleep(850)
  await snap(host,'bankgeschaeft')
  if(!series&&!bots&&!solo){
    const uid=guest.uid
    guest.golf=null
    await guest.reload()
    await until(()=>guest.golf?.phase==='playing','reconnect')
    assert.equal(guest.uid,uid)
    assert.equal(guest.golf.players[1].shots,1)
    await guest.setViewportSize({width:844,height:390})
    await snap(guest,'landscape')
    await el(spectator,'#next').click()
    await snap(spectator,'watch')
    console.log('PASS F2, reconnect, mouse, spectator')
  }
  for(let i=0;i<holeCount;i++){
    await until(()=>state?.hole===i&&state.phase==='playing','course '+i,120000)
    if(i===1){
      await host.bringToFront()
      await f.evaluate(()=>window.focus())
      await sleep(350)
      await f.evaluate(()=>window.mockPad.buttons[0].pressed=true)
      await until(()=>state.players[0].shots===1,'pad')
      await f.evaluate(()=>window.mockPad.buttons[0].pressed=false)
      await sleep(480)
      if(guest)await el(guest,'#course').press('Space')
      await snap(host,'pfoertner')
      if(guest)await snap(guest,'pfoertner-phone')
    }else if(i===2){
      await el(host,'#course').click({position:{x:610,y:444}})
      await until(()=>state.players[0].shots===1,'mouse')
      await snap(host,'nadel')
    }
    await sleep(600)
    for(const p of guest?[host,guest]:[host]){
      if(!state.players.find(q=>q.id===p.uid).done)await retire(p)
    }
    if(i+1<holeCount)await el(host,'#continueHole').click({timeout:110000})
    console.log('PASS hole',i+1, state.tick)
  }
  await until(()=>state.phase==='finished','end',110000)
  await el(host,'#results').waitFor()
  if(!series&&await el(host,'#skipReport').isVisible())await el(host,'#skipReport').click()
  await el(host,'#details').waitFor()
  if(series){
    while(await el(host,'#nextAward').isVisible()){await el(host,'#nextAward').click();await sleep(300)}
  }else if(await el(host,'#finishReport').isVisible())await el(host,'#finishReport').click()
  await snap(host,'end')
  await el(host,'#details').click()
  await snap(host,'stats')
  await el(host,'#statistics button').click()
  if(series){
    await host.locator('#seriesStart').waitFor()
    const totals=await host.locator('#series .totalScore').allTextContents()
    assert(totals.some(t=>+t>0))
    console.log('Series totals',totals)
    await host.click('#seriesStart')
    await el(host,'#start:enabled').waitFor()
  }else{
    await readyAll(browser)
    await el(host,'#again').click()
    await until(()=>state.round===2&&state.phase==='countdown','rematch')
  }
  console.log('PASS 14 holes, mouse, simulated pad, ceremony, stats, '+(series?'round transition':'rematch'))
}
run().catch(async e=>{
  console.error(e,errors)
  if(host)await snap(host,'failure').catch(()=>{})
  process.exitCode=1
}).finally(async()=>{await browser?.close();server.kill()})
