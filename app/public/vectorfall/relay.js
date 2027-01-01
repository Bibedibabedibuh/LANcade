import {Surface} from './aero.js'
import {tile} from './art.js'
import {emitter} from './orbital.js'

// All dimensions are local metres. The forward face is +Z (towards
// an approaching racer). Generate these indexed templates once per game.
export const installations=['RelayScope','RelayDish','RelayPower','RelayRotor','RelayDock','RelayGate','RelayControl']
const {sin,cos,PI}=Math,tau=PI*2,sides=[-1,1]
const white='#e4edf5',silver='#a7bace',ink='#172339',steel='#53617a'
const gold='#ffa237',indigo='#456ad6',violet='#ad8eff',cyan='#79faff',red='#ff5138'

// Chamfered sheet with a solid folded edge. Use distinct face normals
// on the front, back and rim. Thin luminous inserts share the fleet shader.
function plate(a,x,y,z,w,h,d,c,tex=0,b=.1,lit=false){
  const first=a.detail.length
  const p=w*.5,q=h*.5,k=Math.min(b,p*.8,q*.8)
  const rim=[[-p+k,-q],[p-k,-q],[p,-q+k],[p,q-k],[p-k,q],[-p+k,q],[-p,q-k],[-p,-q+k]]
  const face=(u,t,i,j)=>[x+rim[j%8][0],y+rim[j%8][1],z+(t-.5)*d]
  a.grid(8,1,face,c,0,1,true,true)
  for(const s of sides){
    const base=a.pos.length/3,depth=z+s*d*.5
    for(const [u,v] of rim)a.vertex(x+u,y+v,depth,c,.5+u/w,.5+v/h,tex,0)
    for(let i=1;i<7;i++){
      if(s>0)a.index.push(base,base+i,base+i+1)
      else a.index.push(base,base+i+1,base+i)
    }
  }
  if(lit)emitter(a,first)
}

// Light trusses and antennae join two points, with no per-frame bones.
function strut(a,p,q,r,c){
  const x=q[0]-p[0],y=q[1]-p[1],z=q[2]-p[2],len=Math.hypot(x,y,z),l=Math.hypot(x,y)
  const u=l?[-y/l,x/l,0]:[1,0,0]
  const v=[-z*u[1]/len,z*u[0]/len,(x*u[1]-y*u[0])/len]
  a.grid(4,1,(s,t)=>p.map((m,i)=>m+(q[i]-m)*t+r*(u[i]*cos(s*tau)+v[i]*sin(s*tau))),c,0,1,true,true)
}
function lens(a,x,y,z,r,c,n){
  const first=a.detail.length
  a.lathe(x,y,z,r,[[1,0],[.81,r*.26],[0,r*.31]],n,c)
  emitter(a,first)
}
// Rotate a patch about the origin. Surface.finish derives normals only
// after the full assembly is in place.
function turn(a,start,angle,tx=0,ty=0,tz=0){
  const p=a.pos,c=cos(angle),s=sin(angle)
  for(let i=start;i<p.length;i+=3){
    const x=p[i],y=p[i+1]
    p[i]=tx+x*c-y*s;p[i+1]=ty+x*s+y*c;p[i+2]+=tz
  }
}
function upright(a,start,offset){
  for(let i=start;i<a.pos.length;i+=3){
    const y=a.pos[i+1]
    a.pos[i+1]=offset+a.pos[i+2];a.pos[i+2]=-y
  }
}

