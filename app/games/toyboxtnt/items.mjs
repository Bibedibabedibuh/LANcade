import {items,curses,sweets,useMode} from '../../public/toyboxtnt/items.js'
import {cell,next,route,blocked,finale,closing,FUSE} from '../../public/toyboxtnt/rules.js'

const pool=Object.keys(items).filter(i=>!sweets.includes(i)&&!['skull','mystery','time'].includes(i))
const pick=(s,a)=>a[Math.floor(s.random()*a.length)]
export function drop(s){
  if(s.random()>=.32)return
  const r=s.random()
  if(r<.46)return pick(s,['power','speed','bomb','roll','power','speed'])
  if(r<.72)return pick(s,['kick','glove','remote','full','pierce','bombPass','wallPass'])
  if(r<.83)return pick(s,['heart','suit','heart','life','refill','time'])
  if(r<.92)return pick(s,['mystery','skull'])
  return pick(s,sweets)
}

export function resetGear(p){
  Object.assign(p,{cap:1,range:2,fast:0,roll:false,kick:false,glove:false,remote:false,
    pierce:false,bombPass:false,wallPass:false,shield:0,heart:false,lives:0,
    curse:null,until:0,use:false,lastItem:null})
}

export function take(s,p,k){
  let item=s.items[k]
  if(!item||s.fire.has(k))return
  delete s.items[k]
  if(item==='mystery')item=pick(s,pool)
  if(item==='time'&&(s.extraTime||s.t>=finale(s)))item='suit'
  if(sweets.includes(item))p.treats+=(sweets.indexOf(item)+1)*100
  else switch(item){
    case 'speed':p.fast=Math.min(2,p.fast+1);break
    case 'bomb':p.cap=Math.min(3,p.cap+1);break
    case 'power':p.range=Math.min(4,p.range+1);break
    case 'full':p.range=4;break
    case 'kick':p.bombPass=false;p.kick=true;break
    case 'bombPass':p.kick=false;p.roll=false;p.bombPass=true;break
    case 'roll':p.roll=true;p.bombPass=false;break
    case 'suit':p.shield=s.t+240;break
    case 'life':p.lives=Math.min(2,p.lives+1);break
    case 'refill':p.lives=2;break
    case 'time':
      s.extraTime=300
      for(const b of s.bombs)if(b.remote&&b.at>s.t)b.at+=300
      break
    case 'skull':p.curse=pick(s,Object.keys(curses));p.until=s.t+360;break
    default:p[item]=true
  }
  p.lastItem={item,t:s.t}
  s.events.push({kind:'take',k,t:s.t,slot:p.slot,item})
}
export function ailments(s,active){
  for(const p of active){
    if(!p.curse)continue
    if(p.until<=s.t){p.curse=null;continue}
    if(p.curse==='auto'&&s.t%24===0)p.action=true
    for(const q of active){
      if(q!==p&&!q.curse&&Math.hypot(q.x-p.x,q.y-p.y)<.58){
        q.curse=p.curse;q.until=p.until
      }
    }
  }
}

export function protect(s,p){
  if(s.t<p.shield)return true
  if(p.heart){p.heart=false;p.shield=s.t+45;return true}
  if(!p.lives)return false
  const choices=[]
  for(let k=0;k<s.grid.length;k++){
    if(blocked(s,k)||s.fire.has(k)||closing(s,k)<=s.t+90)continue
    const x=k%s.w,y=Math.floor(k/s.w)
    const distance=Math.min(8,...s.players.filter(q=>q.alive&&q!==p).map(q=>Math.hypot(q.x-x,q.y-y)),
      ...s.bombs.map(b=>Math.hypot(b.k%s.w-x,Math.floor(b.k/s.w)-y)))
    choices.push({x,y,distance})
  }
  const pos=choices.sort((a,b)=>b.distance-a.distance)[0]
  p.lives--;p.shield=s.t+90
  if(pos){
    s.events.push({kind:'return',k:cell(s,p),t:s.t})
    p.x=pos.x;p.y=pos.y;p.brain={next:s.t+10};p.dir=-1;p.recent=[];p.onGate=null
  }
  return true
}
export function kick(s,b,p){
  if(!route(s,b.k,p.dir,1).length)return false
  b.slide=p.dir;b.kicker=p.slot;b.step=s.t
  return true
}
export function rollBombs(s){
  for(const b of s.bombs){
    if(b.slide==null||s.t<b.step)continue
    const dest=route(s,b.k,b.slide,1)[0]
    if(dest==null||s.fire.has(b.k)){delete b.slide;continue}
    s.events.push({kind:'push',from:b.k,k:dest,t:s.t,frames:4})
    b.k=dest;b.step=s.t+4
  }
}
export function use(s,p,pushed){
  p.use=false
  const mode=useMode(s,p)
  if(mode==='stop'){
    for(const b of s.bombs)if(b.kicker===p.slot)delete b.slide
  }else if(mode==='remote'){
    const b=s.bombs.find(b=>b.owner===p.slot&&b.remote)
    b.at=s.t
  }else if(mode==='glove'){
    const k=cell(s,p),first=p.heading>=0?p.heading:2
    for(let i=0;i<4;i++){
      const d=(first+i)%4
      const b=s.bombs.find(v=>v.k===next(s,k,d))
      if(!b||pushed.has(b))continue
      let dest=b.k,landing
      for(let j=1;j<=3;j++){
        dest=next(s,dest,d)
        if(dest<0||s.grid[dest]==='X')break
        if(!blocked(s,dest)&&!s.players.some(v=>v.alive&&cell(s,v)===dest))landing=dest
      }
      if(landing!=null){
        s.events.push({kind:'push',t:s.t,from:b.k,k:landing,frames:12,jump:true})
        delete b.slide;b.k=landing;pushed.add(b)
      }
      return
    }
  }
}
export function bombSpec(s,p,k){
  const range=p.curse==='short'?1:p.range
  return {k,range,owner:p.slot,at:p.remote?finale(s)+600:s.t+FUSE,
    remote:p.remote,pierce:p.pierce,placed:s.t}
}
