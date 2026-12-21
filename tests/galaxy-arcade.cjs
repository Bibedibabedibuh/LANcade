// Endboss and bonus previews built from the same world packets as LAN play.
const {createCanvas,Image}=require('@napi-rs/canvas')
const {readFileSync,writeFileSync,mkdirSync}=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const root=path.join(__dirname,'..'),out=path.join(root,'shots')
global.document={createElement:()=>createCanvas(48,48)}
global.Image=class extends Image{
  set src(file){super.src=readFileSync(path.join(root,'app/public',file))}
}
async function run(){
  const {terrain,bitmap}=await import('../app/public/galaxy/art.js')
  const {render}=await import('../app/public/galaxy/render.js')
  const {createMatch,tick,standings}=await import('../app/games/galaxy/engine.mjs')
  const {view}=await import('../app/games/galaxy/index.mjs')
  const pilots=[{id:'p',name:'Viper'},{id:'r',name:'Mika',ship:2}]
  mkdirSync(out,{recursive:true})
  const hud=bitmap(1280,720),large=bitmap(1280,720),frames=[]
  function draw(c,g,name){
    const world=view(g.players[0])
    render(c,{world,rows:standings(g),time:g.time,settings:g,marks:[[],[]]},null,true,hud)
    large.drawImage(c.canvas,0,0,1280,720)
    large.drawImage(hud.canvas,0,0)
    if(name)writeFileSync(path.join(out,'galaxy-'+name+'.png'),large.canvas.toBuffer('image/png'))
    return world
  }
  await terrain(1).decode()
  const g=createMatch(pilots,{mode:'score',stage:1},35),c=bitmap(640,360)
  g.time=0
  const [p,q]=g.players
  Object.assign(p,{mid:true,wave:20,scroll:3600,distance:3600,safe:4})
  q.score=1100
  for(let i=0;i<78;i++)tick(g)
  for(let f=0;f<57;f++){
    if(f===16){
      const core=p.enemies.find(a=>a.type==='core')
      core.hp=1
      p.shots.push({x:core.x,y:core.y+3,vx:0,vy:-330,id:++p.uid,t:0,kind:0,power:2})
      p.keys.right=true
    }
    for(let i=0;i<3;i++)tick(g)
    const w=draw(c,g,({19:'ignition',30:'reactor',36:'debris'})[f])
    if(f===19){
      assert.ok(w.fx.some(a=>a.title==='PERFECT'))
      assert.equal(w.pass.slot,1)
    }
    if(f===55)assert.ok(w.startIn>0)
    c.drawImage(hud.canvas,0,0,640,360)
    frames.push(Buffer.from(c.getImageData(0,0,640,360).data))
  }
  const sharp=require('sharp')
  await sharp(Buffer.concat(frames),{raw:{width:640,height:360*frames.length,channels:4,pageHeight:360}})
    .webp({effort:2,quality:94,loop:0,delay:frames.map(()=>50)}).toFile(path.join(out,'galaxy-finale.webp'))
  await terrain(0).decode()
  for(const [seed,name,kind] of [[1450,'magnet',7],[1750,'cargo',8]]){
    const sim=createMatch(pilots,{},42),[pilot,rival]=sim.players
    sim.time=0
    pilot.streak=2
    for(let i=0;i<126;i++)tick(sim)
    pilot.actions.nova=true
    pilot.items.push({type:'teleport',x:pilot.x+48,y:pilot.y-75})
    rival.seed=seed;rival.attack=100;rival.actions={sabotage:true,target:'p'}
    for(let i=0;i<18;i++)tick(sim)
    const w=draw(bitmap(640,360),sim,name)
    assert.equal(w.effect,kind)
    assert.ok(w.fx.some(a=>a.title==='3 IN FOLGE'))
  }
  console.log('PASS cinematic, overtake, arcade streak and both new sabotage renders')
}
run().catch(e=>{console.error(e);process.exitCode=1})
