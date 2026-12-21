import {move,canDrop,enqueue,distance,cap} from './board.mjs'

// Shared forecast from the public board only. No access to queued turns.
export function forecast(s){
  const opens=new Uint8Array(s.w*s.h),risk=new Uint8Array(opens.length)
  for(const p of s.players){
    if(!p.body.length)continue
    let mayGrow=false
    const length=p.body.length-(p.warn?3:0)
    for(let d=0;d<4;d++){
      if(d===(p.dir^2))continue
      const c=move(s,p.body[0],d)
      if(c<0)continue
      if(length<cap&&(s.food.has(c)||s.scraps.has(c)&&s.scraps.get(c).owner!==p.slot))mayGrow=true
      risk[c]+=d===p.dir?4:2
    }
    for(let i=0;i<length;i++)opens[p.body[i]]=length-i+Number(mayGrow)
  }
  return {opens,risk,seen:new Uint16Array(opens.length),visit:0,queue:new Uint16Array(opens.length)}
}

// Flood fill in arrival order. Reuse scratch space across the candidates of this tick.
function explore(s,p,first,model,depth,shorten=false){
  const {opens,seen,queue}=model
  if(first<0||opens[first]>1)return
  const visit=++model.visit
  queue[0]=first
  seen[first]=seen[p.body[0]]=visit
  let food=Infinity,at=0,t=0,size=1
  while(at<size&&t<depth){
    t++
    const end=size
    for(;at<end;at++){
      const c=queue[at]
      if(food===Infinity&&(s.food.has(c)||s.scraps.has(c)&&s.scraps.get(c).owner!==p.slot))food=t
      if(t===depth)continue
      for(let d=0;d<4;d++){
        const a=move(s,c,d)
        if(a<0||seen[a]===visit)continue
        // A new drop can only take effect AFTER this move, exclusively on our own trail.
        if(opens[a]>t+1&&!(shorten&&opens[a]<=t+4&&p.body.includes(a)))continue
        seen[a]=visit
        queue[size++]=a
      }
    }
  }
  return {area:size,depth:t,food}
}
export function plan(s,p,model){
  const level=p.botLevel,depth=[s.players.length===2?5:4,6,12][level]
  let best=-Infinity,dir=p.dir,chosen
  for(const d of [p.dir,(p.dir+1)%4,(p.dir+3)%4]){
    const c=move(s,p.body[0],d),route=explore(s,p,c,model,depth)
    if(!route)continue
    const threat=model.risk[c]-(d===p.dir?4:2)
    const reward=36/route.food
    const space=Math.min(1,route.area/(depth*depth))
    let score=reward*(p.fed?(p.body.length>=cap ? .35 : 1):1.55)+space*[12,23,32][level]-threat*[9,17,36][level]
      +s.rng()*[13,8,2][level]+(d===p.dir?1:0)
    if(route.depth<depth)score-=[20,40,90][level]*(1-route.depth/depth)
    if(level>0){
      for(const q of s.players){
        if(q===p||!q.body.length)continue
        const next=move(s,q.body[0],q.dir)
        if(next>=0&&move(s,next,q.dir)===c)score+=level===2?22:6
        const gap=distance(s,c,q.body[0])
        if(gap===1)score-=6
        if(s.players.length===2&&p.fed&&p.body.length>=16)score-=Math.min(gap,9)*(level===2?3:1.5)
      }
    }
    if(score>best){best=score;dir=d;chosen=route}
  }
  if(!chosen)return
  enqueue(p,dir)
  if(!canDrop(s,p)||chosen.area>Math.min(depth*depth*.5,p.body.length+6))return
  // Only pay three segments if the chosen turn can actually lead out via the tail.
  const first=move(s,p.body[0],dir)
  const check=Math.min(depth,5)
  const normal=check===depth?chosen:explore(s,p,first,model,check)
  const exit=explore(s,p,first,model,check,true)
  const urgent=normal.depth<check&&exit.depth>normal.depth
  const improves=exit.area>=normal.area*1.6&&exit.area>=normal.area+3
  const protectPoints=s.nextScore-s.time<2200&&p.fed&&p.body.length%4!==3
  if((urgent||improves&&!protectPoints)&&(level||s.rng()<.5))p.request=true
}
