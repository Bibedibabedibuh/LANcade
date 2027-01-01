import {coast} from './inertia.js'
import {sectorKit,action,lateral,clamp,smooth,mix} from './rules.js'

// Mass here is relative to the pilot. Negative longitudinal velocity
// denotes oncoming traffic. These values never feed back into race physics.
const stock={
  traffic:['carbon',1,-.39],convoy:['steel',6,.31],drone:['circuit',.19,0],
  cargo:['alloy',2,0],collapse:['concrete',4,0],rotor:['steel',2.4,0],
  wave:['plasma',1.8,-.44],laser:['plasma',.91,0],girder:['steel',4,0],
  block:['concrete',5,0],slide:['alloy',2.4,0],jump:['carbon',2,0],
  shutter:['steel',3,0],pipe:['hydraulic',2.5,0],gate:['alloy',2.8,0],
  press:['hydraulic',4,0],switch:['steel',2.6,0],iris:['alloy',3,0]
}
const kind=['block','block','block','cargo','drone','slide','jump',null,'laser',null,'shutter','pipe','gate','press','switch','switch',null,'iris']
export const materials=['steel','alloy','carbon','glass','concrete','circuit','hydraulic','plasma']
export function recordContact(p,h,x,y,t,sector,guard,protectedHit,near=false){
  const type=h.hazard||kind[h.k]
  if(!Object.hasOwn(stock,type))return
  const [material,mass,velocity]=stock[type]
  let lane=x
  if(h.closed.length){
    lane=h.closed[0]
    for(const l of h.closed)if(Math.abs(l-x)<Math.abs(lane-x))lane=l
  }
  const along=clamp((lane-x)/.68,-1,1)
  const steer=p.merge?0:Math.sign(p.to-x)*4*(p.sweep||0)*(1-(p.sweep||0))
  const side=Math.sign(along)||Math.sign(steer)||((h.j+p.slot)%2?1:-1)
  const high=action(h.k)==='C',low=action(h.k)==='J'||type==='collapse'
  const speed=(h.v||180)-velocity*216
  const edge=lateral(h.k)?Math.abs(along):low?clamp(y/1.13,0,1):p.low?.8:0
  const oblique=clamp(edge*.84+.16*Math.abs(steer),0,1)
  const strength=clamp((.36+speed/830)*Math.sqrt(1.46*mass/(mass+.64))*(1-.48*oblique),.21,1.25)
  const fatal=p.exit!=null
  const level=near?'near':fatal?'fatal':edge>.78||protectedHit?'graze':strength>.98?'heavy':'shield'
  const zone=high?'visor':low?'keel':type==='drone'?'engine':
    edge>.26?'wing':type==='traffic'||type==='block'?'nose':'tail'
  const seed=mix(h.tick,p.slot)
  p.contact={at:t,type,k:h.k,sector:sectorKit(sector),material,zone,side,x,y,lane,guard,level,seed,
    centre:type==='collapse'?Math.floor(h.d/8)*8+4:undefined,
    pan:clamp(along+.29*steer,-1,1),strength,steer,high,low,speed,
    family:((h.i||0)*3+(h.j||0)+Math.floor(lane+.5))&3}
  // Only a consumed shield leaves damage. Protection and near misses
  // never create a new persistent scar or overwrite the old one.
  if(guard&&!near&&!fatal)p.scar={zone,side,at:t}
}

export function intensity(c){
  const base=c.level==='fatal'?1:c.level==='heavy'?.8:c.level==='shield'?.56:c.level==='near'?.12:.26
  return base*(.68+.32*c.strength)
}
const ease=x=>smooth(clamp(x,0,1))
export function response(){
  const f={pit:{}}
  return (p,t,motion,velocity)=>{
    const c=p.contact
    if(!c||p.exit!=null&&Math.abs(c.at-p.exit)>1)return null
    const fatal=c.level==='fatal',near=c.level==='near'
    const age=t-(fatal?p.exit:c.at)
    if(age<0||age>=(fatal?70:54))return null
    const power=intensity(c),dir=c.side
    // A fatal close-up stretches the first 12 ticks, then catches up
    // before the existing transition to the results or next pilot.
    const a=motion&&fatal?(age<12?age*.64:age<36?7.68+(age-12)*1.18:age):age
    const punch=motion&&!near?power*ease((a+1)/3)*Math.exp(-a*.124):0
    const spring=punch*Math.cos(a*.34),dip=punch*Math.sin(a*.32)
    const lateral=dir*(.18+.82*Math.abs(c.pan))
    f.c=c;f.lane=p.x;f.age=a;f.real=age;f.fatal=fatal;f.power=power;f.near=near
    f.x=-lateral*spring*.58
    f.y=(c.low?.62:c.high?-.43:-.19)*spring
    f.pitch=(c.low?.34:c.high?-.19:-.31)*spring
    f.roll=-lateral*.36*spring+(c.type==='rotor'?dir*.37*dip:0)
    f.yaw=lateral*.23*spring-.14*c.steer*dip
    f.tilt=clamp(-lateral*.043*spring,-.043,.043)
    f.jolt=dip*.14
    f.back=fatal?0:-.65*punch
    f.travel=f.drift=f.eyeSide=f.trail=f.rise=f.speed=f.splitTime=0
    f.lift=.99+c.y
    if(motion&&fatal&&c.type!=='collapse'){
      const [,mass,v]=stock[c.type]
      const kph=velocity||c.speed+v*216
      coast(f,p,kph,mass,kph-v*216)
    }
    f.fov=motion&&!near?Math.min(5,power*5)*ease(a/3)*(1-ease((a-4)/13)):0
    f.fade=1-ease((a-26)/25)
    f.u=Math.min(1,a/5)
    f.drop=c.type==='collapse'?(fatal?Math.min(1,a/17)**2:Math.sin(Math.PI*Math.min(1,a/13))*.105):0
    f.split=fatal?(c.type==='collapse'?f.pit:f):null
    if(f.split===f.pit){
      const pit=f.pit
      pit.view='collapse';pit.width=2;pit.travel=0;pit.dir=dir;pit.x=(c.lane-p.x)*4*ease(a/12);pit.sector=c.sector
      pit.y=.99-f.drop*9;pit.age=a-17;pit.t=a;pit.u=Math.min(1,a/17);pit.scrape=-1
      pit.power=1-pit.u;pit.pitch=-.81*pit.u;pit.roll=dir*.45*pit.u
    }
    return f
  }
}
