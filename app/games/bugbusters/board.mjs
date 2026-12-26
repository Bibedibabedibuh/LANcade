import {H,stride,W,BUG,COLOR,warningMs,remaining,LINK,JUNK,partner,land,place,move,fits} from '../../public/bugbusters/rules.js'

import {hotspots} from './layouts.mjs'

const rowMs=100
export const attackLimit=6

export function lines(g){
 const W=stride(g),SIZE=g.length,hits=new Set()
 let count=0
 for(let i=0;i<SIZE;i++){
  const c=g[i]&COLOR
  if(!c)continue
  for(const k of [1,W]){
   const len=k===1?W-i%W:(SIZE-i+W-1)/W|0
   if(len<4||((k!==1||i%W)&&(g[i-k]&COLOR)===c))continue
   let n=1
   while(n<len&&(g[i+n*k]&COLOR)===c)n++
   if(n>=4){count++;for(let j=0;j<n;j++)hits.add(i+j*k)}
  }
 }
 return {cells:[...hits],count}
}
export function erase(g,cells,owners){
 let bugs=0
 for(const i of cells){
  if(g[i]&BUG)bugs++
  if(g[i]&LINK)g[i+partner(g[i],stride(g))]&=~LINK
  g[i]=0
  if(owners)owners[i]=0
 }
 return bugs
}
export function settle(g,oneRow=false,owners,moving){
 const W=stride(g),SIZE=g.length
 let moved=false
 // Lower objects move first. A horizontal bridge stays up if either end is supported.
 for(let i=W;i<SIZE;i++){
  const v=g[i],k=partner(v,W)
  if(!v||v&BUG||k<0)continue
  let j=i
  while(j>=W&&!g[j-W]&&(k!==1||!g[j+1-W])){
   j-=W
   if(oneRow)break
  }
  if(j===i)continue
  // Update ownership before writing a vertical pair over its lower cell.
  if(owners){
   const a=owners[i],b=owners[i+k]
   owners[i]=owners[i+k]=0
   owners[j]=a;owners[j+k]=b
  }
  if(moving){
   moving.delete(i);moving.delete(i+k)
   moving.add(j);moving.add(j+k)
  }
  const other=g[i+k]
  g[i]=0
  if(k)g[i+k]=0
  g[j]=v
  if(k)g[j+k]=other
  moved=true
 }
 return moved
}
export class Board{
 constructor({grid,pairs,arena,slot},opt,bonus=false){
  this.arena=arena;this.slot=slot
  this.grid=arena?grid:grid.slice();this.pairs=pairs;this.opt=opt
  this.width=stride(grid);this.pending=this.stage=0;this.kills=0;this.pressure=0;this.damage=0
  this.targets=opt.mode==='focus'?hotspots(grid):null
  this.reserve=!!(bonus&&opt.split)
  this.left=arena?.left??opt.bugs;this.charge=opt.split?4:0
  this.index=this.used=this.faults=this.best=this.blocked=this.sent=this.wave=0
  this.inbox=[];this.events=[];this.serial=0
  this.spawn()
 }
 event(kind,value=0,detail){
  const cue=[++this.serial,kind,value]
  if(detail)cue.push(detail)
  this.events.push(cue)
  if(this.events.length>9)this.events.shift()
 }
 pairAt(index){return this.pairs[index%this.pairs.length]}
 spawn(now=0){
  this.active=null;this.hits=[];this.phase='fall'
  const W=this.width,entry=this.arena?this.arena.entry(this):121
  if(entry===null){this.phase='waiting';return}
  if(!fits(this.grid,entry,0)||this.grid.subarray(W*H).some(Boolean)){
   this.phase='fuse';this.delay=3000;this.charge=0;this.faults++;this.event('fuse',this.grid[entry]?entry%W:this.grid[entry+1]?(entry+1)%W:this.grid.findIndex((v,i)=>i>=W*H&&v)%W);return
  }
  const [a,b]=this.pairAt(this.index++)
  this.active={a,b,i:entry,d:0}
  // A warning received while watching a cascade only starts ticking now.
  for(const chip of this.inbox)chip.at??=now
  this.fall=this.lock=this.resets=this.age=0;this.touched=false
 }
 act(a,now){
  if(!this.active)return false
  if(a==='drop'||a==='split'){
   const cut=a==='split'
   if(this.arena&&!this.arena.canDrop(this,cut))return false
   const cells=land(this.grid,this.active,cut)
   if((cut&&this.charge!==4)||!place(this.grid,this.active,cut))return false
   if(cut){
    this.charge=this.reserve?4:0
    this.reserve=false
   }
   if(this.arena)for(const i of cells)this.arena.owners[i]=this.slot+1
   this.used++;this.active=null;this.event(a,0,{cells});this.lastLock=now
   this.resolve(true);return true
  }
  const p=move(this.grid,this.active,a)
  if(p===this.active||this.arena?.collides(this,p))return false
  if(this.touched&&a!=='down'&&this.resets<6){this.lock=0;this.resets++}
  if(this.touched&&fits(this.grid,p.i-W,p.d)){
   this.touched=false;this.lock=this.fall=0
  }
  this.active=p
  return true
 }
 resolve(own){
  this.own=own;this.wave=this.cleared=this.multi=0;this.scan()
 }
 scan(){
  const {cells,count}=lines(this.grid)
  this.hits=cells
  if(!count){this.phase='settled';return}
  if(!this.wave)this.multi=Number(count>1)
  this.wave++;this.phase='flash';this.delay=150
 }
 descend(){
  this.phase='gravity';this.delay=rowMs;this.moving=new Set()
 }
 advance(now){
  const W=this.width
  if(this.phase==='waiting'){this.spawn(now);return}
  if(this.phase==='fall'){
   this.fall+=10
   if(this.fall>=Math.max(140,this.opt.speed-50*Math.floor(now/30000)-this.pressure)){
    this.fall=0;this.act('down',now)
   }
   if(!fits(this.grid,this.active.i-W,this.active.d)){
    this.touched=true;this.lock+=10;this.age+=10
    // Lock only a supported pair. A sideways move can free both ends.
    if(this.lock>=400||this.age>=1600)this.act('drop',now)
   }
  }else if(this.phase!=='settled'&&(this.delay-=10)<=0){
   if(this.phase==='fuse'){
    erase(this.grid,Array.from({length:this.grid.length-W*10},(_,i)=>W*10+i),this.arena?.owners)
    this.resolveFalling()
   }else if(this.phase==='flash'){
    const before=remaining(this)
    const owners=this.arena?.owners
    const team=owners?[...new Set(this.hits.map(i=>owners[i]).filter(Boolean))]:undefined
    const cells=this.hits.map(i=>[i,this.grid[i]])
    const bugs=erase(this.grid,this.hits,owners)
    this.kills+=bugs
    if(this.opt.mode==='boss'&&this.own)this.damage+=2*bugs+this.wave
    this.cleared+=bugs;this.left-=bugs
    if(this.opt.split)this.charge=Math.min(4,this.charge+bugs)
    if(this.own)this.best=Math.max(this.best,this.wave)
    this.event('clear',this.wave,{cells,team,bugs})
    const left=remaining(this)
    if(left===1&&before>1)this.event('last')
    this.hits=[]
    if(!left)this.finish??=now
    this.descend()
   }else if(settle(this.grid,true,this.arena?.owners,this.moving))this.delay=rowMs
   else{
    this.scan()
    if(this.moving?.size)this.event('land',this.wave,{cells:[...this.moving],next:this.hits[0]})
   }
  }
 }
 resolveFalling(){
  this.own=false;this.wave=this.cleared=this.multi=0
  this.descend()
 }
 counter(){
  const chain=2*Math.max(0,this.wave-1)
  const power=this.own?Math.min(attackLimit,chain+(this.cleared?this.multi:0)):0
  const n=Math.min(power,this.inbox.length)
  this.defence=n
  if(n){
   const columns=this.inbox.splice(0,n).map(chip=>chip.x)
   this.blocked+=n;this.event('block',n,{columns,full:!this.inbox.length})
  }
  return power-n
 }
 receive(now){
  let dropped=false
  while(this.inbox.length){
   const {x,c,at}=this.inbox[0]
   if(at==null||at+warningMs>now||(this.lastLock??-1)<=at)break
   this.inbox.shift()
   const i=x+W*(H-1)
   if(!this.grid[i]){this.grid[i]=JUNK|c;dropped=true}
  }
  if(dropped){this.resolveFalling();return true}
  return false
 }
}
