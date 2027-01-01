// Replay known public snapshots in the real room UI. No live match or profiles needed.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const path=require('node:path')
require('node:fs').mkdirSync('shots',{recursive:true})
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
let browser
async function run(){
  const {Board}=await import('../app/games/panic/board.mjs')
  const url=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('server timeout')),20000)
    server.stdout.on('data',d=>{
      const local=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
      if(local){clearTimeout(timer);resolve(local)}
    })
  })
  browser=await chromium.launch({channel:'chrome',headless:true})
  const page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true,userAgent:'Chrome LANcadeHandheld/1'})
  page.setDefaultTimeout(7500)
  const errors=[],sent=[]
  await require('./room-audio.cjs').instrument(page)
  page.on('pageerror',err=>{errors.push(err.message);console.error(err)})
  let socket,you='0'
  await page.routeWebSocket('**/socket/panic',ws=>{
    socket=ws
    ws.onMessage(m=>sent.push(JSON.parse(m)))
    ws.send(JSON.stringify({you}))
  })
  await page.goto(url)
  await page.click('[data-game=panic] .enter')
  await page.waitForSelector('iframe')
  const h=page.frameLocator('iframe'),el=id=>h.locator('#'+id)
  await el('field').waitFor({state:'attached'})
  const waitSocket=async old=>{
    for(let i=0;i<100&&socket===old;i++)await page.waitForTimeout(50)
    assert.ok(socket&&socket!==old)
  }
  await waitSocket()
  await el('track').evaluate(s=>{
    s.value='lakitu-s-stage'
    s.dispatchEvent(new Event('change'))
  })
  let round=1
  const names=['Kim','Jo','Lea','Ben','Ella','Tom','Max','Lia','Will','Liz','Finn','Mo']
  function snapshot(active,count=4,mode='royale'){
    const players=names.slice(0,count).map((name,i)=>{
      const b=new Board(i+5,mode)
      const j=active.indexOf(i)
      return {...b.view(),...b.stats,id:String(i),name,avatar:i,online:true,out:j<0,
        target:mode==='royale'&&j>=0&&active.length>1?String(active[(j+1)%active.length]):undefined}
    })
    return {phase:'running',round,mode,elapsed:23500,players,duelAt:active.length===2&&mode==='royale'?23500:null}
  }
  const send=msg=>socket.send(JSON.stringify(msg))
  const shot=name=>page.screenshot({path:'shots/panic-'+name+'.png'})
  const pad=async button=>{
    await page.evaluate(i=>window.LANcadePad(Array.from({length:16},(_,n)=>Number(i===n)),[0,0]),button)
    await h.locator('body').evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  }
  // Keep the time, the attack rail and the confirmed rescue visible together.
  for(const [width,height] of [[1280,800],[390,844],[320,640],[844,390]]){
    await page.setViewportSize({width,height})
    const msg=snapshot([0,1,2,3])
    const p=msg.players[0]
    p.cells='1'+p.cells.slice(1)
    p.rescue={id:1,close:true,left:1100,bonus:1000}
    p.warnings=[{w:3,h:1,type:6}]
    p.freeze=1000
    send(msg)
    await el('rescue').filter({hasText:'Gerettet! +1 s'}).waitFor()
    assert.ok(await el('clock').isVisible())
    assert.ok(await el('clockLabel').isHidden())
    const fits=await el('rescue').evaluate(label=>{
      const r=label.getBoundingClientRect(),t=document.querySelector('#clock').getBoundingClientRect()
      const box=label.closest('.stats').getBoundingClientRect()
      return r.left>=box.left&&t.right<=box.right&&r.top>=0&&r.bottom<=innerHeight&&
        (r.right<=t.left||r.bottom<=t.top)
    })
    assert.ok(fits,'rescue and clock must fit at '+width)
    await shot('rescue-warning-'+width)
    p.rescue.bonus=0
    send(msg)
    await el('rescue').filter({hasText:/^Gerettet!$/}).waitFor()
    p.danger=20
    send(msg)
    await el('clockLabel').waitFor()
    assert.ok(await el('rescue').isHidden())
    round++
  }
  await page.setViewportSize({width:1280,height:800})
  send(snapshot([0,1,2,3]))
  await el('field').waitFor()
  await page.locator('iframe').focus()
  await page.keyboard.press('Shift')
  const signal=()=>el('field').evaluate(()=>window.roomSignal())
  await page.waitForTimeout(500)
  assert.equal(await signal(),true,'music during play')
  assert.equal(await el('nowPlaying').textContent(),"Lakitu's Stage")
  send({...snapshot([0,1,2,3]),paused:true})
  await page.waitForTimeout(550)
  assert.equal(await signal(),false,'pause mutes all sustained notes')
  send(snapshot([0,1,2,3]))
  await page.waitForTimeout(450)
  assert.equal(await signal(),true,'music resumes')
  const clicks=()=>el('field').evaluate(c=>c.clicks)
  await el('field').evaluate(c=>{
    const start=OscillatorNode.prototype.start
    c.clicks=0
    OscillatorNode.prototype.start=function(at){
      if(this.frequency.value===286)c.clicks++
      return start.call(this,at)
    }
    c.restore=()=>{OscillatorNode.prototype.start=start}
  })
  for(const status of ['blocked','swapped']){
    const before=sent.length
    await page.keyboard.press('ControlLeft')
    for(let i=0;i<50&&sent.length===before;i++)await page.waitForTimeout(20)
    const input=sent.at(-1)
    assert.equal(input.action,'swap')
    assert.equal(input.round,round)
    await page.waitForTimeout(270)
    assert.equal(await clicks(),0,'waiting is silent')
    const receipt={type:'swapResult',swapId:input.swapId,index:56,status,round,at:23500}
    send(receipt);send(receipt)
    await page.waitForTimeout(110)
    assert.equal(await clicks(),status==='swapped'?1:0)
  }
  await el('field').evaluate(c=>c.restore())
  // The marker must be on the submitted pair even after the cursor moves.
  const marks=await el('field').evaluate(async(c,player)=>{
    const {draw}=await import('/panic/render.js')
    const canvas=document.createElement('canvas')
    canvas.style.cssText='width:310px;position:fixed;left:0;top:0;visibility:hidden'
    document.body.append(canvas)
    const g=canvas.getContext('2d',{willReadFrequently:true})
    player.x=0;player.y=11
    const paint=mark=>{
      // Start each readback with identical antialiasing and drawing state.
      g.reset()
      draw(canvas,player,2000,0,true,null,mark)
      return g.getImageData(0,0,canvas.width,canvas.height).data
    }
    paint(null) // allocate the backing store at its final size
    const base=paint(null)
    const counts=['pending','blocked','swapped'].map(status=>{
      const pixels=paint({index:56,status,age:10,duration:140})
      let pair=0,elsewhere=0,first
      for(let i=0;i<base.length;i+=4){
        if(base[i]===pixels[i]&&base[i+1]===pixels[i+1]&&base[i+2]===pixels[i+2])continue
        const x=(i/4%canvas.width)*310/canvas.width,y=Math.floor(i/4/canvas.width)*660/canvas.height
        if(x>=104&&x<=206&&y>=484&&y<=536)pair++
        else{elsewhere++;first??=[x,y,base[i],pixels[i]]}
      }
      return [pair,elsewhere,first]
    })
    canvas.remove()
    return counts
  },snapshot([0,1,2,3]).players[0])
  for(const [pair,elsewhere] of marks){
    assert.ok(pair>10&&elsewhere===0,JSON.stringify(marks))
  }
  assert.equal(new Set(marks.map(([pair])=>pair)).size,3)
  // The press locates the pair. A newer snapshot before release must not
  // silently retarget the gesture to the adjacent row.
  const lift=async rowSeq=>{
    const m=snapshot([0,1,2,3])
    Object.assign(m.players[0],{rowSeq,score:rowSeq})
    send(m)
    await el('score').filter({hasText:new RegExp('^'+rowSeq+'$')}).waitFor()
  }
  await lift(5)
  const bounds=await el('field').boundingBox(),tile=bounds.width/6.2
  await page.mouse.move(bounds.x+.6*tile,bounds.y+4.2*tile)
  await page.mouse.down()
  await lift(6)
  const pressed=sent.length
  await page.mouse.move(bounds.x+1.6*tile,bounds.y+4.2*tile)
  await page.mouse.up()
  for(let i=0;i<50&&sent.length===pressed;i++)await page.waitForTimeout(20)
  const gesture=sent[pressed]
  assert.deepEqual([gesture.action,gesture.x,gesture.y,gesture.rowSeq,gesture.round],['swap',0,3,5,round])
  const diff=await el('field').evaluate(async(field,p)=>{
    const {draw}=await import('/panic/render.js')
    const c=document.createElement('canvas')
    c.style.cssText='position:fixed;top:0;width:310px;visibility:hidden'
    document.body.append(c)
    const g=c.getContext('2d',{willReadFrequently:true})
    p.warnings=[{w:6,h:2,chain:true,building:true}]
    const sample=t=>{g.reset();draw(c,p,t,0,true,null);return g.getImageData(0,0,208,34).data}
    const prior=window.LANcadeMotion.matches
    try{
      return [false,true].map(reduce=>{
        window.LANcadeMotion.use(reduce)
        const a=sample(100),b=sample(300)
        return a.some((x,i)=>x!==b[i])
      })
    }finally{window.LANcadeMotion.use(prior);c.remove()}
  },snapshot([0,1,2,3]).players[0])
  assert.deepEqual(diff,[true,false])
  const seats=()=>h.locator('#links span').evaluateAll(nodes=>nodes.map(n=>n.dataset.seat))
  assert.deepEqual(await seats(),['#4','#2'])
  assert.equal(await h.locator('.seat:has([data-role=attacker])').getAttribute('data-seat'),'#4')
  sent.length=0
  round++
  for(const [width,height] of [[1280,800],[390,844]]){
    await page.setViewportSize({width,height})
    send(snapshot([0,1,2,3]))
    await el('attacker').filter({hasText:'Ben'}).waitFor()
    await page.evaluate(()=>document.fonts.ready)
    const before=await el('field').boundingBox()
    send(snapshot([0,1,2]))
    await el('attacker.changed').waitFor()
    assert.deepEqual(await seats(),['#3','#2'])
    assert.equal(await el('target.changed').count(),0)
    send(snapshot([0,1]))
    await el('play.finale').waitFor()
    assert.deepEqual(await el('field').boundingBox(),before)
    assert.equal(await h.locator('.other:visible').count(),1)
    assert.ok(await h.locator('.departure').count())
    assert.ok(await el('practice').isHidden())
    await shot('final-active-'+width)
    round++
  }
  send(snapshot([0,1,2]))
  await el('play.finale').waitFor({state:'detached'})
  send(snapshot([0]))
  await el('links').waitFor({state:'hidden'})
  assert.equal(await el('play.finale').count(),0)
  round++
  // The spectator's focus needs to move off a hidden, enlarged board.
  await el('play').evaluate(()=>window.LANcadeMotion.use(true))
  send(snapshot([1,2,3]))
  await el('practice').waitFor()
  await h.locator('.other').last().click()
  await el('preview').waitFor()
  send(snapshot([1,2]))
  await el('play.finalWatch').waitFor()
  assert.ok(await el('preview').isHidden())
  assert.equal(await h.locator('.departure').count(),0)
  await h.locator('.other:focus:visible').waitFor()
  await el('play').evaluate(()=>window.LANcadeMotion.use(false))
  round++
  send(snapshot([1,2,3,4,5,6,7,8,9,10,11],12))
  await el('practice').waitFor()
  await shot('practice-offer')
  await el('practice').tap()
  await el('goal').waitFor()
  await shot('practice-12')
  const box=await el('field').boundingBox()
  await page.touchscreen.tap(box.x+box.width*2.6/6.2,box.y+box.width*10.2/6.2)
  send(snapshot([1,2],12))
  await el('play.practicing.finale').waitFor()
  assert.equal(await h.locator('.other:visible').count(),2)
  await el('goal').filter({hasText:'geschafft'}).waitFor()
  await shot('practice-2')
  await page.keyboard.press('Escape')
  await el('play.finalWatch').waitFor()
  await pad(2);await pad()
  await el('play.practicing').waitFor()
  await pad(0);await pad()
  await el('goal').filter({hasText:'geschafft'}).waitFor()
  await pad(8);await pad()
  await el('play.finalWatch').waitFor()
  assert.ok(await el('cancel').isHidden())
  await el('practice').tap()
  await page.keyboard.press('ControlLeft')
  const old=socket
  await socket.close({code:1000})
  await waitSocket(old)
  send(snapshot([1,2],12))
  await el('play.finalWatch').waitFor()
  assert.ok(await el('task').isHidden())
  assert.equal(await h.locator('.departure').count(),0)
  round++
  await page.setViewportSize({width:1280,height:800})
  send(snapshot([1,2,3],4,'time'))
  await el('play.finale').waitFor({state:'detached'})
  await el('practice').click()
  await shot('practice-time')
  await page.keyboard.press('ControlRight')
  await el('goal').filter({hasText:'geschafft'}).waitFor()
  await el('retry').click()
  await el('goal').filter({hasText:'Schaffe'}).waitFor()
  round++
  send(snapshot([1,2,3]))
  await el('task').waitFor({state:'hidden'})
  await el('practice').click()
  send(snapshot([1,2]))
  await el('play.practicing.finale').waitFor()
  await page.keyboard.press('ControlLeft')
  send({...snapshot([1]),phase:'finished',duelAt:22800,duelIds:['1','2'],awards:[],
    report:{round,awards:[],elapsed:0,step:0,unlock:0}})
  await el('reportMeta').filter({hasText:'Jo gegen Lea · 0,7 s'}).waitFor()
  await page.waitForTimeout(1250)
  assert.equal(await signal(),true,'music continues beneath ceremony cues')
  assert.ok(await el('task').isHidden())
  assert.deepEqual(sent.filter(m=>m.type==='input'),[])
  assert.deepEqual(errors,[])
  console.log('PASS swap receipts, rescue with warnings, fixed board, changes of attacker, skipped pair, local touch, pad and keyboard puzzles, reconnect, short finale and ceremony')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{server.kill();await browser?.close()})
