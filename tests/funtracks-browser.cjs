const assert=require('node:assert/strict')
const path=require('node:path')
const {spawn}=require('node:child_process')
const {chromium}=require('playwright')
const readyAll=require('./ready-all.cjs')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
  {cwd:path.resolve(__dirname,'..'),windowsHide:true})
const errors=[]
let browser
server.stderr.on('data',d=>errors.push(String(d)))
const address=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),30000)
  server.on('error',reject)
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
async function run(){
  const url=await address
  browser=await chromium.launch({channel:'chrome',headless:true})
  async function enter(name,watch=false){
    const page=await browser.newPage({viewport:{width:name?1024:1440,height:850}})
    page.setDefaultTimeout(15000)
    page.on('pageerror',e=>errors.push(e.stack))
    page.on('console',m=>{if(/(WebGPU|GPUValidation|shader|pipeline)/i.test(m.text()))console.log(m.text().slice(0,450))})
    page.on('response',r=>{if(r.status()>=400&&r.url().includes('/funtracks/'))errors.push(r.url())})
    page.on('dialog',d=>d.accept())
    await require('./room-audio.cjs').instrument(page)
    await page.addInitScript(()=>{
      const connect=AudioNode.prototype.connect,channels={motors:[]}
      AudioNode.prototype.connect=function(node,...args){
        if(this instanceof AudioBufferSourceNode&&this.loop&&!this.lcEffect&&node instanceof GainNode){
          const meter=this.context.createAnalyser()
          connect.call(node,meter)
          const channel={meter,source:this,node}
          if(this.buffer.duration>30)channels.score=channel
          else channels.motors.push(channel)
        }
        return connect.call(this,node,...args)
      }
      window.raceAudioCheck=async()=>{
        const pcm=new Float32Array(2048),out={music:0,engine:0,misses:0}
        const level=ch=>{
          if(!ch)return 0
          ch.meter.getFloatTimeDomainData(pcm)
          return Math.sqrt(pcm.reduce((s,v)=>s+v*v,0)/pcm.length)
        }
        const pair=channels.motors.slice(-2)
        const rates=new Set()
        for(let i=0;i<110;i++){
          const m=level(channels.score),engine=Math.max(0,...pair.map(level))
          rates.add(pair.map(c=>c.source.playbackRate.value.toFixed(2)).join('/'))
          if(engine<.0002)out.misses++
          out.music=Math.max(out.music,m)
          out.engine=Math.max(out.engine,engine)
          await new Promise(resolve=>setTimeout(resolve,24))
        }
        return {...out,loop:pair.length===2&&pair.every(c=>c.source.loop),rates:rates.size,
          stable:pair[1]===channels.motors.at(-1),running:channels.score?.source.context.state==='running'}
      }
      window.WebSocket=class extends WebSocket{
        constructor(...args){
          super(...args)
          if(new URL(this.url).pathname!=='/socket/funtracks')return
          window.socket=this
          this.addEventListener('message',e=>{
            if(typeof e.data!=='string')return
            const m=JSON.parse(e.data)
            if(m.type==='state')window.raceState=m.state
          })
        }
      }
    })
    await page.goto(name?url.replace('127.0.0.1','localhost'):url)
    if(!name)await page.click('#profile')
    await page.fill('#nick',name||'Robin')
    await page.locator('#guestColor').evaluate((el,color)=>el.value=color,name?'#ff5367':'#28c5ff')
    await page.click('#saveName')
    if(name==='Mika')await page.locator('button.language:visible').first().click()
    // Previous profiles used 0 for Turbo Rally, 1 for Ignition and 2 for Retro Mix.
    if(!watch){
      await page.waitForFunction(n=>window.PARTY?.name===n&&window.PARTY.preferenceProfile,name||'Robin')
      await page.evaluate(graphicsSet=>{
        const profile=window.PARTY.preferenceProfile
        localStorage.setItem('lancade.personal.v1.funtracks.'+profile,JSON.stringify({values:{graphicsSet,speed:false}}))
      },name?1:2)
    }
    await page.locator('[data-game=funtracks]').locator(watch?'.watch:visible,.enter[data-watch]':'.enter').click()
    await page.waitForSelector('#game iframe')
    const frame=page.frames().find(f=>f.url().includes('/funtracks/'))||page.frames()[1]
    await frame.waitForSelector(watch?'#race':'#readyToggle')
    return {page,frame}
  }
  const {page:host,frame:h}=await enter()
  const {page:guest,frame:g}=await enter('Mika')
  await h.waitForFunction(()=>window.raceState?.players.length===2)
  await h.selectOption('#teamMode','pairs')
  await g.waitForFunction(()=>window.raceState.teamMode==='pairs'&&raceState.players.length===4)
  for(const key of ['raceMode','teamMode','lapCount'])assert(await g.isDisabled('#'+key))
  assert.deepEqual(await h.locator('#lapCount option').allTextContents(),['1','3','5'])
  assert.equal(await h.inputValue('#lapCount'),'3')
  for(const [mode,laps] of [['cup',1],['last',5],['solo',3]]){
    await h.selectOption('#raceMode',mode)
    await h.selectOption('#lapCount',String(laps))
    await g.waitForFunction(([m,n])=>raceState.raceMode===m&&raceState.lapCount===n&&raceState.teamMode==='pairs',[mode,laps])
    for(const f of [h,g]){
      assert.equal(await f.isHidden('#track'),mode==='cup')
      assert.equal(await f.isHidden('label[for=track]'),mode==='cup')
    }
  }
  assert.equal(await g.locator('.seat select.team').count(),0)
  const partner=await g.evaluate(()=>raceState.players[1].id)
  await h.locator('.seat select.room-skill').first().selectOption('0')
  await g.waitForFunction(()=>raceState.players[2].bot===0)
  await h.locator('.seat .room-seat-toggle').first().click()
  await h.locator('.seat select.team').first().selectOption(partner)
  await g.waitForFunction(()=>raceState.players[0].team===raceState.players[1].team)
  assert.deepEqual(await g.evaluate(()=>raceState.players.slice(2).map(p=>p.bot)),[0,1])
  if(process.env.LC_FT_SHOTS)await host.screenshot({path:'out/funtracks/team-grid.png'})
  await h.selectOption('#teamMode','solo')
  await g.waitForFunction(()=>raceState.players.length===2)
  await h.selectOption('#track','2')
  await g.waitForFunction(()=>window.raceState.track===2)
  assert(await g.isDisabled('#track'))
  await g.locator('.room-player-title').filter({hasText:/Your settings/i}).waitFor()
  await g.locator('label[for=car]').filter({hasText:'Vehicle'}).waitFor()
  await h.waitForFunction(()=>document.querySelector('#preview').naturalWidth===640)
  for(const key of ['daylight','mirror','weather'])assert(await g.isDisabled('#'+key))
  for(const key of ['cascades','objectBlur'])assert(await h.isChecked('[data-personal="'+key+'"]'))
  assert.deepEqual(await h.locator('[data-personal=graphicsSet] option').allTextContents(),['Retro Mix','Ignition'])
  assert.equal(await h.locator('[data-personal=graphicsSet]').inputValue(),'0')
  await h.waitForFunction(()=>document.querySelector('.race-cover b').textContent==='Retro Mix'&&document.querySelector('.race-cover img').src.endsWith('/cover/0')&&document.querySelector('.race-cover img').naturalWidth===960&&document.querySelector('.race-cover img').naturalHeight===494&&document.querySelector('#preview').src.endsWith('/retro/2')&&document.querySelector('#preview').naturalWidth===640)
  assert.equal(await g.locator('[data-personal=graphicsSet]').inputValue(),'1')
  for(const f of [h,g])assert.equal(await f.isChecked('[data-personal=speed]'),false,f===h?'host preference':'guest preference')
  await h.selectOption('[data-personal=graphicsSet]','1')
  await h.waitForFunction(()=>document.querySelector('#preview').src.endsWith('/ignition/2'))
  await h.click('.personal-reset')
  await h.waitForFunction(()=>document.querySelector('#preview').src.endsWith('/retro/2'))
  assert.equal(await g.isChecked('[data-personal=speed]'),false)
  assert.equal(await h.isChecked('[data-personal=speed]'),true)
  await g.selectOption('[data-personal=graphicsSet]','0')
  await g.waitForFunction(()=>document.querySelector('#preview').src.endsWith('/retro/2'))
  await g.selectOption('[data-personal=graphicsSet]','1')
  await g.waitForFunction(()=>document.querySelector('.race-cover b').textContent==='Ignition'&&document.querySelector('.race-cover img').src.endsWith('/cover/1')&&document.querySelector('.race-cover img').naturalHeight===494&&document.querySelector('.race-cover img').naturalWidth===960&&document.querySelector('#preview').src.endsWith('/ignition/2'))
  assert.equal(await h.locator('.race-cover b').textContent(),'Retro Mix')
  assert.equal(await h.locator('[data-personal=graphicsSet]').inputValue(),'0')
  if(process.env.LC_FT_SHOTS)for(const [f,label] of [[g,'Ignition'],[h,'Retro-Mix']])
    await f.locator('.race-cover').screenshot({path:'out/funtracks/title-'+label+'.png'})
  if(process.env.LC_FT_PREVIEW_ONLY){
    assert.deepEqual(errors,[])
    console.log('PASS race format, teams, lap count, graphics pack previews')
    return
  }
  assert.equal(await h.locator('[data-personal=widescreen]').count(),0)
  for(let i=0;i<11;i++){
    await h.selectOption('#car',String(i))
    await h.waitForFunction(i=>{
      const img=document.querySelector('#vehicle')
      return img.dataset.model===String(i)&&img.complete&&img.naturalWidth===480&&img.naturalHeight===520&&document.querySelectorAll('#specs dd').length===3
    },i)
    assert.equal(await h.locator('#paintedCar').getAttribute('data-color'),'#28c5ff')
    if(process.env.LC_FT_SHOTS)await h.locator('#paintedCar').screenshot({path:'out/funtracks/paint-'+i+'.png'})
  }
  const voices=await h.evaluate(async()=>{
    const {decodeVoice,decodeEffect}=await import('./audio.js')
    const ctx=new OfflineAudioContext(1,1,48000)
    const peaks=[]
    for(const [first,last] of [[0,4],[16,20],[32,41],[48,69],[80,93],[96,104],[112,119],[128,135],[144,151],[160,168],[176,184]]){
      for(let id=first;id<=last;id++){
        if(id===85||id===183)continue
        const data=await (await fetch('/funtracks/fx/'+id)).arrayBuffer()
        const {clip}=await decodeEffect(ctx,data)
        if(!clip.getChannelData(0).some(x=>Math.abs(x)>.0001))throw Error('Silent race sample '+id)
      }
    }
    for(let i=0;i<11;i++){
      const data=await (await fetch('/funtracks/engine/'+i)).arrayBuffer()
      const split=804+new DataView(data).getUint32(0,true)
      for(const chunk of [data.slice(804,split),data.slice(split)]){
        const {cycle}=await decodeVoice(ctx,chunk)
        peaks.push(cycle.getChannelData(0).reduce((p,x)=>Math.max(p,Math.abs(x)),0))
      }
    }
    return peaks
  })
  assert(voices.length===22&&voices.every(v=>v>.001&&v<1.5))
  console.log('PASS 105 race samples and 22 engine loops')
  await h.selectOption('#car','4')
  await h.waitForFunction(()=>document.querySelector('#vehicle').alt==='Mustang'&&document.querySelector('#vehicle').complete)
  assert((await h.locator('#specs').textContent()).includes('120 km/h'))
  if(process.env.LC_FT_SHOTS)await host.screenshot({path:'out/funtracks/garage.png'})
  await h.selectOption('#daylight','night')
  await h.check('#weather')
  await h.check('#mirror')
  await g.waitForFunction(()=>raceState.mirror&&raceState.weather&&raceState.daylight==='night')
  await g.waitForSelector('#previewWeather:visible')
  await h.selectOption('#track','5')
  await g.waitForFunction(()=>raceState.track===5&&!raceState.weather&&!raceState.mirror&&raceState.daylight==='original')
  await g.waitForSelector('#previewWeather',{state:'hidden'})
  await h.selectOption('#track','2')
  await g.waitForFunction(()=>raceState.track===2&&raceState.mirror&&raceState.weather&&raceState.daylight==='night')
  await h.uncheck('#obstacles')
  await g.waitForFunction(()=>!window.raceState.obstacles)
  await g.selectOption('#car','4')
  await h.waitForFunction(()=>window.raceState.players.every(p=>p.model===4))
  assert.equal(await g.locator('#paintedCar').getAttribute('data-color'),'#ff5367')
  await h.click('[data-bot-action=fill]')
  await h.waitForFunction(()=>window.raceState.players.length===12)
  await h.locator('select.room-skill').first().selectOption('2')
  await g.waitForFunction(()=>window.raceState.players[2].bot===2&&window.raceState.players[3].bot===1)
  await h.click('#clearBots')
  await h.waitForFunction(()=>window.raceState.players.length===2)
  await require('./room-audio.cjs').check(h,'funtracks',h.locator('.room-tabs .room-sound'))
  if(process.env.LC_FT_SHOTS)await host.screenshot({path:'out/funtracks/lobby.png'})
  await readyAll(host,guest)
  await h.click('.lc-start:enabled')
  await h.waitForFunction(()=>window.raceState.phase==='running')
  const {frame:v}=await enter('Toni',true)
  await h.locator('#race').click()
  const check=h.evaluate(()=>window.raceAudioCheck())
  await host.keyboard.down('w')
  await h.waitForFunction(()=>window.raceState.players[0].speed>25)
  await host.keyboard.up('w')
  for(const f of [h,g,v])await f.waitForFunction(()=>Number(document.querySelector('#race').dataset.draws)>4)
  for(const f of [h,g,v]){
    await f.waitForSelector('#minimap:not([hidden])')
    assert.equal(await f.locator('#tower div').count(),2)
    assert(await f.evaluate(()=>document.querySelector('#minimap').getContext('2d').getImageData(0,0,480,360).data.some(Boolean)))
  }
  await h.waitForFunction(()=>document.querySelector('#race').height===Math.round(1280*(innerHeight-46)/innerWidth))
  await host.setViewportSize({width:980,height:850})
  await h.waitForFunction(()=>document.querySelector('#race').height===800)
  await host.setViewportSize({width:1440,height:850})
  await h.waitForFunction(()=>document.querySelector('#race').height<800)
  assert.equal(await g.locator('#race').evaluate(c=>c.height),800)
  assert(await h.isVisible('#tower'))
  assert(await v.isHidden('#retire'))
  assert(await h.isHidden('#director'))
  await v.waitForSelector('#tv:not([hidden])')
  assert.equal(await v.locator('#tower div').count(),2)
  assert(await h.isHidden('#tvToggle'))
  await v.click('#tvToggle')
  assert(await v.isHidden('#tv'))
  await v.click('#tvToggle')
  const camera=await v.evaluate(()=>document.querySelector('#race').dataset.camera)
  const other=camera==='1'?'0':'1'
  await v.evaluate(()=>{
    const ctx=document.querySelector('#labels').getContext('2d')
    const fill=ctx.fillRect.bind(ctx)
    window.fadeFrames=[]
    ctx.fillRect=(...args)=>{
      window.fadeFrames.push(ctx.globalAlpha)
      fill(...args)
    }
  })
  await v.selectOption('#follow',other)
  await v.waitForFunction(slot=>document.querySelector('#race').dataset.camera===slot,other)
  await v.waitForFunction(()=>fadeFrames.includes(1)&&fadeFrames.at(-1)<.5)
  assert(await v.evaluate(()=>fadeFrames.slice(0,fadeFrames.indexOf(1)).some(a=>a>0&&a<1)))
  await v.selectOption('#follow','auto')
  if(process.env.LC_FT_SHOTS)await host.screenshot({path:'out/funtracks/race.png'})
  const signal=await check
  console.log('Audio measurement',JSON.stringify(signal))
  assert(signal.loop&&signal.stable&&signal.running&&signal.rates>2&&signal.music>.001&&signal.engine>.001&&signal.misses===0)
  for(const f of [h,g,v])assert(await f.evaluate(()=>{
    const canvas=document.querySelector('#race')
    return canvas.dataset.paint==='#28c5ff,#ff5367'&&canvas.style.transform==='scaleX(-1)'&&canvas.dataset.night==='1'&&canvas.dataset.weather==='1'
  }))
  await g.evaluate(()=>window.socket.close())
  await g.waitForFunction(()=>window.socket.readyState===1&&window.raceState.players[1].online)
  await g.click('#retire')
  await h.waitForFunction(()=>window.raceState.players[1].dnf)
  for(const f of [v,g])await f.waitForFunction(()=>!document.querySelector('#director').hidden&&document.querySelector('#race').dataset.camera==='0')
  await h.click('#retire')
  await h.click('#skipReport')
  for(const f of [h,g,v]){
    await f.waitForSelector('#details')
    await f.click('#details')
    await f.waitForSelector('#statistics[open]')
    assert.equal(await f.locator('#statistics tbody tr').count(),2)
    await f.click('#statistics button')
  }
  assert(await v.isHidden('#again'))
  assert(await g.isHidden('#again'))
  await h.waitForSelector('#again:disabled')
  // Render the live server's scoring format in an isolated spectator view,
  // without passing fabricated race data to the server or dashboard.
  const {scoreRace}=await import('../app/games/funtracks/results.mjs')
  const players=Array.from({length:6},(_,slot)=>({id:'sim'+slot,slot,team:1+slot%3,
    name:'Pilot '+(slot+1),model:slot,finish:60000+slot*800,laps:3,peak:120+slot,
    firstRank:6-slot,splits:[21100+slot*320,41500+slot*375]}))
  const {awards,boards}=scoreRace(players)
  await v.evaluate(({players,awards,boards})=>{
    const report={round:1000,duration:0,elapsed:100,step:1,unlock:0,awards}
    const state={...raceState,teamMode:'pairs',round:1000,players,boards,report}
    window.displayStage=step=>{
      report.step=step
      window.socket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({type:'state',state})}))
    }
    displayStage(1)
  },{players,awards,boards})
  assert.equal(await v.locator('.lc-medal').count(),1)
  assert.equal(await v.locator('.rankLine.earned').count(),1)
  await v.evaluate(step=>displayStage(step),awards.length+1)
  assert.equal(await v.locator('.lc-medal').count(),awards.length)
  assert.equal(await v.locator('.rankLine.first').count(),2)
  assert(await v.isHidden('#again'))
  if(process.env.LC_FT_SHOTS)await v.page().screenshot({path:'out/funtracks/team-report.png'})
  assert(await v.isHidden('#challenge'))
  await h.selectOption('#challenge',partner)
  await g.waitForFunction(()=>raceState.players[0].challenge===raceState.players[1].id)
  await g.selectOption('#challenge',await g.evaluate(()=>raceState.players[0].id))
  await h.waitForFunction(()=>raceState.players[1].challenge===raceState.players[0].id)
  await readyAll(host,guest)
  await h.click('#again:enabled')
  await g.waitForFunction(()=>raceState.round===2&&raceState.players[0].rival===raceState.players[1].id&&raceState.phase==='countdown'&&raceState.track===2&&raceState.mirror&&raceState.weather)
  await g.click('#retire')
  await h.click('#retire')
  await h.click('#skipReport')
  await h.click('#reportBack')
  await g.waitForSelector('#readyToggle[aria-pressed=false]')
  await h.waitForSelector('#readyToggle[aria-pressed=false]')
  await h.selectOption('#raceMode','last')
  await h.selectOption('#daylight','cycle')
  await g.waitForFunction(()=>raceState.raceMode==='last'&&raceState.daylight==='cycle')
  await h.click('[data-bot-action=fill]')
  await h.waitForFunction(()=>raceState.players.length===12)
  await readyAll(host,guest)
  await h.click('.lc-start:enabled')
  await h.waitForFunction(()=>raceState.phase==='running'&&raceState.elapsed>1900)
  await h.click('#retire')
  await h.waitForSelector('#tv:not([hidden])')
  await h.waitForFunction(()=>+document.getElementById('race').dataset.trails>0)
  assert.equal(await h.locator('#tower div').count(),12)
  await h.waitForFunction(()=>raceState.elapsed>6000&&raceState.players.some(p=>p.dirt>0))
  assert.ok(await h.evaluate(()=>raceState.progress>0&&raceState.progress<.3))
  if(process.env.LC_FT_SHOTS)await host.screenshot({path:'out/funtracks/tv.png'})
  await h.waitForFunction(()=>raceState.players.some(p=>p.outAt),null,{timeout:28000})
  const eliminated=await h.evaluate(()=>raceState.players.find(p=>p.outAt))
  assert.ok(eliminated.outAt>=20000&&eliminated.outAt<20030)
  if(await g.isVisible('#retire'))await g.click('#retire')
  await h.waitForSelector('#skipReport',{timeout:110000})
  await h.click('#skipReport')
  await h.click('#reportBack')
  await h.click('#clearBots')
  await h.selectOption('#raceMode','cup')
  await g.waitForFunction(()=>raceState.raceMode==='cup'&&raceState.players.length===2)
  await readyAll(host,guest)
  await h.click('.lc-start:enabled')
  await Promise.all([h.click('#retire'),g.click('#retire')])
  await g.waitForSelector('#interval:not([hidden])')
  assert.equal(await g.locator('#cupTable div').count(),2)
  await h.waitForFunction(()=>document.getElementById('nextPhoto').naturalWidth===640)
  if(process.env.LC_FT_SHOTS)await host.screenshot({path:'out/funtracks/cup-break.png'})
  await g.evaluate(()=>window.socket.close())
  await g.waitForFunction(()=>window.socket.readyState===1&&raceState.interval&&raceState.players[1].online)
  for(let stage=1;stage<8;stage++){
    await g.waitForFunction(i=>raceState.stage===i&&raceState.phase==='countdown'&&raceState.track===(2+i)%8,stage)
    await Promise.all([h.click('#retire'),g.click('#retire')])
  }
  await h.click('#skipReport')
  await h.click('#details')
  assert.equal(await h.locator('#statistics tbody tr').count(),2)
  assert.equal(await h.locator('#statistics tbody tr').first().locator('td').count(),11)
  await h.click('#statistics button')
  await h.click('#reportBack')
  await h.selectOption('#raceMode','solo')
  await h.selectOption('#teamMode','pairs')
  await g.waitForFunction(()=>raceState.players.length===4)
  await readyAll(host,guest)
  await h.click('.lc-start:enabled')
  await g.waitForFunction(()=>window.raceState.round===12&&window.raceState.phase==='countdown'&&raceState.players.every(p=>p.team))
  await g.click('#retire')
  await h.click('#retire')
  await h.waitForSelector('#results:not([hidden])')
  await host.click('#back')
  if(await host.locator('#confirm').isVisible())await host.click('#accept')
  await host.locator('[data-game=funtracks] .end').click()
  await host.click('#accept')
  await guest.locator('#stage').waitFor({state:'hidden'})
  await host.click('#seriesMode')
  for(const game of ['funtracks','galopp'])await host.locator('[data-game='+game+'] .enter').click()
  await host.click('#publishPlan')
  for(const page of [host,guest])await page.click('[data-priority="0"]')
  await host.locator('#series .rankRow:not(.waiting)').nth(1).waitFor()
  await host.click('#seriesStart')
  await host.locator('#accept').filter({hasText:'Jetzt starten'}).click()
  const a=host.frameLocator('#game iframe'),b=guest.frameLocator('#game iframe')
  await a.locator('#readyCount').filter({hasText:'0 / 2'}).waitFor()
  await readyAll(host,guest)
  await a.locator('.lc-start:enabled').click()
  await b.locator('#retire').click()
  await a.locator('#retire').click()
  await a.locator('.lc-show').waitFor()
  assert(await a.locator('#skipReport').isHidden())
  await host.locator('#seriesStart').waitFor({timeout:22000})
  assert.deepEqual(await host.locator('#series .totalScore').allTextContents(),['0','0'])
  assert.deepEqual(errors,[])
  console.log('PASS Turbo Rally · drivers, spectator, bots, audio, live frames, reconnect, DNF, ceremony, statistics, fresh lobby and party progression')
}
run().catch(e=>{console.error(e,errors);process.exitCode=1}).finally(async()=>{
  await browser?.close()
  server.kill()
})
