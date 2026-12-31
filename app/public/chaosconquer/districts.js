import {ferry} from './ferry.js'
// The same blueprint feeds pathfinding, line of sight, both maps and the 3D scene.
const districts=[
 ['Rostwerft','#c07246','hull','cargo'],['Kalkbruch','#e7bd84','mesa','salt'],
 ['Kohlerevier','#745548','slag','kiln'],['Ölfeld','#956044','rig','tanks'],
 ['Gleisfeld','#bd8554','depot','cargo'],['Kupferklamm','#b95333','mesa','rig'],
 ['Salzpfannen','#e0c397','salt','hull'],['Walzstraße','#855448','kiln','depot'],
 ['Funkhöhe','#d48744','dish','mesa'],['Abwrackkai','#a56a53','hull','slag'],
 ['Pumpwerk','#a19160','tanks','rig'],['Blechstadt','#ad7850','shacks','cargo']
]
export function randomStream(seed){
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
export function trace(c,points){
 c.beginPath()
 for(const v of points)c.lineTo(v.x,v.y)
 c.closePath()
}
export function chart(c,area,earth,sea){
 c.fillStyle=sea;c.fillRect(-area.rx,-area.ry,area.rx*2,area.ry*2)
 c.fillStyle=earth
 for(const poly of area.contours){trace(c,poly);c.fill()}
}

function inside(contours){
 // Bucket edges by scan line. Geometry is also queried at sub-metre
 // coordinates, e.g. by vehicles straddling a quay wall.
 const rows=new Map()
 for(const poly of contours)for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length]
  if(a.y===b.y)continue
  const edge={x:a.x,y:a.y,lo:Math.min(a.y,b.y),hi:Math.max(a.y,b.y),slope:(b.x-a.x)/(b.y-a.y)}
  for(let j=Math.floor(edge.lo);j<=edge.hi;j++){
   if(!rows.has(j))rows.set(j,[])
   rows.get(j).push(edge)
  }
 }
 return (x,y)=>{
  const edges=rows.get(Math.floor(y))
  if(!edges)return false
  let land=false
  for(const a of edges)if(y>=a.lo&&y<a.hi&&x<a.x+(y-a.y)*a.slope)land=!land
  return land
 }
}

