// Local coordinates, with the longer edge along X. Static parts are baked
// into the course, moving parts reuse the same small painted surface.
const palettes=[
  {edge:'#241c1c',rim:'#9d6242',light:'#ffdea2',face:'#394252',dark:'#1d2332',accent:'#ffc04b'},
  {edge:'#302223',rim:'#91633a',light:'#ffe5a0',face:'#a56038',dark:'#4e281e',accent:'#72afff'},
  {edge:'#19152f',rim:'#5c5484',light:'#e4caff',face:'#4f4a8f',dark:'#231f48',accent:'#80ffea'}
]
const tau=Math.PI*2
function disk(g,x,y,r,fill){
  g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=fill;g.fill()
}
function wash(g,w,h,colors){
  const f=g.createLinearGradient(-w/2,-h/2,w/2,h/2)
  colors.forEach((v,i)=>f.addColorStop(i/(colors.length-1),v))
  return f
}
export function stud(g,x,y,r=4){
  disk(g,x,y+1,r+1.3,'#21152ad9')
  disk(g,x,y,r,'#a67e52')
  disk(g,x-r*.21,y-r*.28,r*.66,'#ffe9b5')
  g.fillStyle='#563836';g.fillRect(x-r*.68,y-.65,r*1.36,1.3)
}
function gem(g,x,y,r,color){
  g.save();g.translate(x,y)
  const cut=new Path2D()
  cut.moveTo(-r,0);cut.lineTo(0,-r);cut.lineTo(r,0);cut.lineTo(0,r);cut.closePath()
  g.fillStyle=color;g.fill(cut)
  g.lineWidth=2;g.strokeStyle='#1f172e';g.stroke(cut)
  g.clip(cut);g.fillStyle='#20194377';g.fillRect(0,-r,r,2*r)
  g.fillStyle='#ffffff77';g.fillRect(-r,-r,r,r)
  g.restore()
}
const panels=new Map()
export function panel(g,w,h,theme,moving=false){
  const key=[w,h,theme,moving].join('/')
  if(!panels.has(key)){
    const tile=document.createElement('canvas')
    tile.width=Math.ceil(w+36);tile.height=Math.ceil(h+36)
    const a=tile.getContext('2d')
    a.translate(tile.width/2,tile.height/2)
    if(w<h)a.rotate(Math.PI/2)
    paint(a,Math.max(w,h),Math.min(w,h),theme,moving)
    panels.set(key,tile)
  }
  const tile=panels.get(key)
  g.drawImage(tile,-tile.width/2,-tile.height/2)
}
function paint(g,w,h,theme,moving){
  const p=palettes[theme],half=h/2
  function box(pad,fill){
    g.beginPath();g.roundRect(pad-w/2,pad-half,w-pad*2,h-pad*2,Math.max(1,6-pad*.6))
    g.fillStyle=fill;g.fill()
  }
  g.shadowColor='#1c1028a6';g.shadowBlur=8;g.shadowOffsetX=3;g.shadowOffsetY=6
  box(0,p.edge);g.shadowColor='transparent'
  box(2,wash(g,0,h,[p.light,p.rim,p.edge,p.rim,p.light,p.rim]))
  box(6,p.edge)
  const warn=moving?'#fb7936':p.accent
  g.save()
  box(8,wash(g,0,h,[p.dark,p.face,p.dark]));g.clip()
  if(!theme){
    for(let i=-w/2-h;i<w/2+h;i+=36){
      g.beginPath();g.moveTo(i-half*.58,-half);g.lineTo(i+half*.58,half)
      g.strokeStyle=warn;g.lineWidth=16;g.stroke()
    }
  }else if(theme===1){
    for(let y=10-half;y<half;y+=15){
      g.fillStyle='#32151b99';g.fillRect(-w/2,y,w,2)
      g.fillStyle='#ffd7a55c';g.fillRect(-w/2,y+2,w,1.5)
    }
    for(let i=-w/2+42;i<w/2-15;i+=62){
      g.fillStyle='#271f2b';g.fillRect(i-8,-half,16,h)
      g.fillStyle=warn;g.fillRect(i-4,-half,8,h)
    }
  }else{
    for(let i=-w/2+25;i<w/2+12;i+=38){
      g.beginPath();g.moveTo(i-19,0);g.lineTo(i,-half+8);g.lineTo(i+19,0);g.lineTo(i,half-8);g.closePath()
      g.strokeStyle='#9685ba';g.lineWidth=3;g.stroke()
      gem(g,i,0,Math.min(11,half-10),warn)
    }
  }
  g.fillStyle=wash(g,0,h,['#31111388','#fffbe530','#160a26a0']);g.fillRect(-w/2,-half,w,h)
  // Brushed grain and small chips along the finish.
  for(let i=0;i<w*h/42;i++){
    const x=(i*93.71)%w-w/2,y=(i*i*31.29)%h-half
    g.fillStyle=i%3?'#1a09282e':'#ffefcc45'
    g.fillRect(x,y,1+i%(theme===1?20:7),1+i%2)
  }
  g.restore()
  for(const s of [-1,1]){
    const x=s*(w/2-10)
    g.fillStyle=p.edge;g.fillRect(x-9,-half,18,h)
    g.fillStyle=wash(g,0,h,[p.light,p.rim,p.edge,p.rim]);g.fillRect(x-7,1-half,14,h-2)
    for(const dir of [-1,1])stud(g,x,dir*(half-8),3.7)
    if(moving)gem(g,x,0,7,'#ffb251')
  }
}
export function bezel(g,r,theme,accent){
  const p=palettes[theme]
  g.save()
  g.shadowColor='#1c1028aa';g.shadowBlur=9;g.shadowOffsetX=3;g.shadowOffsetY=6
  disk(g,0,0,r,p.edge);g.shadowColor='transparent'
  disk(g,0,0,r-2,wash(g,r,r,[p.light,p.rim,p.edge,p.light,p.rim]))
  disk(g,0,0,r-7,p.dark)
  disk(g,0,0,r-9,wash(g,0,r,[p.light,p.face,p.dark]))
  disk(g,0,0,r*.68,p.edge)
  disk(g,0,0,r*.63,accent)
  for(let i=0;i<8;i++){
    g.rotate(tau/8)
    if(theme===2)gem(g,0,r*.81,5,accent)
    else stud(g,0,r*.81,Math.min(3.3,r*.061))
  }
  g.restore()
}
export function boss(g,r,theme,hot=false){
  const p=palettes[theme],color=hot?'#ff8b38':p.accent
  bezel(g,r,theme,color)
  const light=g.createRadialGradient(-r*.21,-r*.29,0,0,0,r*.6)
  ;['#fff8dd',hot?'#ffbe39':theme===2?'#99e3ee':'#a2bbcc',hot?'#ed4a14':p.face,p.edge].forEach((v,i)=>light.addColorStop(i/3,v))
  disk(g,0,0,r*.58,light)
  if(theme===2||hot)gem(g,0,0,r*.38,color)
  else if(theme===1)gem(g,0,0,r*.26,'#fed283')
  g.save();g.rotate(-.53)
  g.beginPath();g.ellipse(0,-r*.33,r*.24,r*.08,0,0,tau)
  g.fillStyle='#fff9ed8c';g.fill();g.restore()
}
