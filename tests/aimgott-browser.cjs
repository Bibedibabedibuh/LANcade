const {chromium}=require('playwright')
const readyAll=require('./ready-all.cjs')
const {spawn}=require('node:child_process')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {setTimeout:sleep}=require('node:timers/promises')
const root=path.resolve(__dirname,'..')
const shots=path.join(root,'shots')
fs.mkdirSync(shots,{recursive:true})
const exe=process.argv[2]&&!process.argv[2].startsWith('--')&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{cwd:root,windowsHide:true})
let log='',browser,host,guest,game,state,other,errors=[],messages=[]
server.stdout.on('data',d=>log+=d)
server.stderr.on('data',d=>errors.push(String(d)))
async function wait(check,label,ms=10000){
  const stop=Date.now()+ms
  do{
    if(errors.length)throw Error(errors.join('\n'))
    const value=await check()
    if(value)return value
    await sleep(20)
  }while(Date.now()<stop)
  throw Error('Timeout '+label)
}
function watch(page){
  page.setDefaultTimeout(7500)
  page.on('pageerror',err=>errors.push(err.stack))
  page.on('websocket',ws=>{
    if(!ws.url().endsWith('/socket/aimgott'))return
    ws.on('framereceived',({payload})=>{
      const msg=JSON.parse(payload)
      if(msg.type==='state'){
        if(page===host)state=msg.state
        else other=msg.state
      }
    })
    if(page===host)ws.on('framesent',e=>messages.push(JSON.parse(e.payload)))
  })
}
async function snap(page,name){
  await page.screenshot({path:path.join(shots,'aim-'+name+'.png')})
}
async function openOptions(page){
  const frame=page.frameLocator('#game iframe')
  await page.locator('#roomLoad').waitFor({state:'hidden'})
  await frame.locator('.lc-pre .lc-config').waitFor()
  await frame.locator('#testField').waitFor()
  await frame.locator('#maps').waitFor()
}
function reticleX(preview){
  return preview.evaluate(canvas=>{
    const c=canvas.getContext('2d')
    const {data}=c.getImageData(0,0,canvas.width,canvas.height)
    let min=Infinity,max=0
    for(let i=0;i<data.length;i+=4){
      if(data[i]===118&&data[i+1]===255&&data[i+2]===137){
        const x=i/4%canvas.width
        min=Math.min(min,x);max=Math.max(max,x)
      }
    }
    return (min+max+1)/2
  })
}
async function gamepadRun(){
  const remap=process.argv.includes('--remap')
  const field=game.locator('#range')
  const connect=()=>field.evaluate(()=>{
    window.pad={connected:true,index:1,axes:[0,0,0,0],buttons:[]}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[null,window.pad]})
  })
  await connect()
  const press=async(index,ms=90)=>field.evaluate(async(el,[index,ms])=>{
    const pad=window.pad
    // Sample a neutral frame after focus changes, then keep the press
    // across a rendered frame even if the browser stalls past the timer.
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    await frame()
    pad.buttons[index]={pressed:true}
    await Promise.all([new Promise(resolve=>setTimeout(resolve,ms)),frame().then(frame)])
    pad.buttons[index]={pressed:false}
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  },[index,ms])
  const shots=()=>messages.filter(m=>m.type==='shoot')
  await game.locator('#padSettings:visible').waitFor()
  const preview=game.locator('#testField'),value=game.locator('#padValue')
  const centre=await reticleX(preview)
  assert.equal(await value.inputValue(),'2.5')
  const moveStick=async()=>{
    const elapsed=await field.evaluate(async()=>{
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      let before=await frame(),dt=0
      window.pad.axes=[0,0,.45,0]
      while(dt<.15){
        const after=await frame()
        dt+=Math.min(.05,(after-before)/1000)
        before=after
      }
      window.pad.axes=[0,0,0,0]
      return dt
    })
    return (await reticleX(preview)-centre)/elapsed
  }
  const normal=await moveStick()
  assert.ok(normal>100&&normal<240)
  await press(0)
  assert.equal(await reticleX(preview),centre)
  await game.locator('#padSpeed').fill('5')
  assert.equal(await game.locator('#testSpeed').textContent(),'5,0')
  assert.ok(Math.abs((await moveStick())/normal-2)<.15)
  await press(4)
  assert.equal(await value.inputValue(),'4.9')
  await press(5)
  assert.equal(await value.inputValue(),'5.0')
  await value.fill('3.7')
  await value.blur()
  await press(7)
  assert.equal(await game.locator('#value').inputValue(),'2.5')
  assert.ok(!messages.some(m=>m.type==='shoot'||m.type==='start'))
  await field.evaluate(()=>window.pad.connected=false)
  await game.locator('#padSettings').waitFor({state:'hidden'})
  assert.equal(await game.locator('#testTitle').textContent(),'Maustest')
  await host.reload()
  await openOptions(host)
  await game.locator('#start:enabled').waitFor()
  await connect()
  await game.locator('#padSettings:visible').waitFor()
  assert.equal(await value.inputValue(),'3.7')
  assert.equal(await game.locator('#testTitle').textContent(),'Gamepad-Test')
  assert.equal(await game.locator('#testSpeed').textContent(),'3,7')
  if(remap){
    const bind=async(action,code)=>{
      await host.click('#keyRows [data-action="'+action+'"] [data-slot="0"]')
      await host.selectOption('#keyNote select','Pad'+code)
    }
    await host.frameLocator('#game iframe').locator('.room-player-keys').click()
    await host.click('#keyGamepad')
    await bind('shoot',2)
    await bind('zoom',3)
    await host.click('#keyPadPhase [data-layout=aimgottMenu]')
    await bind('shoot',10)
    await bind('teams',7)
    await bind('removeBot',11)
    await bind('start',8)
    await bind('rules',9)
    await bind('mode',3)
    await bind('map',6)
    await host.click('#keyPadPhase [data-layout=aimgottReport]')
    await bind('nextAward',3)
    await bind('details',4)
    await bind('again',11)
    await field.evaluate(()=>window.pad.buttons[8]={pressed:true})
    await sleep(100)
    await host.click('#keyDone')
    await sleep(120)
    assert.equal(state.phase,'lobby')
    await field.evaluate(()=>window.pad.buttons[8].pressed=false)
    assert.match(await game.locator('#padHost').textContent(),/R3/)
    assert.match(await game.locator('#testHint').textContent(),/L3/)
    assert.equal(await game.locator('#padShoot').textContent(),'X / A')
    assert.match(await game.locator('#padZoom').textContent(),/Y \/ LB/)
    await moveStick()
    await press(7)
    await wait(()=>state.teams,'old trigger now switches teams')
    assert.notEqual(await reticleX(preview),centre)
    await press(7)
    await wait(()=>!state.teams,'reset teams')
    await press(10)
    assert.equal(await reticleX(preview),centre)
    await press(9)
    assert.equal(state.phase,'lobby')
    await game.locator('#customRules:visible').waitFor()
    await press(6)
    await game.locator('#customRules').waitFor({state:'hidden'})
  }
  if(remap){
    await press(1)
    assert.equal(state.map,'yard')
  }
  await press(remap?7:10)
  await wait(()=>state.teams,'enable teams on pad')
  await press(remap?7:10)
  await wait(()=>!state.teams,'disable teams on pad')
  for(const mode of ['arcade','chaos','escalation','custom','classic']){
    if(mode==='custom'){
      const rulesKey=remap?9:11
      await press(rulesKey)
      await game.locator('#customRules:visible').waitFor()
      await press(remap?8:9)
      assert.equal(state.phase,'lobby')
      await press(15)
      await press(13)
      await press(14)
      await press(13)
      await press(remap?10:0)
      await wait(()=>state.custom?.goal===6&&!state.custom.enabled.includes('eagle'),'gamepad rules')
      assert.deepEqual(state.custom.rates,{buffs:1.5,attacks:2,specials:2})
      await press(rulesKey)
      assert.equal(state.players[0].side,'ct')
    }else await press(remap?3:6)
    await wait(()=>state.mode===mode,'gamepad mode selection '+mode)
  }
  for(const map of ['kasbah','campanile','reactor','mercato','freight','atrium','random','yard','kasbah','campanile']){
    await press(remap?6:1)
    await wait(()=>state.map===map,'gamepad map selection '+map)
  }
  await press(15)
  await wait(()=>state.players[0].side==='t','D-pad side')
  await press(13)
  await press(2)
  await wait(()=>state.players[1]?.botLevel===2,'add hard bot')
  await press(remap?11:3)
  await wait(()=>state.players.length===1,'remove bot')
  await press(2)
  await wait(()=>state.players.length===2,'restore bot')
  await snap(host,'gamepad')
  await readyAll(browser)
  await press(remap?8:9)
  await game.locator('#padHints:visible').waitFor()
  assert.ok(await field.evaluate(()=>!document.pointerLockElement))
  await field.evaluate(()=>window.pad.axes=[0,0,.7,-.5])
  await press(remap?2:7,220)
  await field.evaluate(()=>window.pad.axes=[0,0,0,0])
  assert.equal(shots().length,0)
  await wait(()=>state.phase==='running','countdown')
  await game.locator('#count').waitFor({state:'hidden'})
  await press(14)
  assert.equal(await game.locator('#padLive').textContent(),'3,6')
  if(remap){
    await press(7)
    assert.equal(shots().length,0)
  }
  await press(remap?2:7,470)
  assert.equal(shots().length,1)
  assert.ok(shots()[0].x>.5&&shots()[0].y<.5)
  await wait(()=>state.leg===3,'rifle',35000)
  await press(remap?2:7,580)
  assert.ok(shots().length>=4)
  const count=shots().length
  await field.evaluate(()=>window.pad.connected=false)
  await game.locator('#resume:visible').waitFor()
  await field.evaluate((el,key)=>{window.pad.connected=true;window.pad.buttons[key]={pressed:true}},remap?2:7)
  await sleep(350)
  assert.equal(shots().length,count)
  await field.evaluate((el,key)=>{window.pad.buttons[key]={pressed:false};window.pad.axes=[-.4,0,0,0]},remap?2:7)
  await game.locator('#padHints:visible').waitFor()
  await field.evaluate(()=>window.pad.axes=[0,0,0,0])
  // The socket observer can see the new leg before the game frame applies it.
  await game.locator('#padZoom:visible').waitFor({timeout:35000})
  assert.equal(state.leg,5)
  for(const label of ['Zoom 1×','Zoom 2×','Zoom']){
    await press(remap?3:6,230)
    assert.equal(await game.locator('#zoom').textContent(),label)
  }
  await wait(()=>state.phase==='finished','podium',40000)
  await game.locator('#nextAward:visible').waitFor()
  for(let i=0;i<=state.report.awards.length;i++){
    await game.locator('#nextAward:enabled:visible').waitFor()
    await press(remap?3:0)
    await wait(()=>state.report.step===i+1,'award step')
  }
  await game.locator('#again:visible').waitFor()
  await readyAll(browser)
  await press(remap?4:2)
  await game.locator('#statistics:visible').waitFor()
  await press(remap?11:9)
  assert.equal(state.phase,'finished')
  await press(1)
  await game.locator('#statistics').waitFor({state:'hidden'})
  await press(remap?11:9)
  await wait(()=>state.phase==='countdown','controller rematch')
  assert.deepEqual(errors,[])
  console.log('PASS gamepad setup, aim, single shot, burst, disconnect, zoom, awards and rematch')
}
async function mapRun(url,phone){
  const keys=['yard','kasbah','campanile','reactor','mercato','freight','atrium']
  const choices=[...keys,'random']
  assert.deepEqual(await game.locator('[data-map]').evaluateAll(list=>list.map(b=>b.dataset.map)),choices)
  for(const map of choices){
    await game.locator('[data-map='+map+']').click()
    await phone.locator('[data-map='+map+'][aria-pressed=true]:disabled').waitFor()
    assert.equal(other.map,map)
  }
  await phone.locator('.room-tab').getByText('Hilfe',{exact:true}).click()
  await phone.locator('[data-topic=mode]>summary').click()
  await phone.locator('#randomInfo:visible').waitFor()
  await snap(host,'maps')
  await snap(guest,'phone-maps')
  // Exercise the real renderer in isolation so all angles and depths can be
  // checked deterministically without injecting shots into a multiplayer game.
  const page=await browser.newPage({viewport:{width:1280,height:660}})
  await page.goto(url+'aimgott/game.css')
  const hud=await game.locator('#effects,#activation').evaluateAll(nodes=>nodes.map(node=>node.outerHTML).join(''))
  await page.setContent('<link rel="stylesheet" href="/aimgott/game.css"><div id="viewport" style="height:100vh"><div id="world"><div id="camera"></div></div><canvas id="range"></canvas>'+hud+'</div>')
  if(process.argv.includes('--lanes'))await page.exposeFunction('saveLane',name=>snap(page,'lane-'+name))
  await page.exposeFunction('lanePixels',async clip=>(await page.screenshot({clip})).toString('base64'))
  const checks=await page.evaluate(async keys=>{
    const {RangeView,projectAim}=await import('/aimgott/range-view.js')
    const {DISTANCES}=await import('/aimgott/geometry.js')
    const {ITEMS}=await import('/aimgott/perks.js')
    const view=new RangeView(document.getElementById('range'))
    view.keyboard=true
    view.canvas.style.pointerEvents='none'
    document.getElementById('world').style.pointerEvents='auto'
    const players=[{id:1,side:'ct'},{id:2,side:'t'}]
    let tested=0
    for(const map of keys){
      for(let stage=1;stage<=3;stage++){
        const state={map,stage,players,target:{id:0,x:.5,y:.38,depth:DISTANCES[stage].at(-1)}}
        const draw=()=>view.draw(state,'pistol',performance.now(),false,0,true)
        const box=sprite=>sprite.getBoundingClientRect()
        view.zoom=view.pitch=view.yaw=0
        draw()
        if(window.saveLane)await window.saveLane(map+stage)
        const boards=[...document.querySelectorAll('.distanceBoard')]
        if(boards.length!==(stage===1?0:2))throw Error('Missing distance boards')
        for(const board of boards){
          // Inspect the painted sign, including occlusion by nearer 3-D props.
          const {x,y,width,height}=box(board)
          const img=new Image()
          img.src='data:image/png;base64,'+await window.lanePixels({x,y,width,height})
          await img.decode()
          const ctx=document.createElement('canvas').getContext('2d')
          ctx.drawImage(img,0,0)
          const data=ctx.getImageData(0,0,img.width,img.height).data
          let dark=0
          for(let i=0;i<data.length;i+=4){
            if(Math.abs(data[i]-35)+Math.abs(data[i+1]-49)+Math.abs(data[i+2]-58)<30)dark++
          }
          if(dark<img.width*img.height*.48)throw Error('Obstructed board '+[map,stage,x,dark])
        }
        const sprites=[...document.querySelectorAll('#camera .neighbor')]
        if(sprites.length!==2)throw Error('Missing firing lanes '+map)
        const shadows=[...document.querySelectorAll('#camera .groundShadow')]
        if(shadows.length!==4||shadows.filter(s=>s.matches('.laneShadow')).length!==2||
           shadows.some(s=>getComputedStyle(s).pointerEvents!=='none'))throw Error('Invalid shadows '+[map,stage])
        const sky=document.querySelectorAll('#camera .sky')
        const casts=document.querySelectorAll('#camera .laneShadow canvas')
        if(sky.length!==(map==='atrium'?0:1)||casts.length!==2*sky.length)
          throw Error('Exterior lighting leaked across maps '+[map,stage])
        if(sky.length&&(sky[0].offsetWidth>4096||box(sky[0]).width<innerWidth))
          throw Error('Sky layout exceeds texture budget or misses viewport '+map)
        for(const [i,sprite] of sprites.entries()){
          const transform=sprite.style.transform
          const start=box(sprite)
          const dir=i?1:-1
          for(const yaw of [.42,.77]){
            view.yaw=dir*yaw
            draw()
            const b=box(sprite)
            const offset=(b.x+b.width/2-innerWidth/2)*dir
            if(!(offset<innerWidth*.22&&offset>-innerWidth*.1))throw Error('Lane stayed at edge '+map)
          }
          view.pitch=.17
          view.zoom=1
          draw()
          if(!sprite.isConnected||box(sprite).height<1||sprite.style.transform!==transform)throw Error('Lane moved '+map)
          view.zoom=view.pitch=view.yaw=0
          draw()
          if(Math.abs(box(sprite).x-start.x)>.1)throw Error('Lane drift '+map)
        }
        for(const depth of DISTANCES[stage])for(const x of [.21,.35,.5,.65,.79]){
          for(const y of [[0,.31,.32,.25][stage],.46,[0,.587,.52,.495][stage]]){
            state.target={id:++tested,x,y,depth}
            draw()
            const disc=view.yard.disc,b=box(disc)
            if(!getComputedStyle(disc).boxShadow.includes('17, 25, 35'))
              throw Error('Missing dark outer edge '+[map,depth])
            if(Math.abs(b.width-2*.49*view.f/depth)>.05)throw Error('Rim changed plate size '+[map,depth])
            if(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)!==disc)
              throw Error('Obstructed plate '+[map,depth,x,y])
          }
        }
      }
    }
    const player=players[0],now=1600
    const state={players,stage:1,map:'yard',now,phase:'running',target:{id:'disc',x:.5,y:.5,depth:13}}
    const draw=()=>view.draw(state,'pistol',performance.now(),false,player.id,false)
    const status=kind=>({kind,start:1000,until:181000})
    draw()
    const size=()=>view.yard.disc.getBoundingClientRect().width
    const normal=size()
    // At 94 m the CSS bevel alone can shrink below one pixel. Check both
    // screen-space strokes and the empty centre without a spectator reticle.
    const saved=state.target
    for(const kind of [null,'skull','jackpot']){
      const plate={id:'edge',x:.5,y:.5,depth:kind?30:94,kind}
      state.target=kind?null:plate
      state.extra=kind?plate:null
      view.draw(state,'awp',performance.now(),false,player.id,true)
      const {width,height}=view.canvas
      const pixels=view.ctx.getImageData(Math.floor(width/2)-20,Math.floor(height/2)-20,40,40).data
      let light=0,dark=0
      for(let i=0;i<pixels.length;i+=4){
        if(pixels[i+3]<120)continue
        if(pixels[i]>220&&pixels[i+2]>200)light++
        if(pixels[i]<45&&pixels[i+2]<65)dark++
      }
      if(!light||!dark||pixels[4*(20*40+20)+3])throw Error('Invalid plate rim '+[kind,light,dark])
    }
    state.target=saved
    state.extra=null
    draw()
    // Measure the remote reticle in canvas space, including its centre and opacity.
    const sight=count=>{
      const ctx=document.createElement('canvas').getContext('2d')
      let mark
      ctx.stroke=()=>{
        const {a,e,f}=ctx.getTransform()
        mark={x:e,y:f,scale:a,alpha:ctx.globalAlpha}
      }
      const group=Array.from({length:count},(_,i)=>({id:i+1}))
      Object.assign(group[1],{online:true,ink:'#ff0088',aim:{x:.6,y:.5,at:now}})
      view.otherSights(ctx,{...state,players:group},0,player.id,.016)
      if(ctx.getTransform().a!==1||ctx.globalAlpha!==1)throw Error('Reticle changed HUD drawing state')
      return mark
    }
    const small=sight(4),large=sight(5)
    if(small.x!==large.x||small.y!==large.y||small.scale!==1||small.alpha!==1||
       Math.abs(large.scale-.8)>.001||Math.abs(large.alpha-.9)>.001)throw Error('Crowded sight projection')
    if(document.querySelectorAll('#camera .laneShadow').length!==1)throw Error('Stale lane shadow')
    const wall=document.querySelector('#camera canvas[width="2304"][height="600"]')
    const sky=document.querySelector('#camera .sky')
    const sample=()=>wall.getContext('2d').getImageData(64,64,16,16).data.join()
    const first=sample()
    state.stage=2
    draw()
    state.stage=1
    draw()
    if(!wall.isConnected||sample()!==first)throw Error('Repeated lighting on weapon change')
    if(!sky.isConnected)throw Error('Unnecessary sky rebuild on weapon change')
    const shadow=view.yard.discShadow
    const transform=shadow.style.transform
    const original=state.target
    state.target={...original,x:.58}
    draw()
    if(shadow.hidden||shadow.style.transform===transform)throw Error('Shadow did not follow moving target')
    const reach=shadow.style.getPropertyValue('--cast')
    state.target={...original,y:.56}
    draw()
    if(!reach||shadow.style.getPropertyValue('--cast')===reach)throw Error('Static stand shadow')
    state.target=original
    for(const kind of Object.keys(ITEMS)){
      state.extra={id:kind,kind,x:.31,y:.5,depth:13}
      draw()
      const extra=view.yard.extra
      if(view.yard.extraShadow.hidden)throw Error('Missing extra shadow '+kind)
      if(extra.hidden||getComputedStyle(extra,':after').height==='0px')throw Error('Missing stand '+kind)
      if(kind==='skull'){
        if(Math.abs(size()-extra.getBoundingClientRect().width)>.01||!getComputedStyle(extra,':before').backgroundImage.includes('skull.svg'))
          throw Error('Skull must match regular size and have a skull centre '+[size(),extra.getBoundingClientRect().width,getComputedStyle(extra,':before').backgroundImage])
        if(window.saveLane)await window.saveLane(kind)
      }
    }
    state.extra=null
    player.buff=status('eagle')
    draw()
    if(!view.yard.extraShadow.hidden)throw Error('Extra shadow stayed visible')
    if(Math.abs(size()/normal-1.3)>.01)throw Error('Adlerauge scale')
    player.buff=status('wall')
    state.preview={...state.target,until:now+400}
    state.target=null
    draw()
    if(!view.yard.disc.matches('.preview:not([hidden])'))throw Error('Missing early outline')
    if(!shadow.hidden)throw Error('Shadow revealed a preview')
    state.preview=null
    draw()
    if(!view.yard.disc.hidden)throw Error('Outline stayed visible')
    for(const kind of ['flash','smoke','sway']){
      player.debuff=status(kind)
      draw()
      if(kind==='sway'){
        for(const zoom of [0,1,2]){
          view.zoom=zoom
          draw()
          const dx=.3*.038*Math.sin(600*.0051),dy=.3*.024*Math.sin(600*.0073)
          const aim=projectAim(view.point(performance.now()),view.yaw+dx,view.pitch+dy,view.f)
          if(Math.hypot(aim.dx,aim.dy)>.001||Math.abs(view.driftX-dx)+Math.abs(view.driftY-dy)>.00001)
            throw Error('Sway reticle and shot diverge')
        }
        view.zoom=0
      }else if(view.ctx.getImageData(640,250,1,1).data[3]<30)throw Error('Missing '+kind)
    }
    state.now=player.debuff.until
    draw()
    if(view.centerAim.x!==.5||view.centerAim.y!==.5)throw Error('Sway did not end')
    const {effectTimers,vision}=await import('/aimgott/perk-view.js')
    const fog=document.createElement('canvas').getContext('2d')
    vision(fog,300,150,{debuff:status('smoke')},now)
    const pixels=fog.getImageData(0,0,300,150).data
    let maxAlpha=0
    for(let i=3;i<pixels.length;i+=4)maxAlpha=Math.max(maxAlpha,pixels[i])
    if(maxAlpha<150||maxAlpha>217)throw Error('Incorrect smoke opacity '+maxAlpha)
    const {BUFFS,ATTACKS}=await import('/aimgott/perks.js')
    const banner=document.getElementById('activation')
    Object.assign(players[1],{name:'Bot 2',ink:'rgb(130, 212, 255)'})
    for(const kind of [...BUFFS,...ATTACKS]){
      player.buff=player.debuff=null
      if(BUFFS.includes(kind))player.buff=status(kind)
      else player.debuff={...status(kind),sourceId:players[1].id}
      effectTimers(player,{players,now})
      const by=banner.querySelector('bdi')
      if(player.buff?by:by?.textContent!=='Bot 2'||by.style.color!==players[1].ink)
        throw Error('Wrong sabotage source for '+kind)
      if(banner.hidden||banner.querySelector('strong').textContent!==ITEMS[kind].name||!banner.querySelector('p').textContent)
        throw Error('Effect description missing for '+kind)
    }
    player.buff={...status('eagle'),start:900}
    effectTimers(player,{players,now:3200})
    if(!banner.hidden||document.querySelectorAll('#effects div:not([hidden])').length!==2)
      throw Error('Overlapping status timers')
    player.otherBuffs=[status('wall'),status('magnet')]
    effectTimers(player,{players,now:3200})
    if(document.querySelectorAll('#effects div:not([hidden])').length!==4)throw Error('Missing parallel power timers')
    effectTimers(undefined,{players,now:3200})
    if(document.querySelector('#effects div:not([hidden])'))throw Error('Spectator received personal status')
    return tested
  },keys)
  assert.deepEqual(errors,[])
  console.log('PASS maps, synchronized selection, fixed lanes, yaw, pitch, zoom and '+checks+' plate positions')
}
async function soundRun(phone){
  // Observe the actual audio graph in both game frames, including the lobby.
  for(const frame of [game,phone]){
    await frame.locator('#audio').evaluate(async()=>{
      const {Soundtrack}=await import('/aimgott/audio.js')
      const {beat,trigger}=Soundtrack.prototype
      window.soundLog={beats:0,shots:[]}
      Soundtrack.prototype.beat=function(...args){
        if(this.ctx.state==='running'&&!this.muted)window.soundLog.beats++
        return beat.apply(this,args)
      }
      Soundtrack.prototype.trigger=function(name,gun,t){
        if(!['shoot','remoteShot'].includes(name))return trigger.call(this,name,gun,t)
        const ctx=this.ctx,make=ctx.createGain
        let level
        ctx.createGain=()=>level=make.call(ctx)
        try{trigger.call(this,name,gun,t)}
        finally{ctx.createGain=make}
        window.soundLog.shots.push({name,gun,level:level.gain.value})
      }
    })
  }
  const logFor=frame=>frame.locator('#audio').evaluate(()=>window.soundLog)
  await wait(async()=>(await logFor(game)).beats>0,'lobby music after host entry')
  await game.locator('.room-tabs .room-sound').click()
  const muted=(await logFor(game)).beats
  await sleep(900)
  assert.equal((await logFor(game)).beats,muted)
  await game.locator('.room-tabs .room-sound').click()
  await wait(async()=>(await logFor(game)).beats>muted,'unmuted music')
  await phone.locator('[data-side=t]').click()
  await wait(async()=>(await logFor(phone)).beats>0,'guest lobby music')
  await readyAll(browser)
  await game.locator('#start').click()
  await phone.locator('#range').click()
  await wait(()=>other.target,'first plate')
  const field=await phone.locator('#range').boundingBox()
  await guest.mouse.click(field.x+field.width*.1,field.y+field.height*.65)
  await wait(()=>state.players[1].misses===1,'remote miss')
  await sleep(350)
  const b=await phone.locator('#disc').boundingBox()
  await guest.mouse.click(b.x+b.width/2,b.y+b.height/2)
  await wait(()=>state.players[1].score===1,'remote hit')
  await sleep(400)
  for(const [frame,name,gain] of [[game,'remoteShot',.3],[phone,'shoot',1]]){
    const {shots}=await logFor(frame)
    assert.equal(shots.length,2,JSON.stringify(shots))
    for(const entry of shots){
      assert.equal(entry.name,name)
      assert.equal(entry.gun,'pistol')
      assert.ok(entry.level>=.955*gain-.00001&&entry.level<=gain+.00001)
    }
  }
  assert.deepEqual(errors,[])
  console.log('PASS lobby music, mute, one local and one 30% remote sound per miss and hit')
}
async function teamRun(phone){
  const late=process.argv.includes('--late')
  if(late)await game.locator('#range').evaluate(()=>{
    // Let each real host shot arrive just after the server retires its target.
    Element.prototype.requestPointerLock=()=>Promise.reject(new Error('unsupported'))
    const send=WebSocket.prototype.send
    WebSocket.prototype.send=function(data){
      const msg=JSON.parse(data)
      if(msg.type!=='shoot')return send.call(this,data)
      const release=event=>{
        const packet=JSON.parse(event.data)
        if(packet.type!=='state'||packet.state.target?.id===msg.targetId)return
        this.removeEventListener('message',release)
        send.call(this,data)
      }
      this.addEventListener('message',release)
    }
  })
  await game.locator('.room-tab').first().click()
  for(const f of [game,phone]){
    await f.locator('[aria-controls="room-page-help"]').click()
    await f.locator('details[data-topic=mode]:not([open])>summary').click()
  }
  assert(await phone.locator('#room-page-help #teamInfo').isHidden())
  for(const f of [game,phone])await f.locator('[aria-controls="room-page-0"]').click()
  await game.locator('#teams').check()
  await wait(()=>state.teams&&other.teams,'team switch')
  assert.ok(await phone.locator('#teams').isDisabled())
  await phone.locator('[data-side=ct]').click()
  await wait(()=>state.players.every(p=>p.side==='ct'),'both CT')
  await game.locator('#teamWarning').waitFor()
  assert.ok(await game.locator('#start').isDisabled())
  await phone.locator('[data-side=t]').click()
  await game.locator('#teamWarning').waitFor({state:'hidden'})
  await game.locator('.room-tab').getByText('Regeln',{exact:true}).click()
  await game.locator('#roundGoal').fill('1')
  await wait(()=>other.custom?.goal===1,'team goal')
  await readyAll(browser)
  await game.locator('#start').click()
  await phone.locator('#range').click()
  await wait(()=>state.target&&other.target?.id===state.target.id,'team target')
  assert.equal(await phone.locator('#scoreLabel').textContent(),'Team T')
  assert.equal(await game.locator('#standings div').count(),2)
  if(late){
    // Both targets are stationary. Measure the first before the narrow
    // release window so a layout round trip cannot run past expiry.
    const box=()=>game.locator('#disc:visible').boundingBox()
    const fire=b=>host.mouse.click(b.x+b.width/2,b.y+b.height/2)
    const firstId=state.target.id,firstBox=await box()
    // Click near the end of the six-second slot, within the client's reply window.
    await wait(()=>state.now-state.startAt>=5300,'last 700 ms of first slot')
    assert.equal(state.target?.id,firstId)
    await fire(firstBox)
    await game.locator('#lateShot:text("Ziel abgelaufen")').waitFor()
    assert.equal(await phone.locator('#lateShot').textContent(),'')
    await wait(()=>state.target&&other.target?.id===state.target.id,'next target')
    await fire(await box())
  }
  // The socket observer can see the target one frame before the guest does.
  const b=await wait(()=>phone.locator('#disc:visible').boundingBox(),'visible team target')
  await guest.mouse.click(b.x+b.width/2,b.y+b.height/2)
  await wait(()=>state.winners[0]==='t'&&other.nextStageAt,'team victory')
  if(late){
    const name=game.locator('#lateShot bdi')
    await name.waitFor()
    assert.equal(await name.textContent(),other.players[1].name)
    assert.ok(await name.evaluate((el,color)=>getComputedStyle(el).color.replaceAll(' ','')===parent.PARTY.playerInk(color),other.players[1].color))
    assert.equal(await phone.locator('#lateShot').textContent(),'')
    assert.equal(state.players[0].shots,0)
    assert.equal(state.players[0].cooldownUntil,0)
    await snap(host,'late')
  }
  await game.locator('#change:visible').waitFor()
  assert.match(await game.locator('#change').textContent(),/Team T gewinnt/)
  await snap(host,'team-win')
  for(let leg=2;leg<=6;leg++){
    await wait(()=>other.leg===leg&&other.target,'team leg '+leg)
    const plate=await wait(()=>phone.locator('#disc:visible').boundingBox(),'visible team target '+leg)
    await guest.mouse.click(plate.x+plate.width/2,plate.y+plate.height/2)
    await wait(()=>other.winners.length===leg,'phone team winner')
  }
  await wait(()=>state.phase==='finished','teams finished')
  assert.deepEqual(state.places,[[state.players[1].id],[state.players[0].id]])
  await game.locator('#finishReport:visible').click()
  await game.locator('#reportTitle:text("Endstand")').waitFor()
  assert.equal(await game.locator('.lc-hero .champ').textContent(),'Team T')
  await game.locator('#details').click()
  assert.match(await game.locator('#statistics').textContent(),/Fehlschüsse/)
  if(late){
    assert.match(await game.locator('#statistics').textContent(),/Schon getroffen 1 · Ziel abgelaufen 1/)
    assert.equal(other.lateCounts,undefined)
    assert.equal(await game.locator('#lateShot').textContent(),'')
    console.log('PASS private late shots, winner color, expiry and separate personal counts')
  }
  await game.locator('#statistics button').first().click()
  await snap(host,'team-final')
  assert.deepEqual(errors,[])
  console.log('PASS team lobby, side selection, scoring, synchronized victories and team ceremony')
}
async function customRun(phone){
  await game.locator('.room-tab').first().click()
  await game.locator('[data-mode=chaos]').click()
  await phone.locator('[data-mode=chaos][aria-pressed=true]').waitFor()
  for(const frame of [game,phone]){
    await frame.locator('.room-tab').getByText('Hilfe',{exact:true}).click()
    await frame.locator('[data-topic=options]>summary').click()
    await frame.locator('[data-topic=extra]>summary').click()
    const rows=frame.locator('#guideItems tbody tr')
    assert.equal(await rows.count(),11)
    assert.ok(await rows.evaluateAll(items=>items.every(r=>r.cells.length===3)))
    assert.match(await rows.nth(0).innerText(),/Buff.*bis Rundenende/s)
    assert.match(await rows.nth(3).innerText(),/Debuff.*bis Rundenende/s)
    assert.match(await rows.nth(8).innerText(),/Gemischt/)
  }
  await game.locator('#guideItems').scrollIntoViewIfNeeded()
  await snap(host,'custom-setup')
  const start=await game.locator('#start').boundingBox()
  assert.ok(start.y>=0&&start.y+start.height<=host.viewportSize().height,'start stays in view')
  for(const frame of [game,phone])await frame.locator('.room-tab').getByText('Einstellungen',{exact:true}).click()
  assert.equal(await game.locator('#back,#applyRules,#closeRules').count(),0)
  assert.deepEqual(await game.locator('[data-side]').allTextContents(),['CT Counter Terrorist','T Terrorist'])
  assert.deepEqual(await game.locator('[data-side] b').evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).color)),
    ['rgb(157, 218, 255)','rgb(255, 194, 87)'])
  for(const [mode,count,rate] of [['arcade',8,'2'],['chaos',11,'2'],['escalation',11,'4'],['classic',0,'2']]){
    await game.locator('[data-mode='+mode+']').click()
    for(const frame of [game,phone]){
      await frame.locator('[data-mode='+mode+'][aria-pressed=true]').waitFor()
      assert.equal(await frame.locator('#roundGoal').inputValue(),mode==='classic'?'3':'5')
      assert.equal(await frame.locator('#ruleGroups input:checked').count(),count)
      assert.deepEqual(await frame.locator('.frequency input').evaluateAll(nodes=>nodes.map(n=>n.value)),[rate,rate,rate])
    }
  }
  await game.locator('#openRules').click()
  assert.equal(state.mode,'classic')
  await snap(host,'classic-rules')
  await game.locator('#roundGoal').fill('0')
  await game.locator('#roundGoal').blur()
  assert.equal(state.mode,'classic')
  assert.equal(await game.locator('#roundGoal').inputValue(),'3')
  await game.locator('#more').click()
  await wait(()=>other.custom?.goal===4,'stepper updates guest')
  await game.locator('#less').click()
  await wait(()=>other.custom?.goal===3,'stepper decreases goal')
  await game.locator('#ruleGroups input[value=smoke]').check()
  await wait(()=>other.custom?.enabled.includes('smoke'),'immediate checkbox change')
  await game.locator('.room-tab').getByText('Einstellungen',{exact:true}).click()
  await game.locator('[data-mode=classic]').click()
  await game.locator('[data-mode=classic][aria-pressed=true]').waitFor()
  await game.locator('#openRules').click()
  assert.equal(await game.locator('#ruleGroups input:checked').count(),0)
  assert.equal(await game.locator('#rate-buffs').inputValue(),'2')
  await game.locator('#rate-buffs').press('End')
  await game.locator('#rate-attacks').press('Home')
  await game.locator('#rate-specials').press('ArrowRight')
  await game.locator('#customTitle').click()
  await snap(host,'frequencies')
  await game.locator('#roundGoal').fill('1')
  for(const kind of ['gold','magnet'])await game.locator('#ruleGroups input[value='+kind+']').check()
  await snap(host,'custom')
  await wait(()=>other.custom?.goal===1&&other.custom.enabled.length===2,'custom rules on guest')
  await phone.locator('#openRules').click()
  assert.equal(await phone.locator('#roundGoal').isDisabled(),true)
  assert.equal(await phone.locator('#ruleGroups input[type=checkbox]:disabled').count(),11)
  assert.equal(await phone.locator('#ruleGroups input[type=range]:disabled').count(),3)
  assert.equal(await game.locator('#guideItems tr[data-active=true]').count(),2)
  assert.deepEqual(other.custom.enabled,['magnet','gold'])
  const rates={buffs:2,attacks:.25,specials:1.5}
  assert.deepEqual(other.custom.rates,rates)
  await phone.locator('#roundGoal:disabled').waitFor()
  assert.equal(await phone.locator('#roundGoal').inputValue(),'1')
  assert.equal(await phone.locator('#ruleGroups input:checked').count(),2)
  assert.deepEqual(await phone.locator('.frequency output').allTextContents(),['Sehr häufig · 2×','Sehr selten · 0,25×','Häufig · 1,5×'])
  await snap(guest,'custom-mobile')
  await readyAll(browser)
  await phone.locator('#roundGoal:disabled').waitFor()
  await game.locator('#start').click()
  await phone.locator('#customRules').waitFor({state:'hidden'})
  await phone.locator('#range').click()
  await wait(()=>state.extra?.kind==='magnet'&&other.target,'configured power')
  assert.deepEqual(other.custom.rates,rates)
  assert.equal(await phone.locator('#goal').textContent(),'/1')
  const b=await wait(()=>phone.locator('#disc:visible').boundingBox(),'visible custom target')
  await guest.mouse.click(b.x+b.width/2,b.y+b.height/2)
  await wait(()=>state.unlock==='gold'&&other.nextStageAt,'one point wins')
  await wait(()=>state.leg===2&&other.extra?.kind==='gold','selected special only')
  assert.deepEqual(errors,[])
  console.log('PASS custom rules, host editing, guest view, selected powers, score and unlock')
}
async function effectRun(phone,kind){
  await game.locator('#openRules').click()
  await game.locator('#roundGoal').fill('1')
  await game.locator('#ruleGroups input[value='+kind+']').check()
  await wait(()=>other.custom?.enabled.length===1,'one selected effect')
  await readyAll(browser)
  await game.locator('#start').click()
  await phone.locator('#range').click()
  await wait(()=>other.extra?.kind===kind,'selected effect')
  await phone.locator('#extra:visible').waitFor()
  const b=await phone.locator('#extra').boundingBox()
  await guest.mouse.click(b.x+b.width/2,b.y+b.height/2)
  const outgoing=kind==='smoke'
  const recipient=outgoing?game:phone
  const timer=recipient.locator(outgoing?'#debuff':'#buff')
  const banner=recipient.locator('#activation')
  await banner.waitFor()
  assert.equal(await banner.getAttribute('data-effect'),outgoing?'debuff':'buff')
  assert.match(await banner.locator('p').textContent(),outgoing?/Rauch/:/30 %/)
  assert.equal(await timer.getAttribute('data-kind'),kind)
  const first=await timer.locator('time').textContent()
  assert.equal(first,'bis Rundenende')
  if(outgoing){
    await phone.locator('#activation[data-effect=attack]').waitFor()
    const shooter=other.players[1]
    assert.equal(state.players[0].debuff.sourceId,shooter.id)
    for(const source of [banner.locator('bdi'),timer.locator('bdi'),phone.locator('#activation bdi')]){
      assert.equal(await source.textContent(),shooter.name)
      assert.ok(await source.evaluate((el,color)=>!el.translate&&
        getComputedStyle(el).color.replaceAll(' ','')===parent.PARTY.playerInk(color),shooter.color))
    }
    assert.ok(await phone.locator('#attack').isVisible())
    assert.ok(await phone.locator('#debuff').isHidden())
  }else assert.ok(await game.locator('#activation').isHidden())
  await sleep(420)
  await Promise.all([snap(host,kind+'-host'),snap(guest,kind+'-phone')])
  await banner.waitFor({state:'hidden',timeout:2400})
  assert.ok(await timer.isVisible())
  if(outgoing)assert.equal(await timer.locator('bdi').textContent(),other.players[1].name)
  await sleep(9000)
  assert.ok(await timer.isVisible())
  const plate=await wait(()=>phone.locator('#disc').boundingBox(),'visible plate to finish leg')
  await guest.mouse.click(plate.x+plate.width/2,plate.y+plate.height/2)
  await wait(()=>other.nextStageAt,'effect leg complete')
  // Both clients render the round transition on their own animation frame.
  await Promise.all([timer.waitFor({state:'hidden'}),phone.locator('#attack').waitFor({state:'hidden'})])
  assert.deepEqual(errors,[])
  console.log('PASS activation, recipients, timer and expiry',kind)
}
async function powerRun(phone){
  for(const mode of ['arcade','chaos','escalation']){
    await game.locator('[data-mode='+mode+']').click()
    await phone.locator('[data-mode='+mode+'][aria-pressed=true]:disabled').waitFor()
  }
  await game.locator('[data-map=random]').click()
  await wait(()=>other.map==='random','random maps')
  await snap(host,'powers')
  await snap(guest,'powers-mobile')
  await readyAll(browser)
  await game.locator('#start').click()
  await phone.locator('#range').click()
  await phone.locator('#goal').waitFor()
  await wait(()=>state.goal===5&&other.goal===5,'five point goal')
  const unlocked=new Set()
  for(let leg=1;leg<=6;leg++){
    await wait(()=>other.leg===leg&&other.extra&&state.extra?.id===other.extra.id,'extra '+leg,12000)
    if(leg>1)assert.equal(other.extra.kind,other.specials.at(-1))
    assert.equal(other.specials.length,leg-1)
    if(leg===1){
      await Promise.all([snap(host,'power-target'),snap(guest,'power-target-mobile')])
      const box=await phone.locator('#extra').boundingBox()
      await guest.mouse.click(box.x+box.width/2,box.y+box.height/2)
      await wait(()=>other.lastHit?.item&&state.lastHit?.id===other.lastHit.id,'pickup on both screens',2000)
      const picked=other.lastHit.kind
      const target=['smoke','flash','sway'].includes(picked)?game.locator('#debuff'):phone.locator('#buff')
      await target.waitFor()
      await Promise.all([snap(host,'power-active'),snap(guest,'power-active-mobile')])
    }
    for(let i=0;i<5;i++){
      await wait(()=>other.target&&other.now>other.players[1].cooldownUntil+120,'weapon ready for plate',11000)
      const score=other.players[1].score
      await phone.locator('#disc:visible:not(.preview)').waitFor()
      const b=await phone.locator('#disc').boundingBox()
      await guest.mouse.click(b.x+b.width/2,b.y+b.height/2)
      await wait(()=>other.players[1].score===score+1,'regular hit '+leg+' / '+i,2000)
    }
    await phone.locator('#change:visible').waitFor()
    if(leg<6){
      assert.equal(state.unlock,other.unlock)
      assert.ok(!unlocked.has(other.unlock))
      unlocked.add(other.unlock)
      assert.match(await phone.locator('.unlock').textContent(),/^Ab sofort mit /)
      assert.ok((await phone.locator('.explain').textContent()).length>12)
      if(leg===1){
        await snap(host,'unlock')
        await snap(guest,'unlock-mobile')
      }
    }
  }
  await wait(()=>state.phase==='finished','end of power match')
  assert.equal(unlocked.size,5)
  assert.equal(state.players[1].score,30)
  assert.deepEqual(errors,[])
  console.log('PASS modes, pickup, effects and six rounds with unlock order',...unlocked)
}
async function run(){
  const url=await wait(()=>log.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0],'server',60000)
  browser=await chromium.launch({channel:'chrome',headless:true})
  host=await browser.newPage({viewport:{width:1366,height:840}})
  watch(host)
  await host.goto(url)
  await host.click('[data-game=aimgott] .enter')
  game=host.frameLocator('iframe')
  await openOptions(host)
  await game.locator('#start:enabled').waitFor()
  await game.locator('[data-map]').evaluateAll(async buttons=>{
    for(const button of buttons){
      const url=getComputedStyle(button).backgroundImage.match(/url\("([^"]+)"\)/)?.[1]
      if(!url)throw Error('Missing map preview '+button.dataset.map)
      const preview=new Image()
      preview.src=url
      await preview.decode()
    }
  })
  if(process.argv.includes('--gamepad'))return gamepadRun()
  guest=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  // Exercise the absolute mouse fallback on the second PC.
  await guest.addInitScript(()=>{Element.prototype.requestPointerLock=()=>Promise.reject(new Error('unsupported'))})
  watch(guest)
  await guest.goto(url.replace('127.0.0.1','localhost')+'?spiel=aimgott')
  await guest.fill('#nick','Kira')
  await guest.click('#saveName')
  const phone=guest.frameLocator('iframe')
  await wait(()=>state?.players.length===2,'phone')
  await openOptions(guest)
  assert.equal(state.map,'yard')
  assert.ok(await phone.locator('[data-map=kasbah]').isDisabled())
  if(process.argv.includes('--maps'))return mapRun(url,phone)
  if(process.argv.includes('--sound'))return soundRun(phone)
  if(process.argv.includes('--teams')||process.argv.includes('--late'))return teamRun(phone)
  if(process.argv.includes('--custom'))return customRun(phone)
  if(process.argv.includes('--effects'))return effectRun(phone,process.argv.includes('--sabotage')?'smoke':'eagle')
  if(process.argv.includes('--powers'))return powerRun(phone)
  const shuffle=process.argv.includes('--random')
  if(shuffle){
    await game.locator('[data-map=random]').click()
    await phone.locator('[data-map=random][aria-pressed=true]').waitFor()
  }else if(process.argv.includes('--bots')||process.argv.includes('--kasbah')){
    await game.locator('[data-map=kasbah]').click()
    await phone.locator('[data-map=kasbah][aria-pressed=true]').waitFor()
    assert.equal(other.map,'kasbah')
  }
  await phone.locator('[data-side=t]').click()
  await wait(()=>state.players[1].side==='t','side')
  for(const frame of [game,phone])await frame.locator('#room-page-2').scrollIntoViewIfNeeded()
  assert.equal(await phone.locator('#botControls').isVisible(),false)
  async function setBotLevel(index,level){
    const row=game.locator('#players .bot').nth(index)
    const field=row.locator('select')
    await field.waitFor({state:'attached'})
    if(!await field.isVisible())await row.locator('.room-seat-toggle').click()
    await field.selectOption(String(level))
  }
  for(const level of [0,1,2]){
    await game.locator('#addBot').click()
    await wait(()=>other?.players.length===3+level,'add bot')
    await setBotLevel(level,level)
    await wait(()=>other?.players[2+level]?.botLevel===level,'bot on both screens')
  }
  assert.deepEqual(await phone.locator('#players .bot small:last-child').allTextContents(),['Leicht','Mittel','Schwer'])
  await snap(host,'bots')
  await snap(guest,'phone-bots')
  await setBotLevel(0,1)
  await wait(()=>other.players[2].botLevel===1,'level change')
  if(process.argv.includes('--bots')){
    await readyAll(browser)
    await game.locator('#start').click()
    await game.locator('#viewport[data-scene=kasbah] #camera canvas').first().waitFor()
    await wait(()=>state.target,'first plate')
    await wait(()=>other.players.some(p=>p.botLevel!=null&&p.aim),'bot aiming')
    await Promise.all([snap(host,'kasbah'),snap(guest,'phone-kasbah')])
    await wait(()=>state.lastHit&&state.lastHit.id===other.lastHit?.id,'synchronized bot hit')
    const winner=state.players.find(p=>p.id===state.lastHit.playerId)
    assert.ok(winner.botLevel!=null&&winner.score===1)
    await Promise.all([snap(host,'bot-hit'),snap(guest,'phone-bot-hit')])
    await wait(()=>state.leg===2&&other.leg===2,'bot round win',25000)
    assert.ok(state.winners[0]&&state.winners[0]===other.winners[0])
    console.log('PASS synchronized bot hit and round win')
    return
  }
  for(let n=3;n>0;n--){
    await game.locator('.removeBot').last().click()
    await wait(()=>other.players.length===n+1,'remove bot')
  }
  for(const frame of [game,phone])await frame.locator('.room-tab').first().click()
  await phone.locator('#speed').fill('5')
  await phone.locator('#value').fill('1.7')
  await phone.locator('#value').blur()
  await game.locator('#value').fill('3.2')
  await game.locator('#value').blur()
  await host.frameLocator('#game iframe').locator('.room-player-keys').click()
  await host.click('#keyRows [data-action=zoom] [data-slot="0"]')
  await host.keyboard.press('v')
  await host.click('#keyDone')
  assert.equal(await game.locator('#zoomKey').textContent(),'V')
  await game.locator('.room-tabs .room-sound').click()
  assert.equal(await game.locator('.room-tabs .room-sound').getAttribute('aria-pressed'),'false')
  await game.locator('.room-tabs .room-sound').click()
  await host.bringToFront()
  await snap(host,'intro')
  await snap(guest,'phone-intro')
  // Measure the actual reticle, including the scale of the main game view.
  const preview=game.locator('#testField')
  const fieldBox=await preview.boundingBox()
  const reticle=()=>reticleX(preview)
  const middle=await reticle()
  assert.ok(Math.abs(middle-fieldBox.width/2)<=1)
  await host.mouse.move(fieldBox.x+fieldBox.width/2,fieldBox.y+fieldBox.height/2)
  await host.mouse.down()
  await wait(()=>preview.evaluate(el=>document.pointerLockElement===el),'practice mouse capture')
  const moveTest=()=>preview.evaluate(()=>document.dispatchEvent(new MouseEvent('mousemove',{movementX:60})))
  await moveTest()
  const delta=await reticle()-middle
  assert.ok(delta>20&&delta<60,'practice moves at 3.2, got '+delta)
  await host.mouse.up()
  await wait(()=>preview.evaluate(()=>!document.pointerLockElement),'practice release')
  await game.locator('#value').fill('6.4')
  await game.locator('#value').blur()
  assert.equal(await game.locator('#testSpeed').textContent(),'6,4')
  assert.equal(await reticle(),middle)
  await preview.evaluate(el=>el.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',isPrimary:true,movementX:60})))
  assert.ok(Math.abs((await reticle()-middle)-delta*2)<3,'preview uses live sensitivity')
  await game.locator('#value').fill('3.2')
  await game.locator('#value').blur()
  assert.ok(!messages.some(m=>m.type==='shoot'||m.type==='start'))
  await guest.reload()
  await openOptions(guest)
  await wait(async()=>await phone.locator('#value').inputValue()==='1.7','local sensitivity')
  assert.equal(await game.locator('#value').inputValue(),'3.2')
  await host.bringToFront()
  await readyAll(browser)
  await game.locator('#start').click()
  const locked=()=>game.locator('#range').evaluate(el=>document.pointerLockElement===el)
  await wait(locked,'mouse capture')
  await phone.locator('#range').click()
  // The switch from countdown to the live round closes the settings panel.
  // Keep the following open/close and mouse recapture in a single phase.
  await wait(()=>state?.phase==='running','live round')
  await game.locator('#count').waitFor({state:'hidden'})
  // Unlocking the pointer must not cause a settings popup on either client.
  await game.locator('#range').evaluate(()=>document.exitPointerLock())
  await game.locator('#tune:visible').waitFor()
  assert.equal(await game.locator('#settings').isVisible(),false)
  assert.equal(await phone.locator('#settings').isVisible(),false)
  await game.locator('#tune').click()
  assert.equal(await game.locator('#controls #settings').isVisible(),true)
  const slider=await game.locator('#settings').boundingBox()
  const field=await game.locator('#range').boundingBox()
  assert.ok(slider.y>=field.y+field.height,'settings must stay clear of targets')
  await game.locator('#tune').click()
  await game.locator('#resume').click()
  await wait(locked,'mouse recapture')
  assert.equal(await game.locator('#settings').isVisible(),false)
  await wait(()=>state?.target&&state.target.id===other?.target?.id,'simultaneous target')
  await wait(()=>other.players[0].aim,'host aim on phone')
  const hasAimColor=async (player,point,radius)=>phone.locator('#range').evaluate((canvas,{player,point,radius})=>{
    const f=Math.min(canvas.clientWidth*.685,canvas.clientHeight*1.35)
    const scale=canvas.width/canvas.clientWidth
    const x=canvas.width/2+(point.x-.5)*2*f*scale,y=canvas.height/2+(point.y-.5)*1.125*f*scale
    const r=radius*scale
    const {data}=canvas.getContext('2d').getImageData(x-r,y-r,2*r,2*r)
    const rgb=parent.PARTY.playerInk(player.color).match(/\d+/g).map(Number)
    let pixels=0
    for(let i=0;i<data.length;i+=4){
      if(data[i+3]>100&&rgb.every((v,k)=>Math.abs(data[i+k]-v)<6))pixels++
    }
    return pixels>12
  },{player,point,radius})
  await wait(()=>hasAimColor(other.players[0],other.players[0].aim,13),'remote sight rendered on phone')
  await snap(host,'pistol')
  await snap(guest,'phone')
  const guestShot=async()=>{
    const hit=other.players[1].score
    await wait(()=>state.target?.id&&other.target?.id===state.target.id,'same target on phone')
    const box=await wait(()=>phone.locator('#disc:visible').boundingBox(),'visible target on phone')
    assert.ok(box&&box.x>0&&box.y>0&&box.x+box.width<390)
    await guest.mouse.click(box.x+box.width/2,box.y+box.height/2)
    await wait(()=>other.players[1].score===hit+1,'mouse hit',1800)
  }
  await guestShot()
  await wait(()=>!state.target,'pistol tap on both screens')
  assert.equal(state.lastHit.playerId,other.players[1].id)
  await wait(()=>hasAimColor(other.players[1],other.lastHit,66),'colored hit at target',600)
  await Promise.all([snap(host,'hit'),snap(guest,'phone-hit')])
  if(process.argv.includes('--sights')){
    // A stationary mouse inside the range keeps sharing its aim every 350 ms.
    await guest.mouse.move(4,4)
    await wait(()=>!state.players[1].aim,'mouse aim expires')
    assert.deepEqual(errors,[])
    console.log('PASS remote aim, mouse hit color and expiry')
    return
  }
  // Move the real game camera with relative pointer deltas. Only shoot when the
  // projected disc covers the reticle. Never change the game or server state.
  // Pointer recapture can produce a real mouse delta in Edge. Aim from
  // the current rendered camera, even after switching focus to the phone.
  const camera=()=>game.locator('#camera').evaluate(el=>el.style.transform)
  async function hit(zoom=1){
    const target=await wait(()=>state.target,'spawn',8000)
    const kills=state.players[0].score
    // Track the first turn of the path. Only fire if the actual rendered
    // moving plate reaches that point while the sight is on it.
    const x=target.x+(target.motion?.dx||0),y=target.y+(target.motion?.dy||0)
    const a=Math.atan((x-.5)*2),b=Math.atan((y-.5)*1.125*Math.cos(a))
    const speed=.022*3.2*Math.PI/180/zoom
    await wait(()=>state.now>=state.players[0].cooldownUntil+75,'weapon ready')
    const field=await game.locator('#range').boundingBox()
    await wait(async()=>{
      const pose=await camera()
      const yaw=Number(pose.match(/rotateY\(([^r]+)rad/)[1])
      const pitch=-Number(pose.match(/rotateX\(([^r]+)rad/)[1])
      const dx=Math.round((a-yaw)/speed),dy=Math.round((b-pitch)/speed)
      if(dx||dy){
        await game.locator('#range').evaluate((el,[x,y])=>{
          document.dispatchEvent(new MouseEvent('mousemove',{movementX:x,movementY:y}))
        },[dx,dy])
        return false
      }
      const disk=await game.locator('#disc').boundingBox()
      return disk&&Math.abs(disk.x+disk.width/2-field.x-field.width/2)<2.5&&Math.abs(disk.y+disk.height/2-field.y-field.height/2)<2.5
    },'crosshair and projected target',target.motion?target.motion.period+750:1800)
    await host.mouse.down()
    await host.mouse.up()
    await wait(()=>state.players[0].score===kills+1,'ray hit',2000)
  }
  const played=new Set()
  for(let leg=1;leg<=6;leg++){
    const stage=Math.ceil(leg/2),moving=leg%2===0
    await wait(()=>state.leg===leg&&state.target,'round '+leg)
    if(shuffle){
      assert.notEqual(state.map,'random')
      assert.ok(!played.has(state.map))
      played.add(state.map)
      await phone.locator('#viewport[data-scene='+state.map+']').waitFor()
      assert.equal(other.map,state.map)
    }
    assert.equal(state.stage,stage)
    assert.equal(!!state.target.motion,moving)
    await wait(async()=>await game.locator('#number').textContent()===String(leg),'HUD round '+leg)
    assert.equal(await game.locator('#mode').textContent(),moving?'Bewegt':'Statisch')
    assert.equal(await game.locator('#zoom').textContent(),'Zoom')
    assert.equal(await phone.locator('#zoom').textContent(),'Zoom')
    assert.equal(await game.locator('#settings').isVisible(),false)
    assert.equal(await phone.locator('#settings').isVisible(),false)
    await wait(async()=>await game.locator('#metres').textContent()===state.target?.depth+' m','target distance')
    if(leg===2){
      const before=await phone.locator('#disc').boundingBox()
      await sleep(350)
      const after=await phone.locator('#disc').boundingBox()
      assert.ok(Math.abs(after.x-before.x)>6,'phone shows movement between frames')
      await snap(host,'moving')
      await guestShot()
      await wait(()=>!state.target,'moving tap on both screens')
    }
    if(leg===3){
      await snap(host,'rifle')
      assert.equal(await game.locator('#status').textContent(),'M4')
      assert.equal(await phone.locator('#status').textContent(),'Kalaschnikow')
      await guestShot()
      await wait(()=>!state.target,'rifle tap on both screens')
    }
    if(leg===5){
      assert.equal(await game.locator('#status').textContent(),'AWP')
      await snap(host,'awp')
      await phone.locator('#disc:visible').waitFor()
      const size=async()=>(await phone.locator('#disc').boundingBox()).width
      const normal=await size()
      await phone.locator('#zoom').click()
      await wait(async()=>await size()>normal*2,'phone zoom 1')
      await phone.locator('#zoom').click()
      await wait(async()=>await size()>normal*4,'phone zoom 2')
      await phone.locator('#zoom').click()
      await wait(async()=>Math.abs(await size()-normal)<.5,'phone zoom reset')
      await host.mouse.down({button:'right'});await host.mouse.up({button:'right'})
      assert.equal(await game.locator('#zoom').textContent(),'Zoom 1×')
      await host.keyboard.press('v')
      assert.equal(await game.locator('#zoom').textContent(),'Zoom 2×')
      await snap(host,'scope')
      await host.keyboard.press('v')
      assert.equal(await game.locator('#zoom').textContent(),'Zoom')
      await host.keyboard.press('v')
      await phone.locator('#zoom').click()
    }
    if(leg===6)await host.keyboard.press('v')
    for(let i=0;i<3;i++)await hit(stage===3?2.25:1)
    await game.locator('#change:visible').waitFor()
    if(shuffle&&leg<6){
      const title=await game.locator('[data-map='+state.nextMap+']').textContent()
      assert.ok((await game.locator('#change small').textContent()).includes(title))
    }
    assert.match(await game.locator('#change').textContent(),new RegExp('gewinnt Runde '+leg))
    if(leg===1)await snap(host,'change')
  }
  await wait(()=>state.phase==='finished','result')
  await wait(async()=>!(await locked()),'mouse released')
  await game.locator('#nextAward').waitFor()
  assert.equal(state.report.awards[0].name,'Rundensieger')
  assert.ok(state.report.awards.some(a=>a.name==='Meisterschütze'&&a.result==='100 %'&&a.honor&&a.points===0))
  assert.deepEqual(other.report.awards,state.report.awards)
  await phone.locator('#nextAward').click()
  await game.locator('#medals .lc-medal').first().waitFor()
  for(let i=1;i<=state.report.awards.length;i++)await game.locator('#nextAward').click()
  await phone.locator('.lc-show[data-stage="2"]').waitFor()
  assert.equal(await game.locator('#ranks .first span:last-child').textContent(),'18')
  await game.locator('#details').click()
  assert.equal(await game.locator('#statTable tbody tr').count(),2)
  const stats=game.locator('#statTable .aimStats')
  assert.equal(await stats.locator('tbody tr.own td').nth(4).locator('small').textContent(),'6/6')
  assert.match(await stats.innerText(),/Trefferquote/)
  await phone.locator('#details').click()
  await phone.locator('#statTable .aimStats').waitFor()
  assert.ok(await phone.locator('#statTable').evaluate(n=>n.scrollWidth<=n.clientWidth+1))
  await phone.locator('#statistics button').click()
  await game.locator('#statistics button').click()
  await snap(host,'result')
  await snap(guest,'phone-result')
  await host.bringToFront()
  assert.deepEqual(state.players.map(p=>p.score),[18,3])
  assert.equal(state.winners.length,6)
  assert.equal(messages.filter(m=>m.type==='shoot'&&Number.isFinite(m.aimAt)).length,9)
  await readyAll(browser)
  await game.locator('#again').click()
  await wait(()=>state.phase==='countdown','replay')
  await wait(locked,'mouse capture on rematch')
  assert.equal(await game.locator('#zoom').textContent(),'Zoom')
  assert.equal(state.players[0].score,0)
  assert.deepEqual(errors,[])
  console.log('PASS reticle test and live sensitivity, PC pointer lock, mouse fallback, reload, CT/T, 6 rounds, motion, AWP zoom reset, remapped key, results and rematch')
}
run().catch(e=>{console.error(e,errors,{phase:state?.phase,stage:state?.stage,leg:state?.leg,log:log.slice(-180),last:messages.slice(-3)});process.exitCode=1})
 .finally(async()=>{server.kill();await browser?.close()})
