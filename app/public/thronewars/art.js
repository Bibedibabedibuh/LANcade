import {cottages,hasCottage} from './ranks.js'
import {colors,layout,random,terrain} from './world.js'
export let W=704,H=382
export const project=(x,y)=>[W/2+(x-y)*8,30+(x+y)*4]
export function surface(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c
}

// The lobby only needs the cover. The remaining atlases load with the game.
const sheets={},cache=new Map()
function load(key){
  const img=new Image()
  img.src=new URL('./kronland/'+key+'.webp',import.meta.url)
  return img.decode().then(()=>{sheets[key]=img})
}
const cover=load('kronland')
export const preload=()=>Promise.all([cover,...['army','facings','portraits','heroes','ground','citadels','estates','woods'].map(load)])
export async function poster(canvas){
  await cover
  const g=canvas.getContext('2d')
  g.drawImage(sheets.kronland,0,50,1272,655,0,0,canvas.width,canvas.height)
}

// Reuse the original Kronland emblems at native resolution in the live HUD.
const hud={crown:[16,3,61,38],helmet:[1109,0,46,43],pin:[1312,477,32,38],hourglass:[1312,522,32,38],
  gold:[474,1,55,41],wood:[634,0,57,42],stone:[795,0,55,42],food:[949,0,57,42]}
export function emblem(key){
  const [x,y,w,h]=hud[key],c=surface(w,h)
  const g=c.getContext('2d')
  g.drawImage(sheets.kronland,x,y,w,h,0,0,w,h)
  const frame=g.getImageData(0,0,w,h),p=frame.data
  for(let i=0;i<p.length;i+=4){
    p[i+3]=Math.min(255,Math.max(0,(Math.max(p[i],p[i+1])-28)*8))
    if(i/4>=w*(h-2)&&p[i+2]<80)p[i+3]=0
  }
  g.putImageData(frame,0,0)
  return c
}
export const resource=k=>emblem(['gold','wood','stone','food'][k])
const grids={citadels:[3,2],woods:[3,3],estates:[4,3],army:[4,4],portraits:[4,2],heroes:[4,2],facings:[8,20]}

