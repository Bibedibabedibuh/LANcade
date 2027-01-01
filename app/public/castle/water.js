import {artillery} from './artillery.js'
import {terrainFor} from './terrain.js'
import {art,structure,playerTile} from './art.js'
import {unitSize,flightHeight} from './units.js'

// Trace only the open water, excluding the bridge apron and the bank tiles.
// The same shoreline clips the mirrored actors and every strip of reflected light.
export function waterSurface(map,{crop=false}={}){
 const {stride,codes}=terrainFor(map),mask=new Path2D(),bands=[],columns=[]
 const wet=k=>+(codes[k]<=2)
 let top=map.H,bottom=0,minX=map.W,maxX=0
 for(let x=0;x<map.W;x+=4){
  const u=(x+2)/32,k=Math.floor(u),s=u-k
  const at=y=>wet(k+y*stride)*(1-s)+wet(k+y*stride+1)*s
  let start=-1
  for(let y=0;y<=map.H;y+=4){
   const v=(y+2)/32,j=Math.floor(v),t=v-j
   const water=y<map.H&&at(j)*(1-t)+at(j+1)*t>.68&&
    !map.bridges.some(b=>Math.abs(x+2-b.x)<b.halfWidth+16&&Math.abs(y+2-b.y)<b.halfLength)
   if(water&&start<0)start=y
   if(!water&&start>=0){
    minX=Math.min(minX,x);maxX=Math.max(maxX,x+4)
    mask.rect(x,start,4,y-start)
    columns.push({x,y:start,h:y-start})
    top=Math.min(top,start);bottom=Math.max(bottom,y)
    start=-1
   }
  }
 }
 for(let y=top;y<bottom;y+=4)bands.push(y)
 // Only allocate the occupied river corridor on tall
 // maps. Keep a four-pixel guard on either side for moving scanlines.
 // The path, lights and all object coordinates remain in world space.
 const origin=crop&&bands.length?Math.max(0,minX-4):0
 const width=crop&&bands.length?Math.min(map.W,maxX+4)-origin:map.W
 const image=document.createElement('canvas'),g=image.getContext('2d')
 const shores=[]
 for(const column of columns){
  const last=shores.at(-1)
  if(last&&last.x+last.w===column.x&&last.y===column.y&&last.h===column.h)last.w+=4
  else shores.push({...column,w:4})
 }
 return function reflect(c,v,t,now,alpha,colors){
  if(v.top>bottom||v.top+v.h<top||!bands.length)return
  // The final pass is clipped to the water mask. Allow for the moving
  // reflection strips and fractional camera edges before skipping it.
  const left=v.left-8,right=v.left+v.w+8,near=v.top-8,far=v.top+v.h+8
  if(!shores.some(b=>b.x+b.w>=left&&b.x<=right&&b.y+b.h>=near&&b.y<=far))return
  if(image.width!==width)image.width=width
  if(image.height!==bottom-top)image.height=bottom-top
  const time=v.reduced.matches?0:now/1000
  g.setTransform(1,0,0,1,-origin,-top)
  g.clearRect(origin,top,image.width,image.height)
  g.imageSmoothingEnabled=false
  // Sample the already drawn shore, including its current tiles and shadows.
  const m=c.getTransform()
  g.save();g.scale(1,-1)
  for(const {x,y,h,w} of shores){
   if(x+w<v.left-8||x>v.left+v.w+8)continue
   const len=Math.min(48,h)
   g.drawImage(c.canvas,x*m.a+m.e,(y-2*len)*m.d+m.f,w*m.a,2*len*m.d,x,-y-len,w,len)
   const fade=g.createLinearGradient(0,-y-len,0,-y)
   fade.addColorStop(0,'transparent');fade.addColorStop(1,'#000')
   g.globalCompositeOperation='destination-in'
   g.save();g.beginPath();g.rect(x,-y-len,w,len);g.clip()
   g.fillStyle=fade;g.fillRect(x,-y-len,w,len)
   g.restore();g.globalCompositeOperation='source-over'
  }
  g.restore()
  for(const b of map.bridges)for(const sign of [-1,1]){
   const x=b.x+(b.halfWidth+16)*sign,h=b.halfLength-12
   g.save();g.translate(x,b.y);g.scale(-sign,1)
   g.globalAlpha=.56
   g.drawImage(c.canvas,(x-(sign>0?24:0))*m.a+m.e,(b.y-h)*m.d+m.f,24*m.a,2*h*m.d,-12,-h,12,2*h)
   g.restore()
  }
  for(const b of t.buildings)if(b.y>=top-80&&b.y<bottom){
   g.save();g.translate(b.x,b.y);g.scale(1,-.77)
   const w=b.spriteWidth??67+b.level*2,color=colors.get(b.owner)
   if(b.sheet)g.drawImage(playerTile(b.sheet,0,b.time?96:0,96,96,color),-w/2,-w*.8,w,w)
   else if(v.motion?.tracks&&!b.time&&(b.k===1||b.k===6)&&v.motion.tracks.get(b.id)?.tower){
    g.translate(-b.x,-b.y)
    artillery(g,art.structures,b,w,v.motion.tracks.get(b.id),Infinity,v.theme,color,v)
   }else structure(g,art.structures,v.theme,b.k,0,0,w,!!b.time,false,color)
   g.restore()
  }
  for(const [kind,list] of [t.heroes,t.mobs,t.pets].entries())for(const a of list){
   if(a.hidden||a.dead||a.y<top-96||a.y>bottom+32||a.x<v.left-60||a.x>v.left+v.w+60)continue
   const old=v.prev.get(a.id)??a
   const x=old.x+(a.x-old.x)*alpha,y=old.y+(a.y-old.y)*alpha
   g.save();g.translate(x,y);g.scale(1,-.8)
   v.motion.unit(g,art.actors,a,kind,0,kind===1&&a.k===4?-flightHeight:0,unitSize(a,kind),alpha,now,colors.get(a.owner))
   g.restore()
  }
  c.save();c.clip(mask)
  for(const y of bands){
   if(y<v.top-4||y>v.top+v.h)continue
   const offset=Math.round(1.7*Math.sin(y*.38+time*3)+1.2*Math.sin(y*.71-time*2))
   c.globalAlpha=.31+.07*Math.sin(y*.7+time*3)
   c.drawImage(image,0,y-top,image.width,4,origin+offset,y,image.width,4)
  }
  c.globalCompositeOperation='lighter'
  for(const l of v.lights){
   if(l.y<top-l.r||l.y>bottom+l.r)continue
   c.fillStyle=l.color
   for(let j=0;j<20;j++){
    const dx=Math.sin(j*215+time*3)*9,width=6+14*Math.cos(j*.7+time)**2
    c.globalAlpha=l.power*.58*(1-j/20)
    c.fillRect(l.x+dx-width/2,l.y+j*4,width,2)
   }
  }
  c.fillStyle='#aae2ff'
  for(const {x,y,h} of columns)if(x%28===0){
   const phase=time*1.6+x*11
   c.globalAlpha=.08*(1+Math.sin(phase))
   c.fillRect(x+Math.round(Math.sin(phase)*5),y+Math.floor(h*(.5+.42*Math.cos(x*13))),10,1)
  }
  c.restore()
 }
}
