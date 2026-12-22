import {engines,ccOffsets,losses,traction,bearings} from './rules.js'

// Imported maps: one 8 px tile spans 3.2 world units. The DSP vector has 8 fractional bits.
export const unit=.4/256,turnUnit=2*Math.PI/65536,scale=26/912
const bound=(v,max)=>Math.max(-max,Math.min(max,v))
const approach=(v,step)=>v-bound(v,step)
const wrap16=v=>v<<16>>16
const slowTurn=speed=>[0,16,32,48,56,60,62,64][speed>>4]

export function clearMotion(p){
  p.bump=p.contactLock=p.push=p.dx=p.dy=p.force=p.slide=p.lean=p.faceOffset=p.skid=p.slideTime=p.impact=0
  p.snesCharge=p.snesBoost=0;p.snesReady=false
  p.banana=p.bananaWait=p.bananaTicks=p.pendingTrap=p.trapLock=0
  p.trapLanded=false
  p.shellSpin=p.shellWait=p.shellLock=p.shellRate=0
  p.shockPending=p.lightningSpin=false
  delete p.crush;delete p.growthPose
  p.repeatImpact=p.keepImpulse=false
  p.lastSteer=p.lockSteer=0
  p.coinSpin=p.coinSpinStart=false
  p.overrev=false;delete p.revs
  p.mushroom=false;p.pipePush=p.pipeSpin=false;p.kartSpin=p.pendingRecoil=p.coastRecoil=false;p.material=64
  p.skidSpin=p.fishSpin=p.spinEnd=p.shoreRebound=p.rampZ=p.rampV=0
}

// $80:AA52 through $80:AC35. Slide changes the travel vector and the kart pose
// in opposite directions. Their response to countersteering is independent.
function slide(p,steer,strong,tile,speed,base,gripInput){
  if(p.slide==null)p.slide=p.lean=p.slideTime=0
  let group=strong?7:traction.surface[(tile-64)>>1]??2
  if(!strong&&p.profile===3&&group>0)group--
  const [threshold,spin,limit,step,release,counter,leanStep,leanLimit]=traction.rows[group]
  if(p.snesBoost&&!strong)return
  // $80:AADB. Adding the release step to exactly -release sets
  // carry and ends the slide without writing the zero result.
  const slip=p.slide*(p.mirror?-1:1)
  const releaseSlip=slip>=release||slip< -release
  if(!p.skid){
    if(speed>=256&&(speed>=base||speed>=base+threshold&&Math.abs(p.rack)>=768))p.skid=1
    else{
      p.lean=approach(p.lean||0,leanStep)
      if(releaseSlip)p.slide=approach(p.slide,release)
    }
    return
  }
  // $80:AAFA. Leaving ice for a grippy surface during sideslip
  // ends the skid, then unwinds the existing angles from the next tick.
  if(!group||speed<256){
    p.skid=p.slideTime=0
    p.push=p.slide||1
    return
  }
  // $80:AB13. Braking tightens steering but only gas or a fast hop builds slip.
  const target=gripInput?-steer:0
  if(!target){
    // $80:AACE checks the remaining slip before subtracting this tick.
    if(releaseSlip)p.slide=approach(p.slide,release)
    else p.skid=0
    p.lean=approach(p.lean,leanStep)
    p.slideTime=approach(p.slideTime,spin+224)
    return
  }
  p.lean+=(target*p.lean<leanLimit?target:-target)*leanStep
  // The SNES tests the sign bit. Zero counts as positive on a right turn.
  const reversing=p.mirror?(target>0)!==(p.slide>0):(target<0)!==(p.slide<0)
  p.slide=bound(p.slide+target*(reversing?counter:step),limit)
  if(!reversing&&!p.drift)p.slideTime+=target*spin
  // A held drift must reach the third charge tier before a spin can interrupt it.
  const charge=p.mirror?p.slideTime:-p.slideTime
  if(!p.drift&&(charge>=0x7a00||charge< -0x7a00)){
    p.skidSpin=target
    p.spin=1
    p.skid=p.slideTime=0
  }
}

function steering(p,steer,strong,tile,speed,base,engine,accelerating=false,gripInput=true){
  let rack=p.rack||0
  if(p.skidSpin&&!p.coinSpin&&speed<128)rack=0
  else if(speed<128&&!(p.hopping&&p.air<18)){
    // At walking speed the previous input selects a fixed turn, without wind-up.
    const turn=slowTurn(speed)
    p.dir+=(p.lockSteer||p.lastSteer||0)*turn*turnUnit
    rack=0
  }else p.dir+=(p.mirror?-(-rack>>3):rack>>3)*turnUnit
  p.lockSteer=0
  p.lastSteer=steer
  p.heading=p.dir+(p.slide||0)*turnUnit
  p.faceOffset=-(p.lean||0)
  if(p.skidSpin){
    // A spin winds the body through zero. Momentum and steering continue
    // independently. The final partial angle unwinds under ordinary recoil.
    const before=p.lean*p.skidSpin
    p.lean=wrap16(p.lean+1152*p.skidSpin)
    if(before<0&&p.lean*p.skidSpin>=0){
      p.coinSpin=false
      p.skidSpin=p.spin=0
      p.push=p.slide||1
    }else p.spin=1
  }else if(p.push){
    // $80:AAD7 exits on carry. A negative angle of exactly -160
    // therefore keeps its last value for the ordinary grip update.
    if(Math.abs(p.slide)<160||p.slide===(p.mirror?160:-160))p.push=0
    else p.slide=approach(p.slide,160)
    p.lean=approach(p.lean,224)
  }else if(!p.star&&!p.impact&&!p.banana)slide(p,steer,strong,tile,speed,base,gripInput)
  const [lock,counter,step,centre]=engine.steering[strong?2:0]
  if(!steer)p.rack=approach(rack,centre)
  else if(rack*steer<0)p.rack=rack+steer*counter
  else p.rack=steer*rack>=lock?steer*lock:rack+steer*step
  if(accelerating&&speed>768){
    const reduction=-p.rack*Math.min(7,(speed-768)>>5)/256
    p.rack+=p.mirror?Math.ceil(reduction):Math.floor(reduction)
  }
  p.turn=bound(p.rack/lock,1)
}

