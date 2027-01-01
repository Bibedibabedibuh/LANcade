import {terrainFor} from './terrain.js'
import {simplex} from './wilds.js'
import {stream} from './wild-art.js'

// Deep channel, gravel, silt, crest. Keep the two hot rivers incandescent.
const water=[
 ['#09355c','#23858a','#68523c','#c3fff1'],
 ['#143c69','#61a8c0','#7289a3','#e5fffe'],
 ['#172734','#546e53','#58412a','#b8d29b'],
 ['#7e2217','#eb631a','#542727','#ffd36b'],
 ['#32575b','#56a29c','#b36c3b','#faffbe'],
 ['#4c1327','#9c2832','#5e2833','#ff9d79']
]
export function banks(map,land){
 const {codes,stride}=terrainFor(map),rnd=stream(912)
 const [deep,shoal,silt,foam]=water[land],tiles=[],foamLines=[],mist=[]
 const hot=land===3||land===5
 const wet=k=>+(codes[k]<3)
 const width=map.W/32,height=map.H/32
 const colors=new Map([...water[land],'#0c1020','#c59666','#243638'].map(c=>[c,[1,3,5].map(k=>parseInt(c.slice(k,k+2),16))]))
 let page,g,n=128,pixels
 const flush=()=>{if(g)g.putImageData(pixels,0,0)}
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const k=j*stride+i,a=wet(k),b=wet(k+1),d=wet(k+stride),e=wet(k+stride+1)
  if(!a&&!b&&!d&&!e)continue
  if(n===128){
   flush()
   page=document.createElement('canvas');page.width=512;page.height=256
   g=page.getContext('2d');pixels=g.createImageData(512,256);n=0
  }
  const X=i*32,Y=j*32,sx=n%16*32,sy=(n>>4)*32;n++
  tiles.push({page,sx,sy,X,Y})
  const at=t=>codes[t]===1?1:codes[t]===2?.35:0
  const p=at(k),q=at(k+1),r=at(k+stride),s=at(k+stride+1)
  const near=map.bridges.find(t=>Math.abs(X+16-t.x)<t.halfWidth+49&&Math.abs(Y+16-t.y)<t.halfLength+17)
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){
   const u=(x+.5)/32,v=(y+.5)/32,U=x+X,V=y+Y
   if(near&&Math.abs(U-near.x)<near.halfWidth+16&&Math.abs(V-near.y)<near.halfLength)continue
   const drift=simplex(U/22,V/13)*.11+simplex(U/5,V/4)*.045
   const coast=((1-u)*a+u*b)*(1-v)+((1-u)*d+u*e)*v+drift
   if(coast<.05)continue
   const depth=((1-u)*p+u*q)*(1-v)+((1-u)*r+u*s)*v+drift
   const surf=coast>.45&&coast<.54
   const pier=near&&Math.abs(U-near.x)<near.halfWidth+32&&Math.abs(V-near.y)<near.halfLength&&near
   const damp=coast<.46,light=simplex(U*.033,V*.19)
   let col=pier?'#0c1020':damp?silt:surf?foam:depth<.56?shoal:deep
   let opacity=pier?.54*(1-(Math.abs(U-pier.x)-pier.halfWidth-16)/16):
    damp?coast*.86:surf?.26+light*.19:Math.min(.57,Math.abs(.56-depth)*1.37)*(.83+light*.19)
   if(surf&&rnd()<.06||pier&&rnd()<.008){
    foamLines.push({x:U,y:V,speed:.7+rnd()*1.7,t:rnd()*6.28,side:pier?Math.sign(U-pier.x):0})
   }else if(depth<.32&&rnd()<.042){
    opacity=.5;col=damp?'#c59666':'#243638'
   }
   const off=((sy+y)*512+sx+x)*4,rgb=colors.get(col)
   pixels.data[off]=rgb[0];pixels.data[off+1]=rgb[1];pixels.data[off+2]=rgb[2];pixels.data[off+3]=opacity*255
  }
  if(a&&b&&d&&e&&rnd()<.08)mist.push({x:X+16,y:Y+16,t:rnd()*6.28})
 }
 flush()
 return {mist,draw(c,v,now){
  const t=v.reduced.matches?0:now*.001
  const inside=(x,y)=>x>=v.left-42&&x<v.left+v.w+34&&y>=v.top-42&&y<v.top+v.h+34
  c.save();c.imageSmoothingEnabled=false
  const {a,d,e,f}=c.getTransform()
  c.resetTransform()
  for(const p of tiles)if(inside(p.X,p.Y)){
   const x=Math.round(a*p.X+e),y=Math.round(d*p.Y+f)
   c.drawImage(p.page,p.sx,p.sy,32,32,x,y,Math.round(a*(p.X+32)+e)-x,Math.round(d*(p.Y+32)+f)-y)
  }
  c.restore()
  if(!v.graphics.level)return
  c.save();c.fillStyle=foam
  for(const line of foamLines){
   if(!inside(line.x,line.y))continue
   const phase=t*line.speed+line.t,ripple=Math.sin(phase),u=(phase/4)%1
   c.globalAlpha=(hot?.42:.31)*(1-Math.abs(2*u-1))
   const x=line.side?line.x+u*9*line.side:line.x+ripple*4
   const y=line.y+Math.cos(phase)*2
   c.fillRect(Math.round(x),Math.round(y),2+Math.round((ripple+1)*1.6),1)
  }
  c.restore()
 }}
}

