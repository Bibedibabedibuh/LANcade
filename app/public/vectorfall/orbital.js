import {Surface,foil,fairing} from './aero.js'
import {tile} from './art.js'

// Orbital traffic shares the indexed PBR stream with the race fleet. One
// transform per craft keeps even the nozzle rings rigid through a bend.
export const vessels=['RelayCourier','RelaySurveyor','RelayHauler']
const ceramic='#edf4f6',gun='#222e43',metal='#8b9db6',copper='#ff871a',blue='#3878d3'
const sides=[-1,1]
const courier=[
  [3.65,.69,.11,4.35,.35,.32],[2.67,.82,.22,4.51,.27,.54],
  [.32,.8,.07,3.54,.12,1.3],[-2.65,.44,-.06,1.03,-.08,.44]
]
const surveyor=[
  [3.62,.63,.1,3.57,.14,.18],[2.82,.81,.21,4.73,.11,-.81],
  [.46,.88,.18,4.99,.41,-.38],[-1.68,.74,.07,2.95,.09,.38]
]

// The inventory material reserves uv1.x in (1.5,3) for luminous inserts.
export function emitter(a,first){
  for(let i=first;i<a.detail.length;i+=2)a.detail[i]=2
}
function drive(a,x,y,rear,r,length,n,detail,paint){
  const nose=rear-length
  a.loft([[x,y,rear,r*.83,r*.82],[x,y,rear-length*.29,r*1.04,r],
    [x,y,nose+.74,r*.93,r*.93],[x,y,nose,r*.74,r*.69]],n,detail?5:3,.74,paint,tile.nacelle)
  a.lathe(x,y,rear,r,[[.92,-.39],[1,.06],[.81,.32],[.56,.31],[.46,.06]],n,gun)
  const lit=a.detail.length
  a.lathe(x,y,rear,r,[[.58,.27],[.39,.33],[0,.26]],n,'#83fbff')
  emitter(a,lit)
  if(!detail)return
  a.lathe(x,y,nose,r,[[.91,.28],[.84,-.09],[.56,-.11]],n,metal)
  a.lathe(x,y,nose,r,[[.58,-.12],[0,-.07]],n,gun)
  a.lathe(x,y,rear,r,[[1.04,-.48],[1.04,-.24],[1,-.18]],n,ceramic)
  if(detail>1)for(let k=0;k<4;k++){
    const z=rear-length*.49+k*.28
    a.loft([[x,y+r*.92,z,.29*r,.085],[x,y+r*.94,z-.15,.32*r,.062]],4,1,.6,gun)
  }
}
function cockpit(a,h,z,w,n,detail){
  a.loft([[0,h,z+1.84,w*.58,.29],[0,h+.25,z+.47,w,.56],
    [0,h,z-1.42,w*.83,.38],[0,h-.23,z-2.03,w*.42,.23]],n,detail?6:3,.65,gun,tile.canopy)
  if(!detail)return
  fairing(a,[[0,h+.44,z+1.14,w*.57,.21],[0,h+.58,z+.29,w,.33],
    [0,h+.48,z-.88,w,.24],[0,h-.04,z-1.93,w*.48,.18]],6,5,0,'#83cbfa',0,tile.canopy)
  const lit=a.detail.length
  a.loft([[0,h+.04,z-1.78,w*.63,.077],[0,h-.02,z-1.99,w*.47,.055]],6,1,.6,'#82e5ff')
  emitter(a,lit)
}

// A recessed rear hatch and service ribs read even during an overtake.
function hatch(a,rear,scale,detail){
  const w=scale,h=scale*.64
  a.loft([[0,0,rear+.19,w,h],[0,0,rear-.16,w*1.1,h*1.12]],8,1,.43,gun,tile.vents)
  if(!detail)return
  for(const s of sides){
    a.loft([[s*w*.49,0,rear+.23,w*.43,h*.77],[s*w*.49,0,rear+.18,w*.43,h*.77]],
      8,1,.54,metal,tile.grate)
    const lit=a.detail.length
    a.loft([[s*w*.89,h*.59,rear+.26,w*.065,h*.34],[s*w*.89,h*.59,rear+.19,w*.065,h*.34]],4,1,.5,'#ff4322')
    emitter(a,lit)
  }
}
function shuttle(a,scout,n,detail){
  const paint=scout?blue:copper
  a.loft([[0,.06,3.83,.77,.58],[0,.17,2.37,1.36,.91],
    [0,.03,-.43,1.26,.78],[0,-.21,-3.04,.94,.46],
    [0,-.32,-5.62,scout?.54:.17,.13]],n,detail?8:4,.64,ceramic,tile.vector)
  cockpit(a,.63,-.99,.89,n,detail)
  hatch(a,3.83,.77,detail)
  for(const s of sides){
    const x=s*3.48
    foil(a,s,scout?surveyor:courier,detail?3:1,1,
      [[paint,tile.band],[ceramic,tile.blade],[paint,tile.edge]],metal,gun)
    drive(a,x,.06,4.62,.74,scout?6.92:4.96,n,detail,paint)
    a.loft([[x+s*.43,1.11,4.23,.09,1.13],[x+s*.23,.78,3.04,.15,.86],
      [x,.51,1.64,.18,.19]],detail?6:4,detail?4:2,.61,ceramic,tile.band)
    if(!detail)continue
    // Recessed belly keel, twin skids and a segmented ventral strip.
    a.loft([[s*.57,-.44,3.49,.18,.13],[s*.81,-.64,1.36,.21,.23],
      [s*.66,-.67,-2.36,.18,.19],[s*.32,-.51,-4.13,.061,.084]],6,5,.54,gun,tile.vents)
    a.loft([[s*.86,-.68,1.64,.11,.08],[s*.81,-.75,-.53,.14,.08],[s*.71,-.73,-1.62,.085,.058]],4,3,.6,paint)
    a.loft([[s*.92,.17,3.83,.39,.28],[s*1.21,.38,1.14,.42,.49],
      [s*.78,.08,-2.83,.21,.22],[s*.42,-.22,-4.29,.09,.09]],6,5,.64,paint,tile.flash)
    const lit=a.detail.length
    const beacon=scout?-2.45:-.48
    a.loft([[x,.14,beacon+.06,.39,.13],[x,.13,beacon-.06,.34,.12]],6,1,.61,'#caffff')
    emitter(a,lit)
  }
}

