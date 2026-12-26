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
export const levels=['Lehrling','Geselle','Meister']
export const weapons=[
  ['Erbsenpistole',20,.20,10,Infinity,.85,16,10,'5 Treffer. Seitlich aus der Schusslinie laufen.'],
  ['Korkflinte',15,.75,4,8,1.20,Infinity,5,'7 Korken. Abstand halten, nach der Salve angreifen.'],
  ['Reißzwecken-Ratsche',9,.065,24,48,1.35,Infinity,9,'Streut im Dauerfeuer. Im Nachladen flankieren.'],
  ['Flummi-Kanone',36,.43,5,10,1.10,12,14,'45 nach einem Abprall. Von der Bande lösen!'],
  ['Knallbonbonwerfer',105,.95,2,4,1.50,9,5,'0,9 s Zündzeit. Aus dem Ring rutschen.'],
  ['Kreisel',24,1,1,3,1.25,0,1.25,'Bis zu 5 Treffer. 0,9 s lang Abstand halten.'],
  ['Streichholzwerfer',9,.1,18,36,1.3,15,3.8,'Kurze Flammenstöße. Aus dem Fächer rutschen.'],
  ['Mausefalle',65,.75,2,2,1.4,0,.65,'Scharf nach 0,7 s. Ausweichen oder abschießen.'],
  ['Bleistiftbüchse',76,1.1,3,6,1.65,Infinity,11,'Präziser Einzelschuss. Flankiere in der Feuerpause.'],
  ['Murmelstreuer',14,.82,4,8,1.4,11,9,'Fünf Murmeln mit zwei Abprallern. Hinter Deckung gehen.']
].map(([name,damage,delay,mag,stock,reload,speed,range,hint])=>({
  name,damage,delay,mag,stock,reload,speed,range,hint,
  type:name==='Mausefalle'?'Falle':speed===Infinity?'Hitscan':speed?'Projektil':'Nahkampf'
}))
// Half-angle of a volley in degrees, shared by simulation and reticle.
export function spread(k,heat=0){
  if(k===1)return 16
  if(k===2)return Math.min(12,heat+1)+1
  if(k===6)return 8.5
  return k===9?22:0
}
export const arenas=[
  ['Dünenmarkt','Zwei Höfe, lange Gassen und kurze Wege durch die Marktstände.'],
  ['Frachthalle','Die offene Ladezone ist von Werkstätten und Seitengängen umgeben.'],
  ['Aktenlabyrinth','Kurze Sichtlinien, viele Türen und verschlungene Büroflure.'],
  ['Sägewerk','Zwischen Holzstapeln durch die Sägehallen oder außen am Förderband entlang.'],
  ['Uhrturm','Ein offener Zahnkranz, vier Werkstuben und versetzte Schleichwege.']
]
export const widthFor=n=>n<=4?48:n<=8?60:72
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const clamp=(n,min,max)=>Math.max(min,Math.min(n,max))
// Coordinates are in crate widths. Opposite halves share the same cover.
export const layouts=['Klassisch','Querwege']
export const compare=(a,b)=>b.score-a.score||a.deaths-b.deaths
export function workshop(width,arena=0,layout=0){
  const map=plan(width,arena)
  map.layout=layout
  if(layout){
    // Mirror all entrances and cover together.
    for(const list of [map.beams,map.crates,map.doors,map.posts,map.starts,map.plates])for(const v of list)v[0]=width-v[0]
    for(const r of map.rooms)r[0]=width-r[0]-r[2]
    // Two pairs of breakable barricades. Keep space to walk around all sides.
    const free=solids(map)
    const reserved=[...map.plates,...map.starts,...map.doors]
    for(const sign of [-1,1]){
      const x0=width*(sign<0?.29:.42)
      for(let d=0;d<width*width/4;d++){
        const x=d<80?Math.round(x0)+d%9-4:1+(d-80)%(width/2-2)
        const y=width/4+sign*(1+Math.floor(d<80?d/9:(d-80)/(width/2-2)))
        if(!fits(free,x,y,d<80?1.65:1.32)||reserved.some(([u,v])=>Math.hypot(u-x,v-y)<2))continue
        const pair=[[x,y],[width-x,width/2-y]]
        map.crates.push(...pair);reserved.push(...pair);break
      }
    }
  }
  const {plates}=map
  const pool=layout?[8,7,9,6,2,1,5,3]:[2,6,8,1,7,9,5,3]
  let pair=0
  for(let i=1;i<plates.length;i++){
    const [x,y]=plates[i],j=plates.findIndex(([u,v])=>Math.abs(u+x-width)<.001&&Math.abs(v+y-map.H)<.001)
    if(j<i)continue
    const k=pool[(pair++ + arena)%pool.length]
    plates[i][2]=plates[j][2]=k
  }
  return map
}
function plan(width,arena){
  if(arena)return building(width,arena)
  // Keep the sheltered starting rooms together. Two side aisles and a
  // cross aisle at each end connect them around the outside.
  const side=12,end=6,W=width-2*side,H=W/2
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
  // Outer market stalls alternate narrow cuts with open courtyards.
  h(1,-9,-3);v(-3,-2,1);v(-9,1,4)
  h(H/2-1,-6,-2);v(-2,H/2-1,H/2+1)
  h(H-1,-9,-6);v(-6,H-3,H-1)
  h(H+2,-3,4);v(4,H+2,H+3)
  h(-2,1,W*.31);v(W*.31,-2,0)
  h(-1,W*.55,W*.55+4)
  posts.push([-7,-2,.68],[-9,H/2+2,.75],[W*.45,-2,.7])
  crates.push([-4,0],[-8,H-2],[2,-3])
  if(W>24){
    h(H*.32,-10,-8);v(-8,H*.32,H*.32+2)
    v(-2,H-5,H-2);h(H-2,-2,.1)
    h(-2,W-7,W-2);v(W-7,-3.6,-2)
    crates.push([-3,H-3],[W-3,-3])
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
  plates.push([W*.4,-3.5,5],[W*.6,H+3.5,5])
  for(const list of [beams,posts,crates,doors,rooms,plates,starts]){
    for(const entry of list){entry[0]+=side;entry[1]+=end}
  }
  return {arena,W:width,H:width/2,beams,posts,crates,doors,rooms,plates,starts}
}

// The two buildings use a 24 x 12 drafting grid. Scale the spans with the
// lobby size, keeping wall thickness, cover and collision radii constant.
function building(W,arena){
  const u=W/24,H=W/2
  const beams=[],doors=[],rooms=[],posts=[],crates=[],plates=[[W/2,H/2,4]]
  const h=(x,y,r)=>beams.push([(x+r)*u/2,y*u,(r-x)*u+.8,.8])
  const v=(x,y,b)=>beams.push([x*u,(y+b)*u/2,.8,(b-y)*u+.8])
  function gate(x,y,r,mid){
    h(x,y,mid-.85);h(mid+.85,y,r)
    doors.push([mid*u,y*u,1.7*u-.8])
  }
  if(arena===1){
    // Double loading bays face a long central freight floor.
    gate(4,2,11,7);v(4,2,5);v(4,7,10);h(4,10,8)
    h(1.4,4,2.4);v(2.4,4,7.8);h(1.2,9.5,2.5)
    gate(6,5,9,7.5);v(9,3.8,5)
    v(6,6.8,8.4);h(6,8.4,8.5)
    h(10,7.5,11.75);v(10,7.5,8.35);v(10,9.85,10.6)
    h(11,3.5,12);v(12,1.3,3.5)
    rooms.push([4,2,6,8,'D1'],[10,3.5,2,4,''])
    posts.push([5.4,3.3],[8.6,6.8],[11,5.1],[2,1.8])
    crates.push([4.7,2.6],[5.3,2.6],[8.4,4.4],[6.6,7.8],[7.2,7.8],[2.9,5.4],[10.6,8.1],[11.2,8.1],[8.4,9.4])
    plates.push([1.2,6,3],[7,3.5,2],[8,7.2,1],[10.8,11,5])
  }else if(arena===2){
    // Alternating suites, copy rooms and a staggered central corridor.
    gate(1.5,4,6,3.7);v(1.5,1.6,4);h(1.5,1.6,4.4)
    v(6,1.5,3.4);v(6,4.85,5.8);h(6,5.8,8.5)
    gate(6,1.5,10.5,8);v(10.5,1.5,3.6);h(8.2,3.6,10.5)
    v(3,5.8,8.5);h(1.2,5.8,3);gate(3,8.5,7.8,5)
    v(7.8,7.4,8.55);v(7.8,9.9,10.5);h(4.5,10.5,7.8)
    h(4.7,7,6);v(1.4,8,10.5);h(1.4,10.5,2.6)
    gate(9.5,6.6,11.8,10.65);v(9.5,5.2,6.6)
    v(11.8,6.6,8.6);h(10,8.6,11.8)
    v(12,1.4,3);h(11,4.7,12.5)
    rooms.push([1.5,1.6,4.5,2.4,'A1'],[6,1.5,4.5,2.1,'A2'],[3,5.8,4.8,2.7,'A3'],[9.5,6.6,2.3,2,'A4'])
    posts.push([4.8,2.7],[5.5,9.55],[8.6,4.75])
    crates.push([2.1,2.2],[2.7,2.2],[7,3],[3.6,7.9],[6.9,9.2],[10.1,8],[6.6,5.2])
    plates.push([3.6,2.7,1],[9.4,2.5,3],[6.9,7.4,5],[2.2,9.6,2])
  }else if(arena===3){
    gate(2,3.5,8,4);v(2,1.2,3.5);v(8,3.5,5.3)
    v(5,1.2,2.4);h(6,1.5,10);v(10,1.5,4.1)
    h(1,6,4.7);v(4.7,5.2,7.3);h(6.3,7.5,10.4)
    v(2.4,7.8,10.5);gate(2.4,10.5,8.6,6);v(8.6,9,10.5)
    v(11,5.4,6.6);h(9,5.4,11)
    rooms.push([2,1,6,2.5,'S1'],[2.4,7.5,6.2,3,'S2'])
    posts.push([6,5],[9.6,9.5],[1,4.6])
    crates.push([3,1.6],[3.6,1.6],[7,4.3],[3.2,8.3],[7.5,9.7],[10,6.7])
    plates.push([1,8,1],[6.5,2.5,2],[5,9,3],[9.2,4.2,5])
  }else{
    gate(2,4,7,5);v(2,1.6,4);v(7,1.6,4);h(3.5,1.6,7)
    v(4,5.5,7);h(1.5,7,4);gate(4,8,9,7);v(9,8,10.6);h(2,10.4,6)
    v(10,2,4.5);h(8.5,4.5,10);v(8.5,4.5,6.5)
    h(10,3,11.8);h(10.8,7.8,12.4)
    rooms.push([2,1.6,5,2.4,'III'],[4,8,5,2.4,'VI'])
    posts.push([6,6],[10.5,5.5],[11.3,1.5],[2,9])
    crates.push([6.2,2.3],[3,3.2],[5,6.9],[8,9],[8,9.6],[9.5,6.6])
    plates.push([1,5,2],[4.5,2.5,3],[6,9,1],[10.6,4,5])
  }
  for(const [x,y,w,h] of [...beams])beams.push([W-x,H-y,w,h])
  for(const [x,y,w] of [...doors])doors.push([W-x,H-y,w])
  for(const list of [rooms,posts,crates,plates.slice(1)]){
    for(const entry of list){entry[0]*=u;entry[1]*=u}
  }
  for(const room of rooms){room[2]*=u;room[3]*=u}
  for(const [x,y,w,h,id] of [...rooms])rooms.push([W-x-w,H-y-h,w,h,id.replace('A','B').replace('D1','D2')])
  for(const p of posts)p.push(.65)
  for(const list of [posts,crates,plates])for(const [x,y,...rest] of [...list]){
    if(x!==W/2||y!==H/2)list.push([W-x,H-y,...rest])
  }
  const sites=arena===3?[[3,2.5],[4,9.5],[9,2],[2,5],[7.5,6.5],[8.5,11]]:arena===4?[[3,2.5],[5,9.5],[7.5,2],[2,6],[6.5,6.5],[10.5,9.5]]:arena===1
    ?[[11,9],[8,3],[5,7],[6.5,10.5],[1.5,3],[1,8.5]]
    :[[11,10],[7.5,5],[4.5,9.5],[5,1],[2.5,3],[1,7]]
  const starts=sites.slice(0,(W-36)/6).flatMap(([x,y])=>[[x*u,y*u],[W-x*u,H-y*u]])
  return {arena,W,H,beams,posts,crates,doors,rooms,plates,starts}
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