// The source art uses blue cloth and pennants as a team-colour mask.
// Limit recolouring to saturated blues so that steel and masonry stay neutral.
function heraldry(g,side){
  const ink=colors[side].slice(1).match(/../g).map(a=>parseInt(a,16))
  const frame=g.getImageData(0,0,g.canvas.width,g.canvas.height),p=frame.data
  for(let i=0;i<p.length;i+=4){
    const blue=p[i+2],amount=blue-Math.max(p[i],p[i+1])
    if(amount<22||!p[i+3])continue
    const light=blue/210,alpha=Math.min(1,(amount-22)/28)
    for(let k=0;k<3;k++)p[i+k]+=alpha*(light*ink[k]-p[i+k])
  }
  g.putImageData(frame,0,0)
}
// Cut out equipment once at atlas resolution. Keep the same heraldry mask
// as in the unit portraits and the buildings.
export function equipmentTexture(sheet,points,side,angle=0){
  const xs=points.filter((_,i)=>!(i%2)),ys=points.filter((_,i)=>i%2)
  const co=Math.cos(angle),si=Math.sin(angle)
  const u=xs.map((a,i)=>a*co-ys[i]*si),v=ys.map((b,i)=>xs[i]*si+b*co)
  const x=Math.min(...u),y=Math.min(...v)
  const w=Math.max(...u)-x,h=Math.max(...v)-y
  const c=surface(Math.ceil(w*.62),Math.ceil(h*.62))
  const g=c.getContext('2d',{willReadFrequently:!!side})
  g.imageSmoothingQuality='high'
  g.save()
  g.scale(c.width/w,c.height/h)
  g.translate(-x,-y)
  g.rotate(angle)
  if(points.length>4){
    g.beginPath()
    xs.forEach((a,i)=>g.lineTo(a,ys[i]))
    g.closePath()
    g.clip()
  }
  g.drawImage(sheets[sheet],0,0)
  g.restore()
  if(side)heraldry(g,side)
  return c
}
function sprite(sheet,k,side=0){
  const key=sheet+'/'+k+'/'+side
  if(cache.has(key))return cache.get(key)
  const src=sheets[sheet],[cols,rows]=grids[sheet]
  const w=src.width/cols,h=src.height/rows
  const size=sheet==='facings'?128:sheet==='army'?120:sheet==='woods'?176:sheet==='citadels'?512:sheet==='estates'?320:188
  const c=surface(size,size),g=c.getContext('2d',{willReadFrequently:side!==0})
  g.imageSmoothingQuality='high'
  g.drawImage(src,k%cols*w,Math.floor(k/cols)*h,w,h,0,0,size,size)
  if(side)heraldry(g,side)
  cache.set(key,c)
  return c
}
function copy(frame){
  const c=surface(frame.width,frame.height)
  c.getContext('2d').drawImage(frame,0,0)
  return c
}
export const portrait=(side,k,hero=false)=>copy(sprite(hero?'heroes':'portraits',k,side))
export const fortress=(side,fallen=false,level=4)=>copy(sprite('citadels',fallen?5:level,side))
export const building=(side,k)=>copy(sprite('estates',({6:5,7:6,8:7,9:4,10:9,11:8})[k],side))
export const soldier=(side,k)=>sprite('army',k,side)
// Columns start at east and turn clockwise. A separate painted view exists
// for each direction, including the three views from behind.
export const facingSprite=(row,direction,side)=>sprite('facings',row*8+direction,side)
export function champion(side,k){
  if(k!==8)return sprite('army',8+k,side)
  if(cache.has('golem'))return cache.get('golem')
  const golem=surface(120,120),g=golem.getContext('2d')
  for(const [x,y,w,h] of [[15,68,43,48],[58,68,43,48],[20,12,80,74],[0,30,36,55],[82,30,36,55],[34,0,49,44]]){
    g.drawImage(sprite('woods',8),x,y,w,h)
  }
  g.fillStyle='#ffae44';g.shadowColor='#f82';g.shadowBlur=6
  for(const x of [46,63])g.fillRect(x,25,9,5)
  cache.set('golem',golem)
  return golem
}
export const estateSprite=(k,side=0)=>sprite('estates',k,side)
export const keep=(side,level,dead)=>sprite('citadels',dead?5:level,side)
export function shadow(g,x,y,w,h){
  g.fillStyle='#1929115e';g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill()
}
export function flag(g,x,y,side,t){
  if(side<0)return
  const wave=Math.sin(t*.004+x)*1.1
  g.fillStyle='#362119';g.fillRect(x-1,y-18,1.8,19)
  g.fillStyle='#ffdc7f';g.fillRect(x-1.3,y-20,2.4,2.4)
  g.fillStyle=colors[side];g.strokeStyle='#201c27';g.lineWidth=.6
  g.beginPath();g.moveTo(x,y-18);g.lineTo(x+12,y-18+wave)
  g.lineTo(x+9,y-14+wave);g.lineTo(x+12,y-10+wave);g.lineTo(x,y-10);g.closePath();g.fill();g.stroke()
}
function diamond(g,x,y,r){
  g.moveTo(x-r,y);g.lineTo(x,y-r*.5);g.lineTo(x+r,y);g.lineTo(x,y+r*.5);g.closePath()
}

