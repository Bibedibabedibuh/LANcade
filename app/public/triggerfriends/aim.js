// Relative aiming has no screen-space origin. Accumulate subpixel / slow
// movements briefly, and discard the previous direction on reversal.
export function mouseDirection(){
  let dx=0,dy=0,last=-Infinity
  function reset(){dx=dy=0;last=-Infinity}
  function move(x,y,time){
    if(!Number.isFinite(x)||!Number.isFinite(y)||(!x&&!y))return
    if(time-last>45||dx*x+dy*y<=0)reset()
    dx+=x;dy+=y;last=time
    if(Math.hypot(dx,dy)<2)return
    if(Math.abs(dx)<Math.abs(dy)*.12)dx=0
    if(Math.abs(dy)<Math.abs(dx)*.12)dy=0
    const a=Math.atan2(dy,dx)
    reset()
    return a
  }
  return {move,reset}
}
