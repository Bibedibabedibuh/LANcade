import {engineClasses} from './engine-classes.js'
import {selectors,grip,response,limits,offsets,drag,launch,steeringRows} from './gba-materials.js'
import {engines,losses,traction,bearings} from './rules.js'

// Imported maps: one 8 px tile spans 3.2 world units. The DSP vector has 8 fractional bits.
export const unit=.4/256,turnUnit=2*Math.PI/65536,scale=26/912
// $81:F04D calls $81:EFFF when expanding every acceleration entry.
// This applies after a hit and on the finish tick as well as under gas.
const fastEngines=engines.map(e=>({...e,fastClass:true,acceleration:e.acceleration.map(v=>v*1.5)}))
export function engineFor(profile,cc){
  const table=cc===2?fastEngines:engines
  return table[profile]||table[0]
}
const bound=(v,max)=>Math.max(-max,Math.min(max,v))
const approach=(v,step)=>v-bound(v,step)
const wrap16=v=>v<<16>>16
const slowTurn=speed=>[0,16,32,48,56,60,62,64][speed>>4]

export function clearMotion(p){
  if(p.floorDelay)p.floorDelay=0
  if(p.pitFlip)p.pitFlip=false
  delete p.cpuRamp
  delete p.driftInput
  delete p.driftBend
  if(p.skipV!=null)p.hopZ=0
  delete p.skipV
  delete p.cpuSkip
  p.moleTicks=p.moleShakes=0
  p.holdSpinForce=p.plantHit=p.rampImpact=p.releaseRebound=false
  p.bump=p.contactLock=p.push=p.dx=p.dy=p.force=p.slide=p.lean=p.faceOffset=p.skid=p.slideTime=p.impact=0
  p.snesCharge=p.snesBoost=0;p.snesReady=false
  p.banana=p.bananaWait=p.bananaTicks=p.pendingTrap=p.trapLock=0
  p.bananaRecover=false
  p.trapLanded=false
  p.shellSpin=p.shellWait=p.shellLock=p.shellRate=0
  p.shockPending=p.lightningSpin=false
  delete p.crush;delete p.growthPose
  p.wallDelay=0
  p.embeddedLanding=false
  p.coastPad=null
  p.repeatImpact=p.keepImpulse=p.holdRecoil=false
  p.lastSteer=p.lockSteer=0
  p.coinSpin=p.coinSpinStart=p.landingSpin=false
  p.overrev=false;delete p.revs
  p.mushroom=false;p.pipePush=p.pipeSpin=false;p.kartSpin=p.pendingRecoil=p.coastRecoil=false;p.material=64
  p.skidSpin=p.fishSpin=p.shoreRebound=p.lowRamp=p.rampZ=p.rampV=0
}

// Close a fraction of the remaining gap per step, including the last
// unit. Integer state survives LAN rounding and replay exactly.
export function followDrift(current,target,divisor,rate=Infinity){
  const gap=target-current
  return current+Math.sign(gap)*Math.min(rate,Math.ceil(Math.abs(gap)/divisor))
}

