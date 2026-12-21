// Small inked sprites in the same two-world-unit pixel grid as the ground.
const inks={k:'#281623',s:'#733842',o:'#b8825b',b:'#f5cf90',w:'#fff4cf',d:'#5d0b26',r:'#a31129',f:'#e52a32',h:'#ff7770'}
function canvas(w,h){
 const img=document.createElement('canvas')
 img.width=w;img.height=h
 return img
}
function art(lines){
 const img=canvas(Math.max(...lines.map(s=>s.length)),lines.length),c=img.getContext('2d')
 lines.forEach((s,y)=>[...s].forEach((ch,x)=>{
  if(inks[ch]){c.fillStyle=inks[ch];c.fillRect(x,y,1,1)}
 }))
 return img
}
const skull=art([
 '...kkkkkk...','..kowwwbbk..','.kbwwwbbbok.','.kwbbbbbbok.',
 'kbbbbbobbosk','kbkkkbbkkkok','kokkkbokkkok','.ksobkkbbsk.',
 '..kbbkkbbk..','..ksobobsk..','...kbkbkk...','....kkkk....'
])
const femur=art([
 '.kk........kk.','kwwk......kwbk','kwbwkkkkkkbwok','.kbbwwwwbbbok.',
 'kbbbooooobbbok','kbokkkkkkkkbsk','.kk........kk.'
])
const chunk=art([
 '...kkk.......','..kfhfk...kk.','.kfhrffkkkwwk','kfrdfrrrfbwok',
 'krdrfrdfrookk','kdrsrrrddkbok','.kkddrdkk.kk.','...kkkk......'
])
const ribs=art([
 '...kkk......','..kbwbkkkk..','.kbbobwwbbk.','kbrfrrkkobk.',
 'kwobbbwbkok.','kbfrrrrok.k.','kobwwbbokk..','kbrdrroko...','.kbbbok.....','..kook......','...kk.......'
])
const drop=art(['..d..','.dfd.','dhffd','dfrdd','.ddd.'])
function stamp(c,img,x,y,a,size=2){
 c.save();c.translate(x,y);c.rotate(a)
 c.drawImage(img,-img.width*size/2,-img.height*size/2,img.width*size,img.height*size)
 c.restore()
}
export function bone(c,x,y,angle){stamp(c,femur,x,y,angle)}
function puddle(seed){
 const img=canvas(90,64),c=img.getContext('2d')
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const blobs=[[45,32,12]]
 for(let i=0;i<38;i++){
  const a=rand()*Math.PI*2,l=rand()**1.5
  blobs.push([45+Math.cos(a)*(9+l*28),32+Math.sin(a)*(5+l*18),1+rand()*(1-l)*5])
 }
 // Build a single silhouette before shading, so overlapping lobes merge.
 const mask=new Uint8Array(img.width*img.height)
 for(const [x,y,r] of blobs){
  for(let j=Math.floor(y-r);j<=y+r;j++)for(let i=Math.floor(x-r);i<=x+r;i++){
   if((i-x)**2+((j-y)*1.5)**2<r*r)mask[j*90+i]=1
  }
 }
 for(let k=0;k<mask.length;k++){
  const x=k%90,y=Math.floor(k/90)
  if(!mask[k]){
   if(!mask[k-91])continue
   c.fillStyle='#280e2399'
  }else if(!mask[k+90]||!mask[k+1])c.fillStyle=inks.d
  else if(!mask[k-90]||!mask[k-1])c.fillStyle=inks.r
  else if(!mask[k-180]&&rand()<.52)c.fillStyle=inks.h
  else c.fillStyle=rand()<.12||Math.sin(x*.65+y*1.2)>.72?inks.f:inks.r
  c.fillRect(x,y,1,1)
 }
 return img
}
function parts(c,f,u,phase){
 for(let i=0;i<5;i++){
  const a=phase+i*2.4,dx=Math.sin(a)*(i?54:31),dy=Math.cos(a)*(i?34:22)
  const arc=(45+i*9)*4*u*(1-u)
  const img=i===0?skull:i===1?ribs:i===2||i===4?chunk:femur
  const x=f.x+dx*u*f.r,y=f.y+dy*u*f.r
  c.fillStyle='#240f2296';c.beginPath();c.ellipse(x,y+3*f.r,11*f.r,4*f.r,0,0,Math.PI*2);c.fill()
  stamp(c,img,x,y-(arc+3)*f.r,a+(i%2?-1:1)*u*9,1.55*f.r)
 }
}
// Cache the resting pose together with the stain. A crowded wave then
// needs just one sprite draw per kill until the common fade expires.
const pools=Array.from({length:24},(_,i)=>{
 const img=puddle(1313+i*2731),rest=canvas(90,64),c=rest.getContext('2d')
 c.imageSmoothingEnabled=false;c.drawImage(img,0,0)
 const phase=i*Math.PI/12
 parts(c,{x:45,y:32,r:.5},1,phase)
 return {img,rest,phase}
})
const variant=f=>pools[Math.abs(Math.round(f.x+f.y*7))%pools.length]
export function splatter(c,f,ms){
 const {img,rest}=variant(f)
 const size=f.r*(.5+.5*Math.min(1,Math.max(0,ms/180)))
 c.drawImage(ms>=590?rest:img,f.x-90*size,f.y-64*size,180*size,128*size)
}
export function debris(c,f,u){
 parts(c,f,u,variant(f).phase)
 c.save();c.globalAlpha*=Math.min(1,(1-u)*4)
 for(let i=0;i<17;i++){
  const a=i*2.4+f.y,x=Math.sin(a)*u*(45+i*3),y=Math.cos(a)*u*42-4*u*(1-u)*(34+i*3)
  stamp(c,drop,f.x+x*f.r,f.y+y*f.r,a+u*5,(.85+i%3*.42)*f.r)
 }
 c.restore()
}