// Survey in metres for the large city. The older upper town follows the
// railway, the newer docks are cut into the two banks of the tidal river.
// Never join adjacent player slots to form roads.
const banks=[
 // High town and the north coal docks.
 [-460,-310,460,-310,460,-201,420,-195,403,-207,372,-201,372,-132,335,-132,335,-107,308,-107,308,-155,286,-155,286,-105,269,-101,233,-101,233,-184,204,-184,205,-86,186,-71,131,-71,131,-97,97,-97,97,-60,66,-60,66,-126,32,-126,32,-191,-7,-191,-7,-117,14,-117,14,-62,-72,-62,-92,-80,-137,-80,-164,-101,-218,-96,-219,-39,-242,-39,-242,-143,-278,-143,-278,-39,-316,-25,-364,-62,-410,-82,-460,-76],
 // Marshes in the west, dry docks, shipyards and the open estuary.
 [-460,-28,-419,-37,-378,-26,-345,4,-293,32,-247,27,-231,52,-187,52,-187,108,-156,108,-156,41,-118,41,-118,144,-85,144,-85,71,-49,71,-49,91,5,91,34,73,53,73,53,148,94,148,94,118,123,118,123,82,162,82,162,134,212,134,212,156,246,156,246,108,274,108,274,178,307,178,307,93,339,93,339,148,378,148,402,165,425,158,460,177,460,310,-460,310],
 // Machine island, old foundry, quarantine pier, customs island.
 [-194,-70,-153,-70,-126,-49,-88,-49,-75,-18,-106,12,-169,12,-194,-7],
 [-53,-33,1,-33,1,-21,44,-21,44,21,16,21,3,47,-50,47,-50,14,-62,14,-62,-16],
 [89,-37,123,-37,123,-21,175,-21,175,29,143,29,143,50,87,50,76,19,89,6],
 [211,-41,244,-41,244,-22,314,-22,326,-4,310,25,271,25,271,57,216,57,216,14,197,14,197,-9]
]
const arteries=[
 // Through roads and long quays. Several terminate at the water.
 [-454,-168,-348,-168,-292,-188,-206,-188,-148,-173,-71,-173,-21,-212,89,-212,155,-235,272,-235,351,-252,451,-252],
 [-434,-95,-366,-110,-320,-94,-299,-94,-299,-188,-333,-261,-411,-261],
 [-302,-54,-302,-16,-302,52,-333,106,-324,189,-359,273],
 [-259,-181,-259,-244,-214,-279,-121,-279,-66,-248,-36,-215],
 [-210,-184,-210,-146,-178,-113,-109,-113,-75,-93,-48,-93,-48,-174,-80,-209,-78,-254],
 [-151,-173,-151,-243,-125,-278],
 [14,-210,14,-257,51,-288,144,-288,155,-235,155,-153,174,-119,174,-84],
 [55,-210,55,-155,117,-155,155,-153,208,-207,316,-207],
 [79,-154,79,-108,113,-108],
 [254,-230,254,-160,254,-114],
 [351,-252,351,-211,351,-159,331,-159,317,-181,263,-181,253,-160],[-453,-161,-425,-95,-414,7],
 // Four river crossings and a spur off the east viaduct.
 [-177,-115,-177,-45,-147,-22,-113,-22,-80,-7,-36,-7,-16,0,0,0],
 [-147,-22,-147,18,-136,42,-136,87,-153,138,-200,171],
 [-17,102,15,144,14,218,49,287],
 [0,0,22,0,22,11,101,11,130,0,157,0,229,0,249,21,295,14],
 [153,-146,153,-11,138,9,138,107,173,149,173,208],
 [253,-114,253,-11,237,19,237,46],
 [282,13,282,76,262,95,262,182,300,224,356,224,430,208],
 // The south freight road and the switchbacks of the old quarry.
 [-453,111,-385,91,-326,101,-272,72,-217,72,-217,127,-196,175,-121,175,-78,158,-21,158,12,141,38,141,65,177,122,177,174,207,265,207],
 [-414,7,-414,97,-389,165,-391,234,-322,245,-278,219,-236,240,-172,240,-130,273,-65,273,11,217,98,217,128,251,210,251,267,286,395,286,431,247],
 [-271,74,-271,219],[-216,128,-271,139,-324,157],
 [-135,177,-171,210,-171,239],[-79,159,-79,241,-116,273],
 [13,111,67,171,67,218,68,263],[121,176,121,233],
 [199,208,199,251],[322,120,322,198,353,228,354,282]
]
function survey(n){
 const duel=n===2
 const rx=duel?ferry.rx:178+24*n,ry=duel?ferry.ry:Math.round(rx*310/460),scale=rx/460
 const unit=duel?1:scale
 const map={width:2*rx,height:2*ry}
 const points=arr=>{
  const out=[]
  for(let i=0;i<arr.length;i+=2)out.push({x:arr[i]*unit,y:arr[i+1]*unit})
  return out
 }
 const contours=(duel?ferry.banks:banks).map(points),onLand=inside(contours),lanes=[]
 function street(points,width){
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i]
   if(Math.hypot(a.x-b.x,a.y-b.y)>.2)lanes.push([a.x,a.y,b.x,b.y,width])
  }
 }
 if(duel){
  for(const [i,path] of ferry.streets.entries())street(points(path),[0,1,5,6,9].includes(i)?7.4:5.7)
  for(const walk of ferry.walks)lanes.push([...walk,3.2,true])
 }else{
  for(const [i,path] of arteries.entries())street(points(path),[0,2,10,12,13,16].includes(i)?7.4:5.7)
 }
 const rails=duel?ferry.rails.map(points):[
  [-457,-198,-342,-198,-274,-226,-121,-226,-42,-273,224,-273,349,-295,460,-295],
  [-378,-198,-369,-177,-369,-86],[-189,-224,-153,-201,-153,-134],
  [-458,144,-374,144,-298,185,-172,185,-74,211,0,252,174,274,313,252,460,252],
  [-300,186,-284,161,-284,52],[-76,212,-65,186,-65,91],
  [313,252,368,208,368,167],[205,-272,214,-225,214,-105]
 ].map(points)
 return {map,rx,ry,scale,contours,onLand,ground:onLand,lanes,street,rails,city:n,yards:[],sites:[],wrecks:[]}
}
export function districtAt(area,x,y){
 let best=Infinity,index=0
 for(const [i,p] of area.centers.entries()){
  const d=(x-p.x)**2+(y-p.y)**2
  if(d<best){best=d;index=i}
 }
 return area.zones[index]
}

function laneDistance(x,y,[a,b,c,d]){
 const dx=c-a,dy=d-b
 const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)))
 return {x:a+dx*t,y:b+dy*t,d:(x-a-dx*t)**2+(y-b-dy*t)**2}
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function dry(plan,x,y,pad=0){
 return Math.abs(x)+pad<plan.rx&&Math.abs(y)+pad<plan.ry&&
  plan.onLand(x-pad,y-pad)&&plan.onLand(x+pad,y-pad)&&plan.onLand(x-pad,y+pad)&&plan.onLand(x+pad,y+pad)
}

