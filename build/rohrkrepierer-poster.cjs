// Run from the repository root with @napi-rs/canvas available.
const {createCanvas,Path2D,loadImage}=require('@napi-rs/canvas')
const fs=require('node:fs')
async function draw(){
  global.Path2D=Path2D
  const {tank}=await import('../app/public/rohrkrepierer/paint.js')
  const canvas=createCanvas(960,494),c=canvas.getContext('2d')
  c.drawImage(await loadImage('app/public/rohrkrepierer/0.png'),0,0,960,540)
  for(const [x,y,a,l,color] of [[115,283,24,202,'#37f6dc'],[815,232,153,148,'#ff7653']]){
    c.fillStyle='#0a1525'
    c.beginPath();c.moveTo(x-290,550);c.lineTo(x-100,y);c.lineTo(x+95,y);c.lineTo(x+300,550);c.closePath();c.fill()
    c.strokeStyle=color;c.lineWidth=3;c.stroke()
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
