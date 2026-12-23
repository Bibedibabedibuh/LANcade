// Optional loadouts, defensive items and additional weapons.
// The offline build never imports this module.
import {flatten} from '../../public/kart95/physics.js'
import {cancelDrift,clamp,orbit,items,angle,behind,classicOrder,classicItems,explosion} from '../../public/kart95/track.js'
import {ally,distance,racing,vulnerable,slotFree,equip,consume,hit,scoreHit,ahead,itemFeedback} from './items.mjs'
import {threats} from '../../public/kart95/race-feedback.js'
import {shellAim} from './projectiles.mjs'
function strike(r,p,owner,kind){
  if((owner===p||!p.itemGuard)&&hit(p,owner,r))itemFeedback(r,p,owner,kind)
}
const spinyFlightTicks=1400
const defend=p=>p.trailing||p.item>=4&&p.item<=6
const extras=[[4,4,5,10,14,15,15,16,24,24],[4,5,6,6,7,8,9,10,14,15,16,23,24,25,26],[6,7,7,8,9,11,11,12,13,14,23,23,25]]
function pool(r,p,weights){
  const mask=r.settings.enabled??classicItems
  const allowed=k=>mask&(1<<(k-1))
  const pool=[]
  weights.forEach((count,i)=>{
    const k=classicOrder[i]
    if(allowed(k))for(let j=0;j<count;j++)pool.push(k)
  })
  const tier=p.rank===1?0:p.rank/r.players.length>.65?2:1
  const available=k=>allowed(k)&&(k!==12||!(r.blueUntil>r.tick)&&!r.objects.some(o=>o.kind===12))
  for(const k of extras[tier])if(available(k))pool.push(k,k,k)
  // Custom settings, including a single forced item, override the normal exclusions.
  return pool.length?pool:items.map((_,k)=>k).filter(k=>k&&available(k))
}

// Progress is unwrapped across the finish stripe. A gap of roughly
// four seconds at racing speed gets the full adjustment.
export function drawWeights(r,p,pool){
  const gap=r.settings.gapItems&&!r.road.arena?Math.min(1,Math.max(0,
    ...r.players.filter(q=>!q.dnf&&!q.eliminated).map(q=>q.s-p.s))/180):0
  const weights=new Map()
  for(const k of pool)weights.set(k,(weights.get(k)||0)+1)
  if(gap){
    for(const k of [1,7,11,13,19,23]){
      if(!(r.settings.enabled&1<<(k-1)))continue
      weights.set(k,(weights.get(k)||0)*(1+gap)+gap*pool.length*.12)
    }
  }
  if(r.settings.repeatGuard&&weights.size>1&&weights.has(p.lastDraw)){
    weights.set(p.lastDraw,weights.get(p.lastDraw)*(p.drawStreak>1?.05:.22))
  }
  return weights
}
function draw(r,p,pool){
  if(!r.settings.gapItems&&!r.settings.repeatGuard)return
  const weights=drawWeights(r,p,pool)
  let pick=Math.random()*[...weights.values()].reduce((a,b)=>a+b,0)
  for(const [k,weight] of weights)if((pick-=weight)<0){
    p.drawStreak=p.lastDraw===k?p.drawStreak+1:1
    p.lastDraw=k
    return k
  }
}

function placeTile(r,p){
  // Keep the fake panel clear of real pickups, walls and gaps.
  for(let offset=4;offset<=13;offset+=1.5){
    const x=p.x-offset*Math.cos(p.dir),y=p.y-offset*Math.sin(p.dir)
    const valid=[-1.6,0,1.6].every(dx=>[-1.6,0,1.6].every(dy=>{
      const t=r.road.surface(x+dx,y+dy)
      return t<128&&(t<32||t>=64)
    }))
    if(!valid||r.pickups.some(q=>q.box&&distance(q,{x,y})<25))continue
    r.objects.push({kind:24,owner:p.n,x,y,s:p.s-offset,age:0,life:900,dir:p.dir})
    return true
  }
  return false
}

function tickPowers(r,p){
  if(p.mega)p.mega--
  if(p.pow&&!--p.pow){
    const source=r.players[p.powOwner-1]
    if(!p.hopZ&&!p.rampZ&&!p.launch)strike(r,p,source,25)
  }
  if(p.cloud&&!--p.cloud){
    const source=r.players[p.cloudOwner-1]
    if(racing(p)&&!p.itemGuard&&!p.shield&&!p.rocket&&!p.star&&!p.ghost&&!p.mega&&!p.crush){
      cancelDrift(p)
      p.mini=Math.max(p.mini||0,300)
      p.lightning=p.shockPending=p.shellLoss=true
      p.boost=p.snesBoost=0
      p.zappedAt=r.tick
      itemFeedback(r,p,source,26)
      scoreHit(p,source)
    }
  }
}

function passCloud(r,a,b){
  if(!a.cloud&&!b.cloud||a.cloud&&b.cloud||ally(a,b))return
  const [from,to]=a.cloud?[a,b]:[b,a]
  if(from.cloudLock>r.tick||!racing(to)||!racing(from)||to.star||to.ghost||to.mega||to.rocket||to.itemGuard)return
  to.cloud=from.cloud
  to.cloudOwner=from.n
  to.cloudLock=r.tick+45
  from.cloud=0
}

