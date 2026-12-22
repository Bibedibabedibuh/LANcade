import {advanceProjectile,launch,projectileContact,shellContact} from './projectiles.mjs'
import {trapImpact,rivalImpact} from '../../public/kart95/physics.js'
import {addProjectile,moveHazard} from './rivals.mjs'
import {advancePlaced,touchesPlaced} from './match.mjs'
import {classic,horizons,ticks} from '../../public/kart95/rules.js'
import {clamp,orbit,LEFT,RIGHT,FIRE,BACK,items,cancelDrift,angle,behind,classicOrder,classicItems,stolenIcon,explosion} from '../../public/kart95/track.js'

export const distance=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2
const onCourse=p=>p.online&&!p.dnf&&!p.rescue&&!p.water&&!p.waterExit
const racing=p=>onCourse(p)&&p.finish==null
const unprotected=(p,rival=false)=>!p.crush&&!p.rocket&&!p.star&&!p.ghost&&(!p.shield||rival&&p.rescueShield===p.shield)
const exposed=p=>racing(p)&&unprotected(p)
const vulnerable=p=>exposed(p)&&!p.air
const triple=k=>k>=4&&k<=7
const defend=p=>p.trailing||p.item>=4&&p.item<=6
// Rows in the GP table are midfield, first lap/leader and back half.
// Match Race uses a separate table for a head-to-head race.
const packRules=r=>r.road.art?.key?.startsWith('horizons/')?horizons:classic
function drawTable(r,p){
  const rules=packRules(r)
  if(r.road.arena)return {weights:rules.arena,cycle:rules.arenaCycle,rules}
  const map=Number(r.road.art?.id?.slice(4))
  const group=rules.maps[map]??1
  const match=r.settings.mode==='race'&&r.players.length===2
  const mode=match?'match':'gp'
  const row=match?(!p.lap?0:p.rank===1?1:2):
    (!p.lap||p.rank===1?1:p.rank>Math.ceil(r.players.length/2)?2:0)
  return {weights:rules[mode][group][row],cycle:rules[mode+'Cycle'][group][row],rules}
}
export const weights=(r,p)=>drawTable(r,p).weights
const extras=[[4,4,5,10,14,15,15,16],[4,5,6,6,7,8,9,10,14,15,16],[6,7,7,8,9,11,11,12,13,14]]
export function itemPool(r,p){
  const mask=r.settings.enabled??classicItems
  const allowed=k=>mask&(1<<(k-1))
  const pool=[]
  weights(r,p).forEach((count,i)=>{
    const k=classicOrder[i]
    if(allowed(k))for(let j=0;j<count;j++)pool.push(k)
  })
  const tier=p.rank===1?0:p.rank/r.players.length>.65?2:1
  const available=k=>allowed(k)&&(k!==12||!(r.blueUntil>r.tick)&&!r.objects.some(o=>o.kind===12))
  for(const k of extras[tier])if(available(k))pool.push(k,k,k)
  // Custom settings, including a single forced item, override the normal exclusions.
  return pool.length?pool:items.map((_,k)=>k).filter(k=>k&&available(k))
}
export function equip(p,kind){
  p.trailing=0;p.item=kind;p.ammo=!kind?0:triple(kind)||kind===14?3:kind===9?10:1;p.expiry=0
}
function consume(p){if(--p.ammo<=0)equip(p,0)}
export function hit(p,owner){
  if(!vulnerable(p))return false
  cancelDrift(p)
  if(p.trailing)equip(p,0)
  p.spin=38;p.shield=102;p.v*=.34;p.boost=0;p.coins=Math.max(0,p.coins-4)
  if(owner&&owner!==p)owner.hits++
  return true
}
function ahead(r,p){
  if(r.road.arena)return r.players.filter(b=>racing(b)&&b!==p).sort((a,b)=>distance(a,p)-distance(b,p))[0]
  return r.players.filter(b=>racing(b)&&b.s>p.s).sort((a,b)=>a.s-b.s)[0]
}
function slotIcon(p){
  if(p.stolen!=null)return p.stolen===ticks.flash?p.priorIcon:(p.stolen&8)?stolenIcon:0
  if(p.ghostBlank||p.roll===ticks.roll||p.flash&8)return 0
  return p.item||p.shown||0
}

