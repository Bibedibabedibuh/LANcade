import {C,SIZE,power,towers,units} from './rules.js'
import {center,edgeDistance,entrances,width} from './defense.js'

// Half-tile lattice, plus a walkable deployment ring around the build area.
const side=SIZE*2+3
const index=(x,y)=>(Math.round(y*2)+2)*side+Math.round(x*2)+2
const points=Array.from({length:side*side},(_,i)=>({x:(i%side-2)/2,y:(Math.floor(i/side)-2)/2}))
const neighbours=points.map(({x,y},i)=>{
 const list=[]
 for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]]){
  if(x+dx/2< -1||x+dx/2>SIZE||y+dy/2< -1||y+dy/2>SIZE)continue
  list.push({to:i+dx+dy*side,step:dx&&dy?Math.SQRT1_2:.5,
   corner:dx&&dy?[i+dx,i+dy*side]:null})
 }
 return list
})
export const barrier=b=>b.k===16||b.k===17
export const resource=b=>[1,2,3,20].includes(b.k)
export const rangeOf=u=>u.stats?.range??u.summon?.reach??units[u.k][7]
export function entry(edge,slot=C){
 const [x,y]=entrances[edge]
 return edge%2?{x:slot,y:y+(edge===3?1:-1)}:{x:x+(edge===2?1:-1),y:slot}
}
export function terrain(base){
 const solid=new Uint8Array(points.length),walls=new Map()
 for(const b of base){
  if(!b.hp||b.k===18)continue
  if(barrier(b)){
   if(power(b))walls.set(index(b.x,b.y),b)
   continue
  }
  const c=center(b),r=(width(b.k)-1)/2
  // Keep the outside half tile open for lanes between adjacent buildings.
  for(let x=c.x-r;x<=c.x+r;x+=.5)for(let y=c.y-r;y<=c.y+r;y+=.5)solid[index(x,y)]=1
 }
 // Seal seams, including a diagonal junction. A destroyed segment opens
 // both adjacent seams on the next search.
 for(const [i,b] of [...walls])for(const offset of [1,side,side+1,side-1]){
  if(walls.has(i+2*offset))walls.set(i+offset,b)
 }
 return {solid,walls}
}

// A* with stable tie breaking. End at the first square in attack range.
// Each search owns its queue, so preview and simulation share no route state.
export function route(grid,start,target,range,breach=false){
 const {solid,walls}=grid
 const first=index(start.x,start.y),cost=new Float64Array(points.length).fill(Infinity)
 const parent=new Int16Array(points.length),queue=[]
 const less=(a,b)=>a.score<b.score||a.score===b.score&&a.id<b.id
 let serial=0
 function push(i,g){
  const node={i,g,id:serial++,score:g+Math.max(0,edgeDistance(points[i],target)-range)}
  let j=queue.length
  while(j>0){
   const up=(j-1)>>1
   if(!less(node,queue[up]))break
   queue[j]=queue[up];j=up
  }
  queue[j]=node
 }
 function pop(){
  const head=queue[0],tail=queue.pop()
  if(queue.length){
   let j=0
   while(j*2+1<queue.length){
    let child=j*2+1
    if(child+1<queue.length&&less(queue[child+1],queue[child]))child++
    if(!less(queue[child],tail))break
    queue[j]=queue[child];j=child
   }
   queue[j]=tail
  }
  return head
 }
 cost[first]=0;push(first,0)
 while(queue.length){
  const {i,g}=pop()
  if(g!==cost[i])continue
  if(edgeDistance(points[i],target)<=range+1e-6){
   const path=[]
   if(i===first&&edgeDistance(start,target)>range)return [points[i]]
   for(let j=i;j!==first;j=parent[j])path.push({...points[j],wall:walls.get(j)})
   return path.reverse()
  }
  for(const {to,step,corner} of neighbours[i]){
   if(solid[to]||corner?.some(j=>solid[j]||walls.has(j)))continue
   const penalty=walls.has(to)&&!walls.has(i)?(breach?1:6):0
   const next=g+step+penalty
   if(next>=cost[to])continue
   cost[to]=next;parent[to]=i;push(to,next)
  }
 }
 return []
}

export function acquire(base,u,grid){
 const candidates=base.filter(b=>b.hp>0&&!barrier(b)&&b.k!==18)
 const nearest=(a,b)=>edgeDistance(u,a)-edgeDistance(u,b)
 if(u.k===5&&grid.walls.size){
  // Sappers seek an actual obstruction on a route to a nearby structure.
  const obstructions=candidates.sort(nearest).slice(0,5).map(b=>
   route(grid,u,b,rangeOf(u),true).find(n=>n.wall)?.wall).filter(Boolean)
  if(obstructions.length)return obstructions.sort(nearest)[0]
 }
 const prefer=u.order===1?resource:u.order===2?b=>towers.includes(b.k):
  u.order===3||u.order===0?b=>!b.k:u.k===4?resource:u.k===1?b=>towers.includes(b.k):()=>true
 let best,preferred
 for(const b of candidates){
  if(!best||nearest(b,best)<0)best=b
  if(prefer(b)&&(!preferred||nearest(b,preferred)<0))preferred=b
 }
 return preferred??best
}

// Stop on the range boundary, including fractional ranges between A* nodes.
// The footprint is square, so the distance to its centre is not a valid proxy.
function inReach(start,end,target,range){
 const at=f=>({x:start.x+(end.x-start.x)*f,y:start.y+(end.y-start.y)*f})
 let lo=0,hi=1
 for(let i=0;i<20;i++){
  const mid=(lo+hi)/2
  if(edgeDistance(at(mid),target)>range)lo=mid
  else hi=mid
 }
 return at(hi)
}
export function direct(start,target,range){
 if(edgeDistance(start,target)<=range)return {x:start.x,y:start.y}
 return inReach(start,center(target),target,range)
}
export function attackPlan(grid,u,target){
 const range=rangeOf(u)
 if(edgeDistance(u,target)<=range)return []
 if(u.k>=10)return [direct(u,target,range)]
 const path=route(grid,u,target,range,u.k===5||u.k===6)
 const wall=path.find(q=>q.wall)?.wall
 const aim=wall??target
 const stop=path.findIndex(q=>edgeDistance(q,aim)<=range+1e-6)
 if(stop>=0){
  path.length=stop+1
  const from=stop?path[stop-1]:u
  path[stop]=edgeDistance(from,aim)<=range?{x:from.x,y:from.y}:inReach(from,path[stop],aim,range)
  if(wall)path[stop].wall=wall
 }
 return path
}
export function scout(base,k,edge,order,slot=C,stats){
 const grid=terrain(base),start={...entry(edge,slot),k,order,...(stats?{stats}:{})}
 const target=acquire(base,start,grid)
 if(!target)return
 const path=attackPlan(grid,start,target),stop=path.findIndex(n=>n.wall)
 const wall=path[stop]?.wall??(barrier(target)?target:null)
 return {k,target,wall,points:[start,...(stop>=0?path.slice(0,stop+1):path)]}
}
