import {screenPoint} from './scene3d.js'

// Shots advance on the interpolated race clock. Paused packets must not
// rotate the camera around a stationary snapshot or skip an entire cut.
const shots=[
  ['front',174],['side',156],['trackside',120],['orbit',288],['rear',198],['side',150]
]
const tau=2*Math.PI
const shortest=a=>Math.atan2(Math.sin(a),Math.cos(a))

function rig(name,x,y,yaw,distance,foot,f,vanish){
  const cos=Math.cos(yaw),sin=Math.sin(yaw)
  return {name,x:x-distance*cos,y:y-distance*sin,yaw,cos,sin,
    f,fx:f*.85,vanish,horizon:vanish+3,height:(foot-vanish)*distance/f}
}

// A fixed elevated camera looks at a point on the upcoming stretch.
// Its heading and position stay locked even if the kart starts turning.
function trackside(p,road,side){
  const aim=road.at(p.s+20,p.side||0)
  return rig('trackside',aim.x,aim.y,aim.dir+Math.PI+side*.36,54,164,385,18)
}
// The result is already locked. Use a display-only kart so the
// celebration can continue without moving the finish or changing ranks.
export function victoryCamera(p,t,reduced){
  const progress=reduced?1:1-(1-Math.min(1,t/.74))**3
  return rig('victory',p.x,p.y,p.dir+Math.PI-(1-progress)*1.48,
    25-10*progress,181,535,65)
}
export function spectatorCamera(){
  let index=-1,start,last,driver,heading,side,station,origin
  function reset(){
    index=-1
    station=null
  }
  function due(tick){
    return index<0||tick<last||tick-start>=shots[index][1]
  }
  function begin(p,road,tick){
    index=(index+1)%shots.length
    start=last=tick
    driver=p.id
    side=(road.mirror?-1:1)*(index===5?-1:1)
    origin=heading=p.dir
    station=shots[index][0]==='trackside'?trackside(p,road,side):null
  }
  function sample(p,road,tick,width){
    if(due(tick)||driver!==p.id)begin(p,road,tick)
    if(station){
      const pt=screenPoint({...station,w:width},p.x,p.y)
      // A sharp bend, spin or rescue can take the driver out of frame
      // earlier than expected. Cut instead of panning the fixed camera.
      if(pt&&pt.u>width*.17&&pt.u<width*.82&&pt.v>94&&pt.v<218&&!p.rescue){
        last=tick
        return station
      }
      begin(p,road,tick)
    }
    const [name,duration]=shots[index]
    const t=(tick-start)/duration,dt=tick-last
    last=tick
    if(!p.spin&&!p.shellSpin&&!p.rescue)heading+=shortest(p.dir-heading)*(1-Math.exp(-dt/6))
    const {x,y}=p
    if(name==='orbit'){
      const sweep=t*t*(3-2*t)
      return rig(name,x,y,origin+side*tau*sweep,33+7*Math.sin(Math.PI*t),185,530,43)
    }
    if(name==='side'){
      const lead=Math.min(4,width/110)
      return rig(name,x+lead*Math.cos(heading),y+lead*Math.sin(heading),
        heading+side*(Math.PI*.42+.16*t),32,186,532,59)
    }
    if(name==='front')return rig(name,x,y,heading+Math.PI+side*(.21-.26*t),34-6*t,194,548,62)
    return rig(name,x,y,heading+side*(.22-.38*t),42-9*t,208,545,33)
  }
  return {reset,due,sample}
}
