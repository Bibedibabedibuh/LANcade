export const MAX_START=99, RESCUE_STOP_CAP=6000, GRACE=3000
// PAL frames. Three frames of horizontal motion, then a match check.
export const STEP=20, SWAP=4*STEP, FAST_FORWARD=64
export const CURSOR_DELAY=10*STEP, CURSOR_REPEAT=STEP
export const manualRowMs=mode=>(mode==='royale'?20:19)*STEP
export const LOSS_MS=1300, LAND_MS=12*STEP
export const RISK_MS=2500, RESCUE_MS=1100, RESCUE_COOLDOWN=15000

// Measured between successive row insertions, not from the countdown.
// The European single-player game reaches its minimum at speed 50.
const rowFrames=[
  954,827,700.5,667,630.5,583,542,507,476,433,
  399,372,330,309,291,273,257,242.5,228,215.5,
  210,191.5,180,170,160,151,142,134,126,117,
  109,102,96,90,85,79,74,70,66,63,
  60,57,54,51,49,47,46,45,44,43
]
export function riseMs(level,mode){
  // Keep all 99 battle choices, with a half step between PAL row speeds.
  const index=mode==='royale'?(level-1)/2:level-1
  const low=Math.floor(index),fraction=index-low
  if(low>=rowFrames.length-1)return rowFrames.at(-1)*STEP
  return (rowFrames[low]+(rowFrames[low+1]-rowFrames[low])*fraction)*STEP
}
export const FINAL_RAMP_MS=60000
export const handicaps=[
  {percent:-15,name:'Einsteiger'},{percent:-10,name:'Gelegenheitsspieler'},
  {percent:0,name:'Normal'},{percent:10,name:'Experte'},{percent:20,name:'Profi'}
]
const clearQuotas=[0,9,12,12,12,12,12,14,14,16,16,24,24,24,24,24,22,20,18,16,16]
export function speedAt(start,mode,elapsed,duelMs=0,clears=0){
  if(mode==='training')return 1
  if(mode!=='royale'){
    while(start<MAX_START){
      const quota=clearQuotas[start]??(start<=30?36:start<=40?39:45)
      if(clears<quota)break
      clears-=quota
      start++
    }
    return start
  }
  const extra=duelMs>=FINAL_RAMP_MS?1+Math.floor((duelMs-FINAL_RAMP_MS)/3000):0
  return Math.min(MAX_START,start+2*Math.floor(Math.max(0,elapsed)/15000)+extra)
}
// Total for one simultaneous clear, plus a separate award for this link.
const clearPoints=[0,0,0,30,60,80,110,130,150,170,200,250,290,340,390,440,
  500,560,620,680,750,820,900,980,1060,1150,1240,1330,1430,1530,1630]
const linkPoints=[0,0,50,80,150,300,400,500,700,900,1100,1300,1500,1800]
export function points(count,chain=1){
  return clearPoints[Math.min(count,30)]+10*Math.max(0,count-30)+(linkPoints[chain]??0)
}
// The rise speed and the CPU profile are independent of these settings.
export const difficulties=[
  {name:'Locker',colors:5,flash:44,anticipation:25,interval:9,hover:12},
  {name:'Normal',colors:5,flash:36,anticipation:20,interval:8,hover:9},
  {name:'Schwer',colors:6,flash:28,anticipation:15,interval:7,hover:6}
]
export const hoverMs=level=>difficulties[level].hover*STEP
// Frame zero is match recognition. Keep the flash, marked panels, individual
// pops and garbage reveals distinct. Later links reuse the same cadence.
export function popAt({flash,first,interval},n){
  return n===0?flash:first+(n-1)*interval
}
export function revealAt(m,n){
  return m.duration-(m.indices.length-m.count-n-1)*m.interval
}
export function popTiming(count,level,opening=0,mode='endless',upperLayers=0){
  const profile=difficulties[level]
  const flash=(profile.flash+(mode==='royale'&&level===1?2:0))*STEP
  const first=flash+profile.anticipation*STEP,interval=profile.interval*STEP
  // PAL VS: first reveal three intervals after the last pop, then one
  // interval per cell. A layer that reforms also takes a setup frame.
  const sweep=opening?(opening+2)*interval+upperLayers*STEP:0
  return {flash,first,interval,duration:first+(count-1)*interval+sweep}
}
// PAL stopwatch values in frames. Near the ceiling the award changes
// in tiers, with separate thresholds for chains and simultaneous clears.
export function stopBonus(count,chain,level,high,mode){
  if(mode==='training'||count<4&&chain<2)return 0
  const tier=count>=16?3:count>=11?2:count>=9?1:0
  const links=Math.min(13,chain)-2
  let combo,cascade
  if(mode==='royale'){
    const step=[18,10,2][level]
    combo=high?[101,77,50][level]+step*tier
      :[50,38,25][level]+step*(Math.min(30,count)-4)
    cascade=high?[152,116,75][level]+step*(links>=3?4:links)
      :[100,76,50][level]+step*links
  }else{
    const danger=t=>[500,350,200][level]+(150-50*level)*t
    combo=high?danger(tier):25*(Math.min(30,count)-level)
    cascade=high?danger(Math.min(3,links)):[250,187,125][level]+50*links
  }
  return Math.max(count>=4?combo:0,chain>=2?cascade:0)*STEP
}
export function attackDelay(count,chain=1,shocks=0){
  if(chain>1)return (chain===2?156:157)*STEP
  if(count===6&&shocks===3)return 157*STEP
  return (count===3?159:158-Math.min(3,Math.floor((count-1)/6)))*STEP
}
export const WARNING_STEP=160
// Index 1 is the gap between the first and second attacks. Behind a
// chain rectangle the first bar waits for entry, later ones travel less.
const firstAfterChain=[0,0,11,11,14,16,16]
export function dropGap(index,depth=1){
  if(depth>1&&index>0){
    if(index===1)return (firstAfterChain[depth]??16)*STEP
    return Math.max(3,14-depth-index-(depth>=5?1:0))*STEP
  }
  return Math.max(5,13-Math.max(1,index))*STEP
}
export function cursorStep({x,y},action){
  if(action==='left')x=Math.max(0,x-1)
  if(action==='right')x=Math.min(4,x+1)
  if(action==='up')y=Math.max(0,y-1)
  if(action==='down')y=Math.min(11,y+1)
  return {x,y}
}

// Separate single-row bars in landing order. Shock panels count both
// towards the simultaneous clear and towards the extra metal attack.
export function comboBars(count){
  if(count<4)return []
  if(count<=7)return [count-1]
  if(count<=12)return [[3,4],[4,4],[5,5],[5,6],[6,6]][count-8]
  return Array(count===13?3:count<20?4:count<27?6:8).fill(6)
}
export const metalBars=shocks=>Math.max(0,shocks-2)
export const chainRows=depth=>Math.max(0,Math.min(12,depth-1))