// One low-resolution strategic map. High-resolution scenery is generated
// on demand for the camera, including the newly explored strips.
export function landscape(seed,count,patch){
  const {n}=patch??layout(seed,count)
  W=n*16+48;H=n*8+54
  const c=patch?.canvas??surface(W,H),g=c.getContext('2d')
  c.ground=patch?.tiles??terrain(seed,count)
  c.chunks??=new Map()
  c.villages??=[]
  for(const [a,b] of patch?.starts??layout(seed,count).starts){
    const [x,y]=project(a,b)
    c.villages.push([x,y])
    for(const [key,chunk] of c.chunks){
      if(x>=chunk.x-150&&x<=chunk.x+406&&y>=chunk.y-130&&y<=chunk.y+322)c.chunks.delete(key)
    }
  }
  const palette=['#a5c350','#276638','#969273','#259ac1','#dac391']
  if(!patch){
    // A 12-castle preview has over 70,000 tiles. Project one pixel per tile
    // in a single draw instead of tessellating thousands of overlapping paths.
    const map=surface(n,n),ctx=map.getContext('2d')
    for(let i=0;i<n*n;i++){
      ctx.fillStyle=palette[c.ground[i]]
      ctx.fillRect(i%n,Math.floor(i/n),1,1)
    }
    g.save()
    g.setTransform(8,4,-8,4,W/2,30)
    g.imageSmoothingEnabled=false
    g.drawImage(map,-.5,-.5)
    g.restore()
  }else{
    // In exploration mode draw only the newly revealed tiles.
    const regions=palette.map(()=>new Path2D())
    for(const i of patch.changed){
      const [x,y]=project(i%n,Math.floor(i/n))
      diamond(regions[c.ground[i]],x,y,8.7)
      for(const [key,chunk] of c.chunks){
        if(x>=chunk.x-45&&x<=chunk.x+301&&y>=chunk.y-45&&y<=chunk.y+237)c.chunks.delete(key)
      }
    }
    regions.forEach((path,k)=>{g.fillStyle=palette[k];g.fill(path)})
  }
  // Paint tiny silhouettes once, directly onto the overview and minimap.
  for(let j=0;j<(patch?patch.changed.length:n*n);j++){
    const i=patch?patch.changed[j]:j,k=c.ground[i]
    const [x,y]=project(i%n,Math.floor(i/n)),rnd=random(Math.imul(i+7,7517))
    if(k===1||k===2){
      if(rnd()<.42)continue
      const size=(k===1?14:19)+rnd()*6
      g.drawImage(sprite('woods',k===1?(rnd()<.7?1:0):7),x-size/2+rnd()*6-3,y-size*.72,size,size)
    }else{
      g.fillStyle=k===3?'#98efff99':k===4?'#856431':'#748f2d'
      g.fillRect(x-4+rnd()*6,y-2+rnd()*4,2.4,1.3)
    }
  }
  // Bridge centres are identifiable from revealed tiles alone.
  const mid=(n-1)/2
  c.crossings=[]
  for(let a=1;a<n-1;a++){
    for(const vertical of [false,true]){
      const index=(u,v)=>vertical?u*n+v:v*n+u
      const tile=(u,v)=>c.ground[index(u,v)]
      if(tile(a,mid)!==4||tile(a-1,mid)!==4||tile(a+1,mid)!==4)continue
      if(tile(a-2,mid)!==3&&tile(a+2,mid)!==3)continue
      let d=0
      while(tile(a,mid+d+1)===4&&tile(a,mid-d-1)===4)d++
      if(d)c.crossings.push([...project(...(vertical?[mid,a]:[a,mid])),vertical,d])
    }
  }
  return c
}

