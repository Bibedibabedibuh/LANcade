import {fieldFor,clamp} from '../../public/chaosconquer/rules.js'

// Costs include the road bonus. The heuristic assumes asphalt all the way.
const paths=new WeakMap()
export function route(u,dest,field=fieldFor()){
 // Preserve exact distances on the straight roads. Raster diagonals alone
 // would penalise players based on the orientation of their street.
 const steps=Math.ceil(Math.hypot(u.x-dest.x,u.y-dest.y)*2)
 let direct=steps>0
 for(let i=1;i<=steps;i++){
  const x=u.x+(dest.x-u.x)*i/steps,y=u.y+(dest.y-u.y)*i/steps
  if(!field.isClear(x,y,u.k<2)||!field.road(x,y)){direct=false;break}
 }
 if(direct)return [{x:dest.x,y:dest.y}]
 if(!paths.has(field))paths.set(field,search(field))
 return paths.get(field)(u,dest)
}
function search({isClear,road,rx,ry}){
const W=2*rx+1,size=W*(2*ry+1)
const key=(x,y)=>Math.round(x)+rx+(Math.round(y)+ry)*W
const X=i=>i%W-rx,Y=i=>Math.floor(i/W)-ry
const grid=[false,true].map(foot=>Float32Array.from({length:size},(_,i)=>
 isClear(X(i),Y(i),foot)?road(X(i),Y(i))?1:1.22:0))
const cost=new Float64Array(size),via=new Int32Array(size)
function snap(field,x,y){
 const k=key(clamp(x,-rx,rx),clamp(y,-ry,ry))
 if(field[k])return k
 let best=Infinity,index
 for(let i=0;i<size;i++)if(field[i]){
  const d=(X(i)-x)**2+(Y(i)-y)**2
  if(d<best){best=d;index=i}
 }
 return index
}
function push(q,node){
 let i=q.length
 while(i){
  const parent=(i-1)>>1
  if(q[parent].f<=node.f)break
  q[i]=q[parent];i=parent
 }
 q[i]=node
}
function pop(q){
 const head=q[0],last=q.pop()
 if(q.length){
  let i=0
  while(i*2+1<q.length){
   let child=i*2+1
   if(child+1<q.length&&q[child+1].f<q[child].f)child++
   if(last.f<=q[child].f)break
   q[i]=q[child];i=child
  }
  q[i]=last
 }
 return head
}
return function find(u,dest){
 const field=grid[+(u.k<2)]
 const start=snap(field,u.x,u.y),goal=snap(field,dest.x,dest.y)
 const q=[{i:start,g:0,f:0}],tx=X(goal),ty=Y(goal)
 cost.fill(Infinity);cost[start]=0
 while(q.length){
  const {i,g}=pop(q)
  if(g!==cost[i])continue
  if(i===goal){
   const path=[]
   for(let j=i;j!==start;j=via[j])path.push({x:X(j),y:Y(j)})
   return path.reverse()
  }
  const x=X(i),y=Y(i)
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
   if(!(dx||dy)||Math.abs(x+dx)>rx||Math.abs(y+dy)>ry)continue
   const j=i+dx+dy*W
   if(!field[j]||!field[i+dx]||!field[i+dy*W])continue
   const next=g+field[i]*(dx&&dy?Math.SQRT2:1)
   if(next>=cost[j]-1e-8)continue
   const a=Math.abs(tx-x-dx),b=Math.abs(ty-y-dy)
   cost[j]=next;via[j]=i
   push(q,{i:j,g:next,f:next+Math.max(a,b)+.41421356*Math.min(a,b)})
  }
 }
 return []
}
}
