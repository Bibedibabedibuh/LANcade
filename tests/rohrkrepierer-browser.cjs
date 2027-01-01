const {chromium}=require('playwright')
const readyAll=require('./ready-all.cjs')
const {spawn}=require('node:child_process'),fs=require('node:fs'),assert=require('node:assert/strict')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const mode=process.argv[2]||'full',exe=process.argv[3]
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const errors=[],dir='out/rk-tests/'
fs.mkdirSync(dir,{recursive:true})
let browser,log='',state,moves=[]
server.stdout.on('data',d=>log+=d)
server.stderr.on('data',d=>console.log(String(d)))
server.on('error',e=>errors.push(e.message))
async function until(fn,ms=15000){
  const limit=Date.now()+ms
  do{
    assert.deepEqual(errors,[])
    if(fn())return
    await sleep(50)
  }while(Date.now()<limit)
  throw Error('Timeout '+fn+' '+log)
}
async function run(){
  await until(()=>/http:\/\/127\.0\.0\.1:\d+\//.test(log),60000)
  const url=log.match(/http:\/\/127\.0\.0\.1:\d+\//)[0],invite=url.replace('127.0.0.1','localhost')
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({viewport:{width:1536,height:926},
    ...mode==='touch'?{hasTouch:true,userAgent:'Mozilla/5.0 LANcadeHandheld/1'}:{}})
  const open='[data-game=rohrkrepierer] .enter',h=host.frameLocator('iframe')
  const snap=(name,page=host)=>page.screenshot({path:dir+mode+'-'+name+'.png'})
  function listen(page){
    page.setDefaultTimeout(11000)
    page.on('pageerror',e=>{errors.push(e.message+' '+e.stack);console.error(e.message,e.stack)})
    page.on('websocket',ws=>{
      if(!ws.url().includes('/socket/rohrkrepierer'))return
      ws.on('framesent',({payload})=>{const m=JSON.parse(payload);if(m.type==='input')moves.push(m)})
      if(page===host)ws.on('framereceived',({payload})=>{const m=JSON.parse(payload);if(m.state)state=m.state})
    })
  }
  listen(host)
  if(mode==='edge-en'||mode==='massTurns')await host.addInitScript(()=>localStorage.setItem('lancade.language','en'))
  await host.addInitScript(()=>{
    if(navigator.userAgent.includes('LANcadeHandheld/1'))return
    window.mockButtons=[]
    window.mockAxes=[0,0,0,0]
    Object.defineProperty(navigator,'getGamepads',{value:()=>[{mapping:'standard',connected:true,buttons:window.mockButtons,axes:window.mockAxes}]})
    const outline=CanvasRenderingContext2D.prototype.strokeRect
    CanvasRenderingContext2D.prototype.strokeRect=function(x,y,w,h){
      if(this.canvas.id==='mapNav')this.canvas.dataset.viewWidth=w+3
      return outline.call(this,x,y,w,h)
    }
    const draw=CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText=function(text,...args){
      if(this.canvas.id==='field'&&text==='−90')this.canvas.dataset.lossColor=this.fillStyle
      if(this.canvas.id==='field'&&/^\d+(%|,\d s)$/.test(text))this.canvas.dataset.muzzle=text
      return draw.call(this,text,...args)
    }
  })
  if(mode==='combat')await host.emulateMedia({reducedMotion:'reduce'})
  await host.goto(url)
  await host.locator(open+':enabled').waitFor()
  assert.equal(await host.locator('[data-game=rohrkrepierer] h3').textContent(),'TANK TANTRUM')
  assert.equal(await host.locator('[data-bind=rohrkrepierer]').textContent(),'Tank Tantrum')
  if(mode==='pad'){
    const migrated=await host.evaluate(()=>{
      const keys=window.LANcadeKeys
      const layout=keys.padLayout('rohrkrepierer')
      const old=Object.fromEntries(Object.entries(layout).map(([name,[a,b]])=>[name,['Pad'+a,b==null?null:'Pad'+b]]))
      delete old.raise;delete old.lower
      Object.assign(old,{more:['Pad12',null],less:['Pad13',null],shield:['Pad10',null]})
      localStorage.setItem('lancade.keys.v1.padtest',JSON.stringify({padBindings:{rohrkrepierer:old}}))
      keys.profile('padtest')
      return keys.padLayout('rohrkrepierer')
    })
    assert.deepEqual([migrated.raise,migrated.lower,migrated.more,migrated.less,migrated.shield],[[12],[13],[34],[35],[10]])
  }
  if(mode==='renderer'){
    const {match}=await import('../app/games/rohrkrepierer/engine.mjs')
    const {TEAMS}=await import('../app/public/rohrkrepierer/rules.js')
    const g=match(Array.from({length:12},(_,i)=>({id:String(i)})),{mode:TEAMS,wind:0},314159)
    const results=await host.evaluate(async g=>{
      const {painter,muzzleLayout}=await import('/rohrkrepierer/paint.js')
      const canvas=document.createElement('canvas')
      canvas.width=1280;canvas.height=720
      canvas.style.cssText='position:fixed;inset:0;z-index:10000;width:1280px;height:720px'
      document.body.append(canvas)
      const c=canvas.getContext('2d',{willReadFrequently:true}),draw=painter(canvas)
      await Promise.all([0,1,2].map(n=>{
        const im=new Image();im.src='/rohrkrepierer/'+n+'.png';return im.decode()
      }))
      const view={x:0,y:-340,w:2400,h:1350},p=g.players[0]
      const render=(options={},v=view)=>draw(g,p,g.tick,options,[],null,v)
      const pixels=()=>c.getImageData(0,0,canvas.width,canvas.height).data
      function diff(a,b){
        let changed=0
        for(let i=0;i<a.length;i+=4)if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>12)changed++
        return changed
      }
      // Reuse the outer array as in receive(), skip revisions, then force a
      // full repaint of the same state and compare the resulting pixels.
      render()
      const seams=[]
      for(const i of [1,599,1198,602]){
        g.columns[i-1]=[402,423,480]
        g.columns[i]=[530]
        g.columns[i+1]=[510]
        g.rev+=3;render()
        const partial=pixels()
        g.round++;render()
        seams.push(diff(partial,pixels()))
      }
      g.columns=structuredClone(g.columns);g.rev++;render()
      const first=pixels()
      g.settings.map=1;render()
      const mapDiff=diff(first,pixels())
      const texts=[],write=c.fillText
      c.fillText=function(text,x,y,...args){
        const m=this.getTransform()
        texts.push({text,x:m.a*x+m.e,y:m.d*y+m.f,size:parseFloat(this.font.split(' ')[1])*m.d})
        return write.call(this,text,x,y,...args)
      }
      const [a,b]=g.players
      Object.assign(a,{x:1180,y:420,angle:52,hp:86})
      Object.assign(b,{x:1250,y:420,angle:52,hp:17})
      g.events=[{type:'hit',x:a.x,y:a.y,i:0,t:g.tick,n:14}]
      render()
      const team=texts.find(t=>t.text==='DU ♥ 86 T1'),other=texts.find(t=>t.text==='♥ 17 T2'),hit=texts.find(t=>t.text==='−14')
      g.events=[{type:'impact',w:0,x:830,y:400,id:123,t:g.tick-4}]
      render({light:false});const unlit=pixels()
      render();const light=diff(unlit,pixels())
      render({reduced:true});const reduced=pixels()
      render({reduced:true,light:false});const reducedDiff=diff(reduced,pixels())
      texts.length=0
      const close={x:870,y:70,w:660,h:371.25}
      render({},close)
      const local=texts.map(t=>t.text),noShot=pixels()
      g.shots=[{id:1,w:0,x:100,y:5,vx:50,vy:0,owner:0}]
      render({},close)
      const arrow=diff(noShot,pixels())
      g.shots=[]
      const steep=[]
      for(const angle of [82,90,98]){
        a.angle=angle;texts.length=0;render({},close)
        const mark=texts.find(t=>t.text==='DU ♥ 86 T1')
        const center=(a.x-close.x)*canvas.width/close.w
        // The entire team badge must clear the vertical line through the pivot.
        steep.push(Math.abs(center-mark.x)-37*canvas.width/close.w)
      }
      a.angle=52;render()
      const overlaps=[]
      let id=200
      for(const v of [view,close,{x:700,y:80,w:960,h:540}]){
        for(const reduced of [true,false])for(const angle of [0,52,82,90,98,128,180]){
          a.angle=angle
          const layout=muzzleLayout(canvas,v,a,g.L,68)
          g.events=[{id:id++,type:'hit',x:a.x,y:a.y,i:0,t:g.tick,n:45,direct:true}]
          for(const age of [0,4,12,24,38]){
            texts.length=0
            draw(g,a,g.tick+age,{reduced,readout:layout.bounds},[],null,v)
            const label=texts.find(t=>t.text==='−45')
            const {x,y,hw,hh}=layout.bounds
            const dx=Math.abs((x-v.x)*canvas.width/v.w-label.x)
            const dy=Math.abs((y-v.y)*canvas.height/v.h-(label.y-label.size*.36))
            if(dx<hw*canvas.width/v.w+label.size*1.37&&dy<hh*canvas.height/v.h+label.size*.64)
              overlaps.push({angle,age,reduced,w:v.w})
          }
        }
      }
      // Same blast, wind, pose and event ids. Only a hit that removes HP
      // should change the pixels on the tank. Damage labels sit outside the crop.
      const contour=(age,n,reduced=false,dead=false)=>{
        a.angle=90
        a.dead=dead?g.tick+120:0
        g.events=[{id:5000,type:'impact',w:7,x:a.x,y:a.y,i:1,t:g.tick}]
        if(n===0)g.events.push({id:5001,type:'block',x:a.x,y:a.y,i:a.slot,t:g.tick,side:1,shooters:[1]})
        if(n>0)g.events.push({id:5002,type:'hit',x:a.x,y:a.y,i:a.slot,t:g.tick,n})
        draw(g,a,g.tick+age,{reduced},[],null,close)
        const k=canvas.width/close.w
        return c.getImageData((a.x-close.x-8)*k,(a.y-close.y-41)*k,16*k,42*k).data
      }
      const change=(age,n,reduced,dead)=>diff(contour(age,null,reduced,dead),contour(age,n,reduced,dead))
      const contourPixels=[change(4,30),change(4,0),change(24,30),change(4,30,true),
        change(4,30,false,true),change(12,30,false,true)]
      contour(4,30)
      return {seams,mapDiff,team,other,hit,local,light,reducedDiff,arrow,steep,overlaps,contourPixels}
    },JSON.parse(JSON.stringify({...g,tick:60,round:1,settings:{map:0}})))
    console.log(results)
    assert.ok(results.seams.every(n=>n<10))
    assert.ok(results.mapDiff>10000)
    assert.ok(results.team.size>=11&&Math.abs(results.team.y-results.other.y)>16)
    assert.ok(results.hit.y<Math.min(results.team.y,results.other.y)-10)
    assert.ok(results.local.includes('DU ♥ 86 T1')&&results.local.length<12)
    assert.ok(results.steep.every(gap=>gap>0))
    assert.deepEqual(results.overlaps,[])
    assert.ok(results.light>200&&results.reducedDiff===0&&results.arrow>0)
    const [hurt,blocked,expired,reduced,fatal,gone]=results.contourPixels
    assert.ok(hurt>100&&reduced>100&&fatal>100)
    assert.deepEqual([blocked,expired,gone],[0,0,0])
    await host.locator('body > canvas').screenshot({path:dir+'renderer-teams.png'})
    assert.deepEqual(errors,[])
    return
  }
  if(mode==='effects'){
    // Keep this deterministic, independent of which weapons the live server drops.
    const {match,tick}=await import('../app/games/rohrkrepierer/engine.mjs')
    const {NAPALM,NUKE,STRIKE,BOUNCE,surface}=await import('../app/public/rohrkrepierer/rules.js')
    const g=match([{id:'a'},{id:'b'}],{wind:0})
    g.tick=1;g.dropAt=Infinity
    for(const [w,x] of [[NAPALM,770],[NUKE,1030],[STRIKE,1320],[BOUNCE,889]]){
      g.shots.push({w,x,y:surface(g,x)-1,vx:0,vy:130,id:++g.serial,born:1,owner:0,origin:600,angle:52,power:60})
    }
    await host.evaluate(async()=>{
      const {painter}=await import('/rohrkrepierer/paint.js')
      const canvas=document.createElement('canvas')
      canvas.width=1440;canvas.height=810
      document.body.append(canvas)
      canvas.style.cssText='position:fixed;inset:0;z-index:10000'
      window.drawTest=painter(canvas)
      const bg=new Image()
      bg.src='/rohrkrepierer/0.png'
      await bg.decode()
    })
    for(const time of [24,92,126]){
      while(g.tick<time)tick(g)
      const frame=JSON.parse(JSON.stringify({...g,settings:{map:0}}))
      await host.evaluate(async g=>{
        const {hazards}=await import('/rohrkrepierer/paint.js')
        const p=g.players[0]
        for(const reduced of [true,false])window.drawTest(g,p,g.tick,{reduced},hazards(g,p),null,{x:520,y:100,w:960,h:540})
      },frame)
      await host.locator('body > canvas').screenshot({path:dir+'effects-'+time+'.png'})
    }
    assert.deepEqual(errors,[])
    console.log('OK · vier Spezialwaffen im Browser mit simuliertem Spielstand')
    return
  }
  await snap('lobby')
  if(mode==='trajectory'){
    const {match,tick,input}=await import('../app/games/rohrkrepierer/engine.mjs')
    const {muzzle,G,ax}=await import('../app/public/rohrkrepierer/rules.js')
    const g=match([{id:'a',name:'Pilot'},{id:'b',name:'Ziel'}],{wind:5})
    g.columns=g.columns.map(()=>[440])
    for(const p of g.players)p.y=440
    const me=g.players[0]
    let publish,aim
    await host.routeWebSocket('**/socket/rohrkrepierer*',ws=>{
      publish=()=>ws.send(JSON.stringify({type:'state',state:{...g,phase:'running',round:1,settings:{map:0,mode:0},hostId:'a'}}))
      ws.onMessage(data=>{
        const m=JSON.parse(data)
        if(m.type==='input'&&m.angle>90)aim=m
      })
      ws.send(JSON.stringify({type:'welcome',id:'a'}))
      publish()
    })
    await host.click(open)
    await h.locator('#banner').filter({hasText:'3'}).waitFor()
    const frame=host.frames().find(f=>f.url().includes('/rohrkrepierer/'))
    await frame.evaluate(()=>{
      // The focused tank is drawn last. Undo the camera transform to compare
      // the actual barrel tip and the first dot in world coordinates.
      const c=document.querySelector('#field').getContext('2d'),{arc,drawImage}=c
      let dot,world
      window.samples=[]
      c.arc=function(x,y,r,...args){
        if(r===2.3){dot={x,y};world=this.getTransform().inverse()}
        return arc.call(this,x,y,r,...args)
      }
      c.drawImage=function(image,x,y,...args){
        if(dot&&x===0&&y===-20){
          const tip=world.multiply(this.getTransform()).transformPoint({x:142,y:0})
          if(!dot.tip)window.samples.push(dot)
          dot.tip={x:tip.x,y:tip.y}
        }
        return drawImage.call(this,image,x,y,...args)
      }
    })
    const read=()=>frame.evaluate(()=>window.samples.splice(0))
    const check=(samples,p,falling=false)=>{
      assert.ok(samples.length>=2)
      const a=muzzle(p,g.L,p.power),d=.6*.029
      for(const {x,y,tip} of samples){
        assert.ok(Math.abs(tip.x-a.x)<.001)
        if(!falling)assert.ok(Math.abs(tip.y-a.y)<.001)
        assert.ok(Math.abs(x-tip.x-a.vx*d-ax(g.wind)*d*d/2)<.001)
        assert.ok(Math.abs(y-tip.y-a.vy*d-G*d*d/2)<.001)
      }
    }
    await snap('countdown')
    await frame.waitForFunction(()=>window.samples.length>=3)
    check(await read(),me)
    await h.locator('#field').dispatchEvent('pointermove',{pointerType:'mouse',clientX:120,clientY:100})
    await until(()=>aim)
    await read()
    // Keep sending older aim snapshots before acknowledging the new input.
    for(let i=0;i<6;i++){g.tick+=3;publish();await sleep(50)}
    check(await read(),{...me,angle:aim.angle})
    input(g,me,aim)
    assert.equal(me.angle,aim.angle)
    g.tick=-1;me.y=392;me.air=true;me.vy=30;publish()
    await sleep(160)
    await read()
    await frame.waitForFunction(()=>window.samples.length>=3)
    check(await read(),me)
    const startY=muzzle(me,g.L,me.power).y
    while(me.air&&g.tick<60){
      tick(g);tick(g);tick(g);publish()
      await sleep(50)
    }
    await snap('landed')
    const fall=await read()
    check(fall,me,true)
    assert.equal(me.y,440)
    const endY=muzzle(me,g.L,me.power).y
    assert.ok(fall.some(s=>s.tip.y>startY+1&&s.tip.y<endY-1))
    check(fall.slice(-2),me)
    assert.deepEqual(errors,[])
    console.log('OK · Schussbahn beim Countdown, Vorzielen, Fallen und Aufsetzen')
    return
  }
  if(mode==='finale'){
    const {match,tick}=await import('../app/games/rohrkrepierer/engine.mjs')
    const g=match([{id:'a',name:'Pilot'},{id:'b',name:'Blitz'},{id:'c',name:'Erna'}],{wind:2,tiebreak:1})
    g.tick=g.end-9*60;g.dropAt=g.contestAt=Infinity
    g.players[1].score=g.players[2].score=4
    let publish
    await host.routeWebSocket('**/socket/rohrkrepierer*',ws=>{
      publish=()=>ws.send(JSON.stringify({type:'state',state:{...g,phase:'running',round:1,settings:{map:0,mode:0},hostId:'a'}}))
      ws.onMessage(()=>{})
      ws.send(JSON.stringify({type:'welcome',id:'a'}))
      publish()
    })
    await host.click(open)
    await h.locator('#play.urgent').waitFor()
    assert.match(await h.locator('#phase').textContent(),/4 ★/)
    g.tick=g.end-1
    g.shots.push({x:1100,y:50,vx:60,vy:0,w:0,id:1,born:g.tick,owner:0,angle:50,power:60,origin:400})
    tick(g);publish()
    await h.locator('#phase').filter({hasText:'LAST SHOT!'}).waitFor()
    await snap('last')
    while(!g.sudden&&!g.done)tick(g)
    assert.ok(g.sudden)
    publish()
    await h.locator('#phase').filter({hasText:'SUDDEN DEATH'}).waitFor()
    await h.locator('#watch').waitFor()
    assert.equal(await h.locator('#arsenal button:visible').count(),1)
    assert.match(await h.locator('#life').textContent(),/40/)
    await snap('sudden')
    assert.deepEqual(errors,[])
    console.log('OK · Endspurt, letzter Schuss, Sudden Death und automatisches Zuschauen')
    return
  }
  if(mode==='edge'||mode==='edge-en'||mode==='refill'||mode==='pad'||mode==='touch'||mode==='reserve'||mode==='combat'||mode==='recap'||mode==='feel'){
    // Keep the new weapons on screen together, using the real engine and client.
    const {match,tick,input,resolve}=await import('../app/games/rohrkrepierer/engine.mjs')
    const {SHEEP,BANANA,SQUAD,NAPALM,surface,drops,BOUNCE,STRIKE,TELEPORT,lead}=await import('../app/public/rohrkrepierer/rules.js')
    const edge=mode==='edge'||mode==='edge-en'
    const g=edge||mode==='refill'?match(Array.from({length:12},(_,i)=>({id:'s'+i,name:'Wolkenkratzer'+(10+i)})),{mode:1,wind:8},4141)
      :match([{id:'a',name:'Pilot'},{id:'b',name:'Blitz'}],{wind:0})
    g.tick=60;g.dropAt=Infinity
    g.columns=g.columns.map((_,i)=>[Math.round(420+30*Math.cos(i*.024))])
    const [me,enemy]=g.players
    Object.assign(me,{x:160,special:SHEEP,reserve:[BANANA,SQUAD,NAPALM,BANANA]})
    enemy.x=850
    for(const p of g.players)p.y=surface(g,p.x)
    for(const [w,x] of [[SHEEP,220],[BANANA,470],[SQUAD,550]]){
      g.shots.push({w,x,y:surface(g,x)-1,vx:10,vy:130,id:++g.serial,born:1,owner:0,origin:160,angle:52,power:60})
    }
    for(let i=0;i<64;i++)tick(g)
    if(edge||mode==='touch'||mode==='refill'){
      await host.setViewportSize({width:844,height:390})
      Object.assign(g,{tick:60,end:660,shots:[],events:[],squads:[],zones:[]})
      g.columns=g.columns.map((_,i)=>[i<604?420:480])
      g.original=g.columns.map(a=>a[0])
      Object.assign(me,{x:1196,y:420,lives:1,hp:90,lock:0})
      Object.assign(enemy,{x:950,y:420,score:123})
    }
    if(mode==='combat'){
      Object.assign(g,{tick:g.contestAt-1,wind:5,events:[],shots:[],squads:[]})
      Object.assign(me,{special:TELEPORT,reserve:[SHEEP,BOUNCE,STRIKE]})
      enemy.x=985;enemy.y=surface(g,enemy.x)
      g.bounty=1;enemy.score=6;enemy.streak[0]=2
      tick(g)
      for(const [w,x] of [[5,302],[SQUAD,750]])g.packs.push({id:++g.serial,x,y:241,air:true,end:g.end,w})
      g.packs[0].y=330
    }
    if(mode==='feel'){
      Object.assign(g,{tick:60,shots:[],events:[],squads:[]})
      Object.assign(me,{angle:0,goal:0,weapon:0,power:68,hp:100})
    }
    if(mode==='pad'){
      Object.assign(g,{tick:60,shots:[],events:[],squads:[],zones:[]})
      Object.assign(me,{angle:128,goal:128,weapon:0,power:68,special:TELEPORT,reserve:[],lock:0})
    }
    let publish
    const fireActions=[]
    await host.routeWebSocket('**/socket/rohrkrepierer*',ws=>{
      publish=()=>ws.send(JSON.stringify({type:'state',state:{...g,personal:{block:me.block,comparison:me.comparison,lastKO:me.lastKO},wanted:lead(g.players,g.bounty).wanted,phase:'running',round:1,settings:{map:0},hostId:me.id}}))
      ws.onMessage(raw=>{
        const m=JSON.parse(raw)
        if(['down','up','trigger'].includes(m.action))fireActions.push(m.action)
        if(mode==='feel'&&m.action==='down'&&me.shots===0)g.tick=62
        if(m.type==='input'){
          input(g,me,m)
          // Hold back acknowledgements so a rapid repeat must work without them.
          if(mode!=='feel'||me.shots===0||me.shots>=3)publish()
        }
      })
      ws.send(JSON.stringify({type:'welcome',id:me.id}))
      publish()
    })
    await host.click(open)
    const item=w=>h.locator('#reserve button[data-id="'+w+'"]')
    if(mode==='pad'){
      const field=h.locator('#field'),cursor=h.locator('#reticle')
      await field.waitFor()
      const frame=host.frames().find(f=>f.url().includes('/rohrkrepierer/'))
      const button=(i,pressed)=>frame.evaluate(([i,pressed])=>window.mockButtons[i]={pressed},[i,pressed])
      const stick=(i,value)=>frame.evaluate(([i,value])=>window.mockAxes[i]=value,[i,value])
      await frame.evaluate(()=>window.focus())
      const nav=h.locator('#mapNav')
      const width=()=>nav.evaluate(el=>Number(el.dataset.viewWidth))
      await h.locator('#mapNav[data-view-width]').waitFor()
      const initial=await width()
      const nextFrame=()=>frame.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
      for(const cycle of [async()=>{await button(3,true);await nextFrame();await button(3,false);await nextFrame()},
        ()=>host.keyboard.press('KeyF'),()=>h.locator('#fit').click()]){
        await cycle()
        await h.locator('#mapNav[data-view-width="600"]').waitFor()
        await cycle()
        await h.locator('#mapNav:not([data-view-width="600"])').waitFor()
        const framed=await width()
        assert.ok(framed>0&&framed<600&&framed!==initial)
        await cycle()
        await h.locator('#mapNav[data-view-width="'+initial+'"]').waitFor()
      }
      await button(12,true);await until(()=>me.goal===90)
      await button(12,false);await button(13,true);await until(()=>me.goal>95)
      await button(13,false);assert.equal(me.power,68)
      await stick(2,1);await until(()=>me.goal===0);await stick(2,0)
      await button(12,true);await until(()=>me.goal>6);await button(12,false)
      await button(13,true);await until(()=>me.goal<3);await button(13,false)
      assert.equal(me.power,68)
      await stick(1,-1);await until(()=>me.power>69);await stick(1,0)
      await button(4,true);await until(()=>me.weapon===TELEPORT);await button(4,false)
      await cursor.waitFor()
      const start=(await cursor.boundingBox()).x
      await stick(2,1);await sleep(290);await stick(2,0)
      assert.ok((await cursor.boundingBox()).x>start+20)
      const beforeKey=(await cursor.boundingBox()).x
      await host.keyboard.down('ArrowLeft');await sleep(160);await host.keyboard.up('ArrowLeft')
      await snap('crosshair')
      const box=await field.boundingBox(),spot=await cursor.boundingBox()
      assert.ok(spot.x<beforeKey)
      const x=(spot.x+spot.width/2-box.x)*2400/box.width
      await button(7,true);await sleep(180);await button(7,false)
      await until(()=>me.special===null)
      assert.ok(Math.abs(me.x-x)<1)
      await cursor.waitFor({state:'hidden'})
      assert.deepEqual(fireActions,[])
      assert.deepEqual(errors,[])
      console.log('OK · D-Pad, linker Stick, Teleport mit rechtem Stick und RT')
      return
    }
    if(mode==='refill'){
      await h.locator('#field').waitFor()
      assert.equal(await item(TELEPORT).count(),0)
      Object.assign(me,{lives:2,hp:1,safe:0})
      resolve(g,[{id:++g.serial,owner:1,target:0,w:0,x:me.x,y:me.y-10,origin:enemy.x}])
      publish()
      await h.locator('#banner').filter({hasText:'Wiedereinstieg'}).waitFor()
      for(let i=0;i<120;i++)tick(g)
      assert.equal(me.dead,0)
      publish()
      await item(TELEPORT).filter({hasText:'+1'}).waitFor()
      assert.equal(await item(TELEPORT).getAttribute('aria-pressed'),'false')
      await snap('last-life')
      await item(TELEPORT).click()
      await until(()=>me.weapon===TELEPORT)
      for(let i=0;i<180;i++)tick(g)
      publish()
      await item(TELEPORT).filter({hasText:'×1'}).waitFor()
      const cursor=h.locator('#reticle'),field=h.locator('#field')
      await cursor.waitFor()
      const box=await field.boundingBox()
      const point=x=>host.mouse.move(box.x+x*box.width/2400,box.y+box.height*.52)
      await point(me.x)
      await h.locator('#reticle.blocked').waitFor()
      await snap('blocked')
      await host.keyboard.press('KeyJ')
      assert.ok(me.special===TELEPORT||me.reserve.includes(TELEPORT))
      await host.keyboard.press('Digit1')
      await cursor.waitFor({state:'hidden'})
      await item(TELEPORT).click()
      await cursor.waitFor()
      const {teleportLanding}=await import('../app/public/rohrkrepierer/rules.js')
      const x=Array.from({length:20},(_,i)=>200+i*90).find(x=>teleportLanding(g,me,x))
      await point(x)
      await h.locator('#reticle:not(.blocked)').waitFor()
      await snap('crosshair')
      await host.mouse.down();await host.mouse.up()
      await until(()=>g.events.some(e=>e.type==='warp'&&e.i===me.slot))
      assert.ok(Math.abs(me.x-x)<4)
      assert.equal(g.shots.some(s=>s.w===TELEPORT),false)
      await item(TELEPORT).waitFor({state:'detached'})
      assert.deepEqual(errors,[])
      console.log('OK · letzter Teleport, Hinweis, Auswahl und Verbrauch')
      return
    }
    if(mode==='touch'){
      const field=h.locator('#field')
      await field.waitFor()
      await h.locator('#life').filter({hasText:'90'}).waitFor()
      const box=await field.boundingBox()
      const x=box.x+box.width*.36,y=box.y+box.height*.52
      const session=await host.context().newCDPSession(host)
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
      await until(()=>me.since===g.tick)
      await session.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
      // The next input is an ordered barrier, so cancellation must already have arrived.
      await field.press('KeyK')
      await until(()=>me.shield>0)
      assert.equal(me.since,null)
      assert.equal(me.shots,0)
      await host.touchscreen.tap(x,y)
      await until(()=>me.shots===1)
      assert.deepEqual(fireActions,['down','down','up'])
      me.special=TELEPORT;publish()
      await item(TELEPORT).tap()
      await h.locator('#reticle').waitFor()
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
      await session.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
      await field.press('KeyK')
      assert.equal(me.special,TELEPORT)
      await host.touchscreen.tap(x,y)
      await until(()=>me.shots===2)
      assert.ok(Math.abs(me.x-2400*.36)<4)
      assert.deepEqual(errors,[])
      console.log('OK · Handheld, Touchabbruch und erneutes Feuern')
      return
    }
    if(edge){
      const field=h.locator('#field')
      await field.waitFor()
      resolve(g,[7,SHEEP].map((w,i)=>({id:++g.serial,owner:i+1,target:0,w,x:1196+i*2,y:405,origin:950})))
      publish()
      await h.locator('#watch').waitFor()
      await field.locator('xpath=self::*[@data-loss-color]').waitFor()
      const notice=h.locator('#elimination')
      await notice.filter({hasText:mode==='edge'?'Du bist raus · Du schaust #2 zu':'You’re out · Watching #2'}).waitFor()
      for(const [width,height] of [[844,390],[1280,720],[1920,1080],[390,844],[844,390]]){
        await host.setViewportSize({width,height})
        const info=await field.evaluate(async canvas=>{
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
          const box=id=>document.getElementById(id).getBoundingClientRect()
          const r=box('feedback')
          const collisions=['phase','watch','hud','reserve','nav','vitals','options','banner'].filter(id=>{
            const q=box(id)
            return q.width&&q.height&&r.left<q.right&&r.right>q.left&&r.top<q.bottom&&r.bottom>q.top
          })
          const w=box('watch'),wanted=box('wanted')
          if(w.left<wanted.right&&w.right>wanted.left&&w.top<wanted.bottom&&w.bottom>wanted.top)collisions.push('watch/wanted')
          return {recap:box('feedback').height>0,overlap:box('phase').bottom>w.top,
            collisions,inside:r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,
            loss:canvas.dataset.lossColor,foreign:box('awards').height>0}
        })
        await snap('ko-'+width)
        assert.deepEqual(info,{recap:true,overlap:false,loss:'#ff8d88',foreign:false,collisions:[],inside:true})
      }
      assert.match(await h.locator('#feedback').textContent(),/−78.*−12/)
      await h.locator('#next').click()
      await h.locator('#follow').filter({hasText:'Wolkenkratzer12'}).waitFor()
      await notice.filter({hasText:'#3'}).waitFor()
      await h.locator('#options').click()
      await h.locator('#say').uncheck()
      await h.locator('#prefs form button').click()
      await h.locator('#feedbackText:empty').waitFor({state:'attached'})
      assert.equal(await notice.isVisible(),true)
      g.tick=me.lastKO.t+120
      publish()
      await notice.waitFor({state:'hidden'})
      assert.equal(await h.locator('#watch').isVisible(),true)
      assert.deepEqual(errors,[])
      console.log('OK · eigenes KO, Zuschauerwechsel, vier Größen, Sprüche aus und Ablauf')
      return
    }
    if(mode==='feel'){
      await h.locator('#field').waitFor()
      await host.keyboard.down('KeyJ')
      await until(()=>me.since===62)
      g.tick=69;publish()
      await h.locator('#power').filter({hasText:/↻ 68 %|…/}).waitFor()
      assert.equal(await h.locator('#pressure').evaluate(el=>el.style.getPropertyValue('--pct')),'68%')
      await host.keyboard.up('KeyJ')
      await until(()=>me.shots===1)
      assert.equal(me.power,68)
      assert.equal(await h.locator('#reload,.cool').count(),0)
      await host.keyboard.press('KeyJ')
      await host.keyboard.press('KeyJ')
      await until(()=>me.shots===3)
      assert.deepEqual(g.shots.map(b=>b.born),[69,69,69])
      assert.deepEqual(fireActions,['down','up','down','up','down','up'])
      g.shots=[];g.tick+=10;me.shield=g.tick+90;me.absorb=50
      const hit=()=>resolve(g,[{id:++g.serial,owner:1,target:0,w:0,x:me.x,y:me.y-10,origin:enemy.x}])
      hit();publish()
      await h.locator('#feedback.guarded').filter({hasText:'45 geblockt'}).waitFor()
      assert.equal(me.hp,100)
      g.tick+=12;hit();publish()
      await h.locator('#feedback.guarded').filter({hasText:/^5 geblockt$/}).waitFor()
      assert.equal(me.hp,60)
      await snap('partial')
      g.tick+=39;publish()
      await h.locator('#feedback.guarded').waitFor({state:'detached'})
      assert.deepEqual(errors,[])
      console.log('OK · Drei Schüsse ohne Bestätigung, Voll- und Teilblock')
      return
    }
    if(mode==='recap'){
      await h.locator('#field').waitFor()
      Object.assign(me,{power:75,comparison:{w:2,angle:52,power:68,t:g.tick,x:430,y:406,origin:160,kind:'middle'}})
      publish()
      await h.locator('#last').filter({hasText:'+7 %'}).waitFor()
      await snap('shot')
      await h.locator('#options').click()
      await h.locator('#compare').uncheck()
      await h.locator('#last:empty').waitFor({state:'attached'})
      await h.locator('#compare').check()
      await h.locator('#prefs form button').click()
      await host.setViewportSize({width:390,height:844})
      me.comparison.moved=true
      publish()
      await h.locator('#last').filter({hasText:'Standort geändert'}).waitFor()
      await snap('moved')
      me.hp=6
      resolve(g,[{id:++g.serial,owner:1,target:0,w:0,x:me.x,y:me.y-10,origin:enemy.x}])
      publish()
      await h.locator('#feedback').filter({hasText:'Blitz ✦ Kesselbolzen −6'}).waitFor()
      assert.equal(await h.locator('#elimination').textContent(),'')
      await snap('ko')
      assert.deepEqual(errors,[])
      console.log('OK · HUD +7, Standort, Option, KO')
      return
    }
    if(mode==='combat'){
      await h.locator('#incoming').waitFor()
      assert.match(await h.locator('#wanted').textContent(),/Blitz.*\+2/)
      assert.equal(await h.locator('#energy').count(),0)
      await item(STRIKE).click()
      await host.keyboard.press('KeyR')
      await until(()=>me.approach===-1)
      await item(BOUNCE).click()
      await h.locator('#mode').click()
      await until(()=>me.timer===4)
      await host.mouse.click(615,320,{button:'middle'})
      await sleep(250)
      enemy.dir=1;enemy.vx=21
      resolve(g,[{id:++g.serial,owner:0,target:1,w:0,x:enemy.x,y:enemy.y-12,origin:me.x,angle:52,power:68}])
      publish()
      await h.locator('#awards').waitFor()
      assert.match(await h.locator('#awards').textContent(),/MOVING TARGET!.*LONG SHOT!.*DIRECT HIT!/)
      await sleep(250)
      await snap('hit')
      await item(SHEEP).click()
      await host.keyboard.press('KeyJ')
      await until(()=>me.shots===1)
      await h.locator('#mode').filter({hasText:'Schaf'}).waitFor()
      await host.keyboard.press('KeyJ')
      await until(()=>g.shots.some(s=>s.trigger))
      assert.equal(me.since,null)
      assert.equal(me.shots,1)
      assert.equal(await h.locator('#reload,.cool').count(),0)
      const muzzle=async text=>h.locator('#field[data-muzzle="'+text+'"]').waitFor()
      await muzzle(me.power+'%')
      await h.locator('#options').click()
      assert.equal(await h.locator('#mobile').count(),0)
      assert.equal(await h.locator('#reduced').count(),0)
      assert.equal(await h.locator('#play.reduced').count(),1)
      assert.equal(await h.locator('#light').isDisabled(),true)
      assert.equal(await h.locator('#light').isChecked(),false)
      await h.locator('#prefs form button').click()
      await host.setViewportSize({width:390,height:844})
      await snap('mobile')
      await host.setViewportSize({width:1536,height:926})
      g.tick+=120;g.events=[];g.shots=[];g.packs=[]
      resolve(g,[{id:++g.serial,owner:0,target:1,w:7,x:enemy.x,y:enemy.y-12,origin:me.x,angle:52,power:68}])
      publish()
      await h.locator('#rivalry').filter({hasText:'REVENGE'}).waitFor()
      assert.equal(me.score,5)
      await h.locator('#wanted').waitFor({state:'hidden'})
      await muzzle(me.power+'%')
      await snap('revenge')
      const saved=await h.locator('#power').textContent()
      g.tick+=91;publish()
      await h.locator('#rivalry').filter({hasText:'KINGSLAYER  +2'}).waitFor()
      assert.equal(await h.locator('#power').textContent(),saved)
      assert.deepEqual(fireActions,['down','up','down','trigger'])
      await host.keyboard.down('KeyJ')
      await until(()=>me.since===g.tick)
      g.tick+=48;publish()
      // The HUD extrapolates up to four frames beyond the snapshot.
      await h.locator('#power').filter({hasText:/^5[0-4]\s*%$/}).waitFor()
      await host.keyboard.up('KeyJ')
      await until(()=>me.shots===2)
      assert.equal(me.power,50)
      assert.deepEqual(errors,[])
      console.log('OK · Trefferkombination, Schussstärke, Wind, drei Paketstufen, Anflug, Zünder und Fernzündung')
      return
    }
    await item(BANANA).click()
    await until(()=>me.weapon===BANANA)
    assert.equal(await item(BANANA).locator('b').textContent(),'×2')
    await host.keyboard.press('KeyE')
    await until(()=>me.weapon===SQUAD)
    await host.keyboard.press('Digit5')
    await until(()=>me.weapon===NAPALM)
    await item(SHEEP).click()
    await until(()=>me.weapon===SHEEP)
    await snap('hud')
    await host.keyboard.press('KeyJ')
    await until(()=>me.shots===1)
    await item(SHEEP).waitFor({state:'detached'})
    assert.equal(me.special,BANANA)
    await h.locator('#options').click()
    assert.equal(await h.locator('#mobile').count(),0)
    assert.equal(await h.locator('#light').isChecked(),true)
    await h.locator('#light').uncheck()
    assert.equal(await h.locator('#light').evaluate(()=>JSON.parse(localStorage.getItem('kessel.v1')).light),false)
    await h.locator('#prefs form button').click()
    await host.setViewportSize({width:390,height:844})
    await item(SQUAD).click()
    await until(()=>me.weapon===SQUAD)
    await snap('portrait')
    me.reserve=[...new Set(drops)].filter(w=>w!==me.special)
    await host.keyboard.press('KeyQ')
    await h.locator('#reserve button').nth(10).waitFor()
    await snap('all')
    await host.setViewportSize({width:844,height:390})
    await item(BANANA).click()
    await until(()=>me.weapon===BANANA)
    await snap('landscape')
    assert.deepEqual(errors,[])
    console.log('OK · Reserve mit Duplikaten, Direktwahl, E, Platz 5 und Einzelverbrauch')
    return
  }
  let guest,phone
  if(mode==='session'||mode==='phone'||mode==='turns'||mode==='massTurns'){
    guest=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1})
    listen(guest)
    await guest.goto(invite);await guest.fill('#nick','Mika');await guest.click('#saveName')
    await host.getByText('2 online').waitFor()
    phone=guest.frameLocator('iframe')
    if(mode==='session'){
      await host.click('#seriesMode');await host.click(open)
      await host.click('[data-game=galopp] .enter')
      await host.click('#publishPlan')
      await host.click('[data-priority="0"]')
      await guest.click('[data-priority="0"]')
      await host.locator('#series .rankRow:not(.waiting)').nth(1).waitFor()
      await host.click('#seriesStart')
    }else{await host.click(open);await guest.click(open)}
    await phone.locator('#setup').waitFor()
  }else await host.click(open)
  await h.locator('#setup').waitFor()
  assert.equal(await host.locator('#roomTitle').textContent(),'Tank Tantrum')
  assert.equal(await h.locator('#setup h1').textContent(),'TANK TANTRUM')
  assert.equal(await h.locator('title').textContent(),mode==='massTurns'?'Tank Tantrum · Boiler Cup':'Tank Tantrum · Kesselcup')
  if(mode==='turns'||mode==='massTurns'){
    const change=async(key,value)=>{
      await h.locator('#'+key).selectOption(String(value))
      await until(()=>state.settings[key]===value)
      await phone.locator('#'+key+':disabled option[value="'+value+'"]:checked').waitFor({state:'attached'})
    }
    assert.equal(state.settings.combat,0)
    await change('combat',1)
    await h.locator('#turnPreset').waitFor()
    await snap('lobby')
    for(const [preset,shots,time] of [[2,1,10],[0,1,20],[1,2,20]]){
      await h.locator('#turnPreset').selectOption(String(preset))
      await until(()=>state.settings.turnTime===time&&state.settings.turnShots===shots)
      await phone.locator('#turnPreset option[value="'+preset+'"]:checked').waitFor({state:'attached'})
    }
    await change('turnTime',15)
    await change('turnEscape',1)
    await change('turnTime',20)
    await snap('rules')
    if(mode==='massTurns'){
      await h.locator('#room-page-2').scrollIntoViewIfNeeded()
      await h.locator('#fill').click()
      await until(()=>state.players.length===12)
    }
    await readyAll(browser)
    await h.locator('#start:enabled').click()
    await until(()=>state?.turn?.stage==='aim')
    if(mode==='massTurns'){
      await snap('twelve')
      await snap('small',guest)
      await guest.setViewportSize({width:390,height:844})
      await snap('portrait',guest)
      assert.equal(await phone.locator('#turnOrder span').count(),12)
      assert.deepEqual(errors,[])
      return
    }
    const first=state.turn.slot,active=first?guest:host,waiting=first?host:guest
    const aim=active.frameLocator('iframe'),next=waiting.frameLocator('iframe')
    await aim.locator('#pass').waitFor()
    assert.equal(await next.locator('#pass').isVisible(),false)
    const other=state.players[1-first],goal=other.angle,power=other.power
    const prepare=waiting.frames().find(f=>f.url().includes('/rohrkrepierer/'))
    await next.locator('#planView').click()
    await next.locator('#planView').filter({hasText:/Zuschauen|Follow/}).waitFor()
    await prepare.evaluate(()=>window.focus())
    await waiting.keyboard.press('Digit5')
    await next.locator('#reticle').waitFor()
    await waiting.keyboard.press('Digit3')
    await next.locator('#reticle').waitFor({state:'hidden'})
    await waiting.keyboard.down('KeyW');await sleep(330);await waiting.keyboard.up('KeyW')
    await waiting.keyboard.press('KeyJ')
    await sleep(150)
    assert.equal(state.players[1-first].weapon,0)
    assert.equal(state.players[1-first].power,power)
    assert.equal(state.players[1-first].angle,goal)
    await snap('play')
    await snap('mobile',guest)
    await aim.locator('#field').evaluate(()=>window.focus())
    await active.keyboard.press('KeyJ')
    await until(()=>state.turn.stage==='resolve')
    await until(()=>state.turn.stage==='aim'&&state.turn.shots===1)
    assert.equal(state.turn.slot,first)
    await active.keyboard.press('KeyJ')
    await until(()=>state.turn.stage==='escape')
    await until(()=>state.turn.slot===1-first&&state.turn.stage==='aim')
    await until(()=>state.players[1-first].weapon===2&&state.players[1-first].power>power)
    const token=state.turn.id
    await next.locator('#pass').click()
    await until(()=>state.turn.id>token)
    assert.deepEqual(errors,[])
    console.log('OK · Turn presets, host/guest, private plan, Chaos, retreat and pass')
    return
  }
  if(mode==='check'){
    await h.locator('#variant').selectOption('2')
    await h.locator('#room-page-2').scrollIntoViewIfNeeded()
    for(let n=2;n<=5;n++){
      await h.locator('#add').click()
      await until(()=>state?.players.length===n)
    }
    await h.locator('#lineup button').filter({hasText:'3 gegen 2'}).waitFor()
    assert.ok(await h.locator('#start').isDisabled())
    assert.ok(await h.locator('#readyToggle').isHidden())
    await snap('uneven')
    await h.locator('#lineup button').filter({hasText:'+ 1 Bot'}).click()
    await until(()=>state.plan.sizes.join()==='3,3')
    await h.locator('#start:enabled').waitFor()
    await snap('even')
    await h.locator('#add').click()
    await h.locator('#lineup button').filter({hasText:'bestätigen'}).click()
    await until(()=>state.players.length===7&&!state.plan.blocked)
    const plan=state.plan.members
    await readyAll(browser)
    await h.locator('#start:enabled').click()
    await until(()=>state.phase==='running')
    assert.deepEqual(state.players.map(({id,team})=>({id,team})),plan)
    assert.deepEqual(errors,[])
    console.log('OK · Teamcheck')
    return
  }
  if(mode==='phone'){
    await host.keyboard.press('F2')
    await host.locator('#keySettings[open]').waitFor()
    assert.equal(await host.locator('#keyRows [data-action="jump"]').count(),0)
    await host.locator('#keyRows [data-action="next"] [data-slot="0"]').click()
    await host.keyboard.press('KeyV')
    await host.keyboard.press('Escape')
    await host.locator('#keySettings').waitFor({state:'hidden'})
  }
  await h.locator('#duration').selectOption('120')
  await until(()=>state?.settings.duration===120)
  const variant={lives:1,team:2,roulette:3,full:2}[mode]??0
  await h.locator('#variant').selectOption(String(variant))
  await until(()=>state?.settings.mode===variant)
  if(variant===2){
    await h.locator('#teams').selectOption('3')
    await until(()=>state.settings.teams===3)
  }
  if(mode==='duel'){
    await h.locator('#map').selectOption('1')
    await until(()=>state?.settings.map===1)
    await h.locator('#bounty').selectOption('1')
    await until(()=>state?.settings.bounty===1)
  }
  if(mode==='session')await h.locator('#map').selectOption('2')
  await h.locator('#room-page-2').scrollIntoViewIfNeeded()
  if(!guest)await h.locator('#add').click()
  if(!['duel','session','loot'].includes(mode)){
    await h.locator('#fill').click()
    await until(()=>state?.players.length===12)
    // Difficulty is now set per seat in the shared lobby.
    for(const [i,level] of [2,0].entries()){
      await h.locator('#roster select[data-bot]').nth(i).selectOption(String(level))
      await until(()=>state.players.filter(p=>p.bot!=null)[i]?.bot===level)
    }
  }
  await snap('setup')
  await readyAll(browser)
  await h.locator('#start:enabled').click()
  await until(()=>state?.phase==='running')
  assert.equal(state.players.length,['duel','session','loot'].includes(mode)?2:12)
  await until(()=>state.tick>=1)
  if(variant===2)assert.equal(new Set(state.players.map(p=>p.team)).size,3)
  if(variant===1)assert.ok(state.players.every(p=>p.lives===3))
  if(variant===3)assert.ok(state.players.every(p=>p.weapon===state.roulette))
  if(mode==='duel'){
    const field=h.locator('#field')
    const view=()=>field.evaluate(canvas=>{
      const {a,d,e,f}=canvas.getContext('2d').getTransform()
      return {x:-e/a,y:-f/d,w:canvas.width/a,h:canvas.height/d}
    })
    const initial=await view()
    await host.mouse.move(620,380)
    await host.mouse.wheel(0,-120);await sleep(250)
    const near=await view()
    assert.ok(near.w<initial.w)
    await snap('zoom')
    await host.mouse.wheel(0,240);await sleep(250)
    const far=await view()
    assert.ok(far.w>initial.w)
    await host.mouse.click(620,380,{button:'middle'});await sleep(250)
    const group=await view()
    for(const p of state.players){
      assert.ok(p.x>group.x&&p.x<group.x+group.w)
      assert.ok(p.y>group.y&&p.y<group.y+group.h)
    }
    await snap('tanks')
    await host.mouse.click(620,380,{button:'middle'});await sleep(250)
    assert.ok(Math.abs((await view()).w-far.w)<1)
    assert.equal(state.players[0].weapon,0)
    assert.equal(state.players[0].shots,0)
    await host.keyboard.press('KeyC')
  }
  if(mode==='loot'){
    await until(()=>state.packs.length>0)
    let held
    const limit=Date.now()+45000
    while(!state.players[0].reserve.length&&Date.now()<limit){
      const p=state.players[0]
      const target=state.packs.slice().sort((a,b)=>Math.abs(p.x-a.x)-Math.abs(p.x-b.x))[0]
      const dx=target?target.x-p.x:0
      const key=Math.abs(dx)<9?null:dx<0?'KeyA':'KeyD'
      if(key!==held){
        if(held)await host.keyboard.up(held)
        if(key)await host.keyboard.down(key)
        held=key
      }
      await sleep(120)
    }
    if(held)await host.keyboard.up(held)
    const w=state.players[0].reserve[0]
    const {drops,inventory}=await import('../app/public/rohrkrepierer/rules.js')
    const stock=inventory(state.players[0])
    assert.ok(drops.includes(w))
    await host.keyboard.press('Digit5')
    await until(()=>state.players[0].weapon===stock[0])
    await host.keyboard.press('Digit5')
    await until(()=>state.players[0].weapon===w)
    await snap('weapon')
    await host.keyboard.press('KeyJ')
    await until(()=>state.players[0].shots===1)
    stock.splice(1,1)
    assert.deepEqual(inventory(state.players[0]),stock)
    assert.equal(state.players[0].weapon,stock.includes(w)?w:0)
    assert.deepEqual(errors,[])
    console.log('OK · Zusatzwaffe eingesammelt und über Platz 5 abgefeuert',w)
    return
  }
  await host.keyboard.down('KeyD');await until(()=>moves.some(m=>m.dir===1))
  await host.keyboard.up('KeyD');await until(()=>moves.at(-1)?.dir===0)
  const frame=host.frames().find(f=>f.url().includes('/rohrkrepierer/'))
  await frame.evaluate(()=>window.mockButtons[14]={pressed:true})
  await until(()=>moves.at(-1)?.dir===-1)
  await frame.evaluate(()=>window.mockButtons[14]={pressed:false})
  await until(()=>moves.at(-1)?.dir===0)
  await host.keyboard.down('KeyJ');await sleep(570)
  const [tip,hud]=await frame.evaluate(()=>[document.querySelector('#field').dataset.muzzle,document.querySelector('#power').textContent.replace(' ','')])
  assert.equal(tip,hud)
  assert.match(tip,/^\d{2,3}%$/)
  if(mode==='duel')await snap('charging')
  await host.keyboard.up('KeyJ')
  await until(()=>state.players[0].shots>0)
  await snap('play')
  if(guest){
    await phone.locator('#field').press('KeyJ')
    await until(()=>state.players[1].shots>0)
    await snap('mobile',guest)
  }
  await until(()=>state.tick>=110)
  await host.keyboard.press('Digit2');await host.keyboard.press('KeyJ')
  await sleep(1300)
  await snap('live')
  await until(()=>state.packs.length>0)
  await host.keyboard.press('KeyF');await sleep(220)
  await snap('overview')
  await h.locator('#mapNav').click({position:{x:120,y:12}})
  await host.keyboard.press('KeyC');await sleep(400)
  await snap('pack')
  console.log('live',mode,state.tick,state.players.length,state.rev)
  if(mode==='phone'){
    await host.keyboard.press('Space')
    assert.ok(!moves.some(m=>m.action==='jump'))
    assert.equal(await phone.locator('#jump').count(),0)
    const before=moves.length
    await host.keyboard.press('KeyV')
    await until(()=>moves.slice(before).some(m=>m.weapon===2))
    await host.mouse.click(545,180,{button:'right'})
    await until(()=>moves.some(m=>m.action==='shield'))
    await until(()=>!state.players[0].dead)
    const beforeClick=moves.length
    await host.mouse.click(720,236)
    await until(()=>moves.slice(beforeClick).some(m=>m.action==='up'))
    const viewer=await browser.newPage()
    listen(viewer)
    await viewer.goto(invite);await viewer.fill('#nick','Gast');await viewer.click('#saveName')
    await viewer.locator(open+'[data-watch]').click()
    const v=viewer.frameLocator('iframe')
    await v.locator('#watch').waitFor()
    await v.locator('#next').click()
    await v.locator('#follow').getByText('Mika').waitFor()
    assert.equal(state.players.length,12)
    const me=state.players[1].id
    const game=guest.frames().find(f=>f.url().includes('/rohrkrepierer/'))
    await game.goto(game.url())
    await phone.locator('#field').waitFor()
    await until(()=>state.players[1].online)
    assert.equal(state.players[1].id,me)
    const seq=state.players[1].seq
    await until(()=>!state.players[1].dead)
    await phone.locator('#field').press('KeyJ')
    await until(()=>state.players[1].seq>seq)
    await guest.setViewportSize({width:390,height:844})
    await snap('portrait',guest)
    await snap('watch',viewer)
  }
  if(['session','full'].includes(mode)){
    await until(()=>state.tick>=state.end-9*60,125000)
    await snap('finale')
    await until(()=>state.phase==='finished',55000)
    await snap('places')
    if(mode==='full')await h.locator('#skipReport').click()
    await h.locator('#details').click({timeout:30000})
    if(mode==='full'){
      assert.match(await h.locator('#reportMeta').textContent(),/4 gegen 4 gegen 4/)
      if(state.personal?.lastKO){
        await h.locator('#lastKO summary').click()
        await h.locator('#lastKO p').waitFor()
      }
    }
    await snap('stats')
    await h.locator('#statistics button').click()
    assert.ok(state.report.awards.length<=5&&state.report.awards.every(a=>a.honor&&a.points===0))
    if(state.report.awards.length){
      for(let i=0;i<=state.report.awards.length;i++){
        await h.locator('#nextAward:enabled').click()
        await until(()=>state.report.step>i)
        if(i===0){
          await h.locator('.lc-hero small').filter({hasText:state.report.awards[0].name}).waitFor()
          await snap('honor')
        }
      }
    }
    await sleep(600)
    await snap('end')
    if(mode==='full'){
      await readyAll(browser)
      await h.locator('#again').click()
      await until(()=>state.round===2&&state.phase==='running')
    }else{
      await host.locator('#series').waitFor({timeout:16000})
      await snap('series')
      await host.getByRole('button',{name:'Nächste Runde'}).click()
      await until(()=>host.frames().some(f=>f.url().includes('/galopp/')))
    }
  }
  assert.deepEqual(errors,[])
  console.log('OK',mode)
}
run().catch(e=>{console.error(e,log);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
