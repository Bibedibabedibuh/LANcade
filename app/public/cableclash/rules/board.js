import {adjacent,gates,mazeCells,mazeLeft,preset,powers} from '../arena.js'
export {move} from '../arena.js'

export const modes=['length','collected','combined','lms']
export const lifeCounts=[1,3,5]
export const defaults={duration:120,speed:1,mode:modes[0],lives:3,arena:"classic",powers:true,events:true,retain:true,wrap:false,tunnels:false,obstacles:false}
export function settings(options){
  const map=preset(options.arena??defaults.arena)
  if(!map)throw RangeError('Unbekannte Arena')
  const result={...defaults,...map,...options,arena:map.arena}
  if(!lifeCounts.includes(result.lives))throw RangeError('Ungültige Anzahl Leben')
  return result
}
export function direct(s,a,b){
  const ax=a%s.w,bx=b%s.w,ay=Math.floor(a/s.w),by=Math.floor(b/s.w)
  const dx=Math.abs(ax-bx),dy=Math.abs(ay-by)
  let best=dx+dy
  if(!s.options.wrap)return best
  if(dx>s.w/2)for(const y of s.gates.rows)best=Math.min(best,s.w-dx+Math.abs(ay-y)+Math.abs(by-y))
  if(dy>s.h/2)for(const x of s.gates.cols)best=Math.min(best,s.h-dy+Math.abs(ax-x)+Math.abs(bx-x))
  return best
}
export function distance(s,a,b){
  const d=direct(s,a,b)
  if(!s.portals.length)return d
  let best=d
  for(let i=0;i<s.portals.length;i++){
    best=Math.min(best,direct(s,a,s.portals[i])+direct(s,s.portals[i^1],b))
  }
  return best
}

