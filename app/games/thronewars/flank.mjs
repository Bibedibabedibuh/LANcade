import {navigation} from './hero-roads.mjs'

// A fighter behind the front rank probes a short arc to either side. Use
// actual positions (including those already moved this step) as reservations.
const turns=[0,.48,-.48,.93,-.93,1.32,-1.32,1.64,-1.64]
export function approach(w,u,goal,speed){
  const angle=Math.atan2(goal.y-u.y,goal.x-u.x)
  const near=[]
  for(const other of w.units){
    if(other===u||other===goal||!other.hp)continue
    const x=other.x-u.x,y=other.y-u.y
    if(x*x+y*y>72*72)continue
    near.push({x,y,r:other.kind===5?(other.team===u.team?43:36):27})
  }
  w.navigation??=navigation(w.map,w.land)
  const side=u.flankUntil>w.tick?u.flank:(u.id%2?1:-1)
  let score=Infinity,best
  for(const turn of turns){
    const heading=angle+turn*side,dx=Math.cos(heading),dy=Math.sin(heading)
    const x=u.x+dx*speed,y=u.y+dy*speed
    if(!w.navigation.open({x,y}))continue
    let cost=Math.abs(turn)*8+(turn<0&&u.flankUntil>w.tick?7:0)
    for(const v of near){
      const forward=v.x*dx+v.y*dy
      if(forward<=0)continue
      const t=Math.min(30,forward)
      const gap=(v.x-dx*t)**2+(v.y-dy*t)**2
      if(gap<(v.r+2)**2)cost+=((v.r+2)**2-gap)*.09
    }
    if(cost<score){
      best={x,y,heading,turn}
      score=cost
      if(!cost)break
    }
  }
  if(!best)return
  if(best.turn){
    u.flank=side*Math.sign(best.turn)
    u.flankUntil=w.tick+9
  }
  u.angle=best.heading
  u.x=best.x;u.y=best.y;u.walk+=speed
}
