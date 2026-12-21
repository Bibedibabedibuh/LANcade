export const RATE=60, LIMIT=150*RATE, GOAL=20, RADIUS=.35, NEAR=2.65, REACH=11, HALF=Math.PI*.29
export const animals=['Hoppel','Hedwig','Rosi','Piks','Minze','Schildi','Fips','Flocke','Kroko','Bibo','Flatter','Piep']
export const levels=['Lehrling','Geselle','Meister']
export const weapons=[
  ['Erbsenpistole',20,.20,10,Infinity,.85,16,10,'5 Treffer. Seitlich aus der Schusslinie laufen.'],
  ['Korkflinte',15,.75,4,8,1.20,Infinity,5,'7 Korken. Abstand halten, nach der Salve angreifen.'],
  ['Reißzwecken-Ratsche',9,.065,24,48,1.35,Infinity,9,'Streut im Dauerfeuer. Im Nachladen flankieren.'],
  ['Flummi-Kanone',36,.43,5,10,1.10,12,14,'45 nach einem Abprall. Von der Bande lösen!'],
  ['Knallbonbonwerfer',105,.95,2,4,1.50,9,5,'0,9 s Zündzeit. Aus dem Ring rutschen.'],
  ['Kreisel',24,1,1,3,1.25,0,1.25,'Bis zu 5 Treffer. 0,9 s lang Abstand halten.']
].map(([name,damage,delay,mag,stock,reload,speed,range,hint])=>({
  name,damage,delay,mag,stock,reload,speed,range,hint,
  type:speed===Infinity?'Hitscan':speed?'Projektil':'Nahkampf'
}))
export const widthFor=n=>n<=4?32:n<=8?48:64
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const clamp=(n,min,max)=>Math.max(min,Math.min(n,max))
// Coordinates are in crate widths. Opposite halves share the same cover.
export function workshop(width){
  // Keep the sheltered starting rooms together. Two side aisles and a
  // cross aisle at each end connect them around the outside.
  const W=width*.75,H=W/2,side=width/8,end=side/2
  const beams=[],posts=[],crates=[],doors=[],rooms=[],plates=[[W/2,H/2,4]],starts=[];
  function wall(x,y,a,b){beams.push([(x+a)/2,(y+b)/2,Math.abs(a-x)+.8,Math.abs(b-y)+.8])}
  function h(y,x,a){wall(x,y,a,y)}
  function v(x,y,b){wall(x,y,x,b)}
  if(W===48){
   rooms.push([4,3.8,10,5.8,'01'],[7,15.2,9,5.3,'02'])
   h(3.8,4,14);v(4,3.8,9.6);h(9.6,4,7.6);h(9.6,11.4,14);v(14,7.6,9.6)
   doors.push([9.5,9.6,3])
   h(15.2,7,10);v(7,15.2,16.2);v(7,19.5,20.5);h(20.5,7,16);v(16,15.2,20.5);h(15.2,14,16)
   v(20,3.2,7.5);h(7.5,20,25.4);v(25.4,7.5,8.5)
   v(3.3,14,17);h(17,2,3.3)
   posts.push([17.1,11.2,.72],[23.4,3.5,.74],[12,17.8,.65])
   crates.push([5,4.8],[5,5.85],[13,8.55],[10,19.5],[11.05,19.5],[16.65,4.5],[19.1,6.6],[18.4,11.35])
   plates.push([9.6,12.4,2],[20,18.75,1])
  }
  if(W===36){
   rooms.push([3.8,3.3,8.2,5.4,'01'])
   h(3.3,3.8,12);v(3.8,3.3,8.7);h(8.7,3.8,6.2);h(8.7,10.2,12);v(12,7.2,8.7)
   doors.push([8.2,8.7,3.2])
   h(14.5,5,12);v(12,12,14.5)
   h(5,16,19);v(16,3,5);v(4,12,13.4)
   posts.push([8,12.4,.65],[15.2,9,.65])
   crates.push([4.8,4.3],[5.85,4.3],[11,13.5],[15,4],[4.9,7.7])
   plates.push([11.7,10.5,2])
  }
  if(W===24){
   rooms.push([3,3,5.8,5.4,'01'])
   v(3,3,8.4);h(3,3,8.8);h(8.4,3,4.2);h(8.4,7.8,8.8)
   doors.push([6,8.4,2.8])
   v(12,1.8,3.4)
   posts.push([9.7,6.8,.6])
   crates.push([4,4],[5.05,4],[4,7.4])
   plates.push([8,5.5,2])
  }
  if(side===4){
    v(-1.6,2.4,5.4)
    posts.push([-1.8,10,.63],[17,-.1,.59])
  }else{
    h(2,-side+2,-1);v(-1,2,H*.34)
    h(H*.72,-side+2,-.4);v(-side+2,H*.72,H*.72+2)
    h(.1,W*.31,W*.31+4)
    posts.push([-side+2,H*.42,.72],[W*.70,.3,.76])
    crates.push([-2,3],[-1.45,H*.72-1],[W*.31+5,.1])
    if(side===8){
      h(-.6,2,7);v(2,-.6,.6)
      h(-.5,37,41);v(-3,H-3,H)
      posts.push([-5,12,.77],[28,-.5,.75])
      crates.push([-4,H-2],[40,.5])
    }
  }
  for(let [x,y,w,h] of [...beams])beams.push([W-x,H-y,w,h])
  for(let [x,y,r] of [...posts])posts.push([W-x,H-y,r])
  for(let [x,y] of [...crates])crates.push([W-x,H-y])
  for(let [x,y,w] of [...doors])doors.push([W-x,H-y,w])
  for(let [x,y,w,h,id] of [...rooms])rooms.push([W-x-w,H-y-h,w,h,W===48?(id==='01'?'03':'04'):'02'])
  for(let [x,y,k] of plates.slice(1))plates.push([W-x,H-y,k===2?3:5])
  starts.push(...({
  24:[[6,7.5],[18,4.5],[1.5,10],[22.5,2]],
  36:[[9.5,7],[26.5,11],[2,8.5],[34,9.5],[16,14.5],[20,3.5],[4.5,1.5],[31.5,16.5]],
  48:[[14,17.5],[34,6.5],[5,1.5],[43,22.5],[1.5,9.5],[46.5,14.5],[5,20],[43,4],[21.5,5],[26.5,19],[12.5,7],[35.5,17]]
  })[W])
  plates.push([-side/2,H/2+1,1],[W+side/2,H/2-1,1])
  for(const list of [beams,posts,crates,doors,rooms,plates,starts]){
    for(const entry of list){entry[0]+=side;entry[1]+=end}
  }
  return {W:width,H:width/2,beams,posts,crates,doors,rooms,plates,starts}
}

