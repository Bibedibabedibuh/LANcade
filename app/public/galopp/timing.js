// Remove floating-point drift only from differences at rule boundaries.
// One nanosecond in ms. Keep positions and server timestamps unrounded.
export const ruleMs = value => Math.round(value * 1e6) / 1e6
export const samePlace = (a,b) => ruleMs(Math.abs(a-b)) < 1

// The acceptance window belongs to scoring. The white flash marks the
// actual onset, even when an early stroke has already been accepted.
const flashMs=65
export function beatCue(elapsed,at,interval){
  const delta=elapsed-(at??Infinity)
  const hot=delta>=0&&delta<flashMs
  const approach=Math.max(0,Math.min(1,1+delta/interval))
  const pulse=delta<0?approach**3:Math.max(0,1-delta/95)
  return {elapsed,hot,pulse,approach:delta<flashMs?approach:0}
}

// Keep the bolt between the arrows for the flash, even at low refresh
// rates. Only the outgoing tail accelerates to clear the following mark.
export function beatDistance(until,interval){
  return 8*(until>0?until:Math.min(0,until+flashMs)*1.5)/interval
}
