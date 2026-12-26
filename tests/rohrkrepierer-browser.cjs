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
  await until(()=>/http:\/\/127\.0\.0\.1:\d+\//.test(log))
  const url=log.match(/http:\/\/127\.0\.0\.1:\d+\//)[0],invite=url.replace('127.0.0.1','localhost')
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({viewport:{width:1536,height:926}})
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
  await host.addInitScript(()=>{
    window.mockButtons=[]
    Object.defineProperty(navigator,'getGamepads',{value:()=>[{mapping:'standard',connected:true,buttons:window.mockButtons,axes:[]}]})
    const draw=CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText=function(text,...args){
      if(this.canvas.id==='field'&&/^\d+(%|,\d s)$/.test(text))this.canvas.dataset.muzzle=text
      return draw.call(this,text,...args)
    }
  })
  if(mode==='combat')await host.emulateMedia({reducedMotion:'reduce'})
  await host.goto(url)
  await host.locator(open+':enabled').waitFor()
  assert.equal(await host.locator('[data-game=rohrkrepierer] h3').textContent(),'TANK TANTRUM')
  assert.equal(await host.locator('[data-bind=rohrkrepierer]').textContent(),'Tank Tantrum')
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
  if(mode==='reserve'||mode==='combat'){
    // Keep the new weapons on screen together, using the real engine and client.
    const {match,tick,input,resolve}=await import('../app/games/rohrkrepierer/engine.mjs')
    const {SHEEP,BANANA,SQUAD,NAPALM,surface,drops,BOUNCE,STRIKE,TELEPORT,lead}=await import('../app/public/rohrkrepierer/rules.js')
    const g=match([{id:'a',name:'Pilot'},{id:'b',name:'Blitz'}],{wind:0})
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
    if(mode==='combat'){
      Object.assign(g,{tick:g.contestAt-1,wind:5,events:[],shots:[],squads:[]})
      Object.assign(me,{special:TELEPORT,reserve:[SHEEP,BOUNCE,STRIKE]})
      enemy.x=985;enemy.y=surface(g,enemy.x)
      g.bounty=1;enemy.score=6;enemy.streak[0]=2
      tick(g)
      for(const [w,x] of [[5,302],[SQUAD,750]])g.packs.push({id:++g.serial,x,y:241,air:true,end:g.end,w})
      g.packs[0].y=330
    }
    let publish
    const fireActions=[]
    await host.routeWebSocket('**/socket/rohrkrepierer*',ws=>{
      publish=()=>ws.send(JSON.stringify({type:'state',state:{...g,wanted:lead(g.players,g.bounty).wanted,phase:'running',round:1,settings:{map:0},hostId:me.id}}))
      ws.onMessage(raw=>{
        const m=JSON.parse(raw)
        if(['down','up','trigger'].includes(m.action))fireActions.push(m.action)
        if(m.type==='input'){input(g,me,m);publish()}
      })
      ws.send(JSON.stringify({type:'welcome',id:me.id}))
      publish()
    })
    await host.click(open)
    const item=w=>h.locator('#reserve button[data-id="'+w+'"]')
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
      await h.locator('#reload').waitFor()
      const muzzle=async text=>h.locator('#field[data-muzzle="'+text+'"]').waitFor()
      await muzzle('3,2 s')
      await h.locator('#options').click()
      assert.equal(await h.locator('#mobile').count(),0)
      assert.equal(await h.locator('#reduced').count(),0)
      assert.equal(await h.locator('#play.reduced').count(),1)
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
      await muzzle('1,2 s')
      await snap('revenge')
      const saved=await h.locator('#power').textContent()
      await host.keyboard.down('KeyJ')
      g.tick=me.lock-1;publish()
      await h.locator('.cool:visible').filter({hasText:'0,1'}).waitFor()
      await muzzle('0,1 s')
      assert.equal(await h.locator('#power').textContent(),saved)
      g.tick=me.lock;publish()
      await h.locator('#reload').waitFor({state:'hidden'})
      await muzzle(saved.replace(' ',''))
      await host.keyboard.up('KeyJ')
      g.tick+=19;publish()
      await h.locator('#rivalry').filter({hasText:'KINGSLAYER  +2'}).waitFor()
      assert.equal(await h.locator('#power').textContent(),saved)
      assert.deepEqual(fireActions,['down','up','trigger'])
      await host.keyboard.down('KeyJ')
      await until(()=>me.since===g.tick)
      g.tick+=48;publish()
      // The HUD extrapolates up to four frames beyond the snapshot.
      await h.locator('#power').filter({hasText:/^5[0-4]\s*%$/}).waitFor()
      await host.keyboard.up('KeyJ')
      await until(()=>me.shots===2)
      assert.equal(me.power,50)
      assert.deepEqual(errors,[])
      console.log('OK · Trefferkombination, Nachladen, Wind, drei Paketstufen, Anflug, Zünder und Fernzündung')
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
  if(mode==='session'||mode==='phone'){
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
  assert.equal(await h.locator('title').textContent(),'Tank Tantrum · Kesselcup')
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
    await h.locator('.room-tab[aria-controls="room-page-1"]').click()
    await h.locator('#bounty').selectOption('1')
    await until(()=>state?.settings.bounty===1)
  }
  if(mode==='session')await h.locator('#map').selectOption('2')
  await h.locator('#room-page-2').scrollIntoViewIfNeeded()
  if(!guest)await h.locator('#add').click()
  if(!['duel','session','loot'].includes(mode)){
    await h.locator('#level').selectOption('2')
    await h.locator('#add').click()
    await h.locator('#level').selectOption('0')
    await h.locator('#add').click()
    await h.locator('#level').selectOption('1')
    await h.locator('#fill').click()
    await until(()=>state?.players.length===12)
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
    await until(()=>state.tick>=state.players[0].lock&&!state.players[0].dead)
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
