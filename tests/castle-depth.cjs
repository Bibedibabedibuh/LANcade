const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const readyAll=require('./ready-all.cjs')
const exe=process.argv[2]&&require('node:path').resolve(process.argv[2])
const server=require('child_process').spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
let browser
;(async()=>{
 const url=await new Promise(ok=>server.stdout.on('data',d=>{const u=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];if(u)ok(u)}))
 browser=await chromium.launch({channel:'chrome',headless:true})
 const tab=await browser.newPage({viewport:{width:1366,height:820}})
 tab.setDefaultTimeout(7500)
 const errors=[]
 tab.on('pageerror',e=>errors.push(e.message))
 await tab.goto(url)
 await tab.click('#soloMode');await tab.click('[data-game=castle] .enter')
 const a=tab.frameLocator('iframe'),world=a.locator('#world')
 await a.locator('#roster button').first().waitFor()
 await a.locator('#players').click()
 await a.locator('#add').click()
 await a.locator('#rules').click()
 await readyAll(browser)
 await world.evaluate(async()=>{
  const {Field}=await import('./field.js'),update=Field.prototype.update
  Field.prototype.update=function(s){window.snapshot=s;update.call(this,s)}
 })
 await a.locator('#start').click()
 await a.locator('#liveRank .mine').waitFor()

 const scenes=await world.evaluate(async()=>{
  const {Field}=await import('./field.js')
  const {defaults}=await import('./rules.js')
  const result={}
  const {gemBar}=await import('./indicators.js')
  const strip=document.createElement('canvas'),ctx=strip.getContext('2d',{willReadFrequently:true})
  strip.width=180;strip.height=42
  for(const zoom of [.78,1,1.54,1.98])for(const slots of [4,5]){
   for(const color of ['#63bdff','#ff5555']){
    const paint=level=>{
     ctx.resetTransform();ctx.clearRect(0,0,180,42)
     ctx.setTransform(zoom,0,0,zoom,90.23,1.3)
     gemBar(ctx,0,0,level,color,slots)
     if(Math.abs(ctx.getTransform().a-zoom)>1e-6)throw Error('Zoom nach Stufenanzeige verändert')
     return ctx.getImageData(0,0,180,42).data
    }
    const blank=paint(0),full=paint(slots)
    if(blank.some(Boolean))throw Error('Edelsteine vor Fertigstellung')
    for(let n=1;n<=slots;n++){
     const row=paint(n)
     let lit=0,inside=false
     for(let x=0;x<180;x++){
      let colored=false
      for(let y=0;y<42;y++){
       const j=4*(x+y*180)
       if(row[j+3]!==full[j+3])throw Error('Fassung ändert Größe')
       if(color==='#63bdff'?row[j+2]>row[j]+40:row[j]>row[j+1]+65)colored=true
      }
      if(colored&&!inside)lit++
      inside=colored
     }
     if(lit!==n)throw Error('Edelsteine '+[zoom,slots,color,n,lit])
    }
   }
  }
  const {lamps,sockets}=await import('./lighting.js')
  const {stronghold,structure,art}=await import('./art.js')
  // Render the actual atlases and verify all sockets on the four seasonal sets.
  const sheet=document.createElement('canvas'),g=sheet.getContext('2d')
  sheet.width=4*260;sheet.height=4*235+3*182
  g.imageSmoothingEnabled=false
  g.fillStyle='#153633';g.fillRect(0,0,sheet.width,sheet.height)
  const overlay=document.createElement('canvas'),layer=overlay.getContext('2d',{willReadFrequently:true})
  overlay.width=overlay.height=200
  for(let theme=0;theme<4;theme++)for(let n=0;n<21;n++){
   const castle=n<4,level=castle?n+1:null,k=n-4
   const x=castle?130+260*n:85+k%6*174,y=castle?165+235*theme:1065+182*Math.floor(k/6)
   const b={x,y,k,level:2},size=castle?160:128
   const atlas=castle?art.forts:art.structures
   const row=castle?theme:k===6?8+theme:theme*2
   const px=atlas.getContext('2d').getImageData((castle?n:k)*size,row*size,size,size).data
   for(const {light} of sockets(b,level,theme)){
    const i=light.x,j=light.y
    if(!px[(i+j*size)*4+3])throw Error('Unbefestigtes Licht '+[theme,n,i,j])
   }
   // A bare lighting layer must remain transparent outside the fixtures.
   if(!theme)for(const night of [0,1]){
    layer.clearRect(0,0,200,200)
    lamps(layer,{...b,x:100,y:140},level,600,night,theme)
    const rgba=layer.getImageData(0,0,200,200).data
    for(let i=0;i<rgba.length;i+=4){
     if(rgba[i+3]>100&&rgba[i]+rgba[i+1]+rgba[i+2]<100)throw Error('Schwarze Fläche im Licht '+n)
    }
   }
   if(!castle&&theme)continue
   g.save();g.translate(x,y)
   const scale=castle?1.26:2.1
   g.scale(scale,scale);g.translate(-x,-y)
   if(castle)stronghold(g,theme,n,x,y-40,188,'#65b1ef')
   else structure(g,atlas,theme,k,x,y,71,false,k===6,'#65b1ef')
   lamps(g,b,level,600,1,theme)
   g.restore()
  }
  result['lamps']=sheet.toDataURL().split(',')[1]
  const heraldry=document.createElement('canvas'),p=heraldry.getContext('2d')
  heraldry.width=960;heraldry.height=744
  p.fillStyle='#153633';p.fillRect(0,0,960,744)
  p.imageSmoothingEnabled=false
  const {buildings}=await import('./rules.js')
  const {playerTile}=await import('./art.js')
  const items=[16,11,12,2,3,4,5,7,8]
  for(const [index,k] of items.entries()){
   const x=index%3*320+160,y=Math.floor(index/3)*248+166
   const tile=playerTile(art.structures,k*128,0,128,128,'#65b1ef')
   p.save()
   p.translate(x,y);p.scale(200/71,200/71)
   p.drawImage(tile,-36,-57,71,71)
   lamps(p,{x:0,y:0,k,level:2},null,600,1,0)
   p.restore()
   p.fillStyle='#eed2a4';p.font='bold 20px Georgia';p.textAlign='center'
   p.fillText(buildings[k][0],x,y+65)
   for(let row=0;row<4;row++){
    const icon=tint=>playerTile(art.structures,k*128,row*256,128,128,tint).toDataURL()
    if(icon('#65b1ef')===icon('#ee6148'))throw Error('Spielerfarbe fehlt bei '+k)
   }
  }
  result['standards']=heraldry.toDataURL().split(',')[1]
  const flags=document.createElement('canvas')
  flags.width=640;flags.height=248
  const pair=flags.getContext('2d')
  pair.drawImage(heraldry,320,0,320,248,0,0,320,248)
  pair.drawImage(heraldry,320,496,320,248,320,0,320,248)
  result['flags']=flags.toDataURL().split(',')[1]
  for(const [layout,land] of [[8,0],[9,1],[10,0]]){
   const el=document.createElement('canvas')
   el.style.cssText='position:fixed;left:-2000px;width:1040px;height:560px'
   document.body.append(el)
   const field=new Field(el,document.createElement('canvas'),{...defaults,layout,land})
   const {x,y}=layout===9?field.map.bridges[1]:field.map.bridges[0]
   const s=structuredClone(window.snapshot),t=s.team,h=t.heroes[0]
   t.castle=3;t.hp=defaults.base;t.vision=null
   t.mobs=[];t.pets=[];t.buildings=[];t.heroes=[h]
   Object.assign(h,{x:x-36,y:y-12})
   field.pitch=28;field.zoom=1.83
   field.center({x,y})
   s.tick=layout===10?1240:200;s.wave=1
   t.missiles=['arrow','shell','fire','ice','lightning','magic'].map((projectile,i)=>({
    x:x-295,y:y-68+i*36,to:{x:x+260,y:y-150+56*i},windup:0,age:1+i*.36,steps:5,height:12,endHeight:12,projectile
   }))
   t.fx=[{type:'blood',x:x-12,y:y+33,r:1},{type:'bones',x:x+32,y:y-40,r:1},
    {type:'impact',projectile:'shell',height:9,x:x+146,y:y+97,r:65,color:'#ff9335'}]
   field.update(s)
   const render=(name,ms)=>{
    field.draw(h,null,null,field.time+ms)
    result[name]=el.toDataURL().split(',')[1]
   }
   render('depth-'+layout,147)
   if(!field.depth||field.shots.length!==6||!field.shake||!field.shots.at(-1).trail.length)throw Error('Effekt fehlt')
   field.pitch=0
   render('flat-'+layout,270)
   const {weather}=await import('./weather.js')
   const rain=document.createElement('canvas')
   rain.width=el.width;rain.height=el.height
   const c=rain.getContext('2d')
   const before=rain.toDataURL()
   weather(c,field,1000)
   if(rain.toDataURL()===before)throw Error('Kein Niederschlag in Draufsicht')
   c.clearRect(0,0,rain.width,rain.height)
   field.pitch=28;field.camera()
   weather(c,field,1000)
   if(rain.toDataURL()===before)throw Error('Kein Niederschlag in Schrägsicht')
   if(layout===8){
    const base=field.map.end
    field.center(base)
    t.fx=[];t.missiles=[]
    s.tick=1240
    t.buildings=[0,1,7,9,13,14,15,16].map((k,i)=>({x:base.x+(i<4?-1:1)*(142+i%2*58),y:base.y+Math.floor(i%4)*85-105,k,owner:h.id,id:9300+i,time:0,level:1,mana:0}))
    field.update(s)
    render('depth-night',230)
    s.tick=200
    render('depth-day',290)
    // Show each design in the same scene, at gameplay scale and with HUD overlays.
    const positions=[[-192,-64],[192,-64],[192,64],[-256,64],[-128,64],[128,64],[-128,-192],[0,-192],[128,-192]]
    t.buildings=items.map((k,i)=>({x:base.x+positions[i][0],y:base.y+positions[i][1],k,owner:h.id,id:9500+i,time:0,level:2,mana:213}))
    s.wave=3;s.tick=500
    field.center({x:base.x,y:base.y-70})
    field.pitch=10;field.zoom=1.98
    field.update(s)
    render('standards-field',320)
    s.tick=1240
    render('standards-evening',365)
    t.buildings=[0,1,2,3,7].map((k,i)=>({x:base.x+(i-2)*128,y:base.y+132,k,owner:h.id,id:9600+i,time:0,level:i+1}))
    s.tick=200
    field.center(base);field.pitch=0
    field.update(s)
    render('gem-bars',390)
    t.buildings[2].time=10
    field.pitch=28;field.zoom=1
    render('gem-upgrade',420)
    field.center({x,y})
    field.update({...s,team:{...t,hp:0}})
    if(!field.travel)throw Error('Kamerafahrt fehlt')
    for(let i=1;i<=38;i++)field.draw(h,null,null,field.time+i*60)
    if(field.travel||Math.abs(field.y-base.y)>1)throw Error('Burg nicht erreicht')
   }
   field.dispose();el.remove()
  }
  return result
 })
 for(const [file,data] of Object.entries(scenes))require('node:fs').writeFileSync('shots/castle-'+file+'.png',Buffer.from(data,'base64'))
 assert.deepEqual(errors,[])
 console.log('Alle drei Karten, Wetter, Nachtlicht, Geschosse, Explosionen und Kamerafahrt geprüft')
})().catch(err=>{console.error(err);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
