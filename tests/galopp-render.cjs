// Replay fixed server snapshots over the real party connection, without changing game clocks.
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const assert=require('node:assert/strict')
const exe=process.argv[2]&&require('node:path').resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const errors=[]
let browser
async function test(){
  const address=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('No address')),60000)
    server.once('error',e=>{clearTimeout(timer);reject(e)})
    server.stderr.on('data',d=>errors.push(String(d)))
    server.stdout.on('data',d=>{
      const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
      if(url){clearTimeout(timer);resolve(url)}
    })
  })
  browser=await chromium.launch({channel:process.env.LANCADE_BROWSER||'chrome',headless:true})
  // ui.js enables in-game touch for the Android handheld runtime.
  const page=await browser.newPage({hasTouch:true,
    userAgent:'Mozilla/5.0 (Linux; Android 13; wv) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36 LANcadeHandheld/1'})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  page.setDefaultTimeout(8000)
  let socket,base,replay=false,jumps=0
  await page.routeWebSocket('**/socket/galopp',ws=>{
    socket=ws
    const upstream=ws.connectToServer()
    ws.onMessage(data=>{
      if(!replay)upstream.send(data)
      else if(JSON.parse(data).type==='jump')jumps++
    })
    upstream.onMessage(data=>{
      if(replay)return
      const msg=JSON.parse(data)
      if(msg.type==='state')base=msg.state
      ws.send(data)
    })
  })
  await page.goto(address)
  await page.click('[data-game=galopp] .enter')
  await page.frameLocator('#game iframe').locator('#course:enabled').waitFor()
  replay=true
  const game=page.frames().find(f=>f.url().includes('/galopp/'))
  await checkTiming(game,page,socket,base)
  const cue=game.locator('#jumpCue')
  let startAt=10000
  async function send(ms,jumping=false,boost=0){
    const state=structuredClone(base)
    startAt+=10000
    Object.assign(state,{phase:'race',startAt,now:startAt+2000,endAt:startAt+100000})
    // Let the client's 105 ms prediction cap settle at the requested distance.
    const distance=state.hurdles[0]-(20*(ms+105)+4*boost)/1000
    Object.assign(state.players[0],{speed:boost?24:20,turboUntil:boost?state.now+boost:0,
      cruise:20,distance,jumpAt:jumping?state.now:null})
    socket.send(JSON.stringify({type:'state',state}))
    await game.waitForFunction(pct=>Math.abs(parseFloat(document.querySelector('#markers .you')?.style.left)-pct)<.0001,
      distance/state.trackLength*100)
  }
  // 70 ms of turbo left after the prediction cap. Constant-speed cues would
  // falsely report "jump" at 700 ms and "perfect" at 455 ms.
  await send(700,false,175)
  await game.waitForFunction(m=>parseInt(document.querySelector('#metres').textContent)>=m,base.hurdles[0]-15)
  assert.equal(await game.locator('#turbo.boost').count(),1)
  assert.equal(await game.locator('#jump.now, #jumpCue.now:visible').count(),0)
  await send(455,false,175)
  await game.waitForFunction(()=>Math.abs(parseFloat(document.querySelector('#jumpCue.now')?.style.getPropertyValue('--pin'))-185*100/515)<.001)
  assert.equal(await game.locator('#jumpCue.sweet').count(),0)
  for(const [width,height] of [[320,640],[375,760],[844,390],[832,328],[1280,800],[1920,1080]]){
    await page.setViewportSize({width,height})
    for(const [ms,grade] of [[570,'safe'],[380,'sweet'],[250,'safe'],[160,'risk']]){
      await send(ms)
      await game.waitForFunction(pin=>{
        const el=document.querySelector('#jumpCue.now:not([hidden])')
        return el&&Math.abs(parseFloat(el.style.getPropertyValue('--pin'))-pin)<.001
      },(640-ms)*100/515)
      const actual=await cue.evaluate(el=>{
        const rect=el.getBoundingClientRect()
        return {
          grade:el.classList.contains('sweet')?'sweet':el.classList.contains('risk')?'risk':'safe',
          bar:getComputedStyle(el,'::before').backgroundImage.includes('linear-gradient'),
          pin:parseFloat(getComputedStyle(el,'::after').width)>0,
          fits:rect.left>=0&&rect.right<=innerWidth&&rect.bottom+14<=innerHeight&&
            rect.top>=document.querySelector('#pulse').getBoundingClientRect().bottom
        }
      })
      assert.deepEqual(actual,{grade,bar:true,pin:true,fits:true},width+'px at '+ms+' ms')
      if((grade==='sweet'||grade==='risk')&&process.env.GALOPP_SHOTS)
        await game.locator('#stage').screenshot({path:process.env.GALOPP_SHOTS+'/'+grade+'-'+width+'.png'})
    }
    const before=jumps
    await game.locator('#jump').tap()
    const deadline=Date.now()+2000
    while(jumps===before&&Date.now()<deadline)await page.waitForTimeout(20)
    await send(380,true)
    await cue.waitFor({state:'hidden'})
    assert.equal(jumps,before+1,'one jump per tap')
    assert.equal(await game.locator('#jump').isDisabled(),true)
    for(const side of ['left','right']){
      startAt+=10000
      await checkFenceDuel(game,socket,base,startAt,side,width)
    }
    startAt+=10000
    const sprint=structuredClone(base)
    Object.assign(sprint,{phase:'race',startAt,now:startAt+60000,endAt:startAt+100000})
    const own=sprint.players[0]
    Object.assign(own,{distance:sprint.trackLength-100,speed:20,nextHurdle:sprint.hurdles.length})
    sprint.players.push({...own,id:'peer',lane:1,name:'W'.repeat(16),distance:own.distance+2.4})
    socket.send(JSON.stringify({type:'state',state:sprint}))
    const gap=game.locator('#sprint').filter({hasText:'+2.4 m'})
    await gap.waitFor()
    assert.ok(await gap.evaluate(el=>el.scrollWidth<=el.clientWidth),width+'px sprint distance clipped')
  }
  await checkPhoto(game)
  await checkCircuit(game,base)
  await checkMarkerPace(game,base)
  await compareRoad(game)
  assert.deepEqual(errors,[])
  console.log('PASS jump zones, simultaneous parry and counter on both sides, touch, cooldown, map position, sprint, photo, 6 layouts and 4 tracks')
}
test().catch(error=>{console.error(error,errors);process.exitCode=1})
  .finally(async()=>{await browser?.close();server.kill()})

