// The race and its visual forecast split motion at the same instants.
// Times are in ms on the server clock, speeds in metres per second.
const KICK=600, RECOIL=200, STUN=800
export const active=p=>p.finishAt===null&&!p.dnf
export const until=(at,duration)=>at===null?-Infinity:at+duration
export const recovering=(p,now)=>now<until(p.kickAt,KICK)||now<until(p.stunAt,STUN)

export function pace(p,now){
  if(!active(p))return 0
  if(now<until(p.kickAt,RECOIL))return -8
  return p.cruise*(now<p.turboUntil?1.2:1)*(now<p.riskUntil?1.06:1)*(recovering(p,now)?0.5:1)
}

export function nextPaceChange(p,now){
  const recoil=until(p.kickAt,RECOIL),kick=until(p.kickAt,KICK),stun=until(p.stunAt,STUN)
  return Math.min(now<recoil?recoil:now<kick?kick:Infinity,now<stun?stun:Infinity,
    now<p.turboUntil?p.turboUntil:Infinity,now<p.riskUntil?p.riskUntil:Infinity)
}

// Extrapolate only known effects, never future inputs or rival attacks.
export function distanceAfter(p,now,ms){
  let distance=p.distance
  // For a line just passed, integrate the same speed segments in time
  // order and subtract their lengths, including a boost that just ended.
  const end=now+Math.max(0,ms),direction=ms<0?-1:1
  now+=Math.min(0,ms)
  do {
    const to=Math.min(end,nextPaceChange(p,now))
    distance=Math.max(0,distance+direction*(to-now)*pace(p,now)/1000)
    now=to
  }while(now<end)
  return distance
}

// A beat is a time on the music clock. Its stripe belongs at the metre
// the rider will reach at that time. The gate holds the track until GO.
export function beatPosition(p,startAt,elapsed,beat){
  const moving=Math.max(0,elapsed)
  return distanceAfter(p,startAt+moving,beat-moving)
}

export function timeToFence(p,now,fence){
  if(fence==null||!active(p))return Infinity
  let from=now,distance=p.distance
  for(;;){
    const to=nextPaceChange(p,from),speed=pace(p,from)
    if(speed>0){
      const left=(fence-distance)*1000/speed
      if(left<=to-from)return from-now+left
    }
    if(to===Infinity)return Infinity
    distance=Math.max(0,distance+(to-from)*speed/1000)
    from=to
  }
}
