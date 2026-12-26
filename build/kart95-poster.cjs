// Race still for the lobby and series view. LANcade adds the live title.
const fs=require('node:fs')
const path=require('node:path')
const {PNG}=require('pngjs')
const sharp=require('sharp')
const folder=process.env.LANCADE_KART95_PACKS||path.resolve(__dirname,'../app/kart95-packs')
const pack=JSON.parse(fs.readFileSync(path.join(folder,'classic.kart95'),'utf8'))
const track=pack.cups[0].tracks[0]
const art=field=>PNG.sync.read(Buffer.from(pack.images[track[field]],'base64'))
const kart=art('turns'),item=art('sprites')
const sheet=file=>PNG.sync.read(fs.readFileSync(path.join(folder,file)))
const catalog=sheet('catalog-drivers.png'),guests=sheet('guest-drivers.png')
const w=480,h=247
let pixels,seed=95
function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
}
function dot(x,y,c,a=1){
  x=Math.round(x);y=Math.round(y)
  if(x<0||y<0||x>=w||y>=h)return
  let i=(y*w+x)*3
  for(let shift=16;shift>=0;shift-=8,i++)pixels[i]=Math.round(pixels[i]*(1-a)+((c>>shift)&255)*a)
}
function light(cx,cy,rx,ry,c,a){
  for(let j=-ry;j<=ry;j++)for(let i=-rx;i<=rx;i++){
    const d=i*i/(rx*rx)+j*j/(ry*ry)
    if(d<1)dot(cx+i,cy+j,c,a*(1-d)**2)
  }
}
function streak(x,y,dx,dy,c,weight=1){
  const n=Math.max(Math.abs(dx),Math.abs(dy))
  for(let i=0;i<n;i++)for(let j=0;j<weight*(1-i/n);j++)
    dot(x+dx*i/n,y+dy*i/n+j,c)
}
function star(x,y,n){
  light(x,y,n+4,n+4,0xffde55,.72)
  for(let i=1-n;i<n;i++)for(let j=1-n;j<n;j++)
    if((Math.abs(i)+1)*(Math.abs(j)+1)<=n)dot(x+i,y+j,0xfffee4)
}
function shade(x,y,r){
  for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
    const d=(i*i+17*j*j)/(r*r)
    if(d<=1)dot(x+i,y+j,0x130c2e,d<.74 ? .95 : .64)
  }
}
// Draw the same 32px turn poses as the race, with a warm rim facing the sun.
function sprite(img,u,v,size,cx,bottom,scale){
  const texel=(x,y)=>x<0||y<0||x>=size||y>=size||img===item&&y>=14?0:
    img.data.readUInt32BE(((v+y)*img.width+u+x)*4)
  const sample=(x,y)=>{const c=texel(x,y);return img===item&&c<=255?0:c}
  for(let y=0;y<size*scale;y++)for(let x=0;x<size*scale;x++){
    const i=Math.floor(x/scale),j=Math.floor(y/scale),color=sample(i,j)
    const px=cx-size*scale/2+x,py=bottom-size*scale+y
    if(!(color&255)){
      if((img===item||img===guests&&j<20)&&[sample(i-1,j),sample(i+1,j),sample(i,j-1),sample(i,j+1)].some(t=>t&255))dot(px,py,0x231333)
      continue
    }
    dot(px,py,color>>>8)
    if(img!==item){
      const sun=px<188?1:-1
      const rim=!(sample(i,j-1)&255)&&y%scale===0||!(sample(i+sun,j)&255)&&x%scale===(sun<0?0:scale-1)
      if(rim&&j<size-5)dot(px,py,0xffdc77,.74)
    }
  }
}
function sparks(x,y,sign,size,colors){
  light(x,y,38*size,20*size,colors[0],.9)
  for(let i=0;i<52;i++){
    const d=random(),dx=d*size*63,dy=d*size*(random()*39-12)
    streak(x+sign*dx,y-dy,sign*(4+random()*15)*size,-dy*.4,colors[i%3],(i%4?2:4)*size)
  }
  for(const a of [-.3,.15,.55,1]){
    streak(x,y,sign*size*35*Math.cos(a),-size*35*Math.sin(a),colors[1],5*size)
    streak(x,y,sign*size*26*Math.cos(a),-size*26*Math.sin(a),0xffffff,2*size)
  }
}
function driver(img,row,frame,x,bottom,s,drift){
  const cell=img.width/20
  shade(x,bottom-s,14*s)
  if(drift){
    const sign=drift>0?1:-1,colors=drift>0?[0x0764ff,0x22f3ff,0xebffff]:[0xff4915,0xffc427,0xfff9ae]
    const tx=x+sign*12*s,ty=bottom-3*s
    sparks(tx,ty,sign,s/4.5,colors)
    light(tx,bottom,8*s,2*s,colors[0],.77)
  }
  sprite(img,frame*cell,row*cell,cell,x,bottom,s)
  if(drift){
    const sign=Math.sign(drift),tx=x+sign*12*s,ty=bottom-2*s
    light(tx,ty,5*s,4*s,sign>0?0x00baff:0xff5500,.72)
    star(tx+sign*s,ty-2,Math.round(s*1.6))
  }
}
async function render(){
  const {catalogRow,drivers,guestRow,kirby}=await import('../app/public/kart95/drivers.js')
  const row=name=>catalogRow(drivers.indexOf(name))
  pixels=await sharp(path.join(__dirname,'kart95-poster-track.png')).resize(w,h).removeAlpha().raw().toBuffer()
  for(const [x,y,s] of [[447,45,2],[414,36,1],[392,40,1]]){
    light(x,y-8*s,12*s,12*s,0xffd21a,.33)
    sprite(item,7*16,0,16,x,y,s)
    if(s===2)star(x-7,y-23,6)
  }
  driver(kart,2,11,219,116,1.5)
  driver(kart,5,9,174,128,2)
  driver(catalog,row('Waluigi'),11,355,125,2.25)
  driver(guests,guestRow(kirby),10,54,137,2.25)
  driver(catalog,row('Sonic'),11,414,150,3)
  driver(catalog,row('Wario'),9,116,149,3,-1)
  driver(kart,0,11,281,178,5,1)
  // Incoming shell and a hot red trail across the foreground.
  shade(70,179,24)
  light(77,177,38,10,0xff2e38,.5)
  for(let i=0;i<14;i++){
    const t=random()
    streak(75+random()*18,152+t*19,24+random()*56,-5-t*13,i%3?0xff5426:0xffdd66,1+random()*2)
  }
  sprite(item,5*16,0,16,70,180,3)
  await sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(960,494,{kernel:'nearest'})
    .webp({lossless:true}).toFile(path.resolve(__dirname,'../app/public/kart95Art.webp'))
}
render().catch(error=>{console.error(error);process.exitCode=1})