export function blueprint(plots){
 const n=plots.length,plan=survey(n)
 const {lanes,sites,street,wrecks}=plan
 plan.zones=plots.map(([i])=>districts[i])
 plan.centers=plots.map(([,x,y,a,b])=>({x:(x+a)/2,y:(y+b)/2}))
 if(n===2){
  // The unclaimed corners have their own industries even without extra HQs.
  for(const [id,x,y] of ferry.quarters){
   plan.centers.push({x,y})
   plan.zones.push(districts[id])
  }
 }
 const trunks=lanes.slice()
 const add=(x,y,kind,name)=>{
  const site={x,y,dx:0,offset:0,kind,name,id:sites.length}
  sites.push(site)
  return site
 }
 const number=i=>n===2?(i?' Ost':' West'):' '+(i+1)
 for(const [i,[,x,y]] of plots.entries())add(x,y,'hq','Hauptquartier'+number(i))
 for(const [i,[,,,x,y]] of plots.entries())add(x,y,'press','Kaserne'+number(i))
 for(const [i,[,,,,,x,y]] of plots.entries())add(x,y,'garage',n===2?(i?'Fahrzeugfabrik Süd':'Fahrzeugfabrik Nord'):'Fahrzeugfabrik'+number(i))
 if(n===2){
  // Keep the familiar duel IDs (cranes 6/7, foundry 8) and fixed landings.
  for(const {x,y,landing} of ferry.cranes)add(x,y,'crane',y<0?'Transportkran Nord':'Transportkran Süd').landing=landing
 }
 const mill=add(0,0,'mill','Panzerfabrik')
 mill.offset=-6
 // Connect each industrial block to existing streets. Reject shortcuts
 // across a basin, even if a quay on the other side is geographically close.
 for(let i=0;i<n;i++){
  const h=sites[i],p=sites[n+i],g=sites[2*n+i]
  street([h,p],6.6);street([h,g],6)
  for(const a of [h,p,g]){
   const link=trunks.map(l=>laneDistance(a.x,a.y,l)).sort((a,b)=>a.d-b.d)
    .find(v=>v.d<90**2&&[.2,.4,.6,.8,1].every(t=>dry(plan,a.x+(v.x-a.x)*t,a.y+(v.y-a.y)*t,1)))
   if(link&&link.d>9)street([a,link],4.6)
  }
 }
 for(const s of sites){
  if(s===mill||s.kind==='crane')continue
  let best=-Infinity
  for(const [dx,offset] of [[0,-7],[-7,0],[7,0],[0,7]]){
   const x=s.x+dx,y=s.y+offset
   if(!dry(plan,x,y,3))continue
   let gap=Infinity
   for(const l of lanes)gap=Math.min(gap,laneDistance(x,y,l).d)
   // A diagonal exit needs the full vehicle clearance past a corner.
   if(s.id<n&&[sites[n+s.id],sites[2*n+s.id]].some(g=>dx*(g.x-s.x)+offset*(g.y-s.y)>0))gap-=100
   if(gap>best){best=gap;s.dx=dx;s.offset=offset}
  }
 }
 // Park each salvage buggy on the approach to its garage. Reserve the
 // same distance along that road for a squad sent to recover it.
 for(let i=0;i<n;i++){
  const h=sites[i],g=sites[n*2+i],t=72/distance(h,g)
  wrecks.push({x:h.x+t*(g.x-h.x),y:h.y+t*(g.y-h.y),id:-1-i})
 }
 if(n===2)return plan
 // Cranes span real water. Each endpoint must be inland, away from
 // structures and sufficiently separated from the other loading areas.
 const occupied=sites.flatMap(s=>[s,{x:s.x+s.dx,y:s.y+s.offset}])
 occupied.push(...wrecks)
 const free=(x,y,r)=>dry(plan,x,y,4)&&!occupied.some(s=>(x-s.x)**2+(y-s.y)**2<r*r)
 const rand=randomStream(755+n)
 const crossings=[]
 for(let j=0;j<3200;j++){
  const x=(rand()-.5)*plan.map.width,y=(rand()-.5)*plan.map.height*.65
  if(!free(x,y,13))continue
  const side=j%4,dx=[0,0,-1,1][side],dy=[-1,1,0,0][side]
  if(plan.onLand(x+dx*11,y+dy*11))continue
  for(let r=23;r<136;r+=3){
   const dest={x:x+dx*r,y:y+dy*r}
   if(!plan.onLand(dest.x,dest.y))continue
   if(free(dest.x+dx*6,dest.y+dy*6,14))crossings.push({x,y,landing:{x:dest.x+dx*6,y:dest.y+dy*6}})
   break
  }
 }
 for(let i=0;i<n;i++){
  let best=0,pick
  for(const c of crossings){
   const land=c.landing
   if(!free(c.x,c.y,13)||!free(land.x,land.y,13))continue
   let d=distance(c,land)*.19+10
   if(i)d+=Math.min(...sites.slice(3*n+1).map(a=>distance(c,a)))
   if(d>best){best=d;pick=c}
  }
  if(!pick)throw Error('Missing crane: '+n+'/'+i)
  const crane=add(pick.x,pick.y,'crane','Transportkran'+number(i))
  crane.landing=pick.landing
  occupied.push(crane,pick.landing)
 }
 return plan
}

