// Complete a native race, then play the spectator reconnect stream into both renderers.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {EventEmitter}=require('node:events')
const path=require('node:path')
const fs=require('node:fs')
async function capture(cup){
  const {createGame}=await import('../app/games/funtracks/index.mjs')
  const {launch}=await import('../app/games/funtracks/engine.mjs')
  const {promise,resolve,reject}=Promise.withResolvers()
  const drivers=Array.from({length:12},(_,i)=>({id:'sim'+i,name:'Pilot '+(i+1),profileColor:i%2?'#ff5367':'#28c5ff'}))
  const room=createGame({host:drivers[0],onPause:value=>{if(cup&&value)resolve()},onResult:resolve,onEnd:msg=>reject(Error(msg)),
    engine:(cfg,frame,fail)=>launch(cfg,s=>frame(s)&&(()=>Buffer.alloc(12,32)),fail,0)})
  try{
    const socket=send=>Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,send,close(){this.readyState=3},
      command(type,data={}){this.emit('message',Buffer.from(JSON.stringify({type,...data})))}})
    const seats=drivers.map(user=>{
      const s=socket(()=>{})
      room.connect(s,user)
      s.command('car',{model:0})
      return s
    })
    const h=seats[0]
    if(cup)h.command('raceMode',{value:'cup'})
    h.command('difficulty',{value:1})
    h.command('track',{value:Number(process.env.LC_FT_TRACK??1)})
    h.command('start')
    await promise
    if(!cup){
      h.command('skipReport',{round:1})
      h.command('finishReport',{round:1,step:0})
    }
    const data=[]
    room.watch(socket(packet=>data.push(typeof packet==='string'?packet:{bytes:packet.toString('base64')})),{id:'viewer'})
    const {state}=JSON.parse(data[1])
    assert.equal(state.phase,cup?'interval':'finished')
    const [a,b]=state.photo.slots.map(slot=>state.players[slot])
    assert.equal(state.photo.gap,b.finish-a.finish)
    assert.ok(state.photo.gap<200)
    console.log('Native finish',a.slot,b.slot,a.finish,b.finish,state.photo.gap)
    return data
  }finally{room.close()}
}
async function run(){
  const cup=process.env.LC_FT_CUP==='1'
  const packets=await capture(cup)
  const browser=await chromium.launch({channel:'chrome',headless:true})
  const base=path.resolve('app/public')
  try{
    for(const gl of [false,true]){
      const page=await browser.newPage({viewport:{width:1366,height:900}})
      const errors=[]
      page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
      page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
      await page.route('**/*',route=>{
        const url=new URL(route.request().url())
        const preview=url.pathname.match(/^\/funtracks\/(retro|ignition)\/([0-7])$/)
        if(preview)return route.fulfill({path:path.resolve('out/funtracks/previews',preview[1]+'-'+preview[2]+'.jpg')})
        const file=path.resolve(base,'.'+url.pathname)
        if(!file.startsWith(base+path.sep)||!fs.existsSync(file))return route.abort()
        if(file.endsWith('index.html'))return route.fulfill({contentType:'text/html',body:fs.readFileSync(file,'utf8').replace(/<script[^>]+src="\/(language|ui).js"><\/script>/g,'')})
        return route.fulfill({path:file})
      })
      await page.addInitScript(gl=>{
        if(gl)Object.defineProperty(navigator,'gpu',{value:undefined})
        window.lcPersonal={graphicsSet:+gl}
        window.PARTY={watching:true,keys:{action(){}},portrait(){},gameSocket:()=>window.stream={readyState:1,close(){}}}
      },gl)
      await page.goto('http://localhost:38975/funtracks/index.html')
      await page.evaluate(packets=>{
        for(const entry of packets){
          const data=entry.bytes?Uint8Array.from(atob(entry.bytes),c=>c.charCodeAt(0)).buffer:entry
          window.stream.onmessage({data})
        }
      },packets)
      await page.locator('#finishCard:enabled').waitFor({timeout:8000})
      if(cup)await page.waitForFunction(()=>document.getElementById('nextPhoto').naturalWidth===640)
      assert.equal(await page.locator('#race').getAttribute('data-renderer'),gl?'webgl2':'webgpu')
      const prefix='out/funtracks/finish-'+(cup?'cup-':'')+(gl?'gl':'gpu')
      await page.waitForTimeout(600)
      await page.screenshot({path:prefix+'-report.png'})
      await page.click('#finishCard')
      await page.locator('#photoZoom[open]').screenshot({path:prefix+'.png'})
      const range=await page.locator('#photoZoom canvas').evaluate(c=>{
        const data=c.getContext('2d').getImageData(400,200,480,400).data
        const seen=new Set()
        for(let i=0;i<data.length;i+=40)seen.add(data[i])
        return seen.size
      })
      assert.ok(range>20,'missing photo')
      await page.click('#photoZoom button')
      await page.setViewportSize({width:375,height:720})
      await page.locator('#finishCard').scrollIntoViewIfNeeded()
      assert.ok(await page.locator('#finishCard').evaluate(el=>el.getBoundingClientRect().right<=innerWidth))
      await page.click('#finishCard')
      await page.locator('#photoZoom[open]').waitFor()
      assert.ok(await page.locator('#photoZoom').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
      await page.keyboard.press('Escape')
      await page.locator('#photoZoom').waitFor({state:'hidden'})
      assert.deepEqual(errors,[])
      console.log('PASS photo on',gl?'WebGL 2':'WebGPU')
      await page.close()
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
