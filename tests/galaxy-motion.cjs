// Run the actual engine and renderer with staged encounters for visual QA.
const {createCanvas,Image}=require('@napi-rs/canvas')
const sharp=require('sharp')
const {writeFileSync,mkdirSync,readFileSync}=require('node:fs')
const assert=require('node:assert/strict')
const path=require('node:path')
const root=path.join(__dirname,'..')
const output=name=>path.join(root,'shots','galaxy-'+name)
global.document={createElement:()=>createCanvas(48,48)}
global.Image=class extends Image{
  set src(file){super.src=readFileSync(path.join(root,'app/public',file))}
}
async function run(){
  const {terrain,sprite,bitmap,shadow,hullDamage}=await import('../app/public/galaxy/art.js')
  const {render,drawBorders,animateGhosts,rankLayout,drawRanks}=await import('../app/public/galaxy/render.js')
  const {environment}=await import('../app/public/galaxy/environment.js')
  const {createMatch,tick,standings}=await import('../app/games/galaxy/engine.mjs')
  const {view}=await import('../app/games/galaxy/index.mjs')
  const {surface}=await import('../app/games/galaxy/ground.mjs')
  mkdirSync(path.dirname(output('')), {recursive:true})
  const gallery=bitmap(672,416)
  const types=['needle','interceptor','sniper','spinner','layer','carrier','raider']
  const pose=bitmap(144,144)
  function distinct(type,s,frames){
    const unique=new Set()
    for(const frame of frames){
      pose.clearRect(0,0,144,144)
      sprite(pose,type,72,72,s,1,frame)
      unique.add(pose.canvas.toBuffer('image/png').toString('base64'))
    }
    assert.ok(unique.size>=3,'missing poses on '+type+' '+s)
  }
  for(let stage=0;stage<10;stage++){
    await terrain(stage).decode()
    distinct('core',stage,[0,4,8,12])
  }
  for(let ship=0;ship<3;ship++)distinct('player',ship,[-4,0,4])
  const projection=bitmap(464,360)
  const canyon=createMatch([{id:'p'}],{stage:1}).players[0]
  canyon.scroll=580
  surface(canyon,3)
  environment(projection,view(canyon),3)
  for(const x of [49,232,415])for(const y of [42,180,318]){
    for(const type of ['player','wing','core']){
      const sample={globalAlpha:1,drawImage(mask,u,v){
        assert.equal(Math.sign(u+mask.width/2-x),Math.sign(232-x))
        assert.equal(Math.sign(v+mask.height/2-y),Math.sign(180-y))
      }}
      shadow(sample,type,x,y,0)
    }
    shadow(projection,'player',x,y,0)
    sprite(projection,'player',x,y,0,1,0,'#68edff',1)
  }
  const grid=bitmap(928,720)
  grid.drawImage(projection.canvas,0,0,928,720)
  writeFileSync(output('parallax.png'),grid.canvas.toBuffer('image/png'))
  const lighting=bitmap(464*2,180*5),shades=new Set()
  for(let s=0;s<10;s++){
    const scene=bitmap(464,360),p=createMatch([{id:'p'}],{stage:s}).players[0]
    p.scroll=s===0?0:415
    surface(p,1)
    environment(scene,view(p),5)
    const swatch=bitmap(48,48)
    sprite(swatch,'player',24,24,0,1,0,'#edf4ff',s)
    shades.add(swatch.canvas.toBuffer('image/png').toString('base64'))
    scene.drawImage(swatch.canvas,33,46)
    sprite(scene,'heavy',129,71,s)
    sprite(scene,'core',231,82,s)
    sprite(scene,'core',376,82,s)
    hullDamage(scene,376,82,s,0,.2,2)
    lighting.drawImage(scene.canvas,0,0,464,180,464*(s%2),180*Math.floor(s/2),464,180)
  }
  assert.equal(shades.size,10,'ten distinct environment lights')
  writeFileSync(output('lighting.png'),lighting.canvas.toBuffer('image/png'))
  for(let ship=0;ship<3;ship++){
    const tinted=bitmap(48,48)
    sprite(tinted,'ghost',24,24,ship,1,0,'#ff4979')
    const data=tinted.getImageData(0,0,48,48).data
    const shades=new Set()
    for(let i=0;i<data.length;i+=4)if(data[i+3]){
      assert.ok(data[i]>data[i+2]&&data[i+2]>data[i+1],'full ghost tinted in pilot colour')
      shades.add(data[i])
    }
    assert.ok(shades.size>12,'preserve shading on coloured ghosts')
  }
  distinct('wall',8,[0,2,4])
  gallery.fillStyle='#172436';gallery.fillRect(0,0,672,416)
  types.forEach((type,i)=>sprite(gallery,type,48+i*96,48,0,type==='carrier'?1.65:2.5))
  for(let s=0;s<10;s++)sprite(gallery,'core',68+s%5*134,169+153*Math.floor(s/5),s,1,3)
  writeFileSync(output('fleet.png'),gallery.canvas.toBuffer('image/png'))
  const check=bitmap(464,360)
  const old={stage:1,scroll:3600,slot:0,sector:0},fresh={...old,stage:2,scroll:0,sector:1}
  function contrast(world,time){
    environment(check,world,time)
    const data=check.getImageData(0,0,464,360).data
    let edges=0
    for(let i=1;i<data.length-1856;i+=4)edges+=Math.abs(data[i]-data[i+1856])
    return edges
  }
  const start=contrast(old,0)
  assert.equal(contrast(fresh,.1),start)
  const mid=contrast(fresh,.625),end=contrast(fresh,1.3)
  assert.ok(mid<Math.min(start,end)*.55,'directional motion blur')
  const jumped={...fresh,scroll:890,fx:[{pickup:'teleport',t:.275}]}
  const peak=contrast(jumped,2)
  const clear=contrast({...jumped,fx:[]},2)
  assert.ok(peak<clear*.6,'warp softens vertical edges')
  assert.equal(contrast({...jumped,fx:[{pickup:'teleport',t:.56}]},2),clear)
  const game=createMatch([{id:'a',name:'Viper'},{id:'b',name:'Mika',ship:2}],{stage:1},29)
  const [pilot,rival]=game.players
  game.time=24
  Object.assign(pilot,{score:23540,distance:3400,scroll:3400,mid:true,wave:20,up:[2,2,1,0,2,1],cursor:1,nova:3})
  Object.assign(rival,{x:66,y:190,score:22310,distance:2950})
  const c=bitmap(640,360),hud=bitmap(1280,720),large=bitmap(1280,720)
  // The selected tile switches back to amber as soon as a level is available.
  const {upgradeLimit}=await import('../app/public/galaxy/rules.js')
  const upgradeDemo=createMatch([{id:'demo',name:'Test'}],{},29)
  upgradeDemo.time=10
  const [demoPilot]=upgradeDemo.players
  for(const [slot,left] of [5,68,164,220,290,392].entries()){
    demoPilot.cursor=slot
    for(const full of [true,false]){
      const value=upgradeLimit(slot)-(full?0:1)
      if(slot===5)demoPilot.nova=value
      else demoPilot.up[slot]=value
      render(c,{rows:standings(upgradeDemo),world:view(demoPilot),settings:upgradeDemo,time:10,marks:[[]]},null,false,hud)
      const pixel=hud.getImageData(2*left+2,688,1,1).data
      assert.equal(Buffer.from(pixel.slice(0,3)).toString('hex'),full?'a4a8ae':'ffbd51','upgrade slot '+slot)
    }
  }
  const seekers=createMatch([{id:'a',name:'Viper'}],{stage:2},87)
  const launcher=seekers.players[0],salvoFrames=[]
  seekers.time=20
  Object.assign(launcher,{scroll:60,distance:60,wave:20,y:296,rocketReload:.18,up:[1,3,0,0,3,0]})
  for(const [x,y,vx] of [[342,90,-32],[220,66,21]]){
    launcher.enemies.push({id:++launcher.uid,type:'dart',x,y,vx,vy:5,w:10,h:10,hp:3,max:3,age:0,cd:3})
  }
  for(let i=0;i<102;i++){
    tick(seekers);tick(seekers)
    const state={rows:standings(seekers),world:view(launcher),time:seekers.time,settings:seekers,marks:[[]]}
    render(c,state,null,false,hud)
    if(i===18){
      assert.equal(state.world.shots.length,3)
      assert.equal(new Set(launcher.shots.map(b=>b.target)).size,3)
      large.drawImage(c.canvas,0,0,1280,720)
      large.drawImage(hud.canvas,0,0)
      writeFileSync(output('seekers.png'),large.canvas.toBuffer('image/png'))
    }
    c.drawImage(hud.canvas,0,0,640,360)
    salvoFrames.push(Buffer.from(c.getImageData(0,0,640,360).data))
  }
  assert.equal(launcher.shotsFired,6)
  assert.equal(launcher.kills,2)
  await sharp(Buffer.concat(salvoFrames),{raw:{width:640,height:360*salvoFrames.length,channels:4,pageHeight:360}})
    .webp({quality:95,effort:2,loop:0,delay:salvoFrames.map((_,i)=>i%3===2?34:33)}).toFile(output('seekers.webp'))
  console.log('PASS automatic seeker volleys and lock markers')
  const transition=createMatch([{id:'lead',name:'Viper'},{id:'rival',name:'Mika',ship:2}],{mode:'survival'},42)
  const lead=transition.players[0],changeFrames=[]
  transition.time=83
  Object.assign(lead,{scroll:3600,distance:3600,mid:true,end:true,wave:20,cruise:0,slow:.4,score:8420})
  surface(lead)
  for(let i=0;i<78;i++){
    const state={rows:standings(transition),world:view(lead),time:transition.time,settings:transition,marks:[[],[]]}
    render(c,state,null,false,hud)
    if(i===37){
      assert.equal(state.world.stage,1)
      assert.equal(Math.ceil(state.world.startIn),2)
      large.drawImage(c.canvas,0,0,1280,720)
      large.drawImage(hud.canvas,0,0)
      writeFileSync(output('next-level.png'),large.canvas.toBuffer('image/png'))
    }
    c.drawImage(hud.canvas,0,0,640,360)
    changeFrames.push(Buffer.from(c.getImageData(0,0,640,360).data))
    for(let n=0;n<3;n++)tick(transition)
  }
  assert.equal(lead.startIn,0)
  await sharp(Buffer.concat(changeFrames),{raw:{width:640,height:360*changeFrames.length,channels:4,pageHeight:360}})
    .webp({quality:92,effort:2,loop:0,delay:changeFrames.map(()=>50)}).toFile(output('next-level.webp'))
  console.log('PASS three-second countdown and level preview')
  function ghostRegion(distance,sector=0,dead=0){
    const rows=standings(game)
    Object.assign(rows[1],{distance,sector,dead})
    render(c,{rows,world:view(pilot),time:24,settings:{mode:'score',minutes:5},marks:[[],[]]},'b',false,hud)
    return Buffer.concat([c,hud].map((ctx,i)=>Buffer.from(ctx.getImageData(20<<i,148<<i,90<<i,70<<i).data)))
  }
  const alone=ghostRegion(pilot.distance,0,1)
  assert.deepEqual(ghostRegion(pilot.distance-.01),alone)
  assert.deepEqual(ghostRegion(pilot.distance+1),alone)
  assert.deepEqual(ghostRegion(pilot.distance,1),alone)
  const beside=ghostRegion(pilot.distance)
  assert.notDeepEqual(beside,alone)
  assert.deepEqual(ghostRegion(pilot.distance+.99),beside)
  // The same strip of terrain and the same ghost must move by exactly 12 px.
  const sampleCamera=(x,dx)=>{
    pilot.x=x
    ghostRegion(pilot.distance)
    return [c,hud].map((ctx,i)=>Buffer.from(ctx.getImageData((30+dx)<<i,135<<i,370<<i,80<<i).data))
  }
  const center=sampleCamera(232,0)
  for(const [x,dx] of [[15,12],[449,-12]]){
    const sample=sampleCamera(x,dx)
    for(let i=0;i<2;i++)assert.ok(center[i].equals(sample[i]),'camera layer '+i)
  }
  pilot.x=232
  const showcase=createMatch([{id:'v',name:'Viper'},{id:'m',name:'Mika',ship:2,color:3},
    {id:'k',name:'KI 1',ship:1,color:4,bot:1},{id:'s',name:'Sora',color:2}],{stage:2,mode:'survival'},36)
  showcase.time=18
  showcase.players.forEach((p,i)=>Object.assign(p,{x:[232,112,328,400][i],y:[279,219,251,181][i],
    distance:712,scroll:712,wave:20,score:3400-i*350}))
  const [local]=showcase.players
  local.items=[{x:232,y:107,type:'cash'}]
  surface(local,1)
  const stage=bitmap(640,360)
  render(stage,{rows:standings(showcase),world:view(local),time:18,settings:{mode:'survival',minutes:5},marks:[[],[],[],[]]},'m',false,hud)
  large.drawImage(stage.canvas,0,0,1280,720)
  large.drawImage(hud.canvas,0,0)
  writeFileSync(output('bonuses.png'),large.canvas.toBuffer('image/png'))
  // A real place change, a steady place and the reverse direction, all on
  // the same viewport. A different score alone must not restart the pulse.
  const racer=bitmap(1280,720),opponent=showcase.players[1]
  function position(time,distance,name){
    opponent.distance=distance
    render(stage,{rows:standings(showcase),world:view(local),time,settings:showcase,marks:[[],[],[],[]]},'m',false,racer)
    if(name){
      large.drawImage(stage.canvas,0,0,1280,720)
      large.drawImage(racer.canvas,0,0)
      writeFileSync(output(name+'.png'),large.canvas.toBuffer('image/png'))
    }
    return Buffer.from(racer.getImageData(6,6,174,52).data)
  }
  // A rival gaining metres alone cannot change Survival rank.
  for(const p of showcase.players.slice(2))p.deaths.push(300)
  const first=position(18,712.1)
  assert.deepEqual(position(18.05,713),first)
  local.deaths.push(712)
  const down=position(18.1,713,'position-down')
  assert.ok(down.includes(Buffer.from([255,81,102,255])))
  assert.ok(!position(18.4,714).equals(down))
  assert.deepEqual(position(18.6,715),down)
  opponent.deaths.push(715)
  const up=position(19,712.9,'position-up')
  assert.ok(up.includes(Buffer.from([84,255,153,255])))
  local.score+=100
  assert.deepEqual(position(20,712.5),first)
  Object.assign(opponent,{x:local.x,y:local.y,ship:local.ship})
  position(21,712.5,'position-overlap')
  const tag=()=>Buffer.from(racer.getImageData(380,490,166,45).data)
  const overlap=tag()
  opponent.ship=2
  position(21,712.5)
  assert.ok(!tag().equals(overlap),'ship remains recognizable on the callsign even directly behind the player')
  // Sample the real sprite and its HUD tag separately during a pass.
  const fading={},samples=[],framesOut=[],crop=bitmap(560,280)
  const edges=[bitmap(1280,72),bitmap(1280,72)],edgeMotion={},edgeFrames=[],edgeStrip=bitmap(1280,144)
  function edgeBrightness(c,ahead){
    // Measure name, distance, connecting line and triangle independently.
    const peak=(x,y,w,h)=>{
      const pixels=c.getImageData(x*2,y*2,w*2,h*2).data
      let red=0
      for(let i=0;i<pixels.length;i+=4)red=Math.max(red,pixels[i])
      return red
    }
    return [peak(183,ahead?2:19,30,14),peak(245,ahead?2:19,39,14),
      peak(140,ahead?20:9,70,6),peak(140,ahead?29:0,13,7)]
  }
  let background
  Object.assign(opponent,{x:146,y:238,distance:710})
  const flight={rows:standings(showcase),world:view(local),time:22,settings:showcase,marks:[[],[],[],[]]}
  const own=flight.rows.find(a=>a.slot===0),other=flight.rows.find(a=>a.slot===1)
  for(let ms=0;ms<=1200;ms+=25){
    other.distance=ms<200?711:ms<625?712:713
    animateGhosts(fading,flight.rows,own,ms)
    render(stage,flight,'m',false,racer,null,fading)
    const tag=racer.getImageData(240,400,104,46).data
    const hull=stage.getImageData(124,219,44,40).data
    if(!ms)background=Buffer.from(hull)
    let opacity=0,delta=0
    for(let i=3;i<tag.length;i+=4)opacity+=tag[i]
    for(let i=0;i<hull.length;i++)delta+=Math.abs(hull[i]-background[i])
    drawBorders(edges,flight,edgeMotion,ms,fading)
    samples.push([opacity,delta,...edgeBrightness(edges[1],false),...edgeBrightness(edges[0],true)])
    edges.forEach((c,i)=>edgeStrip.drawImage(c.canvas,0,i*72))
    edgeFrames.push(Buffer.from(edgeStrip.getImageData(0,0,1280,144).data))
    crop.drawImage(stage.canvas,90,175,280,140,0,0,560,280)
    crop.drawImage(racer.canvas,180,350,560,280,0,0,560,280)
    framesOut.push(Buffer.from(crop.getImageData(0,0,560,280).data))
  }
  for(const field of [0,1]){
    const value=ms=>samples[ms/25][field]
    assert.ok(value(200)===0&&value(275)>0&&value(275)<value(350))
    assert.ok(value(700)>value(825)&&value(825)>0&&value(975)===0)
  }
  for(let i=0;i<4;i++){
    const top=ms=>samples[ms/25][6+i],bottom=ms=>samples[ms/25][2+i]
    assert.ok(bottom(200)>bottom(325)&&bottom(325)>bottom(500),'lower marker fades out '+i)
    assert.ok(top(625)<top(700)&&top(700)<top(800),'upper marker fades in '+i)
  }
  await sharp(Buffer.concat(edgeFrames),{raw:{width:1280,height:144*edgeFrames.length,channels:4,pageHeight:144}})
    .webp({lossless:true,effort:2,loop:0,delay:edgeFrames.map(()=>25)}).toFile(output('edge-fade.webp'))
  console.log('PASS border arrows, connectors, names and distances fade together')
  await sharp(Buffer.concat(framesOut),{raw:{width:560,height:280*framesOut.length,channels:4,pageHeight:280}})
    .webp({quality:90,effort:2,loop:0,delay:framesOut.map(()=>25)}).toFile(output('ghost-fade.webp'))
  const names=['Viper','Mika','Finn','Nova','Rika','KI 1','Komet','KI 2','Jax','Lea','Echo','KI 3']
  const race=createMatch(names.map((name,i)=>({name,id:'pilot'+i})),{stage:1,mode:'survival'},43)
  race.time=18
  const leader=race.players[0]
  const raceScene=bitmap(640,360)
  race.players.forEach((p,i)=>{
    Object.assign(p,{distance:5000+(i%2?1:-1)*i*23,scroll:580,wave:20,x:i?30+(i*69)%395:232})
    surface(p,1)
  })
  race.players[1].seed=589
  for(const [i,j] of [[1,2],[4,7],[6,9]]){
    const attacker=race.players[i]
    attacker.attack=100
    attacker.actions={sabotage:true,target:race.players[j].id}
  }
  tick(race)
  const rails=[bitmap(1280,72),bitmap(1280,72)]
  {
    const scene=createMatch(names.map((name,i)=>({name,id:'high'+i})),{mode:'boss'},60412)
    scene.time=0
    tick(scene)
    const p=scene.players[0]
    p.y=18
    p.bullets.push({id:++p.uid,x:232,y:258,vx:0,vy:0,t:0})
    for(const x of [15,232,449]){
      p.x=x
      const state={rows:standings(scene),world:view(p),settings:scene,time:scene.time,marks:names.map(()=>[])}
      render(raceScene,state,null,false,hud,[])
      const center=x===232?232:x===15?27:437
      assert.equal(hud.getImageData(center*2,36,1,1).data[3],0,'top flight path is clear')
      if(x===232)assert.equal(hud.getImageData(464,516,1,1).data[3],0,'bullet above callsign')
    }
  }
  const framed=bitmap(1280,864)
  const cameraFrames=[],preview=bitmap(640,432),motion={}
  const cameraState={rows:standings(race).filter(a=>a.slot<=6),world:view(leader),settings:{mode:'survival',minutes:5},marks:names.map(()=>[])}
  const localRow=cameraState.rows.find(a=>a.slot===leader.slot)
  cameraState.rows.forEach((a,i)=>{a.rank=i+1;a.lock=0})
  for(let i=0;i<90;i++){
    const angle=i*Math.PI/45
    cameraState.time=race.time+i/20
    localRow.x=Math.round(232+217*Math.sin(angle))
    for(const a of cameraState.rows)if(a!==localRow){
      a.x=Math.round(232+175*Math.sin(angle+.93*a.slot))
      const gap=60+45*Math.sin(angle+a.slot)
      a.distance=localRow.distance+(a.slot%2?gap:-gap)
      a.value=a.score=Math.floor(a.distance)
    }
    cameraState.rows.sort((a,b)=>b.distance-a.distance)
    cameraState.rows.forEach((a,i)=>{a.rank=i+1})
    render(raceScene,cameraState,null,false,hud)
    drawBorders(rails,cameraState,motion,i*50)
    preview.drawImage(rails[0].canvas,0,0,640,36)
    preview.drawImage(raceScene.canvas,0,36)
    preview.drawImage(hud.canvas,0,36,640,360)
    preview.drawImage(rails[1].canvas,0,396,640,36)
    cameraFrames.push(Buffer.from(preview.getImageData(0,0,640,432).data))
  }
  await sharp(Buffer.concat(cameraFrames),{raw:{width:640,height:432*cameraFrames.length,channels:4,pageHeight:432}})
    .webp({quality:92,effort:2,loop:0,delay:Array(cameraFrames.length).fill(50)}).toFile(output('camera.webp'))
  console.log('PASS camera, ghost labels and external indicators')
  // Two display frames per network update, including exact ties and crossings.
  const arrowFrames=[],arrowMotion={},arrowStrip=bitmap(1280,144)
  const crossing={...cameraState,rows:standings(race)}
  const colors=(await import('../app/public/galaxy/rules.js')).colors
  for(let i=0;i<180;i++){
    const t=Math.floor(i/2)/90
    for(const a of crossing.rows)if(a.slot){
      const offset=Math.floor((a.slot-1)/2)-(a.slot%2?2.5:2)
      const sweep=Math.cos(2*Math.PI*t)
      a.x=232+Math.round(offset*68*(a.slot%2?sweep:Math.max(0,Math.abs(sweep)*1.5-.5)))
    }
    drawBorders(rails,crossing,arrowMotion,i*1000/60)
    for(const [index,c] of rails.entries()){
      arrowStrip.drawImage(c.canvas,0,index*72)
      const pixels=c.getImageData(0,index?0:58,928,14).data
      const seen=new Set()
      for(let j=0;j<pixels.length;j+=4)seen.add(pixels[j]*65536+pixels[j+1]*256+pixels[j+2])
      for(const row of crossing.rows)if(row.slot&&row.slot%2!==index){
        assert.ok(seen.has(parseInt(colors[row.color].slice(1),16)),'missing arrow '+row.slot+' at frame '+i)
      }
    }
    arrowFrames.push(Buffer.from(arrowStrip.getImageData(0,0,1280,144).data))
  }
  await sharp(Buffer.concat(arrowFrames),{raw:{width:1280,height:144*arrowFrames.length,channels:4,pageHeight:144}})
    .webp({lossless:true,effort:2,loop:0,delay:arrowFrames.map((_,i)=>i%3===2?16:17)}).toFile(output('arrows.webp'))
  console.log('PASS all arrow colors remain visible through 180 frames of crossings')
  const slideFrames=[],slideMotion={},demo={...cameraState,rows:standings(race).filter(a=>a.slot<=6)}
  const me=demo.rows.find(a=>!a.slot)
  me.x=232
  for(let i=0;i<120;i++){
    const t=i*Math.PI/60
    for(const a of demo.rows)if(a.slot){
      const upper=a.slot%2
      const shift=upper?Math.cos(t):Math.cos(t-.9)
      const x=[92,286-84*shift,286+84*shift][Math.floor((a.slot-1)/2)]
      a.x=upper?x:464-x
      a.distance=me.distance+(upper?1:-1)*(a.slot*24+Math.round(6*Math.sin(t)))
    }
    drawBorders(rails,demo,slideMotion,i*25)
    for(const [index,c] of rails.entries())arrowStrip.drawImage(c.canvas,0,index*72)
    slideFrames.push(Buffer.from(arrowStrip.getImageData(0,0,1280,144).data))
  }
  await sharp(Buffer.concat(slideFrames),{raw:{width:1280,height:144*slideFrames.length,channels:4,pageHeight:144}})
    .webp({lossless:true,effort:2,loop:0,delay:slideFrames.map(()=>25)}).toFile(output('caption-slide.webp'))
  const rankFrames=[],sidebar={...demo,settings:{mode:'score',minutes:5},rows:demo.rows.map(a=>({...a,lock:0}))}
  let cells=[]
  for(let i=0;i<160;i++){
    for(const a of sidebar.rows){
      const gap=a.slot?26-a.slot*14:-15*Math.cos(i*Math.PI/80)
      a.distance=5000+i+gap
      a.value=a.score=Math.floor(a.distance)
    }
    sidebar.rows.sort((a,b)=>b.value-a.value||a.slot-b.slot)
    sidebar.rows.forEach((a,j)=>{a.rank=j&&a.value===sidebar.rows[j-1].value?sidebar.rows[j-1].rank:j+1})
    cells=rankLayout(sidebar,false,i*25,cells)
    if(!i)render(raceScene,sidebar,'pilot3',false,hud)
    else drawRanks(hud,sidebar,'pilot3',null,cells)
    const own=cells.find(c=>c.slot===me.slot)
    const pixel=hud.getImageData(2*own.x+1,Math.round(2*own.y)+6,1,1).data
    assert.equal(Buffer.from(pixel.slice(0,3)).toString('hex'),colors[me.color].slice(1).toLowerCase())
    rankFrames.push(Buffer.from(hud.getImageData(928,262,352,320).data))
  }
  await sharp(Buffer.concat(rankFrames),{raw:{width:352,height:320*rankFrames.length,channels:4,pageHeight:320}})
    .webp({lossless:true,effort:2,loop:0,delay:rankFrames.map(()=>25)}).toFile(output('sidebar-slide.webp'))
  console.log('PASS sidebar pilot color follows the moving row through each pass')
  for(const layout of ['markers','markers-full','markers-cluster']){
    if(layout==='markers-full')for(const p of race.players.slice(1))p.distance=leader.distance+p.slot*34
    if(layout==='markers-cluster')for(const p of race.players.slice(1)){
      p.distance=leader.distance+(p.slot%2?1:-1)*p.slot*34
      p.x=p.slot<5?16:p.slot<9?232:449
    }
    const state={rows:standings(race),world:view(leader),time:race.time,settings:{mode:'survival',minutes:5},marks:names.map(()=>[])}
    render(raceScene,state,'pilot1',false,hud)
    drawBorders(rails,state)
    framed.drawImage(rails[0].canvas,0,0)
    framed.drawImage(raceScene.canvas,0,72,1280,720)
    framed.drawImage(hud.canvas,0,72)
    framed.drawImage(rails[1].canvas,0,792)
    writeFileSync(output(layout+'.png'),framed.canvas.toBuffer('image/png'))
  }
  const effects=[]
  for(const name of ['warp','rail','shade']){
    const sim=createMatch([{id:'a',name:'Viper'},{id:'b',name:'Mika',ship:2}],{stage:name==='rail'?0:2},36)
    const [p,q]=sim.players
    sim.time=24
    Object.assign(p,{distance:1260,scroll:1260,wave:name==='rail'?7:20})
    q.wave=20
    if(name==='warp')p.items.push({x:p.x,y:174,type:'teleport'})
    for(let frame=0;frame<70;frame++){
      if(name==='rail')p.keys={right:frame>=33&&frame<48}
      if(name==='shade'&&(frame===4||frame===34)){
        q.seed=589;q.attack=100;q.actions={sabotage:true,target:'a'}
      }
      for(let j=0;j<3;j++)tick(sim)
      const state={rows:standings(sim),world:view(p),time:sim.time,settings:{mode:'score',minutes:5},marks:[[],[]]}
      render(stage,state,'b',false,hud)
      if(frame===({warp:27,rail:39,shade:24})[name]||name==='shade'&&frame===58){
        large.drawImage(stage.canvas,0,0,1280,720)
        large.drawImage(hud.canvas,0,0)
        writeFileSync(output(name+frame+'.png'),large.canvas.toBuffer('image/png'))
      }
      stage.drawImage(hud.canvas,0,0,640,360)
      effects.push(Buffer.from(stage.getImageData(0,0,464,360).data))
    }
  }
  await sharp(Buffer.concat(effects),{raw:{width:464,height:360*effects.length,channels:4,pageHeight:360}})
    .webp({quality:92,effort:2,loop:0,delay:Array(effects.length).fill(50)}).toFile(output('effects.webp'))
  console.log('PASS teleport, railgun and shadow preview')
  const frames=[]
  for(let frame=0;frame<138;frame++){
    if(frame===21)pilot.scroll=3600
    if(frame===65)pilot.enemies.find(e=>e.type==='core').hp=0
    if(frame===81){rival.seed=589;rival.attack=100;rival.actions={sabotage:true,target:'a'}}
    pilot.keys={fire:frame%24<21,left:frame%40>=20,right:frame%40<20,up:frame<20,down:frame>=20&&frame<39}
    for(let j=0;j<4;j++)tick(game)
    const state={rows:standings(game),world:view(pilot),time:game.time,settings:{mode:'score',minutes:5},marks:[[850,2300],[1420]]}
    render(c,state,'b',false,hud)
    if(frame===110){
      assert.equal(state.world.alert.kind,5)
      assert.equal(hud.getImageData(191,6,1,1).data[3],0)
      drawBorders(rails,state,{},frame*60)
      assert.deepEqual([...rails[0].getImageData(979,6,1,1).data],[255,121,91,255])
      const nova=hud.getImageData(1150,150,108,18).data
      assert.ok(nova.some((v,i)=>i%4===0&&v===86&&nova[i+1]===234&&nova[i+2]===255))
    }
    large.drawImage(c.canvas,0,0,1280,720)
    large.drawImage(hud.canvas,0,0)
    if([14,57,85,110].includes(frame))writeFileSync(output('sample-'+frame+'.png'),large.canvas.toBuffer('image/png'))
    c.drawImage(hud.canvas,0,0,640,360)
    frames.push(Buffer.from(c.getImageData(0,0,640,360).data))
  }
  const file=output('motion.webp')
  await sharp(Buffer.concat(frames),{raw:{width:640,height:360*frames.length,channels:4,pageHeight:360}})
    .webp({quality:87,effort:2,loop:0,delay:Array(frames.length).fill(67)}).toFile(file)
  assert.equal((await sharp(file,{animated:true}).metadata()).pages,frames.length)
  console.log('PASS animated hulls and bosses, sector blur, preview',file)
  const groundFrames=[],strip=bitmap(928,720)
  for(const [scene,stage,x,scroll] of [[0,1,232,0],[1,1,128,165],[2,2,148,70]]){
    const c=bitmap(640,360)
    const game=createMatch([{id:'a',name:'Viper'}],{stage},5)
    const [pilot]=game.players
    game.time=5
    Object.assign(pilot,{x,scroll,distance:scroll,wave:20,up:[0,1,0,0,0,0]})
    pilot.items=['cell','repair',['nova','cash','teleport'][scene]].map((type,i)=>({x:278+55*i,y:46,type}))
    for(let frame=0;frame<52;frame++){
      pilot.keys={fire:frame>=4&&frame<=(scene===0?10:35),
        right:scene===0?frame>=12&&frame<21:scene===1&&frame>=14&&frame<18}
      for(let j=0;j<4;j++)tick(game)
      const state={rows:standings(game),world:view(pilot),time:game.time,settings:{mode:'score',minutes:5},marks:[[]]}
      render(c,state,null,false)
      const pixels=c.getImageData(0,0,464,360)
      groundFrames.push(Buffer.from(pixels.data))
      if(scene!==1&&(frame===3||frame===(scene===0?19:37)))strip.putImageData(pixels,frame===3?0:464,scene===0?0:360)
    }
    assert.ok(pilot.score>0)
  }
  writeFileSync(output('ground.png'),strip.canvas.toBuffer('image/png'))
  await sharp(Buffer.concat(groundFrames),{raw:{width:464,height:360*groundFrames.length,channels:4,pageHeight:360}})
    .webp({quality:90,effort:2,loop:0,delay:Array(groundFrames.length).fill(67)}).toFile(output('ground.webp'))
  console.log('PASS ground attack preview')
  const patrol=[]
  for(const [stage,scroll] of [[1,205],[2,100],[8,900]]){
    const sim=createMatch([{id:'a',name:'Viper'}],{stage},5),p=sim.players[0]
    sim.time=10
    Object.assign(p,{x:stage===8?19:290,y:stage===8?124:279,scroll,distance:scroll,wave:stage===8?5:20})
    for(let frame=0;frame<70;frame++){
      if(stage!==8)p.keys={left:frame<21,right:frame>=21&&frame<47}
      for(let j=0;j<4;j++)tick(sim)
      const state={rows:standings(sim),world:view(p),time:sim.time,settings:{mode:'score',minutes:5},marks:[p.deaths]}
      render(c,state,null,false,hud)
      if(stage===8&&(frame===27||frame===48)){
        large.drawImage(c.canvas,0,0,1280,720)
        large.drawImage(hud.canvas,0,0)
        if(frame===48)assert.equal(state.world.cause,'wall')
        writeFileSync(output(frame===27?'blockade.png':'respawn.png'),large.canvas.toBuffer('image/png'))
      }
      if(stage!==8)patrol.push(Buffer.from(c.getImageData(0,0,464,360).data))
    }
  }
  await sharp(Buffer.concat(patrol),{raw:{width:464,height:360*patrol.length,channels:4,pageHeight:360}})
    .webp({quality:90,effort:2,loop:0,delay:Array(patrol.length).fill(67)}).toFile(output('patrol.webp'))
  console.log('PASS patrol, blockade and respawn preview')
}
run().catch(e=>{console.error(e);process.exitCode=1})
