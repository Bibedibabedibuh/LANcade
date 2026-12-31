// Accumulate the ideal deadline, not the time of the last vsync. Keep the
// fractional remainder on 90/120/144 Hz displays, drop overdue frames on
// resume. Input polling and simulation run on their own clocks.
export function frameGate(){
  let due=0,period=0
  return (now,interval)=>{
    if(period!==interval||now>=due+interval||now<due-interval-1){
      period=interval;due=now
    }
    if(now+.7<due)return false
    due+=interval
    return true
  }
}
