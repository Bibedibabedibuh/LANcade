// Native sprites, enlarged with integer scaling for inspection.
const {createCanvas,Image}=require('@napi-rs/canvas')
const {writeFileSync,mkdirSync,readFileSync}=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
global.document={createElement:()=>createCanvas(48,48)}
global.Image=class extends Image{
  set src(file){super.src=readFileSync(path.join(__dirname,'../app/public',file))}
}
async function run(){
  const {sprite,bitmap}=await import('../app/public/galaxy/art.js')
  const {ships,colors}=await import('../app/public/galaxy/rules.js')
  const {label}=await import('../app/public/galaxy/pixels.js')
  const types=['wing','sweeper','dart','heavy','needle','interceptor','raider','sniper','spinner','layer','carrier','turret','mine']
  const out=path.join(__dirname,'../shots')
  mkdirSync(out,{recursive:true})
  const gallery=bitmap(1280,920)
  gallery.logicalHeight=460
  function panel(x,y,w,h,name,color){
    gallery.fillStyle='#192737';gallery.fillRect(x+5,y+5,w-10,h-10)
    gallery.fillStyle='#101925';gallery.fillRect(x+5,y+5,w-10,42)
    label(gallery,name.toUpperCase(),x/2+12,y/2+17,color,12)
  }
  gallery.fillStyle='#080e18';gallery.fillRect(0,0,1280,920)
  for(const [s,ship] of ships.entries()){
    panel(s*426,0,426,264,ship.name,colors[s])
    for(const d of [-1,0,1])sprite(gallery,'player',213+s*426+d*144,157,s,d?3:4,d*4,colors[s],0)
  }
  for(const [i,type] of types.entries()){
    const x=i%5*256,y=264+Math.floor(i/5)*218
    panel(x,y,256,218,type,'#eecc93')
    sprite(gallery,type,x+128,y+132,0,4)
  }
  panel(768,700,512,218,'Lackierungen','#a8c6e8')
  colors.forEach((color,i)=>sprite(gallery,'player',815+i%6*83,788+Math.floor(i/6)*82,i%3,2,0,color,0))
  writeFileSync(path.join(out,'galaxy-aircraft.png'),gallery.canvas.toBuffer('image/png'))
  const sample=bitmap(70,70)
  for(const [index,type] of [...types,'player','player','player'].entries()){
    const poses=new Set(),size=type==='carrier'?35:24
    for(let i=0;i<17;i++){
      const pose=['turret','mine','spinner'].includes(type)?i:i/2-4
      sample.clearRect(0,0,70,70)
      sprite(sample,type,35,35,Math.max(0,index-types.length),1,pose)
      const data=sample.getImageData(0,0,70,70).data
      let n=0,hash=1
      for(let j=3;j<data.length;j+=4){
        if(!data[j])continue
        n++
        const x=(j>>2)%70,y=Math.floor(j/280)
        assert.ok(x>35-size&&x<34+size&&y>35-size&&y<34+size,type+' clipped')
        hash=Math.imul(hash,31)+j+data[j-1]
      }
      assert.ok(n>90,type+' too small')
      poses.add(hash)
    }
    assert.ok(poses.size>=5,type+' poses')
  }
  console.log('PASS aircraft poses and margins')
  if(!process.argv.includes('--motion'))return
  const {terrain}=await import('../app/public/galaxy/art.js')
  const {render}=await import('../app/public/galaxy/render.js')
  const {createMatch,tick,standings}=await import('../app/games/galaxy/engine.mjs')
  const {view}=await import('../app/games/galaxy/index.mjs')
  const film=bitmap(960,400),views=ships.map(()=>bitmap(640,360)),hud=bitmap(1280,720),frames=[]
  const games=[]
  for(const [ship,stage] of [1,2,8].entries()){
    await terrain(stage).decode()
    const g=createMatch([{id:'p',name:ships[ship].name,ship,color:ship},{id:'r',name:'Mika'}],{stage},31)
    g.time=10
    const [p,r]=g.players
    p.scroll=500;p.wave=20;r.distance=80;r.attack=100
    const enemies=[['wing','sweeper','dart'],['interceptor','spinner','raider'],['layer','heavy','carrier']][ship]
    for(const [j,type] of enemies.entries()){
      p.enemies.push({id:++p.uid,type,x:134+98*j,y:type==='raider'?340:16+j*18,hp:14,max:14,w:14,h:12,age:0,cd:1+j*.31,vx:0,vy:1})
    }
    games.push(g)
  }
  film.logicalHeight=400
  for(let f=0;f<76;f++){
    for(const [i,g] of games.entries()){
      const [p,r]=g.players,c=views[i]
      p.keys={right:f<6||f>=18&&f<24,left:f>=6&&f<18}
      if(f===25)p.actions.special=true
      if(f===39){r.seed=589;r.actions={sabotage:true,target:'p'}}
      for(let j=0;j<3;j++)tick(g)
      const state={world:view(p),rows:standings(g),time:g.time,settings:g,marks:[[],[]]}
      render(c,state,null,false,hud)
      const x=320*i
      film.fillStyle='#0a1626';film.fillRect(x,0,320,400)
      label(film,ships[i].name.toUpperCase(),x/1.5+7,25,colors[i],14)
      label(film,ships[i].skill,(x+308)/1.5,25,'#bfd0ec',11,'right')
      film.drawImage(c.canvas,72,0,318,360,x,40,318,360)
      film.drawImage(hud.canvas,190,0,548,180,x+23,40,274,90)
      if(f===66&&i===0){
        assert.equal(state.world.alert.kind,5)
        const large=bitmap(1280,720)
        large.drawImage(c.canvas,0,0,1280,720)
        large.drawImage(hud.canvas,0,0)
        writeFileSync(path.join(out,'galaxy-alert.png'),large.canvas.toBuffer('image/png'))
      }
    }
    if(f===29)writeFileSync(path.join(out,'galaxy-special.png'),film.canvas.toBuffer('image/png'))
    frames.push(Buffer.from(film.getImageData(0,0,960,400).data))
  }
  const sharp=require('sharp')
  await sharp(Buffer.concat(frames),{raw:{width:960,height:400*frames.length,channels:4,pageHeight:400}})
    .webp({effort:2,quality:93,loop:0,delay:frames.map(()=>50)}).toFile(path.join(out,'galaxy-aircraft.webp'))
  console.log('PASS special weapon and sabotage reel')
}
run().catch(e=>{console.error(e);process.exitCode=1})
