const {chromium}=require('playwright')
const {spawn}=require('node:child_process'),fs=require('node:fs'),assert=require('node:assert/strict')
const readyAll=require('../ready-all.cjs')
const output='out/jumpprix/world'
fs.mkdirSync(output,{recursive:true})
const exe=process.argv[2]==='dev'?null:process.argv[2]
const wasmWin=process.argv[3]==='wasmwin',replay=wasmWin,zoneTest=process.argv[3]==='zone'
const script=new Map(fs.readFileSync('tests/jumpprix-phase1/input.txt','utf8').trim().split(/\r?\n/).map(line=>{
  const [n,held]=line.split(' ')
  return [+n-1992,held==='-'?[]:held.split('+')]
}))
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
let log='',browser,host,mobile,state,id,frames=0
const errors=[]
server.stdout.on('data',d=>log+=d)
server.stderr.on('data',d=>console.log(String(d).slice(0,200)))
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
async function until(test,ms=12000){
  const end=Date.now()+ms
  do{
    if(errors.length)throw Error(errors.join('\n'))
    if(test())return
    await sleep(30)
  }while(Date.now()<end)
  throw Error('timeout '+test+' '+(state?JSON.stringify(state).slice(0,900):'server exit='+server.exitCode))
}
async function checkHeader(frame){
  const gaps=await frame.locator('#adventure').evaluate(game=>{
    const header=game.querySelector('header'),bar=header.getBoundingClientRect()
    const picture=game.querySelector('#picture').getBoundingClientRect()
    const frame=game.classList.contains('inLevel')?Math.max(2,Math.min(6,(innerHeight-bar.height)/224)):0
    const shadow=getComputedStyle(header).boxShadow
    return [bar.left-Math.max(0,picture.left-frame),bar.right-Math.min(innerWidth,picture.right+frame),
      bar.bottom-picture.top,shadow.includes('inset')&&!shadow.includes('),')?0:1]
  })
  assert.ok(gaps.every(n=>Math.abs(n)<.1),'header edges and shadow '+gaps)
}
// Hold the first compilation so even fast machines show the loading screen.
async function checkLoading(frame){
  const scene=frame.locator('#scene')
  await frame.locator('#boot').waitFor({state:'visible'})
  await frame.locator('#travelRail [data-dest]').first().waitFor()
  const preview=await scene.evaluate(async canvas=>{
    await document.fonts.ready
    canvas.composeFrame({smooth:0})
    const picture=document.getElementById('picture'),boot=document.getElementById('boot')
    const ctx=canvas.getContext('2d')
    return {
      video:getComputedStyle(picture.querySelector('canvas')).visibility,
      background:getComputedStyle(picture).backgroundColor,
      font:getComputedStyle(boot).fontFamily,
      paper:Array.from(ctx.getImageData(canvas.width/2,canvas.height/4,1,1).data),
      image:canvas.toDataURL()
    }
  })
  fs.writeFileSync(output+'/loading-retro.png',Buffer.from(preview.image.split(',')[1],'base64'))
  await host.screenshot({path:output+'/loading.png'})
  assert.equal(preview.video,'hidden')
  assert.equal(preview.background,'rgba(0, 0, 0, 0)')
  assert.match(preview.font,/JumpPixel/)
  assert.ok(['222,206,173,255','255,255,255,255'].includes(preview.paper.join(',')))
  assert.doesNotMatch(await frame.locator('#travelRail p').innerText(),/Zurück zur Karte/)
  assert.equal(await frame.locator('[data-dest]:enabled,[data-bonus]:enabled').count(),0)
  // Cover the complete opening redraw (formerly 70 frames including black).
  const start=await frame.locator('#snes').evaluate(canvas=>new Promise(resolve=>{
    const pane=document.getElementById('adventure'),colors=new Set()
    const ctx=canvas.getContext('2d')
    const observer=new MutationObserver(()=>{
      const rgb=ctx.getImageData(0,0,1,1).data.slice(0,3)
      colors.add([rgb.join(','),getComputedStyle(pane).backgroundColor].join('/'))
      if(Number(canvas.dataset.frame)>=90){
        observer.disconnect()
        clearTimeout(timeout)
        resolve([...colors])
      }
    })
    const timeout=setTimeout(()=>{observer.disconnect();resolve(['opening map timeout'])},40000)
    observer.observe(canvas,{attributes:true,attributeFilter:['data-frame']})
    window.resumeJump()
  }))
  assert.deepEqual(start,['222,206,173/rgb(222, 206, 173)'],'opening map must stay fully lit')
}

