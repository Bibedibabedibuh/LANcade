import {GREEN} from './rules.js'

export function palette(canvas){
 const g=canvas.getContext('2d')
 const white='#fff',accent='#60ffdb',red='#ff619b',blue='#52deff',yellow='#ffdb62',ink='#031932',font='Barlow',tau=Math.PI*2
 const colors={1:red,2:blue,3:yellow,[GREEN]:'#a8ff2e'}
 let seed
 function rand(){return (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296}
 function fill(f,s,w){if(f){g.fillStyle=f;g.fill()}if(s){g.lineWidth=w;g.strokeStyle=s;g.stroke()}}
 function box(x,y,w,h,f,r=0,s,l=2){g.beginPath();g.roundRect(x,y,w,h,r);fill(f,s,l)}
 function oval(x,y,w,h,f,s,l=2){g.beginPath();g.ellipse(x,y,w,h,0,0,tau);fill(f,s,l)}
 const dot=(x,y,r,f,s,l)=>oval(x,y,r,r,f,s,l)
 function poly(a,f,s,w=2,close=true){g.beginPath();for(let i=0;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);if(close)g.closePath();fill(f,s,w)}
 function line(a,s,w=2){poly(a,null,s,w,false)}
 function txt(a,x,y,z,f=ink,align='left',type=font,weight=800,border,bw=4){
  g.font=weight+' '+z+'px "'+type+'",sans-serif';g.textAlign=align;g.textBaseline='middle'
  if(border){g.strokeStyle=border;g.lineWidth=bw;g.strokeText(a,x,y)}
  g.fillStyle=f;g.fillText(a,x,y)
 }
 function center(a,x,y,z,f,type,weight,s,bw){txt(a,x,y,z,f,'center',type,weight,s,bw)}
 function group(x,y,s,fn,angle=0){g.save();g.translate(x,y);g.scale(s,s);g.rotate(angle);fn();g.restore()}
 function grad(x,y,u,v,...a){const t=g.createLinearGradient(x,y,u,v);a.forEach((f,i)=>t.addColorStop(i/(a.length-1),f));return t}
 function glow(x,y,r,f){let t=g.createRadialGradient(x,y,0,x,y,r);t.addColorStop(0,f);t.addColorStop(1,f.slice(0,7)+'00');dot(x,y,r,t)}
 function burst(x,y,n,r,k,f,s,w,turn=0){
  const a=[]
  for(let i=0;i<n*2;i++){let b=turn+Math.PI*i/n,d=i%2?r:k;a.push(x+Math.cos(b)*d,y+Math.sin(b)*d)}
  poly(a,f,s,w)
 }
 function path(d,f,s,w=2){
  const p=typeof d==='string'?new Path2D(d):d
  if(f){g.fillStyle=f;g.fill(p)}
  if(s){g.lineWidth=w;g.strokeStyle=s;g.stroke(p)}
 }
 // Only fixed silhouettes are reused. Paint and transforms stay frame-local.
 let paths
 function fixedPath(d,f,s,w){
  paths??=new Map()
  let shape=paths.get(d)
  if(!shape){
   shape=new Path2D(d)
   if(paths.size<48)paths.set(d,shape)
  }
  path(shape,f,s,w)
 }
 function around(n,fn){for(let j=0;j<n;j++)group(0,0,1,()=>fn(j),j*tau/n)}
 function symbol(x,y,k,z,f){
  if(k===1)poly([x,y-z,x+z,y,x,y+z,x-z,y],f)
  if(k===2)dot(x,y,z*.93,f)
  if(k===3)poly([x,y-z,x+z,y+z*.8,x-z,y+z*.8],f)
  if(k===GREEN){box(x-z,y-z*.36,z*2,z*.72,f);box(x-z*.36,y-z,z*.72,z*2,f)}
 }
 // Fixed artwork resolution keeps the cache independent of zoom, seat count
 // and viewport. Four colours give at most 32 pairs and 4 loose chips.
 const chips=new Map()
 let material,finish,emphasis
 function piece(x,y,z,a,b=0,shell='prism',v=false){
  const personal=globalThis.lcPersonal
  if(material!==shell||finish!==personal?.finish||emphasis!==personal?.symbols){
   chips.clear()
   material=shell;finish=personal?.finish;emphasis=personal?.symbols
  }
  const key=a+b*128+(v?16384:0)
  let tile=chips.get(key)
  if(!tile){
   tile=document.createElement('canvas')
   tile.width=(b&&!v?160:80)+32
   tile.height=(b&&v?160:80)+32
   const brush=palette(tile)
   brush.g.setTransform(1.6,0,0,1.6,tile.width/2,tile.height/2)
   glass(brush,a,b,v,shell,finish,emphasis)
   chips.set(key,tile)
  }
  g.drawImage(tile,x-z*.2,y-z*.2,tile.width*z/80,tile.height*z/80)
 }
 function glass(brush,a,b,v,shell,finish,emphasis){
  const {g,grad,glow,box,dot,oval,line,symbol}=brush
  const circuit=shell==='circuit',gel=shell==='bubble'
  const w=b&&!v?48:23,h=b&&v?48:23,r=circuit?9:23
  const halves=b?[[v?0:-25,v?-25:0,a],[v?0:25,v?25:0,b]]:[[0,0,a]]
  const rim=b?grad(v?0:-16,v?-16:0,v?0:16,v?16:0,colors[a],colors[a],colors[b],colors[b]):colors[a]
  for(const [x,y,k] of halves)glow(x,y,35,colors[k]+'84')
  box(-w,-h+1,w*2,h*2,ink,r,'#010a23',1.8)
  box(-w+1,-h+1,w*2-2,h*2-2,rim,r-1)
  box(-w+3,-h+3,w*2-6,h*2-6,grad(0,-h,0,h,'#ffffff8c','#0a245bbd','#04152aec','#020828df','#14234c69'),r-3)
  // The light stays at the upper left in both orientations.
  box(-w+1,-h+1,w*2-2,h*2-2,null,r-1,grad(0,-h,0,h,white,'#ffffff12','#00133466','#ffffff8c'),1.4)
  g.save()
  box(-w+3,-h+3,w*2-6,h*2-6,null,r-3)
  g.clip()
  for(const [x,y,k] of halves){
   const c=colors[k]
   glow(x-4,y+11,25,c+'60')
   if(circuit){
    for(const d of [-1,1]){
     line([x+d*20,y-12,x+d*15,y-7,x+d*15,y+7,x+d*20,y+12],c,1.4)
     dot(x+d*15,y-7,1.7,white)
    }
   }
   if(gel){
    dot(x,y,17,grad(x-6,y-16,x+4,y+17,white,c,c,c+'83'),c,1)
    oval(x-6,y-10,4,1.8,white)
   }else{
    dot(x,y,14,'#020f2a88',c+'65',.9)
    dot(x,y,11.8,'#05112c91')
   }
   if(finish===1)for(const d of [-1,1])line([x+d*16,y-10,x+d*16,y+10],'#fffd',2.6)
   if(finish===2)for(const d of [-1,1])dot(x+d*16,y,3,white)
   if(emphasis)symbol(x,y,k,15.2,ink)
   symbol(x,y,k,emphasis?13:9.6,emphasis?white:gel?ink:c)
  }
  if(b){
   g.save()
   if(v)g.rotate(Math.PI/2)
   for(const d of [-1,1]){
    line([-7,21*d,-4,17*d,4,17*d,7,21*d],'#001533a6',2)
    box(-3,17*d-1,6,2,'#d7ffffcf',1)
   }
   g.restore()
  }
  oval(-w*.16,6-h,w*.51,2.1,'#ffffffaf')
  oval(0,h-4,w*.47,1.45,'#ffffff72')
  if(v)oval(-18,-5,1.5,23,'#ffffff66')
  g.restore()
 }
 // A patch of refracted light, generated once per backdrop. Fold two warped
 // wave fields into thin ridges and fade them with apparent depth.
 let surface
 function caustics(){
  const film=document.createElement('canvas')
  const w=film.width=480,h=film.height=56
  const ctx=film.getContext('2d'),image=ctx.createImageData(w,h),pixels=image.data
  for(let j=0;j<h;j++){
   const depth=j/h,y=Math.log(1+depth*8)*3.2,scale=1440/(31+depth*49),fade=(1-depth)**3
   for(let i=0;i<w;i++){
    const x=(i/w-.5)*scale
    const u=x+.6*Math.sin(x*1.6+y)+Math.sin(y*2.7-x*.4)
    const b=y+.54*Math.cos(x*.94+y*2.2)+.55*Math.cos(x*1.73-y)
    const k=Math.abs(Math.sin(u)*.88+Math.sin(b*2)+.3*Math.sin(u*2+b))
    const l=4*(j*w+i)
    pixels[l]=121;pixels[l+1]=253;pixels[l+2]=255
    pixels[l+3]=fade*(14+47/(1+45*k*k)+26/(1+k*4))
   }
  }
  ctx.putImageData(image,0,0)
  return film
 }
 function background(width=1440){
  seed=421
  box(0,0,width,810,grad(0,0,0,810,'#09527b','#082949','#071838','#020b22'))
  const dx=(width-1440)/2
  glow(dx+435,-55,673,'#16dada6b')
  glow(dx+1170,-35,524,'#215fb696')
  for(let i=0;i<34*width/1440;i++){
   const x=rand()*(width+350),w=12+rand()**3*95,h=350+rand()*440
   const drift=-330+(x-width*.5)*.24
   poly([x,0,x+w,0,x+drift+w*2.5,h,x+drift-w,h],grad(0,0,0,h,'#90fff713','#42eef508','#0796ed00'))
  }
  surface??=caustics()
  g.drawImage(surface,0,0,width,150)
  for(let i=0;i<345*width/1440;i++){
   const x=rand()*width,y=rand()*810,r=rand()**4*8+.6
   if(r>4){
    dot(x,y,r,'#76efff08','#64caff30',.8)
    oval(x-r*.32,y-r*.56,r*.26,r*.1,'#a4fffb50')
   }else if(i%4===0)box(x,y,r,r,'#90ffe850')
   else dot(x,y,r,'#90ffe834')
   if(i%7===0)glow(x,y,r*4,'#3effee35')
  }
  for(let j=0;j<52*width/1440;j++){
   const x=rand()*width,y=rand()*166,step=j%2?34:-34
   const c=j%3?'#1e8edb42':'#1ec4db55'
   line([x,810,x,810-y,x+step,776-y,x+step,752-y],c,1.5)
   dot(x+step,752-y,3,'#25ffd67a')
   if(j%4===0)glow(x+step,752-y,14,'#21cef389')
  }
  g.save();g.translate(dx,0)
  glow(247,327,300,'#00d5d444')
  for(let j=0;j<16;j++){
   const x=(j%2?370:43)+rand()*74,y=222+rand()*225
   line([x,y,x+12,y,x+25,y-13,x+55,y-13],'#48efd765',1)
   box(x-3,y-3,6,6,j%4?accent:red)
  }
  g.restore()
 }
 // Two slow depth layers. No simulation state or allocations per particle.
 function plankton(width,ms){
  for(let layer=0;layer<2;layer++){
   g.beginPath()
   for(let i=layer;i<56;i+=2){
    const y=834-(i*161.18+ms*(layer?.012:.006))%858
    const x=width*((i*.618034+.07)%1)+Math.sin(ms*.00054+i*27)*13
    const r=layer?1.9:1
    g.moveTo(x+r,y);g.arc(x,y,r,0,tau)
   }
   fill(layer?'#7bfff959':'#b2f3ff70')
  }
 }
 return {g,colors,white,accent,red,blue,yellow,ink,tau,box,oval,dot,poly,line,txt,center,group,grad,glow,burst,path,fixedPath,around,piece,symbol,background,plankton}
}
