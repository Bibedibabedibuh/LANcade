// Track furniture is drawn in world metres. Keep the tyres and the running
// surface on the physics profile, with all structural depth below that line.
import {ground,water,WHEELBASE,RADIUS} from './physics.js'
import {shape,line,circle,noise,fade} from './vector.js'

const ink='#101d34',frost='#f1fcff',steel='#6688a1'
const red=['#ff5036','#a31d37','#ff9d59','#fff9de']
const green=['#49f5c2','#087e85','#b4ffdf',ink]

function mast(g,h){
  line(g,ink,.12,[0,0,0,-h-.07])
  line(g,steel,.068,[0,0,0,-h-.07])
  line(g,'#c8e5ee',.027,[-.021,0,-.021,-h-.07])
  shape(g,ink,[-.12,.03,-.08,-.42,.08,-.42,.12,.03])
  shape(g,steel,[-.08,-.03,-.05,-.38,.015,-.38,.03,-.03])
  for(const y of [-.47,-h-.03]){
    line(g,ink,.095,[-.05,y,.05,y])
    line(g,'#ffd267',.045,[-.04,y-.012,.04,y-.012])
  }
}

// The sleeve is fixed to the mast. Both the cloth and its printed chevrons
// sample the travelling fold at their own horizontal position.
export function pennant(g,x,h,time,passed,kind='checkpoint'){
  const small=kind==='target'
  const [base,shade,light,print]=passed?green:red
  const phase=time*Math.PI*1.25+x*.7
  g.save()
  g.translate(x,-ground(x))
  mast(g,h)
  g.translate(0,-h)
  if(small)g.scale(.67,.65)
  const cloth=points=>{
    const out=[]
    for(let i=0;i<points.length;i+=2){
      const u=points[i],v=points[i+1],wave=phase*2-4.1*u
      const lift=.108*Math.sin(wave)+.038*Math.sin(phase-2*u)
      const bend=Math.min(1,u*1.35)
      out.push(u+u*.026*Math.sin(wave),v+u*.043+bend*(lift+(v-.39)*.06*Math.cos(wave)))
    }
    return out
  }
  const hem=cloth(small?[0,0,.4,.06,.8,.16,1.42,.36,.8,.56,.4,.68,0,.74]:
    [0,0,.3,0,.6,0,.9,0,1.2,0,1.58,0,1.2,.39,1.58,.78,1.2,.78,.9,.78,.6,.78,.3,.78,0,.78])
  shape(g,base,hem,ink,small?.06:.04)
  g.save()
  g.clip()
  shape(g,shade,cloth([0,.53,.45,.65,.82,.59,1.2,.39,1.65,.78,1.55,.91,0,.91]))
  shape(g,light,cloth([0,0,.4,-.08,.96,0,1.64,-.08,1.3,.12,.61,.08,.23,.18]))
  shape(g,'#681b411f',cloth([.25,0,.57,0,.38,.78,.08,.78]))
  if(kind==='start'){
    const [a,b,c,d]=cloth([.19,.39,1.05,.39])
    g.save()
    g.translate(a,b)
    g.transform((c-a)/86,(d-b)/86,0,.01,0,0)
    g.fillStyle=ink
    g.font='900 38px sans-serif'
    g.textBaseline='middle'
    g.fillText(x+' m',0,1,86)
    g.restore()
  }else if(!small){
    for(const a of [.28,.69]){
      const arrow=cloth([a,.14,a+.19,.14,a+.42,.39,a+.19,.64,a,.64,a+.22,.39])
      shape(g,print,arrow)
      shape(g,passed?'#375671':'#ffce98',cloth([a+.22,.39,a+.42,.39,a+.19,.64]))
    }
    shape(g,light,cloth([1.13,.13,1.43,.04,1.2,.31]))
  }else{
    shape(g,print,cloth([.26,.19,.56,.37,.26,.56,.38,.37]))
  }
  g.restore()
  line(g,ink,.045,[.11,0,.11,small?.71:.77])
  for(const y of [.09,.64])circle(g,.058,y,.032,frost,ink,.012)
  g.restore()
}

function girder(g,a,b,x,y){
  line(g,ink,.16,[a,b,x,y])
  line(g,'#45627d',.107,[a,b,x,y])
  line(g,'#95b3c9',.029,[a-.023,b-.029,x-.023,y-.029])
}

