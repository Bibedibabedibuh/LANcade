const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const assert=require('node:assert/strict')
const path=require('node:path')
const ready=require('./ready-all.cjs')
const out=path.resolve(__dirname,'../out/vectorfall')
require('node:fs').mkdirSync(out,{recursive:true})
const exe=process.argv[2]&&!process.argv[2].startsWith('--')&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const url=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),30000)
  server.on('error',reject)
  server.stdout.on('data',d=>{
    const u=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(u){clearTimeout(timer);resolve(u)}
  })
})
const errors=[]
let browser,host
async function run(){
  const address=await url
  const fullGrid=process.argv.includes('--full-grid')
  browser=await chromium.launch({channel:'chrome',headless:true,args:fullGrid||process.argv.includes('--worlds')||process.argv.includes('--finale')||process.argv.includes('--powers')?['--enable-gpu','--use-angle=d3d11']:['--enable-unsafe-swiftshader']})
  async function player(name,guest=false){
    const p=await browser.newPage({viewport:{width:1366,height:800}})
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
    p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,200))})
    p.setDefaultTimeout(18000)
    await p.goto(guest?address.replace('127.0.0.1','localhost'):address)
    if(!guest)await p.click('#profile')
    await p.fill('#nick',name);await p.click('#saveName')
    return p
  }
  const card='.card[data-game=vectorfall]'
  async function enter(p){
    await p.click(card+' .enter')
    const frame=p.frameLocator('#game iframe')
    await frame.locator('.room-member').first().waitFor()
    await p.locator('#roomLoad').waitFor({state:'hidden'})
    return frame
  }
  async function checkScene(frame){
    const colors=await frame.locator('#race').evaluate(async canvas=>{
      // Sample the WebGL canvas before presentation, without the HTML HUD.
      const probe=document.createElement('canvas'),ctx=probe.getContext('2d',{willReadFrequently:true})
      probe.width=64;probe.height=36
      for(let i=0;i<12;i++){
        const count=await new Promise(resolve=>requestAnimationFrame(()=>{
          ctx.drawImage(canvas,0,0,64,36)
          resolve(new Set(new Uint32Array(ctx.getImageData(0,0,64,36).data.buffer)).size)
        }))
        if(count>100)return count
      }
      return 0
    })
    assert.ok(colors>100,'WebGL scene missing during countdown or flight')
  }
  const shot=(page,name)=>page.screenshot({path:path.join(out,name+'.png')})
  host=await player('Robin')
  if(process.argv.includes('--party')){
    const guest=await player('Mika',true),viewer=await player('Ray',true)
    await guest.locator('button.language:visible').first().click()
    await host.click('#seriesMode')
    for(let i=0;i<2;i++)await host.click(card+' .enter')
    await host.click('#publishPlan')
    await host.click('[data-priority="0"]')
    await guest.click('[data-priority="1"]')
    await host.locator('#series .rankRow:not(.waiting)').nth(1).waitFor()
    const frame=p=>p.frameLocator('#game iframe')
    const h=frame(host),g=frame(guest)
    for(let i=0;i<2;i++){
      await host.click('#seriesStart')
      if(i===0)await host.locator('#accept').filter({hasText:'Jetzt starten'}).click()
      await h.locator('#readyCount').filter({hasText:/\/ 2/}).waitFor()
      assert.equal(await h.locator('#mode option[value=solo]').isDisabled(),true)
      await h.locator('#mode').selectOption('hard')
      await h.locator('#sector').selectOption(String(i+1))
      await h.locator('#protect').selectOption('0')
      await g.locator('#protect').evaluate(e=>e.disabled).then(v=>assert.ok(v))
      await g.locator('html[lang=en]').waitFor({state:'attached'})
      await host.keyboard.press('F2')
      await host.locator('#keySettings[open]').waitFor()
      await host.keyboard.press('Escape')
      await ready(host,guest)
      await h.locator('#start').click()
      await h.locator('#flight').waitFor()
      if(!i){
        await viewer.getByRole('button',{name:'Zuschauen',exact:true}).click()
        await frame(viewer).locator('#flight').waitFor()
        assert.ok(await frame(viewer).locator('#readyToggle').isHidden())
      }
      await h.locator('#clock').filter({hasText:/0:0[1-8]/}).waitFor()
      await checkScene(h);await checkScene(g)
      await shot(host,i?'meltdown':'foundry')
      await h.locator('.lc-show').waitFor()
      assert.ok(await h.locator('#skipReport').isHidden())
      await host.locator('#stage').waitFor({state:'hidden',timeout:33000})
      if(!i)await host.locator('#seriesStart').waitFor()
      console.log('Session',i,await host.locator('#series .totalScore').allTextContents())
    }
    await host.locator('#series .totalScore').filter({hasText:'15'}).nth(1).waitFor()
    assert.deepEqual(errors,[])
    console.log('PASS repeated VECTOR FALL with priorities, spectator and automatic scoring')
    return
  }
  await host.locator(card).scrollIntoViewIfNeeded()
  await host.locator(card).screenshot({path:path.join(out,'card.png')})
  const h=await enter(host)
  if(process.argv.includes('--worlds')){
    const guest=await player('Mika',true),g=await enter(guest)
    const {sectors}=await import('../app/public/vectorfall/rules.js')
    assert.deepEqual(await h.locator('#sector option').allTextContents(),['Zufall',...sectors])
    assert.ok(await g.locator('#sector').isDisabled())
    for(let i=0;i<sectors.length;i++){
      await h.locator('#sector').selectOption(String(i))
      await g.locator('#sectorPreview[src="'+i+'.webp"]').waitFor({state:'attached'})
      assert.equal(await g.locator('#sector').inputValue(),String(i))
      for(const f of [h,g])await f.locator('#sectorPreview').evaluate(img=>img.decode())
    }
    await ready(host,guest)
    await h.locator('#start').click()
    for(const f of [h,g]){
      await f.locator('#district').filter({hasText:sectors.at(-1)}).waitFor()
      await checkScene(f)
    }
    assert.deepEqual(errors,[])
    console.log('PASS all sector previews, settings and live start on both clients')
    return
  }
  if(process.argv.includes('--powers')){
    require('node:fs').mkdirSync(path.join(out,'powers'),{recursive:true})
    const help=async f=>{
      await f.locator('[aria-controls="room-page-help"]').click()
      await f.locator('[data-topic=options]>summary').click()
      await f.locator('details[data-topic="extra"] summary').click()
      await f.locator('#vfPowers').waitFor()
    }
    await help(h)
    assert.equal(await h.locator('#vfPowers dt').count(),4)
    assert(await h.locator('.room-player-keys').isVisible())
    const colors=await h.locator('.vf-cell-key span').evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).color))
    assert.equal(new Set(colors).size,3)
    const guest=await player('Mika',true)
    await guest.locator('button.language:visible').first().click()
    const g=await enter(guest)
    await help(g)
    await h.locator('#vfPowers dt').nth(4).waitFor()
    assert.match(await g.locator('#vfPowers').innerText(),/Drone.*60 energy/)
    await h.locator('.room-tab').first().click()
    for(const mode of ['pure','hard','standard']){
      await h.locator('#mode').selectOption(mode)
      await g.locator('.room-mode-row[aria-current][data-mode-key='+mode+']').waitFor()
      assert.equal(await g.locator('#vfPowers').isVisible(),mode==='standard')
      assert.equal(await g.locator('.room-action-table tbody tr').count(),0)
      assert.equal(await g.locator('#vfPowers dt').count(),mode==='standard'?7:0)
    }
    await h.locator('[aria-controls="room-page-help"]').click()
    await h.locator('#vfPowers').waitFor()
    await h.locator('#vfPowers dt').first().evaluate(el=>el.scrollIntoView({block:'center'}))
    await shot(host,'powers/help')
    await h.locator('.room-tab').first().click()
    await h.locator('#protect').selectOption('30')
    await ready(host,guest)
    await h.locator('#start').click()
    await h.locator('#clock').filter({hasText:/0:0[1-8]/}).waitFor()
    await h.locator('#powerState').filter({hasText:'Aktiv'}).waitFor()
    await host.locator('#game iframe').focus()
    await host.keyboard.press('KeyQ')
    await h.locator('#purpose').filter({hasText:'Zielspur'}).waitFor()
    await h.locator('#powerState').filter({hasText:'nötig'}).waitFor()
    await host.keyboard.press('KeyE')
    await shot(host,'powers/scanner')
    await g.locator('#purpose').filter({hasText:'Absorbs'}).waitFor()
    await host.setViewportSize({width:800,height:450})
    await h.locator('body').evaluate(async()=>{
      const pad={axes:[0,0],buttons:[{},{},{},{pressed:true}]}
      Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]})
      for(let j=0;j<5;j++)await new Promise(requestAnimationFrame)
      delete navigator.getGamepads
    })
    await h.locator('#ability').filter({hasText:'Overdrive'}).waitFor()
    assert.match(await h.locator('#controls').textContent(),/Y.*X/)
    await shot(host,'powers/handheld')
    await host.keyboard.press('KeyQ')
    await h.locator('#ability').filter({hasText:'Warp Drive'}).waitFor()
    await host.keyboard.press('KeyQ')
    await h.locator('#ability').filter({hasText:'Stabilisator'}).waitFor()
    await host.keyboard.press('KeyQ')
    await h.locator('#powerState').filter({hasText:'Startschutz'}).waitFor()
    for(const [width,height] of [[640,360],[480,320],[390,690],[960,540]]){
      await host.setViewportSize({width,height})
      await h.locator('#controls').filter({hasText:'Q'}).waitFor()
      const overflow=await h.locator('#powerPanel').evaluate(async panel=>{
        await new Promise(requestAnimationFrame)
        const left=document.getElementById('energyPanel'),speed=document.getElementById('velocity')
        const box=x=>x.getBoundingClientRect()
        return [panel,left,...panel.querySelectorAll('*')].some(x=>x.scrollWidth>x.clientWidth+1&&x.clientWidth>0)||
          box(left).right>box(speed).left||box(speed).right>box(panel).left
      })
      if(width===390)await shot(host,'powers/narrow')
      assert.ok(!overflow,'Overlap at '+width)
    }
    assert.deepEqual(errors,[])
    console.log('PASS power hints, German host, English guest, mode switch, keyboard, controller and HUD sizes')
    return
  }
  if(process.argv.includes('--finale')){
    await h.locator('#add').click()
    await h.locator('#count').filter({hasText:'2 / 12'}).waitFor({state:'attached'})
    await h.locator('#roster select').first().selectOption('2',{force:true})
    await h.locator('#add').click()
    await h.locator('#count').filter({hasText:'3 / 12'}).waitFor({state:'attached'})
    await h.locator('#mode').selectOption('hard')
    await h.locator('#protect').selectOption('0')
    await ready(host)
    await h.locator('#start').click()
    await h.locator('#flight').waitFor()
    const canvas=h.locator('#race')
    await canvas.evaluate(el=>{
      el.cuts=[]
      new MutationObserver(()=>{
        el.cuts.push([Number(el.style.opacity||1),document.querySelector('#callsign').textContent])
      }).observe(el,{attributes:true,attributeFilter:['style']})
    })
    async function checkFade(){
      const frames=await canvas.evaluate(async el=>{
        const until=performance.now()+1500
        while((!el.cuts.some(([v])=>v===0)||el.style.opacity)&&performance.now()<until)
          await new Promise(requestAnimationFrame)
        return el.cuts.splice(0)
      })
      const cut=frames.findIndex(([v])=>v===0)
      assert.ok(cut>0&&frames.slice(0,cut).some(([v])=>v>0&&v<1),JSON.stringify(frames))
      assert.ok(frames.slice(cut+1).some(([v])=>v>0&&v<1))
      assert.notEqual(frames[cut-1][1],frames[cut][1])
      assert.equal(frames.at(-1)[0],1)
    }
    assert.ok(await h.locator('#skipBots').isHidden())
    await h.locator('#followNow').waitFor({timeout:18000})
    if(process.argv.includes('--follow-now')){
      await h.locator('#followNow').click()
      await h.locator('#camera').waitFor({timeout:600})
    }else{
      await shot(host,'eliminated')
      await h.locator('#camera').waitFor()
    }
    await h.locator('#duelTitle').filter({hasText:'Finalduell'}).waitFor()
    assert.equal(await h.locator('.vf-finalist').count(),2)
    assert.match(await h.locator('#ability').textContent(),/Platz 3/)
    await checkFade()
    await shot(host,'finale')
    const first=await h.locator('#callsign').textContent()
    await h.locator('#next').click()
    await h.locator('#auto[aria-pressed=true]').waitFor()
    await checkFade()
    assert.notEqual(await h.locator('#callsign').textContent(),first)
    await host.keyboard.press('KeyQ')
    await h.locator('#auto[aria-pressed=false]').waitFor()
    await host.setViewportSize({width:800,height:600})
    await h.locator('#interval').filter({hasText:/m$/}).waitFor()
    await h.locator('#broadcast').waitFor()
    const previous=await h.locator('#callsign').textContent()
    await host.keyboard.press('ArrowUp')
    await h.locator('#auto[aria-pressed=true]').waitFor()
    await canvas.evaluate(async el=>{
      const end=performance.now()+900
      while((el.style.opacity||!el.cuts.some(([x])=>!x))&&performance.now()<end)await new Promise(requestAnimationFrame)
    })
    assert.equal(await h.locator('#callsign').textContent(),previous)
    assert.match(await h.locator('#lens').textContent(),/^CAM 0[1-8]/)
    await shot(host,'finale-small')
    await h.locator('#anglePrev').click()
    await h.locator('#highlight').click()
    await h.locator('#auto[aria-pressed=false]').waitFor()
    await h.locator('#skipBots').waitFor()
    const skip=h.locator('#skipBots')
    assert.ok(await skip.evaluate(el=>el.getBoundingClientRect().bottom<document.getElementById('camera').getBoundingClientRect().top))
    if(process.argv.includes('--follow-now'))await host.keyboard.press('KeyE')
    else await skip.click()
    await h.locator('#results').waitFor({timeout:5000})
    assert.equal(await h.locator('#statistics tbody tr').count(),3)
    assert.ok(await skip.isHidden())
    console.log('PASS bots-only skip to results')
    assert.deepEqual(errors,[])
    console.log('PASS exit, live duel, selected pilot, automatic camera')
    return
  }
  if(fullGrid){
    const viewer=await player('Ray',true)
    await h.locator('#fill').click()
    await h.locator('#count').filter({hasText:'12 / 12'}).waitFor({state:'attached'})
    await h.locator('#sector').selectOption('0')
    await h.locator('#protect').selectOption('30')
    await ready(host)
    await h.locator('#start').click()
    await h.locator('#flight').waitFor()
    await h.locator('#clock').filter({hasText:/0:0[1-8]/}).waitFor()
    await checkScene(h)
    await viewer.locator(card+' :is(.watch:visible,.enter[data-watch])').click()
    const spectator=viewer.frameLocator('#game iframe')
    await spectator.locator('#flight').waitFor()
    await checkScene(spectator)
    await spectator.locator('#next').click()
    await shot(viewer,'grid-spectator')
    const result=await h.locator('#race').evaluate(async canvas=>{
      const gl=canvas.getContext('webgl2')
      const ext=gl.getExtension('WEBGL_debug_renderer_info')
      const gpu=ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
      // Each Three.js scene render begins with an automatic colour/depth clear.
      const times=[],clear=gl.clear
      gl.clear=function(mask){times.push(performance.now());return clear.call(this,mask)}
      try{await new Promise(resolve=>setTimeout(resolve,12500))}finally{delete gl.clear}
      const span=times.at(-1)-times[0]
      const dt=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
      return {gpu,width:canvas.width,height:canvas.height,frames:times.length,
        fps:(times.length-1)*1000/span,p50:dt[Math.floor(dt.length*.5)],p95:dt[Math.floor(dt.length*.95)],max:dt.at(-1)}
    })
    console.log(JSON.stringify(result))
    assert.ok(result.frames>0)
    await shot(host,'grid')
    const rows=h.locator('#standings > div')
    assert.equal(await rows.count(),12)
    // The opening gates can keep every pilot level throughout the sample.
    // Keep the 12.5-second performance window fixed and wait separately
    // for the first distance split, including the end of spawn protection.
    const distances=await h.locator('#standings').evaluate(async board=>{
      const deadline=performance.now()+24000
      for(;;){
        const values=Array.from(board.querySelectorAll(':scope > div em'),el=>el.textContent)
        if(new Set(values).size>1||performance.now()>=deadline)return values
        await new Promise(resolve=>setTimeout(resolve,125))
      }
    })
    assert.equal(distances.length,12)
    assert.ok(new Set(distances).size>1&&distances.every(s=>/^\d+ m$/.test(s)))
    assert.equal(await h.locator('#standings .focus').count(),1)
    assert.equal(await h.locator('body').evaluate(()=>window.lcPersonal.quality),2)
    await host.setViewportSize({width:800,height:600})
    await shot(host,'grid-small')
    assert.deepEqual(errors,[])
    return
  }
  assert.equal(await h.locator('#mode').inputValue(),'solo')
  await h.locator('#protect').selectOption('0')
  await h.locator('#sector').selectOption('0')
  await ready(host)
  await h.locator('#start').click()
  await h.locator('#flight').waitFor()
  await checkScene(h)
  console.log('Solo')
  await h.locator('#clock').filter({hasText:/0:0[1-8]/}).waitFor()
  await host.locator('#game iframe').focus()
  await host.keyboard.press('KeyA')
  await host.keyboard.press('Space')
  await checkScene(h)
  await shot(host,'metroplex')
  await h.locator('#skipReport').waitFor({timeout:40000})
  await h.locator('#skipReport').click()
  await h.locator('#again').waitFor()
  await h.locator('.lc-extra .vf-progress').waitFor()
  await shot(host,'result')
  await ready(host)
  await h.locator('#again').click()
  await h.locator('#flight').waitFor()
  console.log('Rematch')
  await h.locator('#skipReport').waitFor({timeout:40000})
  await h.locator('#skipReport').click()
  await h.locator('.lc-extra .vf-progress').filter({hasText:'Zur letzten Fahrt'}).waitFor()
  await shot(host,'rematch-progress')
  await h.locator('#reportBack').click()
  await h.locator('#setup').waitFor()
  assert.match(await h.locator('#pilot').textContent(),/Rekord/)
  await h.locator('#repeat').check()
  const ghostRecord=()=>h.locator('body').evaluate(()=>
    JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith('lancade.vectorfall.')&&k.endsWith('.ghost')))))
  const previous=await ghostRecord()
  assert.ok(previous.trace.length>12)
  await ready(host)
  await h.locator('#start').click()
  await h.locator('#flight').waitFor()
  // The clock still carries the preceding result until the first frame.
  await h.locator('#clock').filter({hasText:/^0:00\.00$/}).waitFor()
  await h.locator('#clock').filter({hasText:/^0:01\./}).waitFor()
  await h.locator('body').evaluate(async()=>{
    // Synthetic standard pad, one continuous stick push and one tap on A.
    const pad={axes:[-.9,0,0,0],buttons:[{pressed:true}]}
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]})
    for(let i=0;i<3;i++)await new Promise(requestAnimationFrame)
    delete navigator.getGamepads
  })
  await h.locator('#skipReport').waitFor({timeout:40000})
  await h.locator('#skipReport').click()
  await h.locator('#reportBack').click()
  await h.locator('#setup').waitFor()
  const repeated=await ghostRecord()
  assert.equal(repeated.seed,previous.seed)
  assert.ok(repeated.trace.some(q=>q?.[0]===-100)&&repeated.trace.some(q=>q?.[1]>0),JSON.stringify(repeated.trace.slice(0,30)))
  console.log('PASS solo seed, ghost trace, synthetic stick and button')
  const guest=await player('Mika',true),g=await enter(guest)
  await h.locator('#readyCount').filter({hasText:'0 / 2'}).waitFor()
  assert.ok(await g.locator('#mode').isDisabled())
  await h.locator('#sector').selectOption('1')
  await h.locator('#mode').selectOption('pure')
  await ready(host,guest)
  await shot(host,'host');await shot(guest,'guest')
  await h.locator('#start').click()
  await g.locator('#flight').waitFor()
  await h.locator('#live').filter({hasText:'×'}).waitFor()
  await checkScene(h);await checkScene(g)
  await shot(host,'duel')
  await h.locator('#skipReport').waitFor({timeout:40000})
  await h.locator('#skipReport').click()
  if(await h.locator('#finishReport').isVisible())await h.locator('#finishReport').click()
  await g.locator('#reportTitle').filter({hasText:'Endstand'}).waitFor()
  await h.locator('#reportTitle').filter({hasText:'Endstand'}).waitFor()
  await h.locator('#again').waitFor()
  await h.locator('.lc-show').evaluate(async e=>{
    await Promise.allSettled(e.getAnimations({subtree:true}).filter(a=>a.effect.getTiming().iterations===1).map(a=>a.finished))
  })
  await h.locator('.lc-extra .vf-progress').waitFor()
  await shot(host,'ceremony')
  await h.locator('#details').click()
  assert.equal(await h.locator('#statistics tbody tr').count(),2)
  assert.match(await h.locator('.vf-pairs').textContent(),/Mika/)
  await shot(host,'comparison')
  await h.locator('#statistics button').click()
  assert.deepEqual(errors,[])
  console.log('VECTOR FALL · Solo, rematch, setup, guest, duel and result passed')
}
run().catch(async e=>{console.error(e);process.exitCode=1;await host?.screenshot({path:path.join(out,'error.png')}).catch(()=>{})})
.finally(async()=>{await browser?.close();server.kill()})

