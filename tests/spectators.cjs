// Playwright + Chrome. Run against the local server or pass runtime/LANcade.exe.
const readyAll=require('./ready-all.cjs')
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const assert=require('node:assert/strict')
const path=require('node:path')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
  {cwd:path.resolve(__dirname,'..'),windowsHide:true})
const errors=[]
let browser,current
const ready=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),15000)
  server.on('error',reject)
  server.stderr.on('data',d=>errors.push(String(d)))
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
async function join(url,name,mobile=false){
  const page=await browser.newPage(mobile?{isMobile:true,hasTouch:true,viewport:{width:360,height:740}}:{})
  page.setDefaultTimeout(7500)
  page.on('pageerror',e=>errors.push([current,name,e.message,e.stack?.split('\n')[1]]))
  await page.addInitScript(()=>{
    window.WebSocket=class extends WebSocket{
      constructor(...args){
        super(...args)
        if(window===parent){
          this.addEventListener('message',e=>{
            const msg=JSON.parse(e.data)
            if(msg.type==='state')window.rooms=msg.active
          })
        }else{
          window.wsTest=this
          window.numFrames=0
          this.addEventListener('message',e=>{
            window.numFrames++
            if(typeof e.data==='string')window.lastFrame=JSON.parse(e.data)
          })
        }
      }
    }
  })
  await page.goto(url)
  if(!mobile&&name==='Host')await page.click('#profile')
  await page.fill('#nick',name)
  await page.click('#saveName')
  await page.waitForSelector('#who',{state:'hidden'})
  return page
}
async function room(p){
  await p.waitForSelector('#game iframe')
  await p.waitForSelector('#roomLoad',{state:'hidden'})
  const f=p.frames()[1]
  await f.waitForFunction(()=>window.numFrames>0)
  return f
}
async function run(){
  const url=await ready,guest=url.replace('127.0.0.1','localhost')
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await join(url,'Host'),player=await join(guest,'Lena'),watch=await join(guest,'Ben',true)
  const ids=await host.locator('.card[data-game]').evaluateAll(nodes=>nodes.map(n=>n.dataset.game))
  assert.equal(new Set(ids).size,ids.length)
  for(const game of ['aimgott','brickstorm','bugbusters','castle','dagebaem','galaxy','galopp','jetoni','kickring','panic','thronewars','rtminigolf','toyboxtnt','triggerfriends','motocross','jetpackjumble','cableclash','jumpprix','hoehenrausch','rohrkrepierer','tauziehen'])
    assert(ids.includes(game),'missing game card: '+game)
  if(process.argv[3])assert(ids.includes(process.argv[3]))
  for(const id of ids.filter(key=>!process.argv[3]||key===process.argv[3])){
    current=id
    const card='[data-game='+id+'] '
    await host.click(card+'.enter')
    const h=await room(host)
    await watch.locator(card+'.watch:visible').waitFor()
    await watch.waitForFunction(id=>window.rooms[id].count===1,id)
    if(id==='aimgott')await watch.locator(card.trim()).screenshot({path:'shots/watch-card.png'})
    await watch.click(card+'.watch')
    const w=await room(watch)
    await watch.locator('#audience.watching b').filter({hasText:'1'}).waitFor()
    assert(await watch.evaluate(()=>document.querySelector('#stage nav').scrollWidth<=innerWidth+1))
    await host.waitForFunction(id=>window.rooms[id].viewerKeys.length===1,id)
    if(id==='aimgott'){
      await host.click('#audience')
      await host.locator('#onlinePlayers > div').filter({hasText:'Ben'}).filter({hasText:'Zuschauer'}).waitFor()
      await host.keyboard.press('Escape')
    }
    await w.evaluate(()=>window.wsTest.send(JSON.stringify({type:'start',cmd:'join'})))
    await player.click(card+'.enter')
    await room(player)
    await host.waitForFunction(id=>window.rooms[id].count===2,id)
    const snapshot=await host.evaluate(id=>window.rooms[id],id)
    assert(!snapshot.names.includes('Ben'))
    assert(!snapshot.watchOnly)
    if(id==='thronewars'&&await h.locator('#vision').count()){
      await h.selectOption('#vision','explore')
    }
    await readyAll(browser)
    if(id!=='aimgott'&&await h.locator('#start.lc-start').count())await h.click('#start')
    else await h.evaluate(id=>window.wsTest.send(JSON.stringify(id==='jetoni'?
      {cmd:'start',round:window.lastFrame.round,minutes:3,startCash:20}:{type:'start'})),id)
    await watch.waitForFunction(id=>window.rooms[id].phase==='running',id)
    await h.locator('.lc-wall').waitFor({state:'hidden',timeout:7500})
    const previous=await w.evaluate(()=>window.numFrames)
    await w.waitForFunction(n=>window.numFrames>=n+2,previous)
    if(id==='jetoni')assert(await w.evaluate(()=>lastFrame.watch&&!lastFrame.notes.length&&!lastFrame.loans.length))
    if(id==='thronewars')assert(await w.evaluate(()=>lastFrame.type==='state'&&lastFrame.seed==null))
    await w.evaluate(()=>window.wsTest.send(JSON.stringify({type:'reset',cmd:'regroup'})))
    await watch.reload()
    const again=await room(watch)
    await watch.locator('#audience.watching').waitFor()
    await again.waitForFunction(()=>window.numFrames>=3)
    assert.equal(await host.evaluate(id=>window.rooms[id].phase,id),'running')
    await watch.click('#back')
    await watch.locator('#confirmText').filter({hasText:'Zuschauen'}).waitFor()
    await watch.click('#accept')
    // Games with late entry keep a separate watch button during play.
    await watch.locator(card+'button:visible').filter({hasText:'Zuschauen'}).waitFor()
    await host.waitForFunction(id=>window.rooms[id].viewerKeys.length===0,id)
    assert(!await watch.isVisible('#exitRating'),id+' spectator')
    await host.click('#back')
    await host.click('#accept')
    await host.click(card+'.end')
    await host.click('#accept')
    await player.locator('#home:visible').waitFor()
    for(const page of [host,player])assert(!await page.isVisible('#exitRating'),id+' local profile')
    assert.deepEqual(errors.slice(0,3),[])
    console.log('PASS',id)
  }
}
run().catch(e=>{console.error(current,e,errors.slice(0,3));process.exitCode=1})
 .finally(async()=>{await browser?.close();server.kill()})
