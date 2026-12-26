// Bake small painted pieces once. The same cutouts appear on the board,
// in the weapon rack and in the guide.
const sheet=new Image()
sheet.src='/toyboxtnt/hud.webp'
const cuts={plate:[35,36,273,271],oak:[36,944,267,262],maple:[340,942,270,265],
  teal:[644,943,271,264],bolt:[950,939,266,273]}
export function wood(c,key,x,y,w,h=w){c.drawImage(sheet,...cuts[key],x,y,w,h)}
function sprite(w,h,paint){
  const el=document.createElement('canvas')
  el.width=w;el.height=h
  const c=el.getContext('2d')
  c.imageSmoothingQuality='high'
  paint(c)
  return el
}
const colors={
  red:['#ffaca0','#e9351a','#8e140a'],blue:['#87e7ff','#118acc','#123c76'],
  green:['#ecff94','#82ce17','#307017'],gold:['#fff1ae','#f3ac26','#994506'],
  white:['#fffbea','#ffdb9a','#a25916'],black:['#9cc3c2','#3f5558','#18202b'],
  brown:['#f0ab67','#a95423','#5c2112']
}
function lacquer(c,shape,color,y,h){
  const [light,mid,shade]=colors[color],g=c.createLinearGradient(0,y,0,y+h)
  for(const [t,col] of [[0,mid],[.15,light],[.45,mid],[1,shade]])g.addColorStop(t,col)
  c.lineJoin='round';c.lineWidth=5;c.strokeStyle='#411906';c.stroke(shape)
  c.fillStyle=g;c.fill(shape)
  c.save();c.clip(shape)
  c.globalAlpha=.35;c.globalCompositeOperation='multiply'
  c.drawImage(sheet,367,969,215,208,0,0,160,160)
  c.restore()
  c.lineWidth=1.6;c.strokeStyle=light+'ac';c.stroke(shape)
}
function plank(c,x,y,w,h,r,color){
  const p=new Path2D();p.roundRect(x,y,w,h,r);lacquer(c,p,color,y,h)
}
function ball(c,x,y,r,color){
  const [light,mid,shade]=colors[color],g=c.createRadialGradient(x-r*.32,y-r*.4,0,x,y,r)
  g.addColorStop(0,light);g.addColorStop(.63,mid);g.addColorStop(1,shade)
  c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=g;c.fill()
  c.strokeStyle='#421708';c.lineWidth=2.8;c.stroke()
  c.beginPath();c.ellipse(x-r*.32,y-r*.48,r*.31,r*.14,-.48,0,2*Math.PI);c.fillStyle='#fffae5';c.fill()
}
function carve(c,k){
  if(k===5){
    plank(c,69,20,22,121,10,'gold')
    lacquer(c,new Path2D('M23 77 Q80 169 137 77 L114 52 H46 Z'),'blue',55,70)
    plank(c,18,64,124,27,13,'red')
    plank(c,27,46,106,22,11,'gold')
    ball(c,80,40,17,'red')
    wood(c,'bolt',64,63,32)
    return
  }
  c.save();c.translate(41,81);c.rotate(.29)
  plank(c,-15,-6,32,55,8,'brown')
  plank(c,-18,35,38,12,5,'gold')
  wood(c,'bolt',-9,10,18);c.restore()
  plank(c,48,74,34,26,12,'gold')
  plank(c,55,75,18,16,6,'black')
  if(k===0){
    plank(c,19,53,112,36,12,'green')
    plank(c,103,54,30,31,5,'black');plank(c,124,48,12,42,5,'gold')
    for(let i=0;i<3;i++)ball(c,40+i*21,53,11,'green')
  }else if(k===1){
    plank(c,14,56,85,36,12,'brown')
    for(const y of [41,63]){
      plank(c,51,y,77,21,6,'red');plank(c,122,y-1,24,23,5,'white')
    }
    plank(c,106,39,14,48,5,'gold')
    plank(c,66,79,34,16,5,'gold')
  }else if(k===2){
    plank(c,82,75,25,48,6,'gold')
    for(let y=89;y<120;y+=10)plank(c,85,y,19,5,2,'brown')
    plank(c,16,46,117,43,9,'black')
    plank(c,20,42,54,48,10,'gold')
    for(let x=85;x<119;x+=12)plank(c,x,53,6,26,3,'blue')
    plank(c,126,44,17,48,6,'red')
  }else if(k===3){
    plank(c,19,51,78,40,14,'blue')
    plank(c,64,39,24,63,8,'gold')
    ball(c,108,66,36,'blue')
    ball(c,42,53,13,'blue')
  }else if(k===6){
    plank(c,26,70,26,59,9,'brown')
    plank(c,10,49,86,42,12,'red')
    plank(c,36,39,14,62,4,'gold')
    plank(c,82,57,38,25,5,'black')
    lacquer(c,new Path2D('M113 70 Q112 49 132 41 L128 55 L151 44 Q156 80 132 90 Q119 91 113 70 Z'),'red',41,50)
    ball(c,130,73,11,'gold')
  }else if(k===7){
    plank(c,15,32,127,93,13,'brown')
    plank(c,21,34,13,87,4,'white');plank(c,21,35,102,12,4,'white')
    plank(c,21,109,102,12,4,'white');plank(c,116,37,11,81,4,'white')
    for(let i=0;i<5;i++)plank(c,58,43+i*13,23,13,5,'black')
    lacquer(c,new Path2D('M84 91 L106 54 L119 92 Z'),'gold',54,38)
    ball(c,101,80,4,'brown')
  }else if(k===8){
    plank(c,5,72,49,30,7,'brown');plank(c,48,80,18,37,5,'black')
    plank(c,20,56,107,30,5,'gold')
    plank(c,44,40,52,15,6,'black');plank(c,85,35,14,25,4,'blue')
    lacquer(c,new Path2D('M124 56 L156 71 L124 86 Z'),'white',56,30)
    ball(c,149,71,5,'black')
  }else if(k===9){
    plank(c,26,73,25,54,6,'gold')
    plank(c,11,55,114,42,10,'green')
    plank(c,104,43,22,65,6,'black')
    for(const [x,y,t] of [[48,53,'blue'],[81,53,'red'],[66,31,'gold'],[138,62,'blue'],[135,92,'white']])ball(c,x,y,17,t)
  }else{
    plank(c,15,51,50,37,8,'red')
    lacquer(c,new Path2D('M104 66 L139 37 L145 95 Z'),'gold',37,56)
    plank(c,48,36,77,62,18,'red')
    for(let x=58;x<=98;x+=21)lacquer(c,new Path2D('M'+x+' 93 l12 -51 h10 l-12 51 Z'),'white',42,51)
    plank(c,43,37,13,61,6,'gold')
  }
  wood(c,'bolt',25,58,24)
}
function plate(c,k){
  wood(c,'maple',0,0,160)
  plank(c,6,5,148,147,19,'gold')
  wood(c,'maple',10,7,140)
  c.save();c.translate(80,76);c.rotate(k===5?-.18:-.52)
  c.shadowBlur=6;c.shadowOffsetY=6;c.shadowColor='#461500c4'
  c.drawImage(toys[k],-79,-79,158,158);c.restore()
}
function leaf(c){
  wood(c,'oak',0,0,240,92)
  plank(c,5,4,230,78,10,'gold')
  wood(c,'oak',9,8,222,72)
  plank(c,38,15,170,54,6,'red')
  for(const x of [68,113,158]){
    lacquer(c,new Path2D('M'+x+' 22 h20 l19 20 -19 20 h-20 l19 -20 Z'),'white',22,40)
  }
  plank(c,10,4,39,79,6,'gold')
  plank(c,207,6,22,76,6,'gold')
  wood(c,'bolt',207,32,22)
}
const toys=[],cards=[]
let door,empty
export const woodReady=sheet.decode().then(()=>{
  for(let k=0;k<10;k++){
    toys.push(sprite(160,160,c=>carve(c,k)))
    cards.push(sprite(160,160,c=>plate(c,k)))
  }
  door=sprite(240,92,leaf)
  empty=sprite(160,160,c=>{
    wood(c,'plate',0,0,160)
    c.translate(80,80);c.rotate(Math.PI/4);wood(c,'bolt',-32,-32,64)
  })
})
export function pickup(c,k,x,y,size){
  c.drawImage(cards[k]||empty,x-size/2,y-size/2,size,size)
}
export function icon(k){
  return sprite(112,112,c=>pickup(c,k,56,56,112))
}
export function weapon(c,k){
  if(k===5)c.drawImage(toys[k],-.37,-.37,.74,.74)
  else c.drawImage(toys[k],-.29,-.45,1.08,1.08)
}
export function gate(c,x,y,w,opening){
  c.save();c.translate(x,y)
  c.fillStyle='#240f0999';c.fillRect(-w/2,-.12,w,.24)
  for(const side of [-1,1]){
    c.save();c.translate(side*w/2,0);c.scale(-side,1)
    c.rotate(opening*1.35*side)
    c.drawImage(door,-.17,-.28,w/2+.18,.59)
    wood(c,'bolt',-.17,-.17,.34)
    c.restore()
  }
  c.restore()
}