async function checkTiming(game,page,socket,base){
  await game.evaluate(async()=>{
    const {RaceMusic}=await import('./music.js'),{Track}=await import('./track.js')
    const snap=RaceMusic.prototype.snap,draw=Track.prototype.draw,stroke=RaceMusic.prototype.stroke
    const log=window.syncTest={taps:0,grades:0,pulses:[]}
    RaceMusic.prototype.snap=function(...args){log.taps++;return snap.apply(this,args)}
    RaceMusic.prototype.stroke=function(...args){log.grades++;return stroke.apply(this,args)}
    Track.prototype.draw=function(state,focus,now,index,hot,cue){
      if(state.phase==='race'){
        if(focus.pending)log.pending=true
        if(hot&&log.pulses.at(-1)?.index!==index)
          log.pulses.push({index,error:cue.elapsed-state.beats[index],elapsed:now-state.startAt,stride:focus.stride})
      }
      return draw.apply(this,arguments)
    }
    log.restore=()=>{
      RaceMusic.prototype.snap=snap
      RaceMusic.prototype.stroke=stroke
      Track.prototype.draw=draw
    }
  })
  const state=structuredClone(base)
  Object.assign(state,{phase:'race',startAt:5000,now:5000,endAt:95000})
  const rider=state.players[0]
  Object.assign(rider,{speed:17,cruise:17})
  socket.send(JSON.stringify({type:'state',state}))
  // Deliberately withhold every position packet for more than two beats.
  await game.waitForFunction(()=>syncTest.pulses.length>=2)
  assert.equal(await game.locator('#track').getAttribute('data-retro-source'),null)
  await page.keyboard.press('Space')
  await game.waitForFunction(()=>syncTest.pending&&syncTest.taps===1)
  assert.equal(await game.evaluate(()=>syncTest.grades),0)
  state.now=state.startAt+state.interval*2+90
  Object.assign(rider,{lastHitAt:state.now,lastBeat:1,hitCount:1,offset:5,combo:1})
  socket.send(JSON.stringify({type:'state',state}))
  await game.waitForFunction(()=>syncTest.grades===1)
  const {pulses,taps}=await game.evaluate(()=>{
    syncTest.restore()
    return {pulses:syncTest.pulses,taps:syncTest.taps}
  })
  assert.equal(taps,1,'confirmation repeated the local impact')
  for(const p of pulses.slice(0,2)){
    assert.equal(p.elapsed,105,'predicted a position during the outage')
    assert.ok(p.error>=0&&p.error<65)
    assert.ok(Math.abs(p.stride-6/18-p.error/state.interval)<1e-6)
  }
  console.log('PASS independent clock, local contact, single verdict, onset samples (ms)',pulses.map(p=>p.error.toFixed(1)))
}