// DSP-1 command 04 interpolates between 256 Q15 bearings. Rounding
// a full-precision sine instead can move a later wall hit by a tick.
const sine=Int16Array.from({length:256},(_,i)=>Math.min(32767,32768*Math.sin(i*Math.PI/128)))
export function vector(p,radius){
  const flip=p.mirror?-1:1
  const angle=wrap16(Math.round(p.heading*flip/turnUnit)+16384)
  const abs=Math.abs(angle),index=abs>>8,fraction=(abs&255)*0x6488>>13
  const sin=sine[index],cos=sine[index+64]
  const x=Math.sign(angle)*Math.min(32767,sin+((fraction*cos)>>15))
  const y=cos-((fraction*sin)>>15)
  p.dx=x*radius>>15
  p.dy=-flip*((y< -32768?-32767:y)*radius>>15)
}

// $80:B79E splits the speed at DSP-1 angle $0E00. The horizontal
// component retains its fractional byte. The takeoff vector is already set.
export function rampMotion(p,theme){
  if(!p.rampZ){
    const raw=Math.round(p.v/scale*65536)/65536
    // $80:B79E caps the castle tileset at $0400 before applying the
    // shared minimum $02E0. Ordinary-speed jumps keep their entry speed.
    const radius=Math.max(736,Math.min(theme===6?1024:32767,Math.floor(raw)))
    p.v=((radius*sine[78]>>15)+raw%1)*scale
    p.rampV=radius*sine[14]>>15
    // In flight the integer part of the force is cleared, not its fraction.
    p.rampForce=p.force-Math.floor(p.force)
    p.rampZ=640
    let z=p.rampZ,v=p.rampV
    p.air=0
    do{p.air++;v-=26;z+=v}while(z>=0)
    p.launch=p.air
  }else{
    p.rampV-=26
    p.rampZ+=p.rampV
    if(p.rampZ<0){
      p.air=p.launch=p.rampZ=p.rampV=0
      return
    }
  }
  p.force=p.rampForce
}

// Koopa Beach: fast entry skips once before the kart settles into the water.
// Keep the incoming displacement until the following frame.
export function enterWater(p,gas){
  const raw=Math.round(p.v/scale*65536)/65536
  const speed=Math.floor(raw)
  p.banana=p.bananaWait=p.bananaTicks=p.pendingTrap=p.trapLock=0
  p.trapLanded=false
  p.shellSpin=p.shellWait=p.shellLock=0
  p.coinSpin=p.coinSpinStart=false
  p.lockSteer=0
  p.mushroom=false
  p.skidSpin=p.skid=p.slide=p.lean=p.slideTime=p.faceOffset=p.boost=p.impact=p.bump=0
  p.waterZ=0
  if(speed>=512){
    // $80:B606 and DSP-1 command 04, angle $0800.
    const radius=speed-(speed<1024?160:704)
    p.v=(Math.floor(radius*32138/32768)+raw%1)*scale
    p.waterV=Math.floor(radius*6393/32768)
    p.water=-1
    p.force=0
  }else swim(p,gas)
}
function swim(p,gas){
  p.water=1
  p.v=p.waterZ=p.waterV=0
  p.force=gas?1:0
}
export function waterMotion(p,steer,gas,shore,lastSteer){
  const engine=engines[p.profile]||engines[0]
  const speed=Math.max(0,Math.floor(p.v/scale+1e-8)+p.force)
  // The wall impulse keeps moving a submerged kart for eight ticks, even
  // when the tail of the impulse carries it over the bank.
  if(p.waterBump){
    if(p.waterBump===9){
      p.dx=p.recoilX;p.dy=p.recoilY
    }
    if(!--p.waterBump&&p.waterExit){
      p.v=speed*scale;p.force=0
    }
    if(p.waterBump&&p.water>0){
      p.water++
      if(shore){
        p.water=0;p.waterExit=1;p.waterV=255;p.waterZ=0
        p.shoreRebound=true
        p.v=12*scale
      }
      return
    }
  }
  if(!p.waterBump)vector(p,speed)
  if(p.water<0||p.waterExit){
    p.waterV-=26
    p.waterZ+=p.waterV
    if(p.waterZ<0){
      p.waterV=p.waterZ=p.rack=0
      if(p.waterExit){
        p.waterExit=0
        p.force=gas?engine.acceleration[0]/16:0
        steering(p,steer,false,64,speed,engine.speed,engine)
        return
      }
      if(shore){p.water=0;return}
      swim(p,gas)
    }
  }else if(shore){
    p.water=0;p.waterExit=1;p.waterV=255;p.waterZ=0
    p.v=12*scale;p.force=0
  }else{
    p.water++
    p.v=speed*scale
    p.force=gas&&speed<124?1:-1
  }
  if(p.water>0){
    // The swim turn uses the previous steering command. The new input
    // updates the rack now, even when it reverses the direction of travel.
    p.dir+=lastSteer*128*turnUnit
    p.heading=p.dir
    const [lock,counter,step,centre]=engine.steering[0]
    p.rack=steer?bound(p.rack+steer*(p.rack*steer<0?counter:step),lock):approach(p.rack,centre)
  }else steering(p,steer,false,64,Math.max(128,speed),engine.speed,engine)
}