function megaContact(r,a,b){
  if(!a.mega&&!b.mega||a.mega&&b.mega||a.star||b.star||ally(a,b))return false
  const [large,small]=a.mega?[a,b]:[b,a]
  if(distance(a,b)>3.25**2)return false
  if(!small.itemGuard&&vulnerable(small)&&racing(large)){
    small.inDir=small.dir
    small.inSpeed=small.v
    flatten(small,(r.tick+small.n)&1)
    itemFeedback(r,small,large,23)
    scoreHit(small,large)
    if(r.looseCoins)r.policy.spillCoins(r,small)
  }
  return true
}

function fire(r,p,back){
  const k=p.item
  if(k===14&&r.objects.some(o=>o.kind===14&&o.owner===p.n))return
  if(k===23){
    if(p.mega)return
    p.mega=420;p.mini=p.lightning=p.shockPending=p.rivalMini=p.ink=p.cloud=0
  }else if(k===24){
    if(!placeTile(r,p))return
  }else if(k===25){
    for(const q of r.players)if(q!==p&&!ally(p,q)&&racing(q)&&!q.pow&&(r.road.arena||q.s>p.s)){
      q.pow=90;q.powOwner=p.n
    }
  }else if(k===26){
    if(p.cloud||p.mega)return
    p.cloud=480;p.cloudOwner=p.n;p.cloudLock=r.tick
  }else if(k===7||k===11){
    p.boost=32;p.mushroom=true;p.ink=0
    if(k===11){p.expiry||=r.tick+360;return}
  }else if(k===8){
    p.blooperLaunch=r.tick
    for(const q of r.players)if(!ally(q,p)&&!q.itemGuard&&racing(q)&&(r.road.arena?q!==p:q.s>p.s)&&!q.rocket&&!q.ghost&&!q.star&&!q.mega)q.ink=275
  }else if(k===13){
    // Battle spawns and free driving have no lap progress to preserve.
    // Use the nearest route segment rather than the original grid slot.
    if(r.road.arena){
      let best=Infinity
      for(const [i,node] of r.road.nodes.entries()){
        const d=distance(node,p)
        if(d<best){best=d;p.s=i*r.road.step}
      }
      p.s=r.road.locate(p).s
    }
    p.featherTurn=p.featherSpin=0;p.featherBuffer=p.featherView=null
    p.rocketChanged=r.tick
    p.rocket=290;p.shield=350;p.ink=p.mini=p.air=p.feather=p.hopping=p.hopZ=p.hopV=p.rampZ=p.rampV=p.launch=0
  }else if(k===15){
    p.horn=24;p.hornShot=r.tick
    for(const q of r.players)if(q!==p&&!ally(q,p)&&racing(q)){
      if(distance(q,p)<121)strike(r,q,p,k)
      if(defend(q))for(let i=q.ammo-1;i>=0;i--){
        const shield=q.trailing?behind(q):orbit(q,r.tick,i)
        if(distance(shield,p)<=144)consume(q,i)
      }
    }
    r.objects=r.objects.filter(o=>{
      if(ally(p,r.players[o.owner-1])||o.kind===explosion||distance(o,p)>144)return true
      if(o.flight==null&&[6,12,17].includes(o.kind)&&(o.lock||o.target)===p.n)p.parryTick=r.tick
      return false
    })
  }else{
    if(k===9){p.expiry||=r.tick+600;p.fireShot=r.tick}
    const reverse=k===16||back
    const dir=p.dir+(reverse?Math.PI:0)
    const target=k===6&&!back?ahead(r,p):null
    const speed=k===4&&!back?.74:k===10?back?.03:.76:reverse?-.9:.96
    const offset=reverse?-2.4:2.4
    r.objects.push({kind:k,owner:p.n,dir,x:p.x+offset*Math.cos(p.dir),y:p.y+offset*Math.sin(p.dir),
      s:p.s+offset,age:0,target:target?.n||0,speed,back:reverse,
      life:({4:720,9:75,10:165,12:spinyFlightTicks,14:140,16:600})[k]||240})
    if(k===14){
      // The remaining throws travel with the boomerang. A new pickup
      // or roulette can occupy the slot while it is away.
      r.objects.at(-1).remaining=p.ammo-1
      equip(p,0)
      return
    }
  }
  consume(p)
}
function blast(r,o,owner,radius){
  o.kind=explosion;o.life=24;o.radius=radius
  for(const q of r.players)if(distance(o,q)<radius*radius)strike(r,q,owner,o.kind)
}
function follow(o,road,target,speed){
  if(road.arena){
    const d=Math.sqrt(distance(o,target))||1
    o.x+=(target.x-o.x)*Math.min(1,speed/d)
    o.y+=(target.y-o.y)*Math.min(1,speed/d)
    return
  }
  const remaining=target.s-o.s
  const side=target.side*clamp(1-Math.abs(remaining)/22,0,1)
  o.s+=clamp(remaining,-speed,speed)
  Object.assign(o,road.at(o.s,side))
}
function move(o,road,speed){
  o.x+=Math.cos(o.dir)*speed;o.y+=Math.sin(o.dir)*speed
  const pos=road.locate(o)
  o.s=pos.s
  const tile=road.surface(o.x,o.y)
  if(tile>=32&&tile<64){o.life=0;return}
  if(tile>=128){
    if(o.kind===6&&o.target){o.life=0;return}
    o.x-=Math.cos(o.dir)*speed;o.y-=Math.sin(o.dir)*speed
    o.dir=road.surface(o.x+Math.cos(o.dir)*speed,o.y)>=128?Math.PI-o.dir:-o.dir
  }
}

