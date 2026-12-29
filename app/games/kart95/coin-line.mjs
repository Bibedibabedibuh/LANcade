import {pickupCoin,racing} from './items.mjs'

// Select one wide bend. Test the ribbon at kart-width intervals, including
// the approach and exit. Never change ROM tiles or shared pickup slots.
export function coinLine(r){
  const {road,pickups}=r
  const lines=[]
  for(let s=65;s<road.length-45;s+=4){
    const diff=road.at(s+14).dir-road.at(s-14).dir
    const turn=Math.atan2(Math.sin(diff),Math.cos(diff))
    if(Math.abs(turn)<.22||Math.abs(turn)>1.65)continue
    for(const width of [7,5,3.5]){
      const outside=-Math.sign(turn)*width
      const coins=[-8,0,8].map(d=>road.at(s+d,outside))
      if(coins.some((a,i)=>i&&Math.hypot(a.x-coins[i-1].x,a.y-coins[i-1].y)>14))continue
      lines.push({s,outside,coins,score:width-Math.abs(Math.abs(turn)-.75)*4})
    }
  }
  const near=(a,b,d)=>Math.hypot(a.x-b.x,a.y-b.y)<d
  candidate:for(const {s,outside,coins} of lines.sort((a,b)=>b.score-a.score)){
    if(coins.some(a=>pickups.some(b=>near(a,b,3))))continue
    for(let i=-16;i<=16;i+=2){
      for(const lane of [outside-2,outside,outside+2,-Math.sign(outside)*2]){
        const p=road.at(s+i,lane),tile=road.surface(p.x,p.y)
        if(tile<64||tile>=80||road.obstacles?.some(b=>near(p,b,4)))continue candidate
      }
    }
    return {s,side:Math.sign(outside),offset:outside,coins}
  }
}

export function collectLine(r){
  const {line,road}=r
  for(const p of r.players){
    if(p.lineCoinsOnly&&r.tick-p.linePrize>=55)delete p.lineCoinsOnly
    if(!racing(p)||p.crush||p.rocket||p.air||p.spin||p.wrong||Math.abs(p.s-p.lap*road.length-line.s)>32)continue
    if(p.lineLap!==p.lap){p.lineLap=p.lap;p.lineMask=0}
    for(const [i,coin] of line.coins.entries()){
      if(p.lineMask&(1<<i)||Math.hypot(p.x-coin.x,p.y-coin.y)>2.25)continue
      p.lineMask|=1<<i
      pickupCoin(r,p)
      if(p.lineMask===7){
        p.linePrize=r.tick
        if(p.driftTurbo&&p.turbo<30&&p.turboLevel<=1){
          p.turbo=30;p.turboLevel=1
          delete p.lineCoinsOnly
        }else p.lineCoinsOnly=true
      }
    }
  }
}
