import {turnUnit} from './physics.js'

// $1C20 is the bottom of the cloud in 8.8 coordinates. Sum the
// acceleration on each leg so late joiners see the same pose. OBJ
// changes become visible one display frame after the WRAM update.
export function startSignal(tick,smooth=false){
  const t=tick-1
  if(t< -335||t>102)return null
  const steps=(from,count)=>Math.max(0,Math.min(count,t-from))
  const a=steps(-335,32),b=steps(-303,81),c=steps(38,47),d=steps(85,17)
  const bottom=-4096+128*a+2*a*(a+1)+256*b-2*b*(b+1)-68*c-2*c*(c+1)-256*d+2*d*(d+1)
  const stage=t< -158?0:t< -93?1:t< -28?2:3
  return {top:(smooth?bottom/256:bottom>>8)-32,stage}
}

// $85:DC5C. A new acceleration starts when each leg reaches its
// limiting velocity. Coordinates are kept in signed 8.8 until projection.
export function finishFlag(age){
  if(age<1||age>242)return null
  const n=Math.max(0,age-2)
  const leg=k=>Math.max(0,n-k)
  const ramp=t=>t*(t+1)
  const x=38*256+ramp(n)-2*ramp(leg(128))
  const y=-16*256+2*ramp(n)-4*ramp(leg(64))+4*ramp(leg(192))
  return {x,y,frame:[0,1,2,1,2,1][Math.floor((age-1)/17)%6]}
}

// The first front/celebration swap is latched on an odd display field.
// At release the SNES clock is 337, so an odd race tick is even there.
export function victoryPose(p){
  const elapsed=p.finishAge!=null?p.finishAge-70:p.rank===1?(p.duelAge??p.gpAge??p.winAge)-66:-1
  return elapsed>=0&&!!((elapsed+(p.finishTick&1))&16)
}

// The two upper-screen score labels start one pixel to the left.
// Each LAN race is a separate match with one decision.
export function duelTiles(p,draw){
  if(p.duelAge==null||p.duelAge<10)return
  const won=p.duelLead??(p.rank===1)
  const pair=(x,i,j=i+1)=>{draw(x,52,i);draw(x,60,j)}
  const text=won?[0,2,4]:[6,8,10,12]
  text.forEach((v,i)=>pair(72+i*8,v))
  pair(108,15,36)
  const offset=p.n===2?1:0
  draw(143+offset,43,37)
  draw(167+offset,43,38)
  pair(144,won?18:16)
  draw(152,57,14)
  pair(168,won?16:18)
}

// The OBJ page reveals one eight-pixel tile per step, including
// the two quotation marks in each time. The best lap and total pulse.
export function finishTiles(p,draw){
  const age=p.finishAge
  if(age==null||age<248)return
  let remaining=age-247
  const highlight=1+((p.finishTick+age)&15)
  function strip(x,y,tiles,phase=0){
    for(const tile of tiles){
      if(remaining--<=0)return
      draw(x,y,tile,phase)
      x+=8
    }
  }
  function time(ms,y,phase){
    const t=Math.floor(ms/10)
    const digit=place=>8+Math.floor(t/place)%10
    strip(112,y,[digit(6000),19,8+Math.floor(t/1000)%6,digit(100),20,digit(10),digit(1)],phase)
  }
  strip(100,p.splits.length>5?9:21,[0,1,2,3,4,5,6,7])
  const first=37+Math.round((5-p.splits.length)*4.5)
  for(const [i,ms] of p.splits.entries()){
    strip(88,first+i*9,[18,9+i])
    time(ms,first+i*9,p.best>0&&i===p.splits.indexOf(p.best)?highlight:0)
  }
  const line=first+p.splits.length*9-1
  strip(80,line,[21,22,23,24,25,26,27,28,29,30,31,32])
  strip(80,line+8,[33,34,35])
  time(p.finish,line+8,highlight)
}

// $80:9E29, $80:B0B1. Check one driver every eighth field. The
// original uses different limits to set and clear the warning.
function direction(p,road){
  if(p.guideClock%8||p.guideClock>=248||p.air||p.spin||p.skidSpin||p.water||p.waterExit)return
  const target=road.bearing(p)
  if(target==null)return
  const facing=16384+Math.round((p.dir/turnUnit+(p.faceOffset||0))*(road.mirror?-1:1))
  const error=Math.abs((target-facing)<<16>>16)
  if(error>=0x7000)p.wrong=true
  else if(error<0x3000)p.wrong=false
}

// $85:DC26 and $85:DDFF. Keep screen coordinates in 8.8 fixed point,
// independent of the frame rate and of the driver's world coordinates.
function advance(o){
  o.vx+=o.ax;o.vy+=o.ay
  if(Math.abs(o.vx)>=128&&o.vx*o.ax>0)o.ax=-o.ax
  if(Math.abs(o.vy)>=128&&o.vy*o.ay>0)o.ay=-o.ay
  o.x+=o.vx;o.y+=o.vy
}

export function updateGuide(p,road){
  if(!road.bearing||p.bot!=null||road.arena)return
  p.guideClock=((p.guideClock||0)+1)&255
  if(p.rescue||p.rocket){
    p.wrong=false;p.warning=null;p.waterDelay=0
    return
  }
  if(p.water===1)p.waterDelay=0
  direction(p,road)
  const yielding=p.water>=(p.gbaDriver!=null?62:141)
  const needed=p.wrong&&!yielding&&!p.lakituExit
  if(!p.warning){
    if(needed)p.warning={age:0,x:38*256,y:-16*256,vx:256,vy:416,ax:1,ay:4}
    return
  }
  // Prediction starts with a shallow copy of the server state.
  const o=p.warning={...p.warning,age:p.warning.age+1}
  if(o.leaving){
    o.x+=o.vx;o.y-=512
    if(o.y< -16*256){
      p.warning=null
      if(yielding)p.waterDelay=p.water-(p.gbaDriver!=null?63:142)
    }
    return
  }
  if(o.age>3)advance(o)
  if(!needed)o.leaving=true
}
