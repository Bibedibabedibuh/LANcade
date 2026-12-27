import {applyShellLoss} from '../../public/kart95/track-core.js'
import {distance,racing} from './items.mjs'

// Try the rear fan first, then rotate it away from walls and gaps.
// Use world coordinates so mirrored tracks and spectator cameras agree.
export function landing(road,p,i,placed){
  const origin=p.heading??p.dir
  const side=(i%2?1:-1)*(road.mirror?-1:1)
  const angle=origin+Math.PI+side*(i<2?.62:1.55)
  for(const radius of [i<2?6:5,3,8,1.5,12]){
    for(let j=0;j<16;j++){
      const a=angle+side*(j%2?1:-1)*Math.ceil(j/2)*Math.PI/8
      const dx=Math.cos(a),dy=Math.sin(a)
      const point={x:p.x+dx*radius,y:p.y+dy*radius}
      const tile=road.surface(point.x,point.y)
      if(tile<64||tile>=96)continue
      if(placed.some(q=>distance(point,q)<7)||road.obstacles?.some(q=>distance(point,q)<6))continue
      let clear=true
      for(let d=1;d<radius;d++){
        const t=road.surface(p.x+dx*d,p.y+dy*d)
        if(t>=128||t>=32&&t<64){clear=false;break}
      }
      if(clear)return point
    }
  }
  // An airborne lightning victim can be over deep water. Use the
  // nearby racing line instead of leaving a pickup in the void.
  return road.safe(p.s-i*3)
}

export function spillCoins(r,p){
  const before=p.coins
  p.shellLoss=true
  applyShellLoss(p)
  dropCoins(r,p,before-p.coins)
}
export function dropCoins(r,p,count){
  const placed=r.looseItems?.slice()??[]
  for(let i=0;i<count;i++){
    const {x,y}=landing(r.road,p,i,placed)
    placed.push({x,y})
    r.looseCoins.push({x,y,fromX:p.x,fromY:p.y,owner:p.n,born:r.tick,land:r.tick+26+i*2})
  }
}

export function collectLooseCoins(r){
  r.looseCoins=r.looseCoins.filter(coin=>{
    const age=r.tick-coin.land
    if(age<0)return true
    if(age>=600)return false
    let best,d2=4
    for(const p of r.players){
      if(!racing(p)||p.air||p.spin||p.rocket||p.crush)continue
      if(p.n===coin.owner&&age<30)continue
      const d=distance(p,coin)
      if(d<d2){best=p;d2=d}
    }
    if(!best)return true
    delete best.coinLoss
    best.coins++
    best.coinPickup=r.tick
    best.coinPulse=12
    return false
  })
}