// The next displacement uses the previous velocity. Accelerating and rotating
// before moving instead shifts a whole turn by one or two console frames.
export function integrate(p,cc,steer,gas,brake,hop,tile){
  if(p.trapLock){
    p.trapLock--
    lockedTurn(p)
    return
  }
  if(p.bananaWait){
    p.bananaWait--
    p.rack=0
    p.faceOffset=-p.lean
    return
  }
  if(p.shellLock){p.shellLock--;return lockedTurn(p)}
  if(p.shellWait){
    p.shellWait--
    p.rack=0
    p.heading=p.dir
    p.faceOffset=p.lightningSpin?-p.lean:0
    return
  }
  if(p.fishSpin){
    if(p.bump){p.bump--;return}
    const speed=Math.max(0,Math.round(p.v/scale*65536)/65536+p.force)
    p.v=speed*scale
    vector(p,Math.floor(speed))
    p.faceOffset=wrap16(p.fishSpin*(56-p.spin)*1152)
    p.force=p.spin?-16:gas?(engines[p.profile]||engines[0]).acceleration[0]/16:0
    if(!p.spin){
      p.spinEnd=128*p.fishSpin
      p.fishSpin=0
    }
    return
  }
  // The landing frame still uses airborne traction. On the next tick
  // a locked kart keeps its vector, an unlocked kart computes a new one.
  const landing=p.pendingRecoil&&!p.hopping&&!p.rampZ
  const settle=landing&&p.pendingRecoil===2
  if(settle&&p.bump)applyKartRecoil(p,p.dir)
  else if(landing)p.pendingRecoil=2
  if(p.bump>0){
    if(p.coinSpin)p.spin=1
    p.bump--
    lockedTurn(p)
    p.heading=p.dir+p.slide*turnUnit
    return
  }
  const engine=engines[p.profile]||engines[0]
  const base=engine.speed+(ccOffsets[cc]??288)
  const old=Math.round(p.v/scale*65536)/65536
  const pending=p.force||0
  const raw=Math.max(0,old+pending)
  let speed=Math.floor(raw)
  p.v=raw*scale
  vector(p,Math.min(32767,speed))
  if(p.feather){
    // $80:B6D1 rotates the body independently of the heading. The carry
    // of the signed step ends the turn one frame earlier in one direction.
    p.force=pending-Math.floor(pending)
    const spin=p.featherSpin
    steering(p,steer,hop||brake,64,spin!=null?Math.max(speed,128):speed,base,engine)
    if(spin!=null){
      p.featherSpin=wrap16(spin+p.featherTurn)
      const negative=(p.featherTurn<0)!==!!p.mirror
      if(p.hopV<0&&(negative?!p.featherSpin:!spin))p.featherSpin=null
    }
    return
  }
  if(p.pendingTrap&&!p.hopping&&!p.rampZ){
    if(p.trapLanded){
      p.trapLanded=false
      activateTrap(p,p.pendingTrap)
    }else p.trapLanded=true
  }
  if(p.banana)return turnBanana(p,speed,steer,hop||brake,engine)
  if(p.shellSpin)return turnShell(p,speed,steer,gas&&!brake,engine)
  if(settle){
    applyKartRecoil(p,p.dir)
    speed=Math.floor(p.v/scale+1e-8)
  }
  // Crossing the bank under recoil leaves the vector update pending
  // ($1010 bit 12). Resolve it on the first grounded tick, after movement.
  if(p.shoreRebound){
    p.shoreRebound=false
    p.v=Math.max(0,Math.ceil(Math.hypot(p.dx,p.dy))-1+raw%1)*scale
  }
  // $80:B420 updates the material only for ordinary terrain. A panel
  // or coin retains the preceding surface for grip and speed limits.
  if(p.hopping||landing&&!settle)tile=p.material??64
  else if(tile>=64&&tile<96)p.material=tile
  else if(tile===20||tile===26)tile=p.material??64
  if(p.pipePush&&(!p.push||Math.abs(p.slide)<160||p.slide===(p.mirror?160:-160)||p.kartSpin||p.spin))p.pipePush=false
  const powered=p.boost||p.turbo
  const leavingSkid=p.skid&&!hop&&!brake&&traction.surface[(tile-64)>>1]===0
  const dirt=!leavingSkid&&(!p.push||Math.abs(p.slide)<160)&&tile>=84&&tile<=94&&!p.boost&&!p.star
  const limit=dirt?engine.terrain[(tile-84)>>1]*16+(cc>=2?48:0):base+Math.min(10,p.coins)*8
  const cap=limit*(p.mini&&!p.lightning ? .62 : 1)*(p.turbo&&!p.boost?1.1:1)+(p.boost?420:0)
  const band=Math.min(7,speed>>8)
  const fraction=(p.force||0)-Math.floor(p.force||0)
  let accelerating=false
  if(p.mushroom){
    // $80:A5E3. The final countdown step keeps the pending acceleration
    // for the next velocity update. Force fractions survive the item.
    if(!p.boost)p.mushroom=false
    else if(speed>2016){
      p.v=(2016+raw%1)*scale
      p.force=fraction
    }else p.force=50+fraction
  }else if(p.star&&!p.spin&&!powered){
    // $80:A606 uses fixed force bands instead of the driver's engine table.
    p.force=starForce(speed,gas,brake,fraction)
  }else if(p.spin||!p.pipePush&&(brake||!gas&&!powered)){
    const table=p.spin?losses.brake:brake?losses.combined:losses.coast
    p.force=-table[band]+fraction
  }else if(p.lightning&&!powered&&!dirt&&speed>=672){
    // $80:A767 branches at $02A0. The subtraction at $A719 still
    // uses the ordinary speed limit, so underflow selects band seven.
    p.force=fraction-losses.overspeed[speed<limit?7:Math.min(7,(speed-limit)>>6)]
  }else if(speed>cap||speed===cap&&!dirt){
    p.force=fraction-(dirt?losses.brake[band]:losses.overspeed[Math.min(7,(speed-cap)>>6)])
  }else if(powered)p.force=Math.min((p.boost?50:20),cap-raw)
  else{
    accelerating=true
    p.force=p.overrev ? .75 : engine.acceleration[Math.min(15,speed>>6)]/16*[1,1,1.5,2][cc]
  }
  if(p.coastRecoil){
    p.coastRecoil=false
    if(!gas&&!brake)p.force=pending
  }
  if(p.kartSpin){
    const incoming=p.slide,delta=approach(incoming,64)
    const lean=p.lean||0
    steering(p,steer,hop||brake,tile,speed,base,engine)
    p.lean=speed<192?lean:approach(lean,64)
    if(p.pipeSpin&&!incoming){
      if(!gas)p.force=pending
      p.kartSpin=false
    }else if(!gas&&(p.pipeSpin?speed>=16:speed>0&&speed<192)){
      p.slide=incoming
      p.force=fraction-recoilLoss(incoming)
    }else if(speed<192||(p.pipeSpin?Math.abs(incoming)<64:Math.abs(delta)<128)){
      if(!gas)p.force=engine.acceleration[Math.min(15,speed>>6)]/16
      p.kartSpin=false
      p.slide=0;p.push=1
    }else{
      p.slide=delta
      p.force=fraction-recoilLoss(delta)
    }
    if(!p.kartSpin)p.pipeSpin=false
    return
  }
  const spinning=p.skidSpin,coinSpin=p.coinSpin,pushing=p.push
  const slipping=p.skid
  steering(p,p.spin&&!spinning?0:steer,hop||brake,tile,speed,base,engine,accelerating,gas||hop&&speed>=448)
  if(p.coinSpinStart){p.coinSpinStart=false;p.force=pending}
  else if(p.skidSpin)p.force=-16+fraction
  else if(spinning)p.force=gas||coinSpin?engine.acceleration[Math.min(15,speed>>6)]/16:0
  // $80:AADD selects the original short acceleration on unwinding.
  // It can take effect below ordinary launch acceleration. The three
  // optional turbo tiers use their own charge, timer and speed limits.
  if(pushing&&!p.push||p.boost||p.turbo||p.star||p.spin)p.snesReady=false
  if(p.skid||p.spin||p.impact||p.boost||p.turbo||p.star)p.snesBoost=0
  else if((!p.snesBoost||hop||brake)&&!pushing&&(!slipping||!steer)&&p.snesReady){
    p.snesBoost=48;p.snesReady=false
  }
  if(p.snesBoost){
    if(!--p.snesBoost){p.force=pending;p.push=1}
    else if(speed>base+192){p.v=(base+192+raw%1)*scale;p.force=fraction}
    else p.force=2+fraction
  }
  if(p.spinEnd){p.faceOffset=p.spinEnd;p.spinEnd=0}
}