// A panel bank has a beveled perimeter, two strings of blue cells and
// pale collectors. Split the copper bus into individual bays up close.
function wings(a,inner,w,h,detail,bays,dual=false){
  const y=dual?h*.56:0
  strut(a,[-inner-w,0,0],[inner+w,0,0],h*.062,silver)
  for(const s of sides){
    const cx=s*(inner+w*.5)
    if(detail)plate(a,s*(inner-.31),0,0,.81,.82,.86,gold,tile.jacket)
    for(const row of dual?sides:[1]){
      const cy=row*y
      if(dual)strut(a,[s*inner,0,0],[cx,cy,0],.16,steel)
      plate(a,cx,cy,0,w,h,.21,detail?silver:indigo,detail?tile.metal:tile.glass,.18)
      if(!detail)continue
      const count=detail===2?bays:2,span=(w-.27)/count
      for(let j=0;j<count;j++){
        const x=s*(inner+.135+span*(j+.5))
        // Thin cells sit flush in a common rigid frame. Leave a silver
        // contact gap between rows instead of extruding each wafer.
        const rows=detail===2?4:2
        for(let i=0;i<rows;i++){
          const dy=(h-.25)/rows,base=cy+(i-rows*.5)*dy
          a.grid(1,1,(u,t)=>[x+(u-.5)*(span-.075),base+t*(dy-.04),.13],
            (i+j)%2?'#5679ee':'#3758cd',tile.glass,0,false,true)
        }
        if(detail===2)for(const d of sides){
          const u=x+d*span*.25
          strut(a,[u,cy-h*.44,.149],[u,cy+h*.44,.149],.022,silver)
        }
      }
      strut(a,[s*inner,cy,.151],[s*(inner+w),cy,.151],.044,white)
      if(detail===2){
        strut(a,[s*inner,cy,-.18],[s*(inner+w),cy,-.18],.095,steel)
        plate(a,s*(inner+w-.11),cy,.16,.17,.42,.18,cyan,0,.04,true)
      }
    }
  }
}

function satellite(a,radio,l){
  const n=[8,12,16][l]
  wings(a,2.13,radio?5.56:6.82,radio?2.45:3.3,l,4)
  a.loft([[0,0,1.18,1.14,1.12],[0,0,.62,1.49,1.53],
    [0,0,-1.05,1.4,1.38],[0,0,-1.77,.85,.85]],n,l?5:3,.49,radio?white:gold,tile.jacket)
  a.lathe(0,0,-1.65,1,[[1.04,.24],[.92,-.27],[.58,-.34],[.39,-.27]],n,steel)
  if(radio){
    // True concave dish, a feed horn and three suspended supports.
    a.lathe(0,0,1,1,[[.13,.14],[.92,.34],[1.68,.78],[2.12,1.31],[2.13,1.46],[1.63,.98],[.82,.54],[0,.4]],n,white)
    a.lathe(0,0,1,1,[[2.08,1.24],[2.18,1.33],[2.18,1.5],[2.04,1.5]],n,gold)
    for(let i=0;i<3;i++){
      const b=tau*i/3
      strut(a,[2.07*cos(b),2.07*sin(b),2.45],[0,0,3.54],.058,steel)
    }
    a.lathe(0,0,3.51,.32,[[.58,-.34],[1,-.06],[1,.22],[.69,.27]],n,ink)
    lens(a,0,0,3.77,.22,cyan,n)
  }else{
    a.lathe(0,0,1,1,[[1.15,-.14],[1.24,.15],[1.12,.28],[.95,.32],[.92,1.06],[.72,1.18],[.62,1]],n,steel)
    a.lathe(0,0,2,1,[[.96,-.21],[1,.065],[.87,.24],[.71,.23],[.69,.09]],n,white)
    lens(a,0,0,2.08,.7,cyan,n)
    for(const s of sides){
      strut(a,[s*.7,1.16,-.49],[s*1.41,2.92,-.84],.085,white)
      lens(a,s*1.41,2.92,-.84,.13,red,6)
    }
  }
  if(!l)return
  for(const s of sides){
    plate(a,s*1.42,0,-.17,.56,1.27,1.15,steel,tile.vents)
    plate(a,0,s*1.45,-.18,1.97,.28,1.64,white,tile.metal)
    plate(a,s*.98,s*1.04,1.06,.4,.21,.23,radio?cyan:red,0,.03,true)
    if(l===2)for(let k=0;k<4;k++){
      plate(a,0,s*1.61,.39-.37*k,1.55,.13,.16,steel)
    }
  }
  if(!radio)a.lathe(0,0,1.58,1,[[.97,-.19],[1.02,-.16],[1.02,-.04],[.97,0]],n,gold)
}