// $80:E954 transfers the opponent's live slot, including a spinning
// roulette. The stolen/missed icon ($9000) blocks pickup until it clears.
function stealSlot(p,q){
  equip(p,0)
  p.ghost=ticks.ghost+1
  if(!q){
    p.stolen=ticks.flash;p.priorIcon=0
    return
  }
  q.priorIcon=slotIcon(q)
  q.stolen=ticks.flash
  p.pending=q.pending||q.item
  p.ghostBlank=true
  if(q.cycle!=null&&q.flash==null){
    p.roll=q.roll;p.cycle=q.cycle;p.cursor=q.cursor;p.shown=q.shown
  }else{
    p.shown=p.pending;p.flash=ticks.flash;p.roll=0
  }
  equip(q,0)
  q.pending=q.roll=q.shown=0;q.cycle=null
  delete q.flash;delete q.ghostBlank
}
function fire(r,p,back){
  const k=p.item
  if(k===14&&r.objects.some(o=>o.kind===14&&o.owner===p.n))return
  if(k===1||k===7||k===11){
    // The step following item use consumes the first timer unit.
    p.boost=32;p.mushroom=true;p.ink=0
    if(k===11){p.expiry||=r.tick+360;return}
  }else if(k===18){
    if(p.air)return
    // $80:B578 uses the preceding directional input, then bit 7 of the clock.
    const clock=(r.matchClock??r.road.art?.matchClock??0)+r.tick
    const reverse=p.held&(LEFT|RIGHT)?!(p.held&RIGHT):!!(clock&128)!==!!p.mirror
    p.featherTurn=reverse?-2048:2048
    p.featherSpin=0
    p.air=p.feather=37
  }else if(k===19){
    // Activation is protected immediately. Countdown starts on the next step.
    p.star=ticks.star+1;p.mini=p.ink=0;p.lightning=false
    // Each activation restarts the shared theme, even during another star.
    // Two simultaneous commands share an onset, two ticks later in the SPC.
    r.starMusic={tick:r.tick,delay:r.starMusic?.tick===r.tick?7:5,active:true}
    p.starClock=((r.starPhase??r.matchClock??r.road.art?.matchClock??0)+r.tick-1)&7
  }else if(k===20){
    p.coins=Math.min(99,p.coins+2)
  }else if(k===21){
    for(const q of r.players)if(q!==p&&racing(q)&&!q.rocket&&!q.star&&!q.ghost){
      // $80:EA60 sets the loss and size flags even during a jump.
      // Rotation starts on the ground, independently of the size timer.
      cancelDrift(q)
      q.mini=q.lightning&&q.mini?Math.max(q.mini,1023):ticks.lightning
      q.lightning=q.shockPending=q.shellLoss=true
      q.boost=q.snesBoost=0
      if(!q.air||q.hopping&&q.air===18)q.spin=1
    }
  }else if(k===22){
    const targets=r.players.filter(q=>q!==p&&racing(q)&&(q.item||q.pending)&&!q.ghost&&!q.star)
    const q=targets[Math.floor(Math.random()*targets.length)]
    if(r.settings.enabled===classicItems)return stealSlot(p,q)
    p.ghost=ticks.ghost
    if(q){
      equip(p,q.item);p.ammo=q.ammo;p.expiry=q.expiry
      if(q.pending)for(const key of ['pending','roll','cycle','cursor','shown','flash']){
        p[key]=q[key];delete q[key]
      }
      equip(q,0)
      return
    }
  }else if(k===8){
    for(const q of r.players)if(racing(q)&&(r.road.arena?q!==p:q.s>p.s)&&!q.rocket&&!q.ghost&&!q.star)q.ink=275
  }else if(k===13){
    p.featherTurn=p.featherSpin=0;p.featherBuffer=p.featherView=null
    p.rocket=290;p.shield=350;p.ink=p.mini=p.air=p.feather=p.hopping=p.hopZ=p.hopV=p.rampZ=p.rampV=p.launch=0
  }else if(k===15){
    p.horn=24
    for(const q of r.players)if(q!==p&&distance(q,p)<121)hit(q,p)
    r.objects=r.objects.filter(o=>o.kind===explosion||distance(o,p)>144)
  }else if(k===2||k===3||k===17){
    const target=k!==17?null:r.settings.mode==='race'&&r.players.length===2?
      r.players.find(q=>q!==p&&racing(q)):ahead(r,p)
    addProjectile(r,launch(p,k,back&&k!==17,target))
  }else{
    if(k===9)p.expiry||=r.tick+420
    const reverse=k===16||back
    const dir=p.dir+(reverse?Math.PI:0)
    const target=k===6&&!back?ahead(r,p):null
    const speed=k===4&&!back?.74:k===10?back?.03:.76:reverse?-.9:.96
    const offset=reverse?-2.4:2.4
    r.objects.push({kind:k,owner:p.n,dir,x:p.x+offset*Math.cos(p.dir),y:p.y+offset*Math.sin(p.dir),
      s:p.s+offset,age:0,target:target?.n||0,speed,back:reverse,
      life:({4:720,9:75,10:165,12:1400,14:140,16:600})[k]||240})
  }
  consume(p)
}
export function interact(r,p,keys,collectNow=true){
  if(p.expiry&&r.tick>=p.expiry)equip(p,0)
  const pressed=keys&~p.held&(FIRE|BACK)
  if(p.stolen!=null){
    if(p.stolen>0)p.stolen--
    else{delete p.stolen;delete p.priorIcon}
    return
  }
  if(p.cycle!=null&&p.flash==null){
    // $81:B3B8. An early stop sets the upper twelve bits of the signed timer.
    const symbols=packRules(r).cycles[p.cycle]
    let counter=p.roll-1
    if(pressed&&counter>=0)counter=(counter&15)-16
    if(counter<0&&(p.shown===p.pending||counter<-64)){
      delete p.ghostBlank
      p.shown=p.pending
      p.flash=ticks.flash
      p.roll=0
      return
    }
    if(!(counter&3)){
      delete p.ghostBlank
      p.cursor=(p.cursor+1)%symbols.length
      p.shown=classicOrder[symbols[p.cursor]]
    }
    p.roll=counter
    return
  }
  if(p.flash!=null){
    delete p.ghostBlank
    // $81:B39C checks for zero before the decrement. The first input
    // accepted by $81:B3FB is on the tick AFTER the ready bit is set.
    if(p.flash>0)p.flash--
    else{
      equip(p,p.pending);p.pending=p.shown=0;p.cycle=null;delete p.flash
    }
    return
  }
  if(p.roll){
    if(!--p.roll||pressed&&p.roll<=112){
      p.roll=0
      equip(p,p.pending);p.pending=0
    }
    return
  }
  if(p.crush||p.rescue||p.water||p.waterExit||p.spin||p.rocket)return
  if(p.trailing){
    if(!(keys&p.trailing)){
      const back=p.trailing===BACK
      p.trailing=0
      fire(r,p,back)
    }
  }else if(pressed&&p.item){
    if(r.settings.enabled!==classicItems&&[2,3,17].includes(p.item))p.trailing=pressed&BACK?BACK:FIRE
    else fire(r,p,!!(keys&BACK))
  }
  if(collectNow)collect(r,p)
}