// $81:9967 and $81:999C. A banana retains the kart's displacement,
// a stationary green shell zeros it. Both launch the trap at (+64,+64).
// A low hop can touch the trap while postponing the spin until landing.
export function trapImpact(p,banana,clock){
  const airborne=!!(p.hopZ||p.rampZ)
  p.dx=banana?p.inX:0;p.dy=banana?p.inY:0
  p.v=p.inSpeed;p.force=p.inForce||0
  p.rack=p.inRack||0;p.dir=p.inDir
  p.lean=-(p.faceOffset||0)
  p.spin=1;p.boost=p.snesBoost=p.bump=0
  p.shellLoss=true;p.contactLock=8
  const side=(clock&1?1:-1)*(p.mirror?-1:1)
  if(airborne)p.pendingTrap=banana?2:side
  else{
    activateTrap(p,banana?2:side)
    if(!banana||p.v<128*scale)p.rack=0
  }
  lockedTurn(p)
  p.heading=p.dir
  p.trapLock=2
}

function activateTrap(p,kind){
  const raw=Math.round(p.v/scale*65536)/65536
  const speed=recoilSpeed(p.dx,p.dy)
  p.v=((kind===2?Math.min(768,speed):speed)+raw%1)*scale
  p.pendingTrap=p.skidSpin=p.push=p.skid=p.slide=p.slideTime=p.impact=0
  if(kind===2){
    // $80:B443 limits the integer speed word and takes the direction
    // of an existing lean. A straight kart spins in the positive direction.
    const flip=p.mirror?-1:1
    p.banana=p.lean*flip<0?-flip:flip
    p.bananaTicks=60
  }else{
    p.shellSpin=kind
    p.shellRate=4096
  }
}

// $80:A97A. Rotate by $0A00 until both the mandatory period has
// elapsed and speed has dropped below $100. Finish on crossing zero.
function turnBanana(p,speed,steer,strong,engine){
  const stopping=!p.bananaTicks&&speed<256
  const before=p.lean*p.banana
  steering(p,steer,strong,64,speed,engine.speed,engine)
  p.force=-8+(p.force-Math.floor(p.force))
  p.lean=wrap16(p.lean+2560*p.banana)
  if(p.bananaTicks)p.bananaTicks--
  if(!stopping)return
  // $80:A992 clears the integer word, leaving the low word for one tick.
  p.v=(Math.round(p.v/scale*65536)/65536%1)*scale
  if(before<0&&p.lean*p.banana>=0){
    p.banana=p.spin=0
    p.bananaWait=28
    p.force=engine.acceleration[0]/16
    p.push=1
  }
}

