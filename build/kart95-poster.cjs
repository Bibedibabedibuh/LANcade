// Render a 2× pixel-art race still. The lobby supplies the accessible title overlay.
const fs=require('node:fs')
const path=require('node:path')
const {PNG}=require('pngjs')
const sharp=require('sharp')
const folder=process.env.LANCADE_KART95_PACKS||path.resolve(__dirname,'../runtime/kart95-packs')
const pack=JSON.parse(fs.readFileSync(path.join(folder,'classic.kart95'),'utf8'))
const track=pack.cups[0].tracks[0]
function art(field){
  const img=PNG.sync.read(Buffer.from(pack.images[track[field]],'base64'))
  return (x,y)=>img.data.readUInt32BE((Math.floor(y)*img.width+Math.floor(x))*4)
}
const ground=art('ground'),sky=art('background'),kart=art('turns'),item=art('sprites')
const w=480,h=247,pixels=Buffer.alloc(w*h*4)
function dot(x,y,c){
  if(x>=0&&y>=0&&x<w&&y<h&&(c&255))pixels.writeUInt32BE(c,(y*w+x)*4)
}
const horizon=85
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(y<horizon){
    dot(x,y,sky(4+x/2,56+y*.6))
    continue
  }
  const depth=5100/(y-horizon+15)
  const offset=(x-w/2)*depth/290
  dot(x,y,ground((940+offset+depth*.035)&1023,(605-depth+offset*.035)&1023))
}
function sprite(source,u,v,n,cx,bottom,scale){
  const left=cx-n*scale/2,top=bottom-n*scale
  for(let y=0;y<n*scale;y++)for(let x=0;x<n*scale;x++)
    dot(left+x,top+y,source(u+x/scale,v+y/scale))
}
function shade(cx,y,size){
  for(let i=-size;i<=size;i++)for(let j=-15;j<=15;j++)
    if(i*i+j*j*44<size*size)dot(cx+i,y+j,0x231734ff)
}
function driver(id,frame,x,bottom,size){
  shade(x,bottom-size,14*size)
  sprite(kart,frame*32,id*32,32,x,bottom,size)
}
// Remove the inventory frame and retain a one-pixel silhouette.
function pickup(id,x,y,scale){
  const color=(i,j)=>i<0||i>15||j<0||j>=14?0:item(id*16+i,j)
  sprite((i,j)=>{
    i=Math.floor(i);j=Math.floor(j)
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      if(color(i+dx,j+dy)>255)return color(i,j)||255
    }
    return 0
  },0,0,16,x,y,scale)
}
driver(5,8,202,126,3)
driver(2,8,105,159,3)
driver(0,11,316,192,6)
pickup(7,43,70,3)
pickup(7,435,77,3)
shade(190,191,23)
pickup(5,190,188,3)
sharp(pixels,{raw:{width:w,height:h,channels:4}}).resize(960,494,{kernel:'nearest'})
  .webp({lossless:true}).toFile(path.resolve(__dirname,'../app/public/kart95Art.webp'))
  .catch(error=>{console.error(error);process.exitCode=1})
