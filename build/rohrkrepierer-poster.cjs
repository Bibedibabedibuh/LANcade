// Run from the repository root with @napi-rs/canvas available.
const {createCanvas,Path2D,loadImage}=require('@napi-rs/canvas')
const fs=require('node:fs')
async function draw(){
  global.Path2D=Path2D
  const {tank}=await import('../app/public/rohrkrepierer/paint.js')
  const canvas=createCanvas(960,494),c=canvas.getContext('2d')
  c.drawImage(await loadImage('app/public/rohrkrepierer/0.png'),0,0,960,540)
  for(const [x,y,a,l,color] of [[148,294,29,235,'#37f6dc'],[802,238,156,182,'#ff7653']]){
    c.save()
    c.translate(x,y)
    c.scale(x<480?1:-1,1)
    const stone=new Path2D('M-180 17L-91 0H107L144 16 168 67 193 71 239 138 250 217 362 316H-180Z')
    const shade=c.createLinearGradient(0,0,0,170)
    shade.addColorStop(0,'#1b3852');shade.addColorStop(1,'#050e20')
    c.fillStyle=shade;c.fill(stone)
    c.strokeStyle=color;c.lineWidth=3;c.stroke(stone)
    c.clip(stone)
    for(let i=-3;i<5;i++){
      c.fillStyle=i%2?'#030f2266':'#3e5e7d36'
      const u=i*55
      c.fill(new Path2D('M'+u+' 0l44 46 -66 83 11 -77Z'))
    }
    for(const dy of [6,21,26,64]){
      c.translate(0,dy);c.strokeStyle=color+'55';c.lineWidth=1.6;c.stroke(stone);c.translate(0,-dy)
    }
    c.restore()
    tank(c,{x,y,angle:a,color},l,100)
  }
  for(const [x,y,d] of [[463,94,1],[598,142,-1]]){
    const glow=c.createRadialGradient(x,y,0,x,y,55)
    glow.addColorStop(0,'#ffd989');glow.addColorStop(1,'#ff802000')
    c.fillStyle=glow;c.fillRect(x-55,y-55,110,110)
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x-d*125,y-22,x-d*200,y+25)
    const trail=c.createLinearGradient(x,y,x-200*d,y)
    trail.addColorStop(0,'#ffffcd');trail.addColorStop(1,'#ffb57300')
    c.strokeStyle=trail;c.lineWidth=6;c.stroke()
    c.fillStyle='#ffcb70';c.beginPath();c.ellipse(x,y,14,7,.2*d,0,Math.PI*2);c.fill()
  }
  fs.writeFileSync('app/public/rohrArt.webp',canvas.toBuffer('image/webp',94))
}
draw()
