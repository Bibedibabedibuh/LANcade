export const colors=['','#ff396c','#02d1ff','#ffbf1d','#37e699','#ae66ff','#8695b6','#ffed68','#ffa243','#ff712f']
export const palettes=[
  [],['#ff9baf','#ff396c','#c70d51','#690e45'],
  ['#8fffff','#02d1ff','#2375ed','#173196'],
  ['#fff882','#ffbf1d','#fb7212','#a73620'],
  ['#cdff94','#37e699','#00a78f','#06606a'],
  ['#ebaeff','#ae66ff','#7333e4','#381482'],
  ['#c7d4ee','#8695b6','#566386','#313656'],
  ['#f5fbff','#637798','#212946','#13152f'],
  ['#fff0bb','#ffa243','#cc551b','#471f33'],
  ['#ffcc96','#ff712f','#e13817','#8b1931']
]
const shapes=[
  '',
  'M50 74C43 66 21 55 21 39C22 23 40 20 50 32C60 20 78 23 79 39C79 55 58 66 50 74Z',
  'M45 21Q50 15 55 21L78 44Q82 48 78 53L55 76Q50 82 45 76L22 53Q18 48 22 44Z',
  'M50 17Q53 17 61 36L81 39Q84 40 68 57L71 77Q70 79 50 69L30 78Q27 78 32 57L18 42Q16 38 39 36Q47 17 50 17Z',
  'M50 17Q69 17 65 34Q82 31 82 48Q82 66 65 63Q69 80 50 80Q31 80 35 63Q18 66 18 48Q18 31 35 34Q31 17 50 17Z',
  'M69 22A30 30 0 1 0 78 65Q52 72 49 48Q47 30 69 22Z',
  'M24 33L33 24L50 40L67 24L76 33L60 49L76 65L67 74L50 58L33 74L24 65L40 49Z',
  'M49 17H76L55 43H76L33 84L43 54H25Z',
  'M22 30H78V70H22Z',
  'M50 17L78 33V65L50 81L22 65V33Z'
]
function sprite(id){
  const c=document.createElement('canvas'),g=c.getContext('2d')
  c.width=c.height=256
  g.scale(2.56,2.56)
  const [light,mid,dark,base]=palettes[id]
  function grad(y,h,...stops){
    const fill=g.createLinearGradient(0,y,0,h)
    stops.forEach((s,i)=>fill.addColorStop(i/(stops.length-1),s))
    return fill
  }
  function rect(x,y,w,h,r,fill){
    g.fillStyle=fill;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()
  }
  // Rounded shell, recessed foot and a curved reflection from the upper left.
  // Bake all lighting once so a swap only moves the finished image.
  rect(0,0,100,100,23,'#100a30')
  rect(2,2,96,96,21,base)
  rect(3,2,94,92,20,grad(2,94,light,mid,base,dark))
  rect(4,3,92,88,19,grad(3,91,'#fff',light,mid,dark,mid))
  const glaze=g.createRadialGradient(33,14,4,43,26,71)
  for(const [t,col] of [[0,light],[.5,mid],[.89,dark],[1,mid]])glaze.addColorStop(t,col)
  rect(6,6,88,82,17,glaze)
  g.fillStyle=grad(5,45,'#ffffffa8','#ffffff09')
  g.fill(new Path2D('M8 41V24Q8 7 26 7H74Q89 7 92 22Q65 15 38 35Q14 52 8 41Z'))
  g.fillStyle='#fffd'
  g.fill(new Path2D('M12 24Q14 9 32 10Q38 11 34 14Q21 15 16 24Q12 28 12 24Z'))
  rect(39,10,7,4,2,'#ffffffb5')
  g.fillStyle='#ffffff75'
  g.fill(new Path2D('M68 84Q85 81 89 69Q90 83 74 85Z'))
  g.lineJoin='round'
  const path=new Path2D(shapes[id])
  g.translate(0,5)
  g.shadowColor='#21043385';g.shadowBlur=8;g.shadowOffsetY=5
  g.fillStyle=base;g.strokeStyle=base;g.lineWidth=5;g.stroke(path);g.fill(path)
  g.shadowColor='transparent';g.shadowBlur=g.shadowOffsetY=0
  g.translate(0,-6);g.strokeStyle=dark;g.lineWidth=4;g.stroke(path)
  g.fillStyle=grad(25,75,'white','#fffef9',light);g.fill(path)
  if(id===7){
    g.fillStyle=grad(17,84,'#ffffea','#ffed49','#ff9326');g.fill(path)
    g.strokeStyle='#ffde55';g.lineWidth=2;g.stroke(path)
  }else if(id<=4||id===9){
    for(const x of [39,56]){
      rect(x-1,42,7,12,4,'#36153c')
      rect(x,43,3,3,2,'#fff')
    }
    g.strokeStyle='#42163c';g.lineWidth=2.8;g.lineCap='round'
    g.beginPath();g.moveTo(46,55);g.quadraticCurveTo(50,id===2?50:62,54,55);g.stroke()
    rect(31,53,7,4,2,'#ff839c');rect(62,53,7,4,2,'#ff839c')
  }else if(id===5){
    g.strokeStyle=base;g.lineWidth=3;g.lineCap='round'
    g.beginPath();g.moveTo(29,48);g.quadraticCurveTo(35,55,41,48);g.stroke()
    rect(35,56,6,4,2,'#ff95a8')
  }else for(const x of [12,81])for(const y of [12,79])rect(x,y,7,7,4,base)
  return c
}
export const sprites=palettes.map((_,i)=>i?sprite(i):null)
// Bilinear sampling of a 256px face at e.g. 60px skips fine contours.
// Halve in exact 2:1 passes, once per level, shared by every board.
const halfSize=new WeakMap()
export function scaledArt(source,px){
  while(source.height>=48&&source.height>px*1.65){
    let level=halfSize.get(source)
    if(!level){
      level=document.createElement('canvas')
      level.width=Math.round(source.width/2);level.height=Math.round(source.height/2)
      level.getContext('2d').drawImage(source,0,0,level.width,level.height)
      halfSize.set(source,level)
    }
    source=level
  }
  return source
}
// At thumbnail size the highlights and faces compete with the silhouettes.
// Share one small sprite per colour across all opponents.
const miniatures=[]
export function miniSprite(id){
  if(miniatures[id])return miniatures[id]
  const c=document.createElement('canvas')
  c.width=c.height=48
  const g=c.getContext('2d')
  g.scale(.48,.48)
  const [,mid,dark,base]=palettes[id]
  g.fillStyle=base;g.beginPath();g.roundRect(0,0,100,100,15);g.fill()
  g.fillStyle=id===7?'#303757':mid
  g.beginPath();g.roundRect(4,4,92,87,12);g.fill()
  const path=new Path2D(shapes[id])
  g.fillStyle=id===7?'#fff653':'#fff'
  g.strokeStyle=dark;g.lineWidth=7;g.lineJoin='round'
  g.stroke(path);g.fill(path)
  miniatures[id]=c
  return c
}
export function sparkle(g,x,y,r,color){
  g.fillStyle=color;g.beginPath()
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,d=i%2?r*.29:r
    g.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d)
  }
  g.closePath();g.fill()
}
export function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
