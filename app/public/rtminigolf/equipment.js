import {orientation} from './roll.js'

const tau=2*Math.PI
function ellipse(g,x,y,w,h,fill,angle=0){
  g.beginPath();g.ellipse(x,y,w,h,angle,0,tau);g.fillStyle=fill;g.fill()
}
function gradient(g,colors,x1,y1,x2,y2){
  const f=g.createLinearGradient(x1,y1,x2,y2)
  colors.forEach((v,i)=>f.addColorStop(i/(colors.length-1),v))
  return f
}
const skins=new Map()
function shell(color){
  if(skins.has(color))return skins.get(color)
  const tile=document.createElement('canvas')
  tile.width=tile.height=120
  const g=tile.getContext('2d')
  g.translate(60,60)
  ellipse(g,0,0,60,60,color)
  const light=g.createRadialGradient(-22,-29,1,0,0,60)
  for(const [d,c] of [[0,'#ffffffea'],[.27,'#ffffff52'],[.51,'#ffffff00'],[.82,'#1a14234c'],[.96,'#131020ab'],[1,'#100d17dc']])light.addColorStop(d,c)
  ellipse(g,0,0,60,60,light)
  skins.set(color,tile)
  return tile
}
// Model the print and dimples on a unit sphere. Their normal and position
// rotate together, while the light source and player number stay screen-fixed.
const pits=[]
for(let j=-4;j<=4;j++){
  const t=j*.312,n=Math.round(Math.cos(t)*19)
  for(let i=0;i<n;i++){
    const a=(i+.5*(j&1))*tau/n
    pits.push([Math.cos(t)*Math.sin(a),Math.sin(t),Math.cos(t)*Math.cos(a)])
  }
}
function arc(start,end,latitude,width,ink){
  const points=[]
  for(const sign of [-1,1]){
    const b=latitude+sign*width
    const steps=Math.ceil((end-start)*10)
    for(let i=0;i<=steps;i++){
      const a=start+(end-start)*(sign<0?i:steps-i)/steps
      const x=Math.cos(a)*Math.cos(b),y=Math.sin(b)
      points.push([.8*x-.6*y,.6*x+.8*y,Math.sin(a)*Math.cos(b)])
    }
  }
  points.push(points[0])
  return {points,ink}
}
const markings=[
  // Stagger the breaks so even a putt parallel to the bands reads as rolling.
  ...[0,2.14,4.28].map(a=>arc(a,a+1.53,.55,.18,'#11213cda')),
  ...[.71,2.85,4.99].map(a=>arc(a,a+1.27,-.55,.16,'#132746d9')),
  arc(1.76,1.98,.55,.18,'#e47820'),
  arc(4.34,4.6,-.55,.16,'#e47820')
]
function surface(g,q,rotation){
  const [a,b,c,d,e,f,h,i,j]=orientation(q)
  g.save()
  g.rotate(rotation)
  g.beginPath();g.arc(0,0,19.65,0,tau);g.clip()
  for(const {points,ink} of markings){
    // Clip the back of each ink band at the silhouette.
    g.beginPath()
    let x0,y0,z0
    for(const [u,v,w] of points){
      const x=20*(a*u+b*v+c*w),y=20*(d*u+e*v+f*w),z=h*u+i*v+j*w
      if(z0!==undefined&&(z>=0)!==(z0>=0)){
        const t=z0/(z0-z)
        g.lineTo(x0+(x-x0)*t,y0+(y-y0)*t)
      }
      if(z>=0)g.lineTo(x,y)
      x0=x;y0=y;z0=z
    }
    g.closePath();g.fillStyle=ink;g.fill()
  }
  for(const [u,v,w] of pits){
    const z=h*u+i*v+j*w
    if(z<=0)continue
    const x=19*(a*u+b*v+c*w),y=19*(d*u+e*v+f*w)
    const angle=Math.atan2(y,x)
    ellipse(g,x+.35,y+.5,1.95*z,1.8,'#ffffff55',angle)
    ellipse(g,x-.22,y-.3,1.85*z,1.75,'#160d2730',angle)
  }
  g.restore()
}
export function sphere(g,r,color,number,q,airborne=false,rotation=0){
  g.save();g.scale(r/20,r/20)
  if(!airborne){
    g.shadowColor='#08051499';g.shadowBlur=6
    ellipse(g,6,9,21,14,'#110f1b66',.35)
    g.shadowColor='transparent'
  }
  g.drawImage(shell(color),-20,-20,40,40)
  surface(g,q,rotation)
  if(number){
    g.globalAlpha=Math.sqrt(g.globalAlpha)
    ellipse(g,0,0,12.4,12.4,'#10233bcc')
    ellipse(g,0,0,11.3,11.3,'#fff7e2')
    g.fillStyle='#102239';g.font='900 '+(number>9?17:20)+'px Barlow, sans-serif'
    g.textAlign='center';g.textBaseline='middle'
    g.fillText(number,0,1)
  }
  g.restore()
}
const heraldry=[
  ['#640f05','#ff4c14','#ffb254','#b61605','#fe6927'],
  ['#07123b','#224aa4','#619ce8','#12265f','#2a58c0'],
  ['#391251','#9e1d87','#ea71db','#5a1468','#d139bf']
]
export function holeBase(g,c,phase,card=false){
  const [x,y]=c.cup,theme=c.scene==null?0:c.theme
  const motion=Math.sin(phase),size=card?1.38:1
  g.save();g.translate(x,y);g.scale(size,size)
  g.lineJoin=g.lineCap='round'
  g.beginPath();g.moveTo(0,0);g.lineTo(66,34);g.lineTo(119,28+motion*3);g.lineTo(42,22);g.closePath()
  g.fillStyle='#17101d45';g.fill()
  g.beginPath();g.moveTo(0,0);g.lineTo(70,36);g.lineWidth=4;g.strokeStyle='#17101d68';g.stroke()
  ellipse(g,0,1,26,23,'#160d167d')
  ellipse(g,0,0,24,21,gradient(g,['#54342a','#a5814b','#fff4c9'],-5,-22,5,20))
  ellipse(g,0,0,21,18.5,gradient(g,['#080518f5','#130d1dec','#463644bf'],0,-18,0,18))
  const depth=g.createRadialGradient(0,-2,2,0,-2,18)
  depth.addColorStop(0,'#01000aff');depth.addColorStop(.7,'#090414de');depth.addColorStop(1,'#06020b00')
  ellipse(g,0,0,20,18,depth)
  if(theme===2){
    g.shadowBlur=12;g.shadowColor='#ffbf5b'
    g.beginPath();g.ellipse(0,0,30,26,0,0,tau)
    g.setLineDash([6,5]);g.strokeStyle='#ffdc78';g.lineWidth=2;g.stroke()
    g.setLineDash([]);g.shadowColor='transparent'
  }
  g.restore()
}
export function flag(g,c,phase,card=false){
  const [x,y]=c.cup,theme=c.theme,motion=Math.sin(phase),size=card?1.38:1
  const brass=['#623216','#fff8b6','#dc9131','#693319']
  const alloy=[['#393032','#f6f7e7','#998e79','#30282a'],brass,['#192442','#bffff9','#709cba','#34264c']][theme]
  g.save();g.translate(x,y);g.scale(size,size)
  g.lineJoin=g.lineCap='round'
  g.fillStyle='#241829';g.fillRect(-4,-105,8,110)
  g.fillStyle=gradient(g,alloy,-3,0,3,0);g.fillRect(-3,-102,6,107)
  g.fillStyle=gradient(g,brass,-6,0,6,0)
  for(const v of [-102,-60,-54,-2])g.fillRect(-5,v,10,4)
  if(theme===0){
    for(let i=0;i<3;i++){g.fillStyle='#af2516';g.fillRect(-3,-48+i*16,6,7)}
  }
  if(theme===2){
    g.shadowColor='#88ffe9';g.shadowBlur=6
    g.beginPath();g.moveTo(0,-120);g.lineTo(7,-110);g.lineTo(0,-101);g.lineTo(-7,-110);g.closePath()
    g.fillStyle=gradient(g,['#379ab8','#caffff','#68fbff','#224380'],-7,0,7,0);g.fill()
    g.strokeStyle='#352341';g.lineWidth=1.5;g.stroke();g.shadowBlur=0
  }else ellipse(g,0,-106,6,6,gradient(g,brass,-5,-110,5,-104))
  const banner=new Path2D()
  const wave=u=>Math.sin(phase+u*5)*5*u
  for(let i=0;i<=30;i++){
    const u=i/30
    banner.lineTo(3+u*66,-99+wave(u)+u*7)
  }
  for(let i=30;i>=0;i--){
    const u=i/30
    const tail=theme===0?u*29:theme===1?u*6+Math.max(0,u-.75)*37:u*5+Math.max(0,u-.63)*56
    banner.lineTo(3+u*66,-56+wave(u)-tail)
  }
  banner.closePath()
  g.shadowColor='#16080b8c';g.shadowBlur=4;g.shadowOffsetY=3
  g.fillStyle=gradient(g,heraldry[theme],-6+motion*8,-80,66,-89);g.fill(banner)
  g.shadowColor='transparent'
  g.save();g.clip(banner)
  for(let i=0;i<22;i++){
    const u=i/22
    g.beginPath();g.moveTo(3,-98+43*u)
    for(let j=1;j<=16;j++)g.lineTo(3+4.2*j,-98+43*u+wave(j/16)+j*.34)
    g.strokeStyle=i%2?'#ffffff20':'#24051d33';g.lineWidth=.85;g.stroke()
  }
  g.fillStyle=gradient(g,['#1d0b2555','#ffffff45','#40133055','#fff3b940','#12042777'],5,-90,64,-79+motion*9)
  g.fillRect(2,-105,70,62)
  g.restore()
  g.strokeStyle=theme?'#ffd477':'#fff2c2';g.lineWidth=2;g.stroke(banner)
  g.setLineDash([2,3]);g.strokeStyle='#49283d99';g.lineWidth=1;g.stroke(banner);g.setLineDash([])
  for(const y of [-96,-62])ellipse(g,5,y,2.4,2.4,'#ffe7a4')
  g.translate(25,-79+wave(.35))
  g.fillStyle=theme?'#ffe591':'#fffbea'
  if(theme===0){
    g.rotate(.18)
    for(let i=0;i<2;i++){
      g.beginPath();g.moveTo(-12+i*10,-10);g.lineTo(-4+i*10,0);g.lineTo(-12+i*10,10)
      g.lineWidth=4;g.strokeStyle='#fff9dc';g.stroke()
    }
  }else if(theme===1){
    g.translate(2,0)
    g.beginPath();g.moveTo(-12,-9);g.lineTo(-6,-3);g.lineTo(0,-12);g.lineTo(6,-3);g.lineTo(12,-9)
    g.lineTo(9,6);g.lineTo(-9,6);g.closePath();g.fill()
    g.fillRect(-9,8,18,3);ellipse(g,0,0,2.5,2.5,'#294c8f')
  }else{
    g.beginPath()
    for(let i=0;i<16;i++){
      const a=i*tau/16,r=i%2?4:i%4?7:13
      g.lineTo(r*Math.cos(a),r*Math.sin(a))
    }
    g.closePath();g.fill()
    ellipse(g,0,0,3.8,3.8,theme===1?'#2963b9':'#4cfff5')
  }
  g.restore()
}