async function checkPhoto(game){
  const frames=await game.evaluate(async()=>{
    const {showPhoto}=await import('./photo.js')
    const root=document.querySelector('#photo'),ctx=root.querySelector('canvas').getContext('2d')
    const draws=[],original=ctx.fillText
    ctx.fillText=function(label,...args){
      if(label.startsWith('#'))draws.push(label)
      return original.call(this,label,...args)
    }
    try{
      return [-3600,-1400].map(elapsed=>{
        const players=[{id:'a',avatar:0,name:'Ada',finishAt:1000,place:1},
          {id:'b',avatar:1,name:'Kim',finishAt:1000.99999999999,place:2}]
        const photo=players.map(p=>({id:p.id,points:[[0,583],[p.finishAt,600]]}))
        showPhoto({players,photo,report:{elapsed},trackLength:600},()=>{},'a')
        root.hidden=true
        return [draws.splice(0),root.querySelector('strong').textContent]
      })
    }finally{ctx.fillText=original}
  })
  assert.deepEqual(frames,[[[],'Zeitlupe'],[['#1','#2'],'Ada  ·  1 ms Vorsprung']])
}

async function checkFenceDuel(game,socket,base,startAt,side,width){
  const state=structuredClone(base)
  const now=startAt+2000
  Object.assign(state,{phase:'race',startAt,now,endAt:startAt+100000})
  const own=state.players[0]
  Object.assign(own,{distance:state.hurdles[0]-10,speed:20,cruise:20,energy:97,
    incoming:{side,at:now+600,id:'peer'}})
  const peer={...own,id:'peer',name:'Test',avatar:1,incoming:null}
  state.players=side==='left'?[peer,own]:[own,peer]
  state.players.forEach((p,i)=>p.lane=i)
  const post=()=>socket.send(JSON.stringify({type:'state',state}))
  const guard=game.locator('#guardCue')
  for(const [phase,delay] of [['wait',600],['parry',340],['counter',140],['early',140]]){
    own.incoming.at=now+delay
    own.incoming.tried=phase==='early'
    post()
    await game.locator('#guardCue[data-phase="'+phase+'"]:visible').waitFor()
    assert.equal(await guard.locator('kbd').textContent(),await game.locator('#'+side+' kbd').textContent())
    const layout=await guard.evaluate((el,side)=>{
      const box=el.getBoundingClientRect(),scale=document.querySelector('#jumpCue').getBoundingClientRect()
      return {
        inView:box.left>=0&&box.right<=innerWidth,
        belowPulse:box.top>=document.querySelector('#pulse').getBoundingClientRect().bottom,
        beside:side==='left'?box.right<=scale.left:box.left>=scale.right,
        readable:el.querySelector('strong').scrollWidth<=el.clientWidth
      }
    },side)
    assert.deepEqual(layout,{inView:true,belowPulse:true,beside:true,readable:true},width+'px '+side+' '+phase)
  }
  own.incoming.tried=false
  post()
  await game.locator('#guardCue[data-phase="counter"]').waitFor()
  Object.assign(own,{incoming:null,parryAt:now,counterAt:now})
  Object.assign(peer,{stunAt:now,attackedBy:own.id})
  post()
  await game.locator('#guardCue[data-phase="done"]').waitFor()
  assert.equal(await game.locator('#impact').isVisible(),false)
  own.jumpAt=now
  post()
  await game.locator('#cue').filter({hasText:side==='left'?'Links gekontert':'Rechts gekontert'}).waitFor()
  assert.equal(await guard.isVisible(),false)
  assert.equal(await game.locator('#impact').isVisible(),false)
  state.now+=500
  Object.assign(own,{nextHurdle:1,distance:state.hurdles[0],energy:100,clearAt:state.now,jumpGrade:'perfect'})
  post()
  await game.locator('#cue').filter({hasText:'Perfekt! +3'}).waitFor()
  assert.equal(await game.locator('#impact').isVisible(),false,'no delayed replay after clearing the fence')
  // A later duel on the open straight still gets its own full replay.
  state.now+=3000
  Object.assign(own,{distance:state.hurdles[0]+25,stunAt:state.now,attackedBy:peer.id})
  peer.distance=own.distance
  post()
  await game.locator('#impact:visible').waitFor()
  await game.locator('#impact canvas[width="468"][height="246"]').waitFor()
  assert.equal(await guard.isVisible(),false)
}