// $81:9ACE and $80:B709. Receive the incoming displacement before
// the projectile moves. The kart retains its own speed fraction.
export function shellImpact(p,dx,dy,clock){
  const fraction=Math.round(p.inSpeed/scale*65536)/65536%1
  clearMotion(p)
  p.dx=dx;p.dy=dy
  p.v=(recoilSpeed(dx,dy)+fraction)*scale
  p.force=p.inForce||0
  p.dir=p.inDir
  p.rack=p.inRack||0
  p.heading=reboundBearing(dx,dy,p.mirror)
  p.slide=wrap16(Math.round((p.heading-p.dir)/turnUnit))
  p.shellSpin=(clock&1?1:-1)*(p.mirror?-1:1)
  p.shellRate=4096
  // The new impulse freezes translation updates, but the steering
  // rack still rotates the body and heading on all sixteen steps.
  lockedTurn(p)
  p.shellLock=p.contactLock=15
  p.spin=1
  p.boost=0
  p.shellLoss=true
}

function turnShell(p,speed,steer,gas,engine){
  if(speed<128){
    p.dir+=(p.lastSteer||0)*slowTurn(speed)*turnUnit
    p.rack=0
  }else lockedTurn(p)
  p.heading=p.dir+p.slide*turnUnit
  p.lastSteer=steer
  const rate=p.shellRate
  p.faceOffset=-p.lean
  const carry=rate>=4096?(p.mirror?-1:1):0
  p.lean=wrap16(p.lean+Math.min(rate,4096)*p.shellSpin+carry)
  p.force=-56+(p.force-Math.floor(p.force))
  if(rate>=256){p.shellRate-=64;return}
  if(Math.abs(p.lean)>=384){p.lean=approach(p.lean,384);return}
  p.shellSpin=p.lean=p.slide=p.spin=0
  p.force=gas?engine.acceleration[0]/16:-losses.coast[0]+(p.force-Math.floor(p.force))
  p.rack=steer*engine.steering[0][2]
  if(p.lightningSpin){
    p.lightningSpin=false
    if(!p.mini)p.lightning=true
  }else p.shellWait=28
}

// $81:9E8C. The eight displacements at 45 degrees precede the spin.
// The incoming force takes effect once when normal movement resumes.
export function fishImpact(p,side){
  const speed=Math.max(384,Math.floor(p.inSpeed/scale+1e-8))
  const heading=p.inDir
  p.heading=heading+side*Math.PI/4
  vector(p,speed)
  p.heading=p.dir=heading
  p.v=Math.floor(Math.hypot(p.dx,p.dy))*scale
  p.force=p.inForce||0
  p.coinSpin=p.coinSpinStart=false
  p.skidSpin=0;p.fishSpin=side;p.spin=64;p.bump=7
  p.rack=p.faceOffset=p.slide=p.lean=p.push=p.skid=p.slideTime=p.boost=0
}

// $81:97E1. The two object lists test signed, whole map coordinates
// in opposite directions. Each interval includes -4 and excludes +4.
export function kartOverlap(a,b,order=3){
  const pixel=v=>Math.floor(512+v/.4+1e-8)
  const dx=pixel(b.x)-pixel(a.x)
  const flip=a.mirror?-1:1
  const dy=pixel(b.y*flip)-pixel(a.y*flip)
  return !!(order&1&&dx>=-4&&dx<4&&dy>=-4&&dy<4||order&2&&dx>-4&&dx<=4&&dy>-4&&dy<=4)
}

const weight=[26,25,27,25]
function deflect(p,heading,angle,radius){
  const before=p.heading
  p.heading=heading+(p.mirror?-angle:angle)*turnUnit
  vector(p,radius)
  p.heading=before
}

// $81:979C tests integer coordinates. The lateral offset on screen
// decides between a glancing blow and reversing both vector components.
function pipeKick(v){
  const n=-v
  return n>=0?Math.min(n,128):n< -512?n>>1:Math.min(n,-128)
}
export function pipeContact(p,group){
  if(p.water||p.waterExit||p.hopZ>=1024||p.rampZ>=1024||p.feather)return
  const flip=p.mirror?-1:1,whole=v=>Math.floor(v/.4+1e-8)
  for(const o of group){
    const dx=whole(o.x)-whole(p.x),dy=whole(o.y*flip)-whole(p.y*flip)
    if(dx< -4||dx>=4||dy< -4||dy>=4)continue
    const speed=Math.floor(p.inSpeed/scale+1e-8)
    if(p.contactLock>1)return
    // Project in quarter-pixels using the console camera, independent
    // of viewport, zoom, or spectator. $81:9E38 includes -6 but not +6.
    const yaw=p.inDir*flip+(p.cameraBias??192)*turnUnit
    const q=v=>Math.floor(v*10+1e-8)
    const x=q(o.x)-q(p.x),y=q(o.y*flip)-q(p.y*flip)
    const sin=Math.sin(yaw),cos=Math.cos(yaw)
    const depth=256+Math.sin(0x3400*turnUnit)*(x*cos+y*sin)
    const side=Math.floor((y*cos-x*sin)*256/depth)
    if(p.contactLock===1){
      // $81:9DC6 reloads X without storing its shift. Only Y doubles
      // below speed $40 when contact is renewed on the last locked tick.
      p.dx=speed?p.inX:256
      p.dy=!speed?256*flip:speed<64?2*p.inY:p.inY
    }else if(side< -6||side>=6){
      deflect(p,p.inHeading,side<0?4096:-4096,speed>=256?speed>>1:speed)
    }else{
      p.dx=pipeKick(p.inX)
      p.dy=pipeKick(p.inY*flip)*flip
    }
    p.v=p.inSpeed;p.rack=p.inRack;p.lean=-(p.inFace||0)
    p.bump=7;p.contactLock=8;p.force=p.inForce||0
    if(p.hopZ||p.rampZ){
      p.pendingRecoil=1
      p.slide=wrap16(Math.round((p.heading-p.dir)/turnUnit))
    }else applyKartRecoil(p,p.inDir)
    // $80:A0F2 keeps the controller word latched before contact.
    p.pipePush=!p.kartSpin&&!p.pendingRecoil&&!!(p.pipePad&32768)
    if(!p.kartSpin&&!p.pendingRecoil&&!p.pipePush){
      p.slide=p.push=flip*p.pipePad
      p.kartSpin=true
    }
    p.pipeSpin=p.kartSpin
    p.lastSteer=flip*((p.pipePad&256?1:0)-(p.pipePad&512?1:0))
    if(p.v<128*scale){p.lockSteer=p.lastSteer;p.rack=0}
    p.dir=p.inDir;p.heading=p.dir+p.slide*turnUnit
    lockedTurn(p)
    return
  }
}

