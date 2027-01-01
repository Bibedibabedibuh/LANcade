// Orthographic software renderer for the offline actor sheets. Coordinates are
// anatomical right, forward, up. A single scale and ground plane per rig.
const {sin,cos,hypot,PI,max,min,abs,sqrt}=Math
const TAU=2*PI,add=([x,y,z],a,b,c)=>[x+a,y+b,z+c],mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const sub=(a,b)=>a.map((v,i)=>v-b[i]),unit=a=>a.map(v=>v/(hypot(...a)||1))
const cross=([x,y,z],[i,j,k])=>[y*k-z*j,z*i-x*k,x*j-y*i]
const colors={
 steel:'96928d',silver:'d8d6c9',black:'28293b',iron:'535769',gilt:'e1a449',gold:'ffcf67',bronze:'a66a35',
 team:'be0000',leather:'6e3b21',saddle:'965126',chestnut:'65331e',oak:'995929',bark:'472921',dark:'231920',
 boot:'382724',skin:'cf8656',hair:'623226',beard:'bb9c78',blond:'eeaf52',snow:'d2c9b8',bone:'e2cca1',teeth:'fff2cc',
 ink:'120f18',wool:'9d886c',coal:'322d36',slate:'4f474b',smoke:'736670',grey:'7f7776',cloth:'514553',
 moss:'587331',orc:'87a345',green:'365a32',jade:'388277',teal:'19505c',olive:'847d38',leaf:'499144',
 blood:'a02c20',ruby:'c44624',red:'852429',purple:'663475',violet:'a05ac5',midnight:'382c59',indigo:'26355a',
 marine:'305089',ice:'7ccbdd',mist:'bcd7da',sand:'c98b46',hide:'98532a',fur:'78452e',wolf:'797377',
 glow:'ff8625',ember:'ff4715',spell:'77edff',soul:'70ff96',witch:'ee80ff',spark:'fff6ac'
}
const materials={}
for(const [key,c] of Object.entries(colors)){
 const metal=/steel|silver|black|iron|gilt|gold|bronze/.test(key)
 materials[key]=[...c.match(/../g).map(s=>parseInt(s,16)),metal?1:.13,/spell|glow|ember|soul|witch|spark/.test(key),key==='team']
}
const trig=new Map()
function ring(n){
 if(!trig.has(n))trig.set(n,Array.from({length:n},(_,i)=>[cos(TAU*i/n),sin(TAU*i/n)]))
 return trig.get(n)
}
const dim=320,half=dim/2
const depth=new Float32Array(dim*dim),rgb=new Uint8ClampedArray(dim*dim*4)
const slopesX=new Float32Array(dim*dim),slopesY=new Float32Array(dim*dim)
const material=new Array(dim*dim)
let ca,sa,scale,pivot,transform,draw,bounds
function start(dir,zoom,center,render){
 ca=cos(dir*PI/4);sa=sin(dir*PI/4)
 scale=zoom;pivot=center;transform=null;draw=render;bounds=0
 if(draw){rgb.fill(0);depth.fill(-1e5)}
}
function model(fn){transform=fn}
function project(point){
 const [x,y,z]=transform?transform(point):point
 const away=ca*y-sa*x
 const v=[half+scale*(ca*x+sa*y),half-scale*(.548*away+.8365*(z-pivot)),scale*(.548*z-.8365*away)]
 bounds=max(bounds,abs(v[0]-half),abs(v[1]-half))
 return v
}
function triangle(a,b,c,mat){
 const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],i=c[0]-a[0],j=c[1]-a[1],k=c[2]-a[2]
 const det=x*j-y*i
 if(abs(det)<.001)return
 const dx=(z*j-y*k)/det,dy=(x*k-z*i)/det
 const m=materials[mat]

 const left=max(0,Math.ceil(min(a[0],b[0],c[0]))),right=min(dim-1,Math.floor(max(a[0],b[0],c[0])))
 const lo=max(0,Math.ceil(min(a[1],b[1],c[1]))),hi=min(dim-1,Math.floor(max(a[1],b[1],c[1])))
 const inv=1/det
 for(let py=lo;py<=hi;py++){
  const h=py-a[1]
  for(let px=left;px<=right;px++){
   const l=px-a[0],u=(l*j-h*i)*inv,v=(h*x-l*y)*inv
   if(u<-.00001||v<-.00001||u+v>1.00001)continue
   const D=a[2]+l*dx+h*dy,o=py*dim+px
   if(D<depth[o])continue
   depth[o]=D
   slopesX[o]=dx;slopesY[o]=dy;material[o]=m
  }
 }
}
function surface(ps,mat){
 const p=ps.map(project)
 if(draw)for(let i=2;i<p.length;i++)triangle(p[0],p[i-1],p[i],mat)
}
function stitch(a,b,m){
 if(!draw)return
 for(let i=0,j=a.length-1;i<a.length;j=i++){
  triangle(a[j],b[j],b[i],m)
  triangle(a[j],a[i],b[i],m)
 }
}
function tube(a,b,r,s,m,n=10){
 const v=unit(sub(b,a)),u=unit(cross(v,abs(v[2])>.94?[0,1,0]:[0,0,1])),w=cross(v,u)
 const A=[],B=[]
 for(const [x,y] of ring(n)){
  const i=x*u[0]+y*w[0],j=x*u[1]+y*w[1],k=x*u[2]+y*w[2]
  A.push(project(add(a,r*i,r*j,r*k)));B.push(project(add(b,s*i,s*j,s*k)))
 }
 stitch(A,B,m)
 if(draw)for(let i=2;i<n;i++){
  if(r)triangle(A[0],A[i-1],A[i],m)
  if(s)triangle(B[0],B[i-1],B[i],m)
 }
}
function line(ps,r,m,n=7){
 for(let i=1;i<ps.length;i++)tube(ps[i-1],ps[i],r,r,m,n)
}
function ball(p,x,y,z,m,n=14){
 let prev
 const bands=n>>1
 for(let i=0;i<=bands;i++){
  const a=PI*(i/bands-.5),t=cos(a),h=sin(a)*z
  const next=ring(n).map(([u,v])=>project(add(p,x*t*u,y*t*v,h)))
  if(prev)stitch(prev,next,m)
  prev=next
 }
}
function bead(p,r,m){ball(p,r,r,r,m,r<2?8:12)}
function bands(p,profile,n=18,ripple=0){
 let prev
 for(const [z,x,y,m,f=0] of profile){
  const next=ring(n).map(([u,v],j)=>{
   const w=1+(j%2?1:-1)*ripple
   return project(add(p,x*u*w,y*v*w+f,z))
  })
  if(prev)stitch(prev,next,m)
  prev=next
 }
}
function finish(){
 if(!draw)return bounds
 const pixels=Buffer.from(rgb)
 // Concavities, contact shadows and narrow highlights on the exposed edges.
 for(let o=dim*2;o<depth.length-2*dim;o++){
  const d=depth[o]
  if(d< -1e4)continue
  const m=material[o]
  let ao=0,light=0,dx=slopesX[o]*2,dy=slopesY[o]*2,weight=2
  for(const s of [-1,1,-dim,dim,-dim-1,dim+1,dim-1,1-dim]){
   const h=depth[o+s*2]-d
   // Smooth adjacent facets on the same piece of metal or fabric only.
   for(const k of [2,4]){
    const p=o+s*k
    if(material[p]!==m||abs(depth[p]-d)>k*1.6)continue
    if(abs(slopesX[p]-slopesX[o])+abs(slopesY[p]-slopesY[o])>1.15)continue
    dx+=slopesX[p];dy+=slopesY[p];weight++
   }
   if(h>4)ao+=.085
   else if(h< -5&&s<0)light+=.032
   if(depth[o+s*8]>d+8)ao+=.034
  }
  dx/=weight;dy/=weight
  const nz=1/sqrt(dx*dx+dy*dy+1),nx=-dx*nz,ny=-dy*nz
  const key=max(0,-nx*.44-ny*.78+nz*.44)
  const back=max(0,nx*.8-ny*.36-nz*.475)
  const i=o*4
  const metal=m[3]===1,bright=m[4],cloth=m[5]
  const rim=(1-nz)**3
  const halfVector=max(0,-nx*.26-ny*.455+nz*.851)
  // Large facets and short directional glints instead of spherical gloss.
  const hot=
   (halfVector>.976&&abs(nx+.26)<.11?116:halfVector>.92?28:0)
  const shine=(hot+rim*38+back**5*164)*(metal?1:.1)
  const ambient=metal?.34:.41
  const diffuse=ambient+key*(metal?.9:1.04)+back*.38
  const shade=max(.29,1-ao*1.14+light*1.35)
  const f=bright?1.32:Math.round(diffuse*shade*(metal?6:8))/(metal?6:8)
  const cool=metal&&m[0]-m[2]<30
  const blue=(cool?32:17)*(1-key)+back*19
  pixels[i]=min(255,max(0,(cool?.92:1.05)*m[0]*f+shine+6))
  pixels[i+1]=cloth?0:min(255,m[1]*f+shine*.94+(cool?12:5))
  pixels[i+2]=cloth?0:min(255,m[2]*f+shine*.78+blue+(cool?13:6))
  pixels[i+3]=255
 }
 return pixels
}
module.exports={start,finish,model,add,mix,sub,cross,unit,ball,line,tube,bands,surface,bead,TAU,dim}