// Match Race transfers one port's HUD tiles per frame. Only the buffer
// on that port's polling turn is presented, on the following frame.
// The slot stays empty until the cursor first advances.
export function updateItemHud(r){
  if(r.settings.enabled!==classicItems)return
  r.hudQueue??=[]
  for(const p of r.players){
    p.hudItem=r.hudQueue[p.n]||0
    if(p.hudItem)p.hudUsed=true
    if(((p.n-1)&1)!==r.panelPhase)continue
    r.hudQueue[p.n]=slotIcon(p)
  }
}

// $81:B73E samples the ground tile after displacement. The two ports
// take alternate turns. Assign additional LAN drivers to the same phases.
export function collect(r,p,coinsOnly=false){
  // The GP checks a coin tile during a banana or shell turn, before the
  // next rotation. The ordinary item draw still waits for control.
  if(!r.pickups.length||p.pendingRecoil||p.crush||p.rescue||p.water||p.waterExit||p.spin&&!(coinsOnly&&(p.banana||p.shellSpin))||p.rocket)return
  const road=r.road,classicMode=r.settings.enabled===classicItems
  const probe=p.y-(road.mirror?-.4:.4)
  const cell=road.tileIndex?.(p.x,probe)
  if(road.art?.panelArt&&cell!=null){
    if(((p.n-1)&1)!==r.panelPhase||p.rampIn||p.air&&p.feather!==36&&!(p.hopping&&!p.hopZ))return
    const type=road.surface(p.x,probe)
    if(type!==20&&type!==26)return
  }
  for(const item of r.pickups){
    if(item.wait)continue
    if(item.cell!=null&&cell!=null){
      const dx=(cell&127)-(item.cell&127),dy=(cell>>7)-(item.cell>>7)
      const width=item.box?2:1
      if(dx<0||dy<0||dx>=width||dy>=width)continue
    }else if(p.air||distance(p,item)>3.5)continue
    if(item.box){
      if(coinsOnly)return
      if(p.item||p.pending||p.cycle!=null||p.stolen!=null)continue
      const pool=itemPool(r,p)
      if(!pool.length)continue
      const k=pool[classicMode?r.itemRandom.seed&31:Math.floor(Math.random()*pool.length)]
      if(k===12)r.blueUntil=r.tick+1200
      if(r.settings.enabled===classicItems){
        const {cycle,rules}=drawTable(r,p)
        p.cycle=cycle;p.cursor=0;p.shown=classicOrder[rules.cycles[cycle][0]]
        p.pending=k;p.roll=ticks.roll
      }else if(pool.some(other=>other!==k)){p.pending=k;p.roll=150}
      else equip(p,k)
    }else{
      // $81:B7C1 replaces the previous lost-coin animation at $0FC0.
      delete p.coinLoss
      p.coins=Math.min(99,p.coins+1)
    }
    if(item.box)road.setPanel?.(item.cell,false)
    else road.setCoin?.(item.cell,false)
    if(item.box&&road.art&&classicMode){
      item.wait=-1
      if(!r.pickups.some(o=>o.box&&!o.wait))for(const o of r.pickups)if(o.box){
        o.wait=0
        road.setPanel?.(o.cell,true)
      }
    }else item.wait=item.box?240:classicMode?-1:300
  }
}
function blast(r,o,owner,radius){
  o.kind=explosion;o.life=24;o.radius=radius
  for(const q of r.players)if(distance(o,q)<radius*radius)hit(q,owner)
}
function follow(o,road,target,speed){
  if(road.arena){
    const d=Math.sqrt(distance(o,target))||1
    o.x+=(target.x-o.x)*Math.min(1,speed/d)
    o.y+=(target.y-o.y)*Math.min(1,speed/d)
    return
  }
  const remaining=target.s-o.s
  const side=target.side*clamp(1-remaining/22,0,1)
  o.s+=Math.min(speed,Math.max(0,remaining))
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
// $81:982A uses the object and kart in projection order. Reversing
// their order changes which edge of the eight-pixel interval is open.
function rivalContact(r,p,o){
  if(!r.views||r.tick<0)return touchesPlaced(p,o)
  for(const view of r.views){
    const j=view.order.indexOf(9+o.slot),i=view.order.indexOf(p.n)
    if(i<0||j<0||Math.abs(i-j)!==1)continue
    if(i<j){
      if(touchesPlaced(p,o))return true
    }else{
      const flip=p.mirror?-1:1
      const x=Math.floor(p.x/.4+512+1e-8)-(o.px>>8)
      const y=Math.floor(p.y*flip/.4+512+1e-8)-(o.py>>8)
      if(x>=-4&&x<4&&y>=-4&&y<4)return true
    }
  }
  return false
}

// $81:982A / 98C1. The two GP weapons share the projection list
// with karts. Even a pair thrown by the same driver can collide.
function collideRivalItems(r){
  if(!r.views||r.objects.length<2)return
  const slots=[]
  for(const o of r.objects){
    if(o.rival&&o.life>0&&o.flight==null&&o.armed<2&&o.z<=0x420)slots[o.slot]=o
  }
  if(!slots[0]||!slots[1])return
  for(const {order} of r.views){
    const i=order.indexOf(9),j=order.indexOf(10)
    if(i<0||j<0||Math.abs(i-j)!==1)continue
    const a=slots[+(i>j)],b=slots[+(j>i)]
    const dx=(b.px>>8)-(a.px>>8),dy=(b.py>>8)-(a.py>>8)
    if(dx< -4||dx>=4||dy< -4||dy>=4)continue
    for(const o of slots){
      o.flight=o.z;o.vz=256;o.armed=10
    }
    return
  }
}

export function weapons(r){
  const {road,players}=r
  for(const p of players){
    if(!racing(p))continue
    if(p.rocket){
      for(const q of players)if(q!==p&&distance(p,q)<10)hit(q,p)
    }
    if(!defend(p))continue
    for(let i=p.ammo-1;i>=0;i--){
      const shield=p.trailing?behind(p):orbit(p,r.tick,i)
      const missile=r.objects.find(o=>o.life>0&&o.flight==null&&o.owner!==p.n&&![12,explosion].includes(o.kind)&&distance(o,shield)<3)
      if(missile){missile.life=0;consume(p);continue}
      const q=players.find(q=>q!==p&&vulnerable(q)&&distance(q,shield)<3)
      if(q){hit(q,p);consume(p)}
    }
  }
  collideRivalItems(r)
  for(const o of r.objects){
    if(o.life<=0)continue
    if(o.rival){
      const owner=players[o.owner-1]
      // $81:9914 dispatches on the thrower. Bananas spin, the two
      // mushroom users shrink, and the other three stop the victim.
      if(o.flight==null&&o.armed<2&&o.z<=0x420)for(const p of players){
        // GP opponents can still hit a trap while coasting after
        // their finish. Their rank and time stay locked.
        if(!onCourse(p)||p.finish!=null&&!p.cpuStart||!unprotected(p,true)||(p.cpuStart?p.inLift:(p.rampZ||p.hopZ||0))>0x420||p.shellSpin||p.banana||p.contactLock>1||!rivalContact(r,p,o))continue
        // $81:9A53 compares the GP clock with the thrower’s grid group.
        if(p.cpuStart&&((337+r.tick)&31)<(owner.n<=4?16:30)){
          // $81:985A checks the incoming height. $81:9A8D latches a
          // jump request even if a previous jump is still in progress.
          if(p.inLift)p.cpuJumpPending=true
          else{p.rampZ=1;p.cpuJump=454}
          o.armed=8
          break
        }
        cancelDrift(p)
        delete p.lastBlock
        if(p.cpuStart||o.kind===16)rivalImpact(p,o.kind===16,337+r.tick)
        else if(p.bot!=null)hit(p,owner)
        else trapImpact(p,o.kind===2,337+r.tick)
        if(p!==owner&&p.bot==null)owner.hits++
        o.vx=o.vy=o.kind===16?0:64;o.flight=o.z;o.vz=256;o.armed=10
        break
      }
      moveHazard(r,o,owner)
      continue
    }
    o.age++
    if(!o.placed)o.life--
    if(o.kind===explosion)continue
    const owner=players[o.owner-1]
    if(o.kind===12){
      const leader=players.filter(p=>racing(p)&&(!road.arena||p!==owner)).sort((a,b)=>road.arena?b.hits-a.hits:b.s-a.s)[0]
      if(!leader){o.life=0;continue}
      if(!o.lock){
        if(o.s>leader.s)o.s=leader.s
        follow(o,road,leader,3.2)
        if(road.arena?distance(o,leader)<4:leader.s-o.s<2){o.lock=leader.n;o.life=50}
      }else{
        const q=players[o.lock-1]
        o.x=q.x;o.y=q.y
        if(!o.life)blast(r,o,owner,8)
      }
      continue
    }
    if(o.kind===10){
      if(o.age<35)move(o,road,o.speed)
      if(!o.life||players.some(p=>racing(p)&&distance(p,o)<4&&(o.age>36||p!==owner)))blast(r,o,owner,10)
      continue
    }
    if(o.projectile||o.placed){
      const trap=o.kind===2||o.projectile&&o.kind===3&&o.back
      if(o.flight==null)for(const p of players){
        if(!exposed(p)||p.shellSpin||p.shellWait||p.banana||p.bananaWait||p.pendingTrap)continue
        if(p.air&&!(trap&&p.bot==null&&(p.hopping||p.rampZ>0&&p.rampZ<5*256)))continue
        if(o.projectile?!projectileContact(p,o):!touchesPlaced(p,o,r))continue
        if(p.bot!=null){
          hit(p,owner);o.life=0
          break
        }
        cancelDrift(p)
        if(p.trailing)equip(p,0)
        const clock=(r.matchClock??road.art.matchClock??0)+r.tick
        if(trap){
          trapImpact(p,o.kind===2,clock)
          o.vx=o.vy=64;o.flight=o.z||0;o.vz=256
        }else shellContact(r,p,o)
        if(owner&&owner!==p)owner.hits++
        break
      }
      if(o.life){
        if(o.projectile)advanceProjectile(r,o,owner)
        else advancePlaced(o,road)
      }
      continue
    }else if(o.kind===14){
      if(o.age>34){
        o.dir=Math.atan2(owner.y-o.y,owner.x-o.x)
        if(distance(o,owner)<2){o.life=0;continue}
      }
      o.x+=Math.cos(o.dir)*2.5;o.y+=Math.sin(o.dir)*2.5
    }else if(o.kind===6&&o.target){
      const target=players[o.target-1]
      if(target&&racing(target)&&!target.ghost){
        const aim=Math.atan2(target.y-o.y,target.x-o.x)
        o.dir+=clamp(angle(aim-o.dir),-.17,.17)
      }
      move(o,road,2.35)
    }else if(o.kind===4){
      if(!o.back&&o.age<31){move(o,road,o.speed);continue}
    }else if(o.kind!==16&&o.speed)move(o,road,Math.abs(o.speed)*2.3)
    if(!o.life)continue
    for(const p of players){
      if(p===owner&&(o.age<35||o.kind===14)||!vulnerable(p)||distance(p,o)>3.6)continue
      if(o.kind===16){p.lightning=false;p.mini=300;p.shield=45;if(owner!==p)owner.hits++}
      else hit(p,owner)
      if(o.kind!==14){o.life=0;break}
    }
  }
  r.objects=r.objects.filter(o=>o.life>0)
}
