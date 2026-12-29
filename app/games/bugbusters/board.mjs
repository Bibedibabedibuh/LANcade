import {H,stride,W,warningMs,fuseMs,remaining,JUNK,place,move,fits} from '../../public/bugbusters/rules.js'
import {lines,erase,settle} from '../../public/bugbusters/resolution.js'
export {lines,erase,settle}

import {hotspots} from './layouts.mjs'

const rowMs=100
export const attackLimit=6

export class Board{
 constructor({grid,pairs,arena,slot},opt){
  this.arena=arena;this.slot=slot
  this.grid=arena?grid:grid.slice();this.pairs=pairs;this.opt=opt
  this.width=stride(grid);this.pending=this.stage=0;this.kills=0;this.pressure=0;this.damage=0
  this.targets=opt.mode==='focus'?hotspots(grid):null
  this.left=arena?.left??opt.bugs
  this.index=this.used=this.faults=this.best=this.blocked=this.sent=this.wave=0
  this.reserve=null;this.exchanges=0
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
   this.phase='fuse';this.delay=fuseMs;this.faults++;this.event('fuse',this.grid[entry]?entry%W:this.grid[entry+1]?(entry+1)%W:this.grid.findIndex((v,i)=>i>=W*H&&v)%W);return
  }
  if(this.displaced){
   this.enter(entry,this.displaced)
   this.displaced=null
  }else{
   this.held=false
   this.enter(entry,this.pairAt(this.index++))
  }
  // A warning received while watching a cascade only starts ticking now.
  for(const chip of this.inbox)chip.at??=now
 }
 enter(entry,[a,b]){
  this.active={a,b,i:entry,d:0}
  this.fall=this.lock=this.resets=this.age=0;this.touched=false
 }
 holdEntry(){
  if(!this.opt.hold||this.held||!this.active)return null
  const i=this.arena?this.arena.entry(this):121
  return i!=null&&fits(this.grid,i,0)&&!this.grid.subarray(this.width*H).some(Boolean)?i:null
 }
 act(a,now){
  if(!this.active)return false
  if(a==='hold'){
   const entry=this.holdEntry()
   if(entry==null)return false
   const old=this.reserve
   this.reserve=[this.active.a,this.active.b]
   // A swap gets a fresh input identity without advancing the deal.
   if(old)this.exchanges++
   this.enter(entry,old||this.pairAt(this.index++))
   this.held=true
   this.event('hold',Number(!!old))
   return true
  }
  if(a==='drop'){
   if(this.arena&&!this.arena.canDrop(this))return false
   const cells=place(this.grid,this.active)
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
    this.event('reset')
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
