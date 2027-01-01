import {terrainFor} from './terrain.js'
import {margin} from './landscape.js'
import {stream,propSheet} from './wild-art.js'

// Seeded simplex field with low-frequency coordinate warping. One shared world
// domain keeps patches continuous at tile, chunk and viewport boundaries.
const grad=[1,0,-1,0,0,1,0,-1,.707,.707,-.707,.707,.707,-.707,-.707,-.707]
function corner(i,j,x,y){
 const t=.5-x*x-y*y
 if(t<=0)return 0
 let h=Math.imul(i,92837111)^Math.imul(j,689287499)
 h=(h^(h>>>16))&14
 return t*t*t*t*(grad[h]*x+grad[h+1]*y)
}
export function simplex(x,y){
 const f=(x+y)*.366025404,i=Math.floor(x+f),j=Math.floor(y+f),g=(i+j)*.211324865
 const a=x-i+g,b=y-j+g,p=+(a>b),q=1-p
 return 92*(corner(i,j,a,b)+corner(i+p,j+q,a-p+.211324865,b-q+.211324865)+corner(i+1,j+1,a-.57735027,b-.57735027))
}
function biomePatch(x,y){
 const u=x+simplex(x/112,y/128)*24,v=y+simplex(y/173,x/119)*31
 return simplex(u/245,v/286)+simplex(u/67,v/55)*.32
}
// A jittered candidate per cell with a disk exclusion radius, independent of
// visibility. Distant zones can be culled without changing the scatter.
export function scatter(W,H,spacing,seed,place){
 const rng=stream(seed),stride=Math.ceil(W/spacing),rows=Math.ceil(H/spacing)
 const points=new Array(stride*rows),r2=spacing*spacing
 for(let j=0;j<rows;j++)for(let i=0;i<stride;i++){
  const x=(i+rng())*spacing,y=(j+rng())*spacing,k=j*stride+i
  if(x>=W||y>=H)continue
  let clear=true
  for(const s of [k-1,k-stride-1,k-stride,k-stride+1]){
   const p=points[s]
   if(p&&(p.x-x)**2+(p.y-y)**2<r2){clear=false;break}
  }
  if(clear){points[k]={x,y};place(Math.floor(x),Math.floor(y))}
 }
}
export function trackSamples(lines,visit){
 const used=new Set()
 for(const line of lines){
  let dist=0
  for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)
   if(!len)continue
   const prev=line[i-2]||a,next=line[i+1]||b
   const lead=Math.max(1,Math.hypot(b.x-prev.x,b.y-prev.y)),tail=Math.max(1,Math.hypot(next.x-a.x,next.y-a.y))
   for(let j=0;j<len;j+=4){
    const t=j/len,x=a.x+dx*t,y=a.y+dy*t
    const key=Math.round(y/4)*4096+Math.round(x/4)
    if(used.has(key))continue
    used.add(key)
    const s=Math.max(0,1-j/28),e=Math.max(0,1-(len-j)/28)
    const ux=dx/len*(1-s-e)+s*(b.x-prev.x)/lead+e*(next.x-a.x)/tail
    const uy=dy/len*(1-s-e)+s*(b.y-prev.y)/lead+e*(next.y-a.y)/tail
    visit(x,y,Math.atan2(uy,ux),dist+j)
   }
   dist+=len
  }
 }
}
export function wilds(map,land,end,portals){
 const {W,H}=map,{codes,stride}=terrainFor(map),rnd=stream(8172+map.roads[0][0].x+map.roads.length)
 const ink=propSheet(land)
 const code=(x,y)=>codes[Math.round(y/32)*stride+Math.round(x/32)]
 const bridge=(x,y)=>map.bridges.some(b=>Math.abs(x-b.x)<b.halfWidth+17&&Math.abs(y-b.y)<b.halfLength+3)
 const glades=[],pools=[],sprigs=[]
 const patches=Array.from({length:Math.ceil(H/128)},()=>[])
 function add(x,y,type,size,alpha=1,angle=0){
  if(x<0||y<0||x>=W||y>=H||bridge(x,y))return
  patches[y>>7].push({x,y,type,size,alpha,angle,id:Math.floor(rnd()*6)})
 }
 const feature=(x,y)=>Math.hypot(x-margin-end.x,y-end.y)<162||portals.some(p=>Math.hypot(x-margin-p.x,y-p.y)<105)
 scatter(W,H,21,3537,(x,y)=>{
  const k=code(x,y),patch=biomePatch(x,y)
  if(k<=2||k===8)return
  const nearby=[code(x-26,y),code(x+26,y),code(x,y-26),code(x,y+26)]
  const wet=nearby.some(n=>n<3),woods=nearby.includes(7),road=nearby.includes(4)||nearby.includes(3)
  if(k<5){
   if(k===3&&patch<-.35&&!bridge(x,y))pools.push({x:x-margin,y,t:rnd()*6.28})
   if(wet){add(x,y,rnd()<.48?3:8,.73+rnd()*.55,.95);return}
   if(feature(x,y)&&rnd()<.32)add(x,y,10,.65+rnd()*.27,.42,rnd()*.55-.28)
   else if(rnd()<.38)add(x,y,7,.55+rnd()*.44,.65)
   return
  }
  if(!woods&&!road&&(patch<.18?rnd()<.94:rnd()<.29))return
  const u=rnd()
  if(u<.047)glades.push({x:x-margin,y,t:u*121,woods})
  if(u>.78)sprigs.push({x:x-margin,y,t:u*41})
  const type=woods?(u<.1?4:u<.19?5:u<.34?12:u<.55?1:11):road?(u<.1?6:u<.13?9:u<.36?3:0):
   u<.05?2:u<.14?3:u<.32?1:u<.47?11:0
  const size=(woods?.96:road?.75:.62)+rnd()*.32
  add(x,y,type,size,.83)
  for(let j=0;j<(woods?3:2);j++){
   const a=x+Math.round(rnd()*24-12),b=y+Math.round(rnd()*15-7)
   if(code(a,b)===k)add(a,b,rnd()<.2?7:0,size*(.4+rnd()*.42),.76)
  }
 })
 // Separate ruts and centre strip. Split broken sections at ramps and decks.
 trackSamples(map.roads,(x,y,a,s)=>{
  if(code(x,y)<3||code(x,y)>4||bridge(x,y))return
  if(feature(x,y)){
   for(let i=-2;i<=2;i++)if(rnd()<.23)add(x-Math.sin(a)*i*13,y+Math.cos(a)*i*13,10,.71+rnd()*.34,.50,a-Math.PI/2+rnd()*.32-.16)
  }
  const drift=s*.043,curve=Math.sin(s*.022)*2
  for(const side of [-1,1]){
   const d=side*(15+Math.sin(drift)*1.6)+curve
   const X=x-d*Math.sin(a),Y=y+d*Math.cos(a)
   if(rnd()<.09||simplex(X/32,Y/36)<-.43||bridge(X,Y)||code(X,Y)<=2)continue
   add(X,Y,-1,2.5+rnd()*2,.09+rnd()*.14,a)
   if(rnd()<.23)add(X,Y,7,.42,.49)
   const edge=side*(39+rnd()*12),u=x-edge*Math.sin(a),v=y+edge*Math.cos(a)
   if(rnd()<.41&&code(u,v)>=4)add(u,v,rnd()<.25?3:0,.53+rnd()*.47,.65)
  }
  if(simplex(x/67,y/68)>.26&&rnd()<.34)add(x,y,0,.4,.46)
 })
 // Colour fields are much coarser than tile art. Their four-pixel samples
 // will also supply local material and surface information to the light pass.
 const tone=document.createElement('canvas');tone.width=W/4;tone.height=H/4
 const ctx=tone.getContext('2d'),img=ctx.createImageData(W/4,H/4)
 function draw(c,x,y,w,h){
  c.save();c.imageSmoothingEnabled=true;c.drawImage(tone,0,0,W,H);c.imageSmoothingEnabled=false
  for(let row=Math.max(0,(y-25)>>7);row<=Math.min(patches.length-1,(y+h+25)>>7);row++)for(const p of patches[row]){
   if(p.x<x-24||p.y<y-24||p.x>x+w+24||p.y>y+h+24)continue
   c.globalAlpha=p.alpha
   if(p.type<0||p.angle){
    c.save();c.translate(p.x,p.y);c.rotate(p.angle)
    if(p.type<0){
     c.fillStyle='#37242a';c.fillRect(-2,-p.size/2,5,p.size)
     c.fillStyle=land===1?'#edfaff':'#f1bd76';c.fillRect(-2,p.size/2,5,.95)
    }else c.drawImage(ink,p.id*32,p.type*24,32,24,-16*p.size,-18*p.size,32*p.size,24*p.size)
    c.restore()
   }else c.drawImage(ink,p.id*32,p.type*24,32,24,Math.round(p.x-16*p.size),Math.round(p.y-18*p.size),Math.round(32*p.size),Math.round(24*p.size))
  }
  c.restore()
 }
 const normal=surfaceMap(map,img.data)
 ctx.putImageData(img,0,0)
 return {normal,width:W/4,height:H/4,pools,glades,sprigs,draw}
}
export function surfaceMap(map,dst){
 const {W,H}=map,{codes,stride}=terrainFor(map)
 const code=(x,y)=>codes[Math.round(y/32)*stride+Math.round(x/32)]
 const normal=new Uint8Array(W*H/4),heights=new Float32Array(W*H/16)
 // Only the fine grain needs a sample every four units. Interpolate the
 // broader 55–286 unit colour fields on a 12-unit lattice.
 const step=Math.ceil(W/12)+1,large=new Float32Array(step*(Math.ceil(H/12)+1))
 for(let i=0;i<large.length;i++)large[i]=biomePatch((i%step)*12,Math.floor(i/step)*12)
 for(let y=0;y<H;y+=4)for(let x=0;x<W;x+=4){
  const k=code(x,y),i=y*W/4+x
  const grain=simplex(x/21,y/19)
  const a0=(x/12|0)+(y/12|0)*step,tx=x%12/12,ty=y%12/12
  const p=(large[a0]*(1-tx)+large[a0+1]*tx)*(1-ty)+(large[a0+step]*(1-tx)+large[a0+step+1]*tx)*ty
  let span
  for(const b of map.bridges)if(Math.abs(x-b.x)<b.halfWidth+16&&Math.abs(y-b.y)<b.halfLength){span=b;break}
  const h=map.relief[(y>>5)*stride+(x>>5)]&7
  // RG is the tangent-space normal, B specular response, A lift for wet
  // highlights and snow. Wood, iron, stone, water, moss and soil differ.
  const metal=span&&Math.abs(Math.abs(x-span.x)-span.halfWidth+8)<4
  const rock=k===8||h>2&&k!==7
  normal[i+2]=metal?242:span?126:k<=2?221:rock?97:k===7?32:k<5?18:47
  heights[i>>2]=span?1.9*Math.sin((y-span.y)*.628)+grain:
   k<=2?simplex(x*.024,y*.17)*1.6:grain*(rock?5:k<5?1.4:2.7)+p*1.6
  normal[i+3]=Math.min(255,Math.max(0,123+p*78+grain*45))
  if(k<3)continue
  const lit=p+.23*grain
  const a=lit>0
  dst[i]=a?230:19;dst[i+1]=a?192:24;dst[i+2]=a?98:49
  dst[i+3]=Math.min(72,Math.abs(lit)*(a?38:77))
 }
 for(let i=0;i<heights.length;i++){
  const u=W/4
  const dx=(i%u?heights[i-1]:heights[i])-((i+1)%u?heights[i+1]:heights[i]),dy=(heights[i-u]??0)-(heights[i+u]??0)
  const s=127/Math.sqrt(64+dx*dx+dy*dy)
  normal[4*i]=128+dx*s;normal[4*i+1]=128+dy*s
  // Same low relief key light in the orthographic canvas fallback.
  if(dst[4*i+3]>0)dst[4*i+3]=Math.max(0,dst[4*i+3]+(dx+dy)*(dst[4*i]===230?1:-1)*1.4)
 }
 return normal
}
