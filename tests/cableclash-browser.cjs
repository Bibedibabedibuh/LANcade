// Real time Chrome test. Optional arguments: Windows EXE, mode (session, mixed, motion, feedback, local, handheld, crash, scores or bots).
const {chromium}=require('playwright')
const readyAll=require('./ready-all.cjs')
const {spawn}=require('node:child_process')
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..'),shots=path.join(root,'shots')
const exe=process.argv[2]&&process.argv[2]!=='source'&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{cwd:root,windowsHide:true})
const errors=[],mode=process.argv[3]||'session',card='[data-game=cableclash] .enter'
let browser,host,guest
const ready=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),25000)
  server.on('error',reject)
  server.stderr.on('data',d=>console.log(String(d)))
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
const shot=(p,name)=>p.screenshot({path:path.join(shots,'cableclash-'+name+'.png')})
const frameProbe=()=>{
  // Independent RAF callback to distinguish gaps in frame delivery from
  // rendering the same plug position or not invalidating the canvas.
  let last
  window.frameGaps=[]
  function frame(){
    const now=performance.now()
    if(now-last>80)frameGaps.push([Math.round(performance.timeOrigin+last),Math.round(now-last)])
    last=now
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
async function page(url,name,odin=mode==='handheld'){
  const handheld={viewport:{width:960,height:540},deviceScaleFactor:2,isMobile:true,hasTouch:true,
    userAgent:'Mozilla/5.0 (Linux; Android 13; wv) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36 LANcadeHandheld/1'}
  const p=await browser.newPage(odin?handheld:name?{viewport:{width:844,height:390},isMobile:true,hasTouch:true}:{viewport:{width:1600,height:960}})
  if(name&&mode==='mixed')await p.emulateMedia({reducedMotion:'reduce'})
  p.setDefaultTimeout(11000)
  if(mode==='motion'&&process.env.CABLECLASH_TRACE)await p.addInitScript(frameProbe)
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
  p.on('websocket',ws=>{
    if(!ws.url().includes('/socket/cableclash'))return
    ws.on('framereceived',({payload})=>{
      const m=JSON.parse(payload)
      if(m.type==='state'){
        p.state=m.state
        if(m.state.phase==='running'){
          // Allow a tick to arrive while Playwright reads the two lists.
          p.recentLengths??=[]
          p.recentLengths.push(Object.fromEntries(m.state.players.map(q=>[q.slot,q.dnf?'–':String(q.length)])))
          if(p.recentLengths.length>3)p.recentLengths.shift()
        }
      }
      if(m.type==='welcome')p.uid=m.id
    })
    ws.on('framesent',({payload})=>{p.last=JSON.parse(payload)})
  })
  await p.addInitScript(()=>{
    window.padButtons=[]
    navigator.getGamepads=()=>[{mapping:'standard',buttons:Array.from({length:16},(_,i)=>({pressed:window.padButtons.includes(i)})),axes:[0,0]}]
    // Sample the actual drawing transform of the local plug, independently of server ticks.
    const roundRect=CanvasRenderingContext2D.prototype.roundRect
    window.plugPositions=[]
    window.motionPackets=[]
    // Both timestamps use the iframe clock. Keep no player names or credentials.
    window.WebSocket=class extends WebSocket{
      constructor(...args){
        super(...args)
        if(!this.url.includes('/socket/cableclash'))return
        window.testGameSocket=this
        let id
        this.addEventListener('message',({data})=>{
          const m=JSON.parse(data)
          if(m.type==='welcome')id=m.id
          const s=m.state
          if(m.type!=='state'||s.phase!=='running'||motionPackets.length>=1500)return
          const p=s.players.find(player=>player.id===id)
          if(!p)return
          const events=s.events.filter(e=>e.slot===p.slot).map(e=>e.kind)
          const last=motionPackets.at(-1)
          const reason=!p.steps?'start':events.includes('return')?'return':
            events.includes('shield')?'shield':last?.step===p.steps?last.reason:
            s.portals.includes(p.body[0])?'tunnel':'normal'
          motionPackets.push({arrival:performance.now(),time:s.time,round:s.round,step:p.steps,
            interval:p.interval,head:p.body[0],reason,events})
        })
      }
    }
    CanvasRenderingContext2D.prototype.roundRect=function(x,y,w,h,...rest){
      if(this.canvas.id==='grid'&&x===-23&&y===-22&&w===46&&h===44&&window.plugPositions.length<4000){
        const {e,f}=this.getTransform()
        window.plugPositions.push([performance.now(),e,f,motionPackets.length-1])
      }
      return roundRect.call(this,x,y,w,h,...rest)
    }
  })
  await p.goto(name?url.replace('127.0.0.1','localhost'):url)
  if(name){await p.fill('#nick',name);await p.click('#saveName');await p.locator('#who').waitFor({state:'hidden'})}
  return p
}
async function checkMotion(frame,role='host'){
  const {samples,packets}=await frame.locator('#grid').evaluate(()=>({samples:plugPositions,packets:motionPackets}))
  if(process.env.CABLECLASH_TRACE)fs.writeFileSync(path.join(shots,'cableclash-trace-'+role+'-'+Date.now()+'.json'),JSON.stringify({samples,packets}))
  const moving=samples.filter(sample=>packets[sample[3]].reason!=='start')
  assert.ok(moving.length>5,'plug should travel between server ticks')
  const repeats={normal:0,return:0,shield:0,tunnel:0}
  let longest=0,held=0,maxGap=0
  for(let i=1;i<moving.length;i++){
    const [now,x,y,index]=moving[i],prev=moving[i-1],kind=packets[index].reason
    const same=x===prev[1]&&y===prev[2]
    if(same)repeats[kind]++
    held=same&&kind==='normal'?held+now-prev[0]:0
    longest=Math.max(longest,held)
    if(mode==='motion')maxGap=Math.max(maxGap,now-prev[0])
  }
  console.log(role,'plug frames',moving.length,'repeats',repeats,'longest normal hold ms',Math.round(longest))
  assert.ok(repeats.normal<moving.length*.05,'unexpected pauses during free movement')
  if(mode==='motion'){
    const steps=packets.filter(p=>p.step>0)
    const gap=Math.max(...steps.slice(1).map((p,i)=>p.arrival-steps[i].arrival))
    console.log(role,'max packet gap ms',Math.round(gap),'max draw gap ms',Math.round(maxGap))
    assert.ok(steps.length>=30&&steps.every(p=>p.reason==='normal'&&p.head!=null))
    assert.ok(longest<100&&maxGap<150,'long hold or missing draws on a clear route')
  }
}
async function checkSprites(frame){
  const report=await frame.locator('#grid').evaluate(async()=>{
    const {Renderer}=await import('./renderer.js')
    const {powers}=await import('./arena.js')
    const canvas=document.createElement('canvas'),renderer=new Renderer(canvas)
    const keys=[1,2,3,10,...Object.keys(powers)],food=keys.map((_,i)=>i)
    const state={w:keys.length,h:1,players:[],events:[],blocks:[],portals:[],options:{},
      round:1,tick:1,food,values:{1:2,2:3,3:10},powerCells:{}}
    for(let i=4;i<keys.length;i++)state.powerCells[i]=keys[i]
    const images=[],g=renderer.g,draw=g.drawImage.bind(g)
    g.drawImage=(image,...args)=>{
      if(image!==renderer.base)images.push(image)
      draw(image,...args)
    }
    const frames=[false,false,true,false].map(reduced=>{
      renderer.set(state,null,reduced)
      renderer.draw(performance.now())
      return canvas.toDataURL()
    })
    return {draws:images.length,unique:new Set(images).size,stable:frames[0]===frames[1]&&frames[0]===frames[3],
      different:frames[0]!==frames[2]}
  })
  assert.deepEqual(report,{draws:36,unique:18,stable:true,different:true})
}
// Force both clients to switch rows even when the random chip placement
// would leave the ranking unchanged. Positions and server input stay real.
async function swapLeaders(frame){
  await frame.locator('#scoreRows').evaluate(list=>{
    const handle=testGameSocket.onmessage
    window.testLeaders=[]
    testGameSocket.onmessage=event=>{
      const m=JSON.parse(event.data),s=m.state
      if(m.type!=='state'||s.phase!=='running')return handle.call(testGameSocket,event)
      const leader=s.time<1500?null:s.time<3000?1:s.time<4500?0:1
      for(const p of s.players){
        p.rank=leader==null||p.slot===leader?1:2
        p.points=p.length=7+Number(p.slot===leader)
      }
      handle.call(testGameSocket,{data:JSON.stringify(m)})
      const first=Number(list.firstElementChild.dataset.slot)
      if(testLeaders.at(-1)!==first)testLeaders.push(first)
    }
  })
}
async function clearRoute(url,h){
  const idle=process.env.CABLECLASH_TRACE&&await browser.newPage()
  if(idle)await idle.evaluate(frameProbe)
  await host.click(card)
  await h.locator('#maps input[value=classic]').check()
  await checkSprites(h)
  guest=await page(url+'?spiel=cableclash','Mika')
  await h.locator('#players .line').nth(1).waitFor({state:'attached'})
  await readyAll(browser)
  await h.locator('#start').click()
  await h.locator('#countdown').waitFor()
  const swaps=process.env.CABLECLASH_RANK_SWAPS==='1'
  const frames=[h,guest.frameLocator('iframe')]
  if(swaps)await Promise.all(frames.map(swapLeaders))
  await h.locator('#countdown').waitFor({state:'hidden'})
  // Two disjoint rectangular routes on the 18 x 11 Classic board.
  const routes=[host,guest].map(p=>{
    const own=p.state.players.find(q=>q.id===p.uid)
    const vertical=own.body[0]<5*18?'ArrowDown':'ArrowUp'
    const reverse=own.dir===0?'ArrowLeft':'ArrowRight'
    return {p,turns:[[9,vertical],[11,reverse],[22,vertical==='ArrowDown'?'ArrowUp':'ArrowDown'],
      [24,reverse==='ArrowLeft'?'ArrowRight':'ArrowLeft']]}
  })
  const deadline=Date.now()+14000
  while(host.state.time<6500||guest.state.time<6500){
    assert.ok(Date.now()<deadline,'clear route timed out')
    for(const {p,turns} of routes){
      const own=p.state.players.find(q=>q.id===p.uid)
      if(turns.length&&own.steps>=turns[0][0])await p.keyboard.press(turns.shift()[1])
    }
    await host.waitForTimeout(25)
  }
  if(process.env.CABLECLASH_TRACE){
    console.log('about:blank RAF gaps [time, gap]',await idle.evaluate(()=>window.frameGaps))
    for(const p of [host,guest])console.log('RAF gaps [time, gap]',await p.frameLocator('iframe').locator('#grid').evaluate(()=>window.frameGaps))
  }
  if(swaps){
    for(const frame of frames)assert.deepEqual(await frame.locator('#scoreRows').evaluate(()=>window.testLeaders),[0,1,0,1])
    console.log('PASS three forced rank changes on both clients')
  }
  await checkMotion(h)
  await checkMotion(guest.frameLocator('iframe'),'guest')
  assert.deepEqual(errors,[])
  console.log('PASS two clients on clear routes and all nine pickup sprites in both motion settings')
}
async function checkScores(page,count){
  const live=page.frameLocator('iframe').locator('#highscores')
  await live.locator('.row').nth(count-1).waitFor()
  const report=await live.evaluate(el=>{
    const rect=node=>node.getBoundingClientRect()
    const bounds=rect(el)
    const rows=[...el.querySelectorAll('li')]
    const lengths=list=>Object.fromEntries(list.map(r=>[r.dataset.slot,r.querySelector('.segments').textContent]))
    const overlap=['grid','arrows'].filter(id=>document.getElementById(id)).filter(id=>{
      const box=rect(document.getElementById(id))
      return box.width&&box.x<bounds.right&&box.right>bounds.x&&box.y<bounds.bottom&&box.bottom>bounds.y
    })
    return {
      overlap,visible:bounds.x>=0&&bounds.y>=0&&bounds.right<=innerWidth+1&&bounds.bottom<=innerHeight+1&&
        rows.every(r=>rect(r).bottom<=bounds.bottom+1&&rect(r).right<=bounds.right+1),
      corners:rows.every(r=>{
        const box=rect(r),style=getComputedStyle(r),bottom=bounds.bottom-box.bottom<3
        return (parseFloat(style.borderBottomLeftRadius)>0)===(bottom&&box.left-bounds.left<3)&&
          (parseFloat(style.borderBottomRightRadius)>0)===(bottom&&bounds.right-box.right<3)
      }),
      ranks:rows.map(r=>Number(r.dataset.place)),slots:rows.map(r=>r.dataset.slot),
      lengths:lengths(rows),expanded:lengths([...document.querySelectorAll('#table li')]),
      readable:rows.every(r=>{
        const n=rect(r.querySelector('.segments')),score=rect(r.querySelector('.score'))
        return n.width>0&&n.left>=rect(r.querySelector('b')).right&&n.right<=score.left
      }),
      scores:rows.map(r=>Number(r.querySelector('.score').textContent)),
      mine:el.querySelectorAll('.mine').length
    }
  })
  assert.deepEqual(report.overlap,[])
  assert.ok(report.visible)
  assert.ok(report.corners,'Only the rows touching the two lower corners should be rounded')
  assert.ok(report.readable)
  assert.deepEqual(report.expanded,report.lengths)
  assert.ok(page.recentLengths.some(frame=>report.slots.every(slot=>frame[slot]===report.lengths[slot])),
    'Kabellängen stimmen nicht mit dem Spielstand überein')
  const chat=await page.locator('#chatToggle').boundingBox()
  const panel=await live.boundingBox()
  if(chat)assert.ok(chat.x+chat.width<=panel.x||chat.x>=panel.x+panel.width||
    chat.y+chat.height<=panel.y||chat.y>=panel.y+panel.height,'Chat verdeckt die Rangliste')
  assert.equal(new Set(report.slots).size,count)
  assert.equal(report.ranks[0],1)
  assert.deepEqual(report.ranks,[...report.ranks].sort((a,b)=>a-b))
  assert.deepEqual(report.scores,[...report.scores].sort((a,b)=>b-a))
  assert.equal(report.mine,Number(page.state.players.some(p=>p.id===page.uid)))
  for(const p of page.state.players){
    const expected=({length:p.length,collected:p.collected,combined:p.collected+3*p.length})[page.state.options.mode]
    assert.equal(p.points,expected)
  }
  return report
}
async function checkHandheld(h){
  await host.tap(card)
  await h.locator('#fill').tap()
  const bots=h.locator('#players .room-member:has(select)')
  await bots.nth(10).waitFor({state:'attached'})
  assert.equal(await host.evaluate(()=>innerWidth),1280)
  const layout=await h.locator('#parameterFields').evaluate(root=>{
    const mode=root.querySelector('#mode'),duration=root.querySelector('#duration'),speed=root.querySelector('#speed')
    const win=mode.getBoundingClientRect(),time=duration.getBoundingClientRect(),pace=speed.getBoundingClientRect()
    const range=document.createRange()
    range.selectNodeContents(mode.closest('label').firstChild)
    return {singleLine:range.getClientRects().length===1,above:win.bottom<=time.top,
      fullWidth:win.width>=root.clientWidth-2,sideBySide:time.right<=pace.left&&Math.abs(time.y-pace.y)<2}
  })
  assert.deepEqual(layout,{singleLine:true,above:true,fullWidth:true,sideBySide:true})
  assert.equal(await bots.locator('.room-seat-toggle,.room-seat-label').count(),0)
  assert.equal(await bots.locator('select:visible:enabled').count(),11)
  assert.equal(await bots.locator('button.room-remove:visible').count(),11)
  const first=bots.first().locator('select')
  for(const level of ['0','2']){
    await first.selectOption(level)
    await first.locator('option:checked[value="'+level+'"]').waitFor({state:'attached'})
    assert.equal(host.last.type,'level')
    assert.equal(host.last.level,+level)
  }
  assert.ok(await bots.evaluateAll(rows=>rows.every(row=>{
    const box=el=>el.getBoundingClientRect()
    const field=box(row.querySelector('select')),remove=box(row.querySelector('.room-remove'))
    return field.width>=72&&field.right<=remove.left&&remove.right<=box(row).right+1&&
      field.top>=box(row).top-1&&field.bottom<=box(row).bottom+1
  })))
  await shot(host,'handheld-bots')
  await bots.first().locator('.room-remove').tap()
  await bots.nth(10).waitFor({state:'detached'})
  assert.equal(await bots.count(),10)
  await checkMagnet(h)
  assert.deepEqual(errors,[])
  console.log('PASS handheld bot skills, layout and removal')
}
async function checkMagnet(frame){
  const result=await frame.locator('#grid').evaluate(async()=>{
    const {Renderer}=await import('./renderer.js')
    const r=new Renderer(document.createElement('canvas'))
    r.view.nameTags='off'
    const player={slot:0,id:1,dir:0,body:[31,30,29,28],steps:1,interval:200,magnet:5000}
    const events=[{kind:'eat',amount:2,cell:33,slot:0,attractedTo:31},
      {kind:'eat',amount:1,cell:13,slot:0,attractedTo:31}]
    const s={w:9,h:7,round:1,time:200,tick:1,blocks:[],portals:[],options:{},players:[player],food:[],events}
    const sprites=[],labels=[],draw=r.g.drawImage.bind(r.g),label=r.g.fillText.bind(r.g)
    r.g.drawImage=(img,...args)=>{
      if(img.width===88&&args.length===4)sprites.push([args[0]+args[2]/2,args[1]+args[3]/2])
      draw(img,...args)
    }
    r.g.fillText=(text,...args)=>{labels.push(text);label(text,...args)}
    r.set(s,1,false)
    r.set(s,1,false)
    const arrival=r.effects[0].born
    const sample=now=>{
      sprites.length=0
      r.draw(now)
      return sprites.slice()
    }
    const start=sample(arrival-220),mid=sample(arrival-110),early=labels.slice()
    const end=sample(arrival+1),total=labels.slice()
    r.set({...s,round:2},1,true)
    const reduced=sample(performance.now()+20)
    return {start,mid,early,end,total,reduced}
  })
  assert.deepEqual(result.start,[[286,154],[198,66]])
  assert.equal(result.mid.length,2)
  assert.ok(result.mid[0][0]<286&&result.mid[0][0]>198&&result.mid[1][1]>66&&result.mid[1][1]<154)
  assert.deepEqual(result.early,[])
  assert.deepEqual(result.end,[])
  assert.deepEqual(result.total,['+3'])
  assert.deepEqual(result.reduced,[])
}
async function checkLocal(url,h){
  await host.click(card)
  const guest=await page(url+'?spiel=cableclash','PixelHero01')
  const g=guest.frameLocator('iframe')
  await page(url+'?spiel=cableclash','PixelHero02')
  await h.locator('#players .line').nth(2).waitFor({state:'attached'})
  await h.locator('#fill').click()
  await h.locator('#players .line').nth(11).waitFor({state:'attached'})
  await g.locator('#openPractice').click()
  await shot(guest,'practice-mobile')
  await g.locator('#practice .dismiss').click()
  await h.locator('#openPractice').click()
  await h.locator('#previewMs').selectOption('1200')
  await h.locator('#tryAgain').click()
  await host.keyboard.press('ArrowUp')
  await shot(host,'practice')
  await h.locator('#practiceScore').filter({hasText:'1 / 1'}).waitFor()
  await h.locator('#tryAgain').click()
  await h.locator('#practiceKeys button').nth(2).click()
  await h.locator('#practiceScore').filter({hasText:'2 / 2'}).waitFor()
  assert.notEqual(host.last.type,'turn')
  await h.locator('#practice .dismiss').click()
  await h.locator('#openTiming').click()
  await h.locator('#record').click()
  await h.locator('#timing .dismiss').click()
  await readyAll(browser)
  await g.locator('#openPractice').click()
  await h.locator('#start').click()
  await h.locator('#countdown').waitFor()
  assert.ok(await g.locator('#practice').isHidden())
  const dir=host.state.players.find(p=>p.id===host.uid).dir
  await h.locator('#grid').evaluate((_,dir)=>{
    for(const code of ['ArrowDown',dir===0?'ArrowLeft':'ArrowRight','ArrowUp'])
      dispatchEvent(new KeyboardEvent('keydown',{code,key:code}))
  },dir)
  await h.locator('#countdown').waitFor({state:'hidden'})
  await h.locator('#liveTiming').click()
  await h.locator('#timingRows tr').filter({hasText:'Gezeichnet'}).nth(1).waitFor()
  const rows=await h.locator('#timingRows tr').evaluateAll(rows=>rows.map(r=>Array.from(r.cells,c=>c.textContent)))
  assert.equal(rows[0][4],'Abgelehnt · Countdown')
  assert.match(await h.locator('#timingSummary').textContent(),/Größte Bildpause/)
  assert.doesNotMatch(await h.locator('#timingSummary').textContent(),/p95/)
  for(const [,ack,step,draw] of rows.slice(1))assert.ok(+ack<=+step&&+step<=+draw)
  assert.ok(await g.locator('#liveTiming').isHidden())
  const badges=await g.locator('#scoreRows [title*="PixelHero"]').evaluateAll(list=>list.map(e=>e.previousElementSibling.textContent))
  assert.deepEqual(badges.sort(),['B','C'])
  await shot(guest,'badges-mobile')
  await shot(host,'timing')
  await h.locator('#clearTiming').click()
  assert.equal(await h.locator('#timingRows tr').count(),0)
  assert.deepEqual(errors,[])
  console.log('PASS local practice keyboard and tap, live interrupt, similar names, isolated measurements',rows)
}
async function checkLms(url,h){
  await host.click(card)
  guest=await page(url+'?spiel=cableclash','Mika')
  const g=guest.frameLocator('iframe')
  await h.locator('#players .line').nth(1).waitFor({state:'attached'})
  assert.ok(await h.locator('#lives').isHidden())
  await h.locator('#mode').selectOption('lms')
  await g.locator('#lives:disabled').waitFor()
  assert.equal(await g.locator('#lives').inputValue(),'3')
  assert.ok(await h.locator('#duration').isHidden())
  assert.deepEqual(await h.locator('#lives option').evaluateAll(list=>list.map(o=>o.value)),['1','3','5'])
  for(const lives of ['5','1']){
    await h.locator('#lives').selectOption(lives)
    await g.locator('#lives option:checked').filter({hasText:lives}).waitFor({state:'attached'})
  }
  await shot(host,'lms-settings')
  await g.locator('[aria-controls="room-page-help"]').click()
  const active=g.locator('.room-mode-row[aria-current=true]')
  assert.match(await active.textContent(),/Last Cable Working.*1, 3 oder 5/)
  const rules=g.locator('details[data-topic=mode]')
  if(!await rules.evaluate(el=>el.open))await rules.locator('summary').click()
  assert.match(await rules.innerText(),/ungeschützte Crash kostet ein Leben/)
  await shot(guest,'lms-help')
  await readyAll(browser)
  await h.locator('#start').click()
  await Promise.all([h,g].map(f=>f.locator('#countdown').waitFor()))
  await h.locator('#countdown').waitFor({state:'hidden'})
  for(const f of [h,g]){
    assert.equal(await f.locator('#scoreColumn').textContent(),'Leben')
    assert.deepEqual(await f.locator('#scoreRows .score').allTextContents(),['1','1'])
    assert.ok(await f.locator('#finalDial').isHidden())
  }
  await shot(host,'lms-hud')
  await h.locator('#closing').waitFor()
  assert.equal(await h.locator('#endTitle').textContent(),'Runde vorbei!')
  await h.locator('#reportBack').waitFor()
  assert.equal(host.state.phase,'finished')
  assert.ok(host.state.players.every(p=>p.rank===1&&p.lives===0&&!p.dnf))
  assert.match(await h.locator('#ranks').textContent(),/Überlebt.*Leben/)
  await shot(host,'lms-finish')
  await h.locator('#reportBack').click()
  await h.locator('#lives').waitFor()
  assert.equal(await h.locator('#lives').inputValue(),'1')
  await h.locator('#mode').selectOption('length')
  await g.locator('#duration').waitFor()
  assert.ok(await g.locator('#lives').isHidden())
  // Restore the last LMS settings, then lose the first cable on purpose.
  await h.locator('.room-actions button').getByText('Letzte Runde',{exact:true}).click()
  await g.locator('#lives').waitFor()
  assert.equal(await g.locator('#lives').inputValue(),'1')
  await page(url+'?spiel=cableclash','Robin')
  await h.locator('#players .line').nth(2).waitFor({state:'attached'})
  await readyAll(browser)
  await h.locator('#start').click()
  await h.locator('#countdown').waitFor()
  const own=host.state.players.find(p=>p.id===host.uid)
  await h.locator('#grid').press(own.body[0]<host.state.w*host.state.h/2?'ArrowUp':'ArrowDown')
  await h.locator('#scoreRows .mine.out').waitFor()
  assert.equal(await h.locator('#points').textContent(),'0')
  assert.ok(await h.locator('#crash').isHidden())
  assert.match(await h.locator('#chase').textContent(),/Ausgeschieden.*2 im Spiel/)
  await shot(host,'lms-out')
  await h.locator('#reportBack').waitFor()
  assert.equal(host.state.players.find(p=>p.id===host.uid).rank,3)
  assert.deepEqual(errors,[])
  console.log('PASS LMS: settings, help, lives, simultaneous crash, result and lobby')
}
async function checkFeedback(url,h){
  await host.click(card)
  await h.locator('#maps input[value=classic]').check()
  const clients=[host]
  for(let i=1;i<8;i++)clients.push(await page(url+'?spiel=cableclash','Test'+i,i===7))
  await h.locator('#players .line').nth(7).waitFor({state:'attached'})
  await clients[1].frameLocator('iframe').locator('.room-player-keys').click()
  await clients[1].click('#keyGamepad')
  assert.ok(await clients[1].locator('#keySettings').evaluate(d=>
    d.scrollWidth<=d.clientWidth+1&&d.scrollHeight<=d.clientHeight+1&&d.querySelector('#keyRows').clientHeight>=55&&
    d.querySelector('#keyGames').getBoundingClientRect().right<=d.querySelector('#mouseOptions').getBoundingClientRect().left))
  await shot(clients[1],'keys-mobile')
  await clients[1].click('#keyDone')
  await readyAll(browser)
  await h.locator('#start').click()
  await h.locator('#countdown').waitFor()
  const mine=host.state.players.find(p=>p.id===host.uid)
  // Send three commands in one browser task so no ack can precede the preview.
  const preview=await h.locator('#turns').evaluate((el,dir)=>{
    window.answers=[]
    testGameSocket.addEventListener('message',({data})=>{
      const m=JSON.parse(data)
      if(m.type==='ack')answers.push([m.accepted,el.getAttribute('aria-label')])
    })
    for(const code of ['ArrowDown',dir===0?'ArrowLeft':'ArrowRight','ArrowUp']){
      dispatchEvent(new KeyboardEvent('keydown',{code,key:code}))
    }
    return el.querySelectorAll('i[data-state=pending]:not([hidden])').length
  },mine.dir)
  assert.equal(preview,2)
  await h.locator('#turns i[data-state=accepted]:not([hidden])').nth(1).waitFor()
  await h.locator('#turns i[data-state=rejected]').waitFor({state:'attached'})
  const answers=await h.locator('#turns').evaluate(()=>window.answers)
  assert.deepEqual(answers.map(([ok])=>ok),[true,true,false])
  assert.match(answers[2][1],/Angenommen .*Angenommen .*Abgelehnt/)
  assert.ok(await clients[1].frameLocator('iframe').locator('#turns').isHidden())
  await h.locator('#countdown').waitFor({state:'hidden'})
  await h.locator('#turns').waitFor({state:'hidden'})
  // Replay a single deterministic pickup on all eight clients. The game server
  // is untouched. Keep the fixture stable while reading the mobile layout.
  const snapshot=structuredClone(host.state)
  snapshot.active={kind:'overload',until:snapshot.end}
  snapshot.time=snapshot.end-4000
  snapshot.tick+=1000
  snapshot.events=[{kind:'power',power:'clock',slot:mine.slot,cell:10}]
  for(const [i,p] of snapshot.players.entries()){
    p[p.slot===mine.slot?'boostOthersUntil':'clock']=snapshot.time+5000
    p[['magnet','ghost','lag','safe','firewall'][i%5]]=snapshot.time+4000
    if(p.id===clients[7].uid)Object.assign(p,{magnet:snapshot.time+5000,firewall:true,ghost:snapshot.time+4000})
  }
  const results=await Promise.all(clients.map(c=>c.frameLocator('iframe').locator('#game').evaluate(async(el,s)=>{
    const deliver=testGameSocket.onmessage.bind(testGameSocket)
    testGameSocket.onmessage=null
    deliver({data:JSON.stringify({type:'state',state:s})})
    const {showTurns}=await import('./hud.js')
    showTurns([{dir:3,confirmed:true},{dir:2,confirmed:false}],{dir:1})
    await new Promise(requestAnimationFrame)
    const [event,turns,time,dial,grid,effects]=['eventBox','turns','time','finalDial','grid','effects'].map(id=>el.querySelector('#'+id).getBoundingClientRect())
    const hints=[...el.querySelectorAll('#effects small')]
    return {role:el.querySelector('#speedNote b')?.textContent,hints:hints.map(n=>n.textContent.replaceAll('\u00a0',' ')),
      clear:effects.left>=0&&effects.top>=0&&effects.right<grid.left&&hints.every(n=>n.offsetHeight&&n.scrollWidth<=n.clientWidth+1),
      dial:dial.width>0&&dial.left>=0&&dial.right<=grid.left&&dial.bottom<=innerHeight&&effects.bottom<=dial.top,
      fits:event.width>0&&turns.width>0&&event.right<=turns.left&&turns.right<=time.left}
  },snapshot)))
  assert.equal(results.filter(r=>r.role==='Andere +25 %').length,1)
  assert.equal(results.filter(r=>r.role==='Du +25 %').length,7)
  assert.ok(results.every(r=>r.clear&&r.hints.length>=2))
  assert.ok(results[7].hints.length>=4)
  assert.ok(results[0].hints.includes('Andere fahren 25 % schneller'))
  assert.ok(results.slice(1).every(r=>r.hints.includes('Du fährst 25 % schneller')))
  assert.equal(new Set(results.flatMap(r=>r.hints)).size,7)
  await shot(host,'powers-host')
  await shot(clients[2],'powers-mobile')
  await shot(clients[7],'powers-odin')
  assert.ok(results.every(r=>r.fits))
  assert.ok(results.every(r=>r.dial),'final countdown clear of cables and effects')
  const visible=await h.locator('#grid').evaluate(async(_,s)=>{
    const {Renderer}=await import('./renderer.js')
    const c=document.createElement('canvas'),r=new Renderer(c)
    const cell=5*s.w+8
    const [a,b]=s.players.slice(0,2)
    Object.assign(a,{dir:0,body:[cell,cell-1,cell-2,cell-3],ghost:s.time+2000,plugStyle:'rj45'})
    Object.assign(b,{dir:1,body:[cell+2*s.w,cell+s.w,cell,cell-s.w]})
    r.view.nameTags='off'
    r.turn={dir:3,confirmed:true}
    r.set({...s,players:[a,b],events:[],food:[]},a.id,true)
    r.draw(performance.now())
    // Sample the centre of the cyan direction triangle where the red cable crosses.
    const [red,green,blue]=r.g.getImageData(8*44+22,5*44+8,1,1).data
    return green>red*2&&blue>red*2&&green>160
  },snapshot)
  assert.ok(visible,'the local turn must remain visible over another cable')
  await h.locator('#speedNote').waitFor({state:'hidden'})
  assert.deepEqual(errors,[])
  console.log('PASS 8 clients, turn preview, confirmations, rejection, event layout and Overclock roles')
}
async function checkCrash(url,h){
  await host.click(card)
  await h.locator('#duration').selectOption('60')
  await h.locator('#mode').selectOption('collected')
  guest=await page(url+'?spiel=cableclash','Mika')
  const g=guest.frameLocator('iframe')
  await h.locator('#players .line').nth(1).waitFor({state:'attached'})
  assert.match(await h.locator('#returnInfo').textContent(),/32 → 8/)
  await readyAll(browser)
  await h.locator('#start').click()
  await h.locator('#countdown').waitFor()
  await Promise.all([[host,h,'desktop'],[guest,g,'mobile']].map(async([page,frame,view])=>{
    // Both clients drive straight from their own start into the outer wall.
    await frame.locator('#crash').waitFor()
    const mine=page.state.players.find(p=>p.id===page.uid)
    assert.equal(page.state.lastCrash.reason,'edge')
    assert.equal(mine.length,0)
    assert.ok(mine.collected>0)
    assert.equal(await frame.locator('#crashText').textContent(),'Außenwand · Neustart mit '+mine.carry+' Gliedern')
    assert.equal(await frame.locator('#collected').textContent(),String(mine.collected))
    assert.ok(await frame.locator('#crash').evaluate(el=>{
      const box=el.getBoundingClientRect(),board=el.parentElement.getBoundingClientRect()
      return box.left>=board.left&&box.right<=board.right
    }))
    await shot(page,'crash-'+view)
    await frame.locator('#crash').waitFor({state:'hidden'})
  }))
  await h.locator('#results:not([hidden])').waitFor({timeout:75000})
  await h.locator('#skipReport').click()
  await h.locator('#details:visible').click()
  const mine=host.state.players.find(p=>p.id===host.uid)
  const summary=await h.locator('#statTable .lastCrash').textContent()
  assert.ok(summary.includes(host.state.lastCrash.before+' Gliedern'))
  assert.ok(summary.endsWith(mine.body.length?'Neustart mit '+host.state.lastCrash.carry+' Gliedern':'Bei Abpfiff ohne Kabel'))
  await shot(host,'crash-stats')
  assert.deepEqual(errors,[])
  console.log('PASS personal crash hints, respawn and last crash in statistics')
}
async function run(){
  fs.mkdirSync(shots,{recursive:true})
  const url=await ready
  const software=mode==='motion'&&process.env.CABLECLASH_SOFTWARE==='1'
  if(software)console.log('Motion control run with GPU acceleration disabled')
  browser=await chromium.launch({channel:'chrome',headless:true,args:software?['--disable-gpu']:[]})
  if(mode==='motion'&&process.env.CABLECLASH_TRACE){
    const session=await browser.newBrowserCDPSession()
    const {gpu}=await session.send('SystemInfo.getInfo')
    console.log('Canvas / compositing / backend',gpu.featureStatus['2d_canvas'],gpu.featureStatus.gpu_compositing,gpu.auxAttributes.skiaBackendType)
    await session.detach()
  }
  host=await page(url,undefined,mode==='handheld'||mode==='lms')
  const h=host.frameLocator('iframe'),session=mode==='session'
  const tab=(frame,i)=>frame.locator('[aria-controls="room-page-'+i+'"]').click()
  assert.equal(await host.locator('[data-game=cableclash] h3').textContent(),'CABLE CLASH')
  assert.equal(await host.locator('#cableclashArt').count(),1)
  if(mode==='motion')return clearRoute(url,h)
  if(mode==='lms')return checkLms(url,h)
  if(mode==='handheld')return checkHandheld(h)
  if(mode==='local')return checkLocal(url,h)
  if(mode==='feedback')return checkFeedback(url,h)
  if(mode==='crash')return checkCrash(url,h)
  if(mode==='mixed'){
    await host.waitForSelector('#profile')
    const migrated=await host.evaluate(()=>{
      const keys=PARTY.keys
      const old={bindings:{kabelsalat:{up:['KeyI',null],left:['KeyA',null],down:['KeyS',null],
        right:['KeyD',null],drop:['KeyP',null],ranks:['KeyR',null]}},
        padBindings:{kabelsalat:{drop:['Pad7',null]},kabelsalatMenu:{start:['Pad8',null]}}}
      const local='lancade.keys.v1.testguest',linked='lancade.keys.dashboard.testid'
      localStorage.setItem(local,JSON.stringify(old))
      keys.profile('TestGuest')
      const up=keys.action('cableclash','KeyI'),drop=keys.padLayout('cableclash').drop
      old.bindings.cableclash={...old.bindings.kabelsalat,up:['KeyU',null]}
      localStorage.setItem(linked,JSON.stringify(old))
      keys.profile('TestGuest','testid')
      const menu=keys.padLayout('cableclashMenu').start,preferred=keys.action('cableclash','KeyU')
      keys.profile('Host')
      const clean=[local,linked].every(k=>!localStorage.getItem(k).includes('kabelsalat'))
      return {up,drop,menu,preferred,clean}
    })
    assert.deepEqual(migrated,{up:'up',drop:undefined,menu:[8],preferred:'up',clean:true})
    await host.evaluate(()=>localStorage.setItem('lancade.round.cableclash',JSON.stringify({arena:'wormhole',wrap:true,obstacles:true,tunnels:true})))
    await host.click(card)
    await h.getByRole('button',{name:'Letzte Runde',exact:true}).click()
    await h.locator('#maps input[value=classic]:checked').waitFor({state:'attached'})
    await h.locator('#tunnels:checked').waitFor({state:'attached'})
    await tab(h,1)
    await h.locator('#powers').uncheck()
    await h.locator('#powers:not(:checked)').waitFor({state:'attached'})
    await h.locator('#powers').check()
    await h.locator('#powers:checked').waitFor({state:'attached'})
    await tab(h,0)
    await h.locator('#players .line').first().waitFor()
    guest=await page(url+'?spiel=kabelsalat','Mika')
    const g=guest.frameLocator('iframe')
    await g.locator('#maps input:disabled').first().waitFor()
    await h.locator('#maps input[value=maze]').check()
    await g.locator('#maps input[value=maze]:checked').waitFor({state:'attached'})
    assert.equal(await g.locator('#extras input:disabled').count(),3)
    await h.locator('#players .line').nth(1).waitFor()
    assert.equal(new URL(guest.url()).searchParams.get('spiel'),'cableclash')
    assert.equal(await guest.locator('#game iframe').getAttribute('src'),'/cableclash/')
    for(let i=0;i<6;i++)await h.locator('#add').click()
    await g.locator('#players .line').nth(7).waitFor({state:'attached'})
    await tab(h,0)
    await h.locator('#duration').selectOption('90')
    await h.locator('#mode').selectOption('collected')
    await tab(h,1)
    for(const key of ['wrap','tunnels','obstacles']){
      const box=g.locator('#'+key)
      assert.ok(await box.isDisabled())
      await h.locator('#'+key).check()
      await g.locator('#'+key+':checked').waitFor({state:'attached'})
    }
    await shot(guest,'arena-setup-mobile')
    await g.locator('#rule').filter({hasText:'die meisten Glieder'}).waitFor({state:'attached'})
    assert.equal(await g.locator('#mode').inputValue(),'collected')
    assert.ok(await g.locator('#mode').isDisabled())
    const hostLook={cableStyle:'neon',plugStyle:'fiber',highlight:'glow',nameTags:'all',gridStyle:'contrast'}
    const guestLook={cableStyle:'pixel',plugStyle:'usb',highlight:'pulse',nameTags:'off',gridStyle:'off'}
    for(const [frame,look] of [[h,hostLook],[g,guestLook]]){
      for(const [key,option] of Object.entries(look))await frame.locator('#'+key).selectOption(option)
    }
    await readyAll(browser)
    await h.locator('#start').click()
    await h.locator('#countdown').waitFor({state:'visible'})
    await h.locator('#countdown').waitFor({state:'hidden'})
    assert.equal(host.state.players.length,8)
    assert.equal(host.state.end,90000)
    assert.equal(host.state.options.arena,'maze')
    assert.equal(host.state.options.mode,'collected')
    for(const [page,id,look] of [[host,guest.uid,guestLook],[guest,host.uid,hostLook]]){
      const other=page.state.players.find(p=>p.id===id)
      assert.equal(other.cableStyle,look.cableStyle)
      assert.equal(other.plugStyle,look.plugStyle)
      for(const key of ['highlight','nameTags','gridStyle'])assert.ok(!(key in other))
    }
    assert.ok(host.state.options.wrap&&host.state.blocks.length&&host.state.portals.length===6)
    assert.deepEqual(guest.state.portals,host.state.portals)
    assert.deepEqual(guest.state.blocks,host.state.blocks)
    assert.equal(host.state.training,false)
    const issued=new Map()
    for(let i=0;i<75;i++){
      await host.waitForTimeout(140)
      for(const p of [host,guest]){
        const s=p.state,own=s.players.find(q=>q.id===p.uid)
        if(!own?.body.length||issued.get(p)===s.tick)continue
        issued.set(p,s.tick)
        const x=own.body[0]%s.w,y=Math.floor(own.body[0]/s.w)
        const moves=[[1,0],[0,1],[-1,0],[0,-1]].map(([dx,dy],d)=>{
          const a=x+dx,b=y+dy,c=b*s.w+a
          if(d===(own.dir^2)||a<0||b<0||a>=s.w||b>=s.h||s.blocks.includes(c)||s.players.some(q=>q.body.includes(c)))return -Infinity
          return (d===own.dir?1.4:0)-Math.min(...s.food.map(f=>Math.abs(a-f%s.w)+Math.abs(b-Math.floor(f/s.w))))*2
        })
        const dir=moves.indexOf(Math.max(...moves))
        if(dir!==own.dir)await p.keyboard.press(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'][dir])
      }
      if(i===43||i===72){
        await shot(host,'acht-'+i)
        await shot(guest,'acht-mobil-'+i)
      }
    }
    assert(host.state.players[0].collected>0)
    await checkMotion(h)
    await checkMotion(g,'guest')
    await checkScores(host,8)
    await checkScores(guest,8)
    assert.deepEqual(errors,[])
    console.log('PASS keyboard, gamepad and menu migration, old invite, 8 seats, PC, mobile and 6 bots')
    return
  }
  if(session){
    guest=await page(url,'Mika')
    await host.getByText('2 online').waitFor()
    await host.click('#seriesMode')
    await host.click(card);await host.click(card)
    await host.click('#publishPlan')
    assert.equal(await host.locator('[data-priority="0"] .gameName').textContent(),'Cable Clash')
    assert.equal(await host.locator('[data-priority="0"] .miniCover').getAttribute('src'),'/cableclashArt.webp')
    await host.click('[data-priority="0"]')
    await guest.click('[data-priority="0"]')
    await host.locator('#series .rankRow:not(.waiting)').nth(1).waitFor()
    await host.click('#seriesStart')
    await h.locator('#players .line').nth(1).waitFor({state:'attached'})
  }else{
    await host.click(card)
    await h.locator('#fill').click()
    await h.locator('#players .line').nth(11).waitFor()
    await h.locator('#players select').first().selectOption('2')
    await h.locator('#players select').nth(1).selectOption('0')
    await tab(h,0)
  }
  assert.match(await h.locator('#mode').evaluate(el=>el.parentElement.textContent),/Siegbedingung/)
  assert.deepEqual(await h.locator('#mode option').evaluateAll(opts=>opts.map(o=>o.value)),['length','collected','combined','lms'])
  assert.equal(await h.locator('#mode').inputValue(),'length')
  assert.equal(await h.locator('#arena input:checked').count(),0)
  if(mode==='scores'||mode==='bots'){
    assert.equal(await h.locator('#extras input:checked').count(),3)
    const maps=h.locator('#maps input')
    assert.equal(await maps.count(),4)
    for(const key of ['serverroom','maze','classic','infinity']){
      await h.locator('#maps input[value='+key+']').check()
      await host.waitForTimeout(100)
      assert.equal(host.state.options.arena,key)
    }
    await tab(h,1)
    for(const key of ['powers','events','retain']){
      await h.locator('#'+key).uncheck()
      await host.waitForTimeout(100)
      assert.equal(host.state.options[key],false)
      await h.locator('#'+key).check()
    }
    for(const key of ['wrap','tunnels','obstacles'])await h.locator('#'+key).check()
    await tab(h,0)
  }
  if(mode==='scores'||mode==='bots')await h.locator('#mode').selectOption('combined')
  await h.locator('#duration').selectOption('60')
  assert.equal(new URL(host.url()).searchParams.get('spiel'),'cableclash')
  assert.equal(await host.locator('#playing').textContent(),'Cable Clash')
  assert.equal(await h.locator('#intro h1').textContent(),'Cable Clash')
  await host.waitForTimeout(300)
  assert.equal(host.state.options.duration,60)
  await shot(host,'menu-'+mode)
  await host.keyboard.press('F2')
  await host.waitForSelector('#keySettings[open] [data-bind=cableclash][aria-pressed=true]')
  assert.equal(await host.locator('#keyGames button:visible').count(),1)
  assert.equal(await host.locator('#keySettings [data-bind=cableclash]').textContent(),'Cable Clash')
  await host.click('#keyRows [data-action=up] [data-slot="0"]')
  await host.keyboard.press('i')
  await host.click('#keyDone')
  assert.equal(await host.evaluate(()=>PARTY.keys.action('cableclash','KeyI')),'up')
  await readyAll(browser)
  await h.locator('#start').click()
  await h.locator('#grid').waitFor()
  assert.equal(await h.locator('.badge strong').textContent(),'Cable Clash')
  await h.locator('#countdown').waitFor({state:'hidden'})
  assert.equal(host.state.players.length,session?2:12)
  assert.equal(host.state.training,!session)
  assert.equal(host.state.end,60000)
  if(mode==='scores'){
    assert.ok(host.state.options.wrap&&host.state.portals.length===6&&host.state.blocks.length>0)
    for(const [width,height] of [[1600,960],[1280,720],[1024,768],[844,390],[667,375],[390,844],[375,667],[320,568],[768,1024]]){
      await host.setViewportSize({width,height})
      await host.waitForTimeout(140)
      await shot(host,'scores-'+width)
      console.log(width,height)
      await checkScores(host,12)
    }
    await host.setViewportSize({width:1600,height:960})
    await h.locator('#time').filter({hasText:/^00:36$/}).waitFor({timeout:26000})
    const {scores,lengths}=await checkScores(host,12)
    assert.ok(scores[0]>0)
    assert.ok(Object.values(lengths).some(n=>Number(n)>=10))
    await shot(host,'scores-live')
    await host.keyboard.down('r')
    await h.locator('#table .segments').nth(11).waitFor()
    await checkScores(host,12)
    await shot(host,'scores-expanded')
    await host.keyboard.up('r')
    assert.deepEqual(errors,[])
    console.log('PASS live scores and responsive layouts')
    return
  }
  await host.waitForTimeout(710)
  await checkMotion(h)
  await checkScores(host,session?2:12)
  if(session){
    await host.keyboard.press('Space')
    assert.notEqual(host.last?.type,'drop')
    assert.equal(await h.locator('#touchDrop,#drop,#allow').count(),0)
    const g=guest.frameLocator('iframe')
    await g.locator('#grid').press('ArrowDown')
    assert.equal(guest.last.type,'turn')
    await shot(guest,'mobil')
  }
  await host.keyboard.press('i')
  assert.equal(host.last.type,'turn')
  assert.equal(host.last.dir,3)
  await shot(host,session?'duell':'voll')
  await host.keyboard.down('r')
  await h.locator('#table').waitFor()
  await host.keyboard.up('r')
  await host.frames()[1].evaluate(()=>window.padButtons=[3])
  await h.locator('#table').waitFor()
  await host.frames()[1].evaluate(()=>window.padButtons=[])
  await h.locator('#table').click()
  console.log('PASS controls',mode)
  if(session){
    const uid=guest.uid
    await guest.reload()
    await guest.frameLocator('iframe').locator('#grid').waitFor()
    assert.equal(guest.uid,uid)
    await guest.setViewportSize({width:390,height:844})
    await guest.waitForTimeout(450)
    await shot(guest,'hochformat')
    const viewer=await page(url,'Toni')
    await viewer.getByRole('button',{name:'Zuschauen',exact:true}).click()
    await viewer.frameLocator('iframe').locator('#grid').waitFor()
    assert.equal(viewer.state.players.length,2)
    await checkScores(viewer,2)
    assert(await viewer.frameLocator('iframe').locator('#arrows').isHidden())
  }
  await host.waitForTimeout(8900)
  await shot(host,'arena-'+mode)
  if(!session){
    await host.setViewportSize({width:844,height:390})
    await host.waitForTimeout(400)
    await shot(host,'mobil-voll')
    const [field,scores]=await Promise.all(['#grid','#highscores'].map(id=>h.locator(id).boundingBox()))
    assert.ok(field.x+field.width<scores.x)
    await host.setViewportSize({width:1600,height:960})
  }
  await h.locator('#game.final #eventName').filter({hasText:'System Overload'}).waitFor({timeout:47000})
  await h.locator('#finalDial').waitFor()
  const dial=await h.locator('#finalDial').boundingBox(),board=await h.locator('#grid').boundingBox()
  assert.ok(dial.x>=0&&dial.x+dial.width<=board.x)
  await h.locator('#game.last #time').waitFor({timeout:15000})
  assert.ok(+await h.locator('#dialValue').textContent()<=5)
  await shot(host,'finale-'+mode)
  await h.locator('#closing').waitFor()
  assert.ok(host.state.report.elapsed<0)
  assert.ok(await h.locator('#results').isHidden())
  if(session)await guest.frameLocator('iframe').locator('#closing').waitFor({timeout:1000})
  await host.waitForTimeout(1000)
  await shot(host,'closing-'+mode)
  await h.locator('#results:not([hidden])').waitFor({timeout:75000})
  assert.ok(await h.locator('#closing').isHidden())
  assert.equal(await h.locator('#results .lc-kicker').textContent(),'Cable Clash')
  assert.equal(host.state.phase,'finished')
  assert.ok(host.state.report.awards.length<=4&&host.state.report.awards.every(a=>a.honor&&a.points===0))
  if(!session)await h.locator('#skipReport').click()
  await h.locator('#details:visible').waitFor()
  await h.locator('#details').click()
  await h.locator('#statTable tr').nth(session?2:12).waitFor()
  await shot(host,'statistik-'+mode)
  await h.locator('#statistics button').click()
  while(await h.locator('#nextAward').isVisible()){
    await h.locator('#nextAward').click()
    await host.waitForTimeout(520)
  }
  await shot(host,'ergebnis-'+mode)
  if(!session)assert.equal(await h.locator('#reportBack').textContent(),'Zur Spiellobby')
  if(session){
    await host.waitForSelector('#seriesStart')
    await host.locator('.roundDetails summary').click()
    const totals=await host.locator('#series .rankRow .totalScore').allTextContents()
    assert.equal(totals.length,2)
    assert(totals.includes('10')&&totals.every(n=>['6','10'].includes(n)))
    await host.click('#seriesStart')
    await h.locator('#start:enabled').waitFor()
  }else{
    await readyAll(browser)
    await h.locator('#again').click()
    await h.locator('#countdown').waitFor()
    assert.equal(host.state.round,2)
    assert.ok(host.state.options.wrap&&host.state.portals.length===6&&host.state.blocks.length>0)
    await host.click('#back')
    if(await host.locator('#accept').isVisible())await host.click('#accept')
    await host.waitForSelector('#home:visible')
  }
  assert.deepEqual(errors,[])
  console.log('PASS',mode)
}
run().catch(async e=>{
  console.error(e)
  if(host)await shot(host,'failure-'+mode).catch(()=>{})
  process.exitCode=1
}).finally(async()=>{await browser?.close();server.kill()})