// Exercise the real atlas with a full field. Count distinct visual frames
// without relying on fixed pixel values across graphics drivers.
async function checkCircuit(game,state){
  const result=await game.evaluate(async state=>{
    const {Track}=await import('./track.js')
    const {camera}=await import('./neon.js')
    const canvas=document.createElement('canvas')
    canvas.style.cssText='position:fixed;visibility:hidden;width:960px;height:540px'
    document.body.append(canvas)
    const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
    const track=new Track(canvas)
    const riders=Array.from({length:12},(_,lane)=>({...state.players[0],
      avatar:lane,id:'test-'+lane,portrait:10+lane,lane,distance:lane===5?200:214+lane/10}))
    Object.assign(state,{phase:'race',startAt:5000,players:riders,hurdles:[248],beats:[]})
    const {courses}=await import('./courses.js')
    const backgrounds=new Set()
    for(const {id,scene} of courses){
      await track.selectCourse(id)
      if(!track.background.src.endsWith('/'+scene+'.png'))throw Error('Missing backdrop '+id)
      backgrounds.add(track.sky.toDataURL('image/jpeg',.35))
    }
    if(backgrounds.size!==4)throw Error('Four different environments required')
    await Promise.all([track.selectCourse('rails'),track.selectCourse('classic')])
    if(!track.background.src.endsWith('/circuit.png'))throw Error('Stale backdrop')
    const focus=riders[5],cam=camera(canvas.width,canvas.height,focus)
    const frame=()=>{
      track.draw(state,focus,15000,0,false)
      const pixels=ctx.getImageData(400,110,160,368).data
      let sum=0
      for(let i=0;i<pixels.length;i+=16)sum=(Math.imul(sum,31)+pixels[i])|0
      return sum
    }
    const poses=new Set()
    for(let i=0;i<6;i++){
      focus.stride=(i+.5)/6
      poses.add(frame())
    }
    for(const delta of [50,380,690]){
      focus.jumpAt=15000-delta
      poses.add(frame())
    }
    focus.jumpAt=null
    focus.swingAge=50
    poses.add(frame())
    focus.kickAt=14950
    poses.add(frame())
    canvas.remove()
    return {poses:poses.size,contact:cam.Y(cam.z(200))/cam.h,
      ground:cam.ground/cam.h,helmet:(cam.ground-cam.size)/cam.h,
      smoothing:ctx.imageSmoothingEnabled}
  },state)
  assert.equal(result.poses,11)
  assert.equal(result.contact,result.ground)
  assert.ok(Math.abs(result.ground-.89)<.001&&Math.abs(result.helmet-.249)<.001)
  assert.equal(result.smoothing,true)
  console.log('PASS Neon Circuit, 12 lanes, 6 gallop and 5 action poses, camera')
}

