import {arena} from './arena.mjs'
import {think} from './bots.mjs'
import {explode,hits} from './blast.mjs'
import {finale,cell,route,walk} from '../../public/toyboxtnt/rules.js'
import {resetGear,take,ailments,kick,rollBombs,use,bombSpec} from './items.mjs'

export function match(roster,seed,switches=true){
  let bits=seed>>>0
  const random=()=>((bits=(Math.imul(bits,1664525)+1013904223)>>>0)/4294967296)
  const players=roster.map((p,slot)=>({...p,slot,wins:0,sum:0,rounds:[],chain:0,redirect:0,close:0,kills:0,self:0,laid:0,treats:0}))
  const s={players,seed,random,switches,round:0,phase:'play'}
  begin(s)
  return s
}
function begin(s){
  const first=!s.round
  s.round++
  Object.assign(s,arena(s.players.length,s.switches,s.seed+s.round),{phase:'play',t:first?-180:0,bombs:[],fire:new Map(),events:[],items:{},extraTime:0})
  if(first){
    for(let i=s.starts.length-1;i>0;i--){
      const j=Math.floor(s.random()*(i+1))
      ;[s.starts[i],s.starts[j]]=[s.starts[j],s.starts[i]]
    }
    s.order=s.starts
  }
  for(const p of s.players){
    const k=s.order[(p.slot+s.round-1)%s.order.length]
    resetGear(p)
    Object.assign(p,{x:k%s.w,y:Math.floor(k/s.w),alive:!p.dnf,place:null,onGate:null,
      dir:-1,heading:-1,action:false,push:0,locked:false,lastInput:null,recent:[],brain:{next:1+Math.floor(s.random()*18)}})
  }
}
export function input(s,p,msg){
  if(!p?.alive||s.phase!=='play'||msg.seed!==s.seed||msg.round!==s.round||
    !Number.isInteger(msg.dir)||msg.dir< -1||msg.dir>7||!Number.isSafeInteger(msg.seq)||msg.seq<=(p.seq??-1)||
    !Number.isInteger(msg.tick)||msg.tick>s.t+4||msg.tick<s.t-45)return false
  p.seq=msg.seq
  p.lastInput=s.t
  if(p.dir!==msg.dir){p.push=0;p.locked=false}
  p.dir=msg.dir
  if(msg.bomb===true&&s.t>=0)p.action=true
  if(msg.use===true&&s.t>=0)p.use=true
  return true
}
function plant(s,p){
  p.action=false
  const k=cell(s,p)
  if(s.bombs.some(b=>b.k===k)||s.bombs.filter(b=>b.owner===p.slot).length>=p.cap)return
  if(p.curse==='jam'||s.grid[k]!=='.')return
  s.bombs.push(bombSpec(s,p,k))
  p.laid++;s.events.push({kind:'plant',t:s.t,k})
}
function move(s,p,pushed){
  const before=cell(s,p),wall=walk(s,p,p.dir),k=cell(s,p)
  if(wall>=0&&p.dir<4&&!p.locked){
    const b=s.bombs.find(v=>v.k===wall)
    if(!b||b.slide!=null||pushed.has(b))p.push=0
    else if(p.kick&&!p.roll){
      if(kick(s,b,p)){pushed.add(b);p.locked=true}
    }else if(++p.push>=11){
      const path=route(s,wall,p.dir,p.roll?4:1)
      if(path.length){
        pushed.add(b);b.k=path.at(-1)
        s.events.push({kind:'push',k:b.k,from:wall,t:s.t})
        p.locked=true;p.roll=false
      }
    }
  }else p.push=0
  if(before!==k){
    p.recent=p.recent.filter(([,t])=>s.t-t<15)
    p.recent.push([before,s.t])
    p.onGate=null
  }
  const g=s.gates[k]
  if(g&&p.onGate!==k&&Math.hypot(p.x-Math.round(p.x),p.y-Math.round(p.y))<.39){
    p.onGate=k
    if(s.t>=g.until){
      g.d=(g.d+1)%4;g.until=s.t+90;g.by=p.slot
      s.events.push({kind:'gate',k,t:s.t})
    }
  }
  take(s,p,k)
}
export function standings(s){
  const rows=s.players.filter(p=>!p.dnf).sort((a,b)=>b.wins-a.wins||a.sum-b.sum)
  const places=[]
  let prev
  for(const [i,p] of rows.entries()){
    p.rank=prev&&prev.wins===p.wins&&prev.sum===p.sum?prev.rank:i+1
    ;(places[p.rank-1]??=[]).push(p.id)
    prev=p
  }
  return places
}
function settle(s){
  const alive=s.players.filter(p=>p.alive)
  if(s.t<finale(s)+600&&alive.length>1)return
  for(const p of s.players){
    if(p.alive)p.place=1
    if(p.alive&&alive.length===1)p.wins++
    p.rounds.push(p.place)
    p.sum+=p.place||s.players.length
  }
  s.phase='pause';s.end=s.t+180
}
export function tick(s){
  if(s.phase==='finished')return
  s.t++
  if(s.phase==='pause'){
    if(s.t>=s.end){
      if(s.round<3)begin(s)
      else{s.phase='finished';s.places=standings(s)}
    }
    return
  }
  if(s.t<0)return
  s.events=s.events.filter(e=>s.t-e.t<60||e.kind==='out')
  for(const [k,f] of s.fire)if(f.until<=s.t)s.fire.delete(k)
  if(s.t===finale(s)){
    // Break open bottlenecks before the four warning bands sweep inward.
    for(let k=0;k<s.grid.length;k++)if(s.grid[k]!=='.'){
      s.grid[k]='.'
      s.events.push({kind:'clear',k,t:s.t})
    }
  }
  const band=s.bands[s.t-s.extraTime]
  if(band){
    for(const k of band){
      s.grid[k]='X';delete s.items[k];delete s.gates[k]
    }
    s.bombs=s.bombs.filter(b=>s.grid[b.k]!=='X')
  }
  const active=s.players.filter(p=>p.alive&&!p.dnf)
  ailments(s,active)
  // Loss of focus or a stalled socket must not leave a direction held forever.
  for(const p of active)if(p.lastInput!=null&&s.t-p.lastInput>45)p.dir=-1
  for(const p of active)if(p.level!=null){
    const old=p.dir
    think(s,p)
    if(old!==p.dir){p.push=0;p.locked=false}
  }
  const pushed=new Set()
  for(const p of active)if(p.use)use(s,p,pushed)
  for(const p of active)if(p.action)plant(s,p)
  for(const p of active)move(s,p,pushed)
  rollBombs(s)
  explode(s);hits(s);settle(s)
}
export function view(s){
  const {w,h,t,round,seed,phase,bombs,gates,items,end}=s
  return {w,h,t,round,seed,phase,bombs,gates,items,end,extraTime:s.extraTime,grid:s.grid.join(''),fire:[...s.fire.keys()],
    events:s.events.filter(e=>e.kind!=='clear'&&(e.kind==='out'||t-e.t<=30)),
    players:s.players.map(({brain,recent,action,use,push,locked,onGate,lastInput,...p})=>p)}
}
