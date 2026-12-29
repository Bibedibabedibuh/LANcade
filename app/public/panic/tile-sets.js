import {palettes,random,scaledArt,sprites,miniSprite} from './art.js'

// Each strip contains only the seven selected frames at native resolution.
// The IDs are the simulation's colour IDs, including shock (7) and orange (9).
async function loadStrip(name){
  const image=new Image()
  image.src=new URL(name,import.meta.url).href
  try{await image.decode();return image}
  catch{console.warn('Panel Panic: missing tile strip',name);return null}
}
const [keen,items,world]=await Promise.all(['keen4.png','items.png','world.png'].map(loadStrip))
const ids=[1,2,3,4,5,7,9]
const patches=[[47,38],[25,32],[23,22],[80,72],[29,31],[64,24],[23,23]]
const treasures=[[14,13],[13,14],[14,16],[8,14],[14,15],[16,16],[32,24]]

function gradient(g,top,bottom,...colors){
  const fill=g.createLinearGradient(0,top,0,bottom)
  colors.forEach((c,i)=>fill.addColorStop(i/(colors.length-1),c))
  return fill
}
function box(g,x,y,w,h,r,fill){
  g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=fill;g.fill()
}
function shape(g,path,fill){
  g.fillStyle=fill;g.fill(new Path2D(path))
}
// Draw a contrasting cut edge from the sprite's alpha mask, without changing
// the source colours. Only baked once per character, never in the game loop.
function emblem(g,sheet,step,index,size,span,cy,edge){
  const [w,h]=size,scale=span/Math.max(w,h)
  const image=document.createElement('canvas')
  image.width=w;image.height=h
  const ink=image.getContext('2d')
  ink.drawImage(sheet,index*step,0,w,h,0,0,w,h)
  ink.globalCompositeOperation='source-in'
  ink.fillStyle=edge;ink.fillRect(0,0,w,h)
  const x=50-w*scale/2,y=cy-h*scale/2
  g.save()
  g.imageSmoothingEnabled=false
  for(let i=0;i<12;i++){
    const t=i*Math.PI/6
    g.drawImage(image,x+Math.cos(t)*3,y+Math.sin(t)*3,w*scale,h*scale)
  }
  g.drawImage(sheet,index*step,0,w,h,x,y,w*scale,h*scale)
  g.restore()
}

function patch(g,id,index){
  const [light,mid,dark,base]=palettes[id]
  box(g,1,1,98,98,23,base)
  box(g,2,2,96,92,22,gradient(g,2,94,light,mid,dark))
  box(g,5,6,90,84,20,gradient(g,6,90,mid,mid,dark))
  const rand=random(72+id)
  g.save()
  g.clip()
  for(let i=0;i<1150;i++){
    g.fillStyle=i%2?'#ffffff23':'#1309201c'
    g.fillRect(rand()*100,rand()*100,1+rand()*2,.7)
  }
  g.restore()
  g.lineCap='round'
  g.setLineDash([4.3,4.7])
  for(const [dy,width,color] of [[1.5,2.7,'#25063770'],[0,2,'#fff5cd']]){
    g.beginPath();g.roundRect(8,8+dy,84,80,16)
    g.strokeStyle=color;g.lineWidth=width;g.stroke()
  }
  g.setLineDash([])
  if(id===7){
    emblem(g,keen,80,index,patches[index],65,34,'#fff')
    shape(g,'M47 44H65L53 56H65L36 82L44 62H33Z','#ffde3d')
  }else emblem(g,keen,80,index,patches[index],62,48,'#fff6dc')
}