// Check the full fade in both the DOM and the frame used by retro filters.
// Sample at the top corners, clear of the white motifs and the map window.
async function checkMapFade(frame,dest){
  const {stages,preview}=await frame.locator('#snes').evaluate(async (c,id)=>{
    const pane=document.getElementById('adventure'),scene=document.getElementById('scene')
    const samples=[]
    const pixel=(canvas,x,y)=>Array.from(canvas.getContext('2d').getImageData(x,y,1,1).data.slice(0,3)).join(', ')
    let last,preview
    document.querySelector('#travelRail [data-dest="'+id+'"]').click()
    for(let i=0;i<180;i++){
      await new Promise(requestAnimationFrame)
      const color=pixel(c,0,0)
      if(color===last)continue
      last=color
      const style=getComputedStyle(pane).backgroundColor
      scene.composeFrame({smooth:0})
      if(!preview&&color!=='222, 206, 173'&&color!=='0, 0, 0')preview=scene.toDataURL()
      const box=scene.getBoundingClientRect(),v=c.getBoundingClientRect()
      const y=Math.round((v.top-box.top+4)*scene.height/box.height)
      const check=x=>pixel(scene,Math.round((x-box.left)*scene.width/box.width),y)
      samples.push([color,style,check(v.left-2),check(v.right+2)])
      if(samples.length>2&&color==='222, 206, 173')break
    }
    return {stages:samples,preview}
  },dest)
  if(preview)fs.writeFileSync(output+'/map-fade-'+dest+'.png',Buffer.from(preview.split(',')[1],'base64'))
  assert.ok(new Set(stages.map(a=>a[0])).size>=6,'missing fade '+JSON.stringify(stages))
  for(const [color,css,left,right] of stages)
    assert.deepEqual([css,left,right],['rgb('+color+')',color,color],'paper color at both seams')
  console.log('PASS matching paper in '+stages.length+' transition frames')
}
async function checkOriginal(frame){
  await checkHeader(frame)
  await frame.locator('#snes[width="256"][height="224"]').waitFor()
  assert.equal(await frame.locator('#wide').isVisible(),false)
  assert.equal(await frame.locator('#pad,.dpad,.abxy,#adventure [data-key]').count(),0)
  assert.ok(await frame.locator('#screen').evaluate(s=>Math.abs(s.getBoundingClientRect().bottom-innerHeight)<2))
  assert.ok(await frame.locator('#picture').evaluate(p=>Math.abs(p.clientWidth/p.clientHeight-8/7)<.01))
}
async function run(){
  await until(()=>log.match(/http:\/\/127\.0\.0\.1:\d+\//),exe?45000:12000)
  const url=log.match(/http:\/\/127\.0\.0\.1:\d+\//)[0]
  browser=await chromium.launch({channel:'chrome',headless:true})
  const card='[data-game=jumpprix] .enter'
  async function open(phone=false,name='Mika'){
    const invite=phone&&name==='Mika'
    const p=await browser.newPage(phone?{viewport:{width:844,height:390},isMobile:true,hasTouch:true,...(invite?{userAgent:'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36'}:{})}:{viewport:{width:1366,height:820}})
    p.setDefaultTimeout(12000)
    if(process.env.RETRO_CPU)await p.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl'?null:get.call(this,type,...args)}
    })
    if(invite)await p.addInitScript(()=>{
      if(location.protocol==='http:'&&window===window.top)localStorage.setItem('jumpprix.wide','1')
    })
    p.on('console',msg=>{if(msg.type()==='error')console.log(msg.text().slice(0,200),msg.location().url?.slice(0,135))})
    p.on('pageerror',err=>{errors.push(err.message);console.log('error',err.message)})
    p.on('response',res=>{
      if(!res.ok()&&res.status()!==304&&/\/jumpprix\/(objects\.png|items\.png|pixel\.ttf|map-paper\.svg)$/.test(res.url()))
        errors.push('HUD asset '+res.status()+' '+res.url())
    })
    if(!phone&&wasmWin)await p.addInitScript(pads=>{
      // Drive the local gamepad from the displayed frame, not WebSocket timing.
      const raf=window.requestAnimationFrame.bind(window)
      // A stalled host can cap the local lead. Keep one step per displayed
      // frame so that catching up never applies the same input to two steps.
      let origin
      window.requestAnimationFrame=cb=>raf(now=>{
        const board=document.querySelector('#snes[data-engine=wasm]')
        if(!board)return cb(now)
        const seq=Number(board.dataset.frame||0)
        if(seq&&origin==null)origin=seq-1
        cb(10000+(seq?seq-origin+0.01:0)*1000/60.0988)
      })
      Object.defineProperty(navigator,'getGamepads',{value:()=>{
        const t=Number(document.querySelector('#snes')?.dataset.frame||0)
        const keys=pads[t]||[]
        return [{axes:[0,0],buttons:Array.from({length:16},(_,i)=>({pressed:keys.includes(({0:'B',2:'Y',14:'LEFT',15:'RIGHT'})[i])}))}]
      }})
    },Array.from({length:1500},(_,i)=>[...script].filter(([at])=>at<=i).at(-1)?.[1]||[]))
    if(!phone)p.on('websocket',ws=>{
      if(!ws.url().endsWith('/socket/jumpprix'))return
      ws.on('framereceived',({payload})=>{
        if(typeof payload!=='string'){frames++;return}
        const m=JSON.parse(payload)
        if(m.type==='welcome')id=m.id
        if(m.type==='state')state=m.state
      })
    })
    await p.goto(phone?url.replace('127.0.0.1','localhost')+(invite?'?spiel=jumpprix':''):url)
    if(phone){await p.fill('#nick',name);await p.tap('#saveName')}
    return p
  }
  host=await open()
  const h=host.frameLocator('iframe')
  const page=async index=>{
    const tab=h.locator('.room-tab[aria-controls="room-page-'+index+'"]')
    if(await tab.isVisible()&&!await h.locator('#room-page-'+index).isVisible())await tab.click()
  }
  if(process.argv[3]==='series'){
    await host.setViewportSize({width:1920,height:940})
    await host.click('#seriesMode')
    await host.click(card);await host.click(card)
    await host.click('#publishPlan')
    await host.click('[data-priority="0"]')
    await host.click('#seriesStart')
    await until(()=>state?.session&&state.players.length===1)
    await page(1)
    await h.locator('#contest').selectOption('missions')
    await h.locator('#targetCount').selectOption('1')
    await h.locator('#add').click()
    await until(()=>state.players.length===2&&state.total===1)
    await h.locator('select[aria-label^="Stärke "]:visible').first().selectOption({index:2})
    await until(()=>state.players[1].level===2)
    await readyAll(host)
    await h.locator('#start').click()
    await until(()=>state.phase==='finished',60000)
    assert.equal(state.players.find(p=>p.difficulty===2).points,1)
    await h.locator('#ranks').waitFor()
    for(let i=0;i<5;i++){
      await sleep(500)
      if(await h.locator('#nextAward').isVisible())await h.locator('#nextAward').click()
    }
    await host.locator('#seriesStart').waitFor({timeout:22000})
    await host.screenshot({path:output+'/session.png'})
    await host.click('#seriesStart')
    await until(()=>state.phase==='lobby'&&state.session)
    assert.deepEqual(errors,[])
    console.log('PASS session · bot earned Yoshi point · second game lobby')
    return
  }
  await host.click(card)
  await until(()=>state?.players.length===1)
  assert.equal(await h.locator('#track,#firstGoal').count(),0)
  await h.locator('#zone').waitFor()
  assert.equal(await h.locator('#zone option').count(),10)
  if(process.argv[3]==='effects'){
    await host.setViewportSize({width:1720,height:940})
    const setting=h.locator('[data-personal="remaster"]')
    await setting.selectOption('1')
    await h.locator('#weather').selectOption('rain')
    await h.locator('#daylight').selectOption('night')
    await until(()=>state.weather==='rain'&&state.daylight==='night')
    await host.screenshot({path:output+'/fx-lobby.png'})
    await readyAll(host)
    await h.locator('#start').click()
    await h.locator('#adventure[data-graphics=ultra].animated').waitFor()
    await h.locator('#travelRail [data-dest="21"]:enabled').waitFor({timeout:40000})
    await host.screenshot({path:output+'/fx-map.png'})
    await h.locator('[data-dest="21"]').click()
    await until(()=>state.players[0].map===0&&state.players[0].scene==='map')
    await sleep(400)
    await host.keyboard.press('Space',{delay:85})
    await until(()=>state.players[0].run?.id===21)
    await h.locator('#objective .challenge-icon').waitFor()
    await sleep(380)
    await host.screenshot({path:output+'/fx-night.png'})
    const inks=await h.locator('#board .flag-row.mine').evaluate(row=>[
      getComputedStyle(row).borderLeftColor,getComputedStyle(row.querySelector('strong')).color
    ])
    if(!state.players[0].profileColor||state.players[0].profileColor.toLowerCase()==='#ff5555'){
      assert.deepEqual(inks,['rgb(255, 85, 85)','rgb(255, 187, 187)'])
    }
    const duration=await h.locator('#snes').evaluate(async canvas=>{
      const start=performance.now(),frame=+canvas.dataset.frame
      let writes=0
      const observer=new MutationObserver(records=>{writes+=records.length})
      observer.observe(document.getElementById('boot'),{attributeFilter:['hidden']})
      for(let i=0;i<120;i++)await new Promise(requestAnimationFrame)
      observer.disconnect()
      return [Math.round(performance.now()-start),+canvas.dataset.frame-frame,writes]
    })
    assert.ok(duration[1]>0)
    assert.equal(duration[2],0,'no cache invalidation from an already hidden loading message')
    await host.click('#gameGraphics')
    await host.click('[data-preset=crt]')
    await host.click('#retroApply')
    await h.locator('[data-retro-surface]').waitFor()
    await sleep(500)
    await host.screenshot({path:output+'/fx-crt.png'})
    const spectator=await open(true,'Publikum')
    await spectator.click('[data-game=jumpprix] .watch')
    const watch=spectator.frameLocator('iframe')
    await watch.locator('#snes[data-engine=viewer]').waitFor()
    await watch.locator('#boot').waitFor({state:'hidden'})
    await watch.locator('#adventure[data-graphics=ultra]').waitFor()
    // Compare the actual display before the optional CRT. The running
    // competition clock in the upper HUD may be ahead on the local client.
    const sample=canvas=>new Promise(resolve=>{
      const samples={},ctx=canvas.getContext('2d')
      const observer=new MutationObserver(()=>{
        const pixels=new Uint32Array(ctx.getImageData(0,40,256,184).data.buffer)
        let hash=0
        for(let i=0;i<pixels.length;i++)hash=Math.imul(hash^pixels[i],16777619)
        samples[canvas.dataset.frame]=hash
      })
      observer.observe(canvas,{attributes:true,attributeFilter:['data-frame']})
      setTimeout(()=>{observer.disconnect();resolve(samples)},1650)
    })
    const [local,remote]=await Promise.all([h,watch].map(f=>f.locator('#snes').evaluate(sample)))
    const common=Object.keys(remote).filter(key=>key in local)
    const same=common.filter(key=>remote[key]===local[key])
    console.log('Live Ultra identical scene frames',same.length,'/',common.length)
    assert.ok(common.length>=10&&same.length>=common.length*.90)
    assert.ok(new Set(Object.values(remote)).size>5)
    await spectator.screenshot({path:output+'/fx-watch.png'})
    assert.equal(state.players.length,1)
    await spectator.close()
    assert.deepEqual(errors,[])
    console.log('PASS Ultra, weather, local personal settings, discipline icon and CRT. 120 RAF (ms, game frames, hidden writes)',duration)
    return
  }
  if(['domination','final','markers','retro'].includes(process.argv[3])){
    const full=process.argv[3]==='final'
    const markers=process.argv[3]==='markers'
    if(process.env.JP_ULTRA)await h.locator('[data-personal="remaster"]').selectOption('1')
    await host.setViewportSize({width:1920,height:940})
    if(full)await h.locator('#zone').selectOption('island')
    await page(1)
    const contest=full||markers&&!process.env.JP_YOSHI?'speed':'mixed'
    await h.locator('#contest').selectOption(contest)
    if(!full){
      await page(0)
      await h.locator('#zone').selectOption('island')
      await page(1)
      await h.locator('#areaCount').selectOption('2')
      await until(()=>state.areaCount===2)
      await page(0)
      await h.locator('#zone').selectOption('all')
      await page(1)
    }
    await h.locator('#minutes').selectOption('3')
    await until(()=>state.mode===contest&&state.minutes===3)
    await host.screenshot({path:output+'/dom-lobby.png'})
    await h.locator('#add').click()
    await until(()=>state.players.length===2)
    await h.locator('select[aria-label^="Stärke "]:visible').first().selectOption({index:2})
    await until(()=>state.players[1].level===2)
    await readyAll(host)
    if(process.argv[3]==='retro')await h.locator('body').evaluate(()=>{
      const compile=WebAssembly.compile
      const wait=new Promise(resolve=>{window.resumeJump=resolve})
      WebAssembly.compile=async bytes=>{
        WebAssembly.compile=compile
        await wait
        return compile(bytes)
      }
    })
    await h.locator('#start').click()
    if(process.argv[3]==='retro')await checkLoading(h)
    await until(()=>state.t>60,40000)
    await h.locator('#boot').waitFor({state:'hidden'})
    assert.equal(state.match.ids.length,full?5:70)
    for(const id of [3,8,20,63,69]){
      assert.equal(state.match.ids.includes(id),false)
      assert.equal(await h.locator('[data-dest="'+id+'"],[data-bonus="'+id+'"]').count(),0)
    }
    await h.locator('#travelRail [data-dest="42"]:enabled').waitFor()
    assert.ok(await h.locator('#brief #board').isVisible())
    await sleep(350)
    await host.screenshot({path:output+'/dom-map.png'})
    if(process.argv[3]==='retro'){
      const scene=h.locator('#scene')
      const capture=async name=>host.screenshot({path:output+'/whole-'+(process.env.RETRO_CPU?'cpu-':'')+name+'.png'})
      async function profile(name){
        await host.click('#gameGraphics')
        await host.click('[data-preset='+name+']')
        if(name==='original'){
          await h.locator('[data-retro-surface]').waitFor({state:'detached'})
        }else{
          await h.locator('#scene[data-retro-source='+name+'] + [data-profile='+name+']').waitFor()
        }
        await sleep(350)
        const preview=await host.locator('#retroPreview canvas').boundingBox()
        const source=await scene.boundingBox()
        assert.ok(Math.abs(preview.width/preview.height-source.width/source.height)<.02)
        await host.click('#retroApply')
        await sleep(400)
      }
      await profile('crt')
      if(process.env.RETRO_CPU)assert.equal(await h.locator('[data-retro-surface]').getAttribute('data-retro-surface'),'software')
      await capture('crt')
      assert.equal(await scene.evaluate(c=>{
        const a=c.getBoundingClientRect(),b=document.querySelector('#adventure').getBoundingClientRect()
        return a.width===b.width&&a.height===b.height&&a.x===b.x&&a.y===b.y
      }),true)
      await profile('green')
      await h.locator('#points').click()
      await h.locator('#scores').waitFor()
      await sleep(200)
      await capture('green')
      await h.locator('#scores button').first().click()
      await profile('tv')
      await capture('tv')
      await checkMapFade(h,42)
      await until(()=>state.players[0].x===152)
      await profile('original')
      assert.equal(await h.locator('#adventure').evaluate(el=>getComputedStyle(el).opacity),'1')
      await capture('original')
      assert.deepEqual(errors,[])
      console.log('PASS composite CRT, preview aspect, palette, scores, curved travel and original')
      return
    }
    if(!full&&!markers){
      for(const [width,height] of [[2552,1276],[1280,720]]){
        await host.setViewportSize({width,height})
        await h.locator('#brief').waitFor()
        await checkHeader(h)
        assert.ok(await h.locator('#screen').evaluate(async screen=>{
          await document.fonts.ready
          const nodes=screen.querySelectorAll('.wing,.wing>.rail,#destinations')
          return document.fonts.check('20px JumpPixel')&&[...nodes].every(n=>n.scrollWidth<=n.clientWidth+1)
        }))
        await host.screenshot({path:output+'/dom-map-'+width+'.png'})
      }
      await host.setViewportSize({width:1920,height:940})
      await checkMapFade(h,17)
      await until(()=>state.players[0].map===0&&state.players[0].action>=120&&state.players[0].action<186)
      await sleep(350)
      await host.screenshot({path:output+'/dom-swimming.png'})
      await host.keyboard.press('ArrowUp',{delay:80})
      await until(()=>state.players[0].scene==='map'&&state.players[0].y===88)
      await sleep(350)
      await host.screenshot({path:output+'/dom-bridge.png'})
    }
    await host.screenshot({path:output+'/dom-picker.png'})
    if(markers){
      const hero=()=>state.players[0]
      const go=async num=>{
        await h.locator('[data-dest="'+num+'"]:enabled').click()
        await until(()=>hero().scene==='map'&&hero().x===(num===41?56:152))
        await host.keyboard.press('Space',{delay:80})
        await until(()=>hero().run?.id===num)
      }
      await go(41)
      await host.keyboard.down('KeyE')
      await host.keyboard.down('ArrowRight')
      await until(()=>hero().stun>0)
      await host.keyboard.up('ArrowRight')
      await host.keyboard.up('KeyE')
      await host.screenshot({path:output+'/dom-stun.png'})
      await host.keyboard.press('Backspace')
      await until(()=>hero().scene==='map')
      await go(42)
      await host.keyboard.down('KeyE')
      await host.keyboard.down('ArrowRight')
      for(let i=0;i<105&&hero().run;i++){
        await host.keyboard.press('Space',{delay:650})
        await sleep(90)
      }
      await host.keyboard.up('ArrowRight');await host.keyboard.up('KeyE')
      await until(()=>state.match.sites[42].owner===id)
      await until(()=>hero().scene==='map',25000)
        if(process.env.JP_YOSHI){
          assert.equal(state.match.sites[42].rule,'ride')
          console.log('Island 2 captured',state.match.sites[42].best)
        }
        await until(()=>hero().scene==='map'&&hero().x===152&&hero().y===136)
        await sleep(900)
        const color=hero().profileColor||'#ff5555'
        const visible=await h.locator('#snes').evaluate((c,[x,y,color])=>{
          const pixels=c.getContext('2d').getImageData(x-11,y-11,22,20).data
          let n=0
          for(let i=0;i<pixels.length;i+=4){
            if((i/4%22<4||i/4%22>=18)&&((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2])===color)n++
          }
          return n
        },[152-hero().cx,136-hero().cy,parseInt(color.slice(1),16)])
        assert.ok(visible>=4,'player colour visible beside standing avatar: '+visible)
        console.log('PASS visible profile pixels beside avatar',visible)
      await h.locator('[data-dest="41"]:enabled').click()
      await until(()=>hero().scene==='map'&&hero().x===56)
      await host.setViewportSize({width:2552,height:1276})
      await sleep(600)
      await host.screenshot({path:output+'/dom-owned.png'})
      const box=await h.locator('#picture').boundingBox()
      const scale=box.width/256
      await host.screenshot({path:output+'/owned-ring.png',clip:{
        x:box.x+(152-hero().cx-48)*scale,y:box.y+(136-hero().cy-90)*scale,
        width:110*scale,height:116*scale}})
      const samples=await h.locator('#snes').evaluate((c,[x,y])=>{
        const pixel=(i,j)=>'#'+Array.from(c.getContext('2d').getImageData(x+i,y+j,1,1).data.slice(0,3),v=>v.toString(16).padStart(2,'0')).join('')
        return [pixel(-6,-1),pixel(5,-1),pixel(0,-6),pixel(0,3),
          pixel(-8,-1),pixel(-7,-1),pixel(0,4),pixel(0,5)]
      },[152-hero().cx,136-hero().cy])
      // In Ultra the glint rotates over a short arc of the ring. At least
      // three cardinal samples retain the original profile color.
      const base=color.toLowerCase(),ring=samples.slice(0,4)
      const glint=amount=>'#'+[255,255,239].map((target,i)=>{
        const src=parseInt(base.slice(1+i*2,3+i*2),16)
        return Math.floor(src+(target-src)*amount).toString(16).padStart(2,'0')
      }).join('')
      const palette=process.env.JP_ULTRA?[base,glint(.34),glint(.65)]:[base]
      assert.ok(ring.filter(c=>c===base).length>=3&&ring.every(c=>palette.includes(c)),ring.join(' '))
      assert.deepEqual(samples.slice(4),['#000000','#f7f7f7','#f7f7f7','#000000'])
      await until(()=>state.match.event?.kind==='final',120000)
      const target=state.match.event.targets[0]
      await host.screenshot({path:output+'/dom-events.png'})
      await h.locator('[data-bonus="'+target+'"]').click()
      await until(()=>hero().run?.id===target,20000)
      assert.deepEqual(errors,[])
      console.log('PASS stun, ownership ring in player color and one-click bonus',target)
      return
    }
    if(full){
      await h.locator('[data-dest="42"]').click()
      await until(()=>state.players[0].x===152)
      await until(()=>state.match.event?.kind==='final',130000)
      await host.screenshot({path:output+'/dom-rush.png'})
      console.log('Final Rush',state.match.event,state.players.map(p=>[p.level,p.points,p.scene]))
      await until(()=>state.phase==='finished',240000)
      await h.locator('#ranks').waitFor()
      await h.locator('#details').click()
      await host.screenshot({path:output+'/dom-results.png'})
      assert.ok(state.players.some(p=>p.captures>0&&p.extra>0))
      assert.deepEqual(errors,[])
      console.log('PASS three minutes',state.players.map(p=>[p.points,p.captures,p.awards]))
      return
    }
    await h.locator('[data-dest="62"]').click()
    await until(()=>state.players[0].map===2&&state.players[0].scene==='map')
    await sleep(600)
    await host.screenshot({path:output+'/dom-vanilla.png'})
    await host.keyboard.press('Space',{delay:80})
    await until(()=>state.players[0].scene==='level')
    assert.equal(state.players[0].run.id,62)
    await sleep(500)
    await checkOriginal(h)
    await host.screenshot({path:output+'/dom-level.png'})
    if(!markers){
      await host.setViewportSize({width:2552,height:1276})
      await checkHeader(h)
      await host.screenshot({path:output+'/dom-level-2552.png'})
      await host.setViewportSize({width:1920,height:940})
    }
    mobile=await open(true)
    const m=mobile.frameLocator('iframe')
    await until(()=>state.players.length===3&&state.players.find(p=>p.name==='Mika')?.scene==='map')
    await m.locator('#boot').waitFor({state:'hidden'})
    await sleep(350)
    await m.locator('#points').tap()
    assert.equal(await m.locator('#scores').isVisible(),false)
    await m.locator('#points').click()
    await m.locator('[data-dest="62"]').click()
    await until(()=>state.players.some(p=>p.name==='Mika'&&p.map===2&&p.scene==='map'))
    await sleep(650)
    await m.locator('#picture').click()
    await mobile.keyboard.press('Space',{delay:80})
    await until(()=>state.players.find(p=>p.name==='Mika')?.run?.id===62)
    await checkOriginal(m)
    await mobile.screenshot({path:output+'/dom-mobile.png'})
    await host.keyboard.press('Backspace')
    await until(()=>state.players[0].scene==='map'&&!state.players[0].run)
    assert.notEqual(state.match.sites[62].owner,id)
    await sleep(500)
    await host.screenshot({path:output+'/dom-pins.png'})
    assert.deepEqual(errors,[])
    console.log('PASS Jump Prix · 70 courses · fast travel · Vanilla Dome',state.players[1].personality,state.players[1].level)
    return
  }
  if(process.argv[3]==='crowd'){
    await host.setViewportSize({width:2552,height:1276})
    await h.locator('#fill').click()
    await until(()=>state.players.length===12)
    for(let i=0;i<11;i++){
      await h.locator('select[aria-label^="Stärke "]:visible').nth(i).selectOption({index:2})
      await until(()=>state.players[i+1].level===2)
    }
    await readyAll(host)
    await h.locator('#start').click()
    await until(()=>state.t>120&&state.players[0].scene==='map',30000)
    await h.locator('#boot').waitFor({state:'hidden'})
    await h.locator('#picture').click()
    await host.keyboard.press('ArrowRight',{delay:120})
    await until(()=>state.players[0].x===152)
    await until(()=>state.players.filter(p=>p.scene==='level').length>=8,30000)
    await host.screenshot({path:output+'/map-crowd.png'})
    await checkOriginal(h)
    const hero=state.players[0]
    assert.ok(await h.locator('#echoes').evaluate((c,[x,y])=>
      !c.getContext('2d').getImageData(x*3-18,y*3-30,36,39).data.some(n=>n),
      [hero.x-hero.cx,hero.y-hero.cy]))
    await host.keyboard.press('Space',{delay:80})
    await until(()=>state.players[0].scene==='level',20000)
    await sleep(350)
    await checkOriginal(h)
    await host.screenshot({path:output+'/crowd.png'})
    const stats=await h.locator('#snes').evaluate(async c=>{
      const start=performance.now(),frame=+c.dataset.frame
      let updates=0,prev=frame
      while(performance.now()-start<3000){
        await new Promise(requestAnimationFrame)
        if(+c.dataset.frame!==prev)updates++
        prev=+c.dataset.frame
      }
      const ctx=document.querySelector('#echoes').getContext('2d')
      return {rate:(prev-frame)*1000/(performance.now()-start),updates,
        clear:!ctx.getImageData(0,0,ctx.canvas.width,120).data.some(n=>n)}
    })
    assert.ok(stats.clear)
    assert.ok(stats.updates>0)
    assert.deepEqual(errors,[])
    console.log('PASS 11 bots',stats)
    return
  }
  if(zoneTest){
    await host.setViewportSize({width:1920,height:940})
    await h.locator('#zone').selectOption('vanilla')
    await until(()=>state.zone==='vanilla')
    for(let i=0;i<3;i++){
      await h.locator('#add').click()
      await until(()=>state.players.length===i+2)
      await h.locator('select[aria-label^="Stärke "]:visible').nth(i).selectOption({index:i})
      await until(()=>state.players[i+1].level===i)
    }
    assert.deepEqual(state.players.slice(1).map(p=>p.level),[0,1,2])
    await host.screenshot({path:output+'/zone-lobby.png'})
    await readyAll(host)
    await h.locator('#start').click()
    await until(()=>state.t>100,30000)
    await h.locator('#board').waitFor()
    await host.screenshot({path:output+'/zone-map.png'})
    assert.equal(state.players[0].map,2)
    await checkOriginal(h)
    await host.keyboard.press('Space',{delay:85})
    // Both human and bots have to start at Vanilla Dome 1.
    await until(()=>state.players.length===4&&state.players[0].scene==='level'&&state.players[0].level===62,16000)
    await sleep(900)
    await checkOriginal(h)
    await host.screenshot({path:output+'/zone-level.png'})
    await host.click('#gameKeys')
    await host.locator('[data-layout="jumpprixWorld"]').click()
    await host.locator('#keyRows [data-action=spin]').waitFor()
    await host.click('#keyDone')
    await host.click('#gameGraphics')
    const zoom=host.locator('#retroZoom')
    const before=(await zoom.boundingBox()).width
    await zoom.click()
    assert.ok((await zoom.boundingBox()).width>before)
    await host.locator('[data-preset=green]').click()
    await sleep(250)
    await host.screenshot({path:output+'/zone-zoom.png'})
    await host.keyboard.press('Escape')
    await host.locator('#retroCancel').click()
    await checkOriginal(h)
    await sleep(500)
    await host.screenshot({path:output+'/zone-ui.png'})
    assert.deepEqual(errors,[])
    console.log('PASS Vanilla Dome, three bots, original format, preview and side panels')
    return
  }
  {
    for(const [name,skin] of [['Rosalina',7],['Vivian',9],['Birdo',10],['Peach',2],['Daisy',11],['Toad',4],['Wario',5],['Yoshi',3],['Kirby',12],['Captain Toad',13],['Toadsworth',14],['Waluigi',15],['Tails',16],['Sonic',17],['Wario Classic',18]]){
      await h.locator('#cast button[title="'+name+'"]').click()
      await until(()=>state.players.find(p=>p.id===id).skin===skin)
    }
    if(!replay){
      await h.locator('#cast button[title="Sonic"]').click()
      await until(()=>state.players.find(p=>p.id===id).skin===17)
    }
  }
  await page(1)
  await h.locator('#contest').selectOption('missions')
  if(replay){
    await h.locator('#targetCount').selectOption('1')
    await until(()=>state.total===1)
    await readyAll(host)
    await h.locator('#start').click()
    await until(()=>state.phase==='finished'||state.t>1490,52000)
    assert.equal(state.phase,'finished',JSON.stringify(state.players))
    assert.equal(state.players[0].points,1)
    await h.locator('#again').waitFor()
    await h.locator('#ranks').getByText('Host',{exact:true}).first().waitFor()
    await host.screenshot({path:output+'/win.png'})
    await h.locator('#details').click()
    await h.locator('#statTable').getByText('Yoshi finden').waitFor()
    assert.deepEqual(errors,[])
    if(wasmWin)assert.equal(frames,1)
    console.log('PASS Yoshi · one goal · podium',state.t,frames)
    return
  }
  await h.locator('#targetCount').selectOption('3')
  await until(()=>state.total===3)
  await host.screenshot({path:output+'/lobby.png'})
  await readyAll(host)
  await h.locator('#start').click()
  await until(()=>state.phase==='world'&&state.t>20,30000)
  assert.equal(frames,1)
  await h.locator('#boot').waitFor({state:'hidden'})
  const start=performance.now(),t=state.t
  mobile=await open(true)
  await mobile.waitForURL(/spiel=jumpprix/)
  await until(()=>state.players.length===2&&state.players.every(p=>p.scene==='map'))
  const m=mobile.frameLocator('iframe')
  await m.locator('#boot').waitFor({state:'hidden'})
  const player=()=>state.players.find(p=>p.id===id)
  const guest=()=>state.players.find(p=>p.id!==id)
  const ghost=()=>m.locator('#echoes').evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x))
  await sleep(350)
  assert.equal(await m.locator('#snes').getAttribute('data-engine'),'wasm')
  // The host's Sonic sprite is composited into the game plane. Labels
  // on the separate canvas may be suppressed when both players overlap.
  const blue=await m.locator('#snes').evaluate((c,[x,y])=>{
    const pixels=c.getContext('2d').getImageData(x-8,y-22,16,22).data
    let count=0
    for(let i=0;i<pixels.length;i+=4)if(pixels[i+2]>pixels[i]+60&&pixels[i+2]>pixels[i+1]+24)count++
    return count
  },[player().x-player().cx+17,player().y-player().cy+8])
  assert.ok(blue>6,'visible map guest '+blue)
  console.log('fps',Math.round((state.t-t)*1000/(performance.now()-start)),frames)
  await mobile.screenshot({path:output+'/handy.png'})
  await host.screenshot({path:output+'/karte.png'})
  await checkOriginal(m)
  await m.locator('#picture').click()
  await mobile.keyboard.press('ArrowRight',{delay:80})
  await until(()=>guest().x===152)
  assert.equal(player().x,104)
  await sleep(240)
  await mobile.keyboard.press('Space',{delay:80})
  await until(()=>guest().scene==='level')
  assert.equal(player().scene,'map')
  await sleep(200)
  assert.deepEqual([guest().mapX,guest().mapY],[152,136])
  await h.locator('#board .location').filter({hasText:'Yoshi’s Island 2'}).waitFor({state:'attached'})
  await h.locator('#echoes').evaluate((c,[x,y])=>{
    const data=c.getContext('2d').getImageData(x*3-9,y*3-12,18,18).data
    if(!data.some((n,i)=>i%4===3&&n))throw Error('Missing course marker')
  },[guest().mapX-player().cx,guest().mapY-player().cy])
  await host.screenshot({path:output+'/map-guests.png'})
  assert.equal(await ghost(),false)
  const spectator=await open(true,'Publikum')
  await spectator.addInitScript(()=>{window.DecompressionStream=undefined})
  await spectator.click('[data-game=jumpprix] .watch')
  const w=spectator.frameLocator('iframe')
  await w.locator('#points').waitFor()
  await w.locator('#boot').waitFor({state:'hidden'})
  assert.equal(await w.locator('#pad').isVisible(),false)
  await w.locator('#points').click()
  assert.equal(await w.locator('#jpTiming').isVisible(),false)
  await w.locator('#scores button[aria-label="Schließen"]').focus()
  await spectator.keyboard.press('Tab')
  assert.ok(await w.locator('#scores button[data-seat]:focus').count())
  await w.locator('#scores section button').filter({hasText:'Mika'}).click()
  await w.locator('#objective small').filter({hasText:'Mika'}).waitFor()
  await w.locator('#adventure.inLevel[data-graphics=ultra]').waitFor()
  assert.equal(await w.locator('#snes').evaluate(()=>typeof DecompressionStream),'undefined')
  const seq=await w.locator('#snes').getAttribute('data-frame')
  await sleep(250)
  assert.ok(+await w.locator('#snes').getAttribute('data-frame')>+seq)
  console.log('PASS raw Ultra stream and focus switch from map to level')
  assert.equal(state.players.length,2)
  await spectator.close()
  await h.locator('#picture').click()
  await host.keyboard.press('ArrowRight')
  await until(()=>player().x===152)
  await sleep(280)
  await host.keyboard.press('Space')
  await until(()=>player().scene==='level')
  await sleep(600)
  await checkOriginal(h)
  await host.keyboard.down('ArrowRight')
  await until(()=>player().x>65)
  await host.keyboard.up('ArrowRight')
  await sleep(300)
  await host.screenshot({path:output+'/level.png'})
  await checkOriginal(m)
  await mobile.screenshot({path:output+'/handy-level.png'})
  assert.ok(await ghost())
  assert.equal(guest().x,16)
  await m.locator('#worldSound').click()
  assert.equal(await m.locator('#worldSound').getAttribute('aria-pressed'),'false')
  await m.locator('#worldSound').click()
  await mobile.setViewportSize({width:390,height:844})
  await sleep(250)
  await checkOriginal(m)
  await mobile.screenshot({path:output+'/portrait.png'})
  await mobile.setViewportSize({width:844,height:390})
  await checkOriginal(m)
  assert.equal(await m.locator('#snes').evaluate(()=>localStorage.getItem('jumpprix.wide')),'1')
  await m.locator('#points').click()
  await m.locator('#scores').waitFor()
  await m.locator('#jpTiming summary').click()
  await m.locator('#jpTiming input').check()
  await m.locator('#jpTiming output').filter({hasText:'Bestätigung'}).waitFor()
  await m.locator('#jpTiming input').uncheck()
  assert.equal(await m.locator('#jpTiming output').innerText(),'')
  await mobile.goto('about:blank')
  await until(()=>guest().online===false)
  await mobile.goBack()
  await until(()=>guest().online&&guest().scene==='level')
  await m.locator('#boot').waitFor({state:'hidden'})
  await checkOriginal(m)
  assert.equal(guest().x,16)
  assert.equal(frames,1)
  console.log('PASS Jump Prix','WASM',state.t,'ticks',frames,'binary packets')
  assert.deepEqual(errors,[])
}
run().catch(async e=>{
  console.error(String(e).slice(0,1400))
  await host?.screenshot({path:output+'/error.png'}).catch(()=>{})
  await mobile?.screenshot({path:output+'/mobile-error.png'}).catch(()=>{})
  process.exitCode=1
}).finally(async()=>{await browser?.close();server.kill()})
