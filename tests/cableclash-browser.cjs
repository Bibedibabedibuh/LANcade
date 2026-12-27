// Real time Chrome test. Optional arguments: Windows EXE, mode (session, mixed, scores or bots).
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
async function page(url,name){
  const p=await browser.newPage(name?{viewport:{width:844,height:390},isMobile:true,hasTouch:true}:{viewport:{width:1600,height:960}})
  if(name&&mode==='mixed')await p.emulateMedia({reducedMotion:'reduce'})
  p.setDefaultTimeout(11000)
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
    CanvasRenderingContext2D.prototype.roundRect=function(x,y,w,h,...rest){
      if(this.canvas.id==='grid'&&x===-23&&y===-22&&w===46&&h===44&&window.plugPositions.length<120){
        const {e,f}=this.getTransform()
        window.plugPositions.push([performance.now(),e,f])
      }
      return roundRect.call(this,x,y,w,h,...rest)
    }
  })
  await p.goto(name?url.replace('127.0.0.1','localhost'):url)
  if(name){await p.fill('#nick',name);await p.click('#saveName');await p.locator('#who').waitFor({state:'hidden'})}
  return p
}
async function checkMotion(frame){
  const samples=await frame.locator('#grid').evaluate(()=>window.plugPositions)
  const moving=samples.filter(([,x,y])=>Math.hypot(x-samples[0][1],y-samples[0][2])>1)
  assert.ok(moving.length>5,'plug should travel between server ticks')
  const pauses=moving.slice(1).filter(([,x,y],i)=>x===moving[i][1]&&y===moving[i][2])
  assert.ok(pauses.length<moving.length*.25,'plug should not stop halfway through each tick')
  console.log('Plug frames',moving.length,'stationary',pauses.length)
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
async function run(){
  fs.mkdirSync(shots,{recursive:true})
  const url=await ready
  browser=await chromium.launch({channel:'chrome',headless:true})
  host=await page(url)
  const h=host.frameLocator('iframe'),session=mode==='session'
  const tab=(frame,i)=>frame.locator('[aria-controls="room-page-'+i+'"]').click()
  assert.equal(await host.locator('[data-game=cableclash] h3').textContent(),'CABLE CLASH')
  assert.equal(await host.locator('#cableclashArt').count(),1)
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
          if(d===(own.dir^2)||a<0||b<0||a>=s.w||b>=s.h||s.players.some(q=>q.body.includes(c)))return -Infinity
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
    await checkMotion(g)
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
  assert.deepEqual(await h.locator('#mode option').evaluateAll(opts=>opts.map(o=>o.value)),['length','collected','combined'])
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
  await h.locator('#game.last #time').waitFor({timeout:15000})
  await shot(host,'finale-'+mode)
  await h.locator('#results:not([hidden])').waitFor({timeout:75000})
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
