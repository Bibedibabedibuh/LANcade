import * as T from '../triggerfriends/three.module.min.js'

// Paint the land, asphalt and loading aprons once in world coordinates.
// The canal is cut out of the mesh so its water line can sit below the banks.
export function paving(random,patches,{lanes,yards,sites,map,rx,ry}){
 const scale=Math.min(12,Math.floor(3072/(2*ry+36))),w=256,h=2*ry+36
 const canvas=document.createElement('canvas')
 canvas.width=w*scale;canvas.height=h*scale
 const g=canvas.getContext('2d',{alpha:false})
 g.translate(canvas.width/2,canvas.height/2);g.scale(scale,scale)
 function rect(x,y,a,b,color){
  g.fillStyle=color;g.fillRect(x-a/2,y-b/2,a,b)
 }
 function local(x,y,angle,paint){
  g.save();g.translate(x,y);g.rotate(angle);paint();g.restore()
 }
 function stain(x,y,a,b,col,angle=0){
  local(x,y,angle,()=>{
   g.scale(a,b)
   const f=g.createRadialGradient(0,0,0,0,0,1)
   f.addColorStop(0,col);f.addColorStop(1,col.slice(0,7)+'00')
   rect(0,0,2,2,f)
  })
 }
 function line(x,y,a,b,width,color){
  g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.lineWidth=width;g.strokeStyle=color;g.stroke()
 }
 function specks(n,x,y,a,b,sz){
  for(let i=0;i<n;i++){
   const r=sz*(.1+random()**3)
   rect(x+(random()-.5)*a,y+(random()-.5)*b,r*1.6,r,random()<.58?'#3e25262e':'#ffe6ac44')
  }
 }
 function hazard(x,y,n){
  rect(x,y,n,.65,'#353438')
  for(let i=-n/2+.5;i<n/2;i++)line(x+i-.2,y+.31,x+i+.2,y-.31,.4,'#e6a534')
 }
 function slab(x,y,a,b,color){
  rect(x,y,a,b,color)
  for(let i=0;i<a;i+=2)for(let j=0;j<b;j+=2){
   const px=x-a/2+i+1,py=y-b/2+j+1
   rect(px,py,1.96,1.96,random()<.4?'#513f3c1f':'#e9dcb329')
   rect(px,py-.94,1.95,.07,'#ffe9c340')
   rect(px+.97,py,.07,2,'#241d304c')
   rect(px,py+.97,2,.07,'#261e3244')
  }
  specks(a*b*2,x,y,a,b,.13)
 }
 function stencil(x,y,text,size){
  g.fillStyle='#ffedb99c';g.font='900 '+size+'px Arial';g.textAlign='center'
  g.fillText(text,x,y+size*.35)
 }
 rect(0,0,w,h,'#cc8752')
 for(let i=0;i<1650;i++){
  const a=2+random()**2*22
  stain((random()-.5)*w,(random()-.5)*h,a,a*(.18+random()*.5),
   ['#ffda905e','#9e4f365c','#e6572424','#ffcb8080','#6c463547'][i%5],-.45+random()*.45)
 }
 // Wind scours and dry runnels
 for(let i=0;i<850;i++){
  let x=(random()-.5)*w,y=(random()-.5)*h
  for(let j=0,n=2+random()*11;j<n;j++){
   const dx=random()*1.8,dy=-random()*.7+.18
   line(x,y,x+dx,y+dy,random()*.18,i%2?'#7b40282d':'#ffce8450')
   x+=dx;y+=dy
  }
 }
 for(const s of [-1,1]){
  stain(s*rx,0,10,h,'#603127b0')
  stain(0,s*ry,w,9,'#69322391')
  rect(s*22,0,2,h,'#946243')
  for(let i=0;i<135;i++)stain(s*(21+random()*3),random()*h-h/2,random()*7,2+random()*5,'#67584f60')
  // An old freight spur serving both container stacks.
  const x=s*28
  rect(x,0,3.8,2*ry+6,'#76534490')
  specks(1600,x,0,3.8,2*ry+6,.26)
  for(let z=-ry-3;z<ry+3;z+=.92)rect(x,z,2.7,.32,'#583d31b8')
  for(const d of [-1,1]){
   rect(x+d*.85,0,.22,2*ry+6,'#463636')
   rect(x+d*.85-.06,0,.08,2*ry+6,'#c9ac88')
  }
 }
 for(const {x,y,w:a,h:b,kind} of yards){
  stain(x,y,a*2.7,b*2.5,'#503636cf')
  if(kind==='rock')continue
  slab(x,y,2*a+4,2*b+4,'#907966')
  for(const s of [-1,1]){
   hazard(x,y+s*(b+.78),a*2)
   for(let j=-a;j<a;j+=2)rect(x+j,y+s*(b+1.6),.1,.69,'#dfbf7d')
  }
 }
 for(const {kind,x,y,offset} of sites){
  if(kind==='crane'||kind==='mill')continue
  const a=kind==='hq'?18:14
  stain(x,y,a,a,'#372e2c99')
  slab(x,y+offset*.44,a,16,'#9b8876')
  for(const d of [-1,1]){
   rect(x+d*(a/2-.55),y+offset*.44,.15,14,'#e2af55')
   hazard(x+d*(a/2-2.5),y+offset*1.64,4)
  }
  stencil(x+(x<0?1:-1)*(a/2-2.5),y+offset,kind==='hq'?'HQ':kind==='press'?'P':'G',2.4)
 }
 for(const layer of [0,1,2])for(const [a,b,c,d,width] of lanes){
  const len=Math.hypot(c-a,d-b)
  local(a,b,Math.atan2(d-b,c-a),()=>{
   if(!layer){
    rect(len/2,0,len,width+1.8,'#5e3b3050')
    specks(len*6,len/2,0,len,width+3,.31)
   }else if(layer===1){
    rect(len/2,0,len,width+.55,'#847365')
    rect(len/2,0,len,width,'#494851')
    for(const s of [-1,1]){
     rect(len/2,s*(width/2-.18),len,.09,'#f1cb80bb')
     for(const i of [-1,1])rect(len/2,s*width/4+.48*i,len,.34,'#1b152024')
    }
    for(let i=0;i<len;i+=2.9)rect(i+.7,0,1.38,.14,'#f7e6c6bf')
   }else{
    for(let j=0;j<len/3;j++){
     let x=random()*len,y=(random()-.5)*width
     if(j%4===0)rect(x,y,1+random(),.8,'#25253150')
     for(let k=0;k<4;k++){
      const dx=random()*.48,dy=random()*.82-.41
      line(x,y,x+dx,y+dy,.077,'#17142399');x+=dx;y+=dy
     }
    }
    for(let i=0;i<len;i+=.57)stain(i,(random()<.5?1:-1)*width/2,1.6,random()*1.7,'#cea16a63')
    specks(len*13,len/2,0,len,width,.085)
   }
  })
 }
 for(const s of [-1,1]){
  const x=s*map.works
  rect(x,0,4.2,5.4,'#48474e')
  for(const d of [-1,1]){
   for(let i=-2;i<=2;i++){
    rect(x+d*3,i*.69,.86,.37,'#e7d4b8ac')
    rect(x+i*.65,d*3.65,.34,.86,'#e7d4b8ac')
   }
   rect(s*28+d*.84,0,.18,5.4,'#c6aa87')
   // Tire arcs around the loading bays and turnoffs
   for(const [a,b,r] of [[x+d*9,8,8],[s*39,d*11,8],[s*86,d*32,7],[s*58,d*29,12]]){
    g.strokeStyle='#35233129'
    for(const off of [0,1.45]){
     g.beginPath();g.arc(a,b,r+off,s*1.5+d,1.9+s*1.5+d);g.lineWidth=.34;g.stroke()
    }
   }
  }
 }
 for(const {x,z,r} of patches){
  stain(x,z,r*1.54,r,'#522e258e')
  specks(20,x,z,r*2,r*1.6,.24)
 }
 for(const a of sites)if(a.kind!=='crane')stain(a.x,a.y+a.offset,8,5,'#271d21ef')
 slab(0,0,22,20,'#91877b')
 for(const d of [-1,1]){
  for(const s of [-1,1]){
   hazard(5*s,d*8.92,9)
   rect(10*s,d*5.7,.15,5.5,'#edc460')
   for(let i=0;i<4;i++)rect(s*(4+i*1.6),d*3,.86,.14,'#f8dfac')
  }
  for(const off of [0,1.6])rect(0,d*(.6+off),22,.39,'#2e252c32')
  for(let i=0;i<6;i++)rect(d*9,i*.7-1.78,1,.28,'#f6dfadb2')
 }
 stencil(0,6.1,'09',3.3)
 stain(0,-5,9,6,'#25151ae8')
 stain(0,-2,4,3,'#ff912aaf')
 for(let i=0;i<55;i++)stain(random()*22-11,random()*20-10,random()*2,random()*2,'#412c324d')
 specks(29000,0,0,w,h,.14)
 // Grain also ties painted metal, concrete and sand together at close zoom.
 const noise=document.createElement('canvas');noise.width=noise.height=256
 const ng=noise.getContext('2d'),pixels=ng.createImageData(256,256)
 for(let i=0;i<pixels.data.length;i+=4){
  const v=255*random()
  pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v;pixels.data[i+3]=255
 }
 ng.putImageData(pixels,0,0)
 g.resetTransform();g.globalCompositeOperation='overlay';g.globalAlpha=.13
 g.fillStyle=g.createPattern(noise,'repeat');g.fillRect(0,0,canvas.width,canvas.height)

 // Fade into the far desert beyond the rim instead of exposing texture cuts.
 g.globalAlpha=1;g.globalCompositeOperation='source-over'
 for(const s of [-1,1]){
  const cx=canvas.width/2,cy=canvas.height/2
  for(const [x,y] of [[cx*s,0],[0,cy*s]]){
   const f=g.createLinearGradient(cx+x,cy+y,cx+x*.86,cy+y*(1-11/(ry+18)))
   f.addColorStop(0,'#ba7148');f.addColorStop(1,'#ba714800')
   g.fillStyle=f;g.fillRect(0,0,cx*2,cy*2)
  }
 }
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 const pos=[],uv=[]
 for(const [x,z,a,b,y] of [[-128,-h/2,-map.bank,h/2,.015],[map.bank,-h/2,128,h/2,.015],[-11,-10,11,10,.12]]){
  for(const [u,v] of [[x,z],[x,b],[a,b],[x,z],[a,b],[a,z]]){
   pos.push(u,y,v);uv.push(.5+u/w,.5-v/h)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.computeVertexNormals()
 const ground=new T.Mesh(geo,new T.MeshLambertMaterial({map:tex}))
 ground.receiveShadow=true
 return ground
}
