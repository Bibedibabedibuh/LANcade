// Start the real server, with independent cookies, WebSockets and GPU contexts.
// Pass an EXE as argument 1 and a driver count as argument 2.
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const path=require('node:path')
const assert=require('node:assert/strict')
const readyAll=require('./ready-all.cjs')
const count=Number(process.argv[3]||6)
const exe=process.argv[2]&&process.argv[2]!=='dev'&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const errors=[]
let browser
server.stderr.on('data',d=>errors.push(String(d)))
const address=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Start timeout')),30000)
  server.on('error',reject)
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
async function run(){
  const url=await address
  browser=await chromium.launch({channel:'chrome',headless:true})
  const pages=[],frames=[]
  async function enter(i){
    const page=await browser.newPage({viewport:{width:1366,height:900}})
    pages[i]=page
    page.setDefaultTimeout(25000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(/validation error|invalid shader|Turbo Rally GPU/i.test(m.text()))errors.push(m.text())})
    page.on('dialog',d=>d.accept())
    await page.addInitScript(fallback=>{
      if(fallback)Object.defineProperty(navigator,'gpu',{value:undefined})
      const connect=AudioNode.prototype.connect
      AudioNode.prototype.connect=function(node,...args){
        if(this instanceof AudioBufferSourceNode&&!this.loop&&node instanceof GainNode){
          const meter=this.context.createAnalyser()
          connect.call(node,meter)
          window.lastEffect=meter
        }
        return connect.call(this,node,...args)
      }
      window.WebSocket=class extends WebSocket{
        constructor(...args){
          super(...args)
          if(!this.url.endsWith('/socket/funtracks'))return
          window.traffic={assets:0,packets:0,bytes:0}
          this.addEventListener('message',e=>{
            if(typeof e.data==='string'){
              const m=JSON.parse(e.data)
              if(m.type==='state'){
                window.snapshot=m.state
                // Pin race progress only in the isolated renderer comparison.
                // The server and real driver's snapshot remain untouched.
                if(window.lightingSample!=null){
                  const sample=structuredClone(m)
                  sample.state.progress=window.lightingSample
                  for(const p of sample.state.players)p.dirt=Math.round(window.lightingSample*100)
                  Object.defineProperty(e,'data',{value:JSON.stringify(sample)})
                }
              }
              if(m.type==='welcome')window.driver=m.id
            }else if(new Uint32Array(e.data)[2]===2){
              traffic.packets++
              traffic.bytes+=e.data.byteLength
            }else traffic.assets+=e.data.byteLength
          })
        }
      }
    },process.env.LC_FT_GL==='1'&&i===count-1)
    await page.goto(i?url.replace('127.0.0.1','localhost'):url)
    if(!i)await page.click('#profile')
    await page.fill('#nick','Pilot '+(i+1))
    await page.locator('#guestColor').evaluate((el,i)=>{
      el.value=['#18c6ff','#ff365a','#84d838','#eda3ff','#ff9d1c','#ffdd00','#7755ff','#00f4b8','#ff81ad','#f7f4e3','#c05323','#148ddd'][i]
    },i)
    await page.click('#saveName')
    await page.locator('[data-game=funtracks] .enter').click()
    await page.frameLocator('#game iframe').locator('#readyToggle').waitFor()
    frames[i]=page.frames().find(f=>f.url().includes('/funtracks/'))
  }
  await enter(0)
  for(let i=1;i<count;i+=3)await Promise.all(Array.from({length:Math.min(count-i,3)},(_,j)=>enter(i+j)))
  const h=frames[0]
  await h.waitForFunction(n=>window.snapshot?.players.length===n,count)
  const pairs=process.env.LC_FT_TEAMS==='1'
  if(pairs){
    await h.selectOption('#teamMode','pairs')
    await Promise.all(frames.map(f=>f.waitForFunction(()=>window.snapshot.teamMode==='pairs')))
    const teams=await h.evaluate(()=>window.snapshot.players.map(p=>p.team))
    assert.equal(new Set(teams).size,count/2)
    for(const team of teams)assert.equal(teams.filter(t=>t===team).length,2)
  }
  if(process.env.LC_FT_DRAFT){
    await Promise.all(frames.map(f=>f.selectOption('#car','0')))
    await h.waitForFunction(()=>snapshot.players.every(p=>p.model===0))
  }
  const track=Number(process.env.LC_FT_TRACK||0)
  const {tracks}=await import('../app/public/funtracks/tracks.js')
  assert.deepEqual(await h.locator('#track option').allTextContents(),tracks)
  await h.selectOption('#track',String(track))
  const expanded=process.env.LC_FT_EXPANDED==='1'
  assert.equal(await h.inputValue('#boostMode'),'classic')
  if(expanded)await h.selectOption('#boostMode','expanded')
  await Promise.all(frames.map((f,i)=>f.waitForFunction(([mode,guest])=>{
    const option=document.querySelector('#boostMode')
    return snapshot.boostMode===mode&&option.value===mode&&option.disabled===guest
  },[expanded?'expanded':'classic',i>0])))
  await Promise.all(frames.map(f=>f.waitForFunction(([n,t])=>window.snapshot?.players.length===n&&
    window.snapshot.track===t&&parent.PARTY.ready?.players.length===n&&
    document.querySelector('#preview').naturalWidth===640,[count,track])))
  for(const frame of frames)assert.equal(await frame.locator('#trackName').textContent(),tracks[track])
  const weather=process.env.LC_FT_WEATHER==='1'
  const daylight=process.env.LC_FT_DAYLIGHT||'original'
  if(process.env.LC_FT_MIRROR)await h.check('#mirror')
  if(weather)await h.check('#weather')
  if(daylight!=='original')await h.selectOption('#daylight',daylight)
  await Promise.all(frames.map(f=>f.waitForFunction(([w,d])=>
    window.snapshot.weather===w&&window.snapshot.daylight===d,[weather,daylight])))
  assert.equal(await h.locator('[data-personal=widescreen]').count(),0)
  if(weather)await Promise.all(frames.map(f=>f.waitForSelector('#previewWeather:visible')))
  const switches=process.env.LC_FT_OPTIONS??'cascades,objectBlur'
  await Promise.all(frames.map(f=>f.evaluate(value=>{
    for(const key of ['cascades','objectBlur']){
      const box=document.querySelector('[data-personal="'+key+'"]')
      if(box.checked!==value.includes(key))box.click()
    }
  },switches)))
  const classic=i=>process.env.LC_FT_REFERENCE==='1'||(process.env.LC_FT_MIXED==='1'&&i%2===1)
  await Promise.all(frames.map(async(f,i)=>{
    const choice=f.locator('[data-personal=graphicsSet]')
    assert.equal(await choice.inputValue(),'0')
    if(classic(i))await choice.selectOption('1')
    await f.waitForFunction(path=>{
      const preview=document.querySelector('#preview')
      return preview.src.endsWith(path)&&preview.complete&&preview.naturalWidth===640
    },'/funtracks/'+(classic(i)?'ignition':'retro')+'/'+track)
  }))
  if(track===7&&process.env.LC_FT_SHOTS)await h.locator('#garage figure').screenshot({path:'out/funtracks/alpine-preview-'+count+'.png'})
  await readyAll(...pages)
  await h.click('#start:enabled')
  try{
    await Promise.all(frames.map(f=>f.waitForFunction(()=>window.snapshot.phase==='running'&&+document.querySelector('#race').dataset.draws>5)))
  }catch(error){
    console.error(await Promise.all(frames.map(f=>f.evaluate(()=>({
      phase:window.snapshot?.phase,time:window.snapshot?.elapsed,traffic:window.traffic,
      renderer:{...document.querySelector('#race').dataset},notice:document.querySelector('#notice').textContent
    })).catch(e=>e.message))))
    throw error
  }
  console.log('Green',count)
  const key=(f,type,code)=>f.evaluate(([type,code])=>document.body.dispatchEvent(new KeyboardEvent(type,{bubbles:true,code})),[type,code])
  if(process.env.LC_FT_SUNSET){
    assert.equal(daylight,'cycle')
    await h.waitForFunction(()=>snapshot.elapsed>1000)
    for(const level of [0,.5,1]){
      await Promise.all(frames.map(async f=>{
        await f.evaluate(k=>window.lightingSample=k,level)
        await f.waitForFunction(k=>{
          const {night,dirt}=document.getElementById('race').dataset
          return +night===k&&+dirt===k*100
        },level)
      }))
      await h.locator('#view').screenshot({path:'out/funtracks/sunset-'+level+'.png'})
    }
    await Promise.all(frames.map(async f=>{
      await f.evaluate(()=>window.lightingSample=null)
      await f.waitForFunction(()=>+document.getElementById('race').dataset.night===0)
    }))
  }
  if(process.env.LC_FT_VIEWS){
    const page=pages[0]
    await h.locator('#race').hover()
    const step=async(delta,level)=>{
      await page.mouse.wheel(0,delta)
      await h.waitForFunction(n=>+document.querySelector('#race').dataset.zoom===n,level)
      const visible=await h.locator('#tower div:visible').count()
      if(level>=3&&count>3){
        assert.ok(visible>=2&&visible<=3)
        assert(await h.isVisible('#tower .focus'))
      }else assert.equal(visible,count)
      if(process.env.LC_FT_SHOTS)await page.screenshot({path:'out/funtracks/view-'+level+'.png'})
    }
    await h.waitForFunction(()=>window.snapshot.elapsed>1400&&document.querySelector('#lights').hidden)
    for(const level of [3,4,5])await step(-100,level)
    await h.locator('#position').click()
    assert.equal(await h.locator('#board div:visible').count(),count)
    await h.locator('#position').click()
    await h.locator('#race').hover()
    const heading=Number(await h.locator('#race').getAttribute('data-heading'))
    await key(h,'keydown','KeyQ')
    await h.waitForFunction(yaw=>Math.cos((Number(document.querySelector('#race').dataset.heading)-yaw)*Math.PI/1800)<-.9,heading)
    if(process.env.LC_FT_SHOTS)await page.screenshot({path:'out/funtracks/view-rear.png'})
    await key(h,'keyup','KeyQ')
    await h.waitForFunction(yaw=>Math.cos((Number(document.querySelector('#race').dataset.heading)-yaw)*Math.PI/1800)>.9,heading)
    for(const level of [4,3,2,1,0])await step(100,level)
    for(const f of frames.slice(1))assert.equal(await f.locator('#race').getAttribute('data-view'),'2')
    console.log('PASS six local views and rear view')
  }
  await Promise.all(frames.map(f=>key(f,'keydown','KeyW')))
  await h.waitForFunction(()=>window.snapshot.players.every(p=>p.speed>5))
  for(const f of frames)assert.equal(await f.locator('#nitro').isVisible(),expanded)
  const result=await Promise.all(frames.map(f=>f.evaluate(()=>{
    const canvas=document.querySelector('#race')
    return {...canvas.dataset,map:+document.querySelector('#minimap').dataset.drivers,tower:document.querySelectorAll('#tower div').length,expectedHeight:Math.min(800,Math.round(1280*(innerHeight-46)/innerWidth)),w:canvas.width,h:canvas.height,seat:snapshot.players.find(p=>p.id===driver).slot,
      bytes:Math.round(traffic.bytes/traffic.packets),assets:traffic.assets}
  })))
  console.log(JSON.stringify(result))
  for(const [i,v] of result.entries()){
    assert.equal(v.camera,String(v.seat))
    assert.equal(new Set(v.paint.split(',')).size,count)
    assert.equal(v.paint,result[0].paint)
    assert.equal(v.weather,String(weather?(track===1?3:track===4?2:1):0))
    assert.equal(v.night,daylight==='night'||(daylight==='original'&&track===6)?'1':'0')
    assert.equal(v.cascades,String(+switches.includes('cascades')))
    assert.equal(v.blur,String(+switches.includes('objectBlur')))
    assert(+v.probe>0)
    assert.equal(v.graphicsSet,classic(i)?'ignition':'retro')
    if(classic(i))assert.equal(+v.retextured,0)
    else assert(+v.retextured>=(track===7?10:22))
    assert.equal(+v.clusters>0,!classic(i))
    if(!classic(i))assert(+v.replaced>1000,'expected replacement materials for track '+track)
    else assert.equal(+v.replaced,0)
    assert.equal(v.renderer,process.env.LC_FT_GL==='1'&&i===count-1?'webgl2':'webgpu')
    assert.deepEqual([v.w,v.h],[1280,v.expectedHeight])
    assert.equal(v.map,count)
    assert.equal(v.tower,count)
    assert(v.bytes<25000&&v.assets>65536&&v.frame>150)
  }
  assert.equal(new Set(result.map(v=>v.camera)).size,count)
  if(expanded&&track===7&&count===2&&!process.env.LC_FT_MIRROR){
    await h.waitForFunction(()=>snapshot.players[0].speed>32)
    if(!process.env.LC_FT_RESERVE)await h.locator('#race').click({position:{x:330,y:260}})
    await Promise.all(frames.map(f=>f.waitForFunction(()=>snapshot.players[0].nitro===1&&snapshot.players[1].nitro===0,null,{timeout:6000})))
    assert.equal(await h.textContent('#nitro'),'N₂O × 1')
    assert.match(await h.textContent('#nitroGain'),/\+35%/)
    if(process.env.LC_FT_RESERVE){
      for(const f of frames)assert.equal(await f.evaluate(()=>snapshot.players[0].nitroReserve),35)
      await pages[0].setViewportSize({width:800,height:450})
      await h.waitForFunction(()=>innerWidth<=800&&document.querySelector('#reserve').offsetWidth>0)
      const bank=await h.locator('#reserve').evaluate(el=>({
        width:Math.round(100*el.getBoundingClientRect().width/el.parentElement.getBoundingClientRect().width),
        height:el.offsetHeight,charge:document.querySelector('#charge').value,
        color:getComputedStyle(el).backgroundColor
      }))
      assert.equal(bank.width,35)
      assert.equal(bank.charge,100)
      assert.ok(bank.height>=8)
      assert.equal(bank.color,'rgb(33, 154, 255)')
      if(process.env.LC_FT_SHOTS)await h.locator('#view').screenshot({path:'out/funtracks/reserve.png'})
      await h.locator('#race').click({position:{x:300,y:150}})
      await h.waitForFunction(()=>document.querySelector('#reserve').classList.contains('converting'))
      await h.waitForFunction(()=>document.querySelector('#reserve').hidden&&document.querySelector('#charge').value>=35)
      console.log('PASS full tank, blue reserve and conversion in landscape mode')
    }
    console.log('PASS synchronized Alpine pickup')
  }
  if(process.env.LC_FT_DRAFT){
    const drafting=await Promise.any(frames.map(async(f,i)=>{
      await f.waitForFunction(()=>{
        const me=snapshot.players.find(p=>p.id===driver)
        const display=document.getElementById('draft')
        return me.draft>0&&!display.hidden&&parseInt(display.style.getPropertyValue('--wake'))===me.draft
      },null,{timeout:8500})
      return i
    }))
    const overlap=await frames[drafting].evaluate(()=>{
      document.getElementById('view').dispatchEvent(new WheelEvent('wheel',{deltaY:-100}))
      const [a,b]=['cameraName','draft'].map(id=>document.getElementById(id).getBoundingClientRect())
      return Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*
        Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top))
    })
    assert.equal(overlap,0,'Camera name must leave the slipstream indicator visible')
    if(process.env.LC_FT_SHOTS)await pages[drafting].screenshot({path:'out/funtracks/draft-'+count+'.png'})
    console.log('PASS slipstream HUD for driver',drafting)
  }
  if(process.env.LC_FT_CRASH){
    await h.waitForFunction(()=>document.querySelector('#race').dataset.blast&&window.lastEffect)
    await h.waitForFunction(()=>{
      const pcm=new Float32Array(2048)
      window.lastEffect.getFloatTimeDomainData(pcm)
      return pcm.some(v=>Math.abs(v)>.001)
    })
    await h.waitForFunction(()=>+document.querySelector('#race').dataset.frame>=+document.querySelector('#race').dataset.blast+5)
    await pages[0].screenshot({path:'out/funtracks/crash.png'})
    console.log('PASS native explosion and sound')
  }
  if(process.env.LC_FT_SHOTS)await pages[0].screenshot({path:'out/funtracks/start-'+count+'.png'})
  if(process.env.LC_FT_BENCH){
    // Count actual scene submissions, including interpolated draws of the same tick.
    // RAF alone can run at 60 Hz even when the game never paints a new image.
    const samples=await Promise.all(frames.map((f,i)=>f.evaluate(async seat=>{
      const canvas=document.querySelector('#race')
      const emit=(type,code)=>document.body.dispatchEvent(new KeyboardEvent(type,{bubbles:true,code}))
      const pause=ms=>new Promise(r=>setTimeout(r,ms))
      const times=[],frames=new Set()
      let rings=0,heat=0
      const obs=new MutationObserver(()=>{
        times.push(performance.now())
        frames.add(canvas.dataset.frame)
        rings=Math.max(rings,+canvas.dataset.rings)
        heat=Math.max(heat,+canvas.dataset.heat)
      })
      const start=performance.now(),packets=traffic.packets,bytes=traffic.bytes,tick=+canvas.dataset.frame
      obs.observe(canvas,{attributes:true,attributeFilter:['data-draws']})
      const turn=seat%2?'KeyA':'KeyD'
      for(const [ms,type,code] of [[1200,'keydown','Space'],[2100,'keyup','Space'],[3400,'keydown',turn],
        [3940,'keyup',turn],[4800,'keyup','KeyW'],[4800,'keydown','KeyS'],[5550,'keyup','KeyS'],
        [5550,'keydown','KeyW'],[7800,'keydown','Space'],[8800,'keyup','Space'],[12000]]){
        await pause(Math.max(0,start+ms-performance.now()))
        if(type)emit(type,code)
      }
      obs.disconnect()
      const seconds=(performance.now()-start)/1000
      const gaps=times.map((t,j)=>t-(times[j-1]??start)).sort((a,b)=>a-b)
      const fmt=n=>Math.round(n*10)/10
      return {seat,rings,heat,renderer:canvas.dataset.renderer,graphicsSet:canvas.dataset.graphicsSet,seconds:fmt(seconds),fps:fmt(times.length/seconds),
        p95ms:fmt(gaps[Math.floor(gaps.length*.95)]),worstMs:fmt(gaps.at(-1)),ticksPerSec:fmt((+canvas.dataset.frame-tick)/seconds),
        drawnTicks:frames.size,packetsPerSec:fmt((traffic.packets-packets)/seconds),kBps:fmt((traffic.bytes-bytes)/seconds/1000)}
    },i)))
    assert(samples.every(s=>s.fps>0&&s.ticksPerSec>0))
    const mean=k=>Math.round(samples.reduce((v,s)=>v+s[k],0)/count*10)/10
    const summary={count,track,pairs,switches,measuredAt:new Date().toISOString(),graphicsSet:result[0].graphicsSet,retextured:+result[0].retextured,replaced:+result[0].replaced,heat:Math.max(...samples.map(s=>s.heat)),rings:Math.max(...samples.map(s=>s.rings)),fps:mean('fps'),minFPS:Math.min(...samples.map(s=>s.fps)),p95ms:mean('p95ms'),
      ticksPerSec:mean('ticksPerSec'),packetsPerSec:mean('packetsPerSec'),kBps:mean('kBps')}
    console.log('BENCH',JSON.stringify(summary))
    require('node:fs').writeFileSync('out/funtracks/'+path.basename(process.env.LC_FT_BENCH)+'-'+count+'.json',JSON.stringify({summary,samples},null,2))
  }
  await Promise.all(frames.map(f=>key(f,'keyup','KeyW')))
  if(process.env.LC_FT_SHOTS)await pages[0].screenshot({path:'out/funtracks/grid'+count+'.png'})
  await Promise.all(frames.map(f=>f.locator('#retire').click()))
  // An all-DNF grid goes straight to the final standings without bonuses.
  await Promise.all(frames.map(f=>f.waitForSelector('#reportBack')))
  await h.click('#details')
  assert.equal(await h.locator('#statistics tbody tr').count(),count)
  assert.deepEqual(errors,[])
  console.log('PASS',count,'independent drivers, local rendering, map, input, standings and ceremony')
}
run().catch(e=>{console.error(e,errors.slice(0,4));process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
