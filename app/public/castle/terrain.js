import {buildRestriction} from './enfos.js'
// Each bit of a transition mask denotes a corner, NW, NE, SW, SE.
export const SIZE=32
function samples(lines,cols,rows){
 const stride=cols+1,grid=new Uint8Array(stride*(rows+1)).fill(80)
 for(const line of lines)for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy
  const x0=Math.max(0,Math.floor((Math.min(a.x,b.x)-80)/SIZE)),x1=Math.min(cols,Math.ceil((Math.max(a.x,b.x)+80)/SIZE))
  const y0=Math.max(0,Math.floor((Math.min(a.y,b.y)-80)/SIZE)),y1=Math.min(rows,Math.ceil((Math.max(a.y,b.y)+80)/SIZE))
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const k=y*stride+x,u=x*SIZE-a.x,v=y*SIZE-a.y
   const t=Math.max(0,Math.min(1,(u*dx+v*dy)/len))
   grid[k]=Math.min(grid[k],4*Math.round(Math.hypot(u-dx*t,v-dy*t)/4))
  }
 }
 return k=>[grid[k],grid[k+1],grid[k+stride],grid[k+stride+1]]
}
function river({W,H}){
 return Array.from({length:Math.ceil((H>W?W:H)/19)+2},(_,i)=>{
  const offset=Math.sin(i*.205)*106+Math.cos(i*.431)*18
  return H>W?{x:i*19,y:H*.41+offset}:{x:W*.19+offset,y:i*19}
 })
}
function random(seed){
 return ()=>((seed=seed*16807%2147483647)/2147483647)
}
export function tileMap(map,land){
 const cols=Math.ceil(map.W/SIZE),rows=Math.ceil(map.H/SIZE)
 const ids=new Uint16Array(cols*rows),types=[],lookup=new Map(),rnd=random(438)
 const roadAt=samples(map.roads??map.paths,cols,rows)
 const waterAt=!map.relief&&[0,3,5].includes(land)&&samples([river(map)],cols,rows)
 const linkAt=map.link&&samples([map.link],cols,rows)
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  const k=y*(cols+1)+x,road=roadAt(k),water=waterAt&&waterAt(k),link=linkAt&&linkAt(k)
  const type={variant:Math.floor(rnd()*24)}
  if(Math.min(...road)<52)type.road=Math.max(...road)<=32?[0,0,0,0]:road
  if(link&&Math.min(...link)<50)type.link=link
  if(water&&Math.min(...water)<64)type.water=water
  const edge=type.road?.some(Boolean)||type.link||type.water
  if(edge)type.variant%=2
  const key=[type.variant,type.road,type.link,type.water].join('|')
  if(!lookup.has(key)){lookup.set(key,types.length);types.push(type)}
  ids[y*cols+x]=lookup.get(key)
 }
 return {cols,rows,types,ids,land,end:map.end,relief:map.relief,canopy:map.canopy}
}
export function groundCodes(grid,sites=[]){
 const {land,cols,rows,types,ids,end}=grid,stride=cols+1
 const corners=new Uint8Array(stride*(rows+1)),water=new Uint8Array(corners.length)
 const ridge=new Uint8Array(corners.length)
 for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
  const t=types[ids[Math.min(rows-1,y)*cols+Math.min(cols-1,x)]]
  const k=y*stride+x,j=(x===cols?1:0)+(y===rows?2:0)
  const road=t.road?.[j]??80,stream=t.water?.[j]??80,link=t.link?.[j]??80
  if(grid.relief){
   const cell=grid.relief[k],material=cell>>5
   if(grid.canopy.has(k))corners[k]=2
   else if(cell&16)water[k]=1
   else if(material===7)ridge[k]=1
   else if(road<45||cell&8||material<3)corners[k]=1
   else if(material===6)corners[k]=3
  }else if(road<45||link<45)corners[k]=1
  else if(stream<52)water[k]=1
  else if(road>=76&&link>=70&&stream>=65){
   const edge=Math.min(x,y,cols-x,rows-y)
   const clump=Math.sin(x*.45+y*.14)+Math.sin(y*.62-x*.31)+.75*Math.cos(x*.88+y*.5)
   if((clump>1.56||edge<1||edge<4&&clump>.05)&&Math.hypot(x*SIZE-end.x,y*SIZE-end.y)>352){
    if(land>=3||Math.sin(x*.14-y*.19)>.8)ridge[k]=1
    else corners[k]=2
   }else if(clump<-.92)corners[k]=3
  }
 }
 // Optional clearing for terrain previews.
 for(const {x,y} of sites){
  const cx=Math.round(x/SIZE),cy=Math.round(y/SIZE)
  for(let j=Math.max(0,cy-1);j<=Math.min(rows,cy+1);j++)for(let i=Math.max(0,cx-1);i<=Math.min(cols,cx+1);i++){
   const k=j*stride+i
   ridge[k]=0
   if(water[k]){water[k]=0;corners[k]=1}
   if(corners[k]>1)corners[k]=0
  }
 }
 // Trees border grass, cliffs and banks border bare earth. Keep a shoulder
 // between the two transitions, including on diagonal seams.
 const around=(k,fn)=>{
  const x=k%stride,y=Math.floor(k/stride)
  for(let j=Math.max(y-1,0);j<=Math.min(y+1,rows);j++)
   for(let i=Math.max(x-1,0);i<=Math.min(x+1,cols);i++)fn(j*stride+i)
 }
 for(let k=0;k<corners.length;k++)if(ridge[k]||water[k]){
  if(ridge[k])around(k,j=>{if(water[j]||corners[j]===1)ridge[k]=0})
 }
 for(let k=0;k<corners.length;k++)if(ridge[k]||water[k])around(k,j=>{corners[j]=1})
 for(let k=0;k<corners.length;k++)if(corners[k]===1||corners[k]===2)around(k,j=>{
  if(corners[j]===3||corners[k]===1&&corners[j]===2)corners[j]=0
 })
 // Only deepen cells with an unbroken rim on all eight sides. A corner
 // belongs to up to four tiles, including the diagonally opposite one.
 const codes=corners.map((v,k)=>water[k]?2:ridge[k]?8:[6,4,7,5][v])
 for(let k=0;k<codes.length;k++){
  const waterCell=water[k],roadCell=corners[k]===1&&!ridge[k]&&!waterCell
  if(!waterCell&&!roadCell)continue
  let inside=true
  around(k,j=>{
   if(waterCell?!water[j]:corners[j]!==1||water[j]||ridge[j])inside=false
  })
  if(inside)codes[k]=waterCell?1:3
 }
 return codes
}

// The server and the local build overlay sample exactly the same corner grid.
const cache=new WeakMap()
export function terrainFor(map){
 if(!cache.has(map)){
  const grid=tileMap(map,map.land??0)
  cache.set(map,{stride:grid.cols+1,codes:groundCodes(grid,map.clearings)})
 }
 return cache.get(map)
}
export function terrainBlock(map,p){
 if(map.relief)return buildRestriction(map,p)
 const {stride,codes}=terrainFor(map),center=p.y/SIZE*stride+p.x/SIZE
 for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
  const code=codes[center+y*stride+x]
  if(code<=2)return 'Kein Bau auf Wasser'
  if(code===7)return 'Bäume versperren den Bauplatz'
  if(code===8)return 'Felsen versperren den Bauplatz'
 }
}
