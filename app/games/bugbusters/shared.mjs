import {H,BUG,COLOR,delta,fits,land,hues,move,place} from '../../public/bugbusters/rules.js'
import {shuffle} from './layouts.mjs'

// A single, continuous playfield with a spawn point per player. Falling pairs
// are transient actors, never solid supports or candidates for a match.
export class Arena{
 constructor(players,opt,rng){
  this.width=players*6
  this.left=players*opt.bugs
  this.grid=new Uint8Array(this.width*(H+2))
  this.owners=new Uint8Array(this.grid.length)
  this.boards=[]
  const height=opt.bugs===9?5:opt.bugs===15?7:9
  const indices=shuffle(Array.from({length:height*this.width},(_,i)=>i),rng)
  for(const i of indices.slice(0,this.left))this.grid[i]=BUG
  // Scanning in row order means at most two colours are forbidden per site.
  for(let i=0;i<this.grid.length;i++)if(this.grid[i]){
   const valid=c=>[1,this.width].every(d=>d===1&&i%this.width<3||![1,2,3].every(j=>this.grid[i-j*d]===(BUG|c)))
   this.grid[i]=BUG|shuffle(hues(opt.four),rng).find(valid)
  }
 }
 entry(b){
  const pos=(H-1)*this.width+b.slot*6+2
  if(!fits(this.grid,pos,0))return pos
  return this.collides(b,{i:pos,d:0})?null:pos
 }
 collides(b,p){
  const j=p.i+delta(p.d,this.width)
  return this.boards.some(other=>{
   const a=other.active
   if(b===other||!a)return false
   const k=a.i+delta(a.d,this.width)
   return p.i===a.i||j===a.i||p.i===k||j===k
  })
 }
 canDrop(b){
  const cells=land(this.grid,b.active)
  const {i,d}=b.active
  const starts=[i,i+delta(d,this.width)]
  return !this.boards.some(other=>{
   const a=other.active
   if(b===other||!a)return false
   return [a.i,a.i+delta(a.d,this.width)].some(k=>
    cells.some((v,n)=>v%this.width===k%this.width&&k>=v&&k<=starts[n]))
  })
 }
 sync(owner){
  this.left=owner.left
  for(const b of this.boards)b.left=this.left
 }
 // Clearing a bridge can drop fragments through another player's current row.
 // Lift just that pair to the nearest vacant row if its cells become occupied.
 protect(){
  for(const b of this.boards){
   if(!b.active)continue
   const p={...b.active}
   while(p.i<this.grid.length&&(!fits(this.grid,p.i,p.d)||this.collides(b,p)))p.i+=this.width
   if(p.i>=this.grid.length){
    // A swapped pair need not be the last one dealt. Keep both its
    // colours and its hold lock until it can safely re-enter.
    b.displaced=[p.a,p.b];b.active=null;b.phase='waiting'
   }else b.active=p
  }
 }
}

// Local one-ply search keeps a twelve-player match responsive. Reward extending
// same-colour runs across spawn areas, especially those containing a virus.
export function sharedPlan(b,level,rng){
 const arena=b.arena,w=arena.width,grid=b.grid
 const seen=new Set(),q=[{p:b.active,path:[]}],options=[]
 const entry=level&&b.opt.hold?b.holdEntry():null
 if(entry!=null){
  const [a,c]=b.reserve||b.pairAt(b.index)
  q.push({p:{i:entry,d:0,a,b:c},path:['hold']})
 }
 for(let n=0;n<q.length;n++){
  const {p,path}=q[n],key=(p.i*4+p.d)*2+Number(path[0]==='hold')
  if(seen.has(key)||path.length>9)continue
  seen.add(key)
  for(const a of ['left','right','cw','ccw']){
   const next=move(grid,p,a)
   if(next!==p&&!arena.collides(b,next))q.push({p:next,path:path.concat(a)})
  }
  const g=grid.slice()
  const pos=place(g,p)
  let score=-path.length-(path[0]==='hold'?25:0)
  for(const i of pos){
   score-=Math.floor(i/w)**2
   for(const d of [1,w]){
    let run=1,virus=0
    for(const sign of [-1,1])for(let j=1;j<=3;j++){
     const k=i+d*j*sign
     if(d===1&&Math.floor(k/w)!==Math.floor(i/w)||(g[k]&COLOR)!==(g[i]&COLOR))break
     if(g[k]&BUG)virus++
     run++
    }
    if(run>1)score+=(run>=4?100:run*5)*(1+virus)
   }
  }
  options.push({score,path:path.concat('drop')})
 }
 options.sort((a,b)=>b.score-a.score)
 return options[Math.floor(rng()*Math.min(3-level,options.length))].path
}
