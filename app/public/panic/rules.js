export const MAX_START=99, MAX_STOP=6000, GRACE=800
export const STEP=20, SWAP=60, FAST_FORWARD=64
export const LOSS_MS=1300
export const RISK_MS=2500, RESCUE_MS=1100, RESCUE_COOLDOWN=15000

// Interpolate between the slow and fast endpoints. Use fractional levels for
// the simulation, whole levels for the lobby and HUD.
export const riseMs=level=>5900*(300/5900)**((level-1)/(MAX_START-1))
export const FINAL_RAMP_MS=60000
export const handicaps=[
  {percent:-15,name:'Einsteiger'},{percent:-10,name:'Gelegenheitsspieler'},
  {percent:0,name:'Normal'},{percent:10,name:'Experte'},{percent:20,name:'Profi'}
]
export function speedAt(start,mode,elapsed,duelMs=0){
  if(mode==='training')return 1
  const extra=mode==='royale'&&duelMs>=FINAL_RAMP_MS?1+Math.floor((duelMs-FINAL_RAMP_MS)/3000):0
  return Math.min(MAX_START,start+Math.max(0,elapsed)/(mode==='royale'?2000:3600)+extra)
}
// The rise speed and the CPU profile are independent of these settings.
export const difficulties=[
  {name:'Locker',colors:5,flash:400,beat:120,hover:160,solo:1800,battle:2200,reward:1.4},
  {name:'Normal',colors:5,flash:300,beat:100,hover:120,solo:GRACE,battle:1200,reward:1},
  {name:'Schwer',colors:6,flash:200,beat:60,hover:80,solo:400,battle:800,reward:.7}
]
export const hoverMs=level=>difficulties[level].hover
// Round cumulative beats to avoid drift. The reveal of garbage keeps its
// original beat. On Normal, coloured panels pop every 150 ms after the flash.
export function popAt({flash,beat},n){
  return Math.round((flash+n*beat*1.5)/STEP)*STEP
}
export function popTiming(count,level,opening=0,chain=1){
  const {beat}=difficulties[level]
  const flash=difficulties[level].flash+Math.min(4,chain-1)*100
  return {flash,beat,duration:popAt({flash,beat},count)+opening*beat}
}
export function stopBonus(count,chain,level,high){
  const base=(count>=4?1000+(count-4)*400:0)+(chain-1)*800
  return Math.round(base*difficulties[level].reward*(high?2:1)/STEP)*STEP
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
