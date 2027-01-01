const assert=require('node:assert/strict')
const path=require('node:path')
const {spawn}=require('node:child_process')
const {chromium}=require('playwright')
const readyAll=require('./ready-all.cjs')

const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
  {cwd:path.resolve(__dirname,'..'),windowsHide:true})
const errors=[]
const address=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Start timeout')),30000)
  let log=''
  server.on('error',reject)
  server.stderr.on('data',d=>errors.push(String(d)))
  server.stdout.on('data',d=>{
    log+=d
    const url=log.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})

const frame=page=>page.frameLocator('#game iframe')
const card=(page,id='galaxy')=>page.locator('.card[data-game='+id+']')
const report=page=>frame(page).locator('.lc-show')
let browser

async function player(url,name){
  const page=await browser.newPage({viewport:{width:name?960:1366,height:850}})
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>errors.push(e.stack))
  page.on('dialog',d=>d.accept())
  // Use the real game socket to submit a duplicate, a stale packet or a
  // spectator command while testing the normal controls in the other tabs.
  await page.addInitScript(()=>{
    const Native=window.WebSocket
    window.WebSocket=class extends Native{
      constructor(...args){
        super(...args)
        if(new URL(this.url).pathname==='/socket/galaxy'){
          window.galaxySocket=this
          this.addEventListener('message',e=>{window.galaxyFrame=JSON.parse(e.data)})
        }
      }
    }
  })
  await page.goto(name?url.replace('127.0.0.1','localhost'):url)
  if(name){await page.fill('#nick',name);await page.click('#saveName')}
  return page
}

async function enter(page,id='galaxy',watch=false){
  await card(page,id).locator(watch?'.watch:visible, .enter[data-watch]':'.enter').click()
  await report(page).waitFor({state:'attached'})
}
async function leave(page){
  await page.click('#back')
  if(await page.locator('#confirm').isVisible())await page.click('#accept')
  await page.locator('#stage').waitFor({state:'hidden'})
}
async function end(page,id='galaxy'){
  await card(page,id).locator('.end').click()
  await page.click('#accept')
  await card(page,id).locator('.end').waitFor({state:'hidden'})
}
async function packet(page,type,args={}){
  await report(page).evaluate((_,message)=>window.galaxySocket.send(JSON.stringify(message)),{type,...args})
}
async function timing(page){
  return report(page).evaluate(()=>window.galaxyFrame.report)
}
async function startFlight(host,guest){
  await frame(host).locator('#readyCount').filter({hasText:/\/ 2/}).waitFor()
  await readyAll(host,guest)
  await frame(host).locator('#start').click()
  await frame(host).locator('#stop:enabled').waitFor()
}
async function finishFlight(host){
  await packet(host,'input',{keys:['left']})
  await frame(host).locator('#stop').click()
  await report(host).waitFor()
}
async function final(page){
  await report(page).locator('#reportTitle').filter({hasText:'Endstand'}).waitFor({timeout:26000})
}

async function checkCeremonyAudio(page){
  const trigger=frame(page).locator('.lc-identity')
  await trigger.evaluate(async target=>{
    const {ceremonyAudio}=await import('/ceremony-audio.js')
    const Native=window.AudioContext,flags=window.LANcadeAudio,brawl=parent.BrawlAudio
    const original={music:flags.music,effects:flags.effects,play:brawl.play}
    window.checkCeremony=new Promise((resolve,reject)=>{
      target.addEventListener('click',async ()=>{
        let context,starts=0
        const cues=[]
        window.AudioContext=class extends Native{
          constructor(){super();context=this}
          createBufferSource(){
            const node=super.createBufferSource(),start=node.start.bind(node)
            node.start=(...args)=>{starts++;start(...args)}
            return node
          }
        }
        brawl.play=name=>cues.push(name)
        const player=ceremonyAudio()
        try{
          flags.music=flags.effects=false
          player.show('place')
          player.effect('place',false)
          const initiallySilent=!context&&!cues.length
          flags.music=flags.effects=true
          parent.dispatchEvent(new Event('lancadeaudiochange'))
          player.effect('award',false)
          player.effect('final',true)
          await new Promise(r=>setTimeout(r,300))
          const playing=context?.state==='running'&&starts>0
          player.stop()
          await new Promise(r=>setTimeout(r,180))
          resolve({initiallySilent,playing,cues,closed:context?.state==='closed'})
        }catch(error){reject(error)}
        finally{
          flags.music=original.music
          flags.effects=original.effects
          brawl.play=original.play
          window.AudioContext=Native
        }
      },{once:true})
    })
  })
  await trigger.click()
  assert.deepEqual(await trigger.evaluate(()=>window.checkCeremony),
    {initiallySilent:true,playing:true,cues:['jump'],closed:true})
}

