import {canal} from './canal.js'
import {paving,shoreline} from './surfaces.js'
import {batches,yard,vessel,gantry,utilities,trees} from './salvage.js'
import {randomStream} from './districts.js'

const tau=Math.PI*2
const iron=0x465269,rust=0xa04732,gold=0xffb514,dark=0x212b39,ivory=0xffefcf
export function harborTerrain(field,lights,drum,chip){
 const {map:{width},rx,ry,scale,city:n,yards,contours}=field
 const rand=randomStream(976+n)
 const snow=field.landscape==='snow',forest=field.landscape==='forest'
 const [b,bake]=batches(snow)

 // Each wall follows precisely the same polygon used by pathfinding.
 for(const [index,points] of contours.entries()){
  for(const [i,p] of points.entries()){
   const q=points[(i+1)%points.length],dx=q.x-p.x,dz=q.y-p.y
   const len=Math.hypot(dx,dz),a=Math.atan2(dz,dx),cs=dx/len,sn=dz/len
   const outer=index<2&&(Math.abs(p.y)>=ry-.51&&dz===0||Math.abs(p.x)>=rx-.51&&dx===0)
   const count=Math.ceil(len/(outer?8:4.6))
   for(let j=0;j<count;j++){
    const t=(j+.5)/count,x=p.x+dx*t,z=p.y+dz*t,w=len/count+.14
    if(outer){
     const ledge=3.6+rand()*7,u=x+sn*ledge,v=z-cs*ledge,h=1+rand()*5
     if(Math.sin(x*.027+z*.045+i)>.36){
      if(j%3===0){
       const kind=(i+j)%5===0?'rig':(i+j)%3?'sheds':'cargo'
       yard(b,{x:x+sn*15,y:z-cs*15,w:7,h:6,variant:i+j,kind},lights)
      }
      b(x+sn*1.6,.05,z-cs*1.6,w,2.1,2.4,iron,0,-a)
      b(x+sn*1.6,1.2,z-cs*1.6,w,.26,2.5,j%2?rust:gold,0,-a)
      continue
     }
     b(x+sn*2,-.77,z-cs*2,w*1.48,1.7,5,0xa75536,0,-a,0,chip)
     b(u,-1,v,w*1.73,h+2,ledge*1.7,0x793328,.05,-a,0,chip)
     b(u,.13,v,w*1.56,h*.57,ledge*1.53,0xc45c33,.03,-a,0,chip)
     if((i+j)%5===0)b(u,.64,v,w*.92,h*.42,4,0xf2ab61,.07,-a,0,chip)
     continue
    }
    // The upstream river has exposed shale in place of straight quay walls.
    if(index<2&&x<-rx*.69&&!field.road(x,z)){
     const ledge=1.6+Math.sin(j*.93+i)*.64
     b(x,-1.15,z,w*1.52,3.8,3.6,0x743c30,.08,-a,.2,chip)
     b(x,.08,z,w*1.34,ledge,2.9,0xc96a40,.14,-a,.28,chip)
     if(j%3)b(x,.47,z,w*.84,ledge*.56,1.98,0xe8a264,.16,-a,0,chip)
     continue
    }
    b(x,-1.23,z,w,2.4,.84,(j+i)%3?0x684a41:0x736359,0,-a)
    b(x,-.29,z,w,.36,1.1,0xd3a87c,0,-a)
    if(!field.road(x,z)){
     b(x,.08,z,w,.25,.64,(j+i)%4===1?gold:iron,0,-a)
     if(j%2===0){
      b(x,-.44,z,.65,2.9,.68,dark,0,-a)
      b(x,1.07,z,.67,.23,.7,gold,0,-a)
     }
    }
   }
  }
 }
 // Broken escarpments run alongside the valley beyond the city limits.
 for(let i=0;i<rx*.94;i++){
  const x=(rand()-.5)*width*1.72,z=(rand()-.5)*ry*3.86
  if(Math.abs(x)<rx+34&&Math.abs(z)<ry+34)continue
  if(x>rx&&Math.abs(z)<ry*.81||x<-rx&&Math.abs(z+ry*.16)<ry*.32)continue
  const size=8+rand()*19,h=4+rand()*14,a=rand()*tau
  for(let j=0;j<3;j++){
   const k=1-j*.16
   b(x+rand()*2,h*(.04+j*.35)-3,z,size*1.4*k,h*(j?.39:.85),size*k,[0x762e24,0xaa4327,0xcf7535][j],.05,a,0,drum)
   b(x,h*(.45+j*.28)-3,z,size*1.38*k,h*.09,size*k,0xca7540,.05,a,0,drum)
  }
  for(let j=0;j<7;j++){
   const k=rand()*.45+.23
   b(x+size*Math.sin(j),-1,z+size*Math.cos(j),size*k*1.68,h*k,size*k*1.28,j%2?0x8c412b:0xaf5a29,.1,j,0,chip)
  }
  if((forest||snow)&&i%2===0)trees(b,{x,y:z,w:9,h:10,variant:i},snow)
  else if(i%5===0)yard(b,{x:x+size,y:z,w:9,h:8,variant:i,kind:i%2?'rig':'kiln'},lights)
 }
 // Fender blocks and suspended cargo rigs only alongside the water spans.
 for(const [x,z,ex,ez,w,walk] of field.lanes){
  const len=Math.hypot(ex-x,ez-z),dx=(ex-x)/len,dz=(ez-z)/len
  const a=Math.atan2(dz,dx)
  for(let r=2;r<len;r+=4){
   const u=x+r*dx,v=z+r*dz
   if(field.ground(u,v))continue
   b(u,-.58,v,4.25,.84,w+.29,iron,0,-a)
   for(const d of [-1,1]){
    const px=u-dz*d*(w/2-.16),pz=v+dx*d*(w/2-.16)
    if(walk){
     b(px,.06,pz,.24,2.2,.26,dark,0,-a)
     b(px,1.05,pz,4.1,.16,.15,gold,0,-a)
     continue
    }
    b(px,.26,pz,3.98,.49,.35,r%8===2?gold:dark,0,-a)
    if(r%20===2){
     b(px,.16,pz,.52,4.64,.52,iron,0,-a);b(px,2.6,pz,.52,.45,.54,ivory)
     lights.push([px,2.9,pz,1.45])
    }
   }
  }
 }
 // Lay up freighters parallel to the flow or along the dry docks.
 const occupied=[]
 for(let i=0;i<n*200&&occupied.length<n*2+3;i++){
  const x=(rand()-.5)*width*.96,z=(rand()-.5)*ry*1.38
  if(x>rx*.7&&Math.abs(z)<ry*.32&&i%7)continue
  const rig=occupied.length%5===4,angle=(i%3?0:Math.PI/2)+(rand()-.5)*(x>rx*.69?1.26:.24)
  const size=(i<n*40?1.54:1.04)*(.46+scale*.55)
  const clearance=(rig?7:13)*size+1
  if(occupied.some(o=>Math.hypot(x-o.x,z-o.z)<clearance+o.clearance))continue
  let fits=true
  for(let j=-1;j<=1;j+=.25)for(const d of [-1,0,1]){
   const u=j*clearance,v=d*5.7*size
   if(field.land(x+u*Math.cos(angle)-v*Math.sin(angle),z+u*Math.sin(angle)+v*Math.cos(angle)))fits=false
  }
  if(!fits)continue
  occupied.push({x,z,clearance,angle,size,rig})
  if(rig){
   b(x,-.93,z,9*size,2.7,8*size,dark,0,-angle)
   gantry(b,x,z,angle,size)
  }else vessel(b,x,z,angle,size,i)
 }
 for(let i=0;i<n;i++){
  const s=field.sites[i],a=Math.atan2(s.dx,-s.offset)
  // A lit entrance gantry and salvage racks frame each starting factory.
  for(const d of [-1,1]){
   const hx=s.x+s.dx,hz=s.y+s.offset
   const local=(u,h,v,w,t,l,c,geo)=>{
    const x=hx+Math.cos(a)*u-Math.sin(a)*v,z=hz+Math.sin(a)*u+Math.cos(a)*v
    if(field.ground(x,z)&&!field.road(x,z))b(x,h,z,w,t,l,c,0,-a,0,geo)
   }
   const j=d*8
   local(j,1,1,.46,2,.52,dark)
   local(j,3.8,1,.17,5.6,.18,iron)
   local(j,6.65,1,2.4,.29,.45,dark)
   local(j,6.41,1,2,.24,.34,ivory)
   lights.push([hx+Math.cos(a)*j-Math.sin(a),6.4,hz+Math.sin(a)*j+Math.cos(a),1.3])
   for(let q=0;q<7;q++){
    local(d*(10+q*1.7),.55,-4,1.66,1.06,.54,q%2?gold:dark)
    local(d*(13+q*1.12),.76,-5.7,1.07,1.5,1.07,q%3?rust:iron,drum)
   }
   for(let q=0;q<4;q++){
    const u=d*(22+rand()*5)
    local(u,.42,-3+rand()*3,1.7,.76,1.6,q%2?dark:rust,chip)
   }
  }

 }
 utilities(b,yards)
 for(const lot of yards){
  if(lot.kind==='grove')trees(b,lot,snow)
  else yard(b,lot,lights)
  if(['tenement','sheds','depot','shacks'].includes(lot.kind)){
   for(const side of [-1,1])lights.push([lot.x+lot.w*.42*side,2.1,lot.y+lot.h*.84,1.3,true])
  }
 }
 // Small, traversable debris follows clusters, leaving road markings clear.
 for(let j=0;j<rx*13;j++){
  const x=(rand()-.5)*width,z=(rand()-.5)*2*ry
  if(!field.onLand(x,z)||field.road(x,z))continue
  const size=.16+rand()*.74
  if(forest){
   for(let k=-1;k<=1;k++)b(x+k*.25,.24*size,z,.15,size,.18,k?0x7c9a34:0xb4bf53,0,j,k*.39,chip)
   if(j%3===0)b(x,.46*size,z,.23,.26,.23,j%2?0xffda55:0xfff4dd,0,j,0,chip)
   continue
  }
  if(snow){b(x,.03,z,size*2,.4,size,0xdbeaf6,.08,j,0,chip);continue}
  for(let k=0;k<3;k++)b(x+rand()*2,.03,z+rand(),size,.17+rand()*.4,size*.7,k?0xa95232:0x755543,.16,j,0,chip)
  if(j%4===0)for(let k=-1;k<=1;k++)b(x,.33,z,.18,.97,.15,0x899346,k*.71,j)
 }
 // Navigation lights, channel markers and floating breakwater barrels.
 for(let j=0;j<rx*1.3;j++){
  const x=(rand()-.5)*width,z=(rand()-.5)*1.32*ry
  if(field.land(x,z)||occupied.some(o=>Math.hypot(x-o.x,z-o.z)<o.clearance))continue
  if(j%4){
   b(x,-1.72,z,.78,1.85,.78,j%3?rust:dark,0,j,1.45,drum)
   continue
  }
  b(x,-1.69,z,1.44,.55,1.44,dark,0,0,0,drum)
  b(x,-.95,z,.81,1.32,.81,rust,0,0,0,drum)
  b(x,-.74,z,.83,.31,.83,ivory,0,0,0,drum)
  b(x,-.1,z,.46,.39,.46,gold)
  lights.push([x,.12,z,1.21])
 }
 const land=bake(),ground=paving(field)
 land.add(ground,canal(width,shoreline(field,occupied),snow))
 land.updateGround=ground.updateGround
 return land
}
