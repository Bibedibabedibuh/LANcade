// node tests/aimgott-touch.cjs [runtime/LANcade.exe]
const {chromium}=require('playwright')
const {test}=require('node:test')
const assert=require('node:assert/strict')
const path=require('node:path')

test('AWP touch: drag the view without firing, then tap the painted moving plate',async t=>{
  const {partyClients}=await import('./party-clients.mjs')
  const {ShootingRange}=await import('../app/games/aimgott/range.mjs')
  const {url}=await partyClients(t,{exe:process.argv[2]&&path.resolve(process.argv[2])})
  const b=await chromium.launch({channel:'chrome'})
  t.after(()=>b.close())
  const page=await b.newPage({viewport:{width:1280,height:720},hasTouch:true,userAgent:'Mozilla/5.0 LANcadeHandheld/1'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    if(!location.pathname.includes('/aimgott'))return
    const raf=requestAnimationFrame
    window.requestAnimationFrame=fn=>fn.name==='render'?(window.paintFrame=fn,1):raf(fn)
    window.WebSocket=class extends WebSocket{
      constructor(...args){
        super(...args)
        window.sock=this
        this.addEventListener('message',e=>{
          const m=JSON.parse(e.data)
          if(m.type==='state')window.base=m.state
        })
      }
    }
  })
  await page.goto(url)
  await page.click('[data-game=aimgott] .enter')
  const game=page.frameLocator('#game iframe'),field=game.locator('#range')
  await game.locator('#start:enabled').waitFor()
  await field.evaluate(()=>{
    let time=0,serial=0
    performance.now=()=>time
    window.shots=[]
    sock.send=raw=>{
      const msg=JSON.parse(raw)
      if(msg.type==='shoot')shots.push(msg)
    }
    const el=id=>document.getElementById(id)
    const box=id=>el(id).getBoundingClientRect()
    const emit=s=>sock.onmessage({data:JSON.stringify({type:'state',state:s})})
    window.paint=ms=>{time=ms;emit({...scene,now:ms});paintFrame(time)}
    window.startScene=(map,x=.68)=>{
      shots.length=0
      const me={...base.players[0],name:'Schnellschütze 1',online:true,score:105}
      const players=[me,...Array.from({length:11},(_,i)=>({...me,id:'g'+i,name:'Testspieler Nr. '+(i+2),score:104-i}))]
      window.scene={...base,players,phase:'running',roundId:'match'+(++serial),map,leg:6,stage:3,
        startAt:0,endAt:180000,now:0,goal:3,target:{id:'disc',x,y:.46,depth:94,shownAt:0,
          motion:{kind:'horizontal',period:5700,dx:.026,dy:0}}}
      paint(0)
    }
    window.zoomIn=()=>el('zoom').click()
    window.offset=()=>{
      const a=box('range'),d=box('disc')
      return {x:d.left+d.width/2-a.left-a.width/2,y:d.top+d.height/2-a.top-a.height/2,
        radius:Math.min(a.width,a.height)*.475,w:a.width,h:a.height,diameter:d.width}
    }
    window.touch=(type,x=0,y=0)=>{
      const r=box('range')
      el('range').dispatchEvent(new PointerEvent('pointer'+type,{pointerType:'touch',pointerId:5,button:0,
        bubbles:true,isPrimary:true,clientX:r.left+r.width/2+x,clientY:r.top+r.height/2+y}))
    }
    window.tap=()=>{
      const {x,y}=offset()
      touch('down',x,y);touch('up',x,y)
    }
  })
  for(const [width,height,map] of [[844,390,'kasbah'],[1280,720,'freight'],[390,844,'yard'],[1920,1080,'atrium']]){
    await page.setViewportSize({width,height})
    const run=fn=>field.evaluate(fn)
    await field.evaluate((_,map)=>startScene(map),map)
    const before=await run(()=>{zoomIn();paint(100);return offset()})
    const drag=await run(()=>{
      const {w,h}=offset(),f=Math.min(w*.685,h*1.35)*2.25
      const dist=.35*f,steps=Math.ceil(dist/(w*.42))
      for(let j=0;j<steps;j++){
        const dx=dist/steps
        touch('down',0)
        for(let i=1;i<=8;i++)touch('move',-dx*i/8)
        touch('up',-dx)
      }
      paint(250)
      return {shots:shots.length,...offset()}
    })
    const result=await run(()=>{
      tap()
      return {shot:shots.at(-1),count:shots.length,scene}
    })
    const s=result.scene,g=new ShootingRange(s.players,0)
    Object.assign(g.state,s)
    g.boundary=9000;g.nextAt=Infinity
    g.advance(275)
    const verdict=result.shot&&g.shoot(s.players[0].id,result.shot)
    const more=await run(()=>{
      startScene(scene.map,.54)
      zoomIn()
      tap()
      const between=shots[0]
      startScene(scene.map,.54)
      zoomIn();paint(100)
      touch('down');touch('cancel');touch('up')
      const cancel=shots.length
      startScene(scene.map,.54)
      zoomIn();paint(100)
      touch('down');window.dispatchEvent(new Event('blur'));touch('up')
      const blur=shots.length
      startScene(scene.map,.54)
      zoomIn();paint(100)
      touch('down');zoomIn();touch('up')
      const switched=shots.length
      return {between,cancel,blur,switched}
    })
    const row={width,before,drag,attempts:result.count,shot:result.shot,verdict,score:g.state.players[0].score,...more}
    assert.ok(before.x>before.radius)
    assert.equal(row.drag.shots,0,'A swipe fired the AWP at '+row.width)
    assert.ok(Math.hypot(row.drag.x,row.drag.y)<row.drag.radius)
    assert.equal(row.attempts,1)
    assert.equal(row.shot.leg,6)
    assert.equal(row.shot.aimAt,250)
    assert.equal(row.verdict,'hit')
    assert.equal(row.score,106)
    assert.ok(Math.abs(row.between.x-.54)<.001,'A zoom changed the ray before the first new frame')
    assert.deepEqual([row.cancel,row.blur,row.switched],[0,0,0])
    const guards=await run(()=>{
      startScene(scene.map,.5)
      zoomIn();zoomIn();paint(10)
      touch('down')
      scene.target.id='replacement'
      paint(11);touch('up')
      const replaced=shots.length
      touch('down');touch('move',0,50);touch('up',0,50);paint(20)
      const vertical=offset()
      return {replaced,swipe:shots.length,vertical}
    })
    assert.deepEqual([guards.replaced,guards.swipe],[0,0])
    assert.ok(guards.vertical.y>before.y*2+40)
  }

  // Also exercise the browser's real pointer capture and touch-to-pad switch.
  await page.setViewportSize({width:844,height:390})
  await field.evaluate(()=>{
    window.focus()
    startScene('yard')
    zoomIn();paint(100)
  })
  const rect=await field.boundingBox(),x=rect.x+rect.width/2,y=rect.y+rect.height/2
  const cdp=await page.context().newCDPSession(page)
  const drag=(type,dx)=>cdp.send('Input.dispatchTouchEvent',{
    type,touchPoints:type==='touchEnd'?[]:[{x:x+dx,y}]
  })
  await drag('touchStart',0)
  await drag('touchMove',-300)
  await drag('touchEnd',-300)
  const target=await field.evaluate(()=>{paint(250);return offset()})
  assert.ok(Math.abs(target.x)<20)
  await page.touchscreen.tap(x+target.x,y+target.y)
  assert.equal(await field.evaluate(()=>shots.length),1)
  await field.evaluate(()=>{
    startScene('yard')
    parent.LANcadePad(Array(17).fill(0),[.8,0,0,0])
    paint(10)
  })
  assert.equal(await game.locator('#touchHint').isVisible(),false)
  await field.evaluate(()=>parent.LANcadePad(Array(17).fill(0),[0,0,0,0]))
  await page.touchscreen.tap(x,y)
  assert.equal(await game.locator('#touchHint').isVisible(),true)
  assert.equal(await field.evaluate(()=>shots.length),1)
  assert.deepEqual(errors,[])
})