// Armoured bus with an articulated collector above the fixed radiator
// wings. The two parts share their pivot at the tip of the central mast.
function power(a,l,rotor){
  const n=[8,14,20][l],start=a.pos.length
  if(rotor){
    a.lathe(0,0,0,1,[[.68,-1.7],[1.23,-1.34],[1.23,1.12],[.86,1.46],[.54,1.46],[0,2]],n,white)
    lens(a,0,0,1.84,.39,red,n)
    upright(a,start,0)
    wings(a,1.54,10.48,3.8,l,4)
    if(l)for(const s of sides){
      strut(a,[0,s*1.04,0],[0,s*3.23,0],.09,steel)
      plate(a,0,s*.97,1.15,1.28,.27,.25,gold)
      plate(a,0,s*.45,1.26,.84,.16,.13,cyan,0,.03,true)
    }
    return
  }
  a.lathe(0,0,0,1,[[0,-12],[1.44,-11.2],[1.44,-7],[2.43,-5.7],[2.43,5.7],
    [1.71,6.42],[1.71,8.4],[.81,8.9],[.81,10]],n,white)
  for(const s of sides){
    a.lathe(0,0,s*4,1,[[2.38,-1],[2.78,-.77],[2.78,.77],[2.38,1]],n,ink)
    const first=a.detail.length
    a.lathe(0,0,s*4,1,[[2.81,-.22],[2.81,.22]],n,cyan)
    emitter(a,first)
  }
  a.lathe(0,0,-10,1,[[1.39,-1.13],[1.68,-.81],[1.68,.22],[1.39,.51]],n,steel)
  a.lathe(0,0,7.61,1,[[1.69,-.55],[1.93,-.33],[1.93,.36],[1.69,.55]],n,gold)
  if(l){
    a.lathe(0,0,-7.46,1,[[1.41,-.54],[1.83,-.35],[1.83,.54],[1.41,.7]],n,ink)
    const lit=a.detail.length
    a.lathe(0,0,-7.46,1,[[1.86,-.12],[1.86,.13]],n,violet)
    emitter(a,lit)
    for(let i=0;i<8;i++){
      const patch=a.pos.length
      strut(a,[0,1.58,-10.07],[0,1.58,-7.32],.115,i%2?gold:white)
      if(l===2){
        plate(a,0,2.41,0,.59,.43,5.55,silver,tile.grate)
        strut(a,[0,2.49,5.38],[0,1.84,7.37],.14,steel)
      }
      turn(a,patch,(i+.5)*tau/8)
    }
  }
  upright(a,start,0)
  wings(a,2.95,10.5,4.7,l,5,true)
  plate(a,0,0,2.39,3.2,5.7,.76,steel,tile.bulkhead,.54)
  if(!l)return
  for(const s of sides){
    strut(a,[s*1.46,-7,.89],[s*7.6,-4.58,0],.15,silver)
    strut(a,[s*1.46,7,.89],[s*7.6,4.58,0],.15,silver)
    plate(a,s*1.56,0,2.04,.54,6.4,1.5,white,tile.jacket)
    plate(a,0,s*2.08,2.86,2.41,.63,.36,gold,tile.vents)
  }
  a.lathe(0,0,2.7,1,[[1.31,0],[1.31,.45],[1.08,.68],[.74,.68],[.69,.2]],n,white)
  lens(a,0,0,2.97,.72,violet,n)
}

// A paired pressure shutter and docking collar. The ribbed capture
// shoes follow the same circle as the recessed guidance lights.
function dock(a,l){
  const n=[12,24,32][l]
  plate(a,0,0,.19,7.36,6.25,.44,ink,tile.vents,.72)
  for(const s of sides){
    plate(a,s*1.21,0,.46,2.37,4.61,.17,steel,tile.bulkhead,.56)
    plate(a,s*.21,0,.58,.11,3.66,.08,cyan,0,.04,true)
  }
  a.lathe(0,0,0,1,[[3,.26],[3,.71],[2.76,.94],[2.19,.94],[2.06,.81],[2.06,.39]],n,white)
  const first=a.detail.length
  a.lathe(0,0,0,1,[[2.65,.96],[2.39,.96]],n,violet)
  emitter(a,first)
  if(!l)return
  for(let i=0;i<8;i++){
    const start=a.pos.length
    plate(a,0,2.61,1,.61,.96,.52,ink,tile.metal)
    plate(a,0,2.69,1.29,.49,.64,.16,i%2?gold:silver,tile.stripe)
    if(l===2){
      plate(a,0,2.39,1.41,.32,.11,.08,cyan,0,.04,true)
      for(const s of sides)strut(a,[s*.22,2.9,1.22],[s*.22,1.99,1.09],.065,silver)
    }
    turn(a,start,i*tau/8)
  }
}

