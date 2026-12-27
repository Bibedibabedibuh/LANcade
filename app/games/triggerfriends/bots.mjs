import {contact} from './bot-radio.mjs'
import {allied} from '../../public/triggerfriends/modes.js'
import {follow,inFrame} from '../../public/triggerfriends/camera.js'
import {dist,clear,sees,fits,solids,weapons} from '../../public/triggerfriends/rules.js'

// Ticks at 60 Hz. Keep bot-only fights and survival allies on their own pace.
const duels=[
  {reaction:48,burst:2,pause:34,miss:.52,angle:.105},
  {reaction:33,burst:3,pause:28,miss:.42,angle:.092},
  {reaction:21,burst:5,pause:15,miss:.17,angle:.044}
]
// A lateral aiming error keeps close-range fire from snapping to the centre.
export function aimError(level,distance){
  const {miss,angle}=duels[level]
  return Math.atan2(miss+distance*angle,Math.max(1,distance))
}
export function burstReady(bot,t){
  return bot.exposure&&t>=bot.exposure.next
}
// Count actual shots, never aim checks (which can run twice in one tick).
export function firedAtHuman(bot,t){
  const e=bot.exposure
  if(!e)return
  const {burst,pause}=duels[bot.level]
  if(++e.shots>=burst){
    e.shots=0
    e.next=t+pause
  }
}
export function mayEngage(s,bot,target,width,visible){
  if(!target?.alive||target.level!=null||target.zombie){
    bot.exposure=null
    return !!target?.alive
  }
  if(!inFrame(target,bot,width)||!visible(target,bot)){
    bot.exposure=null
    return false
  }
  const last=bot.exposure
  if(!last||last.id!==target.id||last.tick<s.t-1){
    bot.exposure={id:target.id,next:s.t+duels[bot.level].reaction,shots:0}
  }
  bot.exposure.tick=s.t
  return burstReady(bot,s.t)
}
export function arcadeAim(s,p){
  const victim=s.actors.find(q=>q.slot===p.brain.target)
  return mayEngage(s,p,victim===p?null:victim,s.map.view,(q,b)=>sees(s.blocks,q,b))
}

