import {W,H} from './courses.js'
import {structures,quay,moorings} from './obstacles.js'

// One static relief at a time, independent of the animation and camera.
let cached,layer
function path(points){
  const p=new Path2D()
  p.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2)p.lineTo(points[i],points[i+1])
  p.closePath()
  return p
}
const palettes=[
  ['#acbe62','#739d55','#95482e','#dc7443','#ffda86'],
  ['#b2c974','#56966d','#573e34','#ac593a','#ffd688'],
  ['#abc968','#599d62','#8b4930','#d98941','#ffedac']
]
export function green(c){
  if(c===cached)return layer
  layer??=document.createElement('canvas')
  layer.width=W;layer.height=H
  const g=layer.getContext('2d')
  g.lineJoin=g.lineCap='round'
  let seed=217
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function gradient(x,y,u,v,...colors){
    const fill=g.createLinearGradient(x,y,u,v)
    colors.forEach((color,i)=>fill.addColorStop(i/(colors.length-1),color))
    return fill
  }
  function paint(p,color){
    g.fillStyle=color;g.fill(p,'evenodd')
  }
  function stroke(p,color,w,dy=0){
    g.save();g.translate(0,dy);g.lineWidth=w;g.strokeStyle=color;g.stroke(p);g.restore()
  }
  function grain(x,y,w,h,n){
    for(let i=0;i<n;i++){
      const a=x+rand()*w,b=y+rand()*h
      g.fillStyle=rand()<.48?'#42412525':'#fffaaf45'
      g.fillRect(a,b,1+rand()*4,rand()*2)
    }
  }
  const [light,dark,wood,red,gold]=c.channels?['#aaca67','#438757','#794029','#c78141','#ffdc99']:palettes[c.theme]
  const paper='#fff0c7',ink='#442b28'
  const outline=path(c.edges[0])
  if(c.channels){
    outline.addPath(path(c.edges[1]))
    moorings(g)
  }
  if(c.lagoon)outline.addPath(path(c.edges[c.lagoon]))
  g.save()
  g.shadowColor='#182839a0';g.shadowBlur=19;g.shadowOffsetX=6;g.shadowOffsetY=16
  stroke(outline,'#47342e',50,22)
  g.restore()
  for(const [dy,w,color] of [[22,49,'#543625'],[20,47,'#d58f52'],[15,46,'#ab5735'],[13,47,'#efba72'],[10,46,'#794028'],[7,45,gold],[4,43,paper],[0,40,ink],[0,36,red],[0,31,gold],[0,27,wood],[0,25,red],[0,18,wood]]){
    stroke(outline,color,w,dy)
  }
  g.lineCap='butt'
  g.setLineDash([2,59]);stroke(outline,'#703718a8',37);g.setLineDash([])
  // Cut away the raised rail at each exposed edge before laying down felt.
  g.save()
  g.globalCompositeOperation='destination-out'
  for(const [x,y,u,v] of c.water){
    const edge=new Path2D()
    edge.moveTo(x,y);edge.lineTo(u,v)
    stroke(edge,'black',98)
  }
  if(c.pool)paint(path(c.pool),'black')
  g.restore()
  g.lineCap='round'
  paint(outline,gradient(0,257,93,731,light,dark))
  g.save()
  g.clip(outline,'evenodd')
  for(let i=-500;i<1800;i+=162)paint(path([i,200,i+81,200,i+360,807,i+279,807]),'#ffffcd10')
  grain(30,40,1610,850,34000)
  for(const {x,y,w,h,surface,ax,ay} of c.zones){
    g.save()
    g.beginPath();g.rect(x,y,w,h);g.clip()
    if(surface==='carpet'){
      g.fillStyle=gradient(x,y,x+w,y+h,'#8e5c54','#673e45')
      g.fillRect(x,y,w,h)
      grain(x,y,w,h,w*h/11)
      for(let i=0;i<100;i++)paint(path([x+10*i,y,x+10*i+2,y,x+10*i+2,y+h,x+10*i,y+h]),'#ffffff0c')
    }else if(surface==='sand'){
      g.fillStyle=gradient(x,y,x+15,y+h,'#b67a46','#ffe196','#efba63')
      g.fillRect(x,y,w,h)
      grain(x,y,w,h,w*h/14)
      for(let j=0;j<w*h/2400;j++){
        const a=x+rand()*w,b=y+rand()*h
        for(let i=0;i<3;i++){
          g.beginPath();g.arc(a,b,9+4*i,.45,2.1)
          g.lineWidth=1.6;g.strokeStyle='#90542d50';g.stroke()
        }
      }
    }else if(surface==='ice'){
      g.fillStyle=gradient(x,y,x+w,y+h,'#73bcce','#d1efeb','#86bac8')
      g.fillRect(x,y,w,h)
      for(let i=0;i<85;i++){
        const a=x-200+rand()*(w+280),b=y+rand()*h
        paint(path([a,b,a+rand()*148,b-119,a+8,b]),'#fffffa41')
      }
      grain(x,y,w,h,w*h/28)
    }else{
      const a=Math.atan2(ay,ax),length=Math.abs(w*Math.cos(a))+Math.abs(h*Math.sin(a))
      g.translate(x+w/2,y+h/2);g.rotate(a)
      g.fillStyle=gradient(-length/2,0,length/2,0,'#fff09c88','#ffffff00','#1a544b6b')
      g.fillRect(-800,-800,1600,1600)
      for(let i=-length/2;i<length/2;i+=23){
        g.fillStyle='#ffefb83c';g.fillRect(i,-800,1.8,1600)
      }
      const cols=Math.max(1,Math.floor(length/155))
      for(let i=0;i<cols;i++){
        g.save();g.translate(length*((i+.5)/cols-.5),0)
        const arrow=path([-21,-4,4,-4,4,-13,22,0,4,13,4,4,-21,4])
        stroke(arrow,'#295347',4);paint(arrow,paper);g.restore()
      }
    }
    g.restore()
  }
  stroke(outline,'#153f3142',28,4)
  stroke(outline,wood,10,1)
  stroke(outline,gold,5)
  g.restore()
  const [tx,ty]=c.tee
  if(c.channels)quay(g,c,outline)
  else{
    g.setLineDash([7,7]);stroke(path([tx-41,ty-44,tx+41,ty-44,tx+41,ty+44,tx-41,ty+44]),paper+'b5',3);g.setLineDash([])
  }
  for(let i=c.channels?2:1;i<c.structureStart;i++){
    if(i===c.lagoon)continue
    const points=c.edges[i],base=path(points)
    g.save()
    g.shadowColor='#26241980';g.shadowOffsetX=7;g.shadowOffsetY=9;g.shadowBlur=9
    paint(base,wood);g.restore()
    stroke(base,ink,4)
    if(points.length>10){
      const x=points[6],y=points[1],r=points[0]-x
      g.save();g.translate(0,-11)
      paint(base,gradient(x-r,y,x+r,y,gold,red,wood));stroke(base,ink,3)
      for(const [size,color] of [[.85,paper],[.70,wood],[.62,gold],[.45,red],[.25,gold]]){
        g.beginPath();g.arc(x,y,r*size,0,Math.PI*2);g.fillStyle=color;g.fill()
      }
      if(c.channels){
        // A tarred bollard, braided hawser and sunlit cast-iron cap.
        g.beginPath();g.arc(x,y,.88*r,0,Math.PI*2)
        g.lineWidth=r*.16;g.strokeStyle='#e2b974';g.stroke()
        g.lineWidth=r*.12;g.setLineDash([1.5,4]);g.strokeStyle='#925026';g.stroke();g.setLineDash([])
        for(const [size,dy,color] of [[.73,0,'#1b2c33'],[.56,-.1,'#774630'],[.64,-.23,'#18272a'],[.58,-.32,'#d79855'],[.56,-.36,'#34444b']]){
          g.beginPath();g.arc(x,y+r*dy,r*size,0,Math.PI*2);g.fillStyle=color;g.fill()
        }
        g.beginPath();g.arc(x,y-.36*r,r*.46,3.35,4.87);g.lineWidth=3;g.strokeStyle='#9eabb0';g.stroke()
      }
      g.restore()
    }else if(points[1]!==points[3]){
      const x=points[2]-9,y=points[1]-19
      const faces=c.theme===1?['#dfdfc5','#a2b3ad','#405966','#6e8283']:[paper,gold,wood,red]
      for(let j=0;j<4;j++)paint(path([...points.slice(j*2,j*2+4),x,y]),faces[j])
      stroke(base,ink,3)
      g.save();g.clip(base);grain(points[0],points[3],points[4]-points[0],points[7]-points[3],1300);g.restore()
    }else{
      const [x,y,u,,,v]=points
      g.save();g.translate(0,-9)
      paint(base,gradient(x,y,u,v,gold,red,wood));stroke(base,ink,3)
      g.clip(base)
      for(let j=y-120;j<v;j+=54)paint(path([x,j,u,j+42,u,j+63,x,j+21]),paper+'e0')
      stroke(base,wood,12);stroke(base,gold,6);grain(x,y,u-x,v-y,480)
      g.restore()
    }
  }
  structures(g,c)
  cached=c
  return layer
}
