import {main,position,radius,snowLine,rampRise,branches,count,guardRail,trailEdge} from '../../public/funtracks/alpine.js'
import {groundSampler,trailHeight,landscape,valleyRandom,grassReach} from '../../public/funtracks/alpine-land.js'
import {inBog} from '../../public/funtracks/alpine-traps.js'

let valley
export function prepareValley(){
  return valley??=groundSampler(landscape(valleyRandom()))
}
export function grassHeight(x,z){
  return prepareValley()(x,z)
}

// Five nearby sections on the nearer side of the car. Use exactly the
// endpoints drawn by alpine-art, including the missing waterfall railing.
export const inputStride=9+5*4,motionStride=19
export function writeBarriers(p,input,offset){
  if(Math.abs(p.side)<30)return 0
  const side=Math.sign(p.side),node=Math.floor(p.index)
  let n=0
  for(let j=node-2;j<=node+2;j++){
    const i=(j%count+count)%count
    if(!guardRail(i,side,p.short))continue
    const a=p.short?trailEdge(i,side):position(main[i],side*radius)
    const b=p.short?trailEdge(i+1,side):position(main[(i+1)%count],side*radius)
    input.set([a[0],a[2],b[0],b[2]],offset+4*n++)
  }
  return n
}

// Keep the diagonal and vertex order of the road quad in alpine-art.js.
// Interpolate the lateral coordinate as well as elevation, including bends.
const strips=main.map((road,i)=>{
  const next=main[(i+1)%count]
  const a=[...position(road,-radius),-radius,i],b=[...position(road,radius),radius,i]
  const c=[...position(next,radius),radius,i+1],d=[...position(next,-radius),-radius,i+1]
  return [[a,b,c],[a,c,d]]
})
const pavement=groundSampler(strips,(a,b,c,s,t,y)=>{
  const interpolate=k=>a[k]+(b[k]-a[k])*s+(c[k]-a[k])*t
  const side=interpolate(3)
  return {y:y+rampRise(interpolate(4),side),code:y>snowLine?4:Math.abs(side)>131?1:0}
})

function contact(x,z,branch,meadow){
  const road=pavement(x,z)
  if(road)return road
  if(meadow){
    const y=grassHeight(x,z)
    if(y!=null)return {y,code:1}
  }
  if(!branch)return null
  const y=trailHeight(branch,x,z)
  return y==null?null:{y,code:y>snowLine?4:1}
}

// Equivalent of the original wall surface code at an integer wheel sample.
// Test finite segments so a missing railing stays open even at a bend.
function crossesRail(x,z,wx,wz,rails){
  const dx=Math.trunc(wx)-x,dz=Math.trunc(wz)-z
  for(let i=0;i<rails.length;i+=4){
    const ax=rails[i]-x,az=rails[i+1]-z
    const ex=rails[i+2]-rails[i],ez=rails[i+3]-rails[i+1]
    const det=dx*ez-dz*ex
    if(!det)continue
    const t=(ax*ez-az*ex)/det,s=(ax*dz-az*dx)/det
    if(t>=0&&t<=1&&s>=0&&s<=1)return true
  }
  return false
}

// Check the full spread before integration, then resample all four heights
// at half spread on a miss. Only a wall enables the native impulse later.
export function wheelContacts(p,x,z,y,obstacles,yaw=p.yaw,speed=p.speed,rails=null){
  const {corners,lastContact}=p
  if(lastContact&&(p.flight||p.lift||p.leap||p.drop))return lastContact
  const at=(p.index%count+count)%count
  const meadow=!p.short&&grassReach(at,Math.sign(p.side))>0
  const branch=p.short?p.branch:branches.find(b=>at>=b.from-3&&at<=b.to+3)
  const u=Math.cos(yaw),v=Math.sin(yaw)
  const spread=1+Math.abs(speed)/220
  const heights=[],codes=[]
  let scale=1,wall=false
  for(;scale>=.5;scale-=.5){
    let retry=false
    for(let j=0;j<4;j++){
      const a=corners[2*j]*spread*scale,b=corners[2*j+1]*spread*scale
      const wx=x+a*u-b*v,wz=z+a*v+b*u
      if(scale===1&&rails&&crossesRail(x,z,wx,wz,rails))wall=true
      if(wall&&scale===1)break
      const hit=contact(wx,wz,branch,meadow)
      if(!hit&&scale===1){retry=true;continue}
      // The jump lip and the open bridge edge may have no triangle below
      // a tyre. Leave takeoff and falling to the track's ballistic rules.
      heights[j]=hit?.y??y
      codes[j]=hit?.code??lastContact?.codes[j]??(y>snowLine?4:p.short?1:0)
      if(obstacles&&p.short&&inBog(wx,wz))codes[j]=2
    }
    if(scale===.5||(!retry&&!wall))break
  }
  // The original simulation computes both tilt angles from these heights.
  return {codes,heights,probeMode:wall?2:scale<1?1:0,pitch:p.pitch??0,roll:p.roll??0}
}