// Use rotationally symmetric pairs and leave the first five steps of every
// starting lane open. Keep a clear approach on all sides of the tunnel.
function layout(s){
  const {w,h,options}=s
  if(!options.tunnels&&!options.obstacles)return
  const reserved=occupied(s)
  for(const p of s.players){
    let c=p.body[0]
    for(let i=0;i<5;i++){
      c=adjacent(s,c,p.dir)
      reserved.add(c)
    }
  }
  const mirror=c=>w*h-1-c
  if(options.obstacles&&options.arena==='maze')s.blocks=mazeCells(w,h)
  const candidates=[]
  for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
    const c=y*w+x
    if(!reserved.has(c)&&!reserved.has(mirror(c)))candidates.push(c)
  }
  function pair(target,list){
    let best,score=Infinity
    for(const c of candidates){
      const gap=direct(s,c,target)
      if(gap>=score||direct(s,c,mirror(c))<3)continue
      if(s.portals.some(a=>direct(s,c,a)<3)||s.blocks.some(a=>direct(s,c,a)<3))continue
      best=c
      score=gap
    }
    if(best!=null)list.push(best,mirror(best))
  }
  if(options.tunnels){
    pair(Math.floor(h*.25)*w+Math.floor(w*.3),s.portals)
    pair(Math.floor(h*.28)*w+Math.floor(w*.7),s.portals)
    pair(Math.floor(h*.5)*w+Math.floor(w*.18),s.portals)
  }
  if(options.obstacles){
    const mid=w/2
    if(options.arena==='maze')return
    if(options.arena==='serverroom'){
      for(let y=1;y<h-1;y++)for(let x=mid-6;x<mid+6;x++){
        const dx=Math.abs(x-mid+.5),dy=Math.abs(y-h/2+.5)
        const wall=(dx===3.5||dx===4.5)&&dy>1&&dy<h/2-3
        const c=y*w+x
        if(wall&&!reserved.has(c)&&!s.portals.some(a=>direct(s,c,a)<2))s.blocks.push(c)
      }
      return
    }
    pair(Math.floor(h*.3)*w+Math.floor(w*.68),s.blocks)
    pair(Math.floor(h*.5)*w+Math.floor(w*.32),s.blocks)
    if(w>=24)pair(2*w+Math.floor(w*.5),s.blocks)
    if(w>=32)pair(Math.floor(h*.55)*w+Math.floor(w*.13),s.blocks)
  }
}
export function enqueue(p,d){
  if(!p.body.length||p.queue.length>=2||!Number.isInteger(d)||d<0||d>3)return false
  if((d%2)===(p.queue.at(-1)??p.dir)%2)return false
  p.queue.push(d)
  return true
}
export function initial(roster,options,rng){
  const n=roster.length
  if(n<2||n>12)throw RangeError('2 bis 12 Plätze')
  const [baseW,baseH]=[[18,11],[24,14],[28,16],[32,18],[34,19],[36,20]][Math.ceil(n/2)-1]
  const wide=['serverroom','maze'].includes(options.arena)
  const [width,h]=wide?(n>=9?[40,22]:[36,20]):[baseW,baseH]
  const w=options.arena==='maze'?width+2:width
  const s={w,h,options,rng,food:new Map(),players:[],quota:n===2?5:Math.min(22,n*2),
    portals:[],blocks:[],time:0,tick:0,events:[],finished:false}
  s.gates=gates(s)
  // Two offset lanes per pair. Everyone gets a chip three straight steps away.
  const length=n===2?6:5,flip=rng()<.5,offset=Math.floor(rng()*n)
  for(const [slot,player] of roster.entries()){
    const k=(slot+offset)%n
    const left=!!(k%2)===flip,dir=left?0:2
    const y=n===2?(k?h-3:2):1+Math.round(k*(h-3)/(n-1))
    const start=n===2?5:length+Math.floor((baseW-20)/5)
    const x=options.arena==='maze'?Math.min(start,mazeLeft(w)-6):start
    const head=y*w+(left?x:w-1-x)
    const body=Array.from({length},(_,i)=>head+(left?-i:i))
    s.food.set(head+(left?3:-3),{value:1,until:12000})
    s.players.push({...player,slot,dir,body,queue:[],pending:0,back:0,spawn:null,
      lives:options.mode==='lms'?options.lives:undefined,
      steps:0,magnet:0,firewall:false,ghost:0,lag:0,clock:0,safe:0,carry:0,
      pickups:0,kills:0,selfHits:0,tunnels:0,comeback:0,worst:1,
      length,collected:0,points:0,crashes:0,gaps:0,
      record:length,life:0,bornTick:0,longest:0,dnf:false,ack:0})
  }
  layout(s)
  if(options.arena==='maze'&&options.obstacles){
    s.wallSet=new Set(s.blocks)
    s.deadEnds=deadEnds(s)
  }
  refill(s)
  return s
}
// A two-lane dead end has no single tile with just one exit. Peel the
// graph of clear 2x2 squares, then keep junction tiles on the main route.
function deadEnds(s){
  const {w,h,wallSet}=s,paths=new Set(),ends=new Set()
  const square=c=>[c,c+1,c+w,c+w+1]
  for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){
    const c=y*w+x
    if(square(c).every(i=>!wallSet.has(i)))paths.add(c)
  }
  const exits=new Set(s.portals)
  if(s.options.wrap){
    for(const x of s.gates.cols){exits.add(x);exits.add((h-1)*w+x)}
    for(const y of s.gates.rows){exits.add(y*w);exits.add((y+1)*w-1)}
  }
  let changed
  do{
    changed=false
    for(const c of paths){
      if([c-1,c+1,c-w,c+w].filter(i=>paths.has(i)).length>=2)continue
      const tiles=square(c)
      if(tiles.some(i=>exits.has(i)))continue
      paths.delete(c)
      for(const i of tiles)ends.add(i)
      changed=true
    }
  }while(changed)
  for(const c of paths)for(const i of square(c))ends.delete(i)
  return ends
}
export function occupied(s,allowGates=false){
  const cells=new Set(s.food.keys())
  if(s.deadEnds)for(const c of s.deadEnds)cells.add(c)
  if(s.options.wrap&&!allowGates){
    for(const x of s.gates.cols){cells.add(x);cells.add((s.h-1)*s.w+x)}
    for(const y of s.gates.rows){cells.add(y*s.w);cells.add((y+1)*s.w-1)}
  }
  for(const c of s.blocks)cells.add(c)
  for(const c of s.portals)cells.add(c)
  for(const p of s.players)for(const c of p.body)cells.add(c)
  return cells
}
const powerNames=Object.keys(powers)
export function refill(s){
  const quota=s.active?.kind==='storm'?s.quota*2:s.quota
  if(s.food.size>=quota)return
  const cells=occupied(s),regions=Array(8).fill(0)
  for(const p of s.players)if(p.spawn)for(const cell of p.spawn.area)cells.add(cell)
  const region=c=>Math.floor(c%s.w*4/s.w)+(c>=s.w*s.h/2?4:0)
  for(const c of s.food.keys())regions[region(c)]++
  while(s.food.size<quota){
    let best=-1,score=-Infinity
    for(let i=0;i<60;i++){
      const c=Math.floor(s.rng()*s.w*s.h)
      if(cells.has(c))continue
      const value=s.rng()-regions[region(c)]
      if(value>score){best=c;score=value}
    }
    if(best<0)break
    const roll=s.rng()
    const final=s.end!=null&&s.end-s.time<=15000
    const gold=s.active?.kind==='gold',overload=s.active?.kind==='overload'
    const power=!gold&&s.options.powers&&s.time>=12000&&roll>.90
    const value=gold?3:overload?(roll<.5?3:2):final?(roll<.22?3:roll<.62?2:1):roll<.05?3:roll<.25?2:1
    const until=s.active?.kind==='storm'&&s.food.size>=s.quota?s.active.until:s.time+12000
    s.food.set(best,power?{power:powerNames[Math.floor(s.rng()*powerNames.length)],value:0,until}:{value,until})
    cells.add(best)
    regions[region(best)]++
  }
}

