// A tile covers 32 world units and contains 16 × 16 painted pixels.
// Adjacent tiles share their corner samples, also on bends and junctions.
export const SIZE=32
const P=SIZE/2
function samples(lines,cols,rows){
 const stride=cols+1,grid=new Uint8Array(stride*(rows+1)).fill(80)
 for(const line of lines)for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy
  const x0=Math.max(0,Math.floor((Math.min(a.x,b.x)-80)/SIZE)),x1=Math.min(cols,Math.ceil((Math.max(a.x,b.x)+80)/SIZE))
  const y0=Math.max(0,Math.floor((Math.min(a.y,b.y)-80)/SIZE)),y1=Math.min(rows,Math.ceil((Math.max(a.y,b.y)+80)/SIZE))
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const k=y*stride+x,u=x*SIZE-a.x,v=y*SIZE-a.y
   const t=Math.max(0,Math.min(1,(u*dx+v*dy)/len))
   grid[k]=Math.min(grid[k],4*Math.round(Math.hypot(u-dx*t,v-dy*t)/4))
  }
 }
 return k=>[grid[k],grid[k+1],grid[k+stride],grid[k+stride+1]]
}
function river({W,H}){
 return Array.from({length:Math.ceil((H>W?W:H)/19)+2},(_,i)=>{
  const offset=Math.sin(i*.27)*92+Math.cos(i*.9)*11
  return H>W?{x:i*19,y:H*.41+offset}:{x:W*.19+offset,y:i*19}
 })
}
function random(seed){
 return ()=>((seed=seed*16807%2147483647)/2147483647)
}
export function tileMap(map,land){
 const cols=Math.ceil(map.W/SIZE),rows=Math.ceil(map.H/SIZE)
 const ids=new Uint16Array(cols*rows),types=[],lookup=new Map(),rnd=random(438)
 const roadAt=samples(map.roads??map.paths,cols,rows)
 const waterAt=[0,3,5].includes(land)&&samples([river(map)],cols,rows)
 const linkAt=map.link&&samples([map.link],cols,rows)
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  const k=y*(cols+1)+x,road=roadAt(k),water=waterAt&&waterAt(k),link=linkAt&&linkAt(k)
  const type={variant:Math.floor(rnd()*24)}
  if(Math.min(...road)<52)type.road=Math.max(...road)<=32?[0,0,0,0]:road
  if(link&&Math.min(...link)<50)type.link=link
  if(water&&Math.min(...water)<34&&(!type.road||type.road.some(Boolean)))type.water=water
  const edge=type.road?.some(Boolean)||type.link||type.water
  if(edge)type.variant%=2
  const key=[type.variant,type.road,type.link,type.water].join('|')
  if(!lookup.has(key)){lookup.set(key,types.length);types.push(type)}
  ids[y*cols+x]=lookup.get(key)
 }
 return {cols,rows,types,ids,land}
}
function blend(a,x,y){
 return (a[0]*(1-x)+a[1]*x)*(1-y)+(a[2]*(1-x)+a[3]*x)*y
}
function rgb(hex){
 return parseInt(hex.slice(1),16)
}
function paintTile(data,stride,origin,type,palette,land){
 const [grass,mid,dark,high,border,road,light]=palette.slice(0,7).map(rgb)
 const water=[0x2879a5,0,0,0xea4710,0,0xb00c2a][land],shine=land?0xffbb4a:0xa7e5ef
 const rnd=random(919+type.variant*3167)
 const mix=(a,b,t)=>{
  const ch=s=>Math.round(((a>>s)&255)*(1-t)+((b>>s)&255)*t)
  return ch(16)<<16|ch(8)<<8|ch(0)
 }
 const pixels=new Uint32Array(P*P).fill(grass)
 for(let j=0;j<20;j++){
  const u=rnd()*P,v=rnd()*P,r=1+rnd()*6,tint=j%2?dark:mid
  for(let y=0;y<P;y++)for(let x=0;x<P;x++){
   const d=((x-u)**2+(y-v)**2*2)/r**2,k=y*P+x
   if(d<1)pixels[k]=mix(pixels[k],tint,(1-d)*.37)
  }
 }
 for(let j=0;j<21;j++){
  const x=1+Math.floor(rnd()*12),y=2+Math.floor(rnd()*14),k=y*P+x
  const col=mix(grass,rnd()<.48?dark:mid,.7)
  pixels[k]=pixels[k+1]=col
  if(j<2){
   pixels[k-P]=pixels[k+2-P]=mid;pixels[k-2*P]=high
   pixels[k+2]=pixels[k+3]=dark
  }
 }
 for(let y=0;y<P;y++)for(let x=0;x<P;x++){
  const u=(x+.5)/P,v=(y+.5)/P,noise=rnd()
  const d=type.road?blend(type.road,u,v):80
  const l=type.link?blend(type.link,u,v):80
  const w=type.water?blend(type.water,u,v):80
  let col=pixels[y*P+x]
  if(d<48+noise*2){
   const rim=d+noise*3
   if(rim>45)col=dark
   else if(rim>39){
    const seam=(x+Math.floor(y/3)*2)%5===0||y%4===0
    col=seam?border:mix(border,light,.22+noise*.44)
   }else col=mix(road,noise<.49?border:light,Math.abs(noise-.49)*.63)
  }else if(l<49){
   col=l>44?dark:l>38||y%8===0?0x426371:y%8===1?0xb9d1c9:0x71919a
  }else if(w<32){
   col=w>28?dark:w>24?border:mix(water,shine,noise>.975?.85:noise*.12+(w<11?.2:0))
  }
  const i=4*(origin+y*stride+x)
  data[i]=col>>16;data[i+1]=col>>8&255;data[i+2]=col&255;data[i+3]=255
 }
}
export function tileLayer(map,land,palette){
 const {types,cols,rows,ids}=tileMap(map,land)
 const atlas=document.createElement('canvas'),across=32
 atlas.width=across*P;atlas.height=Math.ceil(types.length/across)*P
 const ctx=atlas.getContext('2d'),image=ctx.createImageData(atlas.width,atlas.height)
 for(const [i,t] of types.entries())paintTile(image.data,atlas.width,(i%across+Math.floor(i/across)*atlas.width)*P,t,palette,land)
 ctx.putImageData(image,0,0)
 function wet(x,y){
  if(x<0||y<0||x>=map.W||y>=map.H)return false
  const {water}=types[ids[Math.floor(y/SIZE)*cols+Math.floor(x/SIZE)]]
  return water&&blend(water,x%SIZE/SIZE,y%SIZE/SIZE)<33
 }
 function draw(c,left,top,w,h){
  const x0=Math.max(0,Math.floor(left/SIZE)),x1=Math.min(cols,Math.ceil((left+w)/SIZE))
  const y0=Math.max(0,Math.floor(top/SIZE)),y1=Math.min(rows,Math.ceil((top+h)/SIZE))
  // Snap shared edges in screen space to avoid hairlines at fractional zoom.
  const {a,d,e,f}=c.getTransform()
  c.save();c.resetTransform();c.imageSmoothingEnabled=false
  for(let y=y0;y<y1;y++){
   const dy=Math.round(y*SIZE*d+f),dh=Math.round((y+1)*SIZE*d+f)-dy
   for(let x=x0;x<x1;x++){
    const i=ids[y*cols+x],dx=Math.round(x*SIZE*a+e),dw=Math.round((x+1)*SIZE*a+e)-dx
    c.drawImage(atlas,i%across*P,Math.floor(i/across)*P,P,P,dx,dy,dw,dh)
   }
  }
  c.restore()
 }
 return {draw,wet}
}