// $81:9CC9 indexes the words at $14,$16,$18,$1A with X=0
// and X=2 (bytes). The second comparison reuses the changed $16
// and compares it with $18. CMP tests unsigned words in both passes.
export function separateVectors(x1,x2,y1){
  const v=[x1,x2,y1]
  for(let j=0;j<2;j++){
    const smaller=(v[j]&65535)<(v[j+1]&65535)
    const negative=v[j]<0
    v[smaller!==negative?j:j+1]+=negative?128:-128
  }
  return v
}

// $81:9B06. Class and speed decide whether the two karts exchange
// vectors or one kart deflects the other. The fractional speeds stay
// with their own drivers even when both integer vectors are exchanged.
export function collide(a,b,coins=false,starClock=null,small=null,phase=0){
  const lock=Math.max(a.contactLock||0,b.contactLock||0)
  if(lock>1||a.impact||b.impact)return false
  let h=a,l=b
  // $4E bit 3 drops when the last coin is gone. This also changes
  // which kart gets deflected when only one driver has a coin left.
  const empty=p=>starClock==null&&coins&&!p.cpuStart&&p.coins===0&&!p.shield
  // The star raises the high bit of the $4E collision weight.
  // A contact rewinds the drive step. A mushroom that would expire
  // on this tick still affects mass and resumes after the recoil lock.
  const powered=p=>p.mushroom||p.lastBoost&&!p.boost&&!p.spin
  const mass=p=>weight[p.profile]-(empty(p)?8:0)+(powered(p)?32:0)+(p.star?0x8000:0)
  if(small?h===small:mass(h)<mass(l)){h=b;l=a}
  const gap=mass(h)-mass(l)
  const heavy=Math.floor(h.inSpeed/scale+1e-8),light=Math.floor(l.inSpeed/scale+1e-8)
  h.dx=h.inX;h.dy=h.inY;l.dx=l.inX;l.dy=l.inY
  // $81:9805 permits a new lock at one tick left. $81:9C93 keeps
  // both vectors at normal speed and gives slow karts a push.
  if(small&&!lock){
    // $81:9B2A / $81:9E13. Stop the small kart before the drive
    // update. The other kart keeps its vector, with normal recoil.
    l.crush={phase:0,age:0,delay:phase?2:3}
    l.dir=l.heading=l.inDir
    l.lean=-(l.faceOffset||0)
    if(l.lightningSpin)l.shellRate=l.inShellRate||4096
    l.v=l.dx=l.dy=l.rack=l.skid=l.slide=l.push=l.bump=l.boost=l.snesBoost=0
    l.force=l.inForce||0
    l.contactLock=8
  }else if(lock){
    if(Math.max(heavy,light)<192)deflect(h,h.inHeading,0,384)
  }else if(!gap||gap===1&&heavy<light){
    h.dx=l.inX;h.dy=l.inY;l.dx=h.inX;l.dy=h.inY
    const flip=a.mirror?-1:1
    if((h.dx<0)===(l.dx<0)&&(h.dy*flip<0)===(l.dy*flip<0)){
      const v=separateVectors(h.dx,l.dx,h.dy*flip)
      h.dx=v[0];l.dx=v[1];h.dy=v[2]*flip
    }
  }else if(heavy<light){
    if(heavy<256)deflect(l,l.inHeading,0x6000,(light<256?512:light)>>1)
    else deflect(l,h.inHeading,0x1000,heavy>>2)
  }else{
    const side=-(l.x-h.x)*Math.sin(h.inDir)+(l.y-h.y)*Math.cos(h.inDir)
    // cos(π/2) is not exactly zero. A centred star ram deflects right.
    // $81:9C31 takes the lighter CPU kart's horizontal screen
    // coordinate from $2C or $32. With the projection centred it
    // leaves carry clear. Use the same quarter pixels as command 06.
    let left=starClock!=null&&Math.abs(side)<1e-10?false:(side<0)!==!!h.mirror
    if(l.cpuStart&&h.bot==null&&h.n<=2){
      const flip=h.mirror?-1:1,quarter=x=>Math.floor(x*10+1e-8)
      const yaw=h.inDir*flip+Math.PI/2+(h.n===1?192*turnUnit:0)
      const dx=quarter(l.x)-quarter(h.x),dy=quarter(l.y*flip)-quarter(h.y*flip)
      left=Math.round(dx*Math.cos(yaw)+dy*Math.sin(yaw))<0
    }
    // $81:9C1D. A heavier rival uses its own lower-screen column,
    // even when the lighter kart belongs to a player.
    const angle=h.cpuStart?(h.mapLeft?0xe00:-0xe00):(left?-1:1)*(l.bot!=null?0x1800:0xe00)
    deflect(h,h.inHeading,0,heavy-((heavy-light)>>1))
    // $81:9C57 keeps the addition's carry for the radius.
    const facing=Math.round((h.inHeading*(h.mirror?-1:1)+Math.PI/2)/turnUnit)&65535
    const carry=facing+(angle&65535)>65535?1:0
    deflect(l,h.inHeading,angle,heavy+32+carry)
  }
  for(const p of [a,b]){
    if(p.crush)continue
    p.contactLock=8
    if(p.cpuStart){
      p.v=p.inSpeed;p.heading=p.inHeading;p.faceOffset=p.inFace
      p.cpuLock=7
    }
    if(p.bot!=null)continue
    if(powered(p)){p.mushroom=true;p.boost++}
    p.v=p.inSpeed;p.rack=p.inRack;p.lean=-(p.faceOffset||0)
    p.bump=7;p.force=p.inForce||0
    if(p.hopZ||p.rampZ){
      p.pendingRecoil=1
      p.slide=wrap16(Math.round((p.heading-p.dir)/turnUnit))
    }else{
      applyKartRecoil(p,p.inDir)
      // $80:A0F2. With the throttle released, the latched controller
      // word (including the steering bits) becomes the initial slip.
      if((small||h.cpuStart||l.cpuStart)&&p.coastingIn&&!p.kartSpin){
        p.kartSpin=p.pipeSpin=true
        p.slide=p.push=(p.mirror?-1:1)*(p.pipePad||0)
      }
    }
    // The slow steering branch reads the button latched before the
    // impact, even on the first step after a seven-step GP lock.
    if((h.cpuStart||l.cpuStart)&&p.pipePad!=null){
      p.lastSteer=(p.mirror?-1:1)*((p.pipePad&256?1:0)-(p.pipePad&512?1:0))
    }
    if(lock&&p.coinSpin){p.coinSpin=p.coinSpinStart=false;p.skidSpin=p.spin=0}
    if(!lock&&empty(p)&&!p.pendingRecoil){
      // $81:9AF5 sets a spin request alongside the ordinary impulse.
      // A second impact locks displacement without restarting the turn.
      p.coinSpinStart=true
      p.coinSpin=true
      p.skidSpin=p.mirror?-1:1
      p.spin=1
      p.slide=p.push=0
      p.kartSpin=false
      if(p.v<128*scale){p.lockSteer=Math.sign(p.rack);p.rack=0}
    }
    p.dir=p.inDir
    p.heading=p.dir+p.slide*turnUnit
    lockedTurn(p)
  }
  if(starClock!=null&&!lock){
    // A star still deflects both karts. The lighter kart receives the
    // spinning impact after the same eight locked steps as a normal ram.
    l.shellSpin=(starClock&1?1:-1)*(l.mirror?-1:1)
    l.shellRate=4096;l.shellLock=l.bump
    l.spin=1;l.shellLoss=coins
    l.bump=l.push=l.lean=l.skid=l.slideTime=l.boost=0
    l.kartSpin=false
  }
  return !lock
}

