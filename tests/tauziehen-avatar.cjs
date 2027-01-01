// Synthetic LANdash accounts. Both pairing and image downloads stay offline.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const {test}=require('node:test')
const readyAll=require('./ready-all.cjs')

const fixture=`
  import {mock} from 'node:test'
  import {readFileSync} from 'node:fs'
  import {Dashboard,profileColor} from './app/dashboard.mjs'
  class LocalDashboard extends Dashboard {
    constructor(options){
      super({...options,request:async data=>{
        if(data.action==='ratings')return {votes:{}}
        if(data.action!=='pair')throw Error('Unexpected request')
        const n=data.code.at(-1)
        return {profileToken:n.repeat(64),profile:{profileId:n.repeat(32),nickname:'Test'+n,
          avatarUrl:'https://landash.dg-media.com/avatars/'+n+'.webp'}}
      }})
    }
  }
  mock.module('./app/dashboard.mjs',{exports:{Dashboard:LocalDashboard,profileColor}})
  globalThis.fetch=async url=>{
    const n=url.match(/^https:\\/\\/landash[.]dg-media[.]com\\/avatars\\/([123])[.]webp$/)?.[1]
    if(!n)throw Error('Unexpected destination')
    if(n==='2')return new Response(null,{status:404})
    return new Response(readFileSync('app/public/hoehenrausch/art/rider'+n+'.webp'),
      {headers:{'Content-Type':'image/webp'}})
  }
  process.argv.push('fixture','--test')
  await import('./app/server.mjs')
`

test('Tauziehen uses a selected LANdash avatar as the head on both screens', async t=>{
  const server=spawn(process.execPath,['--experimental-test-module-mocks','--input-type=module','-e',fixture],
    {cwd:require('node:path').resolve(__dirname,'..'),windowsHide:true,stdio:['ignore','pipe','inherit']})
  t.after(()=>server.kill())
  const url=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('server timeout')),30000)
    server.on('error',reject)
    server.stdout.on('data',d=>{
      const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
      if(url){clearTimeout(timer);resolve(url)}
    })
  })
  const browser=await chromium.launch({channel:'chrome',headless:true})
  t.after(()=>browser.close())
  const errors=[]
  async function join(n){
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    page.setDefaultTimeout(12000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      if(window===parent)return
      const draw=CanvasRenderingContext2D.prototype.drawImage
      CanvasRenderingContext2D.prototype.drawImage=function(image,...rest){
        const result=draw.call(this,image,...rest)
        if(this.canvas.id==='canyon'&&image.src?.includes('/player-avatar/')){
          const m=this.getTransform()
          window.heads??={}
          window.heads[image.src]={x:m.e,scale:m.a}
        }
        return result
      }
    })
    await page.goto(n===1?url:url.replace('127.0.0.1','localhost'))
    if(n===1)await page.click('#profile')
    await page.click('#openCode')
    await page.fill('#pairCode','00000'+n)
    await page.click('#pairForm button')
    await page.waitForFunction(()=>PARTY.linked)
    await page.click('#dashboardDialog .x')
    await page.click('[data-game=tauziehen] .enter')
    await page.frameLocator('#game iframe').locator('#readyToggle').waitFor()
    const frame=page.frames()[1]
    const preview=frame.locator('.personal-gallery summary img')
    if(n===2)await preview.evaluate(img=>img.decode().catch(()=>{}))
    else await preview.evaluate(img=>img.decode())
    return {page,frame}
  }
  const host=await join(1),guest=await join(3)
  // An opaque square with a transparent hole tests both clipping and the backing.
  const mask=await host.frame.evaluate(async()=>{
    const {drawScene,ready}=await import('/tauziehen/scene.js')
    await ready
    const image=document.createElement('canvas')
    image.width=image.height=image.naturalWidth=image.naturalHeight=100
    const pixels=image.getContext('2d')
    pixels.fillStyle='#ff00ff'
    pixels.fillRect(0,0,100,100)
    pixels.clearRect(40,40,20,20)
    const canvas=document.createElement('canvas')
    canvas.width=1008
    canvas.height=488
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    const state={phase:'running',round:1,players:[]}
    drawScene(canvas,state,null,1000)
    const backdrop=ctx.getImageData(0,0,canvas.width,canvas.height)
    const draw=ctx.drawImage
    let sample
    ctx.drawImage=function(source,...args){
      draw.call(this,source,...args)
      if(source!==image)return
      const [x,y,w,h]=args.slice(-4)
      const matrix=this.getTransform()
      sample=(u,v)=>{
        const p=matrix.transformPoint({x:x+w*u,y:y+h*v})
        const i=4*(Math.floor(p.y)*canvas.width+Math.floor(p.x))
        const color=this.getImageData(p.x,p.y,1,1).data
        return color.every((byte,j)=>byte===backdrop.data[i+j])?'scene':color.join(',')
      }
    }
    state.players.push({id:'a',team:'left',name:'Test',hits:0})
    drawScene(canvas,state,null,1000,()=>image)
    return [sample(.1,.1),sample(.5,.1),sample(.5,.5)]
  })
  assert.deepEqual(mask,['scene','255,0,255,255','scene'],'round portrait with transparent center')
  async function choose(index){
    await guest.frame.click('.personal-gallery summary')
    await guest.frame.locator('.personal-card').nth(index).click()
  }
  await choose(4)
  await choose(0)
  await readyAll(host.page,guest.page)
  await host.frame.click('#start')
  for(const {frame} of [host,guest]){
    await frame.waitForSelector('#pull:enabled')
    await frame.evaluate(()=>window.heads={})
    await frame.waitForFunction(()=>Object.keys(heads).length===2)
    const heads=await frame.evaluate(()=>Object.values(window.heads))
    assert(heads.every(h=>h.scale>0),'photos must not be mirrored')
    assert(Math.abs(heads[0].x-heads[1].x)>250,'one head on each bank')
  }
  if(process.env.LC_SHOTS)await host.page.screenshot({path:process.env.LC_SHOTS+'-avatar.png'})
  await host.page.click('#backToRoom')
  await host.page.click('#accept')
  await guest.frame.waitForSelector('#readyToggle[aria-pressed=false]')
  await choose(4)
  const missing=await join(2)
  await readyAll(host.page,guest.page,missing.page)
  await host.frame.click('#start')
  for(const {frame} of [host,guest,missing]){
    await frame.waitForSelector('#pull:enabled')
    const drawn=await frame.evaluate(async()=>{
      window.heads={}
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      return Object.keys(window.heads).map(src=>new URL(src).pathname)
    })
    const hostImage=await host.page.locator('#icon img').getAttribute('src')
    assert.deepEqual(drawn,[hostImage],'only the host has a selected and loaded portrait')
  }
  if(process.env.LC_SHOTS)await host.page.screenshot({path:process.env.LC_SHOTS+'-mixed.png'})
  assert.deepEqual(errors,[])
})
