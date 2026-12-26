// Real browser and real clock. Run with NODE_PATH pointing to Playwright.
const readyAll=require('./ready-all.cjs')
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const mode=process.argv[2]||'full',exe=process.argv[3]
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const errors=[]
let browser,log='',state,moves=[],guestMoves=[]
server.stdout.on('data',d=>log+=d)
server.stderr.on('data',d=>errors.push(String(d)))
server.on('error',e=>errors.push(e.message))
async function until(fn,ms=15000){
  const limit=Date.now()+ms
  do{
    assert.deepEqual(errors,[])
    if(fn())return
    await sleep(45)
  }while(Date.now()<limit)
  throw Error('Timeout '+fn+' '+log)
}
async function run(){
  await until(()=>/http:\/\/127\.0\.0\.1:\d+\//.test(log))
  const url=log.match(/http:\/\/127\.0\.0\.1:\d+\//)[0],invite=url.replace('127.0.0.1','localhost')
  const {tower,delta,stable,canDouble,scale,goal,FINAL}=await import('../app/public/hoehenrausch/rules.js')
  browser=await chromium.launch({channel:'chrome',headless:true})
  const mobile=mode==='pickups-mobile'
  const host=await browser.newPage(mobile?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{viewport:{width:1600,height:940}})
  function watch(page,out){
    page.setDefaultTimeout(13000)
    page.on('pageerror',e=>errors.push(e.message+' '+e.stack))
    page.on('websocket',ws=>{
      if(!ws.url().endsWith('/socket/hoehenrausch'))return
      ws.on('framesent',({payload})=>{const m=JSON.parse(payload);if(m.type==='move')out.push(m)})
      if(page===host)ws.on('framereceived',({payload})=>{const m=JSON.parse(payload);if(m.state)state=m.state})
    })
  }
  watch(host,moves)
  await host.addInitScript(()=>{
    window.mockButtons=[]
    Object.defineProperty(navigator,'getGamepads',{value:()=>[{mapping:'standard',connected:true,buttons:window.mockButtons,axes:[]}]})
  })
  await host.goto(url)
  const open='[data-game=hoehenrausch] .enter',h=host.frameLocator('iframe')
  const snap=(name,page=host)=>page.screenshot({path:'shots/hoehenrausch-'+name+'.png'})
  fs.mkdirSync('shots',{recursive:true})
  const card=host.locator('[data-game=hoehenrausch]')
  assert.equal(await card.locator('h3').textContent(),'POGO RUSH')
  assert.equal(await card.locator('.end').getAttribute('aria-label'),'POGO RUSH schließen')
  assert.equal(await host.locator('[data-bind=hoehenrausch]').textContent(),'POGO RUSH')
  if(mode==='quick')await card.screenshot({path:'shots/pogo-rush-karte.png'})
  let guest,phone,pressed=0
  if(mode==='session'){
    guest=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    watch(guest,guestMoves)
    await guest.goto(invite);await guest.fill('#nick','Mika');await guest.click('#saveName')
    await host.getByText('2 online').waitFor()
    await host.click('#seriesMode');await host.click(open)
    await host.click('[data-game=galopp] .enter')
    await host.click('#publishPlan')
    await host.click('[data-priority="0"]')
    await guest.click('[data-priority="0"]')
    await host.locator('#series .rankRow:not(.waiting)').nth(1).waitFor()
    await host.click('#seriesStart')
    phone=guest.frameLocator('iframe')
    await phone.locator('#setup').waitFor()
  }else await host.click(open)
  await h.locator('#setup').waitFor()
  assert.equal(await host.locator('#playing').textContent(),'POGO RUSH')
  assert.equal(await h.locator('.lc-identity h1').getAttribute('aria-label'),'POGO RUSH')
  assert.equal(await h.locator('title').textContent(),'POGO RUSH · LANcade')
  assert.equal(await h.locator('#results .lc-kicker').textContent(),'POGO RUSH')
  if(mode!=='session'){
    await h.locator('#level').selectOption('2')
    await h.locator('#add').click()
    await h.locator('#start:enabled').waitFor()
    if(mode==='assist'){
      await h.locator('.room-tab').nth(1).click()
      for(const value of [0,2]){
        await h.locator('#assist').selectOption(String(value))
        await until(()=>state.settings.assist===value)
      }
    }
    if(mode==='pickups'||mobile){
      await h.locator('#course').fill('0000003')
      await h.locator('#course').press('Tab')
      await until(()=>state.course==='0000003')
      await h.locator('#help').click()
      const icons=h.locator('#legend img')
      assert.equal(await icons.count(),10)
      await icons.evaluateAll(list=>Promise.all(list.map(img=>img.decode())))
      await snap(mobile?'legende-mobil':'legende')
      await h.locator('#guide button').click()
    }
    await snap('menue')
    if(mode==='rush'){
      await h.locator('#course').fill('0012345')
      await h.locator('#course').press('Tab')
      await until(()=>state.course==='0012345')
    }else if(mode==='gruppe'){
      for(let n=3;n<=8;n++){
        await h.locator('#level').selectOption(n%2?'0':'1')
        await h.locator('#add').click()
        await until(()=>state.players.length===n)
      }
    }else if(mode==='full'){
      await h.locator('#seconds').selectOption('60')
      await until(()=>state.settings.seconds===60)
      await h.locator('#course').fill('ZZZZZZZ')
      await readyAll(browser)
      await h.locator('#start').click()
      await h.locator('#notice').waitFor()
      assert.equal(state.phase,'lobby')
      await h.locator('#course').fill('0012345')
      await h.locator('#course').press('Tab')
      await until(()=>state.course==='0012345')
      await h.locator('#level').selectOption('0')
      await h.locator('#add').click()
      await h.locator('#level').selectOption('1')
      await h.locator('#fill').click()
      await until(()=>state?.players.length===12)
    }
  }else assert.equal(await h.locator('#courseRow').isVisible(),false)
  await readyAll(browser)
  await h.locator('#start:enabled').click()
  await until(()=>state?.phase==='running')
  if(mode==='full'){
    assert.equal(state.seed,parseInt('0012345',36))
    assert.equal(await h.locator('#notice').isVisible(),false)
    await snap('countdown')
    assert.equal(await h.locator('#countdown').isVisible(),false)
  }
  assert.equal(state.players.length,mode==='full'?12:mode==='gruppe'?8:2)
  await h.locator('#tower').waitFor()
  assert.equal(await h.locator('#play #charge,#play #ready').count(),0)
  assert.equal(await h.locator('#effects').isVisible(),false)
  await host.keyboard.down('ArrowLeft');await until(()=>moves.some(m=>m.dir===-1))
  await host.keyboard.up('ArrowLeft')
  await until(()=>moves.at(-1)?.dir===0)
  const frame=host.frames().find(f=>f.url().includes('/hoehenrausch/'))
  await frame.evaluate(()=>window.mockButtons[15]={pressed:true})
  await until(()=>moves.at(-1)?.dir===1)
  await frame.evaluate(()=>window.mockButtons=[])
  await until(()=>moves.at(-1)?.dir===0)
  if(phone){
    await guest.focus('#game iframe')
    await guest.keyboard.down('ArrowRight')
    await until(()=>guestMoves.some(m=>m.dir===1))
    await guest.keyboard.up('ArrowRight')
    await until(()=>guestMoves.at(-1)?.dir===0)
  }
  await until(()=>state.tick>64)
  await h.locator('#courseMap[aria-label]').waitFor()
  if(mode==='flight'){
    const result=await frame.evaluate(async ()=>{
      const {painter,courseMap}=await import('./paint.js')
      const {jumper,defaults,tower,goal,W}=await import('./rules.js')
      const canvas=document.createElement('canvas')
      canvas.style.cssText='position:absolute;width:1200px;height:675px'
      document.body.append(canvas)
      const ctx=canvas.getContext('2d',{willReadFrequently:true}),art=painter(canvas)
      const state={settings:defaults,end:7200},pads=tower(3),top=goal(defaults)
      const hero=Object.assign(jumper({id:'hero'},0),{type:'jet',launch:90,vy:12,y:60,cam:55})
      const shots={}
      function render(name,changes={},reduced=false){
        const p={...hero,...changes}
        art.draw(state,pads,[p],p,105,{opacity:95,reduced})
        if(name)shots[name]=canvas.toDataURL('image/jpeg',.92)
        return ctx.getImageData(0,0,1200,675).data
      }
      // Compare a fixed strip of scenery, outside the rider, wake and jet sprite.
      const diff=(a,b)=>a.reduce((n,v,i)=>n+(i%4800<640&&Math.abs(v-b[i])>10),0)
      const baseline=render(null,{type:'hop'})
      const jet=render('jet')
      const warp=render('warp',{type:'hop',warp:100})
      const reduced=render(null,{type:'hop'},true)
      const normal=render(null,{type:'hop'})
      const checks=[diff(jet,baseline)>20000,diff(warp,baseline)>50000,
        diff(render(null,{type:'hop',warp:60}),normal)===0,
        diff(render(null,{},true),reduced)===0,
        diff(render(null,{launch:105}),normal)===0,
        diff(render(null,{vy:0}),normal)===0]
      const dock={y:top-1.5,cam:top-6,type:'hop',vy:0,x:W/2}
      render('dock',dock)
      render('boarding',{...dock,finish:85,y:top})
      const map=document.createElement('canvas')
      map.style.cssText='position:absolute;width:60px;height:680px'
      document.body.append(map)
      const pen=map.getContext('2d'),badges=[],drawText=pen.fillText.bind(pen)
      pen.fillText=(label,x,y)=>{badges.push({label,x,y});drawText(label,x,y)}
      const group=Array.from({length:12},(_,i)=>({...hero,id:String(i),slot:i,y:30+Math.round(i/3)*86}))
      for(let n=2;n<=12;n++)for(const y of [0,top/2,top]){
        badges.length=0
        const tied=group.slice(0,n).map(p=>({...p,y}))
        courseMap(map,defaults,tied,tied[0])
        checks.push(new Set(badges.map(b=>b.label)).size===n)
        checks.push(badges.every((a,i)=>a.y>10&&a.y<670&&badges.slice(i+1).every(b=>Math.hypot(a.x-b.x,a.y-b.y)>23)))
      }
      courseMap(map,defaults,group,group[1])
      shots.route=map.toDataURL()
      map.remove()
      canvas.remove()
      return {shots,checks}
    })
    for(const [name,url] of Object.entries(result.shots))
      fs.writeFileSync('shots/hoehenrausch-'+name+(name==='route'?'.png':'.jpg'),Buffer.from(url.split(',')[1],'base64'))
    assert.ok(result.checks.every(Boolean),JSON.stringify(result.checks))
    return
  }
  if(mode==='charge'){
    const result=await frame.evaluate(async ()=>{
      const {painter}=await import('./paint.js')
      const {V,W,defaults,jumper,CHARGE}=await import('./rules.js')
      const canvas=document.createElement('canvas')
      canvas.style.cssText='position:absolute;left:0;top:0;width:1600px;height:900px'
      document.body.append(canvas)
      let signals=0
      const ctx=canvas.getContext('2d',{willReadFrequently:true}),art=painter(canvas,()=>signals++)
      const state={settings:defaults,end:7200}
      const sheet=document.createElement('canvas'),out=sheet.getContext('2d')
      sheet.width=3*200;sheet.height=2*228
      function render(y,changes={},reduced=false,tick=CHARGE){
        const p=Object.assign(jumper({id:'hero'},0),{type:'hop',launch:CHARGE-35,vy:-2,y,cam:y-5,vx:3},changes)
        art.draw(state,[],[p],p,tick,{opacity:95,reduced})
        const m=ctx.getTransform()
        return ctx.getImageData(Math.round(m.e+p.x*m.a)-100,Math.round(m.f+(V-5)*m.d)-186,200,228)
      }
      const diff=(a,b,channel=2)=>{
        let changed=0
        // Compare only the spring and its glow, excluding the sky and name tag.
        for(let y=149;y<180;y++)for(let x=65;x<136;x++){
          const i=(y*a.width+x)*4+channel
          if(Math.abs(a.data[i]-b.data[i])>65)changed++
        }
        return changed
      }
      // Check the metal itself, even if the surrounding glow is visible.
      const bluePixels=(img,top=151,bottom=175)=>{
        let blue=0
        for(let y=top;y<bottom;y++)for(let x=94;x<=105;x++){
          const i=(y*img.width+x)*4
          if(img.data[i+2]>165&&img.data[i+2]-img.data[i]>80)blue++
        }
        return blue
      }
      const checks=[]
      for(const [i,y] of [60,205,300].entries()){
        const empty=render(y,{ready:CHARGE*2})
        render(y)
        const full=render(y,{},false,CHARGE+12)
        out.putImageData(empty,i*200,0)
        out.putImageData(full,i*200,228)
        checks.push(bluePixels(empty)<70,bluePixels(full)>70,diff(empty,full)>250,
          diff(empty,render(y,{bad:'rubber',until:CHARGE+30}))<5,
          diff(empty,render(y,{triple:2,doubled:true}))<5,
          diff(full,render(y,{triple:2,ready:CHARGE*2},false,CHARGE+12))<5,
          diff(render(y,{ready:CHARGE*2},true),render(y,{},true))>250)
      }
      for(const x of [.2,W-.2])checks.push(diff(render(60,{x,ready:CHARGE*2}),render(60,{x}))>200)
      const strip=document.createElement('canvas'),row=strip.getContext('2d')
      strip.width=6*148;strip.height=228
      for(const reduced of [false,true]){
        art.clearPickups()
        signals=0
        const phases=[0,36,72,108,144,147,168].map(t=>render(60,{launch:-35,vx:0},reduced,t))
        checks.push(signals===1)
        phases.splice(4,1) // Include the charge transition, sample the flash at its peak.
        const [empty,quarter,half,threeQuarters,flash,full]=phases
        checks.push(bluePixels(empty)<bluePixels(quarter),bluePixels(quarter)<bluePixels(half),
          bluePixels(half)<bluePixels(threeQuarters),bluePixels(threeQuarters)<bluePixels(full),
          bluePixels(half,151,161)<5,bluePixels(half,165,175)>40,
          // The blue channel is saturated in both frames. White adds red.
          reduced?diff(flash,full,0)<5:diff(flash,full,0)>80)
        if(!reduced)phases.forEach((img,i)=>row.putImageData(img,148*i-26,0,26,0,148,228))
      }
      art.clearPickups()
      signals=0
      render(60,{},false,CHARGE-1)
      render(60,{bad:'rubber',until:CHARGE+1})
      checks.push(signals===0)
      render(60,{x:.1},false,CHARGE+1)
      render(60,{},false,CHARGE-1)
      render(60,{},false,CHARGE+2)
      checks.push(signals===1)
      render(60,{ready:2*CHARGE},false,CHARGE+3)
      render(60,{ready:2*CHARGE},false,2*CHARGE)
      checks.push(signals===2)
      // Render the actual Web Audio envelope without playing it on the device.
      const {musicBox}=await import('./audio.js')
      const original=window.AudioContext
      const offline=new OfflineAudioContext(1,24000,48000)
      const sound=musicBox()
      try{
        window.AudioContext=class {constructor(){return offline}}
        sound.set(true,false)
        sound.unlock()
        sound.cue('ready')
      }finally{window.AudioContext=original}
      const samples=(await offline.startRendering()).getChannelData(0)
      const peak=samples.reduce((m,x)=>Math.max(m,Math.abs(x)),0)
      checks.push(peak>.02&&peak<.06,samples.subarray(9600).every(x=>x===0))
      canvas.remove()
      return {checks,url:sheet.toDataURL(),strip:strip.toDataURL()}
    })
    fs.writeFileSync('shots/hoehenrausch-feder.png',Buffer.from(result.url.split(',')[1],'base64'))
    fs.writeFileSync('shots/hoehenrausch-ladung.png',Buffer.from(result.strip.split(',')[1],'base64'))
    assert.ok(result.checks.every(Boolean),JSON.stringify(result.checks))
    return
  }
  if(mode==='edges'){
    // Reproduce the wrap on the live renderer at fixed sub-platform positions.
    // Pixels on both sides of the ruler must belong to a continuous rider.
    for(const [w,h] of [[1600,900],[390,740]]){
      const samples=await frame.evaluate(async ([w,h])=>{
        const {painter}=await import('./paint.js')
        const {V,W,defaults,jumper}=await import('./rules.js')
        const canvas=document.createElement('canvas')
        canvas.style.cssText='position:absolute;left:0;top:0;width:'+w+'px;height:'+h+'px'
        document.body.append(canvas)
        const art=painter(canvas),ctx=canvas.getContext('2d',{willReadFrequently:true})
        const p=Object.assign(jumper({id:'hero'},0),{type:'hop',launch:8,vy:6,y:60,cam:55,vx:5})
        const state={settings:defaults,end:7200},options={opacity:95}
        function render(players){
          art.draw(state,[],players,players.length?p:{...p,dnf:true},20,options)
          return ctx.getImageData(0,0,canvas.width,canvas.height)
        }
        const samples=[]
        for(const x of [W-.33,.33]){
          p.x=x
          const bg=render([]),fg=render([p]),m=ctx.getTransform()
          const sign=x<W/2?-1:1,edge=sign>0?W:0
          let changed=0
          for(let dx=1;dx<m.a*.22;dx++)for(let y=V-6.6;y<V-5.8;y+=1/m.a){
            const px=Math.round(m.e+edge*m.a)+sign*dx,py=Math.round(m.f+y*m.d)
            const i=4*(py*canvas.width+px)
            if(Math.abs(fg.data[i]-bg.data[i])+Math.abs(fg.data[i+1]-bg.data[i+1])>32)changed++
          }
          samples.push({changed,url:canvas.toDataURL()})
        }
        canvas.remove()
        return samples
      },[w,h])
      for(const [i,sample] of samples.entries()){
        fs.writeFileSync('shots/hoehenrausch-rand-'+w+'-'+i+'.png',Buffer.from(sample.url.split(',')[1],'base64'))
        assert.ok(sample.changed>5,'rider was clipped at '+w+' side '+i)
      }
    }
    return
  }
  if(mode==='session'){
    await snap('handy',guest)
    await snap('duell')
    await guest.reload()
    await phone.locator('#tower').waitFor()
    await until(()=>state.players[1].online)
    assert.equal(await phone.locator('#touch').count(),0)
    await guest.focus('#game iframe')
  }
  if(mode==='quick'||mode==='gruppe'){
    await snap('probe')
    const rect=await h.locator('#tower').boundingBox()
    await host.mouse.move(rect.x+rect.width*.7,rect.y+100)
    await host.mouse.down()
    await until(()=>moves.at(-1)?.dir===1)
    await host.mouse.up()
    await until(()=>moves.at(-1)?.dir===0)
    if(mode==='quick')return
  }
  if(mode==='full'){
    const viewer=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    watch(viewer,[])
    await viewer.goto(invite);await viewer.fill('#nick','Toni');await viewer.click('#saveName')
    await viewer.click(open)
    await viewer.frameLocator('iframe').locator('#watch').waitFor()
    await viewer.frameLocator('iframe').locator('#next').click()
    await snap('zuschauer',viewer)
    await viewer.close()
    await host.keyboard.press('F2')
    await host.waitForSelector('#keySettings[open]')
    await host.click('#keyDone')
    await h.locator('#tower').click()
  }
  if(mode==='assist'){
    await until(()=>state.players[0].assist===2)
    await h.locator('#wind').waitFor()
    assert.ok(await h.locator('#effects').isVisible())
    assert.match(await h.locator('#wind').innerText(),/60 %/)
    await snap('aufholhilfe')
    return
  }
  // Follow the permanent route using ordinary keyboard events.
  let finalShot=false,flowShot=false,branchShot=false
  let held='',shot=false,second=false,split=false
  const zones=new Map([[26,'wald'],[60,'gipfel'],[108,'wolken'],[152,'orbit']].map(([y,name])=>[y*scale(state.settings),name]))
  let dock=goal(state.settings),shipShot=false
  if(mode==='session')assert.equal(await h.locator('#target').textContent(),dock+'+ m')
  let pads=tower(state.seed,state.settings)
  function steer(p){
    const height=p.y+Math.max(0,p.vy)**2/40
    const a=pads.findLast(a=>stable(a)&&a.y<=height+.001)
    const dx=a?delta(a.x,p.x)-p.vx*Math.abs(p.vx)/96:0
    return Math.abs(dx)<.33||p.finish!=null?0:Math.sign(dx)
  }
  while(state.phase==='running'){
    if(state.settings.target&&state.settings.target!==dock){
      dock=state.settings.target
      pads=tower(state.seed,state.settings)
    }
    assert.deepEqual(errors,[])
    const p=state.players[0]
    if(mode==='pickups'||mobile){
      assert.ok(state.tick<1200,'Fangnetz nicht erreicht')
      if(p.net){
        await h.locator('#pickups .power').waitFor()
        assert.match(await h.locator('#pickups .power').innerText(),/Fangnetz/)
        assert.ok(p.uranium>0)
        await sleep(270)
        await snap(mobile?'aufnahme-mobil':'aufnahme')
        await sleep(2200)
        assert.equal(await h.locator('#pickups .power').count(),0)
        return
      }
    }
    if(mode!=='pickups'&&!mobile&&canDouble(p,state.tick)&&p.vy<=1&&p.vy>=-3)await host.keyboard.press('Space')
    if(p.cannon||p.stock)await host.keyboard.press('KeyE')
    if(mode==='session'&&!finalShot&&state.end-state.tick<=FINAL){
      await h.locator('#countdown').waitFor()
      assert.equal(await h.locator('#target').textContent(),dock+' m')
      await snap('langstrecke')
      finalShot=true
    }
    if(mode==='session'&&!shipShot&&p.y>=dock-5){
      await snap('schiff')
      shipShot=true
    }
    if(mode==='session')for(const [height,name] of zones)if(p.y>=height){
      zones.delete(height)
      await snap(name)
    }
    if(mode==='full'){
      if(!branchShot&&p.y>14){
        await h.locator('#ranking .leader').waitFor()
        await snap('gabelung')
        branchShot=true
      }
      if(!flowShot&&p.flow>=15){
        await snap('flow')
        flowShot=true
      }
      if(!finalShot&&state.end-state.tick<12*60){
        await h.locator('#countdown').waitFor()
        assert.match(await h.locator('#countdown').textContent(),/^Finale · (?:[1-9]|1[0-5]) s$/)
        await snap('finale')
        finalShot=true
      }
    }
    const direction=steer(p)
    const key=direction<0?'ArrowLeft':direction>0?'ArrowRight':''
    if(key!==held){
      if(held)await host.keyboard.up(held)
      if(key)await host.keyboard.down(key)
      held=key
    }
    if(phone){
      if(state.players[1].cannon)await guest.keyboard.press('KeyE')
      const next=steer(state.players[1])
      if(next!==pressed){
        if(pressed)await guest.keyboard.up(pressed<0?'ArrowLeft':'ArrowRight')
        if(next)await guest.keyboard.down(next<0?'ArrowLeft':'ArrowRight')
        pressed=next
      }
    }
    if(mode==='rush'&&p.type==='double'&&state.tick-p.launch>=10){
      assert.ok(moves.some(m=>m.key==='jump'))
      assert.ok(p.doubled&&p.vy>0)
      await snap('doppelsprung')
      if(held)await host.keyboard.up(held)
      const doubleCount=()=>moves.filter(m=>m.key==='jump').length
      await until(()=>canDouble(state.players[0],state.tick)&&Math.abs(state.players[0].vy)<2)
      const count=doubleCount(),previous=state.players[0].launch
      await frame.evaluate(()=>window.mockButtons[0]={pressed:true})
      await until(()=>state.players[0].type==='double'&&state.players[0].launch>previous)
      await sleep(220)
      await frame.evaluate(()=>window.mockButtons=[])
      assert.equal(doubleCount(),count+1)
      return
    }
    if(!shot&&state.tick>500){await snap(mode);shot=true}
    if(phone&&!split&&state.players[1].splits.length){
      await snap('handy-rennen',guest)
      split=true
    }
    if((mode==='full'||mode==='gruppe')&&!split&&p.splits.length){
      await h.locator('#split').waitFor()
      await snap(mode==='full'?'zwischenzeit':'gruppe-zwischenzeit')
      split=true
    }
    if(!second&&state.tick>2320){await snap(mode+'-mitte');second=true}
    if(mode==='gruppe'&&state.tick>2530){
      await snap('moosmond')
      await host.click('#back')
      await host.click('#accept')
      await host.waitForSelector(open)
      await host.click(open)
      await h.locator('#tower').waitFor()
      assert.equal(state.round,1)
      return
    }
    await sleep(32)
  }
  if(mode==='full'){
    assert.ok(finalShot&&branchShot)
    assert.ok(state.players.some(p=>p.flowJumps>0))
    assert.ok(state.report.awards.every(a=>a.honor&&a.points===0))
    await h.locator('#liftOff').waitFor({timeout:1500})
    assert.equal(await h.locator('#beam img').count(),state.players.filter(p=>!p.dnf&&p.finish==null).length)
    await sleep(350)
    await snap('traktorstrahl')
    // The ceremony makes all background nodes inert, so hit testing skips the animation.
    assert.ok(await frame.evaluate(()=>{
      const ship=getComputedStyle(document.getElementById('liftOff'))
      return Number(ship.opacity)>.9&&Number(ship.zIndex)>Number(getComputedStyle(document.getElementById('results')).zIndex)
    }))
  }
  if(held)await host.keyboard.up(held)
  console.log(mode,state.players.map(p=>[p.best,p.finish,p.boosts,p.falls]))
  await h.locator('#results').waitFor()
  if(mode==='session'){
    assert.ok(finalShot)
    assert.ok(state.players.every(p=>p.best>goal(state.settings)*70))
    assert.equal(zones.size,0)
    assert.ok(guestMoves.length>100)
    await h.locator('#details').waitFor()
    const awards=state.report.awards.length
    if(awards)for(let step=0;step<=awards;step++){
      await h.locator('#nextAward:enabled').click()
      await until(()=>state.report.step>step)
      await sleep(500)
    }
    await host.waitForSelector('#seriesStart:visible')
    await snap('session-punkte')
    await host.click('#seriesStart')
    await h.locator('body[data-ui=galopp] #listen').waitFor({state:'attached'})
    await h.locator('.lc-pre .lc-config').waitFor()
  }else{
    await h.locator('#skipReport').click()
    await h.locator('#details').waitFor()
    if(state.report.awards.length)await h.locator('#finishReport').click()
    await h.locator('#again').waitFor()
    await sleep(600)
    const checkbox=await h.locator('#rematch').boundingBox()
    assert.ok(checkbox&&checkbox.y+checkbox.height<=host.viewportSize().height)
    await snap('endstand')
    await h.locator('#details').click()
    await h.locator('#statistics[open]').waitFor()
    assert.ok(split)
    assert.match(await h.locator('#statTable').innerText(),/Zwischenzeiten · Turm 0012345/)
    await h.locator('#statTable').evaluate(el=>el.scrollTop=el.scrollHeight)
    await snap('statistik')
    await h.locator('#statistics button').click()
    await h.locator('#rematch input').check()
    await readyAll(browser)
    await h.locator('#again').click()
    await until(()=>state.round===2&&state.phase==='running')
    assert.equal(state.seed,parseInt('0012345',36))
  }
}
run().then(()=>{assert.deepEqual(errors,[]);console.log('OK',mode)})
.catch(e=>{console.error(e,errors,log);process.exitCode=1})
.finally(async()=>{await browser?.close();server.kill()})
