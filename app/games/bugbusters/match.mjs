import {Board,attackLimit} from './board.mjs'
import {deal,random,shuffle} from './layouts.mjs'
import {bot} from './cpu.mjs'
import {Arena} from './shared.mjs'
import {actions,serial} from './input-trace.mjs'
import {newRound,hazards,outcome,modeView,volley,reseed,grow} from './modes.mjs'
import {W,H,hues,remaining,coop,survival,continuous,compareRace,protectionMs} from '../../public/bugbusters/rules.js'

const done=p=>p.quit||p.outAt!=null||p.finished||p.board.finish!=null&&!continuous(p.board.opt.mode)
function compare(a,b){
 return compareRace({...a.board,quit:a.quit,outAt:a.outAt},{...b.board,quit:b.quit,outAt:b.outAt},a.board.opt.mode)
}
export function rank(players){
 const sorted=[...players].sort(compare),places=[]
 let rank=0
 sorted.forEach((p,i)=>{
  if(p.quit){p.rank=null;return}
  if(!i||compare(sorted[i-1],p))rank=i+1
  p.rank=rank
  ;(places[rank-1]??=[]).push(p.id)
 })
 return places
}
export function awards(players){
 const out=[]
 function honor(name,goal,key,min,candidates=players,sign=1){
  const valid=candidates.filter(p=>!p.quit&&p.board[key]>=min)
  valid.sort((a,b)=>sign*(b.board[key]-a.board[key]))
  const p=valid[0]
  if(p&&valid[1]?.board[key]!==p.board[key])out.push({id:p.id,name,goal,result:String(p.board[key]),honor:true,points:0})
 }
 honor('Kettenkönig','Längste Kette','best',3)
 const clean=players.filter(p=>!p.quit&&!remaining(p.board)&&!p.board.faults)
 if(clean.length>1)honor('Feinarbeit','Wenigste Doppelchips','used',1,clean,-1)
 honor('Firewall','Abgewehrte Störchips','blocked',3)
 return out
}
export class Match{
 constructor(seats,opt,round,seed=Math.floor(Math.random()*4294967296)){
  this.opt={...opt};this.round=round;this.seed=seed;this.time=-3000;this.end=opt.seconds?opt.seconds*1000:Infinity
  this.phase='running';this.rate=1;this.rng=random(seed^717)
  const start=deal(seed,opt.bugs,opt.four)
  if(opt.mode==='shared'){
   this.arena=new Arena(seats.length,opt,this.rng)
   start.arena=this.arena;start.grid=this.arena.grid
  }
  this.players=seats.map(({id,name,level},i)=>({id,name,level,offline:0,ack:0,queue:[],rng:random(seed+i),board:new Board({...start,slot:i},opt)}))
  if(this.arena)this.arena.boards=this.players.map(p=>p.board)
  newRound(this)
  this.ring=shuffle(this.players.slice(),this.rng)
  this.bag=[];this.targets()
 }
 get botsOnly(){
  if(this.phase!=='running'||this.time<0||this.time>=this.end)return false
  let botPlaying=false
  for(const p of this.players){
   if(p.quit||p.outAt!=null||p.finished)continue
   if(p.level==null)return false
   botPlaying=true
  }
  return botPlaying
 }
 targets(){
  const live=this.ring.filter(p=>!done(p))
  for(const p of this.ring)p.target=null
  if(this.opt.mode==='short'&&live.length>1)live.forEach((p,i)=>p.target=live[(i+1)%live.length])
 }
 input(p,m){
  const reason=!p?'unknown-seat':m.round!==this.round?'wrong-round':
   this.phase!=='running'||this.time>=this.end?'ended':this.time<0?'countdown':
   m.pair!==serial(p)?'wrong-pair':done(p)?'inactive':!p.board.active?'no-pair':
   !Number.isSafeInteger(m.seq)?'invalid-seq':m.seq===p.ack?'duplicate':m.seq<p.ack?'old-seq':
   !actions.has(m.action)?'invalid-action':m.action==='hold'&&!this.opt.hold?'hold-disabled':null
  if(reason)return this.trace?.record(this,p,m,reason)
  if(p.queue.length>=12){
   this.trace?.record(this,p,m,'busy')
   this.receipt(p,m,'busy')
   return
  }
  p.queue.push(m);p.ack=m.seq
  this.trace?.record(this,p,m,'queued')
 }
 discardInputs(p,reason){
  if(this.trace)for(const m of p.queue)this.trace.record(this,p,m,reason)
  p.queue.length=0
 }
 receipt(p,m,status){
  // Keep the outcome separate from the shared event stream. A slow socket
  // must not accumulate replies indefinitely or evict gameplay events.
  p.replies??=[]
  p.replies.push({seq:m.seq,pair:m.pair,field:p.board.field,status})
  if(p.replies.length>32)p.replies.shift()
 }
 applyInput(p){
  const m=p.queue.shift()
  const current=m.pair===serial(p)
  const applied=current&&p.board.act(m.action,this.time)
  p.processed=m.seq
  const status=!current?'stale':applied?'applied':'blocked'
  this.trace?.record(this,p,m,status)
  if(this.arena)this.receipt(p,m,status)
 }
 takeReplies(p){
  const replies=p.replies||[]
  p.replies=undefined
  const head=p.queue[0]
  if(this.arena?.owner&&this.arena.owner!==p.board&&head?.action==='drop'&&head.pair===serial(p)){
   replies.push({seq:head.seq,pair:head.pair,field:p.board.field,status:'waiting'})
  }
  return replies
 }
 attack(p,n){
  const dest=p.target?.board
  if(!dest||this.time<protectionMs||done(p))return
  const heights=shuffle([0,1,2,3,6,7,8],this.rng).map(x=>{
   let h=H
   while(h&&!dest.grid[(h-1)*W+x])h--
   return {x,h}
  }).filter(v=>v.h<=H-2&&!dest.inbox.some(chip=>chip.x===v.x)).sort((a,b)=>a.h-b.h)
  const incoming=heights.slice(0,Math.min(n,attackLimit-dest.inbox.length))
  for(const {x} of incoming){
   if(!this.bag.length)this.bag=shuffle(hues(this.opt.four),this.rng)
   dest.inbox.push({x,c:this.bag.pop(),at:dest.active?this.time:null,from:p.id})
   p.board.sent++
  }
  if(incoming.length){
   dest.event('attack',incoming.length,{chips:dest.inbox.slice(-incoming.length).map(({x,c})=>({x,c}))})
   p.board.event('sent',incoming.length)
  }
  return incoming.length
 }
 advancePlayer(p,attacks){
  const b=p.board,mode=this.opt.mode,arena=this.arena
  if(p.finished||p.outAt!=null||p.quit&&mode!=='swap'&&arena?.owner!==b)return
  if(arena?.owner&&arena.owner!==b){
   // Keep steering while another player's chain is resolving. Placements
   // wait for the next stable grid, so no cells can change under a clear.
   const next=p.queue[0]
   if(b.active&&next&&next.action!=='drop')this.applyInput(p)
   return
  }
  if(this.time>=this.end&&['fall','fuse','waiting','settled'].includes(b.phase))return
  const {kills,faults,used,index}=b
  if(this.time<this.end){
   if(p.level!=null||p.quit&&mode==='swap')bot(p,this.time)
   if(p.queue.length)this.applyInput(p)
  }
  b.advance(this.time)
  if(arena){
   if(['gravity','flash','fuse'].includes(b.phase)){
    arena.owner=b;arena.sync(b);arena.protect()
    return
   }
   if(arena.owner===b)arena.owner=null
  }
  if(b.finish!=null&&(mode==='sprint'||mode==='focus'))this.end=Math.min(this.end,b.finish+10000)
  if(b.phase==='settled'){
   const power=b.counter()
   if(mode==='short'&&(power||b.defence))attacks.set(p,{power,blocked:b.defence,wave:b.wave})
   if(b.finish!=null&&!continuous(mode)){
    p.finished=true;b.event('finish')
   }else if(this.time<this.end){
    if(b.finish!=null)reseed(this,b)
    if(mode==='rush')grow(this,b)
    if(!b.own||!b.receive(this.time))b.spawn(this.time)
    if(arena&&b.phase==='fuse')arena.owner=b
   }
  }
  if(mode==='swap'){
   // A placement can keep clearing on another player's turn.
   if(b.used!==used)b.placementTotals=p.totals
   const credit=b.own&&b.placementTotals?b.placementTotals:p.totals
   credit.kills+=b.kills-kills
   if(b.own&&b.wave&&b.phase==='gravity')credit.best=Math.max(credit.best,b.wave)
   p.totals.used+=b.used-used;p.totals.faults+=b.faults-faults
   // Completion belongs to the field, not to the current controller.
   p.finished=b.finish!=null&&b.phase==='settled'
  }
  if(survival(mode)&&(b.phase==='fuse'||b.index!==index&&this.ceiling&&b.grid.subarray(W*(H-this.ceiling)).some(Boolean))){
   const col=b.phase==='fuse'?b.events.at(-1)[2]:b.grid.findIndex((v,i)=>v&&i>=W*(H-this.ceiling))%W
   p.outAt=this.time;b.active=null;b.event('out',col)
  }
 }
 step(){
  if(this.phase!=='running')return
  this.time+=10
  if(this.time<0)return
  const attacks=new Map()
  if(this.arena)this.arena.boards=this.players.filter(p=>!p.quit).map(p=>p.board)
  for(const p of this.players)this.advancePlayer(p,attacks)
  this.targets()
  for(const p of this.ring)if(attacks.has(p)){
   const {power,blocked,wave}=attacks.get(p)
   // A final clear can still block. It never sends chips after completion.
   const ended=done(p)||this.time>=this.end
   const sent=power&&!ended?this.attack(p,power)||0:0
   const reason=sent===power?undefined:ended?'end':this.time<protectionMs?'shield':!p.target?'target':'space'
   p.board.balance={at:this.time,total:power+blocked,blocked,sent,to:p.target?.id,reason,wave}
   if(blocked)p.board.lastBlock=p.board.balance
  }
  hazards(this)
  // In Hot Swap a vacated seat still carries a playable team board.
  const expired=this.players.every(p=>(p.quit&&this.opt.mode!=='swap')||p.finished||p.outAt!=null||
   this.time>=this.end&&['fall','fuse','settled','waiting'].includes(p.board.phase))
  if(outcome(this,expired)){
   this.phase='finished'
   for(const p of this.players)this.discardInputs(p,'round-end')
   if(!coop(this.opt.mode))this.places=rank(this.players)
   this.awards=awards(this.opt.mode==='swap'?this.players.map(p=>({...p,board:{...p.board,...p.totals}})):this.players)
  }
  // Hot Swap can hand an unfinished field back to a human within this tick.
  if(this.rate!==1&&!this.botsOnly)this.rate=1
 }
 view(){
  const mode=this.opt.mode
  return {phase:this.phase,round:this.round,rate:this.rate,canSpeed:this.botsOnly,time:this.time,end:Number.isFinite(this.end)?this.end:null,
   progress:modeView(this),players:this.players.map(p=>{
   const b=p.board,stats=mode==='swap'?p.totals:b
   return {id:p.id,name:p.name,level:p.level,rank:p.rank,quit:p.quit,targets:b.targets,balance:b.balance,target:p.target?.id,
    lastBlock:this.phase==='finished'?b.lastBlock:undefined,
    ...(this.opt.hold&&{reserve:b.reserve,canHold:!p.quit&&b.holdEntry()!=null}),
    grid:this.arena&&p!==this.players[0]?undefined:Buffer.from(b.grid).toString('base64'),active:p.quit?null:b.active,pair:serial(p),next:[b.pairAt(b.index),b.pairAt(b.index+1)],
    hits:this.arena?.owner?.hits??b.hits,events:b.events,sent:b.sent,cleared:b.cleared,left:b.left,inbox:b.inbox,ack:p.processed??0,
    aim:mode==='boss'&&this.nextEvent<this.end&&this.nextEvent-this.time<=1100?volley(this,b,this.tier,this.wave+1).map(chip=>chip.x):undefined,
    field:b.field,kills:stats.kills,damage:b.damage,outAt:p.outAt,stage:b.stage,
    finish:continuous(mode)?null:b.finish,faults:stats.faults,fuse:b.phase==='fuse'&&p.outAt==null?b.delay:0,best:stats.best,blocked:b.blocked,used:stats.used}
  })}
 }
}
