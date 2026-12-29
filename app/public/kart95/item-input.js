import {FIRE,BACK} from './track-core.js'

// Direction modifiers are local. Keep the two existing item bits on the wire.
export function aimItem(bits,kind,previous=0,trailing=false){
  if(bits&(FIRE|BACK)){
    // A held roulette stop must not become a fresh use when the slot changes.
    // Only a shield being dragged can still be aimed before its release.
    if(!trailing&&(previous&(FIRE|BACK)))bits=(bits&~(FIRE|BACK))|(previous&(FIRE|BACK))
    else if(bits&256)bits=(bits&~BACK)|FIRE
    else if(bits&512||kind===2||kind===4||kind===32)bits=(bits&~FIRE)|BACK
  }
  return bits&255
}

// Two short pulses without blocking use or hiding the slot frame.
export function blinkItem(tick,ready,reduced){
  const age=tick-ready
  return !reduced&&age>=0&&age<24&&age%12<5
}

// The server handles roulette, theft and tail swings before normal item use.
// The HUD must not suggest a fresh press while any of those owns the input.
export const itemLocked=p=>!!(p.crush||p.rescue||p.water||p.waterExit||p.spin||p.rocket||p.balloonFlight||p.barrel)
export const canPressItem=p=>!!p.item&&!itemLocked(p)&&p.stolen==null&&p.cycle==null&&
  !p.roll&&p.flash==null&&!(p.tail&&!p.groundTail)&&!p.trailing
export const canTrail=kind=>kind===2||kind===3||kind===17
export const hornRadius=12
// The outer ring clears projectiles. Only the inner disc hits karts.
export const hornKartRadius=11