// Collision, light and shot traces all use these same solids.
export function solids(map,broken=0,open=0){
  const blocks=[]
  function box(x,y,w,h,extra){
    blocks.push({x,y,l:x-w/2,r:x+w/2,t:y-h/2,b:y+h/2,...extra})
  }
  const {W,H}=map
  box(-1,H/2,2,H+4);box(W+1,H/2,2,H+4)
  box(W/2,-1,W+4,2);box(W/2,H+1,W+4,2)
  for(const a of map.beams)box(...a)
  for(const [x,y,radius] of map.posts)blocks.push({x,y,radius})
  map.crates.forEach(([x,y],i)=>{if(!(broken>>i&1))box(x,y,1,1,{crate:i})})
  map.doors.forEach(([x,y,w],i)=>{if(!(open>>i&1))box(x,y,w,.22,{door:i})})
  return blocks
}
export function fits(blocks,x,y,r=RADIUS){
  for(const o of blocks){
    const dx=x-(o.radius?o.x:clamp(x,o.l,o.r)),dy=y-(o.radius?o.y:clamp(y,o.t,o.b))
    if(dx*dx+dy*dy<(r+(o.radius||0))**2)return false
  }
  return true
}
// Return first entry along a unit ray. Only bullets need the surface normal.
export function trace(blocks,x,y,dx,dy,max,hit){
  const ix=1/(dx||1e-12),iy=1/(dy||1e-12)
  for(const o of blocks){
    if(o.radius){
      const u=o.x-x,v=o.y-y,proj=u*dx+v*dy
      const d=o.radius**2-(u*dy-v*dx)**2
      if(d<0||proj<0)continue
      const t=Math.max(0,proj-Math.sqrt(d))
      if(t>=max)continue
      max=t
      if(hit){hit.o=o;hit.nx=(t*dx-u)/o.radius;hit.ny=(t*dy-v)/o.radius}
    }else{
      const a=(o.l-x)*ix,b=(o.r-x)*ix,c=(o.t-y)*iy,d=(o.b-y)*iy
      const tx=Math.min(a,b),ty=Math.min(c,d),t=Math.max(tx,ty,0)
      if(t>=max||t>Math.min(Math.max(a,b),Math.max(c,d)))continue
      max=t
      if(hit){hit.o=o;hit.nx=tx>=ty?-Math.sign(dx):0;hit.ny=tx>=ty?0:-Math.sign(dy)}
    }
  }
  return max
}
export function clear(blocks,p,q){
  const d=dist(p,q)
  return d<1e-6||trace(blocks,p.x,p.y,(q.x-p.x)/d,(q.y-p.y)/d,d)>=d
}
export function sees(blocks,p,q){
  const d=dist(p,q)
  return d<=REACH&&(d<=NEAR||(q.x-p.x)*Math.cos(p.a)+(q.y-p.y)*Math.sin(p.a)>=Math.cos(HALF)*d)&&clear(blocks,p,q)
}
