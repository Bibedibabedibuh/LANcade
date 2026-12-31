import {missions,operation,mapSize} from './operations.js'
export const RATE=60, RADIUS=.35, NEAR=2.65, REACH=11, HALF=Math.PI*.29
export const durations=Array.from({length:19},(_,i)=>30+15*i)
export const goals=Array.from({length:50},(_,i)=>i+1)
export function roundRules(count,{duration=0,goal=0}={}){
  // Counts include bots. The map expands at five and nine seats.
  const base=count<=4?120:count<=9?135:150
  const kills=count<=2?6:count<=5?10:count<=9?12:14
  const seconds=durations.includes(duration)?duration:base
  const target=goal===-1?0:goals.includes(goal)?goal:Math.max(1,Math.round(kills*seconds/base))
  return {seconds,target}
}
export const animals=['Hoppel','Hedwig','Rosi','Piks','Minze','Schildi','Fips','Flocke','Kroko','Bibo','Flatter','Piep']
export {botLevels as levels} from '../bot-levels.js'
export const playerDamage=amount=>Math.max(1,Math.round(amount*.72))
export const weapons=[
  ['USP',20,.20,10,Infinity,.85,16,10,'Seitlich aus der Schusslinie laufen.'],
  ['M870',15,.75,4,8,1.20,Infinity,5,'7 Schrotkugeln. Abstand halten, nach der Salve angreifen.'],
  ['MP5',9,.065,24,48,1.35,Infinity,9,'Streut im Dauerfeuer. Im Nachladen flankieren.'],
  ['Impulswerfer',36,.43,5,10,1.10,12,14,'Nach einem Abprall stärker. Von der Bande lösen!'],
  ['Granatwerfer',105,.95,2,4,1.50,9,5,'0,9 s Zündzeit. Aus dem Ring rutschen.'],
  ['Kampfmesser',24,1,1,3,1.25,0,1.25,'Bis zu 5 Treffer. 0,9 s lang Abstand halten.'],
  ['Flammenwerfer',9,.1,18,36,1.3,15,3.8,'Kurze Flammenstöße. Aus dem Fächer rutschen.'],
  ['Mine',65,.75,2,2,1.4,0,.65,'Scharf nach 0,7 s. Ausweichen oder abschießen.'],
  ['Scout',76,1.1,3,6,1.65,Infinity,11,'Präziser Einzelschuss. Flankiere in der Feuerpause.'],
  ['Splitterwerfer',14,.82,4,8,1.4,11,9,'Fünf Murmeln mit zwei Abprallern. Hinter Deckung gehen.']
].map(([name,damage,delay,mag,stock,reload,speed,range,hint])=>({
  name,damage,delay,mag,stock,reload,speed,range,hint,
  type:name==='Mine'?'Falle':speed===Infinity?'Hitscan':speed?'Projektil':'Nahkampf'
}))
// Half-angle of a volley in degrees, shared by simulation and reticle.
export function spread(k,heat=0){
  if(k===1)return 16
  if(k===2)return Math.min(12,heat+1)+1
  if(k===6)return 8.5
  return k===9?22:0
}
export const arenas=missions(0).map(([name,hint])=>[name,hint])
export const widthFor=n=>mapSize(n)[0]
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const clamp=(n,min,max)=>Math.max(min,Math.min(n,max))
export const layouts=['Klassisch','Alternativ']
export const compare=(a,b)=>b.score-a.score||a.deaths-b.deaths