// Develop parcels along a street, then fill in the back lots with smaller
// workshops. Service alleys and factory exits are kept navigable.
export function populate(plan){
 const {sites,lanes,yards,wrecks,city:n,rx,ry}=plan
 const rand=randomStream(8321*n+11)
 const reserved=[...sites,...wrecks,...sites.filter(s=>s.landing).map(s=>s.landing)]
 if(n===2)for(const o of sites)reserved.push({x:o.x+o.dx,y:o.y+o.offset})
 function lot(x,y,w,h,kind){
  const r=Math.hypot(w,h)+(n===2?.35:1)
  if(!dry(plan,x,y,n===2?Math.max(w,h)+.45:r))return false
  // A narrow slip can pass between the four corners of a plot.
  for(let u=-w;u<=w;u+=2)for(let v=-h;v<=h;v+=2)if(!plan.ground(x+u,y+v))return false
  if(reserved.some(o=>(x-o.x)**2+(y-o.y)**2<(r+(n===2?5:9))**2))return false
  if(yards.some(v=>Math.abs(v.x-x)<w+v.w+4&&Math.abs(v.y-y)<h+v.h+4))return false
  if(lanes.some(l=>laneDistance(x,y,l).d<(r+l[4]*.5+1)**2))return false
  const variant=Math.abs(Math.round(x*117+y*387))%1000
  // Workers' rows grew around the old ferry, the southern station and the
  // west bank. The inner quays have since converted to roofed market halls.
  const u=x/plan.scale,v=y/plan.scale
  const housing=((u+333)/114)**2+((v-160)/145)**2<1||
   ((u-68)/128)**2+((v-229)/79)**2<1||((u+131)/89)**2+((v+161)/64)**2<1
  if(housing&&variant%5)kind='tenement'
  else if((Math.abs(v)<65&&u>-194&&u<330)||kind==='depot'&&variant%2)kind='sheds'
  yards.push({x,y,w,h,kind,variant})
  return true
 }
 if(n===2){
  // Opportunistic infill alone tends to leave the four small islands bare.
  for(const lotSpec of ferry.blocks)lot(...lotSpec)
 }
 for(const [x,y,b,d] of lanes){
  const len=Math.hypot(b-x,d-y),ux=(b-x)/len,uy=(d-y)/len
  const face=Math.abs(ux)>.75
  for(const side of [-1,1]){
   const off=side*(15+rand()*7)
   const size=5.1+rand()*4
   for(let j=9;j<len;j+=size*2+10){
    const a=x+ux*j-uy*off,u=y+uy*j+ux*off
    const zone=districtAt(plan,a,u),kind=zone[2+Number(rand()>.56)]
    lot(a,u,face?size*1.2:size*.8,face?size*.8:size,kind)
   }
  }
 }
 for(let j=0;j<rx*ry/39;j++){
  const x=(rand()-.5)*2*rx,y=(rand()-.5)*2*ry
  const kind=districtAt(plan,x,y)[j%2+2],size=j<rx*ry/91?7+rand()*5:3.4+rand()*2.9
  const pick=rand()<.52||size>7?kind:['scrap','rock','slag','cargo'][j%4]
  lot(x,y,pick==='hull'?size*1.5:size,pick==='hull'?size*.61:size*(.65+rand()*.36),pick)
 }
 // Narrow double-fronted plots along the oldest streets, subdivided after
 // the rail yards closed. Keep the paved carriageways clear on both banks.
 for(const [x,y,a,b] of lanes){
  const length=Math.hypot(a-x,b-y),ux=(a-x)/length,uy=(b-y)/length
  const side=rand()<.5?1:-1
  for(let j=7;j<length-2;j+=13){
   const u=x+ux*j-uy*side*11,v=y+uy*j+ux*side*11
   if(Math.abs(v)>ry*.32&&Math.abs(u+rx*.71)>rx*.21&&Math.abs(u-rx*.14)>rx*.19)continue
   lot(u,v,4.2,3.8,rand()<.32?'shacks':'sheds')
  }
 }
 if(n===2){
  for(let i=0;i<2200;i++){
   const x=Math.round((rand()-.5)*rx*2),y=Math.round((rand()-.5)*ry*2)
   const kind=districtAt(plan,x,y)[2+i%2]
   lot(x,y,3.8,3.1,kind==='hull'?'cargo':kind)
  }
 }
}
