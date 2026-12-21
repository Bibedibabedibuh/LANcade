const {chromium}=require('playwright')
const readyAll=require('./ready-all.cjs')
const {spawn}=require('node:child_process')
const path=require('node:path')
const assert=require('node:assert/strict')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const errors=[]
let browser
const url=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Start fehlgeschlagen')),18000)
  server.on('error',reject)
  server.stderr.on('data',m=>errors.push(String(m)))
  server.stdout.on('data',m=>{
    const a=String(m).match(/http:\/\/127\.0\.0\.1:\d+/)
    if(a){clearTimeout(timer);resolve(a[0])}
  })
})

async function run(){
  const origin=await url
  browser=await chromium.launch({channel:'chrome',headless:true})
  const card='[data-game=thronewars]',go=card+' .enter'
  const pages=[],frames=[],states=[],rooms=[]
  for(let i=0;i<4;i++){
    const p=await browser.newPage({viewport:i===1?{width:390,height:844}:{width:1366,height:800}})
    pages.push(p)
    p.setDefaultTimeout(9000)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
    p.on('websocket',ws=>{
      if(!ws.url().endsWith('/socket/thronewars'))return
      ws.on('framereceived',({payload})=>{
        const m=JSON.parse(payload)
        if(m.type==='state')states[i]=m
        if(m.type==='room')rooms[i]=m
      })
    })
    await p.goto(i?origin.replace('127.0.0.1','localhost'):origin)
    if(i){
      await p.fill('#nick','Gast '+i)
      await p.click('#saveName')
    }else{
      await p.click('#seriesMode')
      assert.equal(await p.isVisible(card),false)
      await p.click('#soloMode')

    }
    await p.click(go)
    const f=p.frameLocator('iframe')
    frames.push(f)
    await f.locator('#seats .seat').nth(3).waitFor()
    if(i)assert.equal(await f.locator('#start').isVisible(),false)

  }
  const [host,mobile]=pages,[a,b]=frames

  const canvas=a.locator('#world')
  const {width:w,height:h}=await canvas.boundingBox()
  const z=Math.min(w/1856,h/958)
  const point=(x,y)=>({x:w/2+(x-y)*8*z,y:h/2+(30+(x+y)*4-479)*z})
  async function reset(){
    await a.locator('#reset').click()
    await a.locator('#reset').click()
    await a.locator('#start').waitFor()
  }
  await a.locator('#vision').selectOption('known')
  await a.locator('#speed').click()
  assert.ok(await b.locator('#vision').isDisabled())
  await readyAll(browser)
  await a.locator('#start').click()
  await a.locator('#chooseTarget').click()
  await a.locator('#targets .stale').nth(2).waitFor()
  await a.locator('#chooseTarget').click()
  await host.screenshot({path:'shots/tw-known.png'})
  await a.locator('#half').click()
  await a.locator('#march').click()
  await host.waitForTimeout(500)
  assert.equal(states[1].inbound[0],0)
  assert.ok(states[1].units.every(u=>u[1]===1))
  await reset()

  await a.locator('#vision').selectOption('explore')
  await a.locator('#heroes').click()
  await a.locator('#unmapped').waitFor()
  await host.screenshot({path:'shots/tw-fog-setup.png'})
  await readyAll(browser)
  await a.locator('#start').click()
  await a.locator('#recon').filter({hasText:'Nebelrand'}).waitFor()
  for(const [i,r] of rooms.entries()){
    for(const key of ['seed','routes','roads','lengths'])assert.equal(r[key],undefined)
    assert.equal(states[i].forts.filter(f=>!f.hidden).length,1)
  }
  const before=states[0].explored
  const [x,y]=states[0].frontier.find(([x,y])=>x<84||y<84)
  const detail=Math.max(1.35,Math.min(w/365,h/249))
  await canvas.click({position:{x:w/2+(x-y)*8*detail,y:h/2+(x+y-190)*4*detail}})
  await a.locator('#recon').filter({hasText:'Späher unterwegs'}).waitFor()
  await a.locator('#recon').filter({hasText:'Nebelrand'}).waitFor({timeout:24000})
  assert.ok(states[0].explored>before)
  await reset()

  await a.locator('#heroes').click()
  await readyAll(browser)
  await a.locator('#start').click()
  await a.locator('#noTargets').waitFor()
  await a.locator('#court').click()
  await a.locator('[data-kind="4"]').click()
  await a.locator('#hall').click()
  await a.locator('#hallBuild').click({timeout:22000})
  await a.locator('#hire').click({timeout:19000})
  await a.locator('#locate').waitFor({timeout:15000})
  assert.equal(states[1].heroes.length,0)
  await a.locator('#fit').click()
  await canvas.click({button:'right',position:point(27,85)})
  await a.locator('#condition').filter({hasText:'Unterwegs'}).waitFor()
  await a.locator('#condition').filter({hasText:'Hält Position'}).waitFor({timeout:40000})
  assert.ok(states[0].explored>before)
  assert.ok(!states[0].posts[1].hidden)
  await host.screenshot({path:'shots/tw-exploration.png'})
  await mobile.screenshot({path:'shots/tw-fog-mobile.png'})
  await a.locator('#locate').click()
  await a.locator('#mini').waitFor()
  await host.screenshot({path:'shots/tw-fog-mini.png'})
  await a.locator('#fit').click()
  await canvas.click({button:'right',position:point(17,95)})
  await a.locator('#targets button[data-side="1"]').waitFor({state:'attached'})
  await a.locator('#army').click()
  await a.locator('#chooseTarget').click()
  await a.locator('#targets button[data-side="1"]').waitFor({timeout:24000})
  assert.equal(states[0].forts[1].hidden,undefined)
  await host.waitForTimeout(4000)
  await host.click('#back')
  await host.click('#accept')
  await host.click(go)
  await host.frameLocator('iframe').locator('#chooseTarget').click()
  await host.frameLocator('iframe').locator('#targets button[data-side="1"]').waitFor()
  assert.equal(states[0].forts[1].hidden,undefined)
  assert.deepEqual(errors,[])
  console.log('Sicht OK · 4 Browser, Nebel, Späher, Helden, Entdeckung und Wiedereinstieg')
}
run().catch(e=>{console.error(e,errors);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
