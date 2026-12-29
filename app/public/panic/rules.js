export const MAX_START=99, MAX_STOP=6000, GRACE=800
// PAL frames. Three frames of horizontal motion, then a match check.
export const STEP=20, SWAP=4*STEP, MANUAL_ROW=19*STEP, FAST_FORWARD=64
export const LOSS_MS=1300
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
  // Map LANcade's 99 battle speeds from the observed VS level 5 to the cap.
  const index=mode==='royale'?16+33*(level-1)/(MAX_START-1):level-1
  const low=Math.floor(index),fraction=index-low
  if(low>=rowFrames.length-1)return rowFrames.at(-1)*STEP
  return (rowFrames[low]+(rowFrames[low+1]-rowFrames[low])*fraction)*STEP
}
export const FINAL_RAMP_MS=60000
export const handicaps=[
  {percent:-15,name:'Einsteiger'},{percent:-10,name:'Gelegenheitsspieler'},
  {percent:0,name:'Normal'},{percent:10,name:'Experte'},{percent:20,name:'Profi'}
]
export function speedAt(start,mode,elapsed,duelMs=0,clears=0){
  if(mode==='training')return 1
  if(mode!=='royale')return Math.min(MAX_START,start+Math.floor(clears/9))
  const extra=duelMs>=FINAL_RAMP_MS?1+Math.floor((duelMs-FINAL_RAMP_MS)/3000):0
  return Math.min(MAX_START,start+Math.max(0,elapsed)/2000+extra)
}
// The rise speed and the CPU profile are independent of these settings.
export const difficulties=[
  {name:'Locker',colors:5,flash:44,anticipation:25,interval:9,hover:12,beat:120,solo:1800,battle:2200},
  {name:'Normal',colors:5,flash:36,anticipation:20,interval:8,hover:9,beat:100,solo:GRACE,battle:1200},
  {name:'Schwer',colors:6,flash:28,anticipation:15,interval:7,hover:6,beat:60,solo:400,battle:800}
]
export const hoverMs=level=>difficulties[level].hover*STEP
// Frame zero is match recognition. Keep the flash, marked panels, individual
// pops and garbage reveals distinct. Later links reuse the same cadence.
export function popAt({flash,first,interval},n){
  return n===0?flash:first+(n-1)*interval
}
export function popTiming(count,level,opening=0,mode='endless'){
  const profile=difficulties[level]
  const flash=(profile.flash+(mode==='royale'&&level===1?2:0))*STEP
  const first=flash+profile.anticipation*STEP,interval=profile.interval*STEP
  const {beat}=profile
  return {flash,first,interval,beat,duration:first+(count-1)*interval+opening*beat}
}
export function stopBonus(count,chain,level,high){
  const combo=count>=4?(count-level)*500:0
  const cascade=chain>1?(8-2*level+chain)*500:0
  return Math.min(MAX_STOP,Math.round(Math.max(combo,cascade)*(high?2:1)/STEP)*STEP)
}
export function attackDelay(w,h,type,level){
  // Flight starts once the sender's last link has resolved.
  return 280+w*40+Math.min(6,h-1)*40+(type===8?100:0)+(1-level)*100
}
export const WARNING_STEP=160, DROP_GAP=240
export function cursorStep({x,y},action){
  if(action==='left')x=Math.max(0,x-1)
  if(action==='right')x=Math.min(4,x+1)
  if(action==='up')y=Math.max(0,y-1)
  if(action==='down')y=Math.min(11,y+1)
  return {x,y}
}

// Divide large combos into separate, balanced bars. Three lightning tiles
// make one full metal bar, then each additional tile makes one more.
export function comboBars(normal){
  if(normal<4)return []
  const width=normal-1,rows=Math.ceil(width/6)
  return Array.from({length:rows},(_,i)=>Math.floor(width/rows)+(i<width%rows?1:0))
}
export const metalBars=shocks=>Math.max(0,shocks-2)
export const chainRows=depth=>Math.max(0,Math.min(12,depth-1))
