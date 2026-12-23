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
    render(c,{world,rows:standings(g),time:g.time,freeze:g.freeze,settings:g,marks:[[],[]]},null,true,hud)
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
  for(const [seed,name,kind] of [[1058,'magnet',7],[1293,'cargo',8]]){
    const sim=createMatch(pilots,{},42),[pilot,rival]=sim.players
    sim.time=0
    pilot.streak=2
    for(let i=0;i<66;i++)tick(sim)
    rival.seed=seed;rival.attack=100;rival.actions={sabotage:true,target:'p'}
    for(let i=0;i<60;i++)tick(sim)
    pilot.actions.nova=true
    pilot.items.push({type:'teleport',x:pilot.x+48,y:pilot.y-75})
    for(let i=0;i<18;i++)tick(sim)
    const w=draw(bitmap(640,360),sim,name)
    assert.equal(w.effect,kind)
    assert.ok(w.fx.some(a=>a.title==='3 IN FOLGE'))
  }
  const match=createMatch(pilots,{minutes:1},42),[hero,foe]=match.players
  match.time=44
  Object.assign(hero,{wave:20,score:3400,y:56,x:298,safe:20,up:[3,2,2,1,1],chase:.999})
  Object.assign(foe,{wave:20,score:3900,x:116,distance:120,attack:100,seed:1528})
  foe.actions={sabotage:true,target:hero.id}
  const sheet=bitmap(1280,720)
  for(let i=0;i<4;i++){
    if(i===2){
      hero.up=[3,4,3,3,3];hero.nova=5;hero.safe=0;hero.hp=1;hero.y=191
      hero.bullets.push({x:hero.x,y:hero.y,vx:0,vy:0,t:0})
      tick(match)
      while(hero.dead)tick(match)
    }
    if(i===3){match.time=59.7;hero.y=110;hero.x=214}
    for(let n=0;n<[25,102,12,4][i];n++)tick(match)
    if(i===3)hero.items.push({type:'cell',x:hero.x,y:hero.y})
    tick(match)
    const w=draw(c,match)
    if(i===0)assert.equal(w.pending.from,'Mika')
    if(i===1)assert.ok(w.bullets.some(b=>b[1]===2))
    if(i===2)assert.equal(w.items.filter(a=>a.type==='salvage').length,3)
    sheet.drawImage(large.canvas,i%2*640,Math.floor(i/2)*360,640,360)
  }
  writeFileSync(path.join(out,'galaxy-finale-hud.png'),sheet.canvas.toBuffer('image/png'))
  match.freeze=.54
  draw(c,match,'freeze')
  console.log('PASS cinematic, overtake, arcade streak and both new sabotage renders')
}
run().catch(e=>{console.error(e);process.exitCode=1})
