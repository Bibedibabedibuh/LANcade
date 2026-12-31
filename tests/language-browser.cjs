// Playwright and local Chrome. No Dashboard account or internet required.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {spawn}=require('node:child_process')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
  {cwd:path.resolve(__dirname,'..'),windowsHide:true})
const errors=[]
let browser
const address=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),15000)
  server.on('error',reject)
  server.stderr.on('data',d=>errors.push(String(d)))
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
async function run(){
  const url=await address
  browser=await chromium.launch({channel:'chrome',headless:true})
  const page=await browser.newPage({viewport:{width:1366,height:850}})
  page.setDefaultTimeout(7500)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  await page.goto(url)
  await page.waitForSelector('#profile:visible')
  const start='[data-game=tauziehen] .enter'
  assert.equal(await page.textContent(start),'Spiel öffnen')
  await page.click('#language')
  assert.equal(await page.textContent(start),'Open game')
  assert.equal(await page.textContent('#profile #username'),'Sign in')
  await page.reload()
  await page.waitForSelector('html[lang=en] #profile:visible')
  assert.equal(await page.textContent(start),'Open game')
  const ids=await page.locator('.card[data-game]').evaluateAll(nodes=>nodes.map(n=>n.dataset.game))
  // Exercise both button positions and a role change on the same end screen.
  const labels=await page.evaluate(async()=>{
    const {gameReport}=await import('/ceremony.js')
    const view=gameReport('Test','testReport')
    const read=async(host,againToLobby)=>{
      view.present({host,againToLobby,report:{round:1,elapsed:5000,awards:[]},
        rows:[{id:'p',name:'Test',rank:1,values:[1]}],columns:['Punkte'],
        back:()=>{},again:host&&(()=>{}),againLabel:'Revanche'})
      await new Promise(requestAnimationFrame)
      return [...view.actions.querySelectorAll(':is(#reportBack,#again):not([hidden])')].map(b=>b.textContent)
    }
    try{return [await read(true,false),await read(false,false),await read(true,true)]}
    finally{view.stop();view.root.remove()}
  })
  assert.deepEqual(labels,[['Back to game lobby','Rematch'],['Back to lobby'],['Back to lobby','Back to game lobby']])
  assert(ids.includes('tauziehen')&&ids.length>=19)
  const snapshot=async(frame,key)=>{
    if(!process.env.LC_INSPECT)return
    require('node:fs').writeFileSync('shots/en-'+key+'.txt',await frame.locator('body').innerText())
    if(['home','tauziehen','jetoni','aimgott','dagebaem'].includes(key))await page.screenshot({path:'shots/en-'+key+'.png'})
  }
  await snapshot(page,'home')
  for(const id of ids){
    console.log('Checking language in',id)
    const card='[data-game='+id+'] '
    await page.click(card+'.enter')
    await page.waitForSelector('#game iframe')
    await page.waitForSelector('#roomLoad',{state:'hidden'})
    const frame=page.frames()[1]
    await frame.waitForSelector('html[lang=en]')
    await frame.waitForSelector('#room-page-2 .lc-bots:not([hidden]) [data-bot-action=add]',{state:'attached'})
    assert.deepEqual(await frame.locator('.lc-bots button').allTextContents(),['+ Bot','− Bot','Fill slots'],id)
    await snapshot(frame,id)
    if(id==='dagebaem'){
      assert.equal(await page.textContent('#playing'),'Dagestan Octagon – Free-for-all')
      assert.equal(await frame.textContent('h1'),'DAGESTAN OCTAGON')
    }
    await page.frameLocator('#game iframe').locator('#readyToggle').waitFor()
    assert.equal(await page.frameLocator('#game iframe').locator('#readyToggle').textContent(),'Not ready',id)
    assert.equal(await page.frameLocator('#game iframe').locator('#readyAll').textContent(),'Mark all ready',id)
    if(id==='tauziehen'){
      assert.equal(await frame.textContent('#start'),'Start round')
      assert.equal(await frame.textContent('#pull strong'),'Pull!')
    }
    await page.click('#back')
    if(await page.isVisible('#accept'))await page.click('#accept')
    await page.click(card+'.end')
    await page.click('#accept')
    await page.waitForSelector(card+'.end',{state:'hidden'})
  }
  await page.click('#language')
  assert.equal(await page.textContent(start),'Spiel öffnen')
  assert.equal(await page.textContent('#profile #username'),'Anmelden')
  assert.deepEqual(errors.slice(0,3),[])
  console.log('PASS DE/EN/DE, persisted language and '+ids.length+' game rooms')
}
run().catch(e=>{console.error(e,errors.slice(0,3));process.exitCode=1})
 .finally(async()=>{await browser?.close();server.kill()})