// All landscapes share the same 15 ramps. Cache their contours in metres,
// not screen pixels, so the warning paint stays sharp at every camera zoom.
const rails=new WeakMap()
function railProfile(r,n){
  if(rails.has(r))return rails.get(r)
  const {x,end}=r
  const edge=depth=>{
    const points=[]
    for(let i=0;i<=n*6;i++){
      const u=x+(end-x)*i/(n*6)
      points.push(u,depth-ground(u))
    }
    return points
  }
  const count=Math.round((end-x)/.67),pitch=(end-x)/count
  const point=(u,depth)=>[u,depth-ground(u)]
  const stripes=Array.from({length:count},(_,i)=>{
    const a=x+i*pitch,b=a+pitch*.52,d=pitch*.33
    const top=[...point(b+d,.06),...point(a+d,.06)]
    return [
      [...point(a,.285),...point(b,.285),...top],
      [...point(a,.285),...point(b+d*.56,.16),...top],
      [...point(a+d,.073),...point(b+d,.073)]
    ]
  })
  const base=.4-ground(x)
  const profile={base,outline:[...edge(0),end,base,x,base],core:edge(.195),
    upper:edge(.165),lower:edge(.22),seam:edge(.33),rim:edge(.023),stripes}
  rails.set(r,profile)
  return profile
}

export function ramp(g,r,theme){
  const {x,end}=r
  const n=Math.ceil((end-x)/1.55),span=(end-x)/n
  const rail=railProfile(r,n),base=rail.base
  g.save()
  shape(g,ink,rail.outline)
  g.clip()
  for(let i=0;i<n;i++){
    const u=x+i*span,v=u+span,a=.34-ground(u),b=.34-ground(v)
    // Alternating recessed plates behind the steel web.
    shape(g,theme.soil[1],[u,a-.1,v,b-.1,v,base,u,base])
    shape(g,'#0c193991',[u,a-.1,v,b-.1,i%2?v:u,base])
    shape(g,'#abdcff16',[u,a,v,b,v,b+.18,u,a+.45])
    if(base-b>.29){
      if(i%2)girder(g,u,a,v,base)
      else girder(g,u,base,v,b)
      girder(g,v-.07,b,v-.07,base)
      shape(g,'#354e68',[v-.34,base,v-.18,base-.17,v,base-.2,v,base])
      circle(g,v-.1,base-.105,.047,'#96b6c8',ink,.02)
    }
  }
  line(g,ink,.12,[x,base-.04,end,base-.04])
  line(g,steel,.025,[x,base-.08,end,base-.08])
  // One continuous rail. Stripes do not restart at the support joints.
  line(g,ink,.39,rail.core)
  line(g,'#35475d',.23,rail.upper)
  line(g,'#162439',.13,rail.lower)
  for(const [shadow,face,bevel] of rail.stripes){
    shape(g,'#ffa024',shadow)
    shape(g,'#ffda45',face)
    line(g,'#fff3a7',.023,bevel)
  }
  line(g,'#56728c',.037,rail.seam)
  line(g,theme.rim,.055,rail.rim)
  for(let i=1;i<=n;i++){
    const u=x+span*i-.08,v=.34-ground(u)
    circle(g,u,v,.068,ink)
    circle(g,u-.01,v-.01,.036,'#c4deed')
  }
  g.restore()
}