function hauler(a,n,detail){
  a.loft([[0,0,7.36,1.68,1.15],[0,.19,4.56,2.23,1.52],
    [0,0,-4.65,2.19,1.47],[0,.07,-7.12,1.62,1.18],
    [0,-.1,-8.05,1.27,.64]],n,detail?8:4,.47,metal,tile.bulkhead)
  cockpit(a,1.27,-4.56,1.75,n,detail)
  hatch(a,7.36,1.61,detail)
  if(detail){
    // Docking collar, running lights and the bridge's rangefinder.
    a.loft([[0,-.08,-7.84,1.31,.61],[0,-.09,-8.21,1.11,.48]],8,1,.58,gun,tile.grate)
    a.lathe(0,-.08,-8.17,.42,[[.99,.11],[1,-.19],[.77,-.21],[.72,-.06]],n,metal)
    for(const s of sides){
      a.loft([[s*1.41,.63,-6.11,.48,.21],[s*1.26,.51,-7.53,.39,.19],
        [s*.82,.28,-8.23,.23,.14]],6,3,.6,copper,tile.stripe)
      const lit=a.detail.length
      a.loft([[s*.82,.18,-8.21,.17,.08],[s*.82,.17,-8.27,.14,.07]],6,1,.6,'#cbfaff')
      emitter(a,lit)
    }
  }
  a.loft([[0,1.05,6.82,.86,.46],[0,1.59,3.3,1.26,.55],
    [0,1.38,-2.71,1.11,.29]],6,4,.56,ceramic,tile.grate)
  for(const s of sides){
    const x=s*3.1
    drive(a,x,0,7.12,1.12,13.19,n,detail,gun)
    const bays=detail?4:1
    for(let i=0;i<bays;i++){
      const rear=5.28-10.45*i/bays,front=rear-10.45/bays+.12
      a.loft([[x,.16,rear,.98,.98],[x,.16,rear-.16,1.19,1.34],
        [x,.16,front+.16,1.19,1.34],[x,.16,front,.98,1.05]],
        8,3,.43,i===2?ceramic:copper,tile.jacket)
      if(!detail)continue
      a.loft([[x,.12,front+.26,1.25,1.41],[x,.12,front+.13,1.25,1.41]],8,1,.42,gun,tile.metal)
      const lit=a.detail.length
      a.loft([[x+s*1.21,.23,front+.66,.063,.17],[x+s*1.21,.23,front+.39,.063,.17]],4,1,.6,'#ffb438')
      emitter(a,lit)
    }
    if(detail){
      a.loft([[s*1.56,-.88,6.86,.24,.14],[s*1.73,-1.21,4.53,.31,.22],
        [s*1.73,-1.21,-4.86,.31,.22],[s*1.22,-.92,-7.14,.24,.16]],6,5,.57,gun,tile.conduit)
      for(let k=0;k<4;k++){
        const z=4.2-k*2.67
        a.loft([[s*.86,-1.31,z,.67,.15],[s*.86,-1.31,z-.26,.67,.15]],6,1,.54,metal,tile.grate)
      }
    }
    if(detail)a.loft([[s*1.57,1.13,6.68,.13,1.41],[s*1.57,1.06,5.47,.19,1.29],
      [s*1.57,1.24,3.41,.2,.26]],6,4,.6,ceramic,tile.edge)
  }
}

export function orbitalHull(id,detail){
  const a=new Surface(),n=[6,8,12][detail]
  if(id===vessels[2])hauler(a,n,detail)
  else shuttle(a,id===vessels[1],n,detail)
  return a
}
