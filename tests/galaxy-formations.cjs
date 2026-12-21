// Capture six actual routes at 15 fps. Each panel owns its camera and terrain.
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
  const {terrain,bitmap,sprite}=await import('../app/public/galaxy/art.js')
  const {render}=await import('../app/public/galaxy/render.js')
  const {createMatch,tick,standings}=await import('../app/games/galaxy/engine.mjs')
  const {view}=await import('../app/games/galaxy/index.mjs')
  const {label}=await import('../app/public/galaxy/pixels.js')
  mkdirSync(out,{recursive:true})
  const check=bitmap(48,48)
  for(const type of ['falcon','manta','corsair','talon']){
    for(let i=0;i<18;i++){
      const pose=type==='talon'?i*.5-4:(i%9+12)*(i>8?1:-1)
      check.clearRect(0,0,48,48)
      sprite(check,type,24,24,1,1,pose)
      const px=check.getImageData(0,0,48,48).data
      let visible=0
      for(let j=3;j<px.length;j+=4){
        if(!px[j])continue
        const x=(j>>2)%48,y=Math.floor(j/192)
        assert.ok(x>0&&x<47&&y>0&&y<47,type+' clipped at '+pose)
        visible++
      }
      assert.ok(visible>165)
    }
  }
  console.log('PASS new aircraft silhouettes, both directions')
  // Capture an actual full wave clear, with the world and HD HUD composed.
  await terrain(0).decode()
  const demo=createMatch([{id:'p',name:'Viper'}],{stage:0},42)
  demo.time=5
  for(let i=0;i<138;i++)tick(demo)
  demo.players[0].actions.nova=true
  for(let i=0;i<17;i++)tick(demo)
  const world=view(demo.players[0]),scene=bitmap(640,360),overlay=bitmap(1280,720)
  assert.equal(world.fx.find(f=>f.type==='formation').points,250)
  render(scene,{world,rows:standings(demo),time:demo.time,settings:demo,marks:[[]]},null,false,overlay)
  const composite=bitmap(1280,720)
  composite.drawImage(scene.canvas,0,0,1280,720)
  composite.drawImage(overlay.canvas,0,0)
  writeFileSync(path.join(out,'galaxy-formation-bonus.png'),composite.canvas.toBuffer('image/png'))
  const routes=[
    [0,2,'FALCON','Schrägstaffel',32],[3,6,'FALCON','Kreuzangriff',27],
    [2,2,'MANTA','Wellenflug',37],[8,2,'CORSAIR','Geleitschutz',38],
    [4,17,'TALON','Fächer',28],[1,6,'TALON','Rotierende Raute',42]
  ]
  const scenes=[]
  for(const [stage,wave] of routes){
    await terrain(stage).decode()
    const game=createMatch([{id:'p',name:'Viper'}],{stage},42)
    game.time=5
    Object.assign(game.players[0],{scroll:wave*180,distance:wave*180,wave,mid:true,safe:7,y:305})
    scenes.push({game,c:bitmap(640,360),hud:bitmap(640,360)})
  }
  const sheet=bitmap(1392,792),film=bitmap(1392,792),frames=[]
  film.logicalHeight=792
  for(let f=0;f<(process.argv.includes('--motion')?80:43);f++){
    for(const [i,{game,c,hud}] of scenes.entries()){
      const [,,name,title,still]=routes[i],p=game.players[0]
      for(let j=0;j<4;j++){
        tick(game)
        p.wave=20
      }
      const state={world:view(p),rows:standings(game),time:game.time,settings:game,marks:[[]]}
      render(c,state,null,false,hud)
      const x=i%3*464,y=Math.floor(i/3)*396
      film.fillStyle='#0b1626';film.fillRect(x,y,464,396)
      label(film,name,(x+14)*640/1392,y+24,'#7aeaff',16,'left',6)
      label(film,title,(x+449)*640/1392,y+24,'#ffca81',15,'right',6)
      film.drawImage(c.canvas,0,0,464,360,x,y+36,464,360)
      film.drawImage(hud.canvas,0,0,464,360,x,y+36,464,360)
      if(f===still)sheet.drawImage(film.canvas,x,y,464,396,x,y,464,396)
    }
    if(f===6)writeFileSync(path.join(out,'galaxy-approach.png'),film.canvas.toBuffer('image/png'))
    if(process.argv.includes('--motion'))frames.push(Buffer.from(film.getImageData(0,0,1392,792).data))
  }
  writeFileSync(path.join(out,'galaxy-formations.png'),sheet.canvas.toBuffer('image/png'))
  if(!frames.length)return
  const sharp=require('sharp')
  await sharp(Buffer.concat(frames),{raw:{width:1392,height:792*frames.length,channels:4,pageHeight:792}})
    .webp({effort:1,quality:88,loop:0,delay:frames.map(()=>67)}).toFile(path.join(out,'galaxy-formations.webp'))
}
run().catch(e=>{console.error(e);process.exitCode=1})