const terrainChunk=(land,cx,cy)=>{
  const key=cx+','+cy
  if(land.chunks.has(key))return land.chunks.get(key)
  const x=cx*256,y=cy*192,canvas=surface(768,576),g=canvas.getContext('2d')
  const tiles=land.ground,n=Math.sqrt(tiles.length)
  g.setTransform(3,0,0,3,-x*3,-y*3)
  const boundary=new Path2D()
  diamond(boundary,W/2,H/2-1,8*n)

  const grass=g.createPattern(sheets.ground,'repeat')
  grass.setTransform(new DOMMatrix().scale(.185))
  g.fillStyle=grass;g.fillRect(x,y,256,192)
  // A shaded tree line marks the limit of playable land.
  g.save()
  const outside=new Path2D(boundary)
  outside.rect(x,y,256,192)
  g.clip(outside,'evenodd')
  for(let row=Math.floor((y-48)/11);row*11<y+192;row++)for(let col=cx*16-4;col<cx*16+16;col++){
    const fringe=random(Math.imul(997+col+row*1024,7517))
    const size=25+fringe()*21
    g.drawImage(sprite('woods',fringe()<.6?3:0),col*16+fringe()*12,row*11,size,size)
  }
  g.fillStyle='#0a243688';g.fillRect(x,y,256,192)
  g.restore()
  // Traverse isometric rows back to front. Stable cell seeds make seams,
  // discovery and camera position independent of the order tiles are drawn.
  let waterEmpty=true
  const things=[],props=[],water=new Path2D(),bridges=[],edges=[]
  for(let row=Math.max(0,Math.floor((y-80)/4));row<Math.min(n*2-1,(y+232)/4);row++){
    const first=Math.max(0,row-n+1,Math.floor((x-W/2-56+8*row)/16))
    for(let a=first;a<=Math.min(row,n-1,(x+312-W/2+8*row)/16);a++){
      const b=row-a,i=a+b*n,t=tiles[i]
      if(t===255)continue
      const rnd=random(Math.imul(i+135,1597334677)),[px,py]=project(a,b)
      if(t===3||t===4){
        waterEmpty=false
        diamond(water,px,py,9.3)
        if(t===4)bridges.push([px,py])
        for(const [j,dx,dy] of [[i-n,8,-4],[i+n,-8,4],[i-1,-8,-4],[i+1,8,4]]){
          if(tiles[j]<3)edges.push([px,py,dx,dy,i])
        }
        continue
      }
      if(land.villages.some(([a,b])=>((px-a)/105)**2+((py-b)/78)**2<1))continue
      const r=rnd()
      if(t===1&&r<.33||t===2&&r<.28){
        if(land.outposts?.some(([a,b])=>((px-a)/86)**2+((py-b+6)/46)**2<1))continue
        const id=t===1?(rnd()<.48?1:Math.floor(rnd()*4)):6+Math.floor(rnd()*3)
        const size=(id===8?11:t===1?22:21)+rnd()*13
        // A tree can extend into three neighbouring chunks. Only its root
        // owns the sprite, so the depth pass can draw it once in full.
        const a=px+rnd()*5-2.5,b=py+5
        if(a>=x&&a<x+256&&b>=y&&b<y+192)props.push([id,a,b,size,i])
      }else if(r>.953){
        things.push([rnd()<.43?4:5,px,py,5+rnd()*5])
      }
    }
  }
  if(!waterEmpty){
    g.save();g.clip(water)
    const blue=g.createLinearGradient(x,y,x+170,y+192)
    blue.addColorStop(0,'#0e719f');blue.addColorStop(.4,'#075892');blue.addColorStop(1,'#0e719f')
    g.fillStyle=blue;g.fillRect(x,y,256,192)
    const rnd=random(251+cx*29+cy*73)
    for(let j=0;j<6000;j++){
      g.fillStyle=j%17?(j%3?'#5ad6ef62':'#00276155'):'#ecffff'
      g.fillRect(x+256*rnd(),y+192*rnd(),rnd()*2+.2,.35+rnd()*.38)
    }
    g.restore()
    for(const [px,py,dx,dy,index] of edges){
      const noise=random(index*47+dx+dy)
      for(let j=0;j<10;j++){
        const along=j/10,across=1+noise()*.35-.2
        const a=px+dx*along*across,b=py+dy*(1-along)*across
        g.fillStyle='#70ddcd32';g.fillRect(a-dx*.33-3,b-dy*.45-2,5,4)
        g.fillStyle='#def7f9bc';g.fillRect(a-dx*.27-1,b-dy*.3,noise()*2,.45)
        g.fillStyle=j%3?'#736957':'#9a925d';g.fillRect(a-1.6,b-1,3.3,1.9)
        g.fillStyle='#cfbf87';g.fillRect(a-1.3,b-1.3,2,.75)
        if(noise()<.27){
          const size=4+noise()*7
          things.push([noise()<.61?8:4,a+dx*.16,b+dy*.2+1,size])
        }
      }
    }
    // A small causeway stays visible before a bridge has been fully scouted.
    for(const [a,b] of bridges){
      if(land.crossings.some(([x,y,,d])=>Math.abs(a-x)<(d+2)*8&&Math.abs(b-y)<(d+2)*4))continue
      g.beginPath();diamond(g,a,b,9.1);g.fillStyle='#c9b58e';g.fill()
      g.strokeStyle='#6b664f';g.lineWidth=.42;g.stroke()
    }
  }
  for(const [id,x,y,w] of things){
    shadow(g,x-w*.07,y-w*.08,w*.34,w*.12)
    g.drawImage(sprite('woods',id),x-w*.5,y-w,w,w)
  }
  const chunk={x,y,canvas,props}
  if(land.chunks.size>=32)land.chunks.delete(land.chunks.keys().next().value)
  land.chunks.set(key,chunk)
  return chunk
}