// Prefer four free steps and both exits. With long cables, an overdue
// respawn may use three free steps and one exit, then two steps after 1.9 s. Recheck before spawning.
// Reserve only against other spawns. Live snakes never hit invisible barriers.
function strip(s,c,d,blocked,compact=false,tight=false){
  const wrap=compact&&s.options.wrap
  const body=[c],lane=[c]
  for(let i=1;i<4;i++)body.push(adjacent(s,body.at(-1),d^2,wrap))
  for(let i=1;i<=(tight?2:compact?3:4);i++)lane.push(adjacent(s,lane.at(-1),d,wrap))
  const exits=[adjacent(s,c,(d+1)%4,wrap),adjacent(s,c,(d+3)%4,wrap)].filter(a=>a>=0&&!blocked.has(a))
  if(exits.length<(compact?1:2))return
  const area=[...body,...lane.slice(1),...exits]
  if(area.some(a=>a<0||blocked.has(a)))return
  return {body,dir:d,area,ahead:lane[tight?2:3],compact,tight}
}
// Never materialize the new body directly in front of a moving opponent.
function clearance(s,landing,heads){
  return heads.every(head=>distance(s,head,landing.body[0])>=5&&distance(s,head,landing.ahead)>=4&&
    landing.body.every(c=>distance(s,c,head)>2))
}
export function respawns(s){
  const waiting=s.players.filter(p=>!p.dnf&&p.lives!==0&&!p.body.length&&p.back-s.time<=700)
  if(!waiting.length)return
  const blocked=occupied(s,true)
  const heads=s.players.filter(p=>p.body.length).map(p=>p.body[0])
  // Rotate priority when several players are looking for the same free region.
  const first=s.tick%waiting.length
  for(let j=0;j<waiting.length;j++){
    const p=waiting[(j+first)%waiting.length]
    const landing=p.spawn&&strip(s,p.spawn.body[0],p.spawn.dir,blocked,p.spawn.compact,p.spawn.tight)
    if(landing&&clearance(s,landing,heads)){
      if(s.time>=p.back){
        Object.assign(p,{body:landing.body,dir:landing.dir,life:s.time,bornTick:s.tick,spawn:null,back:0})
        p.pending=Math.max(0,p.carry-4)
        p.carry=0
        p.safe=s.time+1500
        const bonus=landing.ahead
        s.food.set(bonus,{value:s.active?.kind==='gold'?3:1,until:s.time+6000})
        heads.push(p.body[0])
        s.events.push({kind:'return',slot:p.slot,cell:p.body[0]})
      }
      for(const c of landing.area)blocked.add(c)
      continue
    }
    // A changed preview must not restart the entire waiting period.
    const waited=s.time-(p.crashAt??s.time)
    const compact=waited>=1500||s.time-p.back>=800
    let best,score=-1
    const start=Math.floor(s.rng()*s.w*s.h),rotation=Math.floor(s.rng()*4)
    const stride=s.rng()<.5?1:-1
    for(let i=0;i<s.w*s.h;i++){
      const c=(s.w*s.h+stride*i+start)%(s.w*s.h)
      if(blocked.has(c))continue
      const margin=Math.min(12,...heads.map(h=>distance(s,c,h)))
      if(margin<5||margin<=score)continue
      for(let k=0;k<4;k++){
        const d=(rotation+[0,2,1,3][k])%4
        const candidate=strip(s,c,d,blocked,compact,waited>=1900)
        if(candidate&&clearance(s,candidate,heads)){best=candidate;score=margin;break}
      }
      if(score>=12)break
    }
    p.spawn=best??null
    if(best){
      p.back=Math.max(p.back,s.time+(waited>=1500?130:400))
      for(const c of best.area)blocked.add(c)
    }
  }
}
