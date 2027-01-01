// Pixel brushes are rasterised once per landscape. Each brush has its own seed,
// so adding a new prop never changes the neighbouring shapes.
export function stream(seed){
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
const ramps=[
 '101c1b 182f20 20462a 345e2b 567732 879745 b5bc62 e8d885',
 '151e31 273546 3c5365 577584 7b9ba8 a7c6ce d5e6ed fcfaff',
 '171222 29202a 44322b 575035 727440 9b953f bab75c e8d38b',
 '1c1221 311c29 52302d 78402f 99502d b46a35 db9b56 ffce6f',
 '2e1d22 4f3224 6d4724 876235 a57e46 c6a05a eaca80 fde9ad',
 '1d1525 331928 54202e 732b31 903530 b54c35 da7049 ffb376'
]
const colors=s=>s.split(' ').map(x=>'#'+x)
const bark=colors('211925 39232a 563328 74432e 945f38 b5834d d29d62 e3c78c')
const stone=colors('231e29 383136 524649 71615b 94806c b59e7c d9bb8f eed6a4')
const cold=colors('1b1a2c 2d2c3f 424353 575965 777a81 999b9b babeb8 dbe0ce')
export const motifs=['rush','fern','thistle','shale','stump','fungus','branch','grit','reeds','relic','slab','sedge','roots']
export function palette(land){
 const grass=colors(ramps[land])
 return {grass,rock:land===1||land===3||land===5?cold:stone,wood:bark}
}
export function brush(canvas,x0,y0,seed){
 const rnd=stream(seed),c=canvas
 let ink
 const dot=(x,y,col,w=1,h=1)=>{
  if(ink!==col)c.fillStyle=ink=col
  c.fillRect(Math.round(x+x0),Math.round(y+y0),w,h)
 }
 function line(x,y,x1,y1,col,w=1){
  const n=Math.max(Math.ceil(Math.abs(x1-x)),Math.ceil(Math.abs(y1-y)),1)
  for(let i=0;i<=n;i++)dot(x+(x1-x)*i/n,y+(y1-y)*i/n,col,w,w)
 }
 function oval(x,y,rx,ry,col){
  for(let j=-ry;j<=ry;j++){
   const h=Math.round(rx*Math.sqrt(1-(j/ry)**2))
   dot(x-h,y+j,col,h*2+1)
  }
 }
 return {rnd,dot,line,oval}
}
function prop(b,kind,i,land){
 const {grass:g,rock:r,wood:w}=palette(land),{rnd,dot,line,oval}=b
 const shade='#16122165'
 const chip=(x,y,n)=>{
  oval(x-1,y+1,n+1,1,shade)
  dot(x-n,y,r[1],2*n+1);dot(x-n+1,y-1,r[3],2*n)
  dot(x,y-1,r[5],n);if(n>1)dot(x-1,y-2,r[4],2)
 }
 if(kind==='shale'||kind==='grit'||kind==='slab'){
  if(kind==='slab'){
   const a=6+i%4
   for(let y=-4;y<=3;y++){
    const l=-a+Math.round(rnd()+Math.abs(y)*.77),w=a-l-Math.round(Math.abs(y)*.54+rnd())
    dot(l,y,r[y===3?1:y===2?2:y===-4?5:3],w)
    dot(l+w-2,y,r[y>0?2:4],2)
    if(y<1)dot(l+1,y,r[4],Math.floor(w*rnd()*.75))
   }
   line(0,-3,2,-1,r[2]);dot(a-2,-1,r[5])
  }else for(let j=0;j<3+i%3;j++)chip(rnd()*13-7,rnd()*6-3,kind==='shale'&&j===0?3:1)
  return
 }
 oval(-1,1,5,1,shade)
 if(kind==='stump'||kind==='fungus'){
  for(let j=0;j<4;j++){
   const x=rnd()*12-6,y=rnd()*4-2
   if(kind==='fungus'){
    dot(x,y-3,'#e1b572',1,3);dot(x-1,y-3,'#822918',3);dot(x,y-4,'#e89440')
   }else{
    line(x*1.6,y,0,-3,w[1],2)
    dot(-4,-6,w[1],9,6);dot(-2,-5,w[3],2,5);dot(2,-6,w[5],1,6)
    oval(0,-6,4,2,w[5]);oval(0,-6,2,1,w[2]);dot(0,-6,w[6])
   }
  }
  return
 }
 if(kind==='roots'||kind==='branch'||kind==='relic'){
  const d=i%2?1:-1
  line(-7,1,7,-4*d,w[0],2);line(-6,1,6,-4*d,w[4])
  if(kind==='relic'){
   if(i%3===0){oval(0,0,5,3,r[0]);oval(0,-1,4,2,'#763c2a');dot(0,-3,r[5],2,4)}
   else{line(6,-4*d,8,-5*d,cold[6],2);dot(-6,1,'#bba488',2,2)}
  }else for(let k=0;k<3;k++)line(k*2-3,0,k*3-5,rnd()*10-5,w[1+k])
  return
 }
 const tall=kind==='reeds',fern=kind==='fern'
 for(let j=0;j<6+i%4;j++){
  const x=rnd()*11-5,y=rnd()*4-2,h=(tall?5:1)+rnd()*(fern||tall?9:5)
  const dx=(rnd()-.5)*(fern?17:6)
  line(x,y,x+dx,y-h,g[1],2);line(x+1,y-1,x+dx,y-h,g[3+i%2])
  if(fern)for(let k=1;k<h;k+=2){
   const u=x+dx*k/h
   line(u-2,y-k-1,u,y-k,g[4]);line(u,y-k,u+2,y-k-2,g[5])
  }
  dot(x+dx,y-h,g[j%3===0?6:5])
  if(tall&&j%3===1)dot(x+dx,y-h-2,w[5],1,3)
  if(kind==='thistle'&&j%2)dot(x+dx,y-h-1,i%2?'#ceb576':'#9d87af',2)
 }
}
export function propSheet(land){
 const cv=document.createElement('canvas');cv.width=32*6;cv.height=24*motifs.length
 const c=cv.getContext('2d')
 for(const [k,kind] of motifs.entries())for(let i=0;i<6;i++)prop(brush(c,i*32+16,k*24+18,31233+k*613+i*193),kind,i,land)
 return cv
}

