// Skin order is shared by the lobby, race, photo and private atlas builder.
export const characters=['Mario','Luigi','Peach','Yoshi','Toad','Wario','Donkey Kong','Rosalina','Koopa Troopa','Vivian','Birdo','Daisy','Kirby','Captain Toad','Toadsworth','Waluigi','Tails','Sonic','Wario Classic']

// The imported sheets include a separate loose cape or custom cape palette.
export const customCape=id=>['Peach','Daisy','Toad','Yoshi','Wario','Rosalina','Vivian','Birdo','Kirby','Tails','Captain Toad','Toadsworth','Sonic'].includes(characters[id])

// $CFD4–$D01A and $DC7C. Count down from the last step. Recalculating
// floor(t / delay) on acceleration would skip frames or reverse the gait.
const delays=[11,9,7,5,4,3,2,2]
export function advanceStride(p,t,speed){
  if(p.floor<0&&!(p.runTakeoff>t))return
  if(!speed){
    p.step=0;p.stepAt=t
    return
  }
  if(p.floor>=0&&speed>=35&&!p.input.walk)p.runTakeoff=t+16
  if(p.stepAt>t)return
  p.step=p.step>0?p.step-1:p.big?2:1
  p.stepAt=t+delays[Math.min(7,speed>>3)]
}

// The same pose indices, facing and frame boundaries apply to every skin.
export function pose(p,t,fx=true){
  const id=p.skin??p.avatar??0
  const recent=(at,duration)=>at!=null&&at<=t&&t-at<duration
  const wall=p.wall&&p.wallUntil>=t
  const runningJump=p.runTakeoff>t&&!p.spring&&!p.spin&&!(p.wallAt!=null&&p.wallAt===p.jumpAt)
  let dir=wall?p.wall:p.lock>t&&p.v?Math.sign(p.v):p.facing||Math.sign(p.v)||1
  let big=!!p.big
  const change=big?p.grow:p.shrink
  if(fx&&!p.flower&&recent(change,16)&&((t-change)&4))big=!big
  const moving=Math.abs(p.v)>.1,air=p.floor<0
  // Guests receive 25 snapshots per second. Advance only their visual
  // phase between packets, without predicting contacts or changing state.
  let step=moving?Math.min(p.step??1,big?2:1):0
  if(moving&&(!air||runningJump)&&p.stepAt<=t){
    const delay=delays[Math.min(7,Math.abs(Math.floor(p.v*6+1e-8))>>3)]
    const frames=big?3:2
    const elapsed=1+Math.floor((t-p.stepAt)/delay)
    step=(step+frames-elapsed%frames)%frames
  }
  let column
  // $00:CDAD uses a wind-up and a forward reach during the tongue timer.
  if(p.riding)column=recent(p.tongue,6)?19:recent(p.tongue,18)?20:18
  else if(p.finish!=null)column=fx&&Math.floor(t/18)%2?3:17
  else if(p.reset>t||recent(p.hit,10))column=15
  else if(wall)column=13
  else if(p.climbing)column=fx&&(t&8)?16:17
  else if(p.carry)column=air?9:7+step
  else if(recent(p.kick,8))column=14
  else if((p.spin||recent(p.swipe,16))&&fx){
    const turn=(Math.floor((t-(p.spin?p.doubleAt:p.swipe))/2)&3)
    column=[0,16,0,17][turn]
    if(turn===2)dir=-dir
  }else if(p.flower&&recent(p.shot,10)){
    column=air?22:21;dir=p.shotDir
  }else if(air&&!runningJump)column=p.vy>0?11:12
  else if(!air&&(recent(p.skid,5)||recent(p.bump,5)))column=13
  else column=(Math.abs(Math.floor(p.v*6+1e-8))>=47?4:0)+step
  return {id,big,dir,column}
}
