import {adjacent} from '../../public/cableclash/arena.js'
export {move} from '../../public/cableclash/arena.js'

export const modes=['length','collected','combined']
export const defaults={duration:120,speed:1,mode:modes[0],wrap:false,tunnels:false,obstacles:false}
function direct(s,a,b){
  const dx=Math.abs(a%s.w-b%s.w),dy=Math.abs(Math.floor(a/s.w)-Math.floor(b/s.w))
  return s.options.wrap?Math.min(dx,s.w-dx)+Math.min(dy,s.h-dy):dx+dy
}
export function distance(s,a,b){
  const d=direct(s,a,b)
  if(!s.portals.length)return d
  const [x,y]=s.portals
  return Math.min(d,direct(s,a,x)+direct(s,y,b),direct(s,a,y)+direct(s,x,b))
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
  if(options.tunnels)pair(Math.floor(h*.25)*w+Math.floor(w*.3),s.portals)
  if(options.obstacles){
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
  const [w,h]=[[18,11],[24,14],[28,16],[32,18],[34,19],[36,20]][Math.ceil(n/2)-1]
  const s={w,h,options,rng,food:new Map(),players:[],quota:n===2?5:Math.min(22,n*2),
    portals:[],blocks:[],time:0,tick:0,events:[],finished:false}
  // Two offset lanes per pair. Everyone gets a chip three straight steps away.
  const length=n===2?6:5,flip=rng()<.5,offset=Math.floor(rng()*n)
  for(const [slot,player] of roster.entries()){
    const k=(slot+offset)%n
    const left=!!(k%2)===flip,dir=left?0:2
    const y=n===2?(k?h-3:2):1+Math.round(k*(h-3)/(n-1))
    const x=n===2?5:length+Math.floor((w-20)/5)
    const head=y*w+(left?x:w-1-x)
    const body=Array.from({length},(_,i)=>head+(left?-i:i))
    s.food.set(head+(left?3:-3),{value:1,until:12000})
    s.players.push({...player,slot,dir,body,queue:[],pending:0,back:0,spawn:null,
      length,collected:0,points:0,crashes:0,gaps:0,
      record:length,life:0,bornTick:0,longest:0,dnf:false,ack:0})
  }
  layout(s)
  refill(s)
  return s
}
export function occupied(s){
  const cells=new Set(s.food.keys())
  for(const c of s.blocks)cells.add(c)
  for(const c of s.portals)cells.add(c)
  for(const p of s.players)for(const c of p.body)cells.add(c)
  return cells
}
export function refill(s){
  if(s.food.size>=s.quota)return
  const cells=occupied(s),regions=Array(8).fill(0)
  for(const p of s.players)if(p.spawn)for(const cell of p.spawn.area)cells.add(cell)
  const region=c=>Math.floor(c%s.w*4/s.w)+(c>=s.w*s.h/2?4:0)
  for(const c of s.food.keys())regions[region(c)]++
  while(s.food.size<s.quota){
    let best=-1,score=-Infinity
    for(let i=0;i<60;i++){
      const c=Math.floor(s.rng()*s.w*s.h)
      if(cells.has(c))continue
      const value=s.rng()-regions[region(c)]
      if(value>score){best=c;score=value}
    }
    if(best<0)break
    const roll=s.rng()
    s.food.set(best,{value:roll<.05?3:roll<.25?2:1,until:s.time+12000})
    cells.add(best)
    regions[region(best)]++
  }
}

// Prefer four free steps and both exits. With long cables, an overdue
// respawn may use three free steps and one exit. Recheck before spawning.
// Reserve only against other spawns. Live snakes never hit invisible barriers.
function strip(s,c,d,blocked,compact=false){
  const body=[c],lane=[c]
  for(let i=1;i<4;i++)body.push(adjacent(s,body.at(-1),d^2))
  for(let i=1;i<=(compact?3:4);i++)lane.push(adjacent(s,lane.at(-1),d))
  const exits=[adjacent(s,c,(d+1)%4),adjacent(s,c,(d+3)%4)].filter(a=>a>=0&&!blocked.has(a))
  if(exits.length<(compact?1:2))return
  const area=[...body,...lane.slice(1),...exits]
  if(area.some(a=>a<0||blocked.has(a)))return
  return {body,dir:d,area,ahead:lane[3],compact}
}
// Never materialize the new body directly in front of a moving opponent.
function clearance(s,landing,heads){
  return heads.every(head=>distance(s,head,landing.body[0])>=5&&distance(s,head,landing.ahead)>=4&&
    landing.body.every(c=>distance(s,c,head)>2))
}
export function respawns(s){
  const waiting=s.players.filter(p=>!p.dnf&&!p.body.length&&p.back-s.time<=700)
  if(!waiting.length)return
  const blocked=occupied(s)
  const heads=s.players.filter(p=>p.body.length).map(p=>p.body[0])
  // Rotate priority when several players are looking for the same free region.
  const first=s.tick%waiting.length
  for(let j=0;j<waiting.length;j++){
    const p=waiting[(j+first)%waiting.length]
    const landing=p.spawn&&strip(s,p.spawn.body[0],p.spawn.dir,blocked,p.spawn.compact)
    if(landing&&clearance(s,landing,heads)){
      if(s.time>=p.back){
        Object.assign(p,{body:landing.body,dir:landing.dir,life:s.time,bornTick:s.tick,spawn:null,back:0})
        heads.push(p.body[0])
        s.events.push({kind:'return',slot:p.slot,cell:p.body[0]})
      }
      for(const c of landing.area)blocked.add(c)
      continue
    }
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
        const candidate=strip(s,c,d,blocked,s.time-p.back>=800)
        if(candidate&&clearance(s,candidate,heads)){best=candidate;score=margin;break}
      }
      if(score>=12)break
    }
    p.spawn=best??null
    if(best){
      p.back=Math.max(p.back,s.time+400)
      for(const c of best.area)blocked.add(c)
    }
  }
}