// Put a synthetic beat at a fence and compare the drawn stripe centre
// with the foot of the rail, including the first frames after contact.
async function checkMarkerPace(game,state){
  const result=await game.evaluate(async state=>{
    const {Track}=await import('./track.js')
    const {courses}=await import('./courses.js')
    const canvas=document.createElement('canvas')
    canvas.style.cssText='position:fixed;visibility:hidden;width:1280px;height:720px'
    document.body.append(canvas)
    const track=new Track(canvas),ctx=track.c
    if(track.constructor.name!=='NeonTrack')throw Error('Missing Neon Circuit textures')
    const image=ctx.drawImage.bind(ctx)
    let line,rail,bolts,maxError=0,samples=0
    ctx.drawImage=(tile,...args)=>{
      if(tile.width===168&&tile.height===168&&Number.isNaN(line))line=args[1]+args[3]/2
      if(tile.width===168&&tile.height===168&&args[2]===args[3])bolts++
      if(tile.width===720&&tile.height===110)rail=args[1]+args[3]
      image(tile,...args)
    }
    const rider=state.players[0]
    for(const {id,interval} of courses){
      // Start after the gate even at 150 BPM with 1250 ms of run-up.
      const at=interval*4
      Object.assign(state,{phase:'race',course:id,interval,startAt:10000,hurdles:[100],beats:[at],players:[rider]})
      for(const speed of [17,24,30]){
        for(const ms of [1250,740,380,95,16,0,-32,-64]){
          Object.assign(rider,{distance:100-speed*ms/1000,speed,cruise:speed})
          line=rail=NaN
          bolts=0
          track.draw(state,rider,state.startAt+at-ms,0,ms<=0)
          if(bolts!==(ms>0?4:2))throw Error('Incorrect number of lightning markers at '+ms+' ms')
          const error=Math.abs(line-rail)
          if(!(error<=.5))throw Error(id+' '+speed+' m/s, '+ms+' ms: stripe '+line+', rail '+rail)
          maxError=Math.max(maxError,error)
          samples++
        }
      }
    }
    canvas.remove()
    return {maxError,samples}
  },state)
  assert.equal(result.samples,96)
  console.log('PASS stripe and fence alignment',result)
}

// Compare final pixels with the direct scanline path, including outer lanes
// and buffer reallocation on resize. Use a CPU canvas for exact readback.
async function compareRoad(game){
  const {makeRace}=await import('../app/games/galopp/race.mjs')
  const {courses}=await import('../app/public/galopp/courses.js')
  const roster=Array.from({length:12},(_,id)=>({id,name:'Test '+id,avatar:id}))
  const states=courses.map(c=>makeRace(roster,0,true,c.id))
  const differences=await game.evaluate(async states=>{
    const {PixelTrack:Track}=await import('./track.js')
    const canvas=document.createElement('canvas')
    canvas.style.cssText='position:fixed;visibility:hidden;left:0;top:0'
    document.body.appendChild(canvas)
    const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
    const track=new Track(canvas)
    const diff=[]
    for(const [width,height] of [[844,390],[375,760],[1280,800]]){
      canvas.style.width=width+'px'
      canvas.style.height=height+'px'
      track.resize()
      const batch=track.road
      track.resize()
      if(batch!==track.road)throw Error('Unchanged viewport invalidated road buffer')
      if(width<height){
        if(batch)throw Error('Portrait should draw directly')
        continue
      }
      if(!batch)throw Error('Missing landscape road buffer')
      for(const state of states){
        state.phase='race'
        for(const [lane,distance] of [[0,0],[5,state.hurdles[0]-7],[11,state.trackLength-50]]){
          const focus=state.players[lane]
          for(const p of state.players)Object.assign(p,{distance,speed:17,nextHurdle:state.hurdles.filter(h=>h<distance).length})
          function pixels(road){
            track.road=road
            track.draw(state,focus,7000,0,false)
            return new Uint32Array(ctx.getImageData(0,0,canvas.width,canvas.height).data.buffer)
          }
          const direct=pixels(null),batched=pixels(batch)
          if(!direct.every((pixel,i)=>pixel===batched[i]))diff.push({width,course:state.course,lane})
          const scene=state.course==='rails'?track.city:track.bg
          track.resize()
          if(!scene||scene.width!==canvas.width||scene.height!==track.top||
            scene!==(state.course==='rails'?track.city:track.bg))throw Error('Panorama cache mismatch')
        }
      }
      const sample=canvas=>canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
      const day=sample(track.bg),night=sample(track.city)
      if(day.every((v,i)=>v===night[i]))throw Error('Missing night skyline')
      if([day,night].some(data=>data.some((v,i)=>i%4===3&&v!==255)))throw Error('Transparent sky')
    }
    canvas.remove()
    return diff
  },states)
  assert.deepEqual(differences,[])
}
