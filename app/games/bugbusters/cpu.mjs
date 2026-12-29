import {W,H,BUG,COLOR,move,place} from '../../public/bugbusters/rules.js'
import {sharedPlan} from './shared.mjs'
import {erase,settle,lines} from './board.mjs'

// Explore legal connected poses instead of teleporting to a desired column.
function options(grid,start,opt,targets){
 const q=[{p:start,path:[]}],seen=new Set(),out=[]
 for(let n=0;n<q.length;n++){
  const {p,path}=q[n],key=p.i*4+p.d
  if(seen.has(key))continue
  seen.add(key)
  for(const a of ['left','right','cw','ccw']){
   const next=move(grid,p,a)
   if(next!==p&&!seen.has(next.i*4+next.d))q.push({p:next,path:path.concat(a)})
  }
  const g=grid.slice()
  place(g,p)
  let bugs=0,depth=0,removed=0
  for(;;){
   const {cells}=lines(g)
   if(!cells.length)break
   bugs+=erase(g,cells);removed+=cells.length;depth++;settle(g)
  }
  const rescued=targets?.filter(i=>grid[i]&&!g[i]).length||0
  let score=rescued*1600+bugs*230+removed*12+Math.max(0,depth-1)*(opt.mode==='short'?110:55)-path.length
  for(let x=0;x<W;x++){
   let i=x+W*(H+1)
   while(i>=W&&!g[i])i-=W
   const h=(i/W|0)+1
   score-=h*h*.8+(h>=12?120:0)
   if(!g[i])continue
   for(let k=i;k>=0;k-=W){
    if(!g[k]){score-=5;continue}
    const c=g[k]&COLOR
    if((g[k-W]&COLOR)===c)score+=g[k-W]&BUG?27:13
    if(x&&(g[k-1]&COLOR)===c)score+=9
    if(targets?.includes(k)&&g[k]&BUG)score-=Math.max(0,i-k)*1.5
    // A mismatched half can block a virus until its partner clears.
    if((g[k]&BUG)&&g[k+W]&&(g[k+W]&COLOR)!==c)score-=40
   }
  }
  if(g[121]||g[122]||g.subarray(W*H).some(Boolean))score-=5000
  out.push({grid:g,score,path:path.concat('drop')})
 }
 return out.sort((a,b)=>b.score-a.score)
}
export function plan(b,level,rng){
 if(b.arena)return sharedPlan(b,level,rng)
 const first=options(b.grid,b.active,b.opt,b.targets)
 if(b.opt.hold&&level&&b.holdEntry?.()!=null){
  const [a,c]=b.reserve||b.pairAt(b.index)
  const alternative=options(b.grid,{i:121,d:0,a,b:c},b.opt,b.targets)
  if(alternative[0].score>first[0].score+60)return ['hold']
 }
 if(!level)return first[Math.floor(rng()*Math.min(3,first.length))].path
 // Keep only the best few candidates at each horizon.
 let frontier=first.slice(0,6).map(v=>({...v,root:v.path}))
 for(let depth=0;depth<level;depth++){
  const [a,c]=b.pairs[(b.index+depth)%b.pairs.length],next=[]
  for(const v of frontier){
   if(v.grid[121]||v.grid[122])continue
   for(const child of options(v.grid,{i:121,d:0,a,b:c},b.opt,b.targets).slice(0,2))
    next.push({...child,root:v.root,score:v.score+child.score*(depth?.33:.65)})
  }
  if(!next.length)break
  frontier=next.sort((a,b)=>b.score-a.score).slice(0,4)
 }
 return frontier[0].root
}
export function bot(p,now){
 const b=p.board,level=p.level??1
 if(!b.active)return
 if(p.planned!==b.index){
  p.planned=b.index;p.moves=[]
  p.next=now+[650,350,180][level]+p.rng()*[300,200,140][level]
 }
 if(now<p.next)return
 if(!p.moves.length){
  if(p.lastLeft!==b.left){p.lastLeft=b.left;p.progress=b.index}
  // When a long plan stalls, alternate six pairs of shorter and longer lookahead.
  const stuck=b.index-p.progress
  const depth=level===2&&stuck>=10&&stuck%12<6?1:level
  // Favour the safest of the three beginner moves, while still allowing mistakes.
  p.moves=plan(b,depth,()=>p.rng()**2)
 }
 if(!b.act(p.moves.shift(),now))p.moves=[]
 p.next=now+[145,100,70][level]
}
