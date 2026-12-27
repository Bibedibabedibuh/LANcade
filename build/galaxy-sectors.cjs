// Render the ten hangar previews from the same terrain and boss art as the game.
const {createCanvas,Image}=require('@napi-rs/canvas')
const {readFileSync,writeFileSync}=require('node:fs')
const path=require('node:path')
const root=path.join(__dirname,'../app/public')
global.document={createElement:()=>createCanvas(48,48)}
global.Image=class extends Image{
  set src(file){super.src=readFileSync(path.join(root,file))}
}

async function render(){
  const {terrain,sprite,bitmap,background}=await import('../app/public/galaxy/art.js')
  const {levels,mount,W,H}=await import('../app/public/galaxy/rules.js')
  const offsets=[0,680,600,300,800,400,900,450,400,3600]
  const gallery=bitmap(1200,400),bg=bitmap(W,H)
  for(const stage of levels.keys()){
    await terrain(stage).decode()
    background(bg,stage,offsets[stage],1.2)
    const c=bitmap(240,200)
    c.imageSmoothingEnabled=true
    c.drawImage(bg.canvas,16,0,432,H,0,0,240,200)
    c.imageSmoothingEnabled=false
    const scale=1.15
    c.shadowColor='#03081a'
    c.shadowBlur=10
    c.shadowOffsetY=5
    sprite(c,'core',120,78,stage,scale,3)
    for(const side of [-1,1]){
      const [x,y]=mount(stage,side,0)
      sprite(c,'pod',120+x*scale,78+y*scale,stage,scale,3)
    }
    gallery.drawImage(c.canvas,stage%5*240,Math.floor(stage/5)*200)
  }
  writeFileSync(path.join(root,'galaxy/sectors.webp'),gallery.canvas.toBuffer('image/webp',92))
}
render().catch(error=>{console.error(error);process.exitCode=1})
