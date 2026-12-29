function down(pad,code,wasDown){
  if(code<32)return pad.buttons[code]?.pressed
  const axis=pad.axes?.[Math.floor((code-32)/2)]??0
  return (code%2?axis:-axis)>(wasDown ? .35 : .55)
}

export function samplePad(pad,layout,previous){
  const held=new Set()
  for(const [action,codes] of layout){
    if(codes.some(code=>down(pad,code,previous?.has(action))))held.add(action)
  }
  return held
}

// Keep short presses observable between two slow animation frames. Both
// sources update the same edge state. The browser may still throttle timers.
export function sampleBetweenFrames(poll){
  const timer=setInterval(poll,8)
  return ()=>clearInterval(timer)
}