// A hop accepts the new displacement immediately, but the scalar speed
// and heading only follow the current vector when the wheels touch down.
function applyKartRecoil(p,dir){
  p.pipePush=p.pipeSpin=false
  p.pendingRecoil=false
  const raw=Math.round(p.v/scale*65536)/65536
  p.v=(recoilSpeed(p.dx,p.dy)+raw%1)*scale
  const bearing=reboundBearing(p.dx,p.dy,p.mirror)
  p.push=p.slide=wrap16(Math.round((bearing-dir)/turnUnit))
  p.skid=p.slideTime=0
  // $80:A0EB and $80:A101 keep -$2000 in the rolling recoil
  // interval but start a skid at +$2000. Mirror the signed test too.
  const slip=p.slide*(p.mirror?-1:1)
  p.kartSpin=slip< -8192||slip>=8192
  // A glancing kart hit while accelerating has the same recovery
  // as a pipe. The engaged engine outlasts the steering lock.
  if(!p.kartSpin&&p.push&&!p.coastingIn)p.pipePush=true
  // $80:A0F2 reads the command already latched when contact began.
  // Lifting before impact replaces the mushroom state ($10) with
  // recoil ($16). The last acceleration survives the first free step
  // when coasting, but pressing gas immediately selects the engine.
  if(p.mushroom&&p.coastingIn){
    p.boost=0;p.mushroom=false;p.coastRecoil=true
  }
  if(p.bump)p.heading=dir+p.slide*turnUnit
}

// Even while the rebound fixes velocity, the steering rack continues
// turning the body. The locked frames keep the incoming rack value.
function lockedTurn(p){
  const turn=p.lockSteer?p.lockSteer*slowTurn(Math.floor(p.v/scale+1e-8)):p.mirror?-(-p.rack>>3):p.rack>>3
  p.dir+=turn*turnUnit
  p.heading+=turn*turnUnit
  p.faceOffset=-(p.lean||0)
}

export function reflectWall(p,vertical,corner=false){
  const x=vertical||corner?-p.dx:p.dx,y=vertical&&!corner?p.dy:-p.dy
  p.dx=x;p.dy=y
  // $80:FB90 reverses X then falls through to the horizontal
  // face. Both inside and outside corners use $56 = 4 or 6.
  if(corner)vertical=false
  p.recoilX=Math.floor(x*(vertical?.5:15/16))
  const ry=y*(vertical?15/16:.5)
  p.recoilY=p.mirror?Math.ceil(ry):Math.floor(ry)
  // $80:F9DF branches to $FA34 at speed $0500 and above.
  if(p.v>=1280*scale){
    p.recoilX=Math.floor(x/4)
    const ry=y/4
    p.recoilY=p.mirror?Math.ceil(ry):Math.floor(ry)
  }
  // At low speed the normal half-rebound would leave the kart wedged.
  // Bowser Castle 1 shows a diagonal one-pixel kick on both axes.
  // $80:F9A7 compares the incoming components, before restitution.
  if(Math.max(Math.abs(x),Math.abs(y))<192){
    p.recoilX=Math.sign(x||1)*256
    p.recoilY=Math.sign(y||(p.mirror?-1:1))*256
  }
}

