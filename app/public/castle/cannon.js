// Five facings, mirrored by the tower renderer. Stack elliptical sections
// from breech to muzzle so each hoop follows the barrel's perspective.
function cannon(c,dir){
 const a=dir*Math.PI/4,dx=Math.sin(a),dy=-Math.cos(a)
 const iron=['#15141c','#262631','#41414a','#5b606b','#808691','#aeb4b6','#e1dfc4']
 const brass=['#291807','#56300c','#875015','#bb7920','#dea73c','#f0c868','#fff0a0']
 const wood=['#211208','#422309','#673a12','#90561d','#ac7029','#ca9045','#e7b958']
 const dye=['#241518','#440400','#5c0400','#7c0000','#a40000']
 function ellipse(x,y,rx,ry,palette,shade){
  for(let j=Math.floor(y-ry);j<=y+ry;j++)for(let i=Math.floor(x-rx);i<=x+rx;i++){
   const u=(i-x)/rx,v=(j-y)/ry
   if(u*u+v*v>1)continue
   const color=palette[shade(u,v)]
   if(color){c.fillStyle=color;c.fillRect(i,j,1,1)}
  }
 }
 ellipse(32,35,17,12,wood,(u,v)=>u*u+v*v>.81?0:v>.32?1:2)
 ellipse(32,32,17,11,wood,(u,v)=>u*u+v*v>.8?0:Math.floor((v+1)*11)%4===0?1:3)
 for(const side of [-1,1]){
  const x=32-dy*10*side,y=32+dx*9*side
  ellipse(x,y,6,6,dye,(u,v)=>u*u+v*v>.76?0:v<-.3?4:v>0?2:3)
  ellipse(x,y-1,3,3,brass,(u,v)=>u*u+v*v>.64?0:v<0?5:2)
 }
 for(let t=-13;t<=23;t++){
  const hoop=t===-9||t===-8||t===5||t===6||t===17||t===18
  const rim=t>=20
  const r=t<-10?7+(t+13):hoop||rim?10:t<0?9:8
  const x=32+dx*t,y=29+dy*t*.84
  ellipse(x,y,r,r,hoop?brass:iron,(u,v)=>{
   const along=u*dx+v*dy,side=v*dx-u*dy
   const d=along*along*5+side*side
   if(d>1)return
   const light=side*(dy*.62-dx*.78)+Math.sqrt(1-side*side)*.58
   if(Math.abs(side)>.91||t===-13)return 0
   if(t===23)return d<.43||d>.86?0:d<.59?1:v<0?5:3
   return Math.max(1,Math.min(6,Math.floor(2.2+light*2.7)+(light>.64&&light<.83?1:0)+(hoop||t===21?1:0)))
  })
 }
}

export function mountCannons(art){
 const cv=document.createElement('canvas')
 cv.width=cv.height=320
 const c=cv.getContext('2d')
 c.drawImage(art.weapons,0,64,320,256,0,64,320,256)
 for(let i=0;i<5;i++){
  c.setTransform(1,0,0,1,i*64,0)
  cannon(c,i)
 }
 art.weapons=cv
 const atlas=art.structures,g=atlas.getContext('2d')
 g.imageSmoothingEnabled=false
 for(let i=0;i<4;i++){
  const y=i*256
  g.clearRect(128,y,128,128)
  g.drawImage(atlas,128,(8+i)*128,128,128,128,y,128,128)
  g.drawImage(cv,128,0,64,64,148,y+1,88,88)
 }
}