// Lift reflected sky colours out of a dark cutaway, with a bright shallow
// lip. The two banks stay pinned to the exact bounds of the ford.
function surface(x,phase){
  const w=Math.min(1,x-water.start,water.end-x)
  return w*(.035*Math.sin(x*3.1-phase)+.021*Math.sin(x*7+phase*2)-.024)
}
export function ford(g,t,theme){
  const {start,end}=water,phase=t*Math.PI*1.25
  const [bed,deep,blue,glint]=theme.water
  const ridge=[],floor=[]
  for(let i=0;i<=90;i++){
    const u=start+(end-start)*i/90
    ridge.push(u,surface(u,phase))
    const v=start+end-u
    floor.push(v,-ground(v)+.3*Math.min(1,v-start,end-v))
  }
  g.save()
  shape(g,fade(g,-.06,.58,glint,deep,bed),[...ridge,...floor])
  g.clip()
  for(let i=0;i<24;i++){
    const x=start+.64*i,d=.31+noise(i)*.24
    shape(g,i%2?deep:bed,[x-.56,.61,x+.13,d,x+.94,.62])
    shape(g,'#defbff33',[x-.54,.61,x+.13,d,x-.04,d+.19])
    const shift=.22*Math.sin(phase+2*i),u=x+shift,v=.105+noise(i-7)*.08
    shape(g,blue,[x-.68,-.08,x+.68,-.08,u+.3,v-.06,u-.63,v+.04])
    shape(g,glint,[u-.42,v,u+.16,v-.08,u+.43,v-.055,u-.11,v+.015])
    shape(g,'#f0ffff77',[x-.54,v+.06,x+.11,v-.01,x+.21,v,x-.17,v+.05])
  }
  for(let i=0;i<18;i++){
    const x=start+noise(i+9)*(end-start)+.21*Math.sin(phase+i)
    const v=.12+noise(i+2)*.24+.03*Math.sin(phase+i)
    shape(g,i%3?glint:frost,[x-.25,v,x+.33,v-.021,x+.13,v+.024])
  }
  g.restore()
  line(g,glint,.06,ridge)
  for(let i=0;i<16;i++){
    const u=start+.4+i*.92+.12*Math.sin(phase+i)
    const v=surface(u,phase)
    shape(g,frost,[u-.28,v+.01,u,v-.04,u+.28,v-.005,u+.06,v+.032])
  }
  for(const bank of [start,end]){
    const s=bank===start?1:-1
    for(let i=0;i<4;i++){
      const u=bank+s*(i*.24-.1),v=-ground(u)
      shape(g,theme.soil[3],[u-s*.22,v+.14,u,v+.02,u+s*.3,v+.12,u+s*.08,v+.32])
      shape(g,theme.soil[6],[u-s*.22,v+.14,u,v+.02,u+s*.3,v+.12,u+s*.04,v+.14])
    }
    shape(g,frost,[bank-s*.27,.02,bank+s*.11,-.054,bank+s*.57,.06,bank+s*.29,.12])
  }
}

// A narrow translucent bow wave sits in front of the wet part of each tyre.
export function wake(g,p,time,theme){
  const [,,blue,glint]=theme.water
  for(const side of [-1,1]){
    const x=p.x+side*Math.cos(p.angle)*WHEELBASE*.5
    const bottom=RADIUS-p.y-side*Math.sin(p.angle)*WHEELBASE*.5
    if(x<=water.start||x>=water.end||bottom<=0)continue
    const y=surface(x,time*Math.PI*1.25)
    const reach=Math.min(.52,x-water.start,water.end-x)
    shape(g,blue+'99',[x-reach,y+.05,x+reach,y,x+.22,bottom+.04,x-.21,bottom+.04])
    shape(g,glint,[x-reach,y+.03,x+.12,y+.01,x+reach,y-.068,x+.28,y+.06,x-.26,y+.1])
    line(g,frost,.026,[x-.33,y+.02,x+.17,y+.01,x+reach,y-.06])
  }
}

export function splash(g,p,t,theme){
  const power=Math.min(1,p.vx/17),[,,blue,glint]=theme.water
  for(const side of p.wheelie>=10?[-1]:[-1,1]){
    const x=p.x+side*Math.cos(p.angle)*WHEELBASE*.5
    if(x<water.start||x>water.end)continue
    const scale=power*(side<0?1:.56)
    g.save()
    g.translate(x,0)
    g.scale(scale,scale)
    // A broken sheet of water trails each contact patch. The droplets
    // separate as they arc backwards, leaving the rider silhouette clear.
    g.scale(1+.1*Math.sin(t*23+side),1+.19*Math.sin(t*29+side))
    shape(g,blue,[-.04,.08,-.52,-.07,-1.34,-.67,-1.15,-.34,-1.9,-.47,-1.22,-.13,-1.8,.04])
    shape(g,glint,[.02,.08,-.82,-.24,-1.28,-.43,-1.01,-.19,-1.63,-.23,-1.02,.09])
    shape(g,frost,[.12,.06,-.76,-.07,-1.4,-.1,-.85,.04,-1.67,.11,-.5,.13])
    for(let i=0;i<25;i++){
      const age=(noise(i+side)+t*(1.9+noise(i+2)))%1
      const u=-.13-age*(1.9+noise(i+7)*2.5)
      const v=-age*(1-age)*(1+noise(i-13)*4.7)
      const size=.03+noise(i+3)*.07
      shape(g,i%3?frost:glint,[u+size,v,u,v-size*.8,u-size*1.6,v+size*(age-.6),u,v+size*.64])
    }
    g.restore()
  }
}
