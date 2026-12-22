// Native 46 x 38 command cells. Rasterise polygon edges on the game grid.
const {PNG}=require('pngjs'),fs=require('node:fs')
const root='app/public/castle/art/',atlas=PNG.sync.read(fs.readFileSync(root+'portrait.png'))
const sheet=new PNG({width:230,height:38})
let tile=0
function dot(x,y,c){
 if(x<0||x>=46||y<0||y>=38)return
 sheet.data.writeUInt32BE(parseInt(c+'ff',16),4*(tile*46+x+y*230))
}
function poly(c,...p){
 for(let y=0;y<38;y++)for(let x=0;x<46;x++){
  let hit=false
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
   if((p[i+1]>y)!==(p[j+1]>y)&&x<p[i]+(y-p[i+1])*(p[j]-p[i])/(p[j+1]-p[i+1]))hit=!hit
  }
  if(hit)dot(x,y,c)
 }
}
function rect(c,x,y,w,h){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)dot(i,j,c)}
function coin(x,y){
 for(let i=-5;i<=5;i++)for(let j=-3;j<=3;j++){
  const d=i*i+3*j*j
  if(d<31)dot(x+i,y+j,d>23?'452000':j===2?'9a4700':j===1?'ffa600':j<0&&i<2?'fff69a':'e48a0d')
 }
 rect('ffffe3',x-3,y-1,2,1)
}
for(tile=0;tile<5;tile++)rect('050303',0,0,46,38)
tile=0
// Ash handle, steel collar, chamfered head.
poly('482311',5,33,26,6,32,12,11,37)
poly('955125',6,32,27,6,30,10,9,36)
poly('e0ae61',6,32,26,7,27,8,7,33)
for(let n=0;n<4;n++)poly('54290d',7+2*n,29-2*n,9+2*n,28-2*n,14+2*n,32-2*n,12+2*n,34-2*n)
poly('212331',13,9,22,1,29,2,43,15,42,21,34,28,28,24)
poly('797985',14,8,22,2,28,3,42,15,33,22)
poly('d8d6ca',15,8,21,3,27,3,21,8)
poly('454650',15,9,21,8,34,20,34,26,29,24)
poly('b6b7b2',33,21,42,14,42,19,34,26)
poly('f9f6ec',32,20,41,13,42,15,33,22)
poly('292b2d',19,14,29,5,34,9,23,19)
poly('717885',21,13,30,6,32,8,23,16)
rect('eeeee7',23,12,2,2)
tile=1
// Folded parchment with coastline, trail and red destination cross.
for(let x=3;x<43;x++){
 const d=Math.min(x-3,42-x),top=4+Math.round(Math.abs((x+10)%26-13)*.45)
 for(let y=top;y<top+25;y++){
  const f=(x+10)%26,v=y-top
  const wet=v<6+3*Math.sin(x*.31)+2*Math.cos(x*.94)
  const k=wet?['244752','427b80','80b6af']:['905527','d8a75b','ffe9a1']
  dot(x,y,!d||v===24?'633711':!v||f===0?k[2]:k[f>=13?0:1])
 }
}
for(let i=0;i<19;i+=2)rect('623319',9+i,26-Math.round(i*.44+Math.sin(i*.48)*3),2,2)
for(let i=-4;i<=4;i++)for(const s of [-1,1])rect('a51b0a',30+i,17+s*i,3,2)
tile=2
// Shop awning and lit counter.
rect('452012',6,12,34,21);rect('b97028',8,14,30,16);rect('291914',11,16,24,12)
rect('f7c071',5,27,36,2);rect('74320e',6,29,34,5)
for(let x=9;x<40;x+=5)rect('b56720',x,30,2,4)
for(let n=0;n<7;n++){
 const a=9+n*4,b=2+n*6
 poly(n%2?'ebd594':'c72d1e',a,4,a+4,4,b+6,15,b,15)
 rect(n%2?'fff4c2':'ff7863',b,13,6,2)
 rect(n%2?'aa8544':'781606',b,15,6,3)
 rect(n%2?'7a5727':'430f09',b+1,18,4,1)
}
rect('ffe595',9,3,28,1);rect('349bc8',13,22,5,5);rect('95e5f7',14,21,2,4);coin(29,25)
tile=3
// A timber house with a red gable and stacks of gold.
poly('60341b',4,15,26,14,33,16,33,29,17,34,4,29)
poly('cfac73',6,16,14,8,21,16,21,32,6,28)
poly('956238',22,18,32,14,32,28,22,31)
rect('391e0b',10,20,6,10);rect('ffd562',14,25,1,1)
poly('631415',1,17,12,4,27,2,40,14,22,20,12,9,4,19)
poly('c02e1d',12,5,27,3,38,13,23,17)
for(let j=0;j<4;j++)for(let i=0;i<5;i++)rect('f77844',14+i*3+j*2,5+j*3-Math.floor(i*.7),2,1)
for(let y=31;y>=21;y-=3)coin(35,y)
coin(26,32);coin(39,31)
tile=4
// The original star shower resides in just the upper left of P173.
for(let y=0;y<38;y++)for(let x=0;x<46;x++){
 const k=4*(456+Math.floor(y/2))*atlas.width+4*(230+Math.floor(x*27/46))
 if(atlas.data[k+3])sheet.data.writeUInt32BE(atlas.data.readUInt32BE(k),4*(184+x+y*230))
}
fs.writeFileSync(root+'commands.png',PNG.sync.write(sheet))