function defendKarts(r){
  const players=r.players
  for(const p of players){
    tickPowers(r,p)
    if(!racing(p))continue
    if(p.rocket){
      for(const q of players)if(q!==p&&distance(p,q)<10)strike(r,q,p,13)
    }
    if(!defend(p))continue
    for(let i=p.ammo-1;i>=0;i--){
      const shield=p.trailing?behind(p):orbit(p,r.tick,i)
      const missile=r.objects.find(o=>o.life>0&&o.flight==null&&o.owner!==p.n&&!ally(p,players[o.owner-1])&&![12,explosion].includes(o.kind)&&distance(o,shield)<3)
      if(missile){
        if([6,17].includes(missile.kind))p.parryTick=r.tick
        missile.life=0;consume(p,i);continue
      }
      const q=players.find(q=>q!==p&&!ally(q,p)&&!q.itemGuard&&vulnerable(q)&&distance(q,shield)<3)
      if(q){strike(r,q,p,p.item);consume(p,i)}
    }
  }
}

function advance(r,o,owner){
  const {road,players}=r
  if(o.kind===12){
    // Keep the warning on a valid target even if another kart passes.
    // If it leaves the race, resume pursuit with the unused flight time.
    if(o.lock&&!racing(players[o.lock-1])){
      o.lock=0
      o.life=spinyFlightTicks-o.age
    }
    if(!o.lock){
      const leader=players.filter(p=>racing(p)&&!ally(p,owner)&&(!road.arena&&!owner.team||p!==owner)).sort((a,b)=>road.arena?b.hits-a.hits:b.s-a.s)[0]
      if(!leader||o.life<=0){o.life=0;return}
      o.target=leader.n
      follow(o,road,leader,3.2)
      if(road.arena?distance(o,leader)<4:Math.abs(leader.s-o.s)<2){o.lock=leader.n;o.life=50}
    }else{
      const q=players[o.lock-1]
      o.x=q.x;o.y=q.y;o.s=q.s
      if(!o.life)blast(r,o,owner,8)
    }
    return
  }
  if(o.kind===10){
    if(o.age<35)move(o,road,o.speed)
    if(!o.life||players.some(p=>racing(p)&&!ally(p,owner)&&distance(p,o)<4&&(o.age>36||p!==owner)))blast(r,o,owner,10)
    return
  }
  if(o.kind===14){
    if(o.age>34){
      o.dir=Math.atan2(owner.y-o.y,owner.x-o.x)
      if(distance(o,owner)<2){
        if(o.remaining&&racing(owner)&&slotFree(owner)){
          equip(owner,14)
          owner.ammo=o.remaining
        }
        o.life=0
        return
      }
    }
    o.x+=Math.cos(o.dir)*2.5;o.y+=Math.sin(o.dir)*2.5
  }else if(o.kind===6&&o.target){
    const target=players[o.target-1]
    if(target&&racing(target)&&!target.ghost){
      const point=shellAim(road,o,target)
      const aim=Math.atan2(point.y-o.y,point.x-o.x)
      o.dir+=clamp(angle(aim-o.dir),-.17,.17)
    }
    move(o,road,2.35)
  }else if(o.kind===4){
    if(!o.back&&o.age<31){move(o,road,o.speed);return}
  }else if(o.kind!==16&&o.speed)move(o,road,Math.abs(o.speed)*2.3)
  if(!o.life)return
  for(const p of players){
    if(ally(p,owner)||p===owner&&(o.age<35||o.kind===14)||p!==owner&&p.itemGuard||!vulnerable(p)||(o.kind===24?Math.max(Math.abs(p.x-o.x),Math.abs(p.y-o.y))>2.2:distance(p,o)>3.6))continue
    if(o.kind===16){
      // A second shrinking effect must not cancel lightning's growth
      // animation or shorten the time already left on the kart.
      p.mini=Math.max(p.mini||0,300)
      p.shield=45
      itemFeedback(r,p,owner,o.kind)
      scoreHit(p,owner)
    }
    else strike(r,p,owner,o.kind)
    if(o.kind!==14){o.life=0;break}
  }
}

function canCover(r,p){
  return r.settings.preset&&r.settings.preset!=='snes'&&threats(r.objects,p,r.road).some(a=>!a.blue)
}
export const extraItems=Object.freeze({draw,canCover,pool,fire,defendKarts,advance,passCloud,megaContact})
