import {cell,blocked,next,DX,DY,speed,RATE} from '../../public/toyboxtnt/rules.js'

function light(s,p,at){
  p.carrying=true
  s.hot={owner:p.slot,at:at+9*RATE,lock:at}
}
export function startPotato(s){
  // Keep the permanent posts as cover, open every route between them.
  s.grid=s.grid.map(v=>v==='#'?'#':'.')
  s.bands={}
  const players=s.players.filter(p=>p.alive)
  if(players.length)light(s,players[(s.seed+s.round-1)%players.length],0)
  else s.hot=null
}
export function passPotato(s,active){
  const hot=s.hot,p=s.players[hot.owner]
  delete hot.victim
  // A withdrawal can settle the duel even on the expiry tick.
  if(active.length<2){p.carrying=false;return}
  if(p.dnf||s.t>=hot.at){
    p.carrying=false
    const rest=active.filter(q=>q!==p&&!q.dnf)
    if(rest.length>1)light(s,rest[Math.floor(s.random()*rest.length)],s.t)
    if(!p.dnf){
      s.hot.victim=p.slot
      if(hot.from!=null){
        s.players[hot.from].kills++
        s.events.push({kind:'cheer',slot:hot.from,t:s.t})
      }
      s.events.push({kind:'blast',owner:p.slot,t:s.t,k:cell(s,p),paths:[]})
    }
    return
  }
  if(s.t<hot.lock)return
  const q=active.find(q=>q!==p&&!q.dnf&&Math.hypot(q.x-p.x,q.y-p.y)<=.64)
  if(!q)return
  p.carrying=false;q.carrying=true
  hot.from=p.slot;hot.owner=q.slot;hot.lock=s.t+RATE
  s.events.push({kind:'pass',t:s.t,slot:q.slot,k:cell(s,q)})
}

// Chase by path distance so the bots can get around posts. Runners favour
// open escape lanes and don't all pick the same corner.
export function chase(s,p,active){
  const {brain}=p
  if(brain.holder!==s.hot.owner){
    brain.holder=s.hot.owner;brain.next=s.t;brain.target=null
  }
  if(brain.target!=null){
    const x=brain.target%s.w,y=Math.floor(brain.target/s.w)
    if((x-p.x)*DX[p.dir]+(y-p.y)*DY[p.dir]>speed(p)*.5&&s.t<brain.timeout)return
    brain.target=null;p.dir=-1
  }
  if(s.t<brain.next)return
  brain.next=s.t+[19,13,9][p.level]
  const k=cell(s,p),carrier=s.players[s.hot.owner]
  const from=p.carrying?active.filter(q=>q!==p).map(q=>cell(s,q)):[cell(s,carrier)]
  const distances=new Map(from.map(k=>[k,0]))
  for(const a of from)for(let d=0;d<4;d++){
    const to=next(s,a,d)
    if(blocked(s,to)||distances.has(to))continue
    distances.set(to,distances.get(a)+1);from.push(to)
  }
  let best=-Infinity
  for(let d=0;d<4;d++){
    const to=next(s,k,d)
    if(!distances.has(to))continue
    const score=(p.carrying?-1:1)*distances.get(to)+s.random()*[2.3,1.3,.75][p.level]
    if(score>best){best=score;p.dir=d;brain.target=to}
  }
  brain.timeout=s.t+Math.ceil(1.6/speed(p))
}