// $80:AA52 through $80:AC35. Slide changes the travel vector and the kart pose
// in opposite directions. Their response to countersteering is independent.
function slide(p,steer,strong,tile,speed,base,gripInput,fastClass){
  if(p.slide==null)p.slide=p.lean=p.slideTime=0
  const gba=p.gbaDriver!=null
  const surface=(gba?selectors:traction.surface)[(tile-64)>>1]??2
  // $80:A408 selects row zero for star traction. $80:AAFA ends an
  // existing skid first, then recoil unwinds slip from the next tick.
  let group=p.star||p.gpAge!=null?0:strong?7:surface
  if(gba){
    if(!strong&&group>0)group=Math.max(0,group+grip[p.gbaDriver])
    if(p.star)group=strong?7:1
  }else if(!strong&&p.profile===3&&group>0)group--
  // Blooper is an optional item. Increase lateral slip without changing
  // the engine, the spin timer or the response to countersteering.
  const inked=p.ink&&!p.star&&p.gpAge==null
  if(inked&&!group)group=1
  const [threshold,spin,cap,increment,release,counter,leanStep,leanLimit]=(gba?response:traction.rows)[group]
  const limit=inked?cap*1.25:cap,step=inked?increment*1.25:increment
  if(p.snesBoost&&!strong)return
  // $80:AADB. Adding the release step to exactly -release sets
  // carry and ends the slide without writing the zero result.
  const slip=p.slide*(p.mirror?-1:1)
  const releaseSlip=slip>=release||slip< -release
  if(!p.skid){
    p.slideTime=0
    // $80:AA63 skips the low-speed gate only on entry at 150 cc.
    const fast=gba?p.gbaTrial:fastClass
    if((fast||speed>=256)&&(speed>=base||speed>=base+threshold&&Math.abs(p.rack)>=768))p.skid=1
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
  // A held drift opens out under countersteer. Approach a smaller slip
  // angle on the original side instead of initiating an opposite skid.
  if(p.drift&&p.driftBend>0&&gripInput){
    const fraction=1-.5*p.driftBend/1024
    const slipTarget=-p.driftDir*Math.round(limit*fraction)
    const leanTarget=-p.driftDir*Math.round(leanLimit*fraction)
    // Lateral momentum follows the rack with a short delay.
    p.slide=followDrift(p.slide,slipTarget,3,Math.abs(slipTarget)<Math.abs(p.slide)?counter:step)
    p.lean=followDrift(p.lean,leanTarget,3,leanStep)
    return
  }
  // $80:AB13. Braking tightens steering but only gas or a fast hop builds slip.
  const target=gripInput?-steer:0
  if(!target){
    // $80:AACE checks the remaining slip before subtracting this tick.
    if(releaseSlip)p.slide=approach(p.slide,release)
    else p.skid=0
    p.lean=approach(p.lean,leanStep)
    // $80:AB94 subtracts the full amount, even across zero.
    const sign=p.mirror?-1:1
    p.slideTime+=(p.slideTime*sign<0?sign:-sign)*(spin+225)
    return
  }
  p.lean+=(target*p.lean<leanLimit?target:-target)*leanStep
  // The SNES tests the sign bit. Zero counts as positive on a right turn.
  const reversing=p.mirror?(target>0)!==(p.slide>0):(target<0)!==(p.slide<0)
  // In live races automatic slip must not cancel the mushroom turn.
  // Keep at least half the rack's angular step (rack / 8) for steering.
  const delta=reversing?counter:step
  const slipStep=p.itemSteering&&p.mushroom&&p.boost&&!p.drift?Math.min(delta,Math.abs(p.rack)>>4):delta
  p.slide=bound(p.slide+target*slipStep,limit)
  // $80:ABA3 / ABAD read $08, the original material table offset
  // saved at $A414 before the driver adjustment. Countersteering
  // therefore reduces the charge even before slip changes sign.
  if(!p.drift)p.slideTime=wrap16(p.slideTime+target*(reversing?-(strong?0:surface*16):spin))
  // A held drift must reach the third charge tier before a spin can interrupt it.
  const charge=p.mirror?p.slideTime:-p.slideTime
  // $80:ABA3 / ABAD return before the spin test when countersteering.
  if(!p.drift&&!reversing&&(target*(p.mirror?-1:1)>0?charge< -0x7a00:charge>=0x7a00)){
    p.skidSpin=target
    p.spin=1
    p.skid=p.slideTime=0
  }
}

function steering(p,steer,strong,tile,speed,base,engine,accelerating=false,gripInput=true){
  let rack=p.rack||0
  if(speed<128&&!(p.hopping&&p.air<18)&&p.skipV==null){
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
    // $80:A91E exits on borrow, $A946 on carry. A negative turn
    // reaching exactly zero needs one more step before the borrow.
    const negative=p.skidSpin*(p.mirror?-1:1)<0
    const crossed=negative?before<=0&&p.lean*p.skidSpin>0:before<0&&p.lean*p.skidSpin>=0
    if(crossed&&speed<384){
      // A coinless hit can have requested a second recoil program.
      // Its engine lock has expired by the end of the spin.
      if(p.coinSpin)p.pipeSpin=false
      p.coinSpin=false
      p.skidSpin=p.spin=0
      p.push=p.slide||1
    }else p.spin=1
  }else if(p.push){
    // $80:AAD7 exits on carry. A negative angle of exactly -160
    // therefore keeps its last value for the ordinary grip update.
    if(Math.abs(p.slide)<160||p.slide===(p.mirror?160:-160))p.push=0
    else{
      p.slide=approach(p.slide,160)
      if(!p.slide)p.push=0
    }
    p.lean=approach(p.lean,224)
  // State $16 already controls slip. The rack can turn, but a new
  // skid cannot begin until recoil and its $1C recovery have ended.
  }else if(!p.kartSpin&&!p.impact&&!p.banana&&!p.fishSpin)slide(p,steer,strong,tile,speed,base,gripInput,engine.fastClass)
  const rackRows=steeringRows[p.gbaDriver]??engine.steering
  const [lock,counter,step,centre]=rackRows[strong?2:p.gbaDriver!=null&&p.star?1:0]
  // A banana releases the rack with the contact timer. A stationary
  // shell keeps the lock through touchdown even as slip changes.
  if(p.pendingTrap&&p.rampZ&&(p.pendingTrap!==2||p.contactLock))p.rack=rack
  else if(p.drift&&p.driftBend>0&&!p.impact&&!p.push&&!p.spin){
    // Steering and slip follow the same curve. Keep the driver's original
    // steering lock, with 62.5% at neutral and 25% at full countersteer.
    const target=p.driftDir*Math.round(lock*(1-.75*p.driftBend/1024))
    p.rack=rack+bound(target-rack,Math.abs(target)<Math.abs(rack)?counter*2:step)
  }else if(!steer)p.rack=approach(rack,centre)
  else if(rack*steer<0)p.rack=rack+steer*counter
  else p.rack=steer*rack>=lock?steer*lock:rack+steer*step
  if(accelerating&&!p.coinSpin&&!p.skidSpin&&speed>768){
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

// Rivals keep steering and updating their motor over terrain jumps.
// Full ramps change the horizontal speed before this tick's thrust.
// The small dirt bumps and water skips preserve horizontal speed.
export function rivalRamp(p,tile,theme){
  if(p.cpuRamp!=null){
    p.cpuRamp-=26
    p.rampZ+=p.cpuRamp
    // A height of exactly zero still holds the airborne lock.
    if(p.rampZ<0){
      p.rampZ=0
      if(tile===34){
        const raw=Math.round(p.v/scale*65536)/65536
        const speed=Math.floor(raw)
        delete p.cpuSkip
        if(speed>=512){
          p.v=(skipSpeed(speed)+raw%1)*scale
          p.cpuRamp=skipVertical(speed)
          return
        }
        p.cpuWater=1
        p.v=p.force=0
      }
      delete p.cpuRamp
      delete p.cpuSkip
    }
    return
  }
  const raw=Math.round(p.v/scale*65536)/65536
  const speed=Math.floor(raw)
  if(tile===16){
    const radius=rampRadius(speed,theme)
    p.v=(rampHorizontal(radius)+raw%1)*scale
    p.rampZ=640
    p.cpuRamp=radius*sine[14]>>15
  }else if(tile===30&&speed>=256){
    p.cpuSkip=true
    p.rampZ=1
    p.cpuRamp=128
  }else if(tile===18||tile===28||tile===34){
    p.rampZ=0
    // The higher water hop also keeps the scheduled engine updates.
    if(tile===34){
      p.cpuSkip=true
      if(speed<256)p.v=(256+raw%1)*scale
    }
    p.cpuRamp=tile===34?256:speed*sine[13]>>15
  }
}
// $80:B79E splits the speed at DSP-1 angle $0E00. The horizontal
// component retains its fractional byte. The takeoff vector is already set.
const rampRadius=(speed,theme)=>Math.max(736,Math.min(theme===6?1024:32767,Math.floor(speed)))
const rampHorizontal=radius=>radius*sine[78]>>15
const circuitRadius=(speed,theme)=>Math.max(736,Math.min(theme===6?928:32767,Math.floor(speed)))
export function rampMotion(p,theme,low=false){
  if(!p.rampZ&&!p.lowRamp){
    const raw=Math.round(p.v/scale*65536)/65536
    // $80:B79E caps the castle tileset at $0400 before applying the
    // shared minimum $02E0. Ordinary-speed jumps keep their entry speed.
    const gba=p.gbaDriver!=null
    const radius=gba?circuitRadius(raw,theme):rampRadius(raw,theme)
    // $80:B666 keeps the horizontal speed and uses DSP angle $0D00
    // for the small bumps on dirt. Only the full ramp enforces a minimum.
    p.lowRamp=low
    if(gba){
      const [up,forward]=launch[low?52:56],speed=low?Math.floor(raw):radius
      p.v=((speed*forward>>15)+raw%1)*scale
      p.rampV=speed*up>>15
    }else{
      if(!low)p.v=(rampHorizontal(radius)+raw%1)*scale
      p.rampV=low?Math.floor(raw)*sine[13]>>15:radius*sine[14]>>15
    }
    // In flight the integer part of the force is cleared, not its fraction.
    p.rampForce=p.force-Math.floor(p.force)
    p.rampZ=low?0:640
    let z=p.rampZ,v=p.rampV
    p.air=0
    do{p.air++;v-=26;z+=v}while(z>=0)
    p.launch=p.air
  }else{
    p.rampV-=26
    p.rampZ+=p.rampV
    if(p.rampZ<0){
      // The next grounded step resolves a pending contact against
      // its newly computed vector, even if the lock just expired.
      if(p.pendingRecoil===1)p.pendingRecoil=2
      if(p.pendingTrap)p.trapLanded=true
      // Landing on dirt uses the ordinary spin loss for one step
      // before the shell's stronger deceleration resumes.
      if(p.shellSpin&&p.lowRamp)p.force=-16+(p.force-Math.floor(p.force))
      p.lowRamp=false
      p.air=p.launch=p.rampZ=p.rampV=0
      return
    }
  }
  // Shell recovery holds the pending acceleration through takeoff.
  // Its last locked field still precedes the first airborne speed update.
  if(p.rampForce!=null&&!p.inShellWait)p.force=p.rampForce
}

const slipThreshold=(engine,cc)=>engine.speed+engineClasses[cc].offset-engineClasses[cc].slip
const skipRadius=speed=>speed-(speed<1024?160:704)
const skipSpeed=speed=>Math.floor(skipRadius(speed)*32138/32768)
// DSP-1 sine table at $0800. Rounding the coefficient up changes the
// launch by one unit at radii 487 and 528, before gravity accumulates.
const skipVertical=speed=>Math.floor(skipRadius(speed)*6392/32768)

// Koopa Beach: each contact at or above $0200 can start another skip.
// Keep the incoming displacement until the following frame.
export function enterWater(p,gas,dir=p.dir,lastSteer=0,steer=0,strong=false){
  const raw=Math.round(p.v/scale*65536)/65536
  const speed=Math.floor(raw)
  p.banana=p.bananaWait=p.bananaTicks=p.pendingTrap=p.trapLock=0
  p.bananaRecover=false
  p.trapLanded=false
  p.shellSpin=p.shellWait=p.shellLock=0
  p.coinSpin=p.coinSpinStart=false
  p.lockSteer=0
  p.mushroom=false
  // A wall lock survives crossing the bank during the rebound.
  const locked=p.impact>1&&p.impact<=9
  if(locked){
    p.waterBump=10-p.impact
    p.swimSteer=lastSteer
  }
  p.skidSpin=p.skid=p.slideTime=p.boost=p.impact=p.bump=0
  p.waterZ=0
  if(p.fishSpin)p.spin=p.fishSpin=0
  if(speed>=512){
    // $80:B606 and DSP-1 command 04, angle $0800.
    if(p.gbaDriver!=null){
      const radius=speed-(raw>1024?704:160)
      p.v=((radius*launch[32][1]>>15)+raw%1)*scale
      p.waterV=radius*launch[32][0]>>15
    }else{
      p.v=(skipSpeed(speed)+raw%1)*scale
      p.waterV=skipVertical(speed)
    }
    p.water=-1
    if(!locked)p.force=(p.force??0)-Math.floor(p.force??0)
  }else{
    p.dir=dir
    swim(p,gas)
    // Below skipping speed the kart submerges immediately, but the
    // remaining wall steps still carry the reflected displacement.
    if(locked){
      p.force=0
    }
    swimTurn(p,locked?0:steer,lastSteer,strong)
  }
}
function swim(p,gas){
  p.water=1
  p.v=p.waterZ=p.waterV=0
  p.slide=p.rack=p.push=p.lean=p.faceOffset=0
  p.force=gas?1:-1
}
function swimTurn(p,steer,lastSteer,strong){
  p.dir+=lastSteer*128*turnUnit
  p.heading=p.dir
  const [lock,counter,step,centre]=(engines[p.profile]||engines[0]).steering[strong?2:0]
  if(!steer)p.rack=approach(p.rack,centre)
  else if(p.rack*steer<0)p.rack+=steer*counter
  else p.rack=steer*p.rack>=lock?steer*lock:p.rack+steer*step
}
export function waterMotion(p,steer,gas,shore,lastSteer,strong=false,cc=1,hop=false){
  // A kart hit on the way out of the water owns the horizontal motion
  // through landing. Count its lock down while the vertical arc continues.
  if(p.waterExit&&p.bump>0){
    p.bump--
    p.waterV-=26;p.waterZ+=p.waterV
    if(p.waterZ<0){
      p.waterV=p.waterZ=p.waterExit=0
      if(!shore)swim(p,gas)
    }
    return lockedTurn(p)
  }
  const engine=engineFor(p.profile,cc)
  const raw=Math.max(0,Math.round(p.v/scale*65536)/65536+p.force)
  const speed=Math.floor(raw)
  // A wall lock carried from land releases before the final skip
  // displacement. Consume its stored thrust once, keeping the fraction.
  if(p.water<0&&p.waterBump===1&&!p.skipWall){
    p.waterBump=0
    p.push=p.slide||1
    p.force-=Math.floor(p.force)
  }
  if(p.water<0&&!p.waterBump)p.v=raw*scale
  // On a descending skip the wall reflects the incoming vector before
  // steering. Vertical motion continues even during the recoil lock.
  if(p.waterBump&&p.water<0){
    if(p.waterBump===9){p.dx=p.recoilX;p.dy=p.recoilY}
    p.waterBump--
    p.waterV-=26;p.waterZ+=p.waterV
    if(p.waterZ<0&&p.waterBump!==9&&shore){
      // The reflected skip lands on dry ground. Continue the wall
      // countdown there and resolve the bearing on the next step.
      p.impact=10-p.waterBump
      p.rampImpact=true;p.push=0
      p.water=p.waterZ=p.waterV=p.waterBump=0
      p.skipWall=false
      lockedTurn(p)
      p.heading=p.dir+p.slide*turnUnit
    }else if(p.waterZ<0&&p.waterBump!==9){
      swim(p,gas)
      // Submerging consumes the skip's wall response. A later exit must
      // not reinterpret the swimming velocity as another collision.
      p.force=0;p.releaseRebound=false
      if(p.skipWall)p.waterRebound=true
      if(!p.skipWall&&p.waterBump===1)p.swimSteer=p.lastSteer||0
      swimTurn(p,0,p.skipWall?lastSteer:p.swimSteer||0,strong)
    }else{
      lockedTurn(p)
      p.heading=p.dir+p.slide*turnUnit
    }
    return
  }
  // The wall impulse keeps moving a submerged kart for eight ticks, even
  // when the tail of the impulse carries it over the bank.
  if(p.waterBump){
    if(p.waterBump===9){
      p.dx=p.recoilX;p.dy=p.recoilY
    }
    if(!--p.waterBump&&p.waterExit){
      p.v=speed*scale;p.force=0
    }
    if(p.waterBump&&p.waterExit){
      p.waterV-=26;p.waterZ+=p.waterV
      return lockedTurn(p)
    }
    if(p.waterBump&&p.water>0){
      if(shore&&p.waterRebound){
        // The bank switches from swim steering to the retained rack
        // immediately, even when the wall still owns the displacement.
        p.water=0;p.waterExit=1;p.waterV=255;p.waterZ=0
        p.shoreRebound=p.releaseRebound=true
        p.v=12*scale
        return lockedTurn(p)
      }
      if(p.skipWall)swimTurn(p,0,lastSteer,strong)
      else p.heading=p.dir+=(p.swimSteer||0)*128*turnUnit
      p.water++
      return
    }
  }
  if(!p.waterBump){p.skipWall=false;vector(p,speed)}
  if(p.water<0||p.waterExit){
    p.waterV-=26
    p.waterZ+=p.waterV
    if(p.waterZ<0){
      if(p.water<0&&!shore&&speed>=512){
        const skid=p.skid
        enterWater(p,gas)
        p.skid=skid
        const nextSpeed=Math.floor(p.v/scale+1e-8)
        steering(p,steer,strong,p.material??64,nextSpeed,slipThreshold(engine,cc),engine,false,gas||hop&&nextSpeed>=448)
        return
      }
      p.waterV=p.waterZ=p.rack=0
      if(p.waterExit&&shore){
        p.waterExit=0
        p.force=gas?engine.acceleration[0]/16:-losses.coast[0]
        steering(p,steer,strong,64,speed,engine.speed,engine)
        return
      }
      p.waterExit=0
      swim(p,gas)
    }
  }else if(shore&&p.water>=(p.gbaDriver!=null?25:20)){
    if(p.waterRebound)p.shoreRebound=p.releaseRebound=true
    p.water=0;p.waterExit=1;p.waterV=255;p.waterZ=0
    if(p.gbaDriver!=null){
      p.waterV=speed*launch[248][0]>>15
      p.v=(speed*launch[248][1]>>15)*scale
    }else p.v=12*scale
    p.force=0
  }else{
    p.water++
    p.v=speed*scale
    p.force=gas&&speed<124?1:-1
  }
  if(p.water>0){
    // The swim turn uses the previous steering command. The new input
    // updates the rack now, even when it reverses the direction of travel.
    swimTurn(p,steer,lastSteer,strong)
  }else steering(p,steer,strong,p.water<0?p.material??64:64,Math.max(128,speed),
    p.water<0?slipThreshold(engine,cc):engine.speed,engine,false,gas||hop&&speed>=448)
}

// The next displacement uses the previous velocity. Accelerating and rotating
// before moving instead shifts a whole turn by one or two console frames.
export function integrate(p,cc,steer,gas,brake,hop,tile,bump=false,theme,waterLanding=false,landingGrip,hopIntoWater=false){
  if(p.trapLock){
    p.trapLock--
    if(p.shellSpin)p.rack=0
    lockedTurn(p)
    return
  }
  // $80:C546 only consumes the growth request on the rear sprite
  // and at full size. The camera loses its bias after a shell spin.
  if(p.bananaRecover&&!p.mini&&Math.abs(wrap16(p.faceOffset*(p.mirror?-1:1)-(p.cameraBias??192)))<2048){
    p.bananaRecover=false
    p.bananaWait=28
  }
  if(p.bananaWait&&!p.bump){
    p.bananaWait--
    // A coinless collision holds the incoming rack through recovery.
    // The chassis keeps turning even though the impulse is locked.
    if(p.coinSpin)lockedTurn(p)
    else p.rack=0
    p.faceOffset=-p.lean
    return
  }
  if(p.shellLock){p.shellLock--;return lockedTurn(p)}
  if(p.shellWait&&!p.bump){
    p.shellWait--
    const speed=Math.floor(p.v/scale+1e-8)
    // Only the vector is held. The latched rack still turns the kart.
    if(speed<128){
      p.dir+=(p.lastSteer||0)*slowTurn(speed)*turnUnit
      p.rack=0
    }else lockedTurn(p)
    p.lastSteer=steer
    // Preserve a second kart impact during the recovery delay.
    p.heading=p.dir+(p.slide||0)*turnUnit
    p.faceOffset=p.lightningSpin?-p.lean:0
    return
  }
  const landedHit=p.plantHit&&!p.rampZ&&!p.lowRamp&&!p.hopping
  if(landedHit){
    p.plantHit=false;p.fishSpin=p.mirror?1:-1;p.spin=56+(p.bump||0)
    p.slide=0
    if(p.bump)startDeflection(p)
  }
  if(p.fishSpin){
    if(p.bump){p.bump--;lockedTurn(p);p.heading=p.dir;return}
    const speed=Math.max(0,Math.round(p.v/scale*65536)/65536+p.force)
    p.v=speed*scale
    vector(p,Math.floor(speed))
    if(landedHit)startDeflection(p)
    const engine=engineFor(p.profile,cc)
    const lean=p.lean||0
    steering(p,steer,hop||brake,64,speed,engine.speed,engine)
    p.faceOffset=-lean
    p.lean=wrap16(lean-p.fishSpin*1152)
    // $80:A91E leaves on borrow, $80:A946 on carry. A subtract
    // ending exactly at zero needs another step to borrow.
    const subtract=p.fishSpin*(p.mirror?-1:1)>0
    const crossed=subtract?lean*p.fishSpin>=0&&p.lean*p.fishSpin<0:lean*p.fishSpin>0&&p.lean*p.fishSpin<=0
    if(!p.spin||speed<384&&crossed){
      p.spin=0
      p.force=engine.acceleration[0]/16
      p.fishSpin=0;p.push=1
    }else if(!p.holdSpinForce)p.force=p.force-Math.floor(p.force)-16
    p.holdSpinForce=false
    return
  }
  // The landing frame still uses airborne traction. On the next tick
  // a locked kart keeps its vector, an unlocked kart computes a new one.
  // A seam or shallow-water skip has its own vertical motion. Keep the
  // contact vector locked until touchdown, then resolve against the new yaw.
  const landing=p.pendingRecoil&&!p.hopping&&!p.rampZ&&p.skipV==null
  const settle=landing&&p.pendingRecoil===2
  const landingSpin=settle&&p.landingSpin
  if(settle&&p.bump){
    const coastPad=p.coastPad
    applyKartRecoil(p,p.dir)
    if(p.v<128*scale){p.lockSteer=p.lastSteer;p.rack=0}
    if(coastPad!=null&&(p.dx||p.dy)&&!p.kartSpin){
      p.kartSpin=p.pipeSpin=true
      p.slide=p.push=(p.mirror?-1:1)*coastPad
    }
    if(landingSpin)beginCoinSpin(p,true)
  }else if(landing)p.pendingRecoil=2
  if(p.bump>0){
    if(p.coinSpin)p.spin=1
    p.bump--
    lockedTurn(p)
    p.heading=p.dir+p.slide*turnUnit
    return
  }
  // $10DA and $10FE count moving frames and fresh steering presses.
  // Effect.asm drops an attached mole when invincibility begins.
  if(p.moleTicks&&p.star)p.moleTicks=p.moleShakes=0
  if(p.moleTicks){
    if(steer&&steer!==p.lastSteer)p.moleShakes++
    // GP resets the shake window after 61 moving fields. The mole
    // remains attached until five steering edges occur in one window.
    if(++p.moleTicks>61){
      p.moleTicks=p.moleGP?1:0
      p.moleShakes=0
    }else if(p.moleShakes>=5)p.moleTicks=p.moleShakes=0
  }
  const engine=engineFor(p.profile,cc)
  const base=engine.speed+engineClasses[cc].offset
  // $80:AA54 adds $0120 to the comparison speed only at 150 cc.
  // The actual engine ceiling and the release threshold are unchanged.
  // 8038E34 uses the early slip threshold in Time Trial only.
  const skidBase=p.gbaDriver!=null?base-(p.gbaTrial?288:0):slipThreshold(engine,cc)
  const old=Math.round(p.v/scale*65536)/65536
  const pending=p.force||0
  const raw=Math.max(0,old+pending)
  let speed=Math.floor(raw)
  p.v=raw*scale
  vector(p,Math.min(32767,speed))
  // A contact in flight leaves the bearing pending through touchdown.
  if(p.releaseRebound&&!p.skipLanding){
    if(p.releaseRebound===2){
      applyKartRecoil(p,p.dir)
      // The next skip can start on the wall's release field. Without
      // throttle, a glancing blow retains the controller word as slip.
      if(!p.kartSpin&&p.wallPad!=null&&!(p.wallPad&32768)){
        p.kartSpin=p.pipeSpin=true
        p.slide=p.push=(p.mirror?-1:1)*(p.wallPad|(hop?16:0))
      }
      speed=Math.floor(p.v/scale+1e-8)
    }
    else{
      if(p.moleTicks&&p.skipV!=null)p.v=(recoilSpeed(p.dx,p.dy)+raw%1)*scale
      p.slide=wrap16(Math.round((reboundBearing(p.dx,p.dy,p.mirror)-p.dir)/turnUnit))
      p.push=1
    }
    p.releaseRebound=false
  }
  if(p.feather){
    // $80:B6D1 rotates the body independently of the heading. The carry
    // of the signed step ends the turn one frame earlier in one direction.
    p.force=pending-Math.floor(pending)
    if(p.balloonFlight){
      // Deluxe $101F. The initial rise and the final descent retain
      // steering. At altitude the heading locks and excess speed decays.
      const age=175-p.feather
      const locked=age>=17&&age<160
      if(locked){
        if(age===17)p.dir+=(p.mirror?-(-p.rack>>3):p.rack>>3)*turnUnit
        p.turn=p.rack=0;p.heading=p.dir;p.faceOffset=0
        if(speed>410)p.force-=8
      }else steering(p,steer,false,64,speed,skidBase,engine,false,false)
      return
    }
    const spin=p.featherSpin
    steering(p,steer,hop||brake,64,spin!=null?Math.max(speed,128):speed,skidBase,engine)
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
      // The airborne trap kept the incoming displacement. On landing
      // the spin starts along its quantized DSP bearing.
      if(p.shellSpin&&(p.dx||p.dy))p.slide=wrap16(Math.round((reboundBearing(p.dx,p.dy,p.mirror)-p.dir)/turnUnit))
    }else p.trapLanded=true
  }
  if(p.banana)return turnBanana(p,speed,steer,hop||brake,engine)
  if(p.shellSpin)return turnShell(p,speed,steer,gas&&!brake,engine)
  if(settle){
    applyKartRecoil(p,p.dir)
    if(landingSpin)beginCoinSpin(p,true)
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
  const jumpStart=p.hopping&&p.air===17
  const jumpSurface=p.material??64
  if(p.hopping&&p.air<17||landing&&!settle)tile=jumpSurface
  else if(tile>=64&&tile<96)p.material=tile
  else if(tile===20||tile===22||tile===24||tile===26||tile===30)tile=p.material??64
  // $80:B53D. After the DSP vector, before the engine table, subtract
  // $40 above the takeoff surface's threshold. Keep fractional speed.
  if(jumpStart&&jumpSurface>=84&&jumpSurface<=94&&speed>=[592,288,496,560,576,656][(jumpSurface-84)>>1]){
    speed-=64
    p.v=(raw-64)*scale
  }
  if(p.pipePush&&(!p.push||Math.abs(p.slide)<=160||p.kartSpin||p.spin))p.pipePush=false
  const powered=p.boost||p.turbo
  // $80:AAFA switches to grip recovery before the engine runs, also
  // when braking through $0100 on a surface that still allows slip.
  const leavingSkid=p.skid&&(speed<256||!p.ink&&!hop&&!brake&&traction.surface[(tile-64)>>1]===0)
  const dirt=!leavingSkid&&(!p.push||Math.abs(p.slide)<=160)&&tile>=84&&tile<=94&&!p.boost&&!p.star
  const gba=p.gbaDriver!=null
  // 803C1BC. The custom 200cc class keeps the highest original terrain
  // adjustment. Surface thresholds never increase the kart's own ceiling.
  const top=p.coinBoostLimit?base*(1+.006*Math.min(p.coinBoostLimit,p.coins)):base+Math.min(10,p.coins)*8
  const limit=!dirt?top:gba?Math.min(top,limits[p.gbaDriver][(tile-84)>>1]*16+offsets[Math.min(2,cc)]):
    engine.terrain[(tile-84)>>1]*16+engineClasses[cc].terrain
  const pulse=!powered&&!dirt&&!p.star&&!p.mini&&!p.spin&&!p.impact&&!p.bump&&gas&&!brake?(p.coinPulse||0)/12:0
  const cap=base*.015*pulse+limit*(p.mega?1.16:p.cloud?1.12:1)*(p.mini&&!p.lightning&&!p.rivalMini ? .62 : 1)*(p.turbo&&!p.boost?1.1:1)+(p.boost?420:0)
  // $80:A74A masks the high byte to three bits. A final panel
  // impulse can carry speed past $07ff before the throttle is released.
  const band=(speed>>8)&7
  const fraction=(p.force||0)-Math.floor(p.force||0)
  const recoveringGrip=p.push&&Math.abs(p.slide)>160
  let accelerating=false
  const takeoff=(tile===16||tile===34&&speed>=512)&&!p.air&&(p.bot==null||p.padBot)
  if(takeoff||bump&&!p.air&&!p.launch&&!p.lowRamp&&!p.rampZ&&(p.bot==null||p.padBot)){
    // Ramp takeoff precedes the engine cap and rack reduction.
    p.force=fraction
  }else if(p.gpAge!=null&&(p.skid||recoveringGrip)){
    // $80:AAFA changes the skid to $1C before $80:A752. In this
    // state even the automatic brake command uses the engine table.
    accelerating=true
    p.force=engine.acceleration[Math.min(15,speed>>6)]/16
  }else if(p.mushroom){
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
  }else if(p.spin||!p.pipePush&&!leavingSkid&&!recoveringGrip&&(brake||!gas&&!powered)){
    const table=p.spin?losses.brake:brake?losses.combined:losses.coast
    p.force=-table[band]+fraction
  }else if((p.moleTicks&&!recoveringGrip&&speed>=512||(p.lightning||p.rivalMini&&p.mini)&&speed>=672)&&!powered&&!dirt){
    // $80:A767 branches at $02A0. The subtraction at $A719 still
    // uses the ordinary speed limit, so underflow selects band seven.
    p.force=fraction-losses.overspeed[speed<limit?7:Math.min(7,(speed-limit)>>6)]
  // $80:A752 branches directly into engine acceleration while
  // unwinding a glancing blow or regaining grip after a surface change.
  }else if(!p.pipePush&&!recoveringGrip&&!leavingSkid&&(speed>cap||speed===cap&&!dirt)){
    p.force=fraction-(dirt?(gba?-drag[band]:losses.brake[band]):losses.overspeed[Math.min(7,(speed-cap)>>6)])
  }else if(powered)p.force=Math.min((p.boost?50:20),cap-raw)
  else{
    accelerating=true
    p.force=p.overrev ? .75 : engine.acceleration[Math.min(15,speed>>6)]/16*engineClasses[cc].throttle
    if(pulse&&!p.overrev)p.force+=Math.min(2*pulse,Math.max(0,cap-raw-p.force))
  }
  if(p.holdRecoil){
    p.holdRecoil=false
    p.force=pending
    accelerating=false
  }
  if(p.coastRecoil){
    p.coastRecoil=false
    if(!gas&&!brake)p.force=pending
  }
  if(p.kartSpin){
    const incoming=p.slide,delta=approach(incoming,64)
    const lean=p.lean||0
    steering(p,steer,hop||brake,tile,speed,skidBase,engine)
    // $80:A9CA returns before relaxing either angle when coasting.
    // Even at zero slip $A588 selects one step of recoil recovery.
    p.lean=speed<192||p.pipeSpin&&!gas?lean:approach(lean,64)
    if(p.pipeSpin&&!incoming){
      p.push=1
      if(!gas)p.force=pending
      p.kartSpin=false
    }else if(!gas&&(p.pipeSpin?speed>=16:speed>0&&speed<192)){
      p.slide=incoming
      p.force=fraction-recoilLoss(incoming)
    }else if(p.pipeSpin&&gas&&speed>=192&&incoming===(p.mirror?-64:64)){
      // $80:A9FE writes exactly zero without borrowing. $80:A588
      // releases the spin this step, leaving the last recoil force.
      // From the next step the engine also scales steering at speed.
      p.kartSpin=false
      p.slide=0;p.push=1
      p.force=fraction-recoilLoss(0)
    }else if(speed<192||(p.pipeSpin?Math.abs(incoming)<64||incoming===(p.mirror?64:-64):Math.abs(delta)<128)){
      if(!gas)p.force=engine.acceleration[Math.min(15,speed>>6)]/16
      p.kartSpin=false
      p.slide=0;p.push=1
    }else{
      p.slide=delta
      p.force=fraction-recoilLoss(delta)
    }
    if(!p.kartSpin){
      p.pipeSpin=false
      // Releasing kart recoil can restart the motor while the kart
      // is still travelling over the next dirt bump.
      if(p.lowRamp)p.rampForce=null
    }
    return
  }
  const spinning=p.skidSpin,coinSpin=p.coinSpin,pushing=p.push
  const slipping=p.skid
  const scaleRack=accelerating&&!waterLanding&&(!p.air||!p.rampZ&&!p.lowRamp)&&(!bump||p.lowRamp)
  // The DSP splits velocity before skid entry, after the takeoff vector.
  const waterSpeed=gba&&raw===1024?(speed-160)*launch[32][1]>>15:skipSpeed(speed)
  const turnSpeed=!takeoff?speed:tile===34?waterSpeed:gba?
    circuitRadius(speed,theme)*launch[56][1]>>15:rampHorizontal(rampRadius(speed,theme))
  // Water applies its speed loss before the drift input threshold.
  const gripSpeed=hopIntoWater&&speed>=512?waterSpeed:speed
  steering(p,p.spin&&!spinning?0:steer,hop||brake,landingGrip??(takeoff?p.material??64:tile),takeoff?Math.max(128,turnSpeed):speed,skidBase,engine,scaleRack,gas||hop&&gripSpeed>=448)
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
  p.shellLoss=true;p.contactLock=3
  const side=(clock&1?1:-1)*(p.mirror?-1:1)
  if(airborne){
    p.pendingTrap=banana?2:side
    p.slide=p.inSlide||0
    p.lean=p.inLean||0
    p.skid=p.inSkid
  }else{
    activateTrap(p,banana?2:side)
    // A shell on the ramp landing preserves the incoming rack for
    // this step only. The next locked step sees the stopped kart.
    if(banana?p.v<128*scale:!p.rampIn)p.rack=0
  }
  lockedTurn(p)
  p.heading=p.dir+p.slide*turnUnit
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
  // $80:A969 calls the short negative turn at $A91E. The positive
  // branch at $A994 still calls the long turn at $A9AF.
  const short=stopping&&p.banana*(p.mirror?-1:1)<0
  p.lean=wrap16(p.lean+(short?1152:2560)*p.banana)
  if(p.bananaTicks)p.bananaTicks--
  if(!stopping)return
  // $80:A992 clears the integer word, leaving the low word for one tick.
  p.v=(Math.round(p.v/scale*65536)/65536%1)*scale
  if(before<0&&p.lean*p.banana>=0){
    p.banana=p.spin=0
    p.bananaRecover=!short
    p.force=engine.acceleration[0]/16
    p.push=1
  }
}

// $81:9ACE and $80:B709. Receive the incoming displacement before
// the projectile moves. The kart retains its own speed fraction.
export function shellImpact(p,dx,dy,clock){
  const fraction=Math.round(p.inSpeed/scale*65536)/65536%1
  clearMotion(p)
  // The hit replaces the slip angle, but the body keeps its incoming
  // lean throughout the lock and starts spinning from that angle.
  p.lean=p.inLean||0
  p.faceOffset=-p.lean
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
  // The slow-turn latch belongs to the contact lock. Acceleration can
  // already have taken speed beyond the last slow-turn bin on release.
  p.lockSteer=0
  p.pipeSpin=false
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
  // $80:B73B clears the spin before the engine runs. A kart ram
  // during the spin can leave enough speed to start in a higher band.
  p.force=gas?engine.acceleration[Math.min(15,speed>>6)]/16:
    -losses.coast[Math.min(7,speed>>8)]+(p.force-Math.floor(p.force))
  p.rack=steer*engine.steering[p.gpAge!=null?2:0][2]
  if(p.gpAge!=null)return
  if(p.lightningSpin){
    p.lightningSpin=false
    if(!p.mini)p.lightning=true
  }else if(!p.mini){
    // A kart still shrunk by a rival accelerates on the next step.
    p.shellWait=28
  }
}

// $81:9E8C. The eight displacements at 45 degrees precede the spin.
// A spin-class impact or a coasting driver enters $10AC = 22,
// which holds the incoming force for one additional engine update.
function startDeflection(p){
  const slip=wrap16(Math.round((reboundBearing(p.dx,p.dy,p.mirror)-p.dir)/turnUnit))*(p.mirror?-1:1)
  p.holdSpinForce=p.coastingIn||slip< -8192||slip>=8192
  p.v=(recoilSpeed(p.dx,p.dy)+Math.round(p.v/scale*65536)/65536%1)*scale
}
export function moleContact(p,gp=false){
  if(p.moleTicks||p.bump||p.spin||p.impact||p.water||p.feather||p.rampZ>=1024||p.hopZ>=1024)return
  p.v=p.inSpeed;p.force=p.inForce||0;p.rack=p.inRack
  p.lean=-(p.inFace||0);p.dir=p.inDir;p.heading=p.inHeading
  p.bump=7;p.contactLock=8;p.dx=p.dy=0
  p.releaseRebound=true;p.moleTicks=1;p.moleShakes=0;p.moleGP=gp
  // GP contact cancels takeoff, but a skip already in flight keeps
  // its vertical motion, speed, rack and slip through the contact lock.
  if(gp&&(p.skipV==null||p.skipV===128)){
    p.skid=p.inSkid||0
    delete p.skipV
    p.hopZ=p.rack=p.slide=0
    p.v=(Math.round(p.inSpeed/scale*65536)/65536%1)*scale
    p.lean=p.inLean??0;p.heading=p.dir
    p.releaseRebound=false
  }else if(gp){
    p.slide=p.inSlide||0
    p.lean=p.inLean||0
  }
  lockedTurn(p)
}

export function plantContact(p){
  if(p.spin||p.water||p.waterExit||p.impact||p.bump||p.plantHit||p.hopZ>=1024||p.rampZ>=1024||p.feather)return
  const speed=Math.floor(p.inSpeed/scale+1e-8)
  deflect(p,p.inHeading,-8192,Math.max(384,speed))
  p.rack=p.inRack||0;p.force=p.inForce||0;p.v=p.inSpeed
  p.dir=p.inDir
  p.bump=7
  if(p.rampZ||p.lowRamp||p.hopping){
    p.plantHit=true
    p.heading=p.inHeading
  }else{
    startDeflection(p)
    p.lean=p.inLean||0
    p.skidSpin=p.skid=p.slide=p.slideTime=p.push=0
    p.heading=p.dir
    // Continue winding the existing lean through the signed wrap.
    const flip=p.mirror?-1:1
    p.fishSpin=p.lean*flip<0?flip:-flip;p.spin=64
  }
  lockedTurn(p)
}

export function fishImpact(p,side){
  const speed=Math.max(384,Math.floor(p.inSpeed/scale+1e-8))
  const heading=p.inDir
  p.heading=p.inHeading+side*Math.PI/4
  vector(p,speed)
  p.dir=heading
  p.holdSpinForce=wrap16(Math.round((reboundBearing(p.dx,p.dy,p.mirror)-heading)/turnUnit))*(p.mirror?-1:1)< -8192
  p.rack=p.inRack||0
  lockedTurn(p)
  p.heading=p.dir
  const fraction=Math.round(p.inSpeed/scale*65536)/65536%1
  p.v=(recoilSpeed(p.dx,p.dy)+fraction)*scale
  p.force=p.inForce||0
  p.coinSpin=p.coinSpinStart=false
  // The impact deflects the velocity independently of the body.
  // Continue the incoming lean through the wrap, as for plant hits.
  p.lean=p.inLean||0;p.faceOffset=-p.lean
  p.skidSpin=0;p.fishSpin=p.lean*side>0?-side:side;p.spin=64;p.bump=7
  p.slide=p.push=p.skid=p.slideTime=p.boost=0
}

// $81:97E1. The two object lists test signed, whole map coordinates
// in opposite directions. Each interval includes -4 and excludes +4.
export function kartOverlap(a,b,order=3){
  const pixel=v=>Math.floor(512+v/.4+1e-8)
  const dx=pixel(b.x)-pixel(a.x)
  const flip=a.mirror?-1:1
  const dy=pixel(b.y*flip)-pixel(a.y*flip)
  // Empirical balloon near-miss rule. At the outer edge, a receding
  // kart must still be inside the three-pixel core on the other axis.
  if(a.balloons!=null&&b.balloons!=null&&
    (Math.abs(dx)===4&&Math.abs(b.y-a.y)>3*.4||Math.abs(dy)===4&&Math.abs(b.x-a.x)>3*.4)&&
    dx*(b.dx-a.dx)+dy*flip*(b.dy-a.dy)>0)return false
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
export function pipeContact(p,group,block=false){
  if(p.water||p.waterExit||p.hopZ>=1024||p.rampZ>=1024||p.feather)return
  const flip=p.mirror?-1:1,whole=v=>Math.floor(v/.4+1e-8)
  for(const o of group){
    const dx=whole(o.x)-whole(p.x),dy=whole(o.y*flip)-whole(p.y*flip)
    if(dx< -4||dx>=4||dy< -4||dy>=4)continue
    const speed=Math.floor(p.inSpeed/scale+1e-8)
    if(p.contactLock>1)return
    // Hit.asm double$ renews the lock without calling sound_my_dokan.
    if(!p.contactLock)p.pipeHit=(p.pipeHit||0)+1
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
    }else if(!block&&(side< -6||side>=6)){
      deflect(p,p.inHeading,side<0?4096:-4096,speed>=256?speed>>1:speed)
    }else{
      p.dx=pipeKick(p.inX)
      p.dy=pipeKick(p.inY*flip)*flip
    }
    p.v=p.inSpeed;p.rack=p.inRack;p.lean=p.inLean??-(p.inFace||0)
    p.bump=7;p.contactLock=8;p.force=p.inForce||0
    if(p.hopZ||p.rampZ){
      p.landingSpin=false
      p.pendingRecoil=1
      p.slide=wrap16(Math.round((p.heading-p.dir)/turnUnit))
    }else applyKartRecoil(p,p.inDir)
    // $80:A0F2 keeps the controller word latched before contact.
    p.pipePush=!p.kartSpin&&!p.pendingRecoil&&!!(p.pipePad&32768)
    if(!p.kartSpin&&!p.pendingRecoil&&!p.pipePush){
      p.slide=p.push=flip*p.pipePad
      p.kartSpin=true
    }
    // A solid obstacle replaces the current spin even mid-rotation.
    if(p.banana)p.banana=p.bananaTicks=p.spin=0
    if(p.skidSpin){p.skidSpin=p.spin=0;p.coinSpin=p.coinSpinStart=false}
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
export function flatten(l,phase){
  // $81:9B2A / $81:9E13. Stop the small kart before the drive
  // update. The other kart keeps its vector, with normal recoil.
  l.crush={phase:0,age:0,delay:phase?2:3}
  l.dir=l.heading=l.inDir
  l.lean=-(l.faceOffset||0)
  if(l.lightningSpin)l.shellRate=l.inShellRate||4096
  l.dx=l.dy=l.rack=l.skid=l.slide=l.push=l.bump=l.boost=l.snesBoost=0
  // Only the integer speed word is cleared on being flattened.
  l.v=(Math.round(l.inSpeed/scale*65536)/65536%1)*scale
  l.force=l.inForce||0
  l.contactLock=8
}

export function collide(a,b,coins=false,starClock=null,small=null,phase=0,theme,lan=false){
  const lock=Math.max(a.contactLock||0,b.contactLock||0)
  // $81:982A checks the wall contact flag ($5A), not the remaining
  // wall lock ($5C). A kart can hit a driver already rebounding.
  if(lock>1||a.impact===1||b.impact===1||a.cpuReflect||b.cpuReflect)return false
  // A new kart contact replaces the wall-block reference, including
  // star impacts and a miniature kart getting flattened.
  if(!lock){delete a.lastBlock;delete b.lastBlock}
  let h=a,l=b
  // $4E bit 3 drops when the last coin is gone. This also changes
  // which kart gets deflected when only one driver has a coin left.
  const empty=p=>starClock==null&&coins&&!p.cpuStart&&p.coins===0&&(!p.shield||a.cpuStart||b.cpuStart)
  // The star raises the high bit of the $4E collision weight.
  // A contact rewinds the drive step. A mushroom that would expire
  // on this tick still affects mass and resumes after the recoil lock.
  const powered=p=>p.mushroom||p.lastBoost&&!p.boost&&!p.spin
  const mass=p=>weight[p.profile]-(empty(p)?8:0)-(p.rivalMini&&p.mini?16:0)+(powered(p)?32:0)+(p.star?0x8000:0)
  if(small?h===small:mass(h)<mass(l)){h=b;l=a}
  const gap=mass(h)-mass(l)
  const heavy=Math.floor(h.inSpeed/scale+1e-8),light=Math.floor(l.inSpeed/scale+1e-8)
  h.dx=h.inX;h.dy=h.inY;l.dx=l.inX;l.dy=l.inY
  // $81:9805 permits a new lock at one tick left. $81:9C93 keeps
  // both vectors at normal speed and gives slow karts a push.
  if(small&&!lock){
    flatten(l,phase)
  }else if(lock&&!(starClock!=null&&l.balloons!=null)){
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
      left=l.screenLeft??left
    }
    // $81:9C1D. A heavier rival uses its own lower-screen column,
    // even when the lighter kart belongs to a player.
    const angle=h.cpuStart?(h.mapLeft?0xe00:-0xe00):(left?-1:1)*(l.bot!=null&&!l.padBot?0x1800:0xe00)
    deflect(h,h.inHeading,0,heavy-((heavy-light)>>1))
    // $81:9C57 keeps the addition's carry for the radius.
    const facing=Math.round((h.inHeading*(h.mirror?-1:1)+Math.PI/2)/turnUnit)&65535
    const carry=facing+(angle&65535)>65535?1:0
    deflect(l,h.inHeading,angle,heavy+32+carry)
  }
  for(const p of [a,b]){
    if(p.crush)continue
    const renewing=p.contactLock===1
    p.contactLock=8
    if(p.banana)p.banana=p.bananaTicks=p.spin=0
    if(p.cpuStart){
      if(p.inCpuWall)p.cpuWall=p.inCpuWall
      p.v=p.inSpeed;p.heading=p.inHeading;p.faceOffset=p.inFace
      // The eight locked steps include the contact field. Rewind
      // the vertical update along with the horizontal engine state.
      if(p.inCpuRamp!=null||p.cpuRamp!=null||p.inCpuJump){
        p.cpuJump=p.inCpuJump
        p.rampZ=p.inLift||0
        p.cpuRamp=p.inCpuRamp;p.cpuSkip=p.inCpuSkip
      }
      // The collision consumes this tick before the spin update. Resume
      // from the incoming phase, also on a second hit while miniature.
      if(p.inCpuSpin){
        p.cpuSpin=p.inCpuSpin;p.cpuRate=p.inCpuRate;p.cpuYaw=p.inCpuYaw
      }
      p.cpuLock=7
    }
    if(p.bot!=null&&(!lan||p.cpuStart))continue
    if(powered(p)){p.mushroom=true;p.boost++}
    // The impact takes precedence over the pending growth animation.
    if(p.inShellWait)p.shellWait=p.inShellWait
    if(p.inBananaWait||p.bananaWait)p.bananaWait=p.inBananaWait||28
    p.v=p.inSpeed;p.rack=p.inRack;p.lean=-(p.faceOffset||0)
    // A GP kart can hit a driver during the spin from an item. The
    // impulse suspends the angular update for the entire contact lock.
    if(p.shellSpin&&p.inShellRate)p.shellRate=p.inShellRate
    // The kart lock ($52) runs before the remaining wall steps.
    // recover() already consumed this tick, so put that step back.
    const request=!lock&&empty(p)&&!p.shellSpin
    // A no-coin spin replaces the wall recovery after the eight
    // reflected steps. It skips the two ordinary recovery steps.
    const wallSpin=!!(p.impact&&request&&(h.cpuStart||l.cpuStart))
    // A renewed kart lock replaces the seven kart steps only. The
    // unspent wall steps are still pending after the last contact.
    const wallSteps=p.impact?Math.max(0,(wallSpin?8:10)-p.impact):renewing&&(h.cpuStart||l.cpuStart)?p.bump||0:0
    p.bump=7+wallSteps;p.force=p.inForce||0
    p.impact=p.wallDelay=0
    // The automatic hop over a plank seam begins at height 1.
    // The kart still receives its impulse on this takeoff tick.
    // At a ramp lip the contact precedes the DSP split. An impact
    // later in flight waits until landing to resolve its bearing.
    const takeoff=p.rampZ===640&&!p.rampIn&&!p.lowRamp
    if(p.hopZ&&(p.hopZ!==1||p.hopping)||p.rampZ&&!takeoff){
      p.coastPad=(small||h.cpuStart||l.cpuStart)&&p.coastingIn?p.pipePad??0:null
      p.pendingRecoil=1
      p.slide=wrap16(Math.round((p.heading-p.dir)/turnUnit))
    }else{
      applyKartRecoil(p,p.inDir)
      if(takeoff){
        p.rampZ=0
        rampMotion(p,theme)
        p.force=p.inForce||0
      }
      // $80:A0F2. With the throttle released, the latched controller
      // word (including the steering bits) becomes the initial slip.
      if((small||h.cpuStart||l.cpuStart)&&(p.dx||p.dy)&&p.coastingIn&&!p.kartSpin){
        p.kartSpin=p.pipeSpin=true
        p.slide=p.push=(p.mirror?-1:1)*(p.pipePad||0)
      }
    }
    // A kart collision replaces the spin caused by a track object.
    if(p.fishSpin){p.fishSpin=p.spin=0;p.holdSpinForce=false}
    // The slow steering branch reads the button latched before the
    // impact, even on the first step after a seven-step GP lock.
    if((h.cpuStart||l.cpuStart)&&p.pipePad!=null){
      // During a wall spin the drive routine has not latched a new turn.
      if(p.inCoinSpin)p.lastSteer=p.inSteer
      else if(!wallSpin)p.lastSteer=(p.mirror?-1:1)*((p.pipePad&256?1:0)-(p.pipePad&512?1:0))
      if(p.v<128*scale){p.lockSteer=p.lastSteer;p.rack=0}
      if(p.kartSpin)p.pipeSpin=true
    }
    // A coin collected mid-spin restores normal mass on the next hit.
    if((lock||!empty(p))&&p.coinSpin){p.coinSpin=p.coinSpinStart=false;p.skidSpin=p.spin=0}
    p.landingSpin=!!(request&&p.pendingRecoil&&(a.cpuStart||b.cpuStart))
    if(request&&!p.pendingRecoil)beginCoinSpin(p,wallSpin||!(a.cpuStart||b.cpuStart))
    p.dir=p.inDir
    p.heading=p.dir+p.slide*turnUnit
    lockedTurn(p)
  }
  if(starClock!=null&&!lock){
    if(h.balloons!=null&&h.coastingIn&&(h.dx||h.dy))h.holdRecoil=true
    // A star still deflects both karts. The lighter kart receives the
    // spinning impact after the same eight locked steps as a normal ram.
    if(l.cpuStart){
      l.cpuSpin=starClock&1?1:-1
      l.cpuRate=8192;l.cpuYaw=0
      return true
    }
    l.shellSpin=(starClock&1?1:-1)*(l.mirror?-1:1)
    l.shellRate=4096;l.shellLock=l.bump
    l.spin=1;l.shellLoss=coins
    l.bump=l.push=l.skid=l.slideTime=l.boost=0
    l.kartSpin=false
  }
  return !lock||starClock!=null&&l.balloons!=null
}

// $81:9AF5 requests a spin alongside the impulse. On a ramp the
// airborne driver retains the request until the wheels touch down.
function beginCoinSpin(p,holdForce){
  p.coinSpinStart=p.kartSpin||holdForce
  p.coinSpin=true
  const flip=p.mirror?-1:1
  p.skidSpin=p.lean*flip<0?-flip:flip
  p.spin=1
  p.slide=p.push=0
  p.kartSpin=false
  if(p.v<128*scale){p.lockSteer=p.lockSteer||Math.sign(p.rack);p.rack=0}
}

// Restore the incoming state because GP item contacts precede the
// engine update. Mini mushrooms exchange a half-speed vector. Other
// CPU hits hold the kart still until the seven-step lock expires.
export function rivalImpact(p,mini,clock){
  const flip=p.mirror?-1:1
  p.contactLock=p.cpuStart?7:8
  if(mini){
    if(!p.mini||p.mini>=96)p.mini=p.mini?64:1088
    p.rivalMini=true;p.lightning=false
    p.dx=p.inX>>1;p.dy=(p.inY*flip>>1)*flip
  }else{
    p.dx=p.dy=0
    p.cpuSpin=clock&1?1:-1
    p.cpuRate=8192;p.cpuYaw=0
  }
  p.v=p.inSpeed;p.force=p.inForce||0
  p.heading=p.inHeading;p.faceOffset=p.inFace||0
  if(p.cpuStart){p.cpuLock=7;return}
  p.dir=p.inDir;p.rack=p.inRack||0
  p.lean=p.inLean??-p.faceOffset
  p.bump=7
  applyKartRecoil(p,p.dir)
  if(mini){
    if(p.coastingIn&&!p.kartSpin){
      p.kartSpin=true
      p.slide=p.push=flip*(p.pipePad||0)
    }
    p.pipeSpin=p.kartSpin
    p.heading=p.dir+p.slide*turnUnit
  }
  lockedTurn(p)
}

// A hop accepts the new displacement immediately, but the scalar speed
// and heading only follow the current vector when the wheels touch down.
function applyKartRecoil(p,dir){
  const interrupted=p.inRecoil??p.pipeSpin
  p.pipePush=p.pipeSpin=false
  p.pendingRecoil=p.landingSpin=false
  p.coastPad=null
  const raw=Math.round(p.v/scale*65536)/65536
  p.v=(recoilSpeed(p.dx,p.dy)+raw%1)*scale
  // $81:F6C5 sets carry for (0,0). $80:A0DB then copies the
  // body angle to the heading and clears slip without changing $A6.
  if(!p.dx&&!p.dy){
    p.heading=dir
    p.slide=p.push=0
    p.kartSpin=false
    return
  }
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
  // $80:A55A. A second impact can replace the angle state ($A6)
  // while the first engine program ($AC) survives one free step.
  if(interrupted&&p.pipePush)p.holdRecoil=true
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
  // A second impact can lift a crawling kart above the slow-turn table
  // while the first contact still holds the previous steering input.
  const speed=Math.floor(p.v/scale+1e-8)
  if(speed>=128)p.lockSteer=0
  const turn=p.lockSteer?p.lockSteer*slowTurn(speed):p.mirror?-(-p.rack>>3):p.rack>>3
  p.dir+=turn*turnUnit
  p.heading+=turn*turnUnit
  p.faceOffset=-(p.lean||0)
}

export function reflectWall(p,vertical,corner=false,embedded=false){
  const x=vertical||corner?-p.dx:p.dx,y=embedded||vertical&&!corner?p.dy:-p.dy
  p.dx=x;p.dy=y
  // $80:FB90 reverses X then falls through to the horizontal
  // face. Both inside and outside corners use $56 = 4 or 6.
  if(corner)vertical=false
  p.verticalRecoil=vertical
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

export function rebound(p,vertical,corner=false,embedded=false){
  p.pipePush=p.pipeSpin=false
  // A wall can interrupt either a wall spin or a kart spin ($10AC = $16).
  p.repeatImpact=p.impact>=10||!!p.kartSpin||!!(p.impact>1&&p.wallSpin)
  // Keep the remaining spin lock. For a glancing rebound the second
  // wall replaces the first wall timer, leaving only the kart lock.
  p.wallDelay=p.wallSpin?p.bump||0:Math.min(p.bump||0,p.contactLock??p.bump??0)
  p.bump=0
  if(!p.hopping)p.push=0
  if(p.hopping&&p.air===17)p.material=64
  p.coastPad=null
  p.kartSpin=p.pendingRecoil=p.landingSpin=false
  // Descending inside the wall leaves the vector pointing out of it.
  reflectWall(p,vertical,corner,embedded)
  // A second wall may supply the first grounded vector after a jump.
  if(p.releaseRebound===2){
    p.releaseRebound=false
    p.v=scale*(recoilSpeed(p.dx,p.dy)+Math.round(p.v/scale*65536)/65536%1)
    p.slide=wrap16(Math.round((reboundBearing(p.dx,p.dy,p.mirror)-p.dir)/turnUnit))
    const slip=p.slide*(p.mirror?-1:1)
    if(slip< -8192||slip>=8192)p.repeatImpact=true
  }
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
  // A new jump loses to contact on the same tick.
  if(p.hopping&&p.air===18)p.hopping=p.air=0
  p.rampImpact=p.hopping?2:!!p.rampZ||p.skipV!=null
  p.impact=1;p.skidSpin=p.slideTime=0
  if(!p.hopping)p.skid=0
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
// The last interior node (63/64) is 32510. Quantizing the radius
// before squaring it truncates that node to 32509. Keep the four
// low units of the squared Q15 scale through interpolation setup.
const roots=Int16Array.from({length:65},(_,i)=>Math.floor(Math.sqrt(i*(32767**2+4)/64)))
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

export function recover(p,steer=0,strong=false,gas=true,featherLanding=false,brake=strong,cc=1,hopLanding=false){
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
  }
  // The wall vector changes in flight, the scalar and heading wait for landing.
  // A second shallow-water skip can start immediately after touchdown.
  // Its first step must still resolve the previous impact's bearing.
  const airborneSkip=p.skipV!=null&&(p.skipV!==128||frame>8)
  if(p.rampImpact&&(p.rampZ||airborneSkip||p.skipLanding||p.hopping||hopLanding||p.rampImpact===2&&frame>8)){
    if(frame===8&&p.skipLanding){
      p.releaseRebound=2
      p.rampImpact=false;p.impact=0
      return lockedTurn(p)
    }
    if(frame<=8)return lockedTurn(p)
    // When the lock ends in flight, defer the bearing until grounded.
    if(p.rampImpact===2&&!p.hopping&&!hopLanding||p.skipV===128)p.releaseRebound=2
    p.rampImpact=!!(p.hopping||hopLanding)
    p.impact=0
    return false
  }
  if(frame===1||p.rampImpact){
    p.rampImpact=false
    p.skid=0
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
    // LAN battles: as long as recoil still carries the kart forward,
    // keep the tangential velocity instead of entering spin deceleration.
    // Head-on impacts and the reference core retain the original recoil.
    p.wallSpin=p.arenaGlide?Math.abs(p.slide)>=16384:Math.abs(p.slide)>=8192||!(p.wallPad&32768)
    if(!p.arenaGlide&&!(p.wallPad&32768)&&Math.abs(p.slide)<8192&&!p.shellSpin){
      const flip=p.mirror?-1:1
      p.slide=flip*(p.wallPad||0)
      p.heading=p.dir+p.slide*turnUnit
    }
  }
  // The wall changes the vector immediately. Any remaining kart
  // lock must also expire before the eight wall steps can finish.
  if(frame>1&&p.wallDelay){p.wallDelay--;p.impact--;return lockedTurn(p)}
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
    p.pipePush=!p.arenaGlide||gas&&!brake
    p.push=p.slide=wrap16(Math.round((p.heading-p.dir)/turnUnit))
    p.impact=0
    if(p.repeatImpact)p.keepImpulse=true
    return false
  }
  const engine=engineFor(p.profile,cc)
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
  // As in kart recoil, reaching zero from +64 releases the spin
  // immediately. The next steering step can already unwind the lean.
  if(gas&&speed>=192&&current===64*flip){
    p.push=1;p.impact=0
    return
  }
  if(gas?speed<192||Math.abs(current)<64:speed<16){
    p.push=1
    p.impact=0;p.slide=0
    p.force=p.star?starForce(speed,gas,brake,fraction):engine.acceleration[Math.min(15,speed>>6)]/16
  }
}