// Half-field navigation grid. The doors open on approach. Rebuild only when a crate breaks.
export function navigation(s,breakCrates=false){
  const key=breakCrates?'hordeNav':'nav',broken=breakCrates?-1:s.broken
  if(s[key]?.broken===broken)return s[key]
  const blocks=solids(s.map,broken,-1),width=s.map.W*2,n=width*s.map.H*2
  const free=new Uint8Array(n),point=k=>({x:(k%width)/2,y:Math.floor(k/width)/2})
  for(let k=0;k<n;k++){
    const {x,y}=point(k)
    free[k]=+fits(blocks,x,y,.39)
  }
  const dirs=[1,-1,width,-width]
  function cell(p){
    const k=Math.round(p.y*2)*width+Math.round(p.x*2)
    if(free[k])return k
    // At an inside corner all four neighbours can also be solid. A flood
    // starting there would leave the entire map unreachable to the horde.
    let nearest=k,distance=Infinity
    for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++){
      const index=k+x+y*width
      if(!free[index])continue
      const q=point(index),d=dist(q,p)
      if(d<distance&&clear(blocks,p,q)){nearest=index;distance=d}
    }
    return nearest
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
  return s[key]={broken,follow,cell,route}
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
  const screen=follow(s.map,p)
  if(t<b.next)return
  const delay=[20,13,9][l]
  b.next=t+delay
  const visible=q=>q.x>=screen.x&&q.x<=screen.x+screen.w&&q.y>=screen.y&&q.y<=screen.y+screen.h&&sees(s.blocks,p,q)
  const foes=s.actors.filter(q=>q!==p&&!allied(p,q)&&q.alive&&q.shield<=t&&visible(q)).sort((a,b)=>dist(p,a)-dist(p,b))
  const foe=foes[0]
  const danger=s.shots.find(q=>q.k===4&&!allied(q.owner,p)&&dist(q,p)<2.65&&visible(q))
  const nav=navigation(s)
  let a=p.a,fire=false,action='',move
  if(foe){
    const d=dist(p,foe)
    const human=foe.level==null&&!foe.zombie
    b.search=t+660
    b.last={x:foe.x,y:foe.y,until:t+90}
    if(b.target!==foe.slot){contact(s,p,foes);b.target=foe.slot;b.ready=t+delay}
    const gun=p.bag[p.slotGun],w=weapons[gun.k]
    const optimal=p.bag.findIndex(g=>g.k&&g.ammo&&g.k!==7&&d<=weapons[g.k].range+(g.k===4?1:0)&&
      (g.k!==4||d>3)&&(g.k!==1||d<3)&&(g.k!==8||d>3))
    // Crossing a weapon's preferred range while taking cover must not
    // repeatedly cancel an empty pistol's reload.
    if(optimal>=0&&optimal!==p.slotGun&&!(human&&p.loading&&gun.k===0&&!gun.ammo))action='slot'+optimal
    const lead=l===2&&w.type==='Projektil'?Math.min(.4,d/w.speed):0
    const error=human?aimError(l,d):[12,7,4][l]*Math.PI/180
    a=Math.atan2(foe.y-p.y+foe.vy*lead,foe.x-p.x+foe.vx*lead)+(s.random()*2-1)*error
    if(!action&&gun.k&&(d>w.range+.5||gun.k===4&&d<3||gun.k===7)&&!p.spin)action='slot0'
    fire=t>=b.ready&&d<=w.range+(gun.k===4?1:0)&&!action
    if(p.loading||l>0&&p.hp<35&&s.random()<.5)b.hide=cover(s,p,foe)
    if(!p.loading&&p.hp>=35)b.hide=null
    // At short range, plant the feet to aim. Running past the human or
    // repeatedly crossing the edge of their view would restart every burst.
    if(human&&d>1.75&&p.exposure?.id!==foe.id)move=foe
    else if(human&&d<=Math.min(3.6,w.range)&&!p.loading)move=p
    else if(b.hide&&dist(p,b.hide)>.55)move=nav.follow(p,b.hide)
    else{
      const side=Math.sin(t*.05+p.slot)>0?1:-1
      const angle=a+(d>(gun.k===5?.8:gun.k===1?2:5)?.25:d<2&&gun.k!==5?2.45:1.55)*side
      move={x:p.x+Math.cos(angle),y:p.y+Math.sin(angle)}
      if(!action&&l>0&&s.random()<.13)action='slide'
    }
  }else{
    b.target=null
    if(!b.goal||t>=b.until||dist(p,b.goal)<.85){
      // In sparse rooms patrol the central pickup, then a different nearby lane.
      // Route costs depend only on public geometry, never on a hidden opponent.
      const small=s.players.length<=4||s.mode===1&&s.players.filter(v=>v.alive).length<=4
      const sites=s.pads.filter(q=>q!==b.goal&&dist(p,q)>1)
      // Several teammates can survive against one stationary opponent.
      // Divide the known spawn rooms between scouts after a quiet spell.
      if(s.mode===1&&t>=1800&&t>=(b.search??0)){
        const side=p.team??p.id
        const sweeps=s.sweeps??=new Map()
        const index=sweeps.get(side)??p.slot
        const [x,y]=s.map.starts[index]
        sweeps.set(side,(index+1)%s.map.starts.length)
        b.goal={x,y};b.search=t+240
      }else if(small&&t>=(b.search??Math.max(0,p.born)+660)){
        // Search all public spawn rooms in order after an extended lull.
        // No access to unseen occupants or their actual spawn index.
        const index=b.patrol??(p.slot%s.map.starts.length)
        const [x,y]=s.map.starts[index]
        b.goal={x,y};b.patrol=(index+1)%s.map.starts.length;b.search=t+540
      }else if(small&&b.goal!==s.pads[0]&&dist(p,s.pads[0])>3&&s.random()<.76)b.goal=s.pads[0]
      else if(small){
        const cell=nav.cell(p)
        sites.sort((a,b)=>nav.route(a)[cell]-nav.route(b)[cell])
        b.goal=sites[Math.floor(s.random()*Math.min(3,sites.length))]
      }else b.goal=sites[Math.floor(s.random()*sites.length)]
      // A far spawn on the larger mission maps can take more than five
      // seconds to reach. Do not abandon the route halfway through.
      const distance=nav.route(b.goal)[nav.cell(p)]/2
      b.until=t+Math.max(small?300:245,Math.min(1800,Math.ceil(distance*16)+90))
    }
    move=nav.follow(p,b.last?.until>t?b.last:b.goal)
    a=Math.atan2(move.y-p.y,move.x-p.x)+Math.sin(t*.048+p.slot)*.73
    const trap=p.bag.findIndex(g=>g.k===7&&g.ammo)
    if(trap>=0&&!(b.laid>t)&&!s.traps.some(o=>dist(o,p)<4)){
      if(p.slotGun===trap){fire=true;b.laid=t+260}
      else action='slot'+trap
    }else if(p.bag[p.slotGun].k===7)action='slot0'
    else if(p.bag[p.slotGun].ammo===0)action='reload'
  }
  if(danger){
    move={x:2*p.x-danger.x,y:2*p.y-danger.y}
    action='slide'
  }
  p.control={x:move.x-p.x,y:move.y-p.y,a,fire,action}
  p.last=t
}
