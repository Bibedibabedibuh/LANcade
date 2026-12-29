import {roadProfile} from './pack-rules.mjs'
import {advanceProjectile,launch,projectileContact,shellContact} from './projectiles.mjs'
import {trapImpact,rivalImpact} from '../../public/kart95/physics.js'
import {addProjectile,moveHazard} from './rivals.mjs'
import {advancePlaced,touchesPlaced} from './match.mjs'
import {ticks} from '../../public/kart95/rules.js'
import {itemLocked,canTrail} from '../../public/kart95/item-input.js'
import {LEFT,RIGHT,FIRE,BACK,cancelDrift,classicOrder,classicItems,stolenIcon,explosion} from '../../public/kart95/track-core.js'

export const distance=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2
export const ally=(p,q)=>!!p.team&&p.team===q?.team&&p!==q
const onCourse=p=>!p.eliminated&&p.online&&!p.dnf&&!p.rescue&&!p.water&&!p.waterExit
export const racing=p=>onCourse(p)&&p.finish==null
const unprotected=(p,rival=false)=>!p.crush&&!p.mega&&!p.rocket&&!p.star&&!p.ghost&&(!p.shield||rival&&p.rescueShield===p.shield)
const exposed=p=>racing(p)&&unprotected(p)
export const vulnerable=p=>exposed(p)&&!p.air
// Hit.asm crash_win_star -> crash_lost_item. The weapon loses its
// hitbox immediately. The kart keeps its trajectory, inventory and coins.
export function starBlock(r,p,o){
  if(!p.star||p.ghost)return false
  p.blockHit=r.tick
  if(o){
    o.flight=o.z??0
    o.vz=256
    o.target=0
  }
  return true
}
const triple=k=>k>=4&&k<=7
export const slotFree=p=>!p.item&&!p.pending&&p.cycle==null&&p.stolen==null
// Rows in the GP table are midfield, first lap/leader and back half.
// Match Race uses a separate table for a head-to-head race.
const packRules=r=>roadProfile(r.road).rules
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
export function itemPool(r,p){
  const counts=weights(r,p)
  if(r.policy?.items&&r.settings.enabled!==classicItems)return r.policy.items.pool(r,p,counts)
  return counts.flatMap((count,i)=>Array(count).fill(classicOrder[i]))
}
export function promote(r,p){
  if(!p.reserve||!slotFree(p))return
  if(r.objects.some(o=>o.kind===14&&o.owner===p.n&&o.remaining&&o.life>0))return
  if(p.reserveRoll>0){p.pending=p.reserve;p.roll=p.reserveRoll}
  else equip(p,p.reserve)
  p.promoted=r.tick
  delete p.reserve;delete p.reserveRoll;delete p.reserveRouletteAt
}
export function equip(p,kind){
  delete p.rouletteAt
  const double=kind>=32&&kind<=35
  if(double)kind-=28
  p.trailing=0;p.item=kind;p.ammo=!kind?0:triple(kind)||kind===14&&!p.deluxeItems?3:kind===9?(p.deluxeItems?2:10):1;p.expiry=0
  if(double)p.ammo=2
  if(triple(kind))p.orbitSlots=double?[0,1.5]:[0,1,2]
  else delete p.orbitSlots
}
export function consume(p,index=p.ammo-1){
  // Keep the remaining shields at their original angles. The contact
  // pass runs backwards so removing this slot leaves lower indices valid.
  p.orbitSlots?.splice(index,1)
  if(--p.ammo<=0)equip(p,0)
}
const guardTicks=36
const recovering=p=>p.spin||p.cpuSpin||p.shellSpin||p.shellWait||p.banana||p.bananaWait||p.pendingTrap||p.shockPending
function recovery(r,p,owner){
  if(owner&&owner!==p&&r.settings.preset&&r.settings.preset!=='snes'&&!r.road.arena&&recovering(p))p.itemGuard=guardTicks
}
export function advanceItemGuard(p){
  // Wait for control to return once. Later driving errors must not pause
  // the countdown. Scenery, kart contacts and existing shields are independent.
  if(p.itemGuard===guardTicks&&(recovering(p)||p.trapLock||p.shellLock))return
  if(p.itemGuard)p.itemGuard--
}
// Timestamp on both seats so a hit between LAN snapshots is audible
// at the kart and to the firing player, including the last hit of a heat.
export function itemFeedback(r,p,owner,kind,thrown=false){
  const sound=[3,5,6,12,17,27].includes(kind)?'shellhit':'itemspin'
  p.itemHit=r.tick;p.hitSound=sound
  if(owner&&owner!==p){owner.strike=r.tick;owner.strikeSound=sound}
  if(!r.settings.preset)return
  recovery(r,p,owner)
  if(r.looseCoins&&(kind===16||p.cpuStart))p.shellLoss=true
  if(thrown&&r.settings.bonusAwards&&owner&&owner!==p&&countsAsThrow(kind))owner.directHits=(owner.directHits||0)+1
}
export function scoreHit(p,owner){
  if(p.balloons!=null){
    if(!p.balloons||p.popPending)return
    p.popPending=true
  }
  if(owner&&owner!==p)owner.hits++
}
export function hit(p,owner,r,glance=0){
  if(ally(p,owner)||!vulnerable(p))return false
  cancelDrift(p)
  if(p.trailing)equip(p,0)
  p.spin=38-Math.round(30*glance);p.shield=102;p.v*=.34+.56*glance;p.boost=0
  if(owner&&r?.looseCoins)r.policy.spillCoins(r,p)
  else p.coins=Math.max(0,p.coins-4)
  scoreHit(p,owner)
  return true
}
export function ahead(r,p){
  if(r.road.arena)return r.players.filter(b=>racing(b)&&b!==p).sort((a,b)=>distance(a,p)-distance(b,p))[0]
  return r.players.filter(b=>racing(b)&&!ally(p,b)&&b.s>p.s).sort((a,b)=>a.s-b.s)[0]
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
export function startMushroom(r,p){
  // Kinoko_dash clears drift_angle and selects Super_grip. Preserve the
  // steering rack and button state, including a turn already in progress.
  p.boost=32;p.mushroom=true;p.ink=0
  if(r.settings.preset)p.itemSteering=true
  if(!p.impact&&!p.bump&&!p.spin&&!p.push){
    if(p.slide||p.skid)p.push=1
    p.slide=p.skid=p.slideTime=0
    p.heading=p.dir
  }
}
// Only launched items enter the ratio. Orbit contacts and lightning
// traps share their item IDs but never consumed a throw.
const countsAsThrow=kind=>[3,5,6,9,17].includes(kind)
// Ground activations never borrow the inventory, even for one tick.
export function fire(r,p,back,ground=0,horns){
  const k=ground||p.item
  if(r.settings.bonusAwards&&countsAsThrow(k))p.shots=(p.shots||0)+1
  if(k===1){
    // The step following item use consumes the first timer unit.
    startMushroom(r,p)
  }else if(k===18){
    if(p.air)return
    p.ink=0
    // $80:B578 uses the preceding directional input, then bit 7 of the clock.
    const clock=(r.matchClock??r.road.art?.matchClock??0)+r.tick
    const reverse=p.held&(LEFT|RIGHT)?!(p.held&RIGHT):!!(clock&128)!==!!p.mirror
    p.featherTurn=reverse?-2048:2048
    p.featherSpin=0
    p.air=p.feather=37
  }else if(k===19){
    // Activation is protected immediately. Countdown starts on the next step.
    p.star=ticks.star+1;p.ink=0
    // Effect.asm muteki_entry only sets invincibility, leaving the
    // independent lightning timer at $84 intact in the original game.
    if(!p.lightning||r.settings.enabled!==classicItems){p.mini=0;p.lightning=false}
    // Keep the SNES shared command for reference playback. LAN clients
    // need the personal onset even when a second kart activates later.
    p.starAt=r.tick
    delete p.starEnd
    // Two simultaneous commands share an onset, two ticks later in the SPC.
    r.starMusic={tick:r.tick,delay:r.starMusic?.tick===r.tick?7:5,active:true}
    p.starClock=((r.starPhase??r.matchClock??r.road.art?.matchClock??0)+r.tick-1)&7
  }else if(k===20){
    p.coins=p.coinBoostLimit?p.coins+2:Math.min(99,p.coins+2)
    p.coinPrize=r.tick
  }else if(k===21){
    // Both HUDs receive the palette event, including the user of the bolt.
    if(r.duel)for(const driver of r.players)driver.boltTick=r.tick
    // $80:EA65 skips the firing kart. In the SNES duel the other
    // controller is still sampled even if it is about to spin.
    const duel=r.duel&&r.settings.enabled===classicItems
    for(const q of r.players)if(q!==p&&!ally(p,q)&&racing(q)&&!q.itemGuard&&!q.rocket&&!q.mega&&(duel||!q.star&&!q.ghost)){
      // $80:EA60 sets the loss and size flags even during a jump.
      // Rotation starts on the ground, independently of the size timer.
      cancelDrift(q)
      if(r.settings.lightningDrops)r.policy?.loseItem?.(r,q)
      q.mini=q.lightning&&q.mini?Math.max(q.mini,1023):ticks.lightning
      if(r.settings.preset)q.zappedAt=r.tick
      q.lightning=q.shockPending=q.shellLoss=true
      recovery(r,q,p)
      q.boost=q.snesBoost=0
      if(!duel&&(!q.air||q.hopping&&q.air===18))q.spin=1
    }
  }else if(k===22){
    p.ink=0
    // A loose Boo grants intangibility without replacing a held item.
    if(ground){p.ghost=ticks.ghost;return}
    const targets=r.players.filter(q=>q!==p&&!ally(p,q)&&racing(q)&&!q.itemGuard&&(q.item||q.pending)&&!q.ghost&&!q.star)
    const q=targets[Math.floor(Math.random()*targets.length)]
    if(r.settings.enabled===classicItems)return stealSlot(p,q)
    p.ghost=ticks.ghost
    if(q){
      equip(p,q.item);p.ammo=q.ammo;p.expiry=q.expiry
      if(q.orbitSlots)p.orbitSlots=q.orbitSlots.slice(0,q.ammo)
      if(q.pending)for(const key of ['pending','roll','cycle','cursor','shown','flash']){
        p[key]=q[key];delete q[key]
      }
      equip(q,0)
      return
    }
  }else if(canTrail(k)){
    const target=k!==17?null:r.settings.mode==='race'&&r.players.length===2?
      r.players.find(q=>q!==p&&!ally(p,q)&&racing(q)):ahead(r,p)
    addProjectile(r,launch(p,k,back&&k!==17,target))
  }else return r.policy?.items?.fire(r,p,back,ground,horns)
  if(!ground)consume(p)
}
export function interact(r,p,keys,collectNow=true,horns){
  if(p.expiry&&r.tick>=p.expiry)equip(p,0)
  if(p.reserve)promote(r,p)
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
      if(p.item)p.rouletteAt=r.tick
    }
    return
  }
  if(itemLocked(p))return
  if(p.tail&&!p.groundTail&&pressed){
    if(!p.tailCooldown){p.tailSwing=p.deluxeItems?48:24;p.tailCooldown=60;p.tailShot=r.tick}
    return
  }
  if(p.trailing){
    if(keys&(FIRE|BACK))p.trailing=keys&BACK?BACK:FIRE
    else{
      const back=p.trailing===BACK
      p.trailing=0
      fire(r,p,back)
    }
  }else if(pressed&&p.item){
    if(canTrail(p.item)&&(r.settings.enabled!==classicItems||r.policy?.items?.canCover(r,p)))p.trailing=pressed&BACK?BACK:FIRE
    else fire(r,p,!!(keys&BACK),0,horns)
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

// Feedback timestamps coalesce within a tick. Award counters must not.
export function pickupCoin(r,p){
  delete p.coinLoss
  p.coins++
  p.coinPickup=r.tick
  p.coinPulse=12
  if(r.settings?.bonusAwards)p.collected=(p.collected||0)+1
}

// $81:B73E samples the ground tile after displacement. The two ports
// take alternate turns. Assign additional LAN drivers to the same phases.
export function collect(r,p,coinsOnly=false){
  // The GP checks a coin tile during an object-induced spin, before the
  // next rotation. The ordinary item draw still waits for control.
  if(!r.pickups.length||p.pendingRecoil||p.crush||p.rescue||p.water||p.waterExit||p.spin&&!(coinsOnly&&(p.banana||p.shellSpin||p.fishSpin))||p.rocket)return
  const road=r.road,classicMode=r.settings.enabled===classicItems
  const probe=p.y-(road.mirror?-.4:.4)
  const cell=road.tileIndex?.(p.x,probe)
  if(road.art?.panelArt&&!road.art.grid&&cell!=null){
    if(((p.n-1)&1)!==r.panelPhase||p.rampIn||p.air&&p.feather!==36&&!(p.hopping&&!p.hopZ))return
    const type=road.surface(p.x,probe)
    if(type!==20&&type!==26)return
  }
  for(const item of r.pickups){
    if(item.wait)continue
    if(item.cell!=null&&cell!=null){
      if(road.art.grid&&(p.air||p.rampIn))continue
      const stride=128*(road.art.resolution??1)
      const dx=cell%stride-item.cell%stride,dy=Math.floor(cell/stride)-Math.floor(item.cell/stride)
      const width=item.box?2:1
      if(dx<0||dy<0||dx>=width||dy>=width)continue
    }else if(p.air||distance(p,item)>3.5)continue
    if(item.box){
      if(coinsOnly)return
      if(p.reserve)promote(r,p)
      const second=!slotFree(p)||!!p.reserve
      if(second&&(!r.settings.doubleItems||p.reserve||p.stolen!=null||!(p.item||p.pending)))continue
      if(r.settings.doubleItems&&item.cell!=null&&p.lastPanel===item.cell&&r.tick-p.panelHit<90)continue
      const pool=itemPool(r,p)
      if(!pool.length)continue
      const k=r.policy?.items?.draw?.(r,p,pool)??pool[classicMode?r.itemRandom.seed&31:Math.floor(Math.random()*pool.length)]
      if(r.settings.doubleItems)p.lastPanel=item.cell
      if(r.settings.preset)p.panelHit=r.tick
      if(k===12)r.blueUntil=r.tick+1200
      if(second){
        p.reserve=k
        p.reserveRoll=pool.some(other=>other!==k)?150:0
      }else if(r.settings.enabled===classicItems){
        const {cycle,rules}=drawTable(r,p)
        p.cycle=cycle;p.cursor=0;p.shown=classicOrder[rules.cycles[cycle][0]]
        p.pending=k;p.roll=ticks.roll
      }else if(pool.some(other=>other!==k)){p.pending=k;p.roll=150}
      else equip(p,k)
    }else{
      // $81:B7C1 replaces the previous lost-coin animation at $0FC0.
      if(p.coinBoostLimit)pickupCoin(r,p)
      else {delete p.coinLoss;p.coins=Math.min(99,p.coins+1)}
    }
    if(item.box)road.setPanel?.(item.cell,false)
    else road.setCoin?.(item.cell,false)
    // Shared LAN panels recharge independently after four seconds.
    // The standalone cartridge simulation retains its all-panels reset.
    if(item.box&&road.art&&classicMode&&!r.settings.preset){
      item.wait=-1
      if(!r.pickups.some(o=>o.box&&!o.wait))for(const o of r.pickups)if(o.box){
        o.wait=0
        road.setPanel?.(o.cell,true)
      }
    }else item.wait=item.box?240:classicMode?-1:300
  }
}
// $81:982A uses the object and kart in projection order. Reversing
// their order changes which edge of the eight-pixel interval is open.
// $81:9A53. CPU throwers use their grid group. For human throws,
// LDA $E6,X reads the owner's place, but LDX $12,Y indexes the
// avoidance table with the target driver (ROM slots 2 and 4).
function evade(r,p,o,owner){
  if(!p.cpuStart)return false
  const rank=owner.rank
  const limit=owner.cpuStart?(owner.n<=4?16:30):
    rank>6?0:rank<=2&&p.driver!==2&&p.driver!==6?4:2
  if(((337+r.tick)&31)>=limit)return false
  if(p.inLift)p.cpuJumpPending=true
  else{p.rampZ=1;p.cpuJump=454}
  o.armed=8
  return true
}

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
  r.policy?.items?.defendKarts(r)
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
        // The overlap test reads altitude before this field's vertical step.
        if(ally(p,owner)||!onCourse(p)||p.finish!=null&&!p.cpuStart||p.inLift>0x420||!rivalContact(r,p,o))continue
        if(starBlock(r,p,o))break
        if(p.itemGuard&&p!==owner||!unprotected(p,true)||p.shellSpin||p.banana||p.contactLock>1)continue
        if(evade(r,p,o,owner))break
        cancelDrift(p)
        delete p.lastBlock
        if(p.cpuStart||o.kind===16)rivalImpact(p,o.kind===16,337+r.tick)
        else if(p.bot!=null)hit(p,owner,r)
        else trapImpact(p,o.kind===2,337+r.tick)
        itemFeedback(r,p,owner,o.kind)
        if(p!==owner&&p.bot==null)owner.hits++
        o.vx=o.vy=o.kind===16?0:64;o.flight=o.z;o.vz=256;o.armed=10
        break
      }
      moveHazard(r,o,owner)
      continue
    }
    o.age++
    // Native slot lists recycle on launch instead of a LAN timeout.
    if(!o.placed&&!(o.projectile&&o.slot!=null&&(r.rivals||r.itemSlots)))o.life--
    if(o.kind===explosion)continue
    const owner=players[o.owner-1]
    if(o.projectile||o.placed){
      const trap=o.kind===2||o.projectile&&o.kind===3&&o.back
      if(o.flight==null&&!(o.armed>1))for(const p of players){
        if(ally(p,owner)||!racing(p)||p.ghost)continue
        if(!p.star&&(p.itemGuard&&p!==owner||!unprotected(p)||p.shellSpin||p.shellWait||p.banana||p.bananaWait||p.pendingTrap))continue
        if(p.air&&!(trap&&(p.bot==null||p.padBot)&&(p.hopping||p.rampZ>0&&p.rampZ<5*256)))continue
        if(p.cpuStart&&o.projectile&&r.views){
          if(o.age<=8||o.z>0x420||p.inLift>0x420||!rivalContact(r,p,o))continue
          if(starBlock(r,p,o))break
          if(p.contactLock>1)continue
          if(evade(r,p,o,owner))break
          if(trap){
            rivalImpact(p,false,337+r.tick)
            o.vx=o.vy=64;o.flight=o.z||0;o.vz=256
          }else shellContact(r,p,o)
          o.armed=10
          itemFeedback(r,p,owner,o.kind,true)
          if(owner!==p)owner.hits++
          break
        }
        if(o.projectile?!projectileContact(p,o):!touchesPlaced(p,o,r))continue
        if(starBlock(r,p,o))break
        if(p.bot!=null&&!p.padBot){
          if(hit(p,owner,r))itemFeedback(r,p,owner,o.kind,o.projectile)
          o.life=0
          break
        }
        cancelDrift(p)
        if(p.trailing)equip(p,0)
        const clock=(r.matchClock??road.art.matchClock??0)+r.tick
        if(trap){
          trapImpact(p,o.kind===2,clock)
          o.vx=o.vy=64;o.flight=o.z||0;o.vz=256
        }else shellContact(r,p,o)
        // Classic traps use their own spin locks. Extra weapons and
        // kart attacks read shield instead. Consume this arena field
        // once even when the second attack uses the other hit path.
        if(road.arena)p.shield=Math.max(p.shield||0,1)
        itemFeedback(r,p,owner,o.kind,o.projectile)
        scoreHit(p,owner)
        break
      }
      if(o.life){
        if(o.projectile){
          advanceProjectile(r,o,owner)
          if(o.armed&&o.flight==null)o.armed--
          if(r.rivals&&o.slot!=null){
            const positions=r.rivals.positions??=[]
            positions[o.slot]=[o.px,o.py]
            // Forward launches write $2A. A later orbiting hazard
            // resumes that angle, even across a stationary drop.
            if(!o.back)r.rivals.angles[o.slot]=o.bearing&65535
          }
        }
        else advancePlaced(o,road)
        if(r.itemSlots&&o.slot!=null)r.itemSlots.positions[o.slot]=[o.px,o.py]
      }
      continue
    }
    r.policy?.items?.advance(r,o,owner)
  }
  r.objects=r.objects.filter(o=>o.life>0)
}
