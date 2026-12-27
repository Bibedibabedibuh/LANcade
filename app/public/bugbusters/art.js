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
 function path(d,f,s,w=2){const p=new Path2D(d);if(f){g.fillStyle=f;g.fill(p)}if(s){g.lineWidth=w;g.strokeStyle=s;g.stroke(p)}}
 function around(n,fn){for(let j=0;j<n;j++)group(0,0,1,()=>fn(j),j*tau/n)}
 function symbol(x,y,k,z,f){
  if(k===1)poly([x,y-z,x+z,y,x,y+z,x-z,y],f)
  if(k===2)dot(x,y,z*.93,f)
  if(k===3)poly([x,y-z,x+z,y+z*.8,x-z,y+z*.8],f)
  if(k===GREEN){box(x-z,y-z*.36,z*2,z*.72,f);box(x-z*.36,y-z,z*.72,z*2,f)}
 }
 function piece(x,y,z,a,b=0,shell='prism',v=false){
  const n=b?2:1,w=z*n-4,h=z-4
  group(x+z*(v?1:n)/2,y+z*(v?n:1)/2,1,()=>{
   const col=b?grad(-w/2,0,w/2,0,colors[a],colors[a],colors[a],colors[b],colors[b],colors[b]):colors[a]
   const u=-w/2,t=-h/2,circuit=shell==='circuit',gel=shell==='bubble',r=circuit?6:h/2
   g.shadowBlur=12;g.shadowColor=colors[a]
   box(u+1,t+1,w-2,h-2,col,r)
   g.shadowBlur=0
   box(u+3,t+3,w-6,h-6,grad(0,t,0,-t,'#ffffff88','#031536a1','#051535d8','#fff3'),r)
   oval(0,t+6,w*.28,1.8,'#ffffffc0')
   if(circuit)for(const d of [-1,1])line([d*(w/2-7),-6,d*(w/2-7),4,d*(w/2-13),10],'#b4faff',2)
   for(const [p,k] of b?[[-z/2,a],[z/2,b]]:[[0,a]])group(p,0,1,()=>{
    if(gel){dot(0,0,h*.35,colors[k]);oval(-6,-8,5,2,white)}
    const p=globalThis.lcPersonal
    if(p?.finish===1)for(const d of [-1,1])line([d*h*.34,-h*.23,d*h*.34,h*.23],'#fff9',h*.065)
    if(p?.finish===2)for(const d of [-1,1])dot(d*h*.34,0,h*.07,'#fff')
    symbol(0,0,k,p?.symbols?h*.29:h*.21,p?.symbols?'#fff':gel?ink:colors[k])
   },v?-Math.PI/2:0)
  },v?Math.PI/2:0)
 }
 function background(width=1440){
  seed=421
  box(0,0,width,810,grad(0,0,0,810,'#0c5d85','#072845','#03122f','#030f24'))
  for(let i=0;i<26*width/1440;i++){
   const x=rand()*(width+360)
   poly([x,0,x+rand()*120,0,x-500,808,x-815,808],grad(0,0,0,655,'#81ffff0c','#0ab1d100'))
  }
  for(let i=0;i<430*width/1440;i++){
   const x=rand()*width,y=rand()*810,r=rand()**3*9+.6
   if(i%4===0)box(x,y,r,r,'#90ffe861')
   else dot(x,y,r,'#90ffe816','#89ffc74a',.6)
   if(i%5===0)glow(x,y,r*3.4,'#3effee4b')
  }
  for(let j=0;j<48*width/1440;j++){
   const x=rand()*width,y=rand()*210,step=j%2?35:-35
   line([x,810,x,810-y,x+step,775-y,x+step,750-y],'#1ec4db36',1.8)
   dot(x+step,750-y,3,'#25ffd68b')
  }
  g.save();g.translate((width-1440)/2,0)
  glow(247,327,300,'#00d5d455')
  for(let j=0;j<18;j++){
   const x=(j%2?370:43)+rand()*74,y=200+rand()*260
   line([x,y,x+12,y,x+25,y-13,x+55,y-13],'#48efd765',1)
   box(x-3,y-3,6,6,j%4?accent:red)
  }
  g.restore()
 }
 return {g,colors,white,accent,red,blue,yellow,ink,tau,box,oval,dot,poly,line,txt,center,group,grad,glow,burst,path,around,piece,background}
}
