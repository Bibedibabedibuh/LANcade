// Run from project root with Playwright and local Chrome. All Dashboard HTTP is mocked.
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const assert=require('node:assert/strict')
const {setTimeout:sleep}=require('node:timers/promises')
const token='a'.repeat(32)+'.'+'b'.repeat(64)
const source=`
  import {mock} from 'node:test'
  import {Dashboard,postDashboard} from './app/dashboard.mjs'
  class LocalDashboard extends Dashboard {
    constructor(opts){super({...opts,request:postDashboard})}
  }
  mock.module('./app/dashboard.mjs',{exports:{Dashboard:LocalDashboard}})
  globalThis.fetch=async (url,{body,headers})=>{
    if(url.startsWith('https://lanparty.dg-media.com/avatars/')){
      if(headers?.Authorization)throw Error('auth sent to avatar')
      const {readFileSync}=await import('node:fs')
      return new Response(readFileSync('app/public/aimgottArt.webp'),{headers:{'Content-Type':'image/webp'}})
    }
    if(url!=='https://lanparty.dg-media.com/?api&lancade=1')throw Error('wrong destination')
    const data=JSON.parse(body),secret=headers.Authorization?.slice(7)
    if(data.action==='loginStart')return Response.json({deviceToken:'f'.repeat(64),userCode:'A123B456',
      verificationUrl:'https://lanparty.dg-media.com/?login#lancade='+'d'.repeat(32),expiresIn:300,interval:3})
    if(data.action==='loginPoll'){
      if(secret!=='f'.repeat(64))throw Error('Missing device credential')
      return Response.json({status:'approved',profileToken:'1'.repeat(64),profile:{profileId:'1'.repeat(32),nickname:'Alex',
        realName:'Privater Testname',avatarUrl:'https://lanparty.dg-media.com/avatars/1.webp',color:'#66eecc',checkedIn:true}})
    }
    if(data.action==='pair'||data.action==='profile'){
      const id=data.code?.slice(-1)||secret[0]
      return Response.json({profileToken:id.repeat(64),profile:{profileId:id.repeat(32),
        nickname:id==='1'?'Alex':'Bea',avatarUrl:'https://lanparty.dg-media.com/avatars/'+id+'.webp',color:'#66eecc',checkedIn:true}})
    }
    if(secret!=='${token}')throw Error('missing auth')
    if(data.action==='status')return Response.json({connectionId:'a'.repeat(32),eventId:1,title:'Test-LAN',
      grant:{mode:'single',profileIds:['1'.repeat(32),'2'.repeat(32)],grantId:'e'.repeat(32),fun:false}})
    console.log('REPORT '+body)
    return Response.json({sessionId:data.sessionId,storedRevision:data.revision,result:'accepted'})
  }
  process.argv.push('fixture','--test')
  await import('./app/server.mjs')
`
const exe=process.argv[2]
const server=spawn(exe||process.execPath,exe?['--test']:['--experimental-test-module-mocks','--input-type=module','-e',source],{windowsHide:true})
let log='',browser
server.stdout.on('data',d=>log+=d)
server.stderr.pipe(process.stderr)
async function until(fn){
  for(let n=0;n<200;n++){const x=fn();if(x)return x;await sleep(50)}
  throw Error('Timeout '+fn+' '+log.slice(-600))
}
const reports=()=>log.split('\n').slice(0,-1).filter(l=>l.startsWith('REPORT ')).map(l=>JSON.parse(l.slice(7)))
async function run(){
  const url=await until(()=>log.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0])
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({viewport:{width:1366,height:768}})
  const guest=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true})
  const errors=[]
  for(const [i,page] of [host,guest].entries()){
    page.setDefaultTimeout(7500)
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
    page.on('response',r=>{if(r.status()>=400)console.error(r.status(),r.url())})
    page.on('websocket',ws=>ws.on('framereceived',({payload})=>{
      if([token,'1'.repeat(64),'2'.repeat(64),'f'.repeat(64),...(i?['Privater Testname']:[])].some(v=>String(payload).includes(v)))errors.push('secret in browser')
    }))
    await page.goto(i?url.replace('127.0.0.1','localhost'):url)
    if(!i){
      await page.waitForSelector('#profile')
      assert.equal(await page.textContent('#username'),'Anmelden')
      await page.click('#profile')
    }
    assert.equal(await page.isVisible('#hostSettings'),!i)
    if(process.env.LC_SHOTS)await page.locator('#who').screenshot({path:process.env.LC_SHOTS+'-'+i+'.png'})
    if(!i||exe){
      await page.click('#dashboardOpen')
      if(exe){
        await page.locator('#dashboardFeedback').filter({hasText:'Anmeldung nicht verfügbar'}).waitFor()
        await page.click('#dashboardDialog .x')
      }else{
        await page.waitForSelector('#loginBrowser')
        assert.equal(await page.textContent('#loginCode'),'A123 B456')
        assert.equal(await page.getAttribute('#loginBrowser','href'),'https://lanparty.dg-media.com/?login#lancade='+'d'.repeat(32))
        if(process.env.LC_SHOTS)await page.locator('#dashboardDialog').screenshot({path:process.env.LC_SHOTS+'-login.png'})
      }
    }
    if(i||exe){
      await page.click('#openCode')
      await page.fill('#pairCode','00000'+(i+1))
      await page.click('#pairForm button')
    }
    if(exe){
      await page.locator('#dashboardFeedback').filter({hasText:'Kopplung fehlgeschlagen'}).waitFor()
      assert.equal(await page.inputValue('#pairCode'),'')
      await page.click('#dashboardDialog .x')
      if(i){
        await page.fill('#nick','Bea')
        await page.click('#saveName')
      }else await page.click('#cancelName')
      continue
    }
    await page.waitForSelector('#linkActions')
    assert.equal(await page.isVisible('#dashboardHost'),!i)
    if(!i){
      assert.equal(await page.textContent('#accountName'),'Privater Testname')
      await page.waitForFunction(()=>document.querySelector('#icon img')?.naturalWidth>0)
      if(process.env.LC_SHOTS)await page.locator('#dashboardDialog').screenshot({path:process.env.LC_SHOTS+'-me.png'})
    }
    await page.waitForSelector('#who',{state:'hidden'})
    assert.equal(await page.textContent('#username'),i?'Bea':'Alex')
    assert(await page.locator('#dashboardDialog').evaluate(el=>el.scrollWidth<=el.clientWidth))
    if(i)await page.click('#dashboardDialog .x')
  }
  if(exe){
    await host.getByText('2 online').waitFor()
    assert.deepEqual(errors,[])
    console.log('PASS packaged dashboard login, offline pairing, guest restrictions and local play')
    return
  }
  await host.fill('#eventToken',token)
  await host.click('#eventForm button')
  await host.waitForSelector('#eventActions').catch(async e=>{throw Error(e.message+' '+await host.textContent('#dashboardFeedback'))})
  await host.click('#dashboardDialog .x')
  await guest.waitForSelector('#dashboardBanner')
  for(const p of [host,guest])await p.click('[data-game=jetoni] .enter')
  const h=host.frameLocator('iframe')
  await h.locator('#startCash').fill('1')
  await h.locator('#start').click()
  const first=await until(()=>reports()[0])
  assert.equal(first.grantId,'e'.repeat(32))
  assert.equal(first.players.length,2)
  await sleep(1200)
  await h.locator('[data-gift="1"]').click()
  await h.locator('#sum').fill('1')
  await h.locator('#send').click()
  const last=await until(()=>reports().find(r=>r.status==='completed'))
  assert.ok(!JSON.stringify(reports()).includes('Privater Testname'))
  assert.equal(last.sessionId,first.sessionId)
  assert.equal(last.rounds[0].participantIds.length,2)
  assert.ok(last.rounds[0].durationSeconds>0)
  assert.deepEqual(errors,[])
  console.log('PASS private login, avatar, profile pairing, host-only access, preflight, actual Jetoni result, receipt and token isolation')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
