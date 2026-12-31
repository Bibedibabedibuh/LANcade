import {next,FIRE,FUSE,cell,finale,allied,gateExit} from '../../public/toyboxtnt/rules.js'
import {drop,protect} from './items.mjs'
import {haunt,comeback} from './revenge.mjs'

// All rays in a batch read the same grid. A ray hitting a bomb ends there;
// the new blast is a separate cross, even if its fuse was already due.
export function rays(s,b,turn=true){
  const cells=[{k:b.k}],paths=[]
  for(let d=0;d<4;d++){
    let dir=d,k=b.k,operator
    const path=[k]
    for(let i=0;i<b.range;i++){
      k=next(s,k,dir)
      if(k<0||'#X'.includes(s.grid[k]))break
      cells.push({k,operator})
      path.push(k)
      if((!b.pierce&&'+E'.includes(s.grid[k]))||s.bombs.some(other=>other.k===k))break
      const gate=s.gates[k]
      if(turn&&gate?.d===dir){
        dir=gateExit(dir)
        operator=gate.by
      }
    }
    if(path.length>1)paths.push(path)
  }
  return {cells,paths}
}

export function explode(s){
  const due=s.bombs.filter(b=>b.at<=s.t||s.fire.has(b.k))
  // Airborne bombs can't be kicked or set off before the warning expires.
  if(s.throws.length){
    due.push(...s.throws.filter(b=>b.at<=s.t))
    s.throws=s.throws.filter(b=>b.at>s.t)
  }
  if(!due.length)return
  due.sort((a,b)=>a.k-b.k)
  const queue=due.map(b=>({b,root:b})),seen=new Set(due),broken=new Set(),counts=new Map()
  for(const {b,root} of queue){
    const {cells,paths}=rays(s,b)
    counts.set(root,(counts.get(root)||0)+1)
    s.events.push({kind:'blast',owner:b.owner,k:b.k,t:s.t,paths})
    for(const {k,operator} of cells){
      let f=s.fire.get(k)
      if(!f)s.fire.set(k,f={sources:[]})
      f.until=s.t+FIRE
      f.sources.push({owner:b.owner,operator,until:f.until,ghost:b.ghost})
      if('+E'.includes(s.grid[k]))broken.add(k)
      const other=s.bombs.find(v=>v.k===k)
      if(other&&!seen.has(other)){seen.add(other);queue.push({b:other,root})}
    }
  }
  for(const [b,n] of counts){
    const p=s.players[b.owner]
    if(n>=3)p.chain=Math.max(n,p.chain)
  }
  s.bombs=s.bombs.filter(b=>!seen.has(b))
  for(const k of broken){
    const extra=s.grid[k]==='E'?'bomb':drop(s)
    if(extra)s.items[k]=extra
    s.grid[k]='.'
    s.events.push({kind:'crack',k,t:s.t})
  }
}

export function hits(s){
  const alive=s.players.filter(p=>p.alive),out=[],returns=new Set()
  for(const p of alive){
    const k=cell(s,p)
    let f=s.fire.get(k)
    if(f&&s.mode==='team'){
      const sources=f.sources.filter(a=>a.until>s.t&&!allied(p,s.players[a.owner]))
      f=sources.length?{...f,sources}:null
    }
    if(s.hot?.victim===p.slot)f={sources:[]}
    if(!f&&s.grid[k]!=='X'&&!p.dnf){
      if(p.recent.some(([pos,t])=>s.t-t<=15&&s.fire.get(pos)?.until===s.t+FIRE)){
        p.close++;p.recent=[]
      }
      continue
    }
    if(f&&!p.dnf&&s.grid[k]!=='X'){
      if(s.t>=p.shield){
        s.events.push({kind:'hit',slot:p.slot,t:s.t})
        for(const a of f.sources)if(a.ghost&&a.until>s.t&&a.owner!==p.slot)returns.add(a.owner)
      }
      if(protect(s,p))continue
    }
    const sources=f?.sources.filter(a=>a.until>s.t)||[]
    const own=sources.some(a=>a.owner===p.slot)
    if(own)p.self++
    for(const i of new Set(sources.map(a=>a.operator))){
      if(i!=null&&i!==p.slot)s.players[i].redirect++
    }
    for(const i of new Set(sources.map(a=>a.owner)))if(i!==p.slot){
      s.players[i].kills++
      s.events.push({kind:'cheer',slot:i,t:s.t})
    }
    out.push(p)
    // Record the surfaces struck now. A broken crate must not move its stain
    // to the next wall later in a long round.
    const walls=[0,1,2,3].map(d=>{
      let pos=k
      for(let j=0;j<3;j++){
        pos=next(s,pos,d)
        if(pos<0||s.grid[pos]!=='.')return pos
      }
      return -1
    })
    s.events.push({kind:'out',k,t:s.t,slot:p.slot,x:p.x,y:p.y,own,blast:!!f,walls})
  }
  for(const p of out){
    p.alive=false;p.outAt=s.t;p.place=alive.length-out.length+1
    if(s.revenge&&!p.dnf&&s.t<finale(s))haunt(s,p)
  }
  for(const b of s.bombs)if(b.remote&&!s.players[b.owner].alive){b.remote=false;b.at=s.t+FUSE}
  // Resolve the whole batch first. A return can displace an earlier placing.
  for(const slot of returns)comeback(s,s.players[slot])
  if(s.revenge&&(out.length||returns.size)){
    for(const p of s.players)if(!p.alive&&p.outAt!=null)
      p.place=1+s.players.filter(q=>q.alive||q.outAt>p.outAt).length
  }
}
