import {randomStream} from './districts.js'

// Small repeating layers in metres. The soil layer sits under the streets,
// the finer mineral grain also breaks up the uniform paint on the concrete.
export function grit(landscape){
 const rand=randomStream(52367)
 function sheet(size){
  const c=document.createElement('canvas').getContext('2d')
  c.canvas.width=c.canvas.height=size
  return c
 }
 const soil=sheet(768),dust=sheet(512)
 const snow=landscape==='snow',forest=landscape==='forest'
 for(let i=0;i<3200;i++){
  const x=rand()*768,y=rand()*768,w=1+rand()**3*6
  if(forest){
   for(const d of [-1,0,1]){
    soil.fillStyle=d===1?'#e7eb8c67':d?'#10373463':'#2844216b'
    soil.beginPath();soil.moveTo(x,y);soil.lineTo(x+d*w,y-w*1.45)
    soil.lineTo(x+2,y);soil.fill()
   }
  }else if(snow){
   soil.fillStyle=rand()<.5?'#ffffffb0':'#6589a23c'
   soil.fillRect(x,y,w,1.3)
  }else{
   soil.fillStyle='#65342165';soil.fillRect(x,y,w*1.38,w*.68)
   soil.fillStyle='#ffe2a874';soil.fillRect(x+.6,y-.7,w,.98)
  }
 }
 if(!forest)for(let i=0;i<66;i++){
  const x=rand()*768,y=rand()*768
  soil.lineWidth=1+rand()
  soil.strokeStyle=snow?'#ffffff72':'#58242244'
  soil.beginPath();soil.moveTo(x,y)
  for(let j=1;j<=6;j++)soil.lineTo(x+j*7+rand()*3,y-j*2+rand()*5)
  soil.stroke()
 }
 const image=dust.createImageData(512,512)
 for(let i=0;i<image.data.length;i+=4){
  const v=rand()<.51?20:255
  image.data[i]=v;image.data[i+1]=v;image.data[i+2]=v
  image.data[i+3]=rand()**2*(snow?21:28)
 }
 dust.putImageData(image,0,0)
 for(let i=0;i<520;i++){
  const w=rand()**2*5+1
  dust.fillStyle=snow?(i%2?'#5c759537':'#ffffff98'):i%2?'#371e184d':'#fff3c944'
  dust.fillRect(rand()*512,rand()*512,w,w*.45)
 }
 function layer(src,metres){
  const pattern=src.createPattern(src.canvas,'repeat')
  const scale=metres/src.canvas.width
  pattern.setTransform(new DOMMatrix().scale(scale))
  return (ctx,x,y,r)=>{
   ctx.fillStyle=pattern
   ctx.fillRect(x-r,y-r,2*r,2*r)
  }
 }
 return {soil:layer(soil,24),dust:layer(dust,13)}
}
