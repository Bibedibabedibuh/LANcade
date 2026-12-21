import {dist,clear,sees,fits,solids,weapons} from '../../public/triggerfriends/rules.js'

// Half-field navigation grid. The doors open on approach. Rebuild only when a crate breaks.
export function navigation(s){
  if(s.nav?.broken===s.broken)return s.nav
  const blocks=solids(s.map,s.broken,-1),width=s.map.W*2,n=width*s.map.H*2
  const free=new Uint8Array(n),point=k=>({x:(k%width)/2,y:Math.floor(k/width)/2})
  for(let k=0;k<n;k++){
    const {x,y}=point(k)
    free[k]=+fits(blocks,x,y,.39)
  }
  const dirs=[1,-1,width,-width]
  function cell(p){
    const k=Math.round(p.y*2)*width+Math.round(p.x*2)
    if(free[k])return k
    for(const d of dirs)if(free[k+d])return k+d
    return k
  }
  const queue=new Int32Array(n)
  function flood(goal){
    const cost=new Int16Array(n).fill(30000)
    queue[0]=cell(goal);cost[queue[0]]=0
    let tail=1
    for(let i=0;i<tail;i++){
      const k=queue[i]
      for(const d of dirs)if(free[k+d]&&cost[k+d]===30000){
        cost[k+d]=cost[k]+1;queue[tail++]=k+d
      }
    }
    return cost
  }
  const routes=new Map()
  function route(goal){
    const k=cell(goal)
    if(!routes.has(k)){
      if(routes.size>=48)routes.clear()
      routes.set(k,flood(goal))
    }
    return routes.get(k)
  }
  function follow(p,goal){
    const cost=route(goal)
    let k=cell(p)
    for(let i=0;i<4;i++){
      let next=k
      for(const d of dirs)if(cost[k+d]<cost[next])next=k+d
      const q=point(next)
      const dx=q.x-p.x,dy=q.y-p.y
      if(![.25,.5,.75,1].every(f=>fits(blocks,p.x+dx*f,p.y+dy*f)))break
      k=next
    }
    return point(k)
  }
  return s.nav={broken:s.broken,follow,cell,route}
}
function cover(s,p,enemy){
  let best,score=Infinity
  for(let j=0;j<20;j++){
    const a=j*2.4,r=1.6+j*.18,q={x:p.x+r*Math.cos(a),y:p.y+r*Math.sin(a)}
    if(!fits(s.blocks,q.x,q.y,.45)||clear(s.blocks,enemy,q))continue
    const d=r+(clear(s.blocks,p,q)?0:4)
    if(d<score){score=d;best=q}
  }
  return best
}
export function think(s,p){
  const b=p.brain,t=s.t,l=p.level
  if(t<b.next)return
  const delay=[20,13,9][l]
  b.next=t+delay
  const visible=q=>sees(s.blocks,p,q)
  const foe=s.players.filter(q=>q!==p&&q.alive&&q.shield<=t&&visible(q)).sort((a,b)=>dist(p,a)-dist(p,b))[0]
  const danger=s.shots.find(q=>q.k===4&&dist(q,p)<2.65&&visible(q))
  const nav=navigation(s)
  let a=p.a,fire=false,action='',move
  if(foe){
    const d=dist(p,foe)
    b.last={x:foe.x,y:foe.y,until:t+90}
    if(b.target!==foe.slot){b.target=foe.slot;b.ready=t+delay}
    const gun=p.bag[p.slotGun],w=weapons[gun.k]
    const lead=l===2&&w.type==='Projektil'?Math.min(.4,d/w.speed):0
    a=Math.atan2(foe.y-p.y+foe.vy*lead,foe.x-p.x+foe.vx*lead)+(s.random()*2-1)*[12,7,4][l]*Math.PI/180
    if((gun.k===5&&d>4||gun.k===4&&d<3||gun.k===1&&d>6)&&!p.spin)action='swap'
    fire=t>=b.ready&&d<=w.range+(gun.k===4?1:0)&&!action
    if(p.loading||l>0&&p.hp<35&&s.random()<.5)b.hide=cover(s,p,foe)
    if(!p.loading&&p.hp>=35)b.hide=null
    if(b.hide&&dist(p,b.hide)>.55)move=nav.follow(p,b.hide)
    else{
      const side=Math.sin(t*.05+p.slot)>0?1:-1
      const angle=a+(d>(gun.k===5?.8:gun.k===1?2:5)?.25:d<2&&gun.k!==5?2.45:1.55)*side
      move={x:p.x+Math.cos(angle),y:p.y+Math.sin(angle)}
      if(l>0&&s.random()<.13)action='slide'
    }
  }else{
    b.target=null
    if(!b.goal||t>=b.until||dist(p,b.goal)<.85){
      const sites=[...s.pads,...s.map.starts.map(([x,y])=>({x,y}))]
      b.goal=sites[Math.floor(s.random()*(p.bag.length===1?s.pads.length:sites.length))]
      b.until=t+245
    }
    move=nav.follow(p,b.last?.until>t?b.last:b.goal)
    a=Math.atan2(move.y-p.y,move.x-p.x)+Math.sin(t*.048+p.slot)*.73
    if(p.bag[p.slotGun].ammo===0)action='reload'
  }
  if(danger){
    move={x:2*p.x-danger.x,y:2*p.y-danger.y}
    action='slide'
  }
  p.control={x:move.x-p.x,y:move.y-p.y,a,fire,action}
  p.last=t
}
