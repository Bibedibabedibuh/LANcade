// Real browser and real clock. Run with NODE_PATH pointing to Playwright.
const readyAll=require('./ready-all.cjs')
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const fs=require('node:fs'),assert=require('node:assert/strict')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const mode=process.argv[2]||'full',exe=process.argv[3]
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const errors=[]
let browser,log='',state,moves=[],guestMoves=[]
server.stdout.on('data',d=>log+=d)
server.stderr.on('data',d=>errors.push(String(d)))
server.on('error',e=>errors.push(e.message))
async function until(fn,ms=15000){
  const limit=Date.now()+ms
  do{
    assert.deepEqual(errors,[])
    if(fn())return
    await sleep(45)
  }while(Date.now()<limit)
  throw Error('Timeout '+fn+' '+log)
}
async function run(){
  await until(()=>/http:\/\/127\.0\.0\.1:\d+\//.test(log))
  const url=log.match(/http:\/\/127\.0\.0\.1:\d+\//)[0],invite=url.replace('127.0.0.1','localhost')
  const {course}=await import('../app/public/jetpackjumble/rules.js')
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({viewport:{width:1600,height:940}})
  function watch(page,out){
    page.setDefaultTimeout(13000)
    page.on('pageerror',e=>errors.push(e.message+' '+e.stack))
    page.on('websocket',ws=>{
      if(!ws.url().endsWith('/socket/jetpackjumble'))return
      ws.on('framesent',({payload})=>{const m=JSON.parse(payload);if(m.type==='move')out.push(m)})
      if(page===host)ws.on('framereceived',({payload})=>{const m=JSON.parse(payload);if(m.state)state=m.state})
    })
  }
  watch(host,moves)
  await host.addInitScript(()=>{
    window.mockButtons=[]
    Object.defineProperty(navigator,'getGamepads',{value:()=>[{mapping:'standard',connected:true,buttons:window.mockButtons,axes:[]}]})
  })
  await host.goto(url)
  const open='[data-game=jetpackjumble] .enter',h=host.frameLocator('iframe')
  const snap=(name,page=host)=>page.screenshot({path:'shots/jetpackjumble-'+name+'.png'})
  fs.mkdirSync('shots',{recursive:true})
  const card=host.locator('article[data-game=jetpackjumble]')
  assert.equal(await card.locator('h3').textContent(),'JETPACK JUMBLE')
  assert.equal(await host.locator('[data-bind=jetpackjumble]').textContent(),'Jetpack Jumble')
  if(mode==='quick'){
    await host.waitForFunction(()=>document.querySelector('#jetpackjumbleArt').getContext('2d').getImageData(240,150,1,1).data[3]>0)
    await host.evaluate(()=>document.fonts.ready)
    await card.screenshot({path:'shots/jetpackjumble-karte.png'})
    for(const [old,current] of [['duesenchaos/','jetpackjumble/'],['duesenArt.webp','jetpackjumbleArt.webp']]){
      const a=await host.request.get(url+old),b=await host.request.get(url+current)
      assert.equal(a.status(),200)
      assert.ok((await a.body()).equals(await b.body()))
    }
    const migrated=await host.evaluate(()=>{
      localStorage.setItem('duesenchaos.v1',JSON.stringify({music:false,large:true}))
      const key='lancade.keys.v1.pilot'
      localStorage.setItem(key,JSON.stringify({
        bindings:{duesenchaosMenu:{start:['KeyP',null],add:['KeyB',null]}},
        padBindings:{duesenchaos:{thrust:['Pad7',null]},duesenchaosWatch:{left:['Pad5',null]},
          duesenchaosReport:{next:['Pad6',null]},jetpackjumbleReport:{next:['Pad8',null]}}
      }))
      const keys=PARTY.keys
      keys.profile('Pilot')
      const check=[keys.action('jetpackjumbleMenu','KeyP'),keys.padLayout('jetpackjumble').thrust,
        keys.padLayout('jetpackjumbleWatch').left,keys.padLayout('jetpackjumbleReport').next,
        localStorage.getItem(key).includes('duesenchaos')]
      keys.profile('Host')
      return check
    })
    assert.deepEqual(migrated,['start',[7],[5],[8],false])
  }
  let guest,phone
  if(mode==='session'){
    guest=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
    watch(guest,guestMoves)
    await guest.emulateMedia({reducedMotion:'reduce'})
    await guest.goto(invite);await guest.fill('#nick','Mika');await guest.click('#saveName')
    await host.getByText('2 online').waitFor()
    await host.click('#seriesMode');await host.click(open)
    await host.click('[data-game=galopp] .enter')
    await host.click('#publishPlan')
    await host.click('[data-priority="0"]')
    await guest.click('[data-priority="0"]')
    await host.locator('#series .rankRow:not(.waiting)').nth(1).waitFor()
    await host.click('#seriesStart')
    phone=guest.frameLocator('iframe')
    await phone.locator('#setup').waitFor()
  }else await host.click(open)
  await h.locator('#setup').waitFor()
  if(mode==='pickups'){
    const frame=host.frames().find(f=>f.url().includes('/jetpackjumble/'))
    const samples=await frame.evaluate(async()=>{
      const {runner,powers}=await import('./rules.js')
      const {draw}=await import('./paint.js')
      const {capsule,currency,receipt}=await import('./pickups.js')
      const {effects}=await import('./effects.js')
      await Promise.all(['pickups','sprites','fleet','poses','hall0','hall1','hall2','hall3'].map(name=>{
        const img=new Image();img.src=name+'.png';return img.decode()
      }))
      const sheet=document.createElement('canvas'),canvas=document.createElement('canvas')
      sheet.width=1200;sheet.height=900
      const d=canvas.getContext('2d',{willReadFrequently:true}),ctx=sheet.getContext('2d')
      const p=runner({id:'local',avatar:2},0)
      const inputs=JSON.stringify(p)
      canvas.width=canvas.height=180
      function sample(key,t,reduced=false,player){
        d.setTransform(3,0,0,3,0,0);d.clearRect(0,0,60,60)
        const fx=effects(d,t,{from:0,to:0,progress:0},reduced,227,p)
        if(player)receipt(d,fx,player,t,reduced,30,30)
        else if(key==='coin')currency(d,fx,30,30,reduced?null:t)
        else capsule(d,fx,30,30,key,key in powers,t,reduced)
        const rgba=d.getImageData(0,0,180,180).data
        const solid=rgba.reduce((n,v,i)=>n+(i%4===3&&v>220),0)
        return {image:canvas.toDataURL(),solid}
      }
      const keys=['coin','bag','shield','magnet',...Object.keys(powers)]
      const still=new Set()
      for(const key of keys){
        sample(key,0,true) // Warm the atlas tiles before comparing the two frames.
        const a=sample(key,6,true),b=sample(key,26,true)
        if(a.image!==b.image||a.solid<400)throw Error('Missing or moving reduced '+key)
        if(sample(key,6).image===sample(key,26).image)throw Error('No animation '+key)
        still.add(a.image)
      }
      const coins=[6,14,20,26,32,38].map(t=>sample('coin',t))
      if(new Set(coins.map(a=>a.image)).size!==6||coins[3].solid<180)throw Error('Coin rotation')
      const receiptKeys=['SUPER MAGNET','GHOST MODE','PORTAL +9 m','OVERDRIVE!','HOMING ROCKET','RAKETENABWEHR']
      for(const flash of receiptKeys){
        const player={...p,flash,flashAt:100}
        if(sample(null,108,false,player).solid<400||sample(null,140,false,player).solid)throw Error(flash)
      }
      canvas.width=1440;canvas.height=810
      const shots=[6,14,20,26,0,'bag','shield','magnet',1,5,...Object.keys(powers),6,7,'ring','warp','sprint']
      for(const [i,key] of shots.entries()){
        const hall=Math.floor(i/5),at=504+1806*hall+(i<5?key:key==='sprint'?500:0)
        const events=i===4?[{kind:'rush',start:1,end:900}]:[]
        const fields=i<5?{kind:'coin'}:typeof key==='number'?{kind:'car',ride:key}:
          key in powers?{kind:'power',power:key,roll:.5}:{kind:key}
        const item={x:20,y:11.5,...fields}
        const track={items:[item],events,mode:'party',hazards:[]}
        draw(canvas,track,[p],p,at,{opacity:100,reduced:false})
        const y=([227,223,230,232][hall]+40)/2
        const scale=i<5?2:1,w=240/scale,h=225/scale
        ctx.drawImage(canvas,3*(274+(key==='warp'?26:0))-w/2,3*y-h/2,w,h,i%5*240,hall*225,240,225)
      }
      return {url:sheet.toDataURL(),distinct:still.size,unchanged:JSON.stringify(p)===inputs}
    })
    fs.writeFileSync('shots/jetpackjumble-pickups.png',Buffer.from(samples.url.split(',')[1],'base64'))
    assert.equal(samples.distinct,9)
    assert.ok(samples.unchanged)
    return
  }
  if(mode==='hazards'){
    const frame=host.frames().find(f=>f.url().includes('/jetpackjumble/'))
    const samples=await frame.evaluate(async()=>{
      const {runner,shape,contact}=await import('./rules.js')
      const {segments}=await import('./director.js')
      const {draw}=await import('./paint.js')
      const {machines}=await import('./hazards.js')
      const {effects}=await import('./effects.js')
      await Promise.all(['hazards','sprites','poses','hall0','hall1','hall2','hall3'].map(name=>{
        const img=new Image();img.src=name+'.png';return img.decode()
      }))
      const sheet=document.createElement('canvas'),canvas=document.createElement('canvas')
      sheet.width=1344;sheet.height=1056
      canvas.width=1440;canvas.height=810
      const d=canvas.getContext('2d',{willReadFrequently:true}),ctx=sheet.getContext('2d')
      const p=runner({id:'local',avatar:2},0)
      const X=x=>124+7.5*x,Y=y=>211-y*155/23
      const basic={x:20,kind:'bar',y:11.5,high:true,phase:0,period:200,direction:1,slope:0}
      const missile={...basic,x:14,kind:'rocket'}
      const pulse={...basic,motion:'pulse'}
      const laser={...basic,kind:'laser',formation:'stair',notice:90}
      const inputs=JSON.stringify(p)
      function render(a,t,reduced=false,mode='party'){
        d.setTransform(3,0,0,3,0,0);d.clearRect(0,0,480,270)
        const fx=effects(d,t,{from:0,to:0,progress:0},reduced,227,p)
        machines(d,fx,X,Y,227,t,reduced,p,mode).draw(a)
      }
      const alpha=(x,y)=>d.getImageData(Math.round(3*x),Math.round(3*y),1,1).data[3]
      let checks=0
      for(const mode of ['party','classic'])for(const reduced of [true,false]){
        for(const formation of ['wall','stair','pulse','split','sweep']){
          const a={...laser,formation}
          for(const t of [1,89,90,101,102,113,114,135,166,200,270,314]){
            render(a,t,reduced,mode)
            for(const h of segments(shape(a,t,p,mode))){
              const y=Y(h.y1)
              const solid=alpha(X(a.x),y-1.9)>220&&alpha(X(a.x),y+1.9)>220
              const hit=!!contact({...p,x:a.x,y:h.y1},a,t,mode)?.hit
              if(solid!==h.live||solid!==hit)throw Error([formation,mode,t,y,solid,h.live,hit].join('/'))
              checks++
            }
          }
        }
        for(const flight of ['straight','double','target','chase','bounce','fan','dud']){
          for(const x of [3,11,12,13,22]){
            const a={...missile,flight,x}
            render(a,60,reduced,mode)
            for(const h of segments(shape(a,60,p,mode))){
              if(alpha(X((h.x1+h.x2)/2),Y((h.y1+h.y2)/2))<180)throw Error('Missing '+flight+' at '+x)
              checks++
            }
          }
        }
        for(const motion of ['hinge','double','swing','telescope','pulse','spin','drift']){
          const a={...pulse,motion}
          for(const t of [32,93,94,152,199]){
            render(a,t,reduced,mode)
            for(const h of segments(shape(a,t,p,mode))){
              if(alpha(X(h.x1),Y(h.y1))<180||alpha(X(h.x2),Y(h.y2))<180)
                throw Error('Missing terminal '+motion+' at '+t)
              checks++
            }
          }
        }
      }
      for(const a of [basic,{...basic,kind:'vent'},{...missile,flight:'target'},laser]){
        const sample=(t,off)=>{render(a,t,off);return canvas.toDataURL()}
        if(sample(121,true)!==sample(127,true))throw Error('Moving decoration '+a.kind)
        if(sample(121,false)===sample(127,false))throw Error('No animation '+a.kind)
      }
      const shots=[
        [{motion:'double'},32,11.5],[{motion:'hinge'},7,11.5],
        [{motion:'swing'},40,11.5],[{motion:'telescope'},4,11.5],
        [{kind:'press'},112,5],[{kind:'vent'},110,3.2],
        [{motion:'pulse'},72,11.5],[{motion:'pulse'},119,11.5],
        [{formation:'wall'},66,5.5],[{formation:'wall'},112,5.5],
        [{formation:'stair'},106,5.25],[{formation:'split'},140,11.5],
        [{flight:'target'},75,11.5],[{flight:'bounce',x:18},48,5],
        [{flight:'fan'},50,11.5],[{flight:'dud'},88,11.5]
      ]
      for(const [index,[fields,at,cy]] of shots.entries()){
        const hall=Math.floor(index/4),time=500+1800*hall
        const base=fields.formation?laser:fields.flight?missile:basic
        const a={...base,...fields,phase:at+1800*6-time}
        const track={items:[],events:[],mode:'party',hazards:[a]}
        draw(canvas,track,[p],p,time,{opacity:100,reduced:false})
        const floor=[227,223,230,232][hall]
        const y=floor-16-cy*(floor-72)/23
        const x=fields.flight?X(a.x*1.4)+7:X(a.x)
        ctx.drawImage(canvas,3*x-168,3*y-132,336,264,(index%4)*336,hall*264,336,264)
      }
      return {url:sheet.toDataURL(),checks,unchanged:JSON.stringify(p)===inputs}
    })
    fs.writeFileSync('shots/jetpackjumble-hazards.png',Buffer.from(samples.url.split(',')[1],'base64'))
    assert.ok(samples.unchanged)
    console.log(samples.checks,'hazard checks')
    return
  }
  if(mode==='vehicles'){
    const frame=host.frames().find(f=>f.url().includes('/jetpackjumble/'))
    const samples=await frame.evaluate(async()=>{
      const {runner}=await import('./rules.js'),{draw}=await import('./paint.js')
      const {chassis}=await import('./fleet.js')
      const {effects}=await import('./effects.js')
      await document.fonts.ready
      await Promise.all(['fleet','sprites','poses','hall0','hall1','hall2','hall3'].map(name=>{
        const img=new Image();img.src=name+'.png';return img.decode()
      }))
      const canvas=document.createElement('canvas'),sheet=document.createElement('canvas')
      canvas.width=1440;canvas.height=810
      sheet.width=1170;sheet.height=600
      const c=sheet.getContext('2d')
      const stamp=document.createElement('canvas')
      stamp.width=270;stamp.height=180
      const d=stamp.getContext('2d',{willReadFrequently:true})
      const checks=[]
      for(let ride=5;ride<=7;ride++){
        const pilot={...runner({id:'local',avatar:ride-5},0),x:100,y:11,ride,until:1150,rideHelpUntil:500}
        const state=JSON.stringify(pilot)
        const render=(reduced,t)=>{
          d.setTransform(3,0,0,3,135,90)
          d.clearRect(-45,-30,90,60)
          chassis(d,effects(d,t,{from:0,to:0,progress:0},reduced,240,pilot),ride,t,reduced,pilot,()=>{},true)
          const data=d.getImageData(0,0,270,180).data
          const solid=data.filter((v,i)=>i%4===3&&v>200).length
          return {pixels:solid,data,hash:stamp.toDataURL()}
        }
        // Check initial coverage, then compare the cached layers at two times.
        const first=render(true,240),rest=render(true,240)
        const poses=new Set(Array.from({length:8},(_,j)=>render(false,240+j*4).hash))
        const still=render(true,256)
        const fixed=rest.data.reduce((sum,v,i)=>sum+(Math.abs(v-still.data[i])>5),0)
        checks.push({ride,distinct:poses.size,solid:rest.pixels,fixed,unchanged:JSON.stringify(pilot)===state,first:first.pixels,still:still.pixels})
        const at=[0,0,0,0,0,800,4000,5800][ride]
        const scene={mode:'party',items:[],hazards:[],events:[]}
        for(const [j,age] of [0,5,12,22,32].entries()){
          const p={...pilot,until:at+750,rideHelpUntil:0,x:100+age*.37}
          if(ride===5&&j)Object.assign(p,{phaseAt:at,phaseFrom:7,y:13})
          if(ride===6)Object.assign(p,{splashAt:at,vy:16-age*.85,y:10+age*.16})
          if(ride===7&&j)Object.assign(p,{fireAt:at,burned:114,fireY:14})
          draw(canvas,scene,[p],p,at+age,{opacity:100,reduced:false})
          const floor=ride===5?227:ride===6?230:232
          const y=floor-16-p.y*(floor-72)/23
          c.drawImage(canvas,255,Math.round(y*3-100),234,200,j*234,(ride-5)*200,234,200)
        }
      }
      return {checks,url:sheet.toDataURL()}
    })
    fs.writeFileSync('shots/jetpackjumble-vehicles.png',Buffer.from(samples.url.split(',')[1],'base64'))
    for(const result of samples.checks){
      console.log(result)
      assert.ok(result.solid>2200)
      assert.equal(result.first,result.solid)
      assert.equal(result.still,result.solid)
      assert.ok(result.unchanged)
      assert.equal(result.fixed,0)
      assert.equal(result.distinct,8)
    }
    return
  }
  if(mode==='fleet'){
    const frame=host.frames().find(f=>f.url().includes('/jetpackjumble/'))
    const samples=await frame.evaluate(async()=>{
      const {runner,course}=await import('./rules.js'),{draw}=await import('./paint.js')
      await document.fonts.ready
      await Promise.all(['fleet','sprites','poses','hall0','hall1','hall2','hall3'].map(name=>{
        const img=new Image();img.src=name+'.png';return img.decode()
      }))
      const canvas=document.createElement('canvas'),sheet=document.createElement('canvas')
      canvas.width=1440;canvas.height=810
      sheet.width=1152;sheet.height=1620
      const c=sheet.getContext('2d')
      const track=course(21),images=[]
      const variants=['dud','wall','swing','bounce','pulse','stair','fan','hinge','double','sweep']
      for(let i=0;i<variants.length;i++){
        const variant=variants[i],ride=i<8?i:i===8?7:5
        const a=track.hazards.find(a=>[a.motion,a.formation].includes(variant)||a.flight===variant&&variant!=='double')
        if(!a)throw Error('Missing fixture for '+variant)
        const p=runner({id:'local',avatar:2},0)
        const tick=ride===6?3850:530+i*102+Math.floor(i/3)*1390
        Object.assign(p,{ride,until:tick+845,rideHelpUntil:tick+50,x:100,y:ride===6?8:11,down:true})
        const hazards=[{...a,x:121,phase:20}]
        const items=[{kind:'car',x:137,y:17,ride:5+i%3}]
        const scene={mode:'party',items,hazards,events:[]}
        for(const reduced of [true,false]){
          draw(canvas,scene,[p],p,tick,{opacity:100,reduced})
        }
        c.drawImage(canvas,i%2*576,Math.floor(i/2)*324,576,324)
        images.push(canvas.toDataURL().length)
      }
      return {images,url:sheet.toDataURL()}
    })
    assert.equal(new Set(samples.images).size,10)
    fs.writeFileSync('shots/jetpackjumble-fleet.png',Buffer.from(samples.url.split(',')[1],'base64'))
    return
  }
  if(mode==='graphics'){
    const binding=await host.evaluate(()=>{
      localStorage.setItem('lancade.keys.v1.pilot',JSON.stringify({
        bindings:{jetpackjumble:{thrust:['KeyJ',null],ranks:['Tab',null]}},
        padBindings:{jetpackjumble:{thrust:['Pad3',null]}}
      }))
      PARTY.keys.profile('Pilot')
      return PARTY.keys.padLabel('jetpackjumble','thrust')
    })
    const help=await h.locator('#thrustHelp').textContent()
    assert.ok(help.includes('J,')&&help.includes(binding+' am Controller'),help)
    const gap=h.locator('input[data-personal=nearby]')
    await gap.waitFor({state:'attached'})
    assert.ok(await gap.isChecked())
    for(const enabled of [false,true]){
      await gap.evaluate(el=>el.click())
      assert.equal(await h.locator('#nearby').isChecked(),enabled)
      assert.equal(await host.evaluate(()=>JSON.parse(localStorage.getItem('jetpackjumble.v1')).nearby),enabled)
    }
    const frame=host.frames().find(f=>f.url().includes('/jetpackjumble/'))
    const result=await frame.evaluate(async()=>{
      const {runner}=await import('./rules.js'),{draw}=await import('./paint.js')
      await document.fonts.load('800 12px "Barlow Condensed"')
      await Promise.all(['pickups','sprites','poses','hall0'].map(name=>{
        const img=new Image();img.src=name+'.png';return img.decode()
      }))
      const canvas=document.createElement('canvas')
      canvas.width=1440;canvas.height=810
      const c=canvas.getContext('2d')
      const {fillText,fillRect,drawImage,fill,arc}=c
      let trace
      c.fillText=function(s,x,y,max){
        trace.text.push([String(s),x,y,parseInt(this.font.split(' ')[1]),this.measureText(s).width,max,this.fillStyle])
        return fillText.apply(this,arguments)
      }
      c.fillRect=function(x,y,w,h){
        if(x===-1.5&&y===0&&w===3&&h===5)trace.core++
        if(x===0&&y===35&&w===480&&this.fillStyle instanceof CanvasGradient)trace.wash++
        return fillRect.apply(this,arguments)
      }
      c.fill=function(path){
        if(path instanceof Path2D)trace.paths++
        return fill.apply(this,arguments)
      }
      c.arc=function(x,y,r,start,end){
        if(r===11.5&&start===-Math.PI/2)trace.charge.push([x,y,(end-start)/(2*Math.PI)])
        return arc.apply(this,arguments)
      }
      c.drawImage=function(img,x,y,w,h){
        if(img.src?.endsWith('pickups.png')&&arguments[7]===15)trace.rims++
        if(arguments.length===5&&w===164&&h===156)trace.lamps++
        if(arguments.length===5&&w===100&&h===72)trace.pipes++
        if(img.src?.endsWith('sprites.png')&&this.globalAlpha<1)trace.other=this.globalAlpha
        return drawImage.apply(this,arguments)
      }
      function scene(time,{ride=0,alarm=false,contrast=false,dx=12,opacity=95,follow=false,pipe=0,laser=false,
        pilot={},reduced=true,gapLabel,rocket,stale,coinRow=false,danger=false}={}){
        const p={...runner({id:'local',avatar:0},0),x:1234,y:10,ride,until:900,rideHelpUntil:550,...pilot}
        const rival={...runner({id:'other',name:'Mia',avatar:1},1),x:p.x+dx,y:p.y}
        const events=alarm?[{kind:'alarm',start:1,end:900}]:[]
        const items=pipe?[{kind:'tube',x:p.x-pipe,y:11}]:[]
        p.next=items.length
        if(coinRow)for(const d of [11,12,13])items.push({kind:'coin',x:p.x+d,y:p.y})
        const hazards=laser?[{kind:'switch',x:p.x+12,y:5,phase:0}]:[]
        if(danger)hazards.push({kind:'bar',x:p.x+12,y:p.y,slope:0,phase:0})
        trace={text:[],paths:0,wash:0,lamps:0,pipes:0,charge:[],core:0,rims:0}
        draw(canvas,{items,hazards,events},[p,rival],p,time,{opacity,contrast,follow,reduced,gapLabel,rocket,stale})
        return trace
      }
      const trail={source:1,chain:18},pass={lastPass:{slot:1,at:400}}
      const conflict={ride:2,pilot:{...trail,...pass,shot:{at:530,y:10},bonusAt:465,bonus:5,coinAt:465}}
      const thrust={pilot:{down:true,hit:493}},rocket={text:'Abgewehrt',alpha:1}
      return {close:scene(500,{dx:.03}),countdown:scene(-60),start:scene(0),last:scene(41),gone:scene(42),
        arc:scene(500,{pilot:{arc:9,coinAt:498}}),complete:scene(500,{pilot:{arcAt:490}}),
        alarmArc:scene(500,{pilot:{arcAt:490,shot:{at:530,y:10}}}),
        held:scene(500,thrust),recoil:scene(500,{...thrust,reduced:false}),
        free:scene(500,{pilot:{hit:493}}),ceiling:scene(500,{pilot:{down:true,y:23}}),
        stale:scene(500,{...thrust,stale:true}),car:scene(500,{...thrust,ride:2}),
        tube:scene(500,{pilot:{down:true,tube:505}}),spectator:scene(500,{...thrust,follow:true,rocket}),
        hidden:scene(500,{coinRow:true}),clear:scene(500,{coinRow:true,dx:25}),
        danger:scene(500,{coinRow:true,danger:true}),receipt:scene(500,{rocket}),
        suppressed:scene(500,{...conflict,rocket}),
        trail:scene(500,{pilot:trail,reduced:false,gapLabel:'P7 · −3,4 m'}),compact:scene(500,{pilot:trail}),
        target:scene(467,conflict),locked:scene(468,conflict),
        pass:scene(471,{pilot:pass,dx:-2}),expired:scene(472,{pilot:pass,dx:-2}),
        partial:scene(500,{pipe:23}),outside:scene(500,{pipe:35}),
        lower:scene(32,{laser:true}),upper:scene(152,{laser:true}),live:scene(65,{laser:true}),
        flight:scene(500),long:scene(500,{ride:2}),near:scene(500,{dx:4,follow:true}),
        faint:scene(500,{dx:4,opacity:50}),alarm:scene(500,{alarm:true}),contrast:scene(500,{contrast:true})}
    })
    const label=(scene,s)=>scene.text.find(([text])=>text.startsWith(s))
    assert.ok(label(result.close,'−3 cm'))
    assert.ok(label(result.arc,'BOGEN 9/13'))
    assert.ok(label(result.complete,'BOGEN +10 %'))
    assert.equal(label(result.alarmArc,'BOGEN'),undefined)
    assert.equal(label(result.target,'ZIEL ERFASST')[6],'#ffd12c')
    assert.equal(label(result.locked,'HÖHE WECHSELN!')[6],'#ff947d')
    for(const k of ['held','recoil','ceiling'])assert.equal(result[k].core,1,k)
    for(const k of ['free','stale','car','tube','spectator'])assert.equal(result[k].core,0,k)
    assert.equal(result.hidden.rims,2) // at most two partial coin sprites
    for(const k of ['clear','danger'])assert.equal(result[k].rims,0,k)
    assert.ok(label(result.receipt,'ABGEWEHRT'))
    for(const k of ['suppressed','spectator'])assert.equal(label(result[k],'ABGEWEHRT'),undefined)
    assert.ok(label(result.trail,'Mia · S1'))
    assert.ok(label(result.trail,'P7 · −3,4 m'))
    assert.ok(label(result.compact,'STUFE 1'))
    assert.equal(label(result.compact,'Mia ·'),undefined)
    assert.ok(label(result.pass,'An Mia vorbei'))
    assert.equal(label(result.expired,'An Mia vorbei'),undefined)
    for(const [scene,expected] of [[result.target,'ZIEL ERFASST'],[result.locked,'HÖHE WECHSELN!']]){
      assert.deepEqual(scene.text.map(row=>row[0]).filter(s=>/ZIEL ERFASST|HÖHE WECHSELN|Federbox|Spur verlassen|An Mia|NICE!|^\+/.test(s)),[expected])
    }
    assert.deepEqual(label(result.countdown,'1').slice(1,4),[240,124,32])
    for(const frame of [result.start,result.last])assert.deepEqual(label(frame,'LOS!').slice(1,4),[240,43,16])
    assert.equal(label(result.gone,'LOS!'),undefined)
    assert.equal(label(result.start,'Loslassen')[3],12)
    const long=label(result.long,'Federbox')
    assert.equal(long[3],10)
    assert.ok(long[4]<=long[5])
    assert.equal(result.flight.wash,1)
    assert.equal(result.alarm.wash,0)
    assert.equal(result.contrast.wash,0)
    assert.ok(result.flight.lamps>0)
    assert.equal(result.alarm.lamps+result.contrast.lamps,0)
    assert.equal(result.partial.pipes,1)
    assert.equal(result.outside.pipes,0)
    for(const frame of [result.lower,result.upper]){
      assert.deepEqual(frame.charge.map(([x])=>x),[176.5,251.5])
      assert.ok(frame.charge.every(([,,amount])=>Math.abs(amount-32/65)<1e-6))
    }
    assert.notEqual(result.lower.charge[0][1],result.upper.charge[0][1])
    assert.equal(result.live.charge.length,0)
    assert.ok(result.flight.paths>=15) // rank, distance, time, coins, runway
    assert.ok(Math.abs(result.flight.other-.95)<.001)
    assert.ok(Math.abs(result.near.other-.95*.44)<.001)
    assert.ok(Math.abs(result.faint.other-.5*.44)<.001)
    return
  }
  if(mode==='feedback'){
    const frame=host.frames().find(f=>f.url().includes('/jetpackjumble/'))
    const checks=await frame.evaluate(async()=>{
      const {runner}=await import('./rules.js'),{draw}=await import('./paint.js')
      const sheet=new Image()
      sheet.src='pickups.png'
      await sheet.decode()
      const canvas=document.createElement('canvas')
      canvas.width=1440;canvas.height=810
      const c=canvas.getContext('2d',{willReadFrequently:true})
      const coin={kind:'coin',x:91,y:16}
      const snap=(items,picked=[],shieldPop=null,reduced=false)=>{
        const p={...runner({id:'r',avatar:0},0),x:100,next:items.length,picked,shieldPop}
        draw(canvas,{items,hazards:[],events:[]},[p],p,520,{opacity:95,reduced})
        // A patch nine metres behind the pilot, centred on the world event.
        return c.getImageData(45,180,246,258).data
      }
      const diff=(a,b)=>a.reduce((n,v,i)=>n+(Math.abs(v-b[i])>30),0)
      const empty=snap([]),miss=snap([coin]),gone=snap([coin],[[0,495]])
      const dense=[coin,...Array.from({length:21},(_,i)=>({...coin,x:92+i/3,y:0}))]
      const reduced=snap([],[],null,true)
      return {
        missed:diff(miss,empty),hidden:diff(gone,empty),dense:diff(miss,snap(dense)),
        sparkle:diff(snap([coin],[[0,514]]),empty),
        pop:diff(snap([],[],{at:512,x:91,y:16}),empty),
        reducedSparkle:diff(snap([coin],[[0,514]],null,true),reduced),
        reducedPop:diff(snap([],[],{at:512,x:91,y:16},true),reduced)
      }
    })
    console.log(checks)
    assert.equal(checks.hidden,0)
    assert.equal(checks.dense,0)
    for(const k of ['missed','sparkle','pop','reducedSparkle','reducedPop'])assert.ok(checks[k]>20,k)
    return
  }
  await h.getByRole('heading',{name:'JETPACK JUMBLE',exact:true}).waitFor()
  if(mode==='quick'){
    assert.equal(await h.locator('#music').isChecked(),false)
    assert.equal(await h.locator('#large').isChecked(),true)
    assert.equal(await host.evaluate(()=>localStorage.getItem('duesenchaos.v1')),null)
    assert.ok(await host.evaluate(()=>JSON.parse(localStorage.getItem('jetpackjumble.v1')).large))
  }
  await h.locator('#mode').waitFor()
  assert.equal(await h.locator('#mode').inputValue(),'party')
  await snap('modi')
  if(mode==='solo'||mode==='session'){
    await h.locator('#mode').selectOption('classic')
    await until(()=>state.mode==='classic')
  }
  if(mode!=='session'&&mode!=='solo'){
    if(mode==='full')await h.locator('#repeat').check()
    // The shared room sets difficulty per seat. #level is a hidden template.
    async function addBot(level){
      const count=state.players.length
      await h.locator('#add').click()
      await until(()=>state.players.length===count+1)
      const bot=state.players.at(-1)
      await h.locator('select[data-bot="'+bot.id+'"]').selectOption(String(level))
      await until(()=>state.players.at(-1).bot===level)
    }
    await addBot(2)
    await h.locator('#start:enabled').waitFor()
    await snap('menue')
    if(mode==='gruppe'){
      for(let n=3;n<=8;n++)await addBot(n%2?0:1)
    }else if(mode==='full'){
      await addBot(0)
      await addBot(1)
      await h.locator('#fill').click()
      await until(()=>state?.players.length===12)
    }
  }
  await readyAll(browser)
  await h.locator('#start:enabled').click()
  await until(()=>state?.phase==='running')
  assert.equal(state.players.length,mode==='full'?12:mode==='gruppe'?8:mode==='solo'?1:2)
  assert.equal(state.mode,mode==='solo'||mode==='session'?'classic':'party')
  await h.locator('#race').waitFor()
  await h.locator('#ranking .rank.me').waitFor()
  assert.equal(await h.locator('#ranking .rank').count(),state.players.length)
  assert.equal(await h.locator('#ranking .rank.me b').textContent(),'Du')
  assert.ok(await h.locator('#ranking .rank:first-child.leader').isVisible())
  const field=await h.locator('#race').boundingBox(),board=await h.locator('.board').boundingBox()
  assert.ok(board.x>=field.x+field.width-1&&board.y+board.height<=host.viewportSize().height)
  await host.keyboard.press('Tab')
  await h.locator('#jobs').waitFor()
  await h.locator('#closeRanks').click()
  assert.ok(await h.locator('#ranking').isVisible())
  await host.keyboard.down('Space');await until(()=>moves.some(m=>m.down))
  await host.keyboard.up('Space')
  await until(()=>moves.at(-1)?.down===false)
  const frame=host.frames().find(f=>f.url().includes('/jetpackjumble/'))
  await frame.evaluate(()=>window.mockButtons[0]={pressed:true})
  await until(()=>moves.at(-1)?.down===true)
  await frame.evaluate(()=>window.mockButtons=[])
  await until(()=>moves.at(-1)?.down===false)
  if(phone){
    // The in-game options button is hidden until the shared lobby closes.
    await phone.locator('#options').click()
    assert.equal(await phone.locator('#reduced').count(),0)
    assert.equal(await phone.locator('#race').evaluate(()=>LANcadeMotion.matches),true)
    await phone.locator('#settings form button').click()
    await guest.focus('#game iframe')
    await guest.keyboard.down('Space')
    await until(()=>guestMoves.some(m=>m.down))
    await guest.keyboard.up('Space')
    await until(()=>guestMoves.at(-1)?.down===false)
  }
  await until(()=>state.tick>64)
  const distances=await h.locator('#ranking .rank strong').allTextContents()
  const metres=distances.map(s=>parseFloat(s.replace(',','.')))
  assert.ok(metres.every((m,i)=>m>0&&(!i||m<=metres[i-1])))
  if(mode==='session'){
    await snap('handy',guest)
    await snap('duell')
    await guest.reload()
    await phone.locator('#race').waitFor()
    await until(()=>state.players[1].online)
  }
  if(mode==='quick'||mode==='gruppe'){
    await snap('probe')
    const rect=await h.locator('#race').boundingBox()
    await host.mouse.move(rect.x+rect.width*.7,rect.y+100)
    await host.mouse.down()
    await until(()=>moves.at(-1)?.down===true)
    await host.mouse.up()
    await until(()=>moves.at(-1)?.down===false)
    if(mode==='quick'){
      await sleep(2500);await snap('quick')
      await host.keyboard.down('Space')
      await until(()=>state.players[0].y===23)
      await snap('decke')
      await host.keyboard.up('Space')
      return
    }
  }
  if(mode==='full'){
    const viewer=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    watch(viewer,[])
    await viewer.goto(invite);await viewer.fill('#nick','Toni');await viewer.click('#saveName')
    await viewer.click(open)
    await viewer.frameLocator('iframe').locator('#watch').waitFor()
    await viewer.frameLocator('iframe').locator('#next').click()
    await snap('zuschauer',viewer)
    await viewer.close()
    await host.keyboard.press('F2')
    await host.waitForSelector('#keySettings[open]')
    await host.click('#keyDone')
    await h.locator('#race').click()
  }
  const track=course(state.seed,state.mode)
  let held=false,nextShot=0
  const taken=new Set()
  while(state.phase==='running'){
    assert.deepEqual(errors,[])
    const p=state.players[0]
    if(mode==='full'&&p.chain>=18&&!taken.has('wake')){
      taken.add('wake')
      await snap('windschatten')
    }
    if(mode==='full'&&p.shot&&!taken.has('shot')){
      taken.add('shot')
      await snap('rakete')
    }
    if(mode==='full'&&p.ride&&!taken.has(p.ride)){
      taken.add(p.ride)
      await snap('fahrzeug-'+p.ride)
    }
    if(mode==='full'&&state.tick>110&&!taken.has('start')){
      taken.add('start')
      await snap('start')
    }
    const danger=track.hazards.find(a=>a.x>p.x-5)
    let goal=track.items.find(a=>a.x>p.x+7)?.y??10
    if(danger&&danger.x-p.x<20)goal=danger.high?15:4
    const press=p.ride===3?(!held&&p.y<goal):p.ride===4?(!held&&p.invert!==(goal>p.y)):p.y+.18*p.vy<goal
    if(press!==held){
      if(press)await host.keyboard.down('Space')
      else await host.keyboard.up('Space')
      held=press
    }
    if(nextShot<4&&state.tick>nextShot*1800+310){
      await snap(mode+'-'+nextShot)
      if(phone)await snap('mobil-'+nextShot,guest)
      nextShot++
    }
    await sleep(45)
  }
  if(held)await host.keyboard.up('Space')
  console.log(mode,state.players.map(p=>[p.x,p.coins,p.drafts,p.hits]))
  assert.equal(state.tick,7200)
  assert.ok(state.report.awards.every(a=>a.honor&&a.points===0))
  if(mode==='solo'||mode==='full'){
    await sleep(1150)
    await snap('finish-'+mode)
  }
  await h.locator('#results').waitFor()
  if(mode==='session'){
    await h.locator('#details').waitFor()
    const awards=state.report.awards.length
    for(let i=0;awards&&i<=awards;i++){
      await h.locator('#nextAward:enabled').click()
      await until(()=>state.report.step>i)
      if(i===0)await snap('achievement')
    }
    await host.waitForSelector('#seriesStart:visible')
    await snap('session-punkte')
    await host.click('#seriesStart')
    await h.locator('#listen').waitFor()
  }else{
    await h.locator('#skipReport').click()
    await h.locator('#details').waitFor()
    if(state.report.awards.length)await h.locator('#finishReport').click()
    await h.locator('#again').waitFor()
    await sleep(600)
    await snap('endstand')
    await h.locator('#details').click()
    await h.locator('#statistics[open]').waitFor()
    if(mode==='full'){
      const me=state.players.find(p=>p.bot==null)
      if(me.lesson)await h.locator('#statistics').getByText(/Erste Chance/).waitFor()
      await h.locator('#statistics').getByText('Goldbögen',{exact:true}).waitFor()
      if(me.rideBest?.some(Boolean))await h.locator('#statistics').getByText(/Deine längsten Fahrten/).waitFor()
      if(me.passes)await h.locator('#statistics').getByText(/Häufigstes Windduell/).waitFor()
      await snap('flugstatistik')
    }
    await h.locator('#statistics button').click()
    const seed=state.seed
    await readyAll(browser)
    await h.locator('#again').click()
    await until(()=>state.round===2&&state.phase==='running')
    if(mode==='full')assert.equal(state.seed,seed)
    await host.click('#back')
    await host.getByRole('button',{name:'Zur Lobby',exact:true}).click()
    await host.locator(open).waitFor()
  }
}
run().then(()=>{assert.deepEqual(errors,[]);console.log('OK',mode)})
.catch(e=>{console.error(e,errors,log);process.exitCode=1})
.finally(async()=>{await browser?.close();server.kill()})