async function test(){
  const url=await address
  browser=await chromium.launch({channel:process.env.LANCADE_BROWSER||'chrome',headless:true})
  const host=await player(url)
  const ids=await host.locator('.card[data-game]').evaluateAll(cards=>cards.map(c=>c.dataset.game))
  assert.equal(new Set(ids).size,25)
  for(const id of ids){
    await enter(host,id)
    assert.equal(await report(host).count(),1,id)
    assert.ok(await report(host).isHidden(),id)
    assert.equal(await report(host).getAttribute('aria-label'),'Siegerehrung',id)
    assert.equal(await report(host).locator('#statistics').count(),1,id)
    assert.equal(await report(host).locator('#reportAwards').count(),1,id)
    assert.equal(await report(host).locator('.lc-personal').count(),1,id)
    assert.equal(await report(host).locator('.lc-actions > .lc-result-ready').count(),1,id)
    if(id==='kickring')await checkCeremonyAudio(host)
    await leave(host)
    await end(host,id)
    console.log('Gemeinsame Ergebnisansicht geladen · '+id)
  }

  const guest=await player(url,'Mika'),viewer=await player(url,'Toni')
  await guest.emulateMedia({reducedMotion:'reduce'})
  await enter(host)
  await enter(guest)
  await startFlight(host,guest)
  await enter(viewer,'galaxy',true)
  await finishFlight(host)
  const first=await timing(host)
  assert.ok(first.awards.some(a=>a.id==='inputs'))
  await report(guest).waitFor()
  await report(viewer).waitFor()
  assert.equal(await report(host).locator('#reportTitle').textContent(),'Vor den Boni')
  assert.ok(first.nextAt-first.phaseAt>=7600)
  assert.ok(await report(host).locator('.lc-timing progress').isVisible())
  assert.equal(await report(host).locator('.rankLine:not(.rankHead)').count(),2)
  assert.equal(await report(guest).locator('.lc-reveal-light').evaluate(el=>getComputedStyle(el).animationName),'none')
  assert.ok(await report(guest).locator('.lc-personal').isVisible())
  assert.ok(await report(viewer).locator('.lc-personal').isHidden())
  await packet(viewer,'nextAward',{round:first.round,step:0})
  assert.equal(await frame(guest).locator('#skipReport').isVisible(),false)
  await frame(host).locator('#skipReport').click()
  await frame(guest).locator('#nextAward:visible').waitFor()
  assert.equal(await frame(viewer).locator('#nextAward').isVisible(),false)
  await packet(guest,'nextAward',{round:first.round,step:0})
  for(const page of [host,guest,viewer]){
    await report(page).locator('.lc-featured-bonuses .lc-medal').first().waitFor()
    assert.equal((await timing(page)).step,first.awards.length)
  }
  assert.ok((await timing(guest)).nextAt-(await timing(guest)).phaseAt>=10000)
  await report(guest).locator('#allAwards').click()
  await report(guest).locator('#reportAwards[open] .lc-medal').first().waitFor()
  await report(guest).locator('#reportAwards button').click()
  await final(guest)
  await final(viewer)
  await guest.setViewportSize({width:390,height:720})
  assert.ok(await report(guest).evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  await guest.reload()
  await final(guest)
  await report(guest).locator('#allAwards').click()
  assert.equal(await report(guest).locator('#medals .lc-medal').count(),first.awards.length)
  await report(guest).locator('#reportAwards button').click()
  await leave(host)
  // Galaxy returns to setup before the next vote.
  assert.equal(await frame(guest).locator('#again').textContent(),'Zur Spiellobby')
  assert.ok(await frame(viewer).locator('#again').isHidden())
  for(const p of [guest,viewer])assert.equal(await report(p).locator('#readyStrip').isVisible(),false)
  assert.equal(await report(guest).locator('.champ').textContent(),await report(viewer).locator('.champ').textContent())
  await frame(guest).locator('#details').click()
  assert.equal(await report(guest).locator('#statTable > table tbody tr').count(),2)
  await report(guest).locator('.lc-before-bonuses summary').click()
  await report(guest).locator('.lc-before-bonuses[open] tbody tr').nth(1).waitFor()
  await report(guest).locator('#statistics button').click()
  await frame(guest).locator('#again').click()
  await frame(guest).locator('#start').waitFor()
  await enter(host)
  await startFlight(guest,host)
  await finishFlight(guest)
  const second=await timing(guest)
  assert.notEqual(second.round,first.round)
  await packet(guest,'skipReport',{round:first.round,step:0})
  await frame(guest).locator('#skipReport').click()
  await frame(guest).locator('#finishReport').click()
  await final(guest)
  await final(viewer)
  await leave(host)
  await end(host)
  await guest.locator('#stage').waitFor({state:'hidden'})
  await viewer.locator('#stage').waitFor({state:'hidden'})
  console.log('Freies Spiel · Host und Gast, Zuschauer, Neuverbindung, Leitungswechsel, Statistik und Revanche')

  await host.click('#seriesMode')
  for(let i=0;i<2;i++)await card(host).locator('.enter').click()
  await host.click('#publishPlan')
  for(const page of [host,guest])await page.click('[data-priority="0"]')
  await host.locator('#series .rankRow:not(.waiting)').nth(1).waitFor()
  await host.click('#seriesStart')
  await host.locator('#accept').filter({hasText:'Jetzt starten'}).click()
  await startFlight(host,guest)
  await viewer.getByRole('button',{name:'Zuschauen',exact:true}).click()
  await finishFlight(host)
  const sessionTiming=await timing(host)
  assert.ok(sessionTiming.awards.length)
  assert.equal(await frame(host).locator('#skipReport').isVisible(),false)
  await packet(host,'skipReport',{round:sessionTiming.round,step:0})
  await frame(guest).locator('#nextAward').waitFor()
  assert.equal(await frame(host).locator('#finishReport').isVisible(),false)
  assert.equal(await frame(viewer).locator('#nextAward').isVisible(),false)
  const next=frame(host).locator('#nextAward')
  assert.ok(await next.isEnabled())
  await next.click()
  await report(viewer).locator('.lc-featured-bonuses .lc-medal').first().waitFor()
  assert.ok(await next.isEnabled())
  await next.click()
  await final(host)
  await final(viewer)
  await report(host).locator('#reportNote').filter({hasText:'+10 Session-Punkte · Prio ×2'}).waitFor()
  await report(guest).locator('#reportNote').filter({hasText:'+6 Session-Punkte · Prio ×2'}).waitFor()
  await report(viewer).locator('#reportNote').filter({hasText:'Als Nächstes: Galaxy Brawl'}).waitFor()
  assert.ok(await frame(host).locator('#again').isHidden())
  assert.ok(await frame(guest).locator('#nextAward').isHidden())
  assert.ok(await frame(viewer).locator('#nextAward').isHidden())
  await next.filter({hasText:'Weiter zur Session'}).click()
  await host.locator('#seriesStart').waitFor()
  assert.deepEqual(await host.locator('#series .totalScore').allTextContents(),['10','6'])
  await host.click('#seriesStart')
  await startFlight(host,guest)
  await finishFlight(host)
  // With no further interaction, the shared ceremony reveals the Endstand
  // and releases the next round automatically.
  await host.locator('#stage').waitFor({state:'hidden',timeout:33000})
  assert.deepEqual(await host.locator('#series .totalScore').allTextContents(),['15','9'])
  assert.deepEqual(errors,[])
  console.log('Party-Session · Host-Weiterschalten, synchrone Titel, Prio-Punkte und automatischer Abschluss')
}

test().catch(error=>{console.error(error,errors);process.exitCode=1})
  .finally(async()=>{await browser?.close();server.kill()})
