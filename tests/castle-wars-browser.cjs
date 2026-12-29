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
  browser=await chromium.launch({channel:process.env.CW_BROWSER||'chrome',headless:true,timeout:14000})
  const p=await browser.newPage({viewport:{width:1366,height:800}})
  await p.addInitScript(()=>{
    // Keep a client-side state fixture for testing both rewards independently
    // of which bot reaches the first chest. The server receives no test data.
    if(location.pathname.startsWith('/thronewars')){
      const Socket=window.WebSocket
      window.WebSocket=class extends Socket{
        constructor(...args){
          super(...args)
          this.addEventListener('message',e=>{
            const m=JSON.parse(e.data)
            if(m.type==='room')window.seat=m.side
            if(m.type==='state')window.rewardFixture=reward=>{
              const sample=structuredClone(m)
              sample.chest=null
              sample.players[window.seat].treasure={tick:sample.tick,reward}
              this.onmessage({data:JSON.stringify(sample)})
            }
          })
        }
      }
    }
    // Observe real playback, including mute and track transitions.
    const Native=window.Audio
    window.Audio=class extends Native{
      constructor(...args){super(...args);window.testPlayers??=[];window.testPlayers.push(this)}
    }
    const start=AudioBufferSourceNode.prototype.start
    window.testSounds=0
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer?.length)window.testSounds++
      return start.apply(this,args)
    }
  })
  p.setDefaultTimeout(22000)
  p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  await p.goto(origin)
  await p.locator('[data-game=thronewars]').screenshot({path:'out/castle-wars-card.png'})
  await p.click('[data-game=thronewars] .enter')
  const f=p.frameLocator('iframe')
  await f.locator('#land').waitFor()
  await f.locator('#land:enabled').waitFor()
  await f.locator('#gore').selectOption('1')
  const lobbySound=f.locator('.room-tabs .room-sound')
  await lobbySound.click()
  assert.equal(await lobbySound.getAttribute('aria-pressed'),'false')
  await lobbySound.click()
  assert.equal(await lobbySound.getAttribute('aria-pressed'),'true')
  const music=async pattern=>{
    const frame=await (await p.locator('iframe').elementHandle()).contentFrame()
    await frame.waitForFunction(re=>window.testPlayers?.some(a=>new RegExp(re).test(a.currentSrc)&&!a.paused&&a.currentTime>0),pattern)
  }
  await music('/castle/music/intro.*ogg')
  for(const [id,title] of ['Grünwald','Totengrund','Glutberge','Dünenruinen','Blutreich','Frostpass'].entries()){
    await f.locator('#land').selectOption(String([0,2,3,4,5,1][id]))
    await f.locator('#seed').getByText(new RegExp(title)).waitFor({state:'attached'})
  }
  await f.locator('#grouped').selectOption('0')
  await f.locator('#room-page-2').scrollIntoViewIfNeeded()
  await f.locator('#size').selectOption('12')
  await f.locator('#seats .seat').nth(11).waitFor()
  await f.locator('#room-page-0 #warModes').waitFor()
  await f.locator('[data-layout=ffa]').click()
  await f.locator('[data-layout=ffa][aria-pressed=true]').waitFor()
  assert.equal(await f.locator('#teams').isVisible(),false)
  assert.equal(await f.locator('#grouped').isVisible(),false)
  await f.locator('[data-layout=shared]').click()
  await f.locator('[data-layout=shared][aria-pressed=true]').waitFor()
  await f.locator('[data-layout=single]').click()
  await f.locator('[data-layout=single][aria-pressed=true]').waitFor()
  await f.locator('#teams').selectOption('3')
  await f.locator('#seed').getByText(/12 Burgen · 3 Teams/).waitFor({state:'attached'})
  await p.screenshot({path:'out/castle-wars-modes.png'})
  await f.locator('#room-page-2').scrollIntoViewIfNeeded()
  const seats=f.locator('#seats .seat')
  assert.equal(await seats.nth(0).locator('[data-key=difficulty]').count(),0)
  const seatField=async (index,key)=>{
    const row=seats.nth(index)
    const field=row.locator('[data-key='+key+']')
    if(!await field.isVisible())await row.locator('.room-seat-toggle').click()
    return field
  }
  const bot=await seatField(1,'difficulty')
  assert.equal(await bot.inputValue(),'1')
  await bot.selectOption('0')
  await (await seatField(2,'difficulty')).selectOption('2')
  await (await seatField(3,'castle')).selectOption('0')
  await f.locator('#playerRace').selectOption('1')
  await p.waitForTimeout(500)
  assert.equal(await f.locator('#land').inputValue(),'1')
  assert.equal(await f.locator('#gore').inputValue(),'1')
  assert.equal(await f.locator('#grouped').inputValue(),'0')
  assert.equal(await bot.inputValue(),'0')
  assert.equal(await seats.nth(2).locator('[data-key=difficulty]').inputValue(),'2')
  await p.screenshot({path:'out/castle-wars-setup.png'})
  await f.locator('.room-tab').nth(0).click()
  await f.locator('#speed').click()
  await readyAll(p)
  await f.locator('#start').click()
  await f.locator('#blueprints canvas').first().waitFor()
  // Capture and resize can take longer than the bots' first march at 2x.
  // Test the initial cast while the enemy castle is still unmarked.
  await f.locator('[aria-controls=magicPanel]').click()
  assert.equal(await f.locator('#exhaust').isDisabled(),true)
  await f.locator('#redirect').selectOption('1')
  await f.locator('#exhaust').click()
  await f.locator('#exhaust').getByText(/Nachschub markiert/).waitFor()
  await f.locator('[aria-controls=play]').click()
  await music('/castle/music/(human|allianc).*ogg')
  await f.locator('#sound').click()
  assert.ok(await f.locator('#sound').evaluate(()=>window.testPlayers.every(a=>a.paused)))
  await f.locator('#sound').click()
  await music('/castle/music/(human|allianc).*ogg')
  assert.ok(await f.locator('#hud').evaluate(el=>el.getBoundingClientRect().right<=document.querySelector('#world').getBoundingClientRect().left))
  await f.locator('#firstChoice').getByText(/Kriegerhütte/).waitFor()
  assert.match(await f.locator('#firstTiming').innerText(),/Bau 5 s → Ausbildung 15 s → Burg/)
  assert.equal(await f.locator('#plots').isVisible(),false)
  assert.equal(await f.locator('#heroTab').isVisible(),false)
  assert.match(await f.locator('#destination option:checked').innerText(),/Angreifen/)
  assert.match(await f.locator('#destination option:checked').innerText(),/≈\d+ s/)
  assert.match(await f.locator('#marchBasis').innerText(),/Infanterie.*Echtzeit/)
  await p.screenshot({path:'out/castle-wars-first-build.png'})
  assert.ok(await f.locator('#sound').evaluate(()=>window.testSounds>0))
  for(const [width,height] of [[1024,700],[390,844],[1366,800]]){
    await p.setViewportSize({width,height})
    await p.waitForTimeout(140)
    const layout=await f.locator('#hud').evaluate(el=>{
      const rect=id=>document.getElementById(id).getBoundingClientRect()
      const field=rect('world'),sidebar=el.getBoundingClientRect()
      return field.width>250&&field.height>140&&
        (sidebar.right<=field.left||field.bottom<=sidebar.top)&&
        rect('sound').right<=innerWidth+1&&rect('firstBuild').width>155
    })
    await p.screenshot({path:'out/castle-wars-hud-'+width+'.png'})
    assert.ok(layout,'HUD '+width)
  }
  assert.equal(await f.locator('#blueprints canvas').count(),5)
  await f.locator('#blueprints [aria-expanded=false]').nth(2).click()
  await f.locator('#blueprints p').nth(2).getByText(/Rundumschlag/).waitFor()
  await f.locator('#blueprints .build').first().click()
  await f.locator('#plots').waitFor()
  const firstPlot=f.locator('#plots button').first()
  await firstPlot.locator('.plot-meter.build').waitFor({timeout:2000})
  assert.equal(await f.locator('#buildShop').isDisabled(),true)
  assert.equal(await firstPlot.locator('.plot-meter.unit').isVisible(),false)
  await firstPlot.getByText(/^Bau [23] s$/).waitFor({timeout:2200})
  await p.screenshot({path:'out/castle-wars-production.png'})
  await firstPlot.getByText(/^Einheit 15 s$/).waitFor({timeout:3000})
  assert.equal(await firstPlot.locator('.plot-meter.build').isVisible(),false)
  await p.screenshot({path:'out/castle-wars-training.png'})
  assert.match(await f.locator('#firstTiming').innerText(),/^Ausbildung .*real/)
  await f.locator('#heroTab').waitFor()
  await f.locator('#navHome').click()
  const keep=await f.locator('#world').evaluate(async c=>{
    const {WarView}=await import('./war-view.js')
    return new Promise(resolve=>{
      const draw=WarView.prototype.draw
      WarView.prototype.draw=function(ms){
        draw.call(this,ms)
        if(!this.state)return
        WarView.prototype.draw=draw
        const base=this.byId.get(this.room.slots[this.room.side].castle)
        const p=this.scene.project(base.x,base.y)
        resolve({x:Math.round(p.x),y:Math.round(p.y)})
      }
    })
  })
  await f.locator('#world').click({position:keep,button:'right'})
  await f.locator('#blueprints [aria-expanded=true]').click()
  await f.locator('#flag').getByText(/^Burg 1 ·/).waitFor({state:'attached'})
  assert.equal(await f.locator('#destination').inputValue(),'0')
  await f.locator('#plots button').first().getByText(/Kriegerhütte/).waitFor()
  await p.keyboard.down('f')
  await p.keyboard.down('f')
  await p.keyboard.up('f')
  await f.locator('#scrollPanel #overviewHint').waitFor({timeout:2000})
  assert.equal(await f.locator('#scrollPanel #battleInfo').count(),1)
  await p.waitForTimeout(400)
  await p.screenshot({path:'out/castle-wars-map.png'})
  await f.locator('#navHome').click()
  await f.locator('#field #battleInfo').waitFor({state:'attached',timeout:2000})
  await f.locator('#population').getByText('1/12 Truppen').waitFor({timeout:15000})
  await f.locator('#firstBuild').waitFor({state:'hidden'})
  await f.locator('#flagPreview').getByText(/1 freie Wache/).waitFor()
  assert.doesNotMatch(await f.locator('#destination option:checked').innerText(),/≈/)
  assert.match(await f.locator('#destination option[value="1"]').innerText(),/≈\d+ s/)
  assert.match(await f.locator('#destination option[value="1"]').innerText(),/\+1 Wache/)
  await p.screenshot({path:'out/castle-wars-battle.png'})
  await f.locator('#destination').selectOption('1')
  await f.locator('#notice').getByText(/Eine Wache rückt aus/).waitFor({timeout:2000})
  await f.locator('[aria-controls=magicPanel]').click()
  assert.equal(await f.locator('#magicPanel button').count(),4)
  assert.equal(await f.locator('#magicPanel select').count(),1)
  assert.equal(await f.locator('#orders').isVisible(),false)
  await f.locator('#redirect').selectOption('1')
  assert.equal(await f.locator('#courier').isDisabled(),true)
  await f.locator('#rush').click()
  await f.locator('#rush').getByText(/Bereit in/).waitFor()
  await f.locator('#exhaust').getByText(/Bereit in/).waitFor()
  await f.locator('#ward').click()
  await f.locator('#wardReply').getByText(/Du schützt Burg 1/).waitFor({timeout:2000})
  await f.locator('#wardState').getByText(/Burg 1 · Schutz/).waitFor({timeout:2000})
  await f.locator('#ward').getByText(/Geschützt/).waitFor()
  for(const id of ['rush','exhaust','ward'])assert.ok(await f.locator('#'+id+'.cooling').evaluate(e=>e.style.getPropertyValue('--charged').includes('%')))
  await f.locator('#world').click({position:keep,button:'right'})
  assert.equal(await f.locator('#redirect').inputValue(),'0')
  await f.locator('#courier:enabled').waitFor({timeout:2000})
  assert.match(await f.locator('#courier small').innerText(),/1 Einheit umlenken/)
  await p.screenshot({path:'out/castle-wars-magic.png'})
  await f.locator('#courier').click()
  await f.locator('#notice').getByText(/Feldbote · 1 umgelenkt/).waitFor()
  await f.locator('#courier').getByText(/Bereit in/).waitFor()
  await p.screenshot({path:'out/castle-wars-cooldowns.png'})
  assert.equal(await f.locator('#destination').inputValue(),'1')
  await f.locator('[aria-controls=play]').click()
  await f.locator('#plots button').first().click()
  await f.locator('#upgrade').click()
  await firstPlot.locator('.plot-meter.build').getByText(/Ausbau/).waitFor({timeout:2000})
  assert.equal(await firstPlot.locator('.plot-meter.unit').isVisible(),false)
  await f.locator('#upgrade').getByText('Stufe II erreicht').waitFor()
  assert.equal(await firstPlot.locator('.plot-meter.build').isVisible(),false)
  assert.equal(await firstPlot.locator('.plot-meter.unit').isVisible(),true)
  await p.screenshot({path:'out/castle-wars-upgrade.png'})
  await f.locator('#heroTab').click()
  await f.locator('#heroChoices button:enabled').last().waitFor()
  assert.equal(await f.locator('#heroChoices button').count(),3)
  await p.screenshot({path:'out/castle-wars-orcs.png'})
  await f.locator('#heroChoices button').last().click()
  await f.locator('#heroName').getByText(/Rakka/).waitFor()
  await f.locator('#heroFocus').click()
  await f.locator('#world').click({position:{x:510,y:130},button:'right'})
  await f.locator('#heroGuide').getByText(/Unterwegs/).waitFor()
  await f.locator('#heroCast').click()
  await f.locator('#heroCast').getByText(/Bereit in/).waitFor()
  await p.screenshot({path:'out/castle-wars-hero.png'})
  assert.equal(await f.locator('#destination').inputValue(),'1')
  await f.locator('#heroStop').click()
  await f.locator('#heroGuide').getByText(/Stellung/).waitFor()
  await f.locator('[aria-controls=play]').click()
  const field=f.locator('#world')
  const bounds=await field.boundingBox()
  const heroPoint=await field.evaluate(async()=>{
    const {WarView}=await import('./war-view.js')
    return new Promise(resolve=>{
      const draw=WarView.prototype.draw
      WarView.prototype.draw=function(ms){
        draw.call(this,ms)
        WarView.prototype.draw=draw
        resolve(this.heroPos)
      }
    })
  })
  const hx=bounds.x+heroPoint.x,hy=bounds.y+heroPoint.y
  await p.mouse.move(hx-55,hy-70)
  await p.mouse.down()
  await p.mouse.move(hx+55,hy+20,{steps:5})
  await p.waitForTimeout(100)
  assert.equal(await field.getAttribute('data-cursor'),'select')
  await p.screenshot({path:'out/castle-wars-box.png'})
  await p.mouse.up()
  await f.locator('#heroOrders').waitFor({timeout:2000})
  await p.mouse.move(bounds.x+450,bounds.y+100)
  await p.waitForTimeout(120)
  assert.match(await field.evaluate(e=>e.style.cursor),/castle\/art\//)
  await f.locator('#world').evaluate(async canvas=>{
    const {WarView}=await import('./war-view.js')
    const update=WarView.prototype.update
    WarView.prototype.update=function(state){
      update.call(this,state)
      const hero=this.ownHero()
      if(!hero)return
      const gate=this.byId.get(this.room.slots[this.room.side].castle).gate
      canvas.dataset.gateDistance=String(Math.round(Math.hypot(hero[3]-gate.x,hero[4]-gate.y)))
    }
  })
  await f.locator('#heroHome').click()
  await f.locator('#world').evaluate(async canvas=>{
    const end=performance.now()+14000
    while(!(Number(canvas.dataset.gateDistance)<50)){
      if(performance.now()>end)throw Error('Held erreicht das Tor nicht · Abstand '+canvas.dataset.gateDistance)
      await new Promise(resolve=>setTimeout(resolve,80))
    }
  })
  await f.locator('#heroGuide').getByText(/Stellung/).waitFor()
  await f.locator('[aria-controls=play]').click()
  await f.locator('#heroHint').waitFor({state:'hidden'})
  await f.locator('#destination').selectOption('0')
  await f.locator('#heroTab').click()
  await f.locator('#heroRanksTab').click()
  await f.locator('#rankChoices button:enabled').first().waitFor({timeout:38000})
  assert.ok(await f.locator('#heroXPBar').evaluate(el=>el.max>0))
  assert.equal(await f.locator('#rankChoices button').count(),3)
  assert.match(await f.locator('#rankChoices button').nth(1).innerText(),/6 → 7/)
  await p.screenshot({path:'out/castle-wars-talents.png'})
  await f.locator('#rankChoices button').first().click()
  await f.locator('#rankChoices button').first().getByText('1 / 3').waitFor()
  await f.locator('#heroOrdersTab').click()
  await f.locator('#heroInfo').getByText(/6 s lang 45 %/).waitFor()
  // The hero can level up while the merchant is built and we save for a weapon.
  const attackBonus=()=>f.locator('#heroStats').evaluate(async el=>{
    const {champions}=await import('./champions.js')
    const level=Number(document.getElementById('heroLevel').textContent.split(' ')[1])
    return parseInt(el.textContent,10)-Math.round(champions[5].damage*(1+.04*(level-1)))
  })
  assert.equal(await attackBonus(),0)
  await p.screenshot({path:'out/castle-wars-level.png'})
  await f.locator('#navHome').click()
  await f.locator('#inventoryTab').click()
  await f.locator('#inventoryBuildShop:enabled').waitFor({timeout:25000})
  assert.equal(await f.locator('#stock').isVisible(),false)
  assert.equal(await f.locator('#visitShop').isVisible(),false)
  await f.locator('#inventoryBuildShop').click()
  await f.locator('#inventoryBuildShop .plot-meter').waitFor({timeout:2000})
  assert.equal(await f.locator('#stock').isVisible(),false)
  await p.screenshot({path:'out/castle-wars-shop-build.png'})
  await f.locator('#shopState[data-open=true]').waitFor()
  assert.equal(await f.locator('#inventoryBuildShop').isVisible(),false)
  await f.locator('#heroOrdersTab').click()
  const stall=await f.locator('#world').evaluate(async c=>{
    const {WarView}=await import('./war-view.js')
    const {merchant}=await import('./gear.js')
    return new Promise(resolve=>{
      const draw=WarView.prototype.draw
      WarView.prototype.draw=function(ms){
        draw.call(this,ms)
        WarView.prototype.draw=draw
        const pos=merchant(this.byId.get(this.room.slots[this.room.side].castle))
        const p=this.scene.project(pos.x,pos.y)
        resolve({x:Math.round(p.x),y:Math.round(p.y)})
      }
    })
  })
  await f.locator('[aria-controls=play]').click()
  await f.locator('#world').click({position:stall})
  await f.locator('#inventory').waitFor()
  await f.locator('#shopState[data-open=true]').waitFor()
  assert.equal(await f.locator('#stock button').count(),10)
  await f.locator('#stock button').first().click()
  await f.locator('#itemAction:enabled').click()
  await f.locator('#gearSlots button[data-item="0"]').waitFor()
  await p.screenshot({path:'out/castle-wars-inventory.png'})
  await f.locator('#heroOrdersTab').click()
  await f.locator('#heroStats').waitFor()
  assert.equal(await attackBonus(),4)
  await f.locator('#inventoryTab').click()
  await f.locator('#itemAction').getByText('Ablegen').click()
  await f.locator('#itemAction').getByText('Anlegen').waitFor()
  await f.locator('#itemSell').click()
  await f.locator('#itemSell').getByText('Bestätigen').click()
  await f.locator('#itemSell').waitFor({state:'hidden'})
  assert.equal(await f.locator('#gearSlots button:enabled').count(),0)
  await f.locator('#treasure').waitFor({timeout:40000})
  await f.locator('#treasure').click()
  await f.locator('#heroOrders').waitFor()
  await f.locator('#treasure').getByText(/Fundort zeigen/).waitFor()
  await p.screenshot({path:'out/castle-wars-treasure.png'})
  for(const reward of [25,'potion',50]){
    await p.waitForTimeout(200)
    await field.evaluate((_,value)=>window.rewardFixture(value),reward)
    await f.locator('#treasureReward strong').getByText(reward==='potion'?/Heiltrank/:'+'+reward+' Gold').waitFor({timeout:1500})
    if(reward===50)await p.screenshot({path:'out/castle-wars-reward.png'})
  }
  await f.locator('#reset').click()
  await f.locator('#cancel').click()
  assert.equal(await f.locator('#reset').evaluate(el=>document.activeElement===el),true)
  await f.locator('#reset').click()
  await f.locator('#reset').click()
  await f.locator('#start').waitFor()
  await f.locator('#room-page-2').scrollIntoViewIfNeeded()
  await f.locator('#playerRace').selectOption('0')
  await p.waitForTimeout(300)
  await readyAll(p)
  await f.locator('#start').click()
  await f.locator('#blueprints .build').last().getByText('Werkstatt').waitFor()
  await f.locator('#firstChoice').getByText(/Kaserne/).waitFor()
  await f.locator('#myKeep').getByText(/^Vorposten 1/).waitFor()
  await f.locator('#fortify').click()
  await f.locator('#fortTimer').waitFor()
  assert.equal(await f.locator('#buildShop').isDisabled(),true)
  await p.screenshot({path:'out/castle-wars-outpost.png'})
  await f.locator('#myKeep').getByText(/^Burg 1/).waitFor()
  await f.locator('#fortAction').getByText(/Festung/).waitFor()
  await p.screenshot({path:'out/castle-wars-keep.png'})
  await f.locator('#blueprints .build').first().click()
  await f.locator('#plots button').first().getByText(/Kaserne/).waitFor()
  await p.screenshot({path:'out/castle-wars-humans.png'})
  await f.locator('#heroTab').click()
  assert.equal(await f.locator('#heroChoices button:disabled').count(),3)
  await f.locator('#heroChoices').getByText(/Frostmagier/).waitFor()
  await p.screenshot({path:'out/castle-wars-human-heroes.png'})
  await f.locator('#reset').click()
  await f.locator('#reset').click()
  assert.deepEqual(errors,[])
  console.log('Castle Wars · Setup, Wellen, Held, EP, Ausbau, Händler, Ausrüstung, Verkauf OK')
}
run().catch(async e=>{
  console.error(e,errors)
  await browser?.contexts()[0]?.pages()[0]?.screenshot({path:'out/castle-wars-error.png'}).catch(()=>{})
  process.exitCode=1
}).finally(async()=>{server.kill();await browser?.close()})