// Original cartridge labels. The same readable silhouettes survive when
// the shell and lettering are reduced to a handful of pixels.
const labels={
  1:['.###...###.','##++#.#++##','#+@++#++++#','#+@+++++++#','#+++++++++#','.#+++++++#.','..#+++++#..','...#+++#...','....#+#....','.....#.....'],
  2:['.....#.....','....#+#....','....#+#....','...#+@+#...','...#+++#...','..##++!##..','.#++#+#++#.','#+#######1#','#..#...#..#','...!...!...'],
  3:['.....#.....','....#+#....','....#+#....','####+++####','#+@+++++++#','.##+++++##.','..#+++++#..','..#++#++#..','.#++#.#+1#.','.#1#...#1#.','..#.....#..'],
  4:['.....#.....','....#+#....','...#+@+#...','..#++@++#..','...#+++#...','..#++@++#..','.#+++@+++#.','..#++@++#..','.#++@++++#.','#####1#####','....#!#....'],
  5:['..#.....#..','...#...#...','..#######..','.#++@@@++#.','#+++++++++#','#+##+++##+#','#+++++++++#','.#++###++#.','#.#.....#.#','..##...##..'],
  7:['.....######','....#++++#.','...#++++#..','..#++++#...','.#++++####.','####++++#..','...#+++#...','..#+++#....','..#++#.....','.#++#......','.#1#.......'],
  9:['.....#.....','....#+#....','....#++#...','..#.#++#...','.#1#++++#..','.#+++++++#.','#++++!+++#.','#+++!!+++#.','.#++!!++#..','..#++++#...','...####....']
}
function cartridge(g,id){
  const [light,mid,dark,base]=palettes[id]
  shape(g,'M4 1H78L86 9H98V97L96 99H4L2 97V3Z',base)
  shape(g,'M5 3H77L85 11H95V94H5Z',gradient(g,3,94,light,mid,dark,mid))
  for(const x of [5,82])for(let y=12;y<=19;y+=3){
    g.fillStyle=base;g.fillRect(x,y,13,1.3)
    g.fillStyle=light;g.fillRect(x,y+1.3,13,1)
  }
  box(g,18,6,64,15,8,gradient(g,6,21,base,mid,light))
  g.font='900 10px sans-serif';g.textAlign='center'
  g.fillStyle=base;g.fillText('LANCADE',50,17)
  g.fillStyle='#fffd';g.fillText('LANCADE',50,16)
  box(g,10,23,80,64,5,base)
  box(g,12,25,76,60,4,gradient(g,25,85,dark,mid,light))
  g.save();g.clip()
  g.strokeStyle='#ffffff38';g.lineWidth=4
  for(let i=0;i<16;i++){
    const t=i*Math.PI/8
    g.beginPath();g.moveTo(50,55);g.lineTo(50+60*Math.cos(t),55+60*Math.sin(t));g.stroke()
  }
  const label=labels[id]
  const paint={'#':'#14132b','+':id===7?'#ffeb4b':'#fff9df','1':light,'@':mid,'!':'#ffb73a'}
  for(const [y,row] of label.entries())for(let x=0;x<row.length;x++){
    if(row[x]==='.')continue
    g.fillStyle=paint[row[x]]
    g.fillRect(22.5+x*5,55+(y-label.length/2)*5,5.1,5.1)
  }
  g.restore()
  shape(g,'M42 89H58L50 95Z',base)
  g.fillStyle='#fff7';g.fillRect(5,94,90,1)
}

function treasure(g,id,index){
  const [light,mid,dark,base]=palettes[id]
  box(g,1,1,98,98,11,base)
  box(g,3,3,94,92,10,gradient(g,3,93,light,mid,dark))
  box(g,9,9,82,80,7,base)
  box(g,11,12,78,75,6,gradient(g,12,87,dark,mid,mid,dark))
  for(let i=0;i<4;i++){
    g.save();g.translate(50,49);g.rotate(i*Math.PI/2);g.translate(-50,-49)
    shape(g,'M4 25V5H24L19 10H11V20Z','#ffdb79')
    box(g,6,7,5,5,1,'#fff9cd')
    g.restore()
  }
  emblem(g,items,32,index,treasures[index],id===9?69:60,49,id===7?'#fff5b9':'#24142e')
}