// Continuous rails keep the silhouette stable as the cladding LOD
// changes. Twelve detachable habitat sectors are clocked around Z.
function gate(a,l){
  const n=[36,48,72][l]
  a.lathe(0,0,0,1,[[14.58,-.8],[14.58,.72],[14.28,.98],[13.31,.98],[13.31,-.8],[14.58,-.8]],n,l?ink:silver)
  const first=a.detail.length
  a.lathe(0,0,0,1,[[13.45,1],[13.27,1],[13.26,.68]],n,violet)
  emitter(a,first)
  for(let i=0;i<12;i++){
    const start=a.pos.length
    if(l){
      plate(a,0,14.24,.12,6.28,1.45,2.06,i%3?silver:white,tile.bulkhead,.33)
      plate(a,0,14.25,1.16,4.43,.88,.25,steel,tile.vents,.21)
      if(l===2){
        plate(a,0,14.99,0,2.53,.81,2.65,white,tile.jacket,.31)
        plate(a,0,14.91,1.36,1.62,.36,.15,ink,tile.vents)
        for(const s of sides)strut(a,[s*2.43,13.55,1.18],[s*2.81,14.83,1.18],.099,gold)
      }
    }
    const lit=a.detail.length
    a.grid(1,1,(u,t)=>[(u-.5)*3.66,13.87+t*.3,l?1.31:1.04],i%3?cyan:gold,0,0,false,true)
    emitter(a,lit)
    turn(a,start,i*tau/12)
  }
}

function control(a,l){
  const n=[10,16,24][l],start=a.pos.length
  a.lathe(0,0,0,1,[[2.68,-6.8],[2.68,-2],[2.18,-1.6],[2.18,-.71],[3.58,.23],
    [3.58,.75],[2.92,1],[2.92,2.25],[3.24,2.4],[3.24,2.77],[2.35,3.15],[0,3.15]],n,silver)
  a.lathe(0,0,0,1,[[3,1],[3.32,2.24],[3,2.24]],n,ink)
  const first=a.detail.length
  a.lathe(0,0,0,1,[[3.12,1.37],[3.23,1.76]],n,cyan)
  emitter(a,first)
  a.lathe(0,0,3,1,[[1.91,0],[1.88,.72],[1.45,1.42],[.68,1.81],[0,1.98]],n,white)
  a.lathe(0,0,-2.14,1,[[2.62,-.23],[2.98,-.19],[2.98,.27],[2.32,.41]],n,ink)
  a.lathe(0,0,3.54,1,[[1.89,-.21],[2.07,-.12],[2.07,.19],[1.89,.25]],n,steel)
  if(l)a.lathe(0,0,-5.56,1,[[2.61,-.48],[3.07,-.22],[3.07,.27],[2.61,.39]],n,steel)
  upright(a,start,0)
  strut(a,[0,4.7,0],[0,9.52,0],.13,white)
  lens(a,0,9.52,0,.31,red,8)
  if(!l)return
  for(let i=0;i<10;i++){
    const base=a.pos.length
    plate(a,0,2.61,-3.96,.79,.64,4.38,i%5?white:gold,tile.jacket)
    if(l===2)plate(a,0,2.99,-3.61,.52,.24,1.83,ink,tile.vents)
    strut(a,[0,2.93,1],[0,3.41,2.5],.115,steel)
    if(l===2){
      plate(a,0,3.48,.48,1.87,.56,.45,steel,tile.vents)
      plate(a,0,3.69,.55,.81,.19,.15,i%2?gold:violet,0,.04,true)
    }
    turn(a,base,tau*i/10)
    upright(a,base,0)
  }
  for(const s of sides){
    strut(a,[s*1.87,2.82,0],[s*1.87,6.15,0],.09,gold)
    plate(a,s*1.87,5.76,0,.56,1.36,.4,white,tile.metal)
  }
}
export function relayModel(id,l){
  const a=new Surface()
  switch(id){
    case 'RelayScope':case 'RelayDish':satellite(a,id==='RelayDish',l);break
    case 'RelayPower':case 'RelayRotor':power(a,l,id==='RelayRotor');break
    case 'RelayDock':dock(a,l);break
    case 'RelayGate':gate(a,l);break
    case 'RelayControl':control(a,l);break
    default:throw Error('Unknown Orbital Relay model '+id)
  }
  return a
}
