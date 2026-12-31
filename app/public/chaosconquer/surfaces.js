import {groundTiles} from './ground-tiles.js'
import {grit} from './grit.js'
import * as T from '../triggerfriends/three.module.min.js'
import {colors} from './rules.js'
import {palettes} from './environment.js'
import {trace,chart,randomStream} from './districts.js'

const tau=Math.PI*2
function surface(width,pixels){
 const canvas=document.createElement('canvas'),c=canvas.getContext('2d')
 canvas.width=canvas.height=pixels
 c.translate(pixels/2,pixels/2);c.scale(pixels/width,pixels/width)
 return c
}
function plane(c,width,height){
 const texture=new T.CanvasTexture(c.canvas)
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
 const geo=new T.PlaneGeometry(width,width);geo.rotateX(-Math.PI/2)
 const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({map:texture,alphaTest:.46}))
 mesh.position.y=height;mesh.receiveShadow=true
 return mesh
}
function patch(c,x,y,w,h,ang,col,rand,sides=10){
 c.fillStyle=col;c.beginPath()
 const cs=Math.cos(ang),sn=Math.sin(ang)
 for(let i=0;i<sides;i++){
  const t=tau*i/sides,k=.72+rand()*.42
  const dx=Math.cos(t)*w*k,dy=Math.sin(t)*h*k
  c.lineTo(x+dx*cs-dy*sn,y+dy*cs+dx*sn)
 }
 c.closePath();c.fill()
}
function shadow(c,x,y,w,h,angle,alpha){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(w,h)
 const shade=c.createRadialGradient(0,0,.2,0,0,1)
 shade.addColorStop(0,'rgba(39,12,16,'+alpha+')');shade.addColorStop(1,'#37192000')
 c.fillStyle=shade;c.fillRect(-1,-1,2,2);c.restore()
}
function line(c,a,b,x,y,w,color,dash=[]){
 c.lineWidth=w;c.strokeStyle=color;c.setLineDash(dash);c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.stroke()
}
// Baked silhouettes of yard aprons, wheel ruts and scars. These sit below
// the moving actors and cast no depth or transparency over their feet.
function apron(c,lot,rand){
 const {x,y,w,h,kind}=lot
 shadow(c,x+1,y-1,w*1.95,h*1.95,0,.62)
 if(['rock','mesa','slag','salt','scrap'].includes(kind)){
  const col=kind==='salt'?'#ffebc1':kind==='slag'?'#403237':'#66372a'
  patch(c,x,y,w*1.72,h*1.63,.1,col+'49',rand)
  for(let i=0;i<32;i++)patch(c,x+(rand()-.5)*w*3,y+(rand()-.5)*h*3,.1+rand(),.1+rand()*.63,rand(),col+'ae',rand,5)
  return
 }
 c.save();c.translate(x,y)
 c.fillStyle=kind==='cargo'?'#846254':'#6a5850'
 c.fillRect(-w-1.6,-h-1.6,w*2+3.2,h*2+3.2)
 for(let u=-w-1;u<w;u+=2.6)for(let v=-h-1;v<h;v+=3){
  c.fillStyle=rand()<.5?'#b69c81':'#a08a75';c.fillRect(u,v,2.52,2.94)
  c.fillStyle='#ffdfb66b';c.fillRect(u,v,2.52,.07)
  c.fillStyle='#3828218e'
  for(const dx of [.18,2.22])c.fillRect(u+dx,v+.16,.11,.11)
 }
 for(const d of [-1,1]){
  line(c,-w,h*d,w,h*d,.65,'#3f3333')
  line(c,-w,h*d,w,h*d,.64,'#ffb938',[.85,.85])
  line(c,w*d,-h,w*d,h,.15,'#ffd289')
 }
 c.restore()
}
// Interrupt lane paint at crossings. Project each stripe onto the axes of
// nearby road rectangles, clipping out the portion inside their pavement.
function stripe(c,len,y,width,color,dash,crossings){
 const gaps=[]
 for(const [x,z,cs,sn,l,r] of crossings){
  let lo=0,hi=len
  for(const [start,dir,min,max] of [[-x*cs+(y-z)*sn,cs,-.2,l+.2],[x*sn+(y-z)*cs,-sn,-r,r]]){
   if(Math.abs(dir)<.00001){
    if(start<min||start>max)hi=-1
   }else{
    const a=(min-start)/dir,b=(max-start)/dir
    lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))
   }
  }
  if(lo<hi)gaps.push([lo,hi])
 }
 let at=0
 gaps.sort((a,b)=>a[0]-b[0])
 for(const [a,b] of [...gaps,[len,len]]){
  if(a-at>.36)line(c,at,y,a,y,width,color,dash)
  at=Math.max(at,b)
 }
}
function roadCrossings(lane,lanes){
 const [x,y,b,d,w]=lane
 const len=Math.hypot(b-x,d-y)
 const cs=(b-x)/len,sn=(d-y)/len,crossings=[]
 for(const other of lanes){
  if(other===lane||other[5])continue
  const [u,v,p,q,size]=other,l=Math.hypot(p-u,q-v)
  const reach=w+size
  if(Math.min(u,p)>Math.max(x,b)+reach||Math.max(u,p)<Math.min(x,b)-reach||
    Math.min(v,q)>Math.max(y,d)+reach||Math.max(v,q)<Math.min(y,d)-reach)continue
  const sin=((q-v)*cs-(p-u)*sn)/l
  if(Math.abs(sin)<.13)continue
  crossings.push([(u-x)*cs+(v-y)*sn,(v-y)*cs-(u-x)*sn,
   ((p-u)*cs+(q-v)*sn)/l,sin,l,size*.5])
 }
 return crossings
}
function highway(c,[x,y,b,d,w],rand,bridge,crossings,snow){
 const len=Math.hypot(b-x,d-y),dirt=w<5
 c.save();c.translate(x,y);c.rotate(Math.atan2(d-y,b-x))
 if(bridge){
  for(let i=1;i<len-1;i+=2.7)line(c,i,-w/2,i,w/2,.12,'#271d1b99')
 }
 for(const sign of [-1,1]){
  const j=sign*(w/2-.48)
  stripe(c,len,j,dirt?.19:.22,bridge?'#f8ae2f':dirt?'#714435':'#f7cf92d0',bridge?[1.3,1]:[6,.4],crossings)
  if(snow)stripe(c,len,sign*w*.53,1.15,'#f1fbffbc',[],crossings)
  line(c,0,sign*1.06,len,sign*1.06,.62,'#31202349')
  line(c,0,sign*1.06,len,sign*1.06,.47,'#18121a38',[.09,.23])
  if(!dirt)line(c,0,sign*1.46,len,sign*1.46,.12,'#27191655')
 }
 if(!dirt)stripe(c,len,0,.19,'#ffca65d9',[2.4,2.3],crossings)
 for(let i=1;i<len;i+=rand()*6+2){
  const u=(rand()-.5)*w
  line(c,i,u,i+.9,u-1,.06,'#36291f88')
  line(c,i+.9,u-1,i+1.6,u-.6,.06,'#36291f99')
 }
 c.restore()
}
export function paving(area){
 const palette=palettes[area.landscape],snow=area.landscape==='snow'
 const {map:{width},rx,ry,scale,contours,sites,city:n,zones,centers,rails}=area
 const rand=randomStream(921+n)
 const overview=surface(width,width>550?3072:2048)
 // Distant flats continue outside the play boundary. Sand channels and
 // oxidised terraces break up the horizon even at full map zoom.
 const far=surface(width*2.25,1536)
 far.fillStyle=palette?.soil[2]??'#a45135';far.fillRect(-width*1.2,-width*1.2,width*2.4,width*2.4)
 for(let i=0;i<5800;i++){
  const x=(rand()-.5)*width*2.25,y=(rand()-.5)*width*2.25
  const paint=palette?palette.brush[i%5]+'73':['#d392555e','#dd844451','#622c3185','#8c423554','#f4bd6852'][i%5]
  patch(far,x,y,rand()*width*.14,rand()*width*.048,Math.sin(x*.017+y*.005)*.32,paint,rand)
 }
 // The valley continues past the map edge into an estuary on the east.
 far.fillStyle='#000';far.globalCompositeOperation='destination-out'
 far.beginPath()
 for(const [x,y] of [[-rx,-ry],[rx,-ry],[rx,-201*scale],[width*.64,-ry*.74],[width*1.14,-ry*1.7],
  [width*1.14,ry*1.6],[width*.65,ry*.44],[rx,177*scale],[rx,ry],[-rx,ry],
  [-rx,-28*scale],[-width*.65,ry*.094],[-width*1.14,-ry*.18],[-width*1.14,-ry*.52],
  [-width*.65,-ry*.16],[-rx,-76*scale]])far.lineTo(x,y)
 far.closePath();far.fill()
 const marks=[],grain=grit(area.landscape)
 // Windblown transitions between dark slag, pale salt, iron oxide and sand.
 for(let i=0;i<zones.length;i++){
  const tint=palette?.brush[i%5]??zones[i][1]
  for(let j=0;j<110;j++){
   const angle=rand()-.5
   const x=centers[i].x+(rand()-.5)*208,y=centers[i].y+(rand()-.5)*182
   marks.push({x,y,w:14+rand()*39,h:8+rand()*37,angle,color:tint+'67',sides:10})
  }
 }
 for(let j=0;j<width*20;j++){
  const x=(rand()-.5)*width,y=(rand()-.5)*width
  const color=(palette?.flecks??['#6e352027','#ffe4a935','#451e2031','#f8b96d30'])[j%4]
  marks.push({x,y,w:rand()*18,h:rand()*5.4,angle:Math.sin(y*.04+x*.012),color,sides:7})
 }
 // Seed each feature separately so adjacent tiles draw the same cracks
 // even when different roads and lots were culled.
 const seeds=new Map([...area.lanes,...area.yards].map(a=>[a,Math.floor(rand()*4294967296)]))
 const crossings=new Map(area.lanes.map(a=>[a,roadCrossings(a,area.lanes)]))
 function paint(c,cx,cy,r){
  const near=(x,y,d)=>Math.abs(x-cx)<r+d&&Math.abs(y-cy)<r+d
  const intersects=(x,y,u,v,d)=>Math.min(x,u)<cx+r+d&&Math.max(x,u)>cx-r-d&&
   Math.min(y,v)<cy+r+d&&Math.max(y,v)>cy-r-d
  const yards=area.yards.filter(s=>near(s.x,s.y,Math.max(36,s.w*3,s.h*3)))
  const lanes=area.lanes.filter(([x,y,u,v,w])=>intersects(x,y,u,v,w+3))
  for(const [i,p] of contours.entries()){
   c.fillStyle=palette?.soil[i]??['#c68554','#cd8e56','#997051','#a97856','#b48a68','#996d4e'][i]
   trace(c,p);c.fill()
  }
  c.globalCompositeOperation='source-atop'
  for(const [i,m] of marks.entries()){
   if(near(m.x,m.y,(m.w+m.h)*1.15))
    patch(c,m.x,m.y,m.w,m.h,m.angle,m.color,randomStream(7919*(i+1)),m.sides)
  }
  grain.soil(c,cx,cy,r)
  for(const lot of yards){
   const u=seeds.get(lot)/4294967296*tau,dx=Math.sin(u),dy=Math.cos(u)
   c.save();c.translate(lot.x,lot.y);c.rotate(u)
   for(const d of [-1,1]){
    c.lineWidth=.52;c.strokeStyle='#4b251e55';c.setLineDash([.15,.22])
    c.beginPath();c.moveTo(d,0);c.bezierCurveTo(d,9,d+dx*15,14,d+dy*20,23);c.stroke()
   }
   c.restore()
  }
  // Quays have concrete embankments. Housing blocks share cobbled courtyards.
  for(const [index,poly] of contours.entries()){
   if(index<2){
    c.beginPath()
    for(const v of (index?poly.slice(0,-2):poly.slice(2)))c.lineTo(v.x,v.y)
   }else trace(c,poly)
   c.setLineDash([])
   c.strokeStyle='#4f43459e';c.lineWidth=15;c.stroke()
   c.strokeStyle=snow?'#aabfd1':'#b49b81';c.lineWidth=8;c.stroke()
   c.lineWidth=.76;c.strokeStyle='#ffbe36';c.setLineDash([2.5,2.5]);c.stroke()
  }
  for(const {x,y,w,h,kind} of yards){
   if(kind!=='tenement'&&kind!=='sheds')continue
   c.fillStyle=kind==='tenement'?'#8f6c59cd':'#72534b99'
   c.fillRect(x-w-6,y-h-5,2*w+12,2*h+10)
   line(c,x-w-6,y+h+4,x+w+6,y+h+4,1.3,'#c7a781a9',[2.1,.13])
  }
  for(const s of yards){
   if(s.kind==='grove')shadow(c,s.x,s.y,s.w*1.5,s.h*1.5,0,.54)
   else apron(c,s,randomStream(seeds.get(s)))
  }
  // Rails embedded flush in the ground, some disappearing under sand.
  for(const rail of rails)for(let i=1;i<rail.length;i++){
   const a=rail[i-1],b=rail[i]
   if(!intersects(a.x,a.y,b.x,b.y,3))continue
   const l=Math.hypot(b.x-a.x,b.y-a.y)*.5
   c.save();c.translate((a.x+b.x)*.5,(a.y+b.y)*.5);c.rotate(Math.atan2(b.y-a.y,b.x-a.x))
   line(c,-l,0,l,0,4.7,'#54342a6e')
   for(let j=-l;j<l;j+=1.24){
    line(c,j,-1.44,j,1.44,.38,'#563427aa')
    line(c,j-.14,-1.44,j-.14,1.44,.06,'#d7ac7a9c')
    for(const d of [-1,1])line(c,j,d*1.05,j,d*1.21,.16,'#28262c')
   }
   for(const d of [-1,1]){
    line(c,-l,d*.86,l,d*.86,.31,'#412f2e')
    line(c,-l,d*.88,l,d*.88,.12,'#e7bf8e')
   }
   c.restore()
  }
  for(const [x,y,a,b,w] of lanes)line(c,x,y,a,b,w+4,'#65332349')
  c.globalCompositeOperation='source-over'
  c.lineCap='round'
  for(const [x,y,b,d,w] of lanes)line(c,x,y,b,d,w,'#4e3830')
  for(const [x,y,b,d,w] of lanes)line(c,x,y,b,d,w-.55,snow?(w>=7?'#687585':'#89929c'):w<5?'#bc7943':w>=7?'#625b5a':'#807068')
  c.lineCap='butt'
  for(const lane of lanes){
   const [x,y,b,d,w,walk]=lane
   if(!walk){
    highway(c,lane,randomStream(seeds.get(lane)),!area.ground((x+b)/2,(y+d)/2),crossings.get(lane),snow)
    continue
   }
   // Timber slats and warning paint distinguish the pedestrian crossings.
   const length=Math.hypot(b-x,d-y)
   c.save();c.translate(x,y);c.rotate(Math.atan2(d-y,b-x))
   for(let i=0;i<length;i+=.72)line(c,i,-w/2,i,w/2,.61,i%3<1?'#e1ac68':'#a75e31')
   for(const s of [-1,1])line(c,0,s*1.35,length,s*1.35,.34,'#ffd13c',[.88,.75])
   c.restore()
  }
  c.globalCompositeOperation='source-atop'
  for(const s of sites){
   if(!near(s.x,s.y,26))continue
   c.save();c.translate(s.x,s.y)
   shadow(c,s.dx,s.offset,9,7,0,.87)
   c.beginPath();c.arc(0,0,5.25,0,tau);c.fillStyle='#786358';c.fill()
   c.setLineDash([.64,.42]);c.lineWidth=.5;c.strokeStyle='#ffba35';c.stroke()
   if(s.kind==='hq'){
    c.rotate(Math.atan2(s.dx,-s.offset))
    if(s.offset>0){c.translate(-26,0);c.rotate(Math.PI)}
    c.fillStyle='#261e2085';c.fillRect(-19,-4.5,13,9.3)
    c.fillStyle=colors[s.id];c.fillRect(-19,-4.5,.62,9.3)
    c.font='900 6.7px sans-serif';c.fillStyle='#ffebba';c.fillText(String(s.id+1).padStart(2,'0'),-17.5,1.4)
    c.font='bold 1.8px sans-serif';c.fillText(zones[s.id][0].toUpperCase(),-17.5,3.8,11)
   }
   c.restore()
  }
  grain.dust(c,cx,cy,r)
 }
 paint(overview,0,0,width/2)
 const ground=groundTiles(plane(overview,width,0),width,paint,plane)
 ground.add(plane(far,width*2.25,-1.23))
 return ground
}

// Distance bands for water foam use the actual shoreline and pier outlines.
export function shoreline(area,moorings){
 const width=area.map.width
 const c=surface(width,1024)
 chart(c,area,'#fff','#000')
 for(const p of area.contours){
  for(const [w,col] of [[22,'#1b1b1b'],[11,'#484848'],[6,'#888'],[2.6,'#eee']]){
   trace(c,p);c.strokeStyle=col;c.lineWidth=w;c.stroke()
  }
 }
 for(const road of area.lanes)line(c,...road.slice(0,4),road[4]+2,'#777')
 for(const road of area.lanes)line(c,...road.slice(0,4),road[4]+.6,'#fff')
 for(const {x,z,angle,size,rig} of moorings){
  c.save();c.translate(x,z);c.rotate(angle);c.scale(size,size)
  const l=rig?4:11.5
  c.fillStyle='#888';c.fillRect(-l-1.6,-4.7,2*l+3.2,9.4)
  c.fillStyle='#fff';c.fillRect(-l-.41,-3.55,2*l+.82,7.1)
  c.restore()
 }
 return new T.CanvasTexture(c.canvas)
}