export function rebound(p,vertical,corner=false){
  p.pipePush=p.pipeSpin=false
  p.repeatImpact=p.impact>=10
  p.bump=p.push=0
  p.kartSpin=p.pendingRecoil=false
  reflectWall(p,vertical,corner)
  // The pending force survives the eight locked ticks, including a second
  // impact before acceleration resumes ($10EE on Bowser Castle 1).
  if(p.v<128*scale){
    p.lockSteer=p.lastSteer
    p.rack=0
  }
  lockedTurn(p)
  p.lockSteer=0
  p.heading=p.dir+(p.slide||0)*turnUnit
  p.coinSpin=p.coinSpinStart=false
  p.impact=1;p.skidSpin=p.skid=p.slideTime=0
}

// $81:F638 reduces both components together to six bits before looking
// up the octant. This matters even for relatively shallow wall hits.
export function mapBearing(dx,dy){
  let x=Math.abs(dx),y=Math.abs(dy)
  while(Math.max(x,y)>63){x>>=1;y>>=1}
  const octant=bearings[Math.min(255,Math.floor(256*Math.min(x,y)/Math.max(x,y)))]||0
  const angle=x>y?64-octant:octant
  return (dy>0?128-angle:angle)*(dx<0?-1:1)*256
}
function reboundBearing(dx,dy,mirror){
  const flip=mirror?-1:1
  return (mapBearing(dx,dy*flip)-16384)*flip*turnUnit
}
// DSP-1 distance command. Normalize the squared vector in powers of four
// and interpolate the two adjacent Q15 roots using the low nine bits.
// A 265/195 recoil gives 328 here, whereas a continuous length gives 329.
const roots=Int16Array.from({length:65},(_,i)=>Math.floor(Math.sqrt(i/64)*32767))
export function recoilSpeed(x,y){
  let square=x*x+y*y
  if(!square)return 0
  let shift=0
  while(square<0x10000000){square*=4;shift++}
  const coeff=Math.floor(square/32768),index=coeff>>9
  if(index>=64)return 32767
  return (roots[index]+((roots[index+1]-roots[index])*(coeff&511)>>9))>>shift
}

const recoilLoss=delta=>[4,8,16,24,36,56,64,85][Math.min(7,Math.abs(delta)>>11)]

const starForce=(speed,gas,brake,fraction)=>fraction+(brake?-32:!gas?-8:speed<768?32:speed<1312?2:-32)

export function recover(p,steer=0,strong=false,gas=true,featherLanding=false,brake=strong){
  const frame=p.impact++
  if(p.feather||featherLanding){
    if(frame===1){p.dx=p.recoilX;p.dy=p.recoilY}
    if(frame<=8)return lockedTurn(p)
    p.impact=0
    return false
  }
  if(frame===1){
    p.snesBoost=0
    p.dx=p.recoilX;p.dy=p.recoilY
    const incoming=Math.round(p.v/scale*65536)/65536
    p.v=scale*(recoilSpeed(p.dx,p.dy)+incoming%1)
    p.heading=reboundBearing(p.dx,p.dy,p.mirror)
    p.slide=wrap16(Math.round((p.heading-p.dir)/turnUnit))
    // $80:A0F2 falls through with the latched controller word on a
    // glancing blow without throttle. Reconstruct brake and turn bits.
    if(p.v<128*scale){
      p.lockSteer=p.lastSteer
      p.rack=0
    }
    p.wallSpin=Math.abs(p.slide)>=8192||!(p.wallPad&32768)
    if(!(p.wallPad&32768)&&Math.abs(p.slide)<8192&&!p.shellSpin){
      const flip=p.mirror?-1:1
      p.slide=flip*(p.wallPad||0)
      p.heading=p.dir+p.slide*turnUnit
    }
  }
  if(p.shellSpin){
    p.shellLock=0
    if(frame<=8||p.shellRate===4096&&frame<=10)return lockedTurn(p)
    p.impact=0
    return false
  }
  if(frame<=8)return lockedTurn(p)
  // $80:AA8D selects ordinary sideslip for a glancing blow. Only a
  // deflection of at least an eighth turn starts the spin deceleration.
  // A glancing impact with a neutral pad latched a zero slip word.
  // Resume normal coasting after the lock, without spin deceleration.
  if(frame===9&&p.wallSpin&&!p.wallPad&&!p.slide){
    p.impact=0
    p.keepImpulse=true
    return false
  }
  if(frame===9&&!p.wallSpin){
    p.pipePush=true
    p.push=p.slide=wrap16(Math.round((p.heading-p.dir)/turnUnit))
    p.impact=0
    if(p.repeatImpact)p.keepImpulse=true
    return false
  }
  const engine=engines[p.profile]||engines[0]
  const flip=p.mirror?-1:1
  const delta=flip*wrap16(Math.round((p.heading-p.dir)*flip/turnUnit))
  // $A8 (slip for the next field) is already one release step ahead
  // of the displayed heading. Starting or releasing gas must not apply
  // that step retroactively to the current field.
  const current=frame===9?delta:p.slide
  const loss=recoilLoss(gas?approach(current,64):current)
  // The collision routine changes only the integer part of the force.
  const fraction=p.force-Math.floor(p.force)
  const speed=Math.max(0,Math.round(p.v/scale*65536)/65536+p.force)
  p.force=fraction-loss
  vector(p,Math.floor(speed))
  steering(p,steer,strong,64,Math.floor(speed),engine.speed,engine)
  p.heading=p.dir+current*turnUnit
  p.slide=gas?approach(current,64):current
  p.v=speed*scale
  // $80:A9CA preserves the impact direction while coasting to a stop.
  if(gas&&speed>=192)p.lean=approach(p.lean,64)
  if(gas?speed<192||Math.abs(current)<64||frame>=26:speed<16){
    p.push=1
    p.impact=0;p.slide=0
    p.force=p.star?starForce(speed,gas,brake,fraction):engine.acceleration[Math.min(15,speed>>6)]/16
  }
}
