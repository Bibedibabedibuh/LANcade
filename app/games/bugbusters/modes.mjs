import {W,H,BUG,COLOR,coop,survival,swapMs,hues,offset} from '../../public/bugbusters/rules.js'
import {random,shuffle,deal} from './layouts.mjs'
import {attackLimit} from './board.mjs'

export function newRound(m){
 const {mode,bugs,seconds}=m.opt
 if(mode==='rush'&&!seconds)m.end=120000
 m.nextEvent=({rush:7000,boss:12000,swap:swapMs,last:12000,royale:12000})[mode]
 m.tier=1;m.wave=0;m.ceiling=0
 if(mode==='boss')m.hp=m.maxHp=bugs*m.players.length*3
 m.players.forEach((p,i)=>{
  p.board.field=i+1
  p.turn=0;p.totals={kills:0,used:0,faults:0,best:0}
 })
}

export function rotate(m){
 const fields=m.players.map(p=>p.board)
 for(const [i,p] of m.players.entries()){
  const reserve=p.board.reserve
  p.board=fields[(i+1)%fields.length]
  p.finished=p.board.finish!=null&&p.board.phase==='settled'
  p.turn++;p.queue.length=0;p.planned=null;p.moves=[];p.progress=p.board.index
  p.lastLeft=null
  p.savedReserve=reserve
 }
 for(const p of m.players)p.board.reserve=p.savedReserve
 m.nextEvent+=swapMs
}

export function reseed(m,b){
 const start=deal(m.seed+Math.imul(++b.stage,937),m.opt.bugs,m.opt.four)
 b.grid=start.grid;b.left=m.opt.bugs;b.finish=null
 b.wave=b.cleared=b.multi=0;b.pending=0
 b.event('refill')
}

function infect(b,seed,four){
 const rng=random(seed)
 const sites=shuffle(Array.from({length:W*9},(_,i)=>i),rng)
 for(const i of sites){
  if(b.grid[i]||b.active&&(b.active.i===i||b.active.i+offset[b.active.d]===i))continue
  for(const c of shuffle(hues(four),rng)){
   const ok=[1,W].every(d=>{
    let length=1
    for(const dir of [-1,1])for(let n=1;n<4;n++){
     const k=i+d*dir*n
     if(d===1&&Math.floor(k/W)!==Math.floor(i/W)||(b.grid[k]&COLOR)!==c)break
     length++
    }
    return length<4
   })
   if(ok){b.grid[i]=BUG|c;b.left++;return i}
  }
 }
}
export function grow(m,b){
 const cells=[]
 while(b.pending>0){
  const i=infect(b,m.seed+7919*(m.wave-b.pending),m.opt.four)
  if(i!=null)cells.push(i)
  b.pending--
 }
 if(cells.length)b.event('infect',cells.length,{cells})
}

// Use a separate deterministic RNG for the preview. Rendering a snapshot
// must never consume the live random stream or change the next attack.
export function volley(m,b,n,wave){
 const rng=random(m.seed+wave*181),colors=hues(m.opt.four),chips=[]
 for(const x of shuffle([0,1,2,3,6,7,8],rng)){
  if(chips.length>=n||b.inbox.length+chips.length>=attackLimit)break
  if(b.grid[(H-1)*W+x]||b.inbox.some(v=>v.x===x))continue
  chips.push({x,c:colors[Math.floor(rng()*colors.length)]})
 }
 return chips
}
function barrage(m,p,n){
 const b=p.board,chips=volley(m,b,n,m.wave)
 for(const chip of chips)b.inbox.push({...chip,at:b.active?m.time:null,from:null})
 if(chips.length)b.event('attack',chips.length,{chips})
}
const limit=(wave,tier)=>Math.min(H-1,Math.max(0,Math.floor((wave-2)/2))+tier-1)

export function hazards(m){
 const {mode}=m.opt
 if(mode==='boss'){
  m.hp=Math.max(0,m.maxHp-m.players.reduce((sum,p)=>sum+p.board.damage,0))
  const phase=Math.min(3,1+Math.floor(3*(1-m.hp/m.maxHp)))
  if(phase>m.tier)m.nextEvent=Math.min(m.nextEvent,m.time+4000)
  m.tier=phase
 }
 const live=m.players.filter(p=>!p.quit&&p.outAt==null)
 if(mode==='royale'){
  const tier=1+m.players.length-live.length
  if(tier!==m.tier)m.nextEvent=Math.min(m.nextEvent,m.time+4000)
  m.tier=tier
  for(const p of live)p.board.pressure=60*(tier-1)
 }
 if(m.nextEvent==null||m.time<m.nextEvent||m.time>=m.end)return
 m.wave++
 if(mode==='swap')return rotate(m)
 if(mode==='rush'){
  for(const {board:b} of live){
   b.pending+=2
   if(b.active)grow(m,b)
  }
  m.nextEvent+=7000
  return
 }
 if(survival(mode))m.ceiling=limit(m.wave,m.tier)
 const count=mode==='boss'?m.tier:Math.min(6,m.tier+Math.floor(m.wave/3))
 for(const p of live)barrage(m,p,count)
 m.nextEvent+=mode==='boss'?15000-3000*m.tier:Math.max(3000,12000-m.wave*700-(m.tier-1)*1200)
}

export function outcome(m,expired){
 const {mode}=m.opt
 const live=m.players.filter(p=>!p.quit&&p.outAt==null)
 if(coop(mode)){
  const won=mode==='boss'?m.hp===0:mode==='shared'?m.arena.left===0:m.players.every(p=>p.finished)
  if(!won&&!expired&&live.length)return false
  m.won=won&&live.length>0
  m.places=m.won?[live.map(p=>p.id)]:[]
  for(const p of m.players)p.rank=m.won&&!p.quit?1:null
  return true
 }
 return expired||survival(mode)&&live.length<=1
}

export function modeView(m){
 const {mode}=m.opt
 const state={next:m.nextEvent,tier:m.tier,wave:m.wave,won:m.won}
 if(mode==='shared')Object.assign(state,{left:m.arena.left,total:m.opt.bugs*m.players.length,width:m.arena.width})
 if(mode==='swap')Object.assign(state,{left:m.players.reduce((n,p)=>n+p.board.left,0),total:m.opt.bugs*m.players.length,turn:m.players[0].turn})
 if(mode==='boss')Object.assign(state,{left:m.hp,total:m.maxHp})
 if(survival(mode)){
  state.alive=m.players.filter(p=>!p.quit&&p.outAt==null).length
  state.ceiling=m.ceiling
  state.nextCeiling=limit(m.wave+1,m.tier)
 }
 return state
}
