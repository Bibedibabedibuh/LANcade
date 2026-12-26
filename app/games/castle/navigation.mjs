import {flow,cellId,cellCenter,nextCell,inField} from '../../public/castle/labyrinth.js'
import {SIZE,terrainFor} from '../../public/castle/terrain.js'
import {distance,workPoint} from '../../public/castle/rules.js'
import {bodyRadius as radius} from '../../public/castle/units.js'

// Half tiles leave room for two lanes on a bridge. Each node represents
// the whole square round it, including clearance for a unit's feet.
const step=SIZE/2
const dirs=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]]
const flying=a=>a.skin!=null&&a.k===4
// Movement only. Keep the summon solid for other heroes and melee traces.
const ownFollower=(h,p)=>h.skills&&p.owner===h.id&&(p.k===0||p.k===7&&h.k===2)
const friendly=a=>a.skills||a.owner!=null
const passThrough=(a,b)=>ownFollower(a,b)||ownFollower(b,a)
const d2=(x,y)=>x*x+y*y
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi))

// Supercover traversal. A diagonal must clear both adjacent cells as well.
function clear(mask,w,a,b){
 const x=a.x/step+.5,y=a.y/step+.5
 const dx=(b.x-a.x)/step,dy=(b.y-a.y)/step
 let i=Math.floor(x),j=Math.floor(y)
 const ex=Math.floor(b.x/step+.5),ey=Math.floor(b.y/step+.5)
 const sx=Math.sign(dx),sy=Math.sign(dy)
 const ux=dx?1/Math.abs(dx):Infinity,uy=dy?1/Math.abs(dy):Infinity
 let tx=dx?(sx>0?i+1-x:x-i)*ux:Infinity,ty=dy?(sy>0?j+1-y:y-j)*uy:Infinity
 while(i!==ex||j!==ey){
  if(i!==ex&&j!==ey&&Math.abs(tx-ty)<1e-8){
   if(mask[j*w+i+sx]||mask[(j+sy)*w+i])return false
   i+=sx;j+=sy;tx+=ux;ty+=uy
  }else if(j===ey||i!==ex&&tx<ty){i+=sx;tx+=ux}
  else{j+=sy;ty+=uy}
  if(mask[j*w+i])return false
 }
 return true
}

function push(heap,item){
 let i=heap.length
 while(i){
  const p=(i-1)>>1
  if(heap[p].priority<=item.priority)break
  heap[i]=heap[p];i=p
 }
 heap[i]=item
}
function pop(heap){
 const first=heap[0],tail=heap.pop()
 if(heap.length){
  let i=0
  while(i*2+1<heap.length){
   let child=i*2+1
   if(child+1<heap.length&&heap[child+1].priority<heap[child].priority)child++
   if(heap[child].priority>=tail.priority)break
   heap[i]=heap[child];i=child
  }
  heap[i]=tail
 }
 return first
}

// A* over eight directions. A blocked or isolated destination resolves to
// the nearest reachable node, never a jump across the obstacle.
function search(mask,w,start,goal){
 const gx=goal%w,gy=Math.floor(goal/w),heap=[]
 const cost=new Int32Array(mask.length),parent=new Int32Array(mask.length)
 const h=mask.length/w
 // Find the goal's free rim first. Searching the whole map every time a
 // hero clicks the centre of a castle or a river would stall a LAN tick.
 let rim=0
 if(mask[goal]){
  rim=Infinity
  for(let r=1;r*r<=rim&&r<Math.max(w,h);r++){
   for(let j=Math.max(-gy,-r);j<=Math.min(h-gy-1,r);j++)for(let i=Math.max(-gx,-r);i<=Math.min(w-gx-1,r);i++){
    if((Math.abs(j)===r||Math.abs(i)===r)&&!mask[goal+j*w+i])rim=Math.min(rim,d2(i,j))
   }
  }
 }
 let best=start,closest=Infinity
 push(heap,{k:start,g:1,priority:0});cost[start]=1
 while(heap.length){
  const {k,g}=pop(heap)
  if(cost[k]!==g)continue
  const x=k%w,y=Math.floor(k/w),d=d2(x-gx,y-gy)
  if(d<closest){closest=d;best=k}
  if(d<=rim)break
  for(const [dx,dy] of dirs){
   const u=x+dx,v=y+dy,n=k+dx+dy*w
   if(u<0||u>=w||v<0||v>=h||mask[n])continue
   if(dx&&dy&&(mask[k+dx]||mask[k+dy*w]))continue
   const next=g+(dx&&dy?14:10)
   if(cost[n]&&cost[n]<=next)continue
   const ax=Math.abs(u-gx),ay=Math.abs(v-gy)
   cost[n]=next;parent[n]=k
   push(heap,{k:n,g:next,priority:next+10*Math.max(ax,ay)+4*Math.min(ax,ay)})
  }
 }
 const path=[]
 for(let k=best;k!==start;k=parent[k])path.push({x:k%w*step,y:Math.floor(k/w)*step})
 return path.reverse()
}

