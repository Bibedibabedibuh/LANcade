import {Match,awards} from './match.mjs'
import {coop,remaining} from '../../public/bugbusters/rules.js'

// Each heat is a regular Match with its own input epoch. Only the entire
// series produces an official result, even during a party session.
export class Series{
 constructor(match){
  this.seed=match.seed
  this.target=match.opt.wins
  this.number=1
  this.vsVirus=coop(match.opt.mode)||match.players.length===1
  this.infection=0
  this.scores=match.players.map(()=>({wins:0,kills:0,best:0,used:0,blocked:0,damage:0,faults:0,sent:0,left:0}))
 }
 settle(match){
  const {players}=match
  const success=coop(match.opt.mode)?match.won:players[0].board.finish!=null
  if(this.vsVirus&&!success)this.infection++
  players.forEach((p,i)=>{
   const s=this.scores[i],b=p.board,stats=match.opt.mode==='swap'?p.totals:b
   if(!p.quit&&(this.vsVirus?success:p.rank===1))s.wins++
   s.kills+=stats.kills;s.used+=stats.used;s.faults+=stats.faults
   s.left+=remaining(b)
   s.best=Math.max(s.best,stats.best)
   s.blocked+=b.blocked;s.sent+=b.sent;s.damage+=b.damage
  })
  return this.finishIfDecided(match)
 }
 finishIfDecided(match){
  const {players}=match
  const active=this.scores.filter((_,i)=>!players[i].quit)
  const reached=active.some(s=>s.wins>=this.target)
  if(!reached&&this.infection<this.target&&active.length>(this.vsVirus?0:1))return false
  match.places=[]
  if(this.vsVirus)match.won=reached
  players.forEach((p,i)=>{
   const s=this.scores[i]
   if(p.quit||this.vsVirus&&!reached){p.rank=null;return}
   p.rank=1+active.filter(other=>other.wins>s.wins).length
   ;(match.places[p.rank-1]??=[]).push(p.id)
  })
  match.awards=awards(players.map((p,i)=>({...p,board:this.scores[i]})))
  return true
 }
 next(match){
  const seed=(this.seed+Math.imul(this.number++,0x9e3779b1))>>>0
  const next=new Match(match.players,match.opt,match.round+1,seed)
  next.trace=match.trace
  next.players.forEach((p,i)=>{
   const old=match.players[i]
   p.quit=old.quit;p.offline=old.offline
  })
  next.targets()
  return next
 }
 decorate(view,pause){
  const final=view.phase==='finished'&&!pause
  view.series={number:this.number,target:this.target,infection:this.vsVirus?this.infection:undefined,pause}
  view.players.forEach((p,i)=>{
   p.wins=this.scores[i].wins
   if(final)p.totals=this.scores[i]
  })
  if(pause)view.phase='running'
 }
}
