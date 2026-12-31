import * as T from '../triggerfriends/three.module.min.js'
import {Surface,foil,fairing} from './aero.js'
import {tile} from './art.js'

// The nose points down local -Z, as on the pilot's ship. Turn the whole
// craft at placement, so both intake lips and exhausts have the right rake.
export const families=['Interceptor','Phantom','Spectre','Vanguard']
export const fleetIndex=(g,lane)=>((g.i||0)*3+(g.j||0)+Math.floor(lane+.5))&3
// Negative channels are temporary paint slots resolved before GPU upload.
export const paint=new T.Color(-1,0,0),trim=new T.Color(-2,0,0),wear=new T.Color(-3,0,0)
export const dark='#1b2635',iron='#526272',rim='#bbcfdb',ice='#80edff'
const wings=[
 [[1.87,.19,.05,1.71,.19,.19],[.94,.26,.15,1.84,-.14,.44],[.21,.29,.12,1.5,-.22,.58],[-1.42,.12,.02,.43,-.1,.38]],
 [[1.63,.18,.07,1.45,.29,.3],[.85,.29,.12,1.85,-.16,.5],[-.26,.39,.01,1.47,-.15,.66],[-.66,.35,-.02,1.04,-.11,.12]],
 [[1.75,.16,.04,1.59,.48,-.41],[.75,.2,.11,1.87,.08,-.28],[-.61,.19,.18,1.8,-.25,.78],[-1.6,.21,.03,.77,-.11,.46]],
 [[1.74,.22,.07,1.72,.44,.28],[.81,.35,.15,1.85,-.05,.18],[-.27,.39,.1,1.67,-.23,.56],[-1.13,.37,-.01,1.39,-.22,.52]]
]
export function racer(f,l){
  const a=new Surface(),fork=f===1,heavy=f===3,bat=f===2
  const n=[4,8,12,16][l],rows=[3,6,9,13][l],r=heavy?.51:bat?.32:.38
  const end=fork?-.78:heavy?-2.01:bat?-2.19:-2.93
  const width=heavy?.78:bat?.68:.54
  a.loft([[0,0,1.91,.37,.27],[0,.06,.71,width,.42],[0,.02,-.35,width*.94,.34],
    [0,-.08,end*.82,width*.55,.17],[0,-.15,end,fork?.21:.069,.043]],n,rows,.64,paint,tile.vector)
  if(l){
    fairing(a,[[0,.19,1.33,.16,.11],[0,.46,.54,width,.83],[0,.35,-.46,width*.83,.45],
      [0,.16,fork?-.6:-1.17,.085,.025]],l===1?4:6,l===1?4:6,l===3?1:0,'#68bde7',0,tile.canopy)
  }
  for(const s of [-1,1]){
    const x=(heavy?1.09:fork?.94:bat?.81:.91)*s
    foil(a,s,wings[f],[1,2,4,6][l],l<2?1:2,[[trim,tile.edge],[paint,tile.kest+f],[trim,tile.blade]],rim,dark)
    const pod=[[x,0,1.95,r,r],[x,.03,1,r*1.16,r*1.04],[x,-.06,-.2,r*1.07,r*.9],
      [s*1.08,-.11,-.98,r*.88,r*.64],[s*1.12,-.16,-1.23,r*.65,r*.47]]
    if(fork)pod.push([s*.79,-.19,-2.62,.064,.05])
    a.loft(pod,n,l?rows:3,.69,trim,tile.nacelle)
    if(!l)continue
    const light=new T.Color(3.2,4.1,5.6)
    const lamp=s*(fork?1.365:1.12)
    a.loft([[lamp,-.104,-1.16,.19,.076],[lamp,-.107,-1.29,.17,.062],
      [lamp,-.12,-1.32,.161,.032]],l===1?4:8,l===1?1:2,.56,light)
    const wz=bat?.37:1.04
    a.loft([[s*1.65,.029,wz+.46,.067,.028],[s*1.68,-.076,wz,.116,.084],
      [s*1.59,-.106,wz-.39,.051,.056]],l===1?4:8,l===1?1:2,.65,new T.Color(3.9,.024,.006))
    a.lathe(x,0,1.95,r,[[1,-.14],[1,.09],[.73,.11],[.61,-.04]],n,iron)
    a.lathe(x,0,1.95,r,[[.73,.096],[.49,.12],[0,.11]],n,'#ff912b')
    if(!bat)a.loft([[s*1.42,.49,1.91,.045,.41],[s*1.25,.32,1.41,.067,.34],[s*1.12,.08,.56,.056,.11]],l===3?8:4,l===3?5:2,.66,paint,tile.band)
    if(l<2)continue
    // A flared silver rim around a real recessed fan, above each lance.
    const ax=s*1.02,ay=.14,az=-.91
    a.lathe(ax,ay,az,r*.68,[[.7,-.02],[.84,-.115],[1,-.08],[1.13,.24]],n,rim)
    a.lathe(ax,ay,az,r*.68,[[0,.04],[.74,.04],[.84,-.11]],n,dark)
    for(let i=0;i<8;i++)a.grid(1,1,(u,t)=>{
      const angle=Math.PI*i/4+u*.36+t*.54
      return [ax+Math.cos(angle)*r*.51*t,ay+Math.sin(angle)*r*.51*t,az+.03-.025*u]
    },iron,0,0,false)
    const shoulder=a.pos.length
    a.loft([[x,.23,1.8,.22,.14],[x,.34,.81,r*.91,.15],[ax,.32,-.46,r*.75,.1],[ax,.25,-.94,.12,.023]],8,5,.64,paint,tile.flash)
    // Wrap the decal directly over the crown of the loft. Duplicate
    // the same edges and diagonal so neither side cuts through the paint.
    a.grid(2,1,(_,__,i,j)=>{
      const p=shoulder+3*((i+2)*9+j+3)
      return [a.pos[p],a.pos[p+1]+.009,a.pos[p+2]]
    },'#ffffff',s>0?tile.number+f:tile.kest+f,0,false)
    if(l===3){
      a.lathe(x,0,1.95,r,[[1.04,-.11],[1.07,-.04],[1.07,.04],[1,.1]],20,rim)
      for(let j=0;j<4;j++)a.loft([[x,.46,.56+j*.19,.209,.036],[x,.491,.477+j*.19,.19,.017]],6,1,.62,iron)
      a.loft([[s*.36,-.21,1.7,.15,.13],[s*.42,-.26,.3,.22,.21],[s*.31,-.23,fork?-.49:-1.5,.07,.07]],8,6,.58,dark)
    }
  }
  return a
}