export class Navigation{
 constructor(map,team){
  this.map=map;this.team=team
  // Only a junction with distinct incoming AND outgoing roads is a crossing.
  this.crossings=new Set()
  for(const [i,path] of map.paths.entries())for(const other of map.paths.slice(i+1)){
   for(let j=1;j<path.length-1;j++){
    const k=other.indexOf(path[j])
    if(k>0&&path[j-1]!==other[k-1]&&path[j+1]!==other[k+1])this.crossings.add(path[j])
   }
  }
  this.w=Math.ceil(map.W/step)+1
  const {stride,codes}=terrainFor(map)
  this.base=new Uint8Array(this.w*(Math.ceil(map.H/step)+1))
  const {end}=map
  // Outer edges of the blocked keep cells. A siege blow ends at the
  // facing wall, never at the keep's centre or behind the keep.
  this.wall={
   left:(Math.ceil((end.x-66)/step)-.5)*step-.01,
   right:(Math.floor((end.x+66)/step)+.5)*step,
   top:(Math.ceil((end.y-104)/step)-.5)*step-.01,
   bottom:(Math.floor((end.y+48)/step)+.5)*step
  }
  for(let k=0;k<this.base.length;k++){
   const x=k%this.w,y=Math.floor(k/this.w)
   // CV4 corners are the centres of terrain features, shared by four tiles.
   if(map.relief)this.base[k]=Number(map.blocked(x,y))
   else for(let j=y>>1;j<=(y+1)>>1;j++)for(let i=x>>1;i<=(x+1)>>1;i++){
    const c=codes[j*stride+i]
    if(c<=2||c>=7)this.base[k]=1
   }
   if(x*step>this.wall.left&&x*step<this.wall.right&&y*step>this.wall.top&&y*step<this.wall.bottom)this.base[k]=1
  }
  this.refresh()
  this.begin()
 }
 refresh(){
  if(this.map.field){
   this.cost=flow(this.map.field,this.team.buildings)
   this.turns=new WeakMap()
   this.claims=new Map()
  }
  this.count=this.team.buildings.length
  this.mask=this.base.slice()
  const plots=new Set(this.team.buildings.map(b=>this.index(b)))
  for(const b of this.team.buildings){
   const center=this.index(b)
   for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)this.mask[center+j*this.w+i]=1
  }
  // Open only the common edges of neighbouring 64px plots. Keep terrain,
  // buildings' solid cores and melee line-of-sight checks unchanged.
  this.heroMask=this.mask.slice()
  for(const center of plots)for(const axis of [1,this.w]){
   if(!plots.has(center+axis*4))continue
   for(let j=-2;j<=2;j++){
    const k=center+axis*2+j*(axis===1?this.w:1)
    this.heroMask[k]=this.base[k]
   }
  }
  this.routes=new WeakMap()
  this.wait=new WeakMap()
  this.assaults=new WeakMap()
  this.turn=0
 }
 begin(){
  if(this.count!==this.team.buildings.length)this.refresh()
  this.turn++
  // Switch to closer spacing only on crowded roads. Hysteresis keeps a
  // column moving while the existing queue clears.
  this.crowded=this.team.mobs.length>=(this.crowded?85:120)||this.team.portalQueue?.waiting.length>=40
  this.origins=new WeakMap()
  // Only enemies are numerous. Rebuild their broad phase each tick, then
  // retain both occupied cells of each movement until the tick ends.
  this.bins=null
  this.indexed=0
  if(this.team.mobs.length>=24){
   this.bins=new Map()
   this.addArrivals()
  }
 }
 bin(p){return (p.y>>6)*128+(p.x>>6)}
 addArrivals(){
  while(this.indexed<this.team.mobs.length){
   const a=this.team.mobs[this.indexed++]
   this.register(a,this.bin(a))
  }
 }
 register(a,key){
  const bin=this.bins.get(key)
  if(bin)bin.push(a)
  else this.bins.set(key,[a])
 }
 candidates(a,b,r){
  if(!this.bins)return this.team.mobs
  this.addArrivals()
  const nearby=this.local??=[]
  nearby.length=0
  // Max body radius 19, plus diagonal and previous-tick movement.
  const pad=r+20
  const x0=(Math.min(a.x,b.x)-pad)>>6,x1=(Math.max(a.x,b.x)+pad)>>6
  const y0=(Math.min(a.y,b.y)-pad)>>6,y1=(Math.max(a.y,b.y)+pad)>>6
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const units=this.bins.get(y*128+x)
   if(units)nearby.push(...units)
  }
  return nearby
 }
 index(p){return Math.round(p.y/step)*this.w+Math.round(p.x/step)}
 free(p,air=false,mask=this.mask){
  return p.x>=0&&p.x<=this.map.W&&p.y>=0&&p.y<=this.map.H&&(air||!mask[this.index(p)])
 }
 clear(a,b,mask=this.mask){
  return this.free(b,false,mask)&&clear(mask,this.w,a,b)
 }
 wallPoint(a){
  const w=this.wall
  return {x:clamp(a.x,w.left,w.right),y:clamp(a.y,w.top,w.bottom)}
 }
 // Local multi-goal search. A unit needs a clear strike from a free spot,
 // not a route to the (occupied) centre of the keep or the defender.
 assaultPlan(m,target,reach){
  const wall=target===this.wall,r=radius(m)
  const box=wall?target:{left:target.x,right:target.x,top:target.y,bottom:target.y}
  const pitch=8,pad=wall?104:80
  const x0=Math.floor(Math.min(box.left-pad,m.x-32)/pitch)*pitch
  const y0=Math.floor(Math.min(box.top-pad,m.y-32)/pitch)*pitch
  const w=Math.ceil((Math.max(box.right+pad,m.x+32)-x0)/pitch)+1
  const h=Math.ceil((Math.max(box.bottom+pad,m.y+32)-y0)/pitch)+1
  const occupied=new Uint8Array(w*h),reserved=new Uint8Array(w*h)
  const cost=new Uint16Array(w*h),parent=new Uint16Array(w*h)
  const pos=k=>({x:x0+k%w*pitch,y:y0+Math.floor(k/w)*pitch})
  const index=p=>Math.round((p.y-y0)/pitch)*w+Math.round((p.x-x0)/pitch)
  function mark(grid,p,limit){
   const x=(p.x-x0)/pitch,y=(p.y-y0)/pitch,d=limit/pitch
   for(let j=Math.max(0,Math.ceil(y-d));j<=Math.min(h-1,y+d);j++)
    for(let i=Math.max(0,Math.ceil(x-d));i<=Math.min(w-1,x+d);i++)
     if(d2(i-x,j-y)<d*d)grid[j*w+i]=1
  }
  for(const list of [this.team.heroes,this.team.mobs,this.team.pets])for(const other of list){
   if(other===m||other.hp<=0||other.dead||other.life===0||flying(other))continue
   const gap=r+radius(other)
   mark(occupied,other,gap+.6)
   const plan=this.assaults.get(other)
   if(plan?.target===target&&plan.goal&&plan.until>=this.turn)mark(reserved,plan.goal,gap)
  }
  // When the front is packed, send part of the column around the corners
  // before the side ranks seal off a narrow passage behind the keep.
  const flank=wall&&m.id%3===0&&this.team.mobs.filter(a=>a.atGate&&a.hp>0).length>=5
  const dx=m.x-this.map.end.x,dy=m.y-this.map.end.y
  const rear=flank?this.wallPoint({x:this.map.end.x-dx*2,y:this.map.end.y-dy*2}):null
  const start=index(m),heap=[{k:start,priority:0,g:1}]
  let fallback
  cost[start]=1
  while(heap.length){
   const {k,g}=pop(heap)
   if(g!==cost[k])continue
   const p=k===start?m:pos(k),contact=wall?this.wallPoint(p):target
   const gap=distance(p,contact)
   if(k!==start&&!reserved[k]&&gap<=reach&&(!wall||gap>=r)&&this.strikeClear(m,contact,p)){
    if(!fallback)fallback=k
    if(!rear||distance(contact,rear)<50){fallback=k;break}
   }
   for(const [dx,dy] of dirs){
    const n=k+dy*w+dx
    if(n<0||n>=w*h||k%w+dx<0||k%w+dx>=w||occupied[n])continue
    const next=g+(dx&&dy?14:10)+(reserved[n]?12:0)
    if(cost[n]&&cost[n]<=next)continue
    const q=pos(n)
    if(!this.clear(p,q)||k===start&&this.occupied(m,q))continue
    const remaining=distance(q,rear??(wall?this.wallPoint(q):target))-reach
    parent[n]=k;cost[n]=next
    push(heap,{k:n,g:next,priority:next+Math.max(0,remaining)*10/pitch})
   }
  }
  if(fallback!=null){
   const path=[]
   for(let i=fallback;i!==start;i=parent[i])path.push(pos(i))
   return {path,goal:path[0],flank}
  }
 }
 surround(m,target,speed,reach){
  let plan=this.assaults.get(m)
  if(plan?.target!==target||plan.until<this.turn||target!==this.wall&&distance(plan.origin,target)>12){
   const route=this.assaultPlan(m,target,reach)
   plan={target,origin:{x:target.x,y:target.y},until:this.turn+(route?.flank?110:route?55:(this.team.mobs.length>120?12:5)+m.id%4),...route}
   this.assaults.set(m,plan)
  }
  if(!plan.goal)return false
  const path=plan.path
  // Skip redundant nodes only when the entire shortcut is still free.
  for(let i=Math.max(0,path.length-12);i<path.length;i++){
   const p=path[i]
   if(!this.clear(m,p)||this.occupied(m,p))continue
   if(!this.advance(m,p,speed*.1))continue
   path.length=i+Number(m.x!==p.x||m.y!==p.y)
   if(!path.length)this.assaults.delete(m)
   return true
  }
  this.assaults.delete(m)
  return false
 }
 // Test the line at the damage tick. Movement reservations from the
 // previous position must not intercept a blow after a unit has left.
 strikeClear(a,target,from=a){
  if(this.count!==this.team.buildings.length)this.refresh()
  if(flying(target)||!this.free(from)||!this.clear(from,target))return false
  const dx=target.x-from.x,dy=target.y-from.y,len=d2(dx,dy)
  if(!len)return true
  const {heroes,pets}=this.team
  for(const list of [heroes,this.candidates(from,target,2),pets])for(const unit of list){
   if(unit===a||unit===target||unit.dead||unit.hp<=0||unit.life===0||flying(unit))continue
   const x=unit.x-from.x,y=unit.y-from.y
   const dot=x*dx+y*dy
   if(dot<=0||dot>=len)continue
   const cross=x*dy-y*dx
   if(cross*cross<=(radius(unit)+2)**2*len)return false
  }
  return true
 }
 // Try a short step toward an open flank. When the destination is behind
 // terrain, normal pathfinding takes over instead of swinging through it.
 approach(a,target,speed,reach){
  const d=distance(a,target)
  // Stop within striking distance, even if a full tick would cross the target's body.
  if(d>reach&&d<=reach+speed*.1&&this.advance(a,target,Math.min(speed*.1,d-reach+.1))){
   this.routes.delete(a)
   return
  }
  if(d<=reach){
   const angle=Math.atan2(a.y-target.y,a.x-target.x)
   const r=Math.min(reach-1,Math.max(d,radius(a)+radius(target)+4))
   for(const turn of [1,-1,2,-2,3,-3,4,-4]){
    const theta=angle+turn*Math.PI/8
    const p={x:target.x+Math.cos(theta)*r,y:target.y+Math.sin(theta)*r}
    if(!this.clear(a,p)||!this.strikeClear(a,target,p)||this.occupied(a,p))continue
    this.routes.delete(a)
    if(this.advance(a,p,speed*.1))return
   }
  }
  this.walk(a,target,speed)
 }
 // Compare relative trajectories, including movement already committed this
 // tick. Neither two fast units nor their interpolated sprites can swap sides.
 occupied(a,b,self=a){
  const air=flying(a),r=radius(a),dx=b.x-a.x,dy=b.y-a.y
  const {heroes,pets}=this.team
  for(const list of [heroes,this.candidates(a,b,r),pets])for(const other of list){
   if(other===self||other.dead||other.hp<=0||other.life===0||air!==flying(other)||passThrough(self,other))continue
   const min=r+radius(other)
   const start=this.origins.get(other)??other
   const x=a.x-start.x,y=a.y-start.y
   const vx=dx+start.x-other.x,vy=dy+start.y-other.y
   if(Math.abs(x)>min+Math.abs(vx)||Math.abs(y)>min+Math.abs(vy))continue
   const t=clamp(-(x*vx+y*vy)/(d2(vx,vy)||1),0,1)
   if(d2(x+vx*t,y+vy*t)<min*min-.001)return true
  }
  return false
 }
 place(a,origin,accept){
  const p={...a,x:origin.x,y:origin.y}
  const valid=()=>(!accept||accept(p))&&this.free(p,flying(a))&&
   (!this.cost||flying(a)||!inField(this.map.field,p)||this.cost[cellId(p)]>0)&&!this.occupied(p,p,a)
  if(valid())return {x:p.x,y:p.y}
  for(let r=16;r<=Math.max(this.map.W,this.map.H);r+=8){
   const count=Math.ceil(2*Math.PI*r/16)
   for(let j=0;j<count;j++){
    const angle=j*2*Math.PI/count
    p.x=origin.x+r*Math.cos(angle);p.y=origin.y+r*Math.sin(angle)
    if(valid())return {x:p.x,y:p.y}
   }
  }
  throw Error('Kein freier Startplatz')
 }
 route(a,goal,avoid){
  let mask=friendly(a)?this.heroMask:this.mask
  const start=this.index(a),end=this.index(goal)
  if(avoid){
   mask=mask.slice()
   for(const list of [this.team.heroes,this.team.mobs,this.team.pets])for(const b of list){
    if(b===a||b.dead||b.hp<=0||flying(b)||passThrough(a,b)||distance(a,b)>190)continue
    const radiusSum=radius(a)+radius(b)+4
    for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
     const x=Math.round(b.x/step)+i,y=Math.round(b.y/step)+j
     if(x>=0&&x<this.w&&d2(x*step-b.x,y*step-b.y)<radiusSum**2)mask[y*this.w+x]=1
    }
   }
   mask[start]=0
  }
  const path=search(mask,this.w,start,end)
  if(!mask[end]&&this.index(path.at(-1)??a)===end)path.push({x:goal.x,y:goal.y})
  for(const p of path){p.x=Math.min(p.x,this.map.W);p.y=Math.min(p.y,this.map.H)}
  // Shorten the path in small windows, without cutting blocked corners.
  const turns=[]
  for(let i=0;i<path.length;i++){
   let j=Math.min(i+19,path.length-1)
   while(j>i&&!clear(mask,this.w,turns.at(-1)??a,path[j]))j--
   turns.push(path[j]);i=j
  }
  const plan={end,turns,avoid}
  this.routes.set(a,plan)
  return plan
 }
 walk(a,goal,speed){
  const end=this.index(goal)
  let plan=this.routes.get(a)
  if(plan?.end!==end)plan=null
  if(!plan){
   if(this.clear(a,goal,friendly(a)?this.heroMask:this.mask)){
    plan={end,turns:[{x:goal.x,y:goal.y}]}
    this.routes.set(a,plan)
   }else plan=this.route(a,goal,false)
  }
  const target=plan.turns[0]
  if(!target){this.routes.delete(a);return true}
  if(!this.advance(a,target,speed*.1)){
   // Pass on the right so two walkers meeting head-on choose opposite
   // sides. If the shoulder is blocked, search again around nearby bodies.
   const angle=Math.atan2(target.y-a.y,target.x-a.x),amount=speed*.1
   if(distance(a,goal)>48){
    for(const turn of [.8,1.3,Math.PI/2]){
     const p={x:a.x+amount*Math.cos(angle+turn),y:a.y+amount*Math.sin(angle+turn)}
     if(this.advance(a,p,amount)){
      this.routes.delete(a)
      return false
     }
    }
   }
   if(!plan.avoid)this.route(a,goal,true)
   else this.routes.delete(a)
   return false
  }
  if(a.x!==target.x||a.y!==target.y)return false
  plan.turns.shift()
  if(!plan.turns.length){
   this.routes.delete(a)
   return true
  }
  return false
 }
 advance(a,target,amount){
  const d=distance(a,target)
  const p=d<=amount?target:{x:a.x+(target.x-a.x)*amount/d,y:a.y+(target.y-a.y)*amount/d}
  if(!(flying(a)?this.free(p,true):this.clear(a,p,friendly(a)?this.heroMask:this.mask))||this.occupied(a,p))return false
  if(this.bins&&a.skin!=null&&this.bin(p)!==this.bin(a))this.register(a,this.bin(p))
  this.origins.set(a,{x:a.x,y:a.y})
  a.x=p.x;a.y=p.y
  return true
 }
 // A unit wedged between two neighbours may have only a very narrow
 // opening. Try a tangent to each touching body, then the lane shoulders.
 // advance() still checks the swept segment and the terrain mask.
 slide(m,angle,amount,allowed){
  const stepAt=a=>{
   const p={x:m.x+Math.cos(a)*amount,y:m.y+Math.sin(a)*amount}
   return allowed(p)&&this.advance(m,p,amount)
  }
  if(stepAt(angle))return true
  const side=Math.PI/2
  // candidates() uses a shared buffer, so gather angles before advance().
  const options=[]
  for(const other of this.candidates(m,m,radius(m)+amount)){
   if(m===other||other.hp<=0||flying(m)!==flying(other))continue
   const gap=distance(m,other)-radius(m)-radius(other)
   if(gap>amount)continue
   const direction=Math.atan2(other.y-m.y,other.x-m.x)
   for(const a of [direction+side,direction-side]){
    if(Math.cos(a-angle)>.05)options.push(a)
   }
  }
  options.sort((a,b)=>Math.cos(b-angle)-Math.cos(a-angle))
  for(const a of options)if(stepAt(a))return true
  for(const offset of [.25,-.25,.65,-.65,1,-1,1.4,-1.4])if(stepAt(angle+offset))return true
  return false
 }
 // A shared reverse distance map serves both portals. Re-read the cell
 // after a knockback or when a tower has changed the route.
 crossField(m,speed){
  const field=this.map.field,cost=this.cost,id=cellId(m)
  if(!inField(field,m)){
   const x=clamp(Math.floor(m.x/64),field.left,field.right)
   const y=clamp(Math.floor(m.y/64),field.top,field.bottom)
   const target=x+y*26
   // A sidestep on the top boundary may leave a file just outside
   // the field. Approach the free edge before aiming at the centre.
   if(field.entries.includes(target)&&m.y<field.top*64&&this.advance(m,{x:m.x,y:m.y+speed*.1},speed*.1))return
   this.walk(m,cellCenter(cost[target]>0?target:field.entries[m.path]),speed)
   return
  }
  const prev=this.turns.get(m)
  // Follow plot centres in single file. In particular at a merge, reserve
  // the next centre before turning. Two ranks must not enter a one-plot
  // bend side by side, otherwise the wider bosses can pin one another.
  if(id===field.exit){
   this.wait.delete(m)
   m.next++
   return
  }
  const dir=prev?.dir
  const next=nextCell(cost,id,dir)
  const center=cellCenter(id),exit=cellCenter(next)
  // After a sidestep the leading unit may be just past the centre, with
  // its follower touching its back. Never insist on reversing into the
  // queue once the outgoing lane is clear.
  const delay=this.wait.get(m)??0
  const stuck=delay>=(this.crowded?12:35)
  const aligned=stuck&&((m.x-center.x)*(exit.x-center.x)+(m.y-center.y)*(exit.y-center.y)>=0||distance(m,center)<radius(m))
  const straight=this.crowded&&prev?.dir===next-id
  const aligning=prev?.next===id&&!aligned&&!straight&&distance(m,center)>(this.crowded?6:.01)||
   !this.clear(m,exit)
  const target=aligning?id:next
  const goal=aligning?center:exit
  // Don't pull a jammed unit back through the column to centre it.
  // It can take a clear shoulder, but only towards the next legal plot.
  if(stuck&&next!==id&&delay%3===0&&
    this.slide(m,Math.atan2(exit.y-center.y,exit.x-center.x),speed*.1,p=>cellId(p)===id||cellId(p)===next)){
   this.turns.set(m,{next,dir:next-id})
   this.wait.delete(m)
   return
  }
  const claim=this.claims.get(target)
  if(!this.crowded&&claim&&claim.unit!==m&&claim.unit.hp>0&&claim.tick>=this.turn-1&&distance(claim.unit,goal)<=distance(m,goal)){
   // Include time spent yielding in the standstill detector. Waiting for
   // another claim indefinitely would starve one entrance of a merge.
   this.wait.set(m,delay+1)
   return
  }
  if(!this.crowded)this.claims.set(target,{unit:m,tick:this.turn})
  if(!aligning)this.turns.set(m,{next,dir:next-id})
  if(this.advance(m,goal,speed*.1)){
   this.wait.delete(m)
   return
  }
  const wait=delay+1
  this.wait.set(m,wait)
  if(field.entries.includes(id)&&!aligning&&next-id===26&&this.advance(m,{x:m.x,y:m.y+speed*.1},speed*.1))return
  if(wait<35||wait%4)return
  const angle=Math.atan2(goal.y-m.y,goal.x-m.x)
  for(const turn of [.35,-.35,.8,-.8,1.3,-1.3,1.7,-1.7]){
   const p={x:m.x+Math.cos(angle+turn)*speed*.1,y:m.y+Math.sin(angle+turn)*speed*.1}
   if((cellId(p)===id||cellId(p)===target)&&this.advance(m,p,speed*.1))return
  }
 }
 // Stay on the ordered route at forks and intersections. Move sideways
 // around a slower ally only where the current road has room for it.
 march(m,line,speed){
  if(this.cost&&!flying(m)&&m.next===this.map.field.index)return this.crossField(m,speed)
  const goal=line[m.next],from=line[m.next-1],amount=speed*.1
  // Queue on the approach, before faster units can crowd the field entrance.
  if(this.cost&&!flying(m)&&m.next===this.map.field.index-1&&distance(m,goal)<90){
   if(m.y>=goal.y-16){m.next++;return}
   if(this.advance(m,goal,amount))return
   if(this.advance(m,{x:m.x,y:m.y+amount},amount))return
  }
  // At the three mirrored crossings both routes head south. A unit
  // pushed past the junction must not turn back into oncoming traffic.
  // Keep its assigned exit and only turn when that road is clear.
  if(this.crossings.has(goal)&&m.y>=goal.y&&distance(m,goal)<150&&this.clear(m,line[m.next+1])){
   m.next++
   this.wait.delete(m)
   return
  }
  if(this.crossings.has(goal)&&distance(m,goal)<100&&distance(m,goal)>68){
   // A column already crossing has priority. Keep the perpendicular
   // approach outside its turning area, independently on each layer.
   const d=distance(m,goal)
   if(this.team.mobs.some(o=>{
    if(o.path===m.path||o.hp<=0||flying(m)!==flying(o))return false
    const other=distance(o,goal)
    return other<88&&(other<d||other===d&&o.id<m.id)
   }))return
  }
  if(this.advance(m,goal,amount)){
   this.wait.delete(m)
   if(m.x===goal.x&&m.y===goal.y&&m.next<line.length-1)m.next++
   return
  }
  const dx=goal.x-from.x,dy=goal.y-from.y,len=Math.hypot(dx,dy)
  if(m.next<line.length-1&&(distance(m,goal)<42||(goal.x-m.x)*dx+(goal.y-m.y)*dy<=0)){m.next++;return}
  const blocked=(this.wait.get(m)??0)+1
  this.wait.set(m,blocked)
  if(blocked<4)return
  // At a packed bend the inside lane can face backwards towards its
  // waypoint. Let it turn into the next lane after a sustained blockage.
  // Never skip terrain, crossings, or the final approach to the keep.
  if(blocked>=40&&m.next<line.length-1&&!this.crossings.has(goal)){
   const next=line[m.next+1],x=next.x-goal.x,y=next.y-goal.y
   const forward=(m.x-goal.x)*x+(m.y-goal.y)*y
   // After pursuing a defender a unit can already be on the outgoing road.
   // Walking back to its old corner would block both advancing columns.
   const onExit=Math.abs((m.x-goal.x)*y-(m.y-goal.y)*x)<=32*Math.hypot(x,y)
   // The last waypoint is inside the solid keep. Test the road up to
    // the wall, otherwise a front rank at the bend can never turn.
    const dest=m.next===line.length-2?this.wallPoint(m):next
    if(forward>0&&forward<x*x+y*y&&(distance(m,goal)<64||onExit)&&this.clear(m,dest)){
    m.next++
    this.wait.delete(m)
    return
   }
  }
  // A pair of wide units can pin each other when both aim at the
  // centreline. Let the front rank run parallel to a clear shoulder.
  if(this.crowded&&blocked>=12&&blocked%3===0){
   const shoulder=Math.max(this.map.shoulder??32,Math.abs((m.x-from.x)*dy-(m.y-from.y)*dx)/len)
   if(this.slide(m,Math.atan2(dy,dx),amount,p=>Math.abs((p.x-from.x)*dy-(p.y-from.y)*dx)<=shoulder*len))return
  }
  if(this.map.shoulder&&blocked>=15){
   const p={x:m.x+dx*amount/len,y:m.y+dy*amount/len}
   if(this.advance(m,p,amount))return
  }
  // In a jam keep testing forward progress, but stagger the expensive sidesteps.
  if(blocked>12&&this.team.mobs.length>120&&(this.turn+m.id)%3)return
  const angle=Math.atan2(goal.y-m.y,goal.x-m.x)
  for(const turn of [.52,-.52,1,-1,1.45,-1.45,1.76,-1.76]){
   const p={x:m.x+Math.cos(angle+turn)*amount,y:m.y+Math.sin(angle+turn)*amount}
   const width=Math.abs((p.x-from.x)*dy-(p.y-from.y)*dx)
   if(width>len*(this.map.shoulder??32)&&width>Math.abs((m.x-from.x)*dy-(m.y-from.y)*dx))continue
   if(this.advance(m,p,amount))return
  }
 }
 atGate(m){
  const dx=m.x-this.map.end.x,dy=m.y-this.map.end.y
  return Math.abs(dx)<=80&&dy>=-122&&dy<=66
 }
 work(a,site){
  const preferred=workPoint(this.map,site)
  const options=[preferred,{x:site.x,y:2*site.y-preferred.y},{x:site.x-42,y:site.y},{x:site.x+42,y:site.y}]
  return options.find(p=>this.free(p)&&!this.occupied({...a,...p},p,a))
 }
}