// Arcade uses the exact mission footprints. Only spawn locations and
// weapon pads are added. Cache placements by geometry, not by player.
const placements=new Map()
function placeArena(map){
  const blocks=solids(map,0,-1),closed=solids(map),walls=solids(map,-1,-1)
  const {W,H}=map
  // Enumerate the playable component at the same resolution as AI routes.
  const row=2*W,visited=new Uint8Array(row*2*H),queue=[],free=[]
  function visit(i){
    if(visited[i])return
    visited[i]=1
    const x=(i%row)/2,y=Math.floor(i/row)/2
    if(!fits(blocks,x,y,.39))return
    queue.push(i)
    if(x>1&&y>1&&x<W-1&&y<H-1&&fits(closed,x,y,.86))free.push({x,y})
  }
  visit(Math.round(H)*row+4)
  for(let n=0;n<queue.length;n++){
    const i=queue[n]
    visit(i-1);visit(i+1);visit(i-row);visit(i+row)
  }
  const starts=[],pads=[]
  function closest(u,v,valid){
    const x=u*W,y=v*H
    let best,d=Infinity
    for(const q of free){
      const offset=(q.x-x)**2+(q.y-y)**2
      if(offset<d&&valid(q)){best=q;d=offset}
    }
    if(!best)throw Error('No safe position on '+map.name)
    return best
  }
  // A centre ray through this inset wall guarantees cover across the
  // whole hit disk, even at grazing angles or between adjacent roofs.
  const inset=walls.filter(o=>o.r-o.l>2*RADIUS&&o.b-o.t>2*RADIUS)
    .map(o=>({l:o.l+RADIUS,r:o.r-RADIUS,t:o.t+RADIUS,b:o.b-RADIUS}))
  function separated(p,q){
    const d=dist(p,q)
    return d>REACH+1||d>5&&!clear(inset,p,q)
  }
  // Alternate sides. Opponents must not spawn in each other's firing lane.
  for(const [u,v] of [[.09,.5],[.91,.5],[.15,.18],[.85,.82],[.14,.86],[.86,.14],[.42,.09],[.58,.91],[.32,.56],[.68,.44],[.64,.18],[.36,.82]]){
    const p=closest(u,v,q=>starts.every(o=>separated(o,q)))
    starts.push(p)
  }
  for(const [u,v] of [[.5,.5],[.2,.3],[.8,.7],[.18,.7],[.82,.3],[.44,.2],[.56,.8],[.35,.76],[.65,.24],[.33,.4],[.67,.6]]){
    pads.push(closest(u,v,q=>starts.every(o=>dist(o,q)>2)&&pads.every(o=>dist(o,q)>3.2)))
  }
  return {starts:starts.map(p=>[p.x,p.y]),pads}
}
export function workshop(width,arena=0,layout=0){
  const n=width<=56?2:width<=74?6:12
  const map=operation(0,arena,n),key=map.name+'-'+map.W
  if(!placements.has(key))placements.set(key,placeArena(map))
  const {starts,pads}=placements.get(key)
  const pool=layout?[3,8,2,7,9,6]:[4,1,2,3,5,8]
  const plates=pads.map(({x,y},i)=>[x,y,pool[Math.ceil(i/2)]])
  return {...map,arena,layout,targets:[],starts:starts.map(p=>p.slice()),plates}
}
export function solids(map,broken=0,open=0){
  const blocks=[]
  function box(x,y,w,h,extra){
    blocks.push({x,y,l:x-w/2,r:x+w/2,t:y-h/2,b:y+h/2,...extra})
  }
  const {W,H}=map
  box(-1,H/2,2,H+4);box(W+1,H/2,2,H+4)
  box(W/2,-1,W+4,2);box(W/2,H+1,W+4,2)
  for(const [i,a] of map.beams.entries()){
    // Tactical facades have projecting plinths, columns and window sills.
    // Keep shoulders clear while leaving projectile rays at the actual wall.
    box(...a,i<map.wallCount?{clearance:.13}:undefined)
  }
  for(const [x,y,radius] of map.posts)blocks.push({x,y,radius})
  map.crates.forEach(([x,y],i)=>{if(!(broken>>i&1))box(x,y,1,1,{crate:i})})
  map.doors.forEach(([x,y,w],i)=>{if(!(open>>i&1))box(x,y,w,.22,{door:i})})
  return blocks
}
export function fits(blocks,x,y,r=RADIUS){
  for(const o of blocks){
    const dx=x-(o.radius?o.x:clamp(x,o.l,o.r)),dy=y-(o.radius?o.y:clamp(y,o.t,o.b))
    if(dx*dx+dy*dy<(r+(o.radius||0)+(o.clearance||0))**2)return false
  }
  return true
}
// Keep every solid whose bounding box intersects the light's reach.
export function nearbySolids(blocks,x,y,range){
  return blocks.filter(o=>o.radius
    ?Math.abs(o.x-x)<=range+o.radius&&Math.abs(o.y-y)<=range+o.radius
    :o.l<=x+range&&o.r>=x-range&&o.t<=y+range&&o.b>=y-range)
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

// Same finite throw ray for the reticle, bot decisions and the server.
// A small inset keeps the burst on the near side of a solid.
export function throwTarget(blocks,p,angle,requested){
  const length=Number.isFinite(requested)?clamp(requested,.5,9):7.5
  const dx=Math.cos(angle),dy=Math.sin(angle)
  const d=Math.min(length,Math.max(0,trace(blocks,p.x,p.y,dx,dy,length+.08)-.08))
  return {x:p.x+d*dx,y:p.y+d*dy,d}
}
