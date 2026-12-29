import {arena,scheduleBands} from './arena.mjs'
import {ghosts,endGhosts} from './revenge.mjs'
import {startPotato,passPotato,chase} from './potato.mjs'
import {think} from './bots.mjs'
import {explode,hits} from './blast.mjs'
import {finale,closing,cell,route,walk,RATE,GATE_LOCK} from '../../public/toyboxtnt/rules.js'
import {resetGear,take,attract,ailments,kick,rollBombs,use,bombSpec} from './items.mjs'

export function match(roster,seed,switches=true,mode='classic'){
  let bits=seed>>>0
  const random=()=>((bits=(Math.imul(bits,1664525)+1013904223)>>>0)/4294967296)
  const players=roster.map((p,slot)=>({...p,slot,wins:0,sum:0,rounds:[],chain:0,redirect:0,close:0,kills:0,self:0,laid:0,vicePoints:0}))
  const s={players,seed,random,switches:switches&&mode!=='hot',mode,revenge:mode==='revenge'&&players.length>=3,round:0,phase:'play'}
  if(mode==='team')for(const p of players)p.team=p.slot%2
  begin(s)
  return s
}
function begin(s){
  const first=!s.round
  s.round++
  Object.assign(s,arena(s.players.length,s.switches,s.seed+s.round),{phase:'play',t:first?-180:0,bombs:[],fire:new Map(),events:[],items:{},extraTime:0,throws:[],showdown:null})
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
      ghost:null,returned:false,outAt:null,facing:4,carrying:false,
      dir:-1,heading:-1,action:false,plantSeq:null,push:0,locked:false,lastInput:null,recent:[],brain:{next:1+Math.floor(s.random()*18)}})
  }
  if(s.mode==='hot')startPotato(s)
}
export function input(s,p,msg){
  if(!(p?.alive||p?.ghost)||p.dnf||s.phase!=='play'||msg.seed!==s.seed||msg.round!==s.round||
    !Number.isInteger(msg.dir)||msg.dir< -1||msg.dir>7||!Number.isSafeInteger(msg.seq)||msg.seq<=(p.seq??-1)||
    !Number.isInteger(msg.tick)||msg.tick>s.t+4||msg.tick<s.t-45)return false
  p.seq=msg.seq
  p.lastInput=s.t
  if(p.dir!==msg.dir){p.push=0;p.locked=false}
  p.dir=msg.dir
  if(s.mode!=='hot'&&s.t>=0){
    if(msg.bomb===true){
      p.action=true
      // Multiple presses in one step share one attempt. Direction updates have their own seq.
      if(p.alive)p.plantSeq=msg.seq
    }
    if(msg.use===true&&p.alive)p.use=true
  }
  return true
}
function plant(s,p){
  p.action=false
  const k=cell(s,p)
  const under=s.bombs.find(b=>b.k===k)
  if(under)return under.disguise&&under.owner!==p.slot?'blocked':'occupied'
  if(s.bombs.filter(b=>b.owner===p.slot).length>=p.cap)return 'empty'
  if(p.curse==='jam')return 'jam'
  if(s.grid[k]!=='.')return 'blocked'
  const bomb=bombSpec(s,p,k)
  if(p.decoy){
    bomb.disguise=['power','speed','bomb','heart'][Math.floor(s.random()*4)]
    p.decoy=false
  }
  s.bombs.push(bomb)
  p.laid++;s.events.push({kind:'plant',t:s.t,k})
  return 'placed'
}
function move(s,p,pushed){
  const before=cell(s,p),wall=walk(s,p,p.dir),k=cell(s,p)
  if(p.kick&&wall>=0&&p.dir<4&&!p.locked){
    const b=s.bombs.find(v=>v.k===wall)
    if(!b||b.slide!=null||pushed.has(b))p.push=0
    else if(!p.roll){
      if(kick(s,b,p)){pushed.add(b);p.locked=true}
    }else if(++p.push>=11){
      const path=route(s,wall,p.dir,4,true)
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
      g.d=(g.d+1)%4;g.until=s.t+GATE_LOCK;g.by=p.slot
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
  const team=s.mode==='team',decided=team?new Set(alive.map(p=>p.team)).size<2:alive.length<=1
  if(!s.hot&&!decided&&!s.showdown&&s.players.length>=4&&alive.length===2&&s.t<finale(s)){
    const final=Math.min(finale(s),s.t+25*RATE)
    const rings=Number(final-s.t>=10*RATE)+Number(final-s.t>=19*RATE)
    s.showdown={start:s.t,final,rings}
    scheduleBands(s)
    for(const b of s.bombs)if(b.remote)b.at=Math.min(b.at,final+600)
  }
  if(s.t<finale(s)+600&&!decided)return
  if(s.revenge)endGhosts(s)
  for(const p of s.players){
    if(team){
      p.place=!decided||!alive.length||p.team===alive[0].team?1:2
      if(decided&&alive.length&&p.place===1&&!p.dnf)p.wins++
    }else{
      if(p.alive)p.place=1
      if(p.alive&&alive.length===1)p.wins++
    }
    p.rounds.push(p.place)
    p.sum+=p.place||s.players.length
  }
  s.phase='pause';s.end=s.t+180
}
export function tick(s,onPlant){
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
  if(s.t===finale(s)&&s.revenge)endGhosts(s)
  if(s.t===finale(s)||s.showdown&&s.t===s.showdown.start+3*RATE){
    // Break open escape lanes before the first ring. Never reopen a closed ring.
    for(let k=0;k<s.grid.length;k++)if('#+E'.includes(s.grid[k])){
      if(s.grid[k]==='#'&&s.t<finale(s)&&closing(s,k)>=finale(s))continue
      s.grid[k]='.'
      s.events.push({kind:'clear',k,t:s.t})
    }
  }
  const band=s.bands[s.showdown?s.t:s.t-s.extraTime]
  if(band){
    for(const k of band){
      s.grid[k]='X';delete s.items[k];delete s.gates[k]
    }
    s.bombs=s.bombs.filter(b=>s.grid[b.k]!=='X')
  }
  const active=s.players.filter(p=>p.alive&&!p.dnf)
  ailments(s,active)
  // Loss of focus or a stalled socket must not leave a direction held forever.
  for(const p of s.players)if(p.lastInput!=null&&s.t-p.lastInput>45)p.dir=-1
  if(s.revenge&&s.t<finale(s))ghosts(s)
  for(const p of active)if(p.level!=null){
    const old=p.dir
    if(s.hot)chase(s,p,active)
    else think(s,p)
    if(old!==p.dir){p.push=0;p.locked=false}
  }
  const pushed=new Set()
  for(const p of active)if(p.use)use(s,p,pushed)
  for(const p of active)if(p.action){
    const result=plant(s,p)
    if(p.plantSeq!=null)onPlant?.(p,p.plantSeq,result)
    p.plantSeq=null
  }
  for(const p of active)move(s,p,pushed)
  attract(s,active)
  rollBombs(s)
  if(s.hot)passPotato(s,active)
  explode(s);hits(s);settle(s)
}
export function view(s){
  const {w,h,t,round,seed,phase,bombs,gates,items,end}=s
  return {w,h,t,round,seed,phase,bombs,gates,items,end,extraTime:s.extraTime,grid:s.grid.join(''),fire:[...s.fire.keys()],
    mode:s.mode,hot:s.hot,revenge:s.revenge,throws:s.throws,showdown:s.showdown,
    events:s.events.filter(e=>e.kind!=='clear'&&(e.kind==='out'||t-e.t<=30)),
    players:s.players.map(({brain,recent,action,plantSeq,use,push,locked,onGate,lastInput,...p})=>p)}
}
