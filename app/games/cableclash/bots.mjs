import {move,enqueue,distance} from './board.mjs'

// Shared forecast from the public board only. No access to queued turns.
export function forecast(s){
  const opens=new Uint16Array(s.w*s.h),risk=new Uint8Array(opens.length)
  for(const p of s.players){
    if(!p.body.length)continue
    let growth=0
    const length=p.body.length
    for(let d=0;d<4;d++){
      if(d===(p.dir^2))continue
      const c=move(s,p.body[0],d)
      if(c<0)continue
      growth=Math.max(growth,s.food.get(c)?.value??0)
      risk[c]+=d===p.dir?4:2
    }
    for(let i=0;i<length;i++)opens[p.body[i]]=length-i+p.pending+growth
  }
  if(s.portals.length){
    const [a,b]=s.portals
    opens[a]=opens[b]=Math.max(opens[a],opens[b])
    risk[a]=risk[b]=risk[a]+risk[b]
  }
  return {opens,risk,seen:new Uint16Array(opens.length),visit:0,queue:new Uint16Array(opens.length)}
}

// Flood fill in arrival order. Reuse scratch space across the candidates of this tick.
function explore(s,p,first,model,depth){
  const {opens,seen,queue}=model
  if(first<0||opens[first]>1)return
  const visit=++model.visit
  queue[0]=first
  seen[first]=seen[p.body[0]]=visit
  let food=0,at=0,t=0,size=1
  while(at<size&&t<depth){
    t++
    const end=size
    for(;at<end;at++){
      const c=queue[at]
      const item=s.food.get(c)
      if(item)food=Math.max(food,(1+.45*(item.value-1))/t)
      if(t===depth)continue
      for(let d=0;d<4;d++){
        const a=move(s,c,d)
        if(a<0||seen[a]===visit)continue
        if(opens[a]>t+1)continue
        seen[a]=visit
        queue[size++]=a
      }
    }
  }
  return {area:size,depth:t,food}
}
export function plan(s,p,model){
  const level=p.botLevel,depth=[s.players.length===2?5:4,6,12][level]
  const protecting=s.options.mode!=='collected'&&s.end-s.time<12000&&p.rank===1
  let best=-Infinity,dir=p.dir
  for(const d of [p.dir,(p.dir+1)%4,(p.dir+3)%4]){
    const c=move(s,p.body[0],d),route=explore(s,p,c,model,depth)
    if(!route)continue
    const threat=model.risk[c]-(d===p.dir?4:2)
    const reward=40*route.food
    const space=Math.min(1,route.area/(depth*depth))
    let score=reward*(protecting ? .35 : 1)+space*[12,23,32][level]-threat*[9,17,36][level]
      +s.rng()*[13,8,2][level]+(d===p.dir?1:0)
    if(route.depth<depth)score-=[20,40,90][level]*(1-route.depth/depth)
    if(level>0){
      for(const q of s.players){
        if(q===p||!q.body.length)continue
        const next=move(s,q.body[0],q.dir)
        if(s.options.mode!=='collected'&&!protecting&&next>=0&&move(s,next,q.dir)===c)score+=level===2?14:4
        const gap=distance(s,c,q.body[0])
        if(gap===1)score-=6
      }
    }
    if(score>best){best=score;dir=d}
  }
  enqueue(p,dir)
}
