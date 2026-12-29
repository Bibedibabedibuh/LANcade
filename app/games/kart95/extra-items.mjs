// Optional loadouts, defensive items and additional weapons.
// The offline build never imports this module.
import {flatten,trapImpact} from '../../public/kart95/physics.js'
import {itemEnabled,cancelDrift,clamp,orbit,items,angle,behind,classicOrder,classicItems,explosion} from '../../public/kart95/track.js'
import {ally,distance,racing,vulnerable,slotFree,equip,consume,hit,scoreHit,ahead,itemFeedback,startMushroom,starBlock} from './items.mjs'
import {threats} from '../../public/kart95/race-feedback.js'
import {hornRadius,hornKartRadius} from '../../public/kart95/item-input.js'
import {touchesPlaced} from './match.mjs'
import {shellAim} from './projectiles.mjs'
function strike(r,p,owner,kind,thrown=false){
  if((owner===p||!p.itemGuard)&&hit(p,owner,r))itemFeedback(r,p,owner,kind,thrown)
}
function parry(r,p){
  p.parryTick=r.tick
  if(r.settings?.bonusAwards)p.blocks=(p.blocks||0)+1
}
const spinyFlightTicks=1400
const defend=p=>p.trailing||p.item>=4&&p.item<=6
const extras=[[4,4,5,10,14,15,15,16,24,24],[4,5,6,6,7,8,9,10,14,15,16,23,24,25,26],[6,7,7,8,9,11,11,12,13,14,23,23,25]]
function pool(r,p,weights){
  const mask=r.settings.enabled??classicItems
  const allowed=k=>itemEnabled(mask,k)
  const pool=[]
  weights.forEach((count,i)=>{
    const k=classicOrder[i]
    if(allowed(k))for(let j=0;j<count;j++)pool.push(k)
  })
  const tier=p.rank===1?0:p.rank/r.players.length>.65?2:1
  const available=k=>allowed(k)&&(k!==12||!(r.blueUntil>r.tick)&&!r.objects.some(o=>o.kind===12))
  const bonus=[[29,30,31,32,33],[27,28,29,30,31,32,33,34,35],[27,27,28,29,31,34,35,35]]
  for(const k of extras[tier].concat(bonus[tier]))if(available(k))pool.push(k,k,k)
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
      if(!(itemEnabled(r.settings.enabled,k)))continue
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

// The outer wave is easier to ride out in the finishing sector. Ramp
// the relief in over 60 units so crossing a sector never flips a hit.
function hornGlance(r,p,q,d){
  if(d<=6||r.cutAt||r.road.arena||!['race','cup','series'].includes(r.settings.mode))return 0
  const {length}=r.road,laps=r.settings.laps
  if(p.lap!==laps-1||q.lap!==laps-1||!Number.isFinite(p.s)||!Number.isFinite(q.s))return 0
  const approach=clamp((Math.min(p.s,q.s)-(laps-.25)*length)/60,0,1)
  const edge=(d-6)/(hornKartRadius-6)
  return approach*edge*edge*(3-2*edge)
}

function soundHorn(r,p){
  for(const q of r.players)if(q!==p&&!ally(q,p)&&racing(q)){
    const d2=distance(q,p)
    if(d2<hornKartRadius**2&&!q.itemGuard&&hit(q,p,r,hornGlance(r,p,q,Math.sqrt(d2))))itemFeedback(r,q,p,15)
    if(defend(q))for(let i=q.ammo-1;i>=0;i--){
      const shield=q.trailing?behind(q):orbit(q,r.tick,i)
      if(distance(shield,p)<=hornRadius**2)consume(q,i)
    }
  }
  r.objects=r.objects.filter(o=>{
    if(ally(p,r.players[o.owner-1])||[27,explosion].includes(o.kind)||distance(o,p)>hornRadius**2)return true
    if(o.flight==null&&[6,12,17].includes(o.kind)&&(o.lock||o.target)===p.n)parry(r,p)
    return false
  })
}

function fire(r,p,back,ground=0,horns){
  const k=ground||p.item
  if(k===14&&!ground&&r.objects.some(o=>o.kind===14&&o.owner===p.n))return
  if(k===28){
    if(p.air||p.rampZ||p.hopZ)return
    cancelDrift(p)
    p.air=p.feather=175;p.featherTurn=1;p.featherSpin=null;p.balloonFlight=true;p.balloonShot=r.tick
    p.heading=p.dir;p.turn=p.rack=p.lean=p.hopV=p.hopZ=0
    p.slide=p.skid=p.slideTime=p.hopping=p.hopZ=p.ink=0
  }else if(k===29){
    if(ground&&!p.tail)p.groundTail=true
    p.tail=180;p.tailSwing=p.deluxeItems?48:24;p.tailShot=r.tick;p.tailCooldown=60
    return
  }else if(k===23){
    if(p.mega)return
    p.mega=420;p.mini=p.lightning=p.shockPending=p.rivalMini=p.ink=p.cloud=0
  }else if(k===24){
    if(!placeTile(r,p))return
  }else if(k===25){
    if(p.deluxeItems)p.powShot=r.tick
    for(const q of r.players)if(q!==p&&!ally(p,q)&&racing(q)&&!q.pow&&(r.road.arena||q.s>p.s)){
      q.pow=p.deluxeItems?180:90;q.powOwner=p.n
    }
  }else if(k===26){
    if(p.cloud||p.mega)return
    p.cloud=480;p.cloudOwner=p.n;p.cloudLock=r.tick
  }else if(k===7||k===11){
    startMushroom(r,p)
    if(ground&&k===11){p.boost=180;return}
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
    if(horns)horns.push(p)
    else soundHorn(r,p)
  }else{
    if(k===27)p.yellowShot=r.tick
    if(k===9){
      if(!p.deluxeItems)p.expiry||=r.tick+600
      p.fireShot=r.tick
    }
    if(p.deluxeItems&&[9,12,14].includes(k))p.dxThrow=r.tick
    const reverse=k===16||back&&k!==27
    const dir=p.dir+(reverse?Math.PI:0)
    const target=k===6&&!back?ahead(r,p):null
    const speed=k===4&&!back?.74:k===10?back?.03:.76:reverse?-.9:.96
    const offset=reverse?-2.4:2.4
    r.objects.push({kind:k,owner:p.n,dir,x:p.x+offset*Math.cos(p.dir),y:p.y+offset*Math.sin(p.dir),
      s:p.s+offset,age:0,target:target?.n||0,speed,back:reverse,
      life:({4:720,9:75,10:165,12:spinyFlightTicks,14:140,16:600,27:240,30:720,31:105})[k]||240})
    const shot=r.objects.at(-1)
    if([27,30,31].includes(k)||p.deluxeItems&&[9,10,14].includes(k)){
      shot.deluxe=true
      if(k===27||k===9||k===14){
        const distance=k===27?1.6:k===9?.8:1.2
        shot.life=k===27?1200:k===9?420:243
        shot.x=p.x+distance*Math.cos(dir);shot.y=p.y+distance*Math.sin(dir)
      }
      if(k===10)shot.life=184
      if(k===31)shot.life=720
      if(k===30||k===31||k===10){
        shot.x=p.x+Math.cos(dir)*(back?3.2:1.2)
        shot.y=p.y+Math.sin(dir)*(back?3.2:1.2)
        shot.speed=back?0:1.2
        shot.dropX=shot.x;shot.dropY=shot.y
      }
    }
    if(k===14){
      // The remaining throws travel with the boomerang. A new pickup
      // or roulette can occupy the slot while it is away.
      if(ground)return
      r.objects.at(-1).remaining=p.ammo-1
      equip(p,0)
      return
    }
  }
  if(!ground)consume(p)
}
export function blast(r,o,owner,radius){
  if(owner?.deluxeItems)owner.dxBoom=r.tick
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

// Deluxe US object slots $1A00..$1BFF. The two piercing shells defeat
// ordinary weapons, but cancel each other. $70 = $24 becomes $38 on impact.
const clashKinds=new Set([2,3,4,5,6,9,10,12,14,16,17,27,30,31])
const piercing=o=>o.kind===12||o.kind===27
const liveShot=o=>o.life>0&&o.flight==null&&!o.rival&&clashKinds.has(o.kind)
const shotHeight=o=>o.projectile?o.z||0:Math.round((o.lift||0)*640)
function knockAway(o,vz){
  o.flight=shotHeight(o)
  o.vz=vz
  o.life=120
  delete o.lock
  if(!o.projectile){
    const speed=o.kind===27?1.6:o.kind===14?1.2:o.kind===9?.8:0
    o.vx=speed*Math.cos(o.dir||0);o.vy=speed*Math.sin(o.dir||0)
  }
}
function deluxeClashes(r){
  const {objects,players}=r
  const whole=v=>Math.floor(v/.4+1e-8)
  const flip=r.road.mirror?-1:1
  for(let i=0;i<objects.length;i++){
    const a=objects[i]
    if(!liveShot(a)||a.age<4||shotHeight(a)>0x420)continue
    for(let j=i+1;j<objects.length;j++){
      const b=objects[j]
      if(!liveShot(b)||b.age<4||shotHeight(b)>0x420)continue
      const dx=whole(b.x)-whole(a.x),dy=whole(b.y*flip)-whole(a.y*flip)
      if(dx< -4||dx>=4||dy< -4||dy>=4)continue
      const p=players[a.owner-1],q=players[b.owner-1]
      if(p&&ally(p,q))continue
      // A kart already inside both hitboxes reacts before the slot-pair
      // pass. Let weapons() resolve it once in the normal slot order.
      const touches=(kart,o,owner)=>!ally(kart,owner)&&
        (kart===owner?o.age>=35&&o.kind!==14:!kart.itemGuard)&&
        !(o.armed>1)&&(!o.projectile||o.age>=8)&&
        (o.placed||o.projectile?touchesPlaced(kart,o,r):distance(kart,o)<=3.6)
      if(players.some(k=>vulnerable(k)&&!k.shellSpin&&!k.banana&&
        touches(k,a,p)&&touches(k,b,q)))continue
      const breakA=!piercing(a)||piercing(b),breakB=!piercing(b)||piercing(a)
      if(a.kind===10||b.kind===10){
        if(a.kind===10)blast(r,a,p,10)
        if(b.kind===10)blast(r,b,q,10)
      }
      if(breakA&&a.kind!==explosion)knockAway(a,256)
      if(breakB&&b.kind!==explosion)knockAway(b,256)
      if(a.flight!=null||b.flight!=null){
        if(p)p.dxClash=r.tick
        if(q)q.dxClash=r.tick
      }
      if(breakA)break
    }
  }
}

function defendKarts(r){
  const dx=r.players[0]?.deluxeItems
  const players=r.players
  for(const p of players){
    tickPowers(r,p)
    if(!racing(p))continue
    if(p.tail){
      p.tail--
      if(p.tailCooldown)p.tailCooldown--
      if(p.groundTail&&!p.tailCooldown){
        p.tailSwing=p.deluxeItems?48:24;p.tailCooldown=60;p.tailShot=r.tick
      }
      if(p.tailSwing){
        p.tailSwing--
        const a=p.dir+Math.PI+p.tailSwing*Math.PI/12
        const tip={x:p.x+3*Math.cos(a),y:p.y+3*Math.sin(a)}
        for(const q of players)if(q!==p&&!ally(q,p)&&vulnerable(q)&&distance(q,tip)<7)strike(r,q,p,29)
        if(!dx)for(const o of r.objects)if(o.owner!==p.n&&o.life>0&&![27,explosion].includes(o.kind)&&!ally(p,players[o.owner-1])&&distance(o,tip)<7){
          if(o.flight==null&&[6,12,17].includes(o.kind))parry(r,p)
          o.life=0
        }
      }
      // The tail can bat away ordinary objects from the fourth field
      // until the end of the swing. The ROM rejects a radius of 20 px.
      if(dx&&p.tailCooldown>=11&&p.tailCooldown<=56){
        for(const o of r.objects)if(liveShot(o)&&!piercing(o)&&!ally(p,players[o.owner-1])&&
          shotHeight(o)<=0x420&&distance(p,o)<64){
          if(o.owner!==p.n&&[6,17].includes(o.kind))parry(r,p)
          knockAway(o,64)
          p.dxSwat=r.tick
        }
      }
      if(!p.tail){
        p.tailSwing=p.tailCooldown=0
        if(p.groundTail)delete p.groundTail
        else if(p.item===29)equip(p,0)
      }
    }
    if(p.rocket){
      for(const q of players)if(q!==p&&distance(p,q)<10)strike(r,q,p,13)
    }
    if(!defend(p))continue
    for(let i=p.ammo-1;i>=0;i--){
      const shield=p.trailing?behind(p):orbit(p,r.tick,i)
      const missile=r.objects.find(o=>o.life>0&&o.flight==null&&o.owner!==p.n&&!ally(p,players[o.owner-1])&&![12,27,explosion].includes(o.kind)&&(!dx||shotHeight(o)<=0x420)&&distance(o,shield)<3)
      if(missile){
        if([6,17].includes(missile.kind))parry(r,p)
        p.blockHit=r.tick
        missile.life=0;consume(p,i);continue
      }
      const q=players.find(q=>q!==p&&!ally(q,p)&&distance(q,shield)<3&&
        (q.star&&!q.ghost&&!q.air&&racing(q)||!q.itemGuard&&vulnerable(q)))
      if(q){
        if(!starBlock(r,q))strike(r,q,p,p.item)
        consume(p,i)
      }
    }
  }
  if(dx&&r.objects.length>1)deluxeClashes(r)
}

function advance(r,o,owner){
  if(o.flight!=null){
    o.x+=o.vx;o.y+=o.vy
    o.flight+=o.vz;o.vz-=8
    o.lift=o.flight/640
    if(o.flight<=0)o.life=0
    return
  }
  const {road,players}=r
  if(o.kind===27){
    if(o.age<=4)return
    if(o.impact)o.impact--
    // Sweep in sub-steps. Karts and weapons never consume the yellow shell.
    for(let i=0;i<4;i++){
      o.x+=Math.cos(o.dir)*.4;o.y+=Math.sin(o.dir)*.4
      const tile=road.surface(o.x,o.y)
      if(tile>=128||tile>=32&&tile<64){
        owner.dxBoom=r.tick
        o.kind=explosion;o.radius=3;o.life=24
        return
      }
      for(const q of players)if(q!==owner&&!ally(q,owner)&&vulnerable(q)&&distance(q,o)<4&&!(o.touched&1<<q.n)){
        o.touched=(o.touched||0)|1<<q.n
        o.impact=12;strike(r,q,owner,27)
      }
      if(!owner.deluxeItems)for(const other of r.objects)if(other!==o&&other.life>0&&![27,explosion].includes(other.kind)&&
        !ally(owner,players[other.owner-1])&&distance(o,other)<3)other.life=0
    }
    return
  }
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
  if(o.deluxe&&[10,30,31].includes(o.kind)){
    // Egg, dropped fireball and Bob-omb share the forward lob.
    const n=Math.max(0,o.age-4)
    if(!o.back&&n<=80){
      o.lift=(320+n*(316-4*n))*.4/256
      if(n){o.x+=Math.cos(o.dir)*o.speed;o.y+=Math.sin(o.dir)*o.speed}
      if(o.lift>1.6)return
    }else{
      // A grounded egg keeps hopping with an 18-field period.
      const hop=Math.max(0,o.age-(o.back?5:85))%18
      o.lift=o.kind===30?4*hop*(17-hop)*.4/256:0
      if(o.kind===31){
        if(!o.landed){o.landed=o.age;o.dropX=o.x;o.dropY=o.y}
        const phase=o.dir+Math.PI+(o.age-o.landed)*Math.PI/32
        o.x=o.dropX+2.4*Math.cos(phase)
        o.y=o.dropY+2.4*Math.sin(phase)
      }
    }
    if(o.kind===10){
      if(!o.life||players.some(p=>racing(p)&&!ally(p,owner)&&distance(p,o)<4&&(o.age>36||p!==owner)))blast(r,o,owner,10)
      return
    }
  }else if(o.kind===10){
    if(o.age<35)move(o,road,o.speed)
    if(!o.life||players.some(p=>racing(p)&&!ally(p,owner)&&distance(p,o)<4&&(o.age>36||p!==owner)))blast(r,o,owner,10)
    return
  }
  if(o.deluxe&&o.kind===9){
    const n=Math.max(0,o.age-4)%18
    o.lift=16*n*(17-n)*.4/256
    if(o.age>4)move(o,road,.8)
  }else if(o.deluxe&&o.kind===14){
    if(o.age===124)o.dir+=Math.PI
    if(o.age>4){o.x+=Math.cos(o.dir)*1.2;o.y+=Math.sin(o.dir)*1.2}
  }else if(o.kind===14){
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
  }else if(o.deluxe&&(o.kind===30||o.kind===31)){
    // Positions were advanced above, only the contact pass remains.
  }else if(o.kind===4||o.kind===30){
    if(!o.back&&o.age<31){move(o,road,o.speed);return}
  }else if(o.kind!==16&&o.speed)move(o,road,Math.abs(o.speed)*2.3)
  if(!o.life)return
  for(const p of players){
    if(ally(p,owner)||p===owner&&(o.age<35||o.kind===14)||!racing(p)||p.air||
      (o.kind===24?Math.max(Math.abs(p.x-o.x),Math.abs(p.y-o.y))>2.2:distance(p,o)>3.6))continue
    if(starBlock(r,p)){
      knockAway(o,256)
      o.target=0
      break
    }
    if(p!==owner&&p.itemGuard||!vulnerable(p))continue
    if(o.kind===30){
      cancelDrift(p);trapImpact(p,true,337+r.tick);p.shield=45
      itemFeedback(r,p,owner,30);scoreHit(p,owner)
    }else if(o.kind===16){
      // A second shrinking effect must not cancel lightning's growth
      // animation or shorten the time already left on the kart.
      p.mini=Math.max(p.mini||0,300)
      p.shield=45
      itemFeedback(r,p,owner,o.kind)
      scoreHit(p,owner)
    }
    else strike(r,p,owner,o.kind,true)
    if(o.kind!==14){o.life=0;break}
  }
}

function canCover(r,p){
  return r.settings.preset&&r.settings.preset!=='snes'&&threats(r.objects,p,r.road).some(a=>!a.blue)
}
export const extraItems=Object.freeze({draw,canCover,pool,fire,soundHorn,defendKarts,advance,passCloud,megaContact})