// Reinterpret the six motifs from tiles_pokemon on glossy inset panels.
// The second blue motif occupies Panic's orange slot. Shock remains neutral.
const leagueMarks={
  1:'M48 13Q52 32 33 43L30 31C5 73 42 85 51 84C86 84 90 47 67 34L67 45Q64 25 48 13Z',
  2:'M50 12C46 28 22 45 22 58A28 26 0 0 0 78 58C78 44 54 28 50 12Z',
  3:'M77 34A33 33 0 1 0 77 68A26 26 0 1 1 77 34Z M80 51A14 14 0 1 0 52 51A14 14 0 1 0 80 51',
  4:'M30 74C5 50 36 28 69 14C69 23 85 42 76 60Q67 80 40 77L35 86L27 83Z',
  5:'M48 35C25 1 0 43 27 63L48 82Z M52 35C75 1 100 43 73 63L52 82Z',
  7:'M49 15H75L55 42H76L31 85L43 54H24Z',
  9:'M50 15L86 49L50 83L14 49Z'
}
function league(g,id){
  const [light,mid,dark,base]=palettes[id]
  box(g,1,1,98,98,16,'#08051b')
  box(g,4,4,92,92,13,gradient(g,4,96,light,mid,base,dark))
  box(g,9,10,82,80,10,gradient(g,10,90,base,dark,base))
  shape(g,'M9 33V17Q9 9 18 9H49L24 13Q14 14 9 33','#fffc')
  const path=new Path2D(leagueMarks[id])
  g.lineJoin='round';g.lineWidth=5;g.strokeStyle=base;g.stroke(path)
  g.fillStyle=id===7?'#ffe445':gradient(g,22,82,'#fff',light,mid,light)
  g.fill(path)
  if(id===1)shape(g,'M50 43C47 56 26 62 44 78Q62 87 66 66L59 69Q61 56 50 43','#ffe674')
  if(id===2)shape(g,'M37 45Q22 63 42 70Q50 68 42 63Q35 59 37 45','#fffe')
  if(id===4)shape(g,'M29 79L42 58L39 42L47 53L64 27L55 49L68 45L51 56L47 64L61 62L42 70L37 79Z',base)
  if(id===9)shape(g,'M20 49L45 44L50 21L55 44L80 49L55 54L50 77L45 54Z','#fffce5')
}

// Native frames from the project's Jump Prix sheets, in colour-ID order.
// Mushroom, P-switch, coin, shell, key, star (shock) and cape feather.
const worldFrames=[[16,16],[16,16],[10,16],[32,32],[16,16],[32,32],[16,16]]
function worldBlock(g,id,index){
  const [light,mid,dark,base]=palettes[id]
  const ink='#170f28'
  shape(g,'M7 1H93V5H99V95H93V99H7V95H1V5H7Z',ink)
  box(g,5,5,90,90,0,base)
  shape(g,'M5 5H95L85 15H15V85L5 95Z',light)
  box(g,9,9,82,82,0,dark)
  box(g,10,10,80,76,0,mid)
  shape(g,'M10 10H90V18L10 73Z','#ffffff21')
  for(const x of [13,81])for(const y of [13,77]){
    box(g,x,y+2,6,6,0,light)
    box(g,x,y,6,6,0,base)
  }
  if(id===7){
    box(g,11,11,78,74,0,base)
    for(const [x,y] of [[22,24],[79,19],[70,72],[19,65]]){
      box(g,x-2,y-8,4,16,0,'#fff')
      box(g,x-6,y-2,12,4,0,'#fff')
    }
  }
  emblem(g,world,32,index,worldFrames[index],64,48,id===7?'#fff5b9':ink)
}

const designs=[null,patch,cartridge,treasure,league,worldBlock]
const cached=new Map()
export function tileArt(id,style,px,mini=false){
  const index=ids.indexOf(id)
  if(!designs[style]||index<0||style===1&&!keen||style===3&&!items||style===5&&!world)
    return scaledArt(mini?miniSprite(id):sprites[id],px)
  const key=style*10+id
  let canvas=cached.get(key)
  if(!canvas){
    canvas=document.createElement('canvas')
    canvas.width=canvas.height=256
    const g=canvas.getContext('2d')
    g.scale(2.56,2.56)
    designs[style](g,id,index)
    cached.set(key,canvas)
  }
  return scaledArt(canvas,px)
}