export function paintLand(g,view,layer){
  const {land,x,y,w,h,z}=view
  if(view.overview||z<.83||w*h/(z*z)>650000){g.drawImage(land,0,0);return}
  const rx=w/(2*z),ry=h/(2*z)
  const props=[]
  for(let cy=Math.floor((y-ry)/192);cy<=(y+ry+36)/192;cy++){
    for(let cx=Math.floor((x-rx-18)/256);cx<=(x+rx+18)/256;cx++){
      const chunk=terrainChunk(land,cx,cy)
      g.drawImage(chunk.canvas,chunk.x,chunk.y,256+.65/z,192+.65/z)
      for(const tree of chunk.props){
        if(Math.abs(tree[1]-x)<=rx+18&&Math.abs(tree[2]-y)<=ry+36)props.push(tree)
      }
    }
  }
  for(const [id,a,b,size,i] of props){
    shadow(g,a-size*.07,b-size*.08,size*.34,size*.12)
    const paint=()=>g.drawImage(sprite('woods',id),a-size*.5,b-size,size,size)
    if(view.fog?.image.data[4*i+3])paint()
    else layer(b-size*.08,actors=>{
      // Fade just the foreground canopy when it would hide a soldier.
      const cover=actors.some(p=>!p.hero?.flying&&p.y<b-size*.08&&p.y>b-size&&Math.abs(p.x-a)<size*.42+p.w*.25)
      if(cover)g.globalAlpha=.43
      paint()
      if(cover)g.globalAlpha=1
    })
  }
  for(const [a,b,vertical,d] of land.crossings){
    const size=53+15*d
    if(Math.abs(x-a)>rx+size||Math.abs(y-b)>ry+size)continue
    g.save()
    g.translate(a,b-4)
    if(vertical)g.scale(-1,1)
    g.drawImage(estateSprite(11),-size*.5,-size*.36,size,size*.72)
    g.restore()
  }
}

// Decorative roads, village houses and the garrison are confined to the
// courtyard. Marching and fighting units always use their simulation positions.
function lane(g,rnd,points){
  g.lineJoin=g.lineCap='round'
  g.beginPath()
  for(const [x,y] of points)g.lineTo(x,y)
  for(const [width,colour] of [[12,'#b99f5b77'],[9,'#d1ae6e'],[7,'#e2c188']]){
    g.lineWidth=width;g.strokeStyle=colour;g.stroke()
  }
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],[a,b]=points[i]
    for(let n=0;n<Math.hypot(a-x,b-y)*4;n++){
      const t=rnd()
      g.fillStyle=['#7b591d55','#ffefd7aa','#ffe4b799'][n%3]
      g.fillRect(x+t*(a-x)+rnd()*6-3,y+t*(b-y)+rnd()*7-3.5,1.8*rnd()+.4,.85)
    }
  }
}
let village
export function courtyard(g,x,y,side,fort,ms,layer){
  if(!village){
    village=surface(880,648)
    const v=village.getContext('2d'),rnd=random(33)
    v.setTransform(3,0,0,3,436,330)
    lane(v,rnd,[[-30,8],[-15,16],[11,12],[26,8],[54,8],[80,2],[96,-7],[111,-24],[131,-37]])
    lane(v,rnd,[[12,12],[6,22],[9,32],[29,46],[39,57],[34,71],[16,80],[2,98]])
    lane(v,rnd,[[81,2],[64,-14],[56,-29],[42,-50],[10,-65],[-4,-78]])
    for(const [x,y,w] of [[-111,-4,30],[-89,10,20],[-61,19,15],[-44,24,11],[86,21,19],[91,35,12],[-52,67,23],[-20,41,9],[31,-19,10],[58,-52,17],[83,59,12]]){
      const k=w>20?0:rnd()<.6?4:5
      v.drawImage(sprite('woods',k),x-w/2,y-w,w,w)
    }
    v.globalCompositeOperation='destination-in'
    v.scale(1,.75)
    const mask=v.createRadialGradient(0,0,96,0,0,140)
    mask.addColorStop(0,'#000');mask.addColorStop(1,'#0000')
    v.fillStyle=mask;v.fillRect(-145,-144,294,290)
  }
  g.drawImage(village,x-436/3,y-110,880/3,216)
  for(const [i,[a,b,width,k]] of cottages.entries()){
    if(!hasCottage(fort,i))continue
    const built=i===1&&fort?.facilities?.[6]||i===2&&fort?.facilities?.[11]
    shadow(g,x+a,y+b-7,width*.4,width*.1)
    layer(y+b-7,()=>g.drawImage(sprite('estates',built?k:4,side),x+a-width/2,y+b-width,width,width))
  }
  const size=150+3*(fort?.level||0)
  shadow(g,x-47,y-6,size*.33,size*.095)
  layer(y+3,()=>g.drawImage(keep(side,fort?.level??0,false),x-47-size/2,y+22-size,size,size))
  // Soft chimney smoke rising from the farm.
  for(let i=0;i<5;i++){
    const t=(ms/2400+i/5)%1
    g.fillStyle='rgba(240,240,219,'+(.38*(1-t))+')'
    g.beginPath();g.arc(x+10+5*t+Math.sin(t*7),y+32-17*t,1+t*2,0,7);g.fill()
  }
}
