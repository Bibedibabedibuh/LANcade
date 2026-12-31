// Instanced articulated rigs shared by tactical and arcade play. All animation
// uses simulation time. Cosmetic joints never feed back into hit detection.
import * as T from './three.module.min.js'
import {heldItem,utility,weaponScale} from './armament.js'
import {equipment} from './operations.js'
import {weapons} from './rules.js'
import {weaponMesh,magazineFrame} from './weapon-mesh.js'

const V=T.Vector3,up=new V(0,1,0),identity=new T.Matrix4()
const sat=x=>Math.max(0,Math.min(x,1))
function ease(x){x=sat(x);return x*x*(3-2*x)}
export const infectedGlow='#6E7B66'
const soot=0x171d24,slate=0x384556,leather=0x483a30,sole=0x11151c
function chamfer(){
  const g=new T.BoxGeometry(1,1,1,3,3,3),{position:p,normal:n}=g.attributes
  const a=new V(),b=new V()
  for(let i=0;i<p.count;i++){
    a.fromBufferAttribute(p,i)
    // Keep broad planar faces and give the edges a narrow highlight.
    for(const key of ['x','y','z'])if(Math.abs(a[key])<.4)a[key]=Math.sign(a[key])*.406
    b.copy(a).clampScalar(-.406,.406)
    a.sub(b).normalize();n.setXYZ(i,a.x,a.y,a.z)
    a.multiplyScalar(.094).add(b);p.setXYZ(i,a.x,a.y,a.z)
  }
  return g
}
// One low-resolution weave per rig. Mipmaps resolve to the original cloth
// colour at normal playing size. The close camera picks up the seams.
function finishTexture(kind){
  const n=64,bytes=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(y*n+x),u=(x+.5)/n,v=(y+.5)/n
    const grain=((x*77+y*19+x*y*3)%29)/29
    let value=255,alpha=255
    if(kind==='footprint'){
      const d=Math.hypot(u-.5,v-.5)*2
      alpha=255*(1-ease((d-.18)/.82))
    }else if(kind==='cloth'){
      const weave=(x+2*y)%5===0?26:0
      const fold=13*Math.cos(u*6.28*3+Math.sin(v*6.28))
      value=Math.min(255,230+grain*21+fold-weave)
    }else{
      const brush=Math.sin(y*17)*8+grain*12
      value=Math.min(255,227+brush+(Math.min(x,63-x,y,63-y)<3?23:0))
    }
    bytes[i]=bytes[i+1]=bytes[i+2]=value;bytes[i+3]=alpha
  }
  const map=new T.DataTexture(bytes,n,n)
  map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.needsUpdate=true
  return map
}
// The shell flares over the ears, then tapers into a flatter crown.
function shell(){
  const profile=[[.46,-.45],[.52,-.34],[.49,.03],[.39,.31],[.22,.47],[0,.51]]
  const geometry=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),14)
  geometry.computeVertexNormals()
  return geometry
}
// Bevelled side profiles, shared by every instance and weapon pickup.
function profile(points){
  const outline=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
  const mesh=new T.ExtrudeGeometry(outline,{depth:.91,bevelSegments:1,bevelThickness:.045,bevelSize:.034,steps:1})
  mesh.translate(0,0,-.455)
  return mesh
}
function tailored(rings){
  return new T.LatheGeometry(rings.map(([r,y])=>new T.Vector2(r,y)),10)
}
function batches(scene){
  const fabric=new T.MeshPhongMaterial({map:finishTexture('cloth'),shininess:7,specular:0x0b0c0d})
  const metal=new T.MeshPhongMaterial({map:finishTexture('brushed'),shininess:44,specular:0x4c5358})
  // A soft sky return on grazing angles. Keep the existing depth test
  // and do not draw an outline or a second copy of any actor.
  for(const material of [fabric,metal]){
    const steel=material===metal
    material.customProgramCacheKey=()=>steel?'brushed':'weave'
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float edge=1.-clamp(normal.z,0.,1.);
        float sky=clamp(.48+.48*normal.y-.24*normal.x,0.,1.);
        outgoingLight+=vec3(.69,.85,1.)*edge*edge*sky*${steel?'.135':'.064'};
        #include <opaque_fragment>
      `)
    }
  }
  const bright=new T.MeshBasicMaterial()
  const shadow=new T.MeshBasicMaterial({map:finishTexture('footprint'),transparent:true,opacity:.68,depthWrite:false})
  // One depth-tested batch for the whole horde. Fade toward the silhouette
  // without bloom, extra point lights or any effect on the surrounding scene.
  const halo=new T.ShaderMaterial({
    name:'Infected glow',transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{tint:{value:new T.Color(infectedGlow)}},
    vertexShader:`
      varying float facing;
      void main(){
        mat4 pose=modelViewMatrix*instanceMatrix;
        facing=normalize(mat3(pose)*normal).z;
        gl_Position=projectionMatrix*pose*vec4(position,1.);
      }`,
    fragmentShader:`
      varying float facing;
      uniform vec3 tint;
      void main(){
        gl_FragColor=vec4(tint,.29*smoothstep(.03,1.,facing*facing));
        #include <colorspace_fragment>
      }`
  })
  const geometries=[chamfer(),new T.SphereGeometry(.5,12,8),new T.CylinderGeometry(.5,.5,1,10),new T.BoxGeometry(),new T.SphereGeometry(.5,7,5),new T.CircleGeometry(.5,18),tailored([[0,-.5],[.49,-.5],[.54,-.34],[.47,-.09],[.49,.1],[.435,.19],[.46,.36],[.392,.5],[0,.5]]),shell(),
    profile([[-.48,-.48],[-.44,.41],[-.18,.48],[.18,.36],[.48,.33],[.48,-.01],[.13,-.018],[-.24,-.43]]),
    profile([[-.44,-.48],[-.49,.18],[-.32,.42],[.34,.42],[.47,.15],[.39,-.27],[.18,-.44]]),
    profile([[-.49,-.41],[-.49,.4],[.16,.4],[.49,-.12],[.2,-.37],[-.21,-.46]]),
    tailored([[0,-.5],[.419,-.5],[.454,-.37],[.51,.19],[.491,.35],[.37,.5],[0,.5]]),new T.SphereGeometry(.5,20,14)]
  const layers=geometries.map((geo,i)=>{
    const material=i===12?halo:i===4?bright:i===5?shadow:i===3||(i>=8&&i<=10)?metal:fabric
    let mesh,size=i===4||i===5||i===12?64:512,used=0,local=0
    function allocate(){
      const old=mesh
      mesh=new T.InstancedMesh(geo,material,size);mesh.frustumCulled=false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.setColorAt(0,new T.Color());mesh.instanceColor.setUsage(T.DynamicDrawUsage)
      mesh.receiveShadow=i<4
      if(old){
        mesh.instanceMatrix.array.set(old.instanceMatrix.array)
        mesh.instanceColor.array.set(old.instanceColor.array)
        scene.remove(old);old.dispose()
      }
      scene.add(mesh)
    }
    allocate()
    return {
      mark(){local=material.transparent?0:used},
      isolate(){mesh.count=local;mesh.visible=local>0},
      put(matrix,color){
        if(used===size){size*=2;allocate()}
        mesh.setMatrixAt(used,matrix);mesh.setColorAt(used++,color)
      },
      finish(){
        mesh.count=used
        mesh.visible=used>0
        if(used){
          for(const attribute of [mesh.instanceMatrix,mesh.instanceColor]){
            attribute.clearUpdateRanges();attribute.addUpdateRange(0,used*attribute.itemSize)
            attribute.needsUpdate=true
          }
        }
        used=0
      },
      dispose(){scene.remove(mesh);mesh.dispose();geo.dispose()}
    }
  })
  const at=new T.Matrix4(),v=new V(),scale=new V(),dir=new V(),q=new T.Quaternion(),euler=new T.Euler()
  const palette=new Map(),frames=[],light=new T.Color(),lit=new T.Color()
  let index=0
  function tint(color){
    if(!palette.has(color))palette.set(color,new T.Color(color))
    return palette.get(color)
  }
  function fork(parent,x,y,z,yaw=0,pitch=0,roll=0,s=1){
    const child=frames[index]??=new T.Matrix4()
    index++
    q.setFromEuler(euler.set(roll,-yaw,pitch,'YZX'))
    child.compose(v.set(x,y,z),q,scale.setScalar(s))
    return child.premultiply(parent)
  }
  const shape=kind=>(frame,x,y,z,w,h,d,color)=>{
    at.makeScale(w,h,d);at.setPosition(x,y,z);at.premultiply(frame)
    layers[kind].put(at,kind===4||kind===5?tint(color):lit.copy(tint(color)).multiply(light))
  }
  function rod(frame,x,y,z,X,Y,Z,r,color,layer=2){
    dir.set(X-x,Y-y,Z-z)
    const length=dir.length()
    if(length<.0001)return
    q.setFromUnitVectors(up,dir.normalize())
    at.compose(v.set((x+X)/2,(y+Y)/2,(z+Z)/2),q,scale.set(r,length,r))
    layers[layer].put(at.premultiply(frame),lit.copy(tint(color)).multiply(light))
  }
  const details={fork,rod,stock:shape(8),receiver:shape(9),blade:shape(10),box:shape(3),ball:shape(1),fire:shape(4)}
  function limb(frame,a,b,w,color){
    rod(frame,a.x,a.y,a.z,b.x,b.y,b.z,w,color,6)
  }
  return {...details,light,limb,vest:shape(11),shell:shape(7),box:shape(0),details,blob:shape(5),halo:shape(12),
    mark(){layers.forEach(l=>l.mark())},
    isolate(){layers.forEach(l=>l.isolate())},
    finish(){layers.forEach(l=>l.finish());index=0},
    dispose(){layers.forEach(l=>l.dispose());[fabric,metal,bright,shadow,halo].forEach(m=>{m.map?.dispose();m.dispose()})}}
}

// A two-link joint with a preferred bending direction. The hand stays on the
// moving weapon, the feet follow the travel vector even while strafing.
function joint(start,end,bend,len){
  const axis=end.clone().sub(start),d=axis.length()
  axis.normalize()
  bend.addScaledVector(axis,-bend.dot(axis)).normalize()
  return start.clone().lerp(end,.5).addScaledVector(bend,Math.sqrt(Math.max(.004,len*len-d*d*.25)))
}
function span(draw,frame,a,b,width,color){
  draw.rod(frame,a.x,a.y,a.z,b.x,b.y,b.z,width,color)
}
// Silhouette, webbing and headgear distinguish six kits per side.
// Avatar and bot behaviour stay independent of these cosmetic options.
const kits=[
  [
    [0x425974,0x26374a,0x293d54,0x688fa6], // navy, helmet with night mount
    [0x536560,0x37423e,0x455448,0x768c72], // sage, goggles and headset
    [0x3b4658,0x2a3241,0x222c37,0x505c6e], // heavy visor and throat guard
    [0x607181,0x303f4b,0x2c3c4d,0x8798a0], // light helmet, short brim
    [0x526479,0x29333f,0x1d2938,0x889aa5], // respirator
    [0x566252,0x3e4943,0x485246,0x909a72]  // field cover
  ],[
    [0xb08050,0x66513a,0x513b30,0xbd9866], // desert wrap
    [0x815240,0x474b39,0x342b27,0x94684c], // leather, black cap
    [0x887d53,0x5f4b3b,0x6a5940,0xafa174], // olive, sand scarf
    [0x915a37,0x434047,0x382d2e,0x9d6754], // dark mask, red headband
    [0xab865e,0x53463c,0x674331,0xc0ad85], // checked wrap
    [0x94563e,0x424340,0x322622,0x94684e]  // knit cap
  ]
]
function uniform(p,ct,i){
  if(p.infected){
    const [,pants,helmet,web]=kits[ct?0:1][i]
    return [ct?0x4c6162:0x735540,pants,helmet,web]
  }
  if(p.civilian)return i?[0x70a5a9,0x383d43,0x534a42,0x334052]:[0xe4e5db,0x34415a,0x724432,0x8c4234]
  return kits[ct?0:1][i]
}
function headGear(draw,face,ct,i,helmet,web){
  const {fork,box,ball,rod}=draw
  if(ct){
    draw.shell(face,-.028,.187,0,.563,.296,.535,helmet)
    box(face,.146,.119,0,.241,.077,.442,helmet)
    for(const s of [-1,1]){
      box(face,-.033,.143,s*.249,.251,.067,.05,soot)
      box(face,-.077,.158,s*.275,.104,.04,.021,web)
      for(const x of [-.118,-.048,.022])box(face,x,.172,s*.266,.024,.05,.024,slate)
      const band=fork(face,-.053,.302,s*.124,s*.08,.068,-s*.44)
      box(band,0,0,0,.232,.023,.045,web)
      box(band,.095,0,0,.035,.035,.063,soot)
    }
    // Raised crown panels, rim gasket and helmet-mounted identification strip.
    rod(face,-.018,.085,0,-.018,.123,0,.579,soot)
    box(face,-.238,.11,0,.111,.117,.316,helmet)
    box(face,-.148,.301,0,.081,.024,.182,web)
    if(i===4){
      // A twin-filter mask and a broad blue-grey shield.
      box(face,.272,-.084,0,.148,.246,.341,soot)
      for(const s of [-1,1]){
        rod(face,.249,-.117,s*.114,.323,-.139,s*.22,.144,slate)
        rod(face,.313,-.135,s*.204,.338,-.143,s*.238,.119,sole)
        box(face,.345,.034,s*.104,.027,.097,.171,0x5c8391)
      }
    }else if(i===5){
      rod(face,.023,.121,0,.023,.167,0,.653,helmet)
      for(const s of [-1,1]){
        const strap=fork(face,-.02,.298,s*.068,s*.72)
        box(strap,0,0,0,.265,.036,.056,web)
      }
    }else if(i===0){
      box(face,.198,.188,0,.172,.12,.199,soot)
      for(const s of [-1,1])rod(face,.133,.216,.063*s,.304,.216,.063*s,.081,slate)
    }else if(i===1){
      box(face,.121,.24,0,.189,.089,.323,soot)
      for(const s of [-1,1])box(face,.167,.279,s*.083,.114,.034,.137,0x708e8e)
    }else if(i===2){
      box(face,.301,.014,0,.074,.187,.417,0x364755)
      box(face,.343,.047,0,.015,.083,.374,0x638795)
      box(face,.285,-.111,0,.09,.102,.318,soot)
    }else{
      box(face,.264,.127,0,.208,.045,.367,helmet)
      box(face,-.057,.288,0,.171,.033,.162,web)
    }
    for(const s of [-1,1])box(face,-.062,.319,s*.068,.171,.02,.031,soot)
  }else if(i===5){
    ball(face,-.032,.176,0,.561,.36,.549,helmet)
    rod(face,-.015,.093,0,-.015,.18,0,.578,0x52332a)
    for(let n=-2;n<=2;n++)box(face,.018,.34-.008*n*n,n*.064,.137,.021,.022,0x614033)
  }else if(i===1){
    ball(face,-.026,.144,0,.522,.302,.526,helmet)
    box(face,.254,.105,0,.282,.043,.368,0x23252a)
    box(face,.173,.213,0,.072,.088,.103,web)
    for(const side of [-1,1]){
      rod(face,.142,.239,side*.075,-.029,.295,side*.015,.015,web)
      rod(face,-.029,.295,side*.015,-.198,.221,side*.093,.015,web)
    }
    ball(face,-.029,.294,0,.055,.033,.055,web)
  }else{
    const wrap=fork(face,0,.094,0,0,.043,i===3?-.12:.12)
    const cloth=[0x8e6346,0,0xbcaa7b,0x883b30,0xc6b18c][i]
    rod(wrap,0,-.035,0,0,.055,0,.55,cloth)
    rod(wrap,0,.019,0,0,.034,0,.554,web)
    for(const side of [-1,1]){
      const knot=fork(wrap,-.253,-.048,side*.084,side*.23,side*.37)
      box(knot,-.058,0,0,.219,.087,.096,cloth)
    }
    if(i===4){
      ball(face,-.031,.176,0,.551,.316,.522,cloth)
      for(let j=-2;j<=2;j++){
        const d=.33-.021*j*j
        box(face,-.043,d,j*.085,.353,.023,.024,0x794435)
        box(face,-.043+j*.085,d,0,.026,.027,.34,0x794435)
      }
      box(face,-.252,-.015,0,.136,.35,.37,cloth)
    }else if(i===2){
      ball(face,-.066,.153,0,.501,.276,.503,cloth)
      box(face,-.188,-.029,0,.192,.295,.458,cloth)
    }else{
      box(face,-.225,.097,0,.154,.095,.34,cloth)
      box(face,-.283,.072,.105,.15,.077,.115,web)
    }
  }
}

// Motion follows simulation ticks and distance travelled. Never interpolate
// across a visibility gap, a teleport or a new actor on the same slot.
export function motion(old,p,t){
  const distance=old?Math.hypot(p.x-old.x,p.y-old.y):0
  const dt=t-old?.t,continuous=old&&distance<2&&dt>=0&&dt<12
  const moving=p.moving||p.walk?1:0,crouched=p.crouch||p.slide>t?1:0
  const aim=p.zoom?1:0
  const blend=(key,value,speed)=>continuous?old[key]+(value-old[key])*(1-Math.exp(-dt*speed)):value
  const duck=blend('duck',crouched,.42)
  const stride=p.stride??p.a
  const dx=blend('dx',Math.cos(stride),.46),dy=blend('dy',Math.sin(stride),.46)
  const phase=continuous?old.phase+distance*(3.92+1.53*duck):(p.avatar??0)*.62
  const weapon=p.weapon??p.k
  const changed=continuous&&weapon!==old.weapon
  const drawAt=changed&&dt>0?t:continuous&&!changed?old.drawAt:-Infinity
  const shot=p.fired??p.shot??(continuous&&!changed?old.fired:-Infinity)
  const fired=shot<drawAt?-Infinity:shot
  return {x:p.x,y:p.y,t,duck,dx,dy,phase,gait:blend('gait',moving,.36),zoom:blend('zoom',aim,.32),weapon,drawAt,fired}
}

// Foot slides back linearly relative to the hips while it is planted.
// Toe-off, forward swing and heel strike occupy the other half-cycle.
export function footfall(phase,side,duck){
  const cycle=(phase/(Math.PI*2)+(side<0?.5:0))%1
  const swing=cycle>=.5
  const u=(cycle% .5)*2
  const span=Math.PI/(3.92+1.53*duck)
  const forward=(swing?u*u*(3-2*u):1-u)-.5
  return {forward:forward*span,lift:swing?Math.sin(Math.PI*u)**2*(.202-.093*duck):0,
    roll:swing?-.29*Math.sin(Math.PI*2*u)*(1-.5*duck):0}
}

export function weaponAction(k,since){
  const pump=k===3,bolt=k===17||k===5
  const start=pump?5:bolt?8:0
  const duration=pump?21:bolt?32:0
  const phase=duration?sat((since-start)/duration):0
  const pull=ease(phase/.43)*(1-ease((phase-.54)/.46))
  const lock=bolt?ease(phase/.14)*(1-ease((phase-.82)/.18)):0
  return {pull,lock}
}

function pose(draw,p,t,size,base,track,tilt,grounded){
  const {phase,gait,duck,zoom}=track
  const {fork,box,ball,rod,blob}=draw
  const bare=p.civilian||p.infected
  const pick=p.model??p.avatar??0,ct=!(p.role??p.team??p.avatar%2)
  const variant=p.model==null?Math.floor(pick/2)%6:pick%6
  const [shirt,trousers,helmet,web]=uniform(p,ct,variant)
  const band=ct?0x44a9c5:0xdb803d
  const age=t-p.deadAt,dead=Number.isFinite(age)
  // Deterministic timing and direction on every client, without a physics solver.
  const style=p.fallStyle??0
  const kneel=style===2,side=style===1
  const duration=side?31:kneel?46:37
  const collapse=dead?ease(age/(kneel?27:duration)):0
  const fall=dead?ease((age-(kneel?17:5))/(duration-(kneel?17:5))):0
  const impact=age-duration
  const bounce=impact>0?Math.max(0,Math.sin(impact*.39))*Math.exp(-impact*.16):0
  const pitch=side?-.22:kneel?-1.42:1.47
  const roll=side?1.52:kneel?-.19:.14
  const travel=Math.atan2(track.dy,track.dx)-p.a
  const walking=dead?0:gait*Math.min(1,Math.hypot(track.dx,track.dy))
  const step=Math.cos(phase)*walking,bob=.037*Math.sin(phase)**2*walking*(1-.5*duck)
  const k=bare?undefined:heldItem(p,t)
  const since=t-track.fired
  const action=weaponAction(k,since)
  const drawIn=dead||since<12?0:1-ease((t-track.drawAt)/12)
  const heavy=[3,5,17,18,19].includes(k),pistol=[0,1,11].includes(k)
  const recoilTime=heavy?14:pistol?9:7
  const recoil=since>=0&&since<recoilTime?ease((since+.65)/2.5)*(1-ease((since-2)/(recoilTime-2))):0
  const power=recoil*(heavy?1.17:pistol?.69:.91)
  const reloadTicks=p.weapon!=null?equipment[k]?.reload:weapons[p.k]?.reload*60
  const progress=p.loading>t&&reloadTicks&&!dead?sat(1-(p.loading-t)/reloadTicks):0
  // Lower, change the magazine, seat it and bring the sights back up.
  const reload=ease(progress/.21)*(1-ease((progress-.74)/.26))
  const detach=ease((progress-.17)/.21)*(1-ease((progress-.51)/.2))
  const seat=Math.sin(Math.PI*sat((progress-.68)/.14))
  const knife=k===20
  const swing=knife&&since>=0?ease(since/5)*(1-ease((since-6)/12)):0
  const freeHand=knife||!!utility[k]
  const brace=zoom*(1-reload)*(1-drawIn)
  const leanSide=walking*Math.sin(travel)
  const sway=step*(1-brace*.76)
  const root=fork(identity,p.x,base,p.y+Math.tan(tilt)*(base+(1-collapse)*(grounded?.18:1.19-duck*.2)*size),p.a,0,0,size)
  const floor=fork(root,-.07,.024,0,side?1.57:0,0,-Math.PI/2)
  blob(floor,0,0,0,1.67+collapse,1.29,.01,0x0a0f16)
  const hipH=(.907-.26*duck+bob)*(1-collapse)+(.224+.125*(1-fall))*collapse
  const shift=-.15+(kneel?.16:side?0:-.16)*collapse
  const hips=fork(root,shift,hipH,sway*.035,sway*.075,pitch*fall-bounce*.13,roll*fall)
  const legs=fork(root,shift,0,0)
  for(const s of [-1,1]){
    const foot=footfall(phase,s,duck)
    const front=foot.forward*walking*(1-collapse),spread=(.178+.05*duck)*s
    const lift=foot.lift*walking
    const stance=(.129+.042*brace)*(1-walking*.84)*(1-collapse)
    const ankle=new V(front*Math.cos(travel)-s*stance+(kneel?-.64:side?.29:.67)*collapse-.105*s*collapse,.125+lift,
      spread+Math.sin(travel)*front*(s*front*Math.sin(travel)<0?.29:1)+collapse*(side?-.57:.109*s))
    if(!dead){
      const contact=fork(legs,ankle.x+.044,.019,ankle.z,0,0,-Math.PI/2)
      blob(contact,0,0,0,.66+lift,.38+lift,.01,0x101014)
    }
    const thigh=new V(0,hipH,spread*.72)
    const knee=joint(thigh,ankle,new V(1-collapse,collapse,s*.29),.444)
    if(kneel)knee.lerp(new V(.22,.136,spread),collapse)
    draw.limb(legs,thigh,knee,.265,trousers)
    draw.limb(legs,knee,ankle,.213,trousers)
    ball(legs,knee.x+.045,knee.y,knee.z,.24,.254,.227,bare?trousers:soot)
    const boot=fork(legs,ankle.x,ankle.y,ankle.z,s*.16+leanSide*.29,collapse*.86*(kneel?-1:1)+foot.roll*walking,collapse*.24*s)
    box(boot,.052,-.015,0,.341,.174,.179,bare?trousers:ct?soot:leather)
    box(boot,.052,-.092,0,.353,.054,.181,sole)
    if(!p.civilian){
      const pocket=thigh.clone().lerp(knee,.45)
      box(legs,pocket.x,pocket.y,pocket.z+s*.106,.177,.191,.096,trousers)
      box(legs,pocket.x,pocket.y+.059,pocket.z+s*.154,.19,.076,.018,web)
      box(legs,pocket.x,pocket.y+.029,pocket.z+s*.17,.04,.065,.016,soot)
      const strap=thigh.clone().lerp(knee,.62)
      span(draw,legs,strap,thigh.clone().lerp(knee,.746),.257,soot)
      ball(legs,knee.x+.138,knee.y,knee.z,.08,.157,.171,slate)
      if(s===1&&!pistol&&!bare){
        const holster=fork(legs,pocket.x,pocket.y,pocket.z+.18,0,Math.atan2(knee.x-thigh.x,thigh.y-knee.y))
        box(holster,0,0,0,.129,.229,.077,sole)
        box(holster,-.044,.122,0,.166,.077,.068,slate)
        box(holster,0,.033,.033,.138,.041,.016,leather)
      }
      for(let j=0;j<3;j++)box(boot,.067+j*.039,.071,0,.012,.025,.113,sole)
    }
  }
  const lean=(p.infected?-.39+.086*step:p.civilian?-.185+walking*.098+Math.sin(.055*t)*.018:-.156)-duck*.118+.045*power
  const breath=bare||dead?0:Math.sin(t*.071+pick)*(1-walking)*.008
  const body=fork(hips,0,breath,0,-sway*.101,lean*(1-fall)+breath-.048*brace,sway*.029-.051*leanSide)
  if(p.infected&&!dead)draw.halo(body,0,.31,0,2.14,2.67,2.14,0xffffff)
  ball(body,0,.307,0,.496,.772,.673,shirt)
  box(body,0,.035,0,.425,.132,.638,bare?trousers:soot)
  if(p.civilian){
    // Office shirts, folded collars, tie and access card. No tactical gear.
    box(body,0,.048,0,.461,.075,.622,leather)
    box(body,.239,.05,0,.026,.057,.105,0xb7aa82)
    box(body,.25,.334,0,.043,.423,.076,web)
    for(const s of [-1,1]){
      const collar=fork(body,.17,.549,s*.096,s*.65,-.45)
      box(collar,0,0,0,.192,.094,.108,0xe9e9dc)
    }
    box(body,.222,.399,-.176,.041,.161,.1,0x344251)
    box(body,.247,.38,-.176,.015,.11,.086,0xf6e8c1)
  }else{
    draw.vest(body,-.026,.346,0,.524,.536,.697,trousers)
    box(body,-.031,.109,0,.443,.063,.622,sole)
    box(body,.204,.092,0,.062,.082,.122,slate)
    box(body,-.029,.555,0,.447,.174,.555,web)
    box(body,.214,.393,0,.075,.344,.482,soot)
    if(variant===2)box(body,.162,.604,0,.224,.12,.43,web)
    const lightPack=variant===3||(!ct&&variant!==2&&variant!==4)
    const pack=lightPack?-.331:-.386
    box(body,-.281,.335,0,lightPack?.094:.165,.396,.497,soot)
    box(body,pack,.363,0,.089,.331,.408,trousers)
    box(body,pack-.035,.484,0,.049,.097,.424,web)
    for(const side of [-1,1]){
      box(body,pack-.068,.352,side*.129,.034,.313,.051,soot)
      box(body,pack-.088,.389,side*.129,.024,.047,.067,slate)
    }
    if(ct){
      box(body,pack-.043,.552,0,.082,.048,.29,soot)
      box(body,pack-.046,.582,0,.058,.019,.178,0xb6c4c6)
    }
    for(const s of [-1,1]){
      box(body,-.025,.575,s*.222,.484,.118,.123,soot)
      box(body,-.139,.148,s*.328,.226,.194,.126,leather)
      box(body,-.142,.633,s*.225,.128,.045,.086,web)
    }
    for(let i=-1;i<=1;i++){
      box(body,.214,.284,i*.16,.144,.237,.139,soot)
      box(body,.24,.374,i*.16,.138,.059,.14,slate)
    }
    for(let i=0;i<3;i++)box(body,pack-.049,.241+i*.081,0,.027,.03,.35,soot)
    if(!ct){
      const scarf=fork(body,.041,.624,0,0,.16,.075)
      ball(scarf,0,0,0,.486,.19,.562,web)
      for(const s of [-1,1])box(scarf,.138,.047,s*.169,.183,.076,.129,shirt)
    }
    box(body,.239,.497,0,.035,.082,.301,soot)
    box(body,.265,.497,0,.019,.036,.172,web)
    box(body,-.273,.574,-.307,.104,.18,.091,slate)
    rod(body,-.27,.64,-.31,-.34,.859,-.31,.023,soot)
  }
  const face=fork(body,.108+.047*brace,.781-.036*brace,bare?0:.044+.047*brace,.026*sway,
    (p.infected?.275:-.023)+fall*.19-.17*reload+.055*brace,fall*.23+.082*brace+(p.infected?.19+.08*step:0),p.civilian?1:.805)
  const skin=p.infected?0x98a17b:p.civilian?0xb87e59:0xa27552
  ball(face,.029,-.021,0,.45,.515,.439,skin)
  if(bare){
    ball(face,-.026,.092,0,.444,.326,.454,helmet)
    if(p.infected){
      // Survivors' field gear, torn straps, sunken eyes and an open jaw.
      // Keep the original kit identifiable. Broken face protection leaves
      // the jaw and eyes exposed on the visor and respirator variants.
      if(ct&&(variant===2||variant===4)){
        draw.shell(face,-.048,.173,0,.568,.306,.55,helmet)
        if(variant===2)box(fork(face,.19,.178,0,0,.37),0,0,0,.104,.126,.425,0x354854)
        else rod(face,.115,-.092,-.198,.194,-.19,-.275,.14,slate)
      }else headGear(draw,face,ct,variant,helmet,web)
      for(const side of [-1,1]){
        ball(face,.221,-.018,.085*side,.088,.109,.138,0x292a22)
        draw.details.fire(face,.268,-.015,.085*side,.029,.041,.067,0xff8a30)
        box(body,-.01,.651,side*.226,.162,.026,.097,0x9bab55)
      }
      ball(face,.184,-.136,0,.155,.133,.237,0x301f1f)
      box(face,.195,-.205,0,.117,.052,.203,skin)
      for(let j=-2;j<=2;j++)box(face,.259,-.105,j*.038,.026,.038,.03,0xcac89d)
      const torn=fork(body,.205,.41,.13,0,.19,-.52)
      box(torn,.06,0,0,.066,.36,.076,0x454738)
    }
    if(p.civilian){
      // Distinct hairlines, rolled cuffs, ears and jaw silhouettes.
      for(const side of [-1,1])ball(face,-.018,-.042,side*.207,.088,.129,.055,skin)
      ball(face,.136,-.145,0,.178,.163,.267,skin)
      if(!variant){
        for(let j=-1;j<2;j++)ball(face,.144,.139,.11*j,.133,.178,.129,helmet)
      }
      ball(face,.216,-.085,0,.108,.11,.073,skin)
      ball(face,-.124,.016,0,.245,.335,.418,helmet)
      if(variant){
        for(const s of [-1,1])box(face,.242,-.021,s*.096,.027,.093,.149,0x485562)
        box(face,.25,-.016,0,.026,.024,.1,soot)
        ball(face,.056,-.184,0,.315,.16,.34,helmet)
      }else ball(face,.081,.167,.033,.315,.247,.419,helmet)
    }
    for(const s of [-1,1])ball(face,.24,-.015,s*.086,.036,.048,.067,p.infected?0xff5029:soot)
  }else{
    ball(face,.044,-.131,0,.452,.29,.45,ct||variant===3?soot:web)
    ball(face,-.016,.089,0,.555,.437,.529,helmet)
    box(face,.204,.023,0,.153,.143,.433,sole)
    for(const s of [-1,1]){
      const lens=fork(face,.263,.031,.098*s,s*.24)
      draw.details.box(lens,0,0,0,.073,.099,.176,ct?0x3e6578:0x886538)
      box(lens,.039,-.024,0,.012,.021,.131,ct?0x2d4556:0x493227)
      box(lens,.039,.029,0,.011,.014,.112,ct?0xb7e6ec:0xffcb89)
    }
    for(let i=0;i<3;i++)box(face,.259,-.087-.034*i,0,.019,.012,.138,soot)
    rod(face,.051,-.073,-.269,.283,-.113,-.128,.021,soot)
    ball(face,.284,-.113,-.12,.059,.042,.095,slate)
    for(const s of [-1,1]){
      ball(face,.007,-.039,s*.241,.186,.235,.087,soot)
      box(face,.015,-.022,s*.288,.113,.137,.037,slate)
      rod(face,.015,-.022,s*.305,.015,-.022,s*.322,.073,soot)
      box(face,.007,-.009,s*.323,.047,.018,.009,web)
    }
    headGear(draw,face,ct,variant,helmet,web)
  }
  if(!bare){
    // Slung straps and reinforced shoulder seams.
    for(const side of [-1,1]){
      const strap=fork(body,.204,.45,side*.237,-.19*side,-.26,.24*side)
      box(strap,0,0,0,.083,.32,.068,trousers)
      box(strap,.039,.042,0,.046,.048,.095,web)
    }
    if(variant===4||variant===5){
      for(let j=0;j<3;j++){
        const u=fork(body,-.185,.198+j*.098,.337,0,0,.3)
        rod(u,-.059,0,0,.085,0,0,.077,ct?0x78836b:0xc39c5d)
      }
    }
  }
  const toss=p.thrown?.until>t?(p.thrown.until-t)/12:0
  const single=pistol||k===13
  const extend=single?.174:utility[k]?.19:knife?.098:.012
  const shoulderZ=freeHand?.241:single?.055:.148
  const drawDown=.44*drawIn
  const gun=fork(body,extend-.137*power+.262*swing-.086*reload-.094*drawIn,
    .496+.057*brace-.176*reload+.046*seat-.158*drawIn-.088*action.lock-.098*(knife?1-swing:0),
    shoulderZ+.087*reload-.202*swing+.09*drawIn,
    sway*.027-.47*reload+.42*drawIn+(knife?.35-.94*swing:0),
    -lean+.141*power+.88*toss-.32*reload-drawDown+.097*brace-.11*action.lock,
    .84*reload+.38*drawIn-.17*action.lock+.52*swing)
  const inverse=new T.Matrix4().copy(body).invert()
  const shotgun=k===3||k===18
  const magazine=reload&&!shotgun?magazineFrame(fork,gun,k,detach):null
  for(const s of [-1,1]){
    const shoulder=new V(-.018,.476,.346*s)
    const support=shotgun?.855*weaponScale(k):k===12?.789:k===2?.816:k===17?.957:.899
    const reach=s===1?(utility[k]?.543:.405*weaponScale(k)):single?.465:support
    const hand=new V(reach-(s<0&&k===3?.149*weaponScale(k)*action.pull:0),single?-.126:-.084,s*.045)
    if(s===1&&action.lock){
      const handle=new V((.388-.122*action.pull)*weaponScale(k),.007+action.lock*.091,.201)
      hand.lerp(handle,action.lock)
    }
    if(s<0&&reload){
      if(shotgun)hand.lerp(new V(.719,-.194-.095*Math.sin(progress*Math.PI*6),-.048),reload)
      else{
        const grip=new V(0,k===12?.074:pistol?-.12:-.17,-.046).applyMatrix4(magazine)
        hand.applyMatrix4(gun).lerp(grip,reload).applyMatrix4(inverse)
      }
    }
    if(!(s<0&&magazine))hand.applyMatrix4(gun).applyMatrix4(inverse)
    if(s<0&&freeHand)hand.set(.376-swing*.27,.276+.095*swing+.061*step,-.338)
    if(p.infected){
      const lunge=1-sat(Math.abs((p.bite??0)-t-30)/12)
      hand.set(.66+.075*step*s+.15*lunge,.41+.15*s+.085*step,s*(.365+.073*step))
      for(let j=-1;j<3;j++)box(body,hand.x+.101,hand.y-.041+j*.032,hand.z+s*.035,.138,.027,.039,skin)
    }
    if(p.civilian){
      const cover=1-walking
      hand.set(.258+step*s*.29+.048*cover,.023+cover*(.795+Math.sin(t*.06)*.018),s*(.372-.178*cover))
    }
    if(dead)hand.lerp(new V(.02,.14,s*.86),fall)
    const elbow=joint(shoulder,hand,new V(-.29,-1.02,s*(.83-.36*brace)),.443)
    draw.limb(body,shoulder,elbow,.218,shirt)
    draw.limb(body,elbow,hand,.187,bare?skin:shirt)
    ball(body,shoulder.x,.484,shoulder.z,.274,.279,.271,shirt)
    box(body,elbow.x,elbow.y,elbow.z,.186,.184,.174,bare?shirt:soot)
    if(!bare){
      const patch=shoulder.clone().lerp(elbow,.44)
      span(draw,body,patch,shoulder.clone().lerp(elbow,.57),.22,band)
      // Padded epaulettes with a narrow team-colour insert.
      ball(body,-.012,.536,s*.354,.291,.226,.261,shirt)
      const patchFrame=fork(body,-.035,.518,s*.472,.14*s,0,-s*.19)
      box(patchFrame,0,0,0,.146,.114,.028,soot)
      box(patchFrame,0,.02,s*.018,.108,.032,.016,band)
      for(const j of [-1,1])box(patchFrame,.03*j,-.021,s*.018,.037,.018,.016,web)
      box(body,-.025,.645,s*.356,.184,.023,.12,trousers)
      box(body,.002,.657,s*.356,.117,.017,.076,band)
      if(ct)box(body,-.051,.659,s*.356,.02,.018,.076,0xc0ccd0)
      else box(body,-.109,.549,s*.456,.087,.084,.027,web)
      const cuff=elbow.clone().lerp(hand,.725)
      span(draw,body,cuff,hand,.168,soot)
    }
    if(p.civilian){
      const cuff=elbow.clone().lerp(hand,.33)
      span(draw,body,elbow,cuff,.198,shirt)
      span(draw,body,cuff,elbow.clone().lerp(hand,.41),.21,0xe3e6dc)
      if(s===-1)span(draw,body,elbow.clone().lerp(hand,.72),elbow.clone().lerp(hand,.83),.196,leather)
    }
    if(bare)ball(body,hand.x,hand.y,hand.z,.169,.17,.149,skin)
    else{
      const glove=fork(body,hand.x,hand.y,hand.z,-.21*s,.17,-s*.23)
      box(glove,0,0,0,.162,.148,.141,soot)
      box(glove,-.021,.067,s*.015,.101,.034,.112,slate)
      for(const j of [-1,0,1])box(glove,.067,.039-j*.041,s*.013,.048,.036,.126,j?soot:trousers)
      ball(glove,.019,.026,-s*.068,.099,.063,.061,leather)
    }
  }
  if(k!=null&&(!dead||age<17))weaponMesh(draw.details,gun,k,magazine,recoil,since>=0&&since<4?1-since/4:0,action)
}

// Remember a pose only after an observed death. A player leaving the field
// of view must never be treated as a casualty.
export function casualties(){
  let fallen=[]
  function accept(old,s){
    if(!old||old.seed!==s.seed||old?.round!==s.round||old.t>s.t){fallen=[];return}
    const current=[...s.players,...(s.zombies||[])]
    fallen=fallen.filter(p=>s.t-p.deadAt<150&&!current.some(q=>q.id===p.id&&q.x!=null&&q.alive!==false))
    for(const p of [...old.players,...(old.zombies||[])]){
      if(p.x==null||p.alive===false)continue
      const now=current.find(q=>q.id===p.id)
      if(now&&now.deaths===p.deaths)continue
      const hit=s.events.find(e=>Array.isArray(e)
        ?e[2]==='out'&&e[1]>=old.t&&Math.hypot(e[3]-p.x,e[4]-p.y)<.8
        :e.type==='out'&&e.t>=old.t&&Math.hypot(e.x-p.x,e.y-p.y)<.8)
      if(!hit&&now?.alive!==false)continue
      fallen.push({...p,infected:!!p.maxHP,fallStyle:((hit?.id??hit?.[0]??now?.outAt??s.t)+(p.avatar??0))%3,deadAt:now?.outAt??s.t,loading:0,fired:-100,shot:-100,thrown:null})
    }
  }
  return {accept,get list(){return fallen}}
}

export function company(scene,lighting){
  const draw=batches(scene),tracks=new Map()
  function update(view,people,t,scale=1,elevation=()=>0,drops=[],grenades=[],bomb=null,tilt=.411,airborne,local=null){
    const visible=p=>p.x!=null&&p.x>view.x-2&&p.x<view.x+view.w+2&&p.y>view.y-2&&p.y<view.y+view.h+2
    function actor(p){
      if(!visible(p))return
      const track=motion(tracks.get(p.id),p,t)
      if(p.deadAt==null)tracks.set(p.id,track)
      lighting?.sample(p.x,p.y,draw.light)
      pose(draw,p,t,scale,elevation(p),track,tilt,!!lighting)
    }
    // Keep a prefix for the camera subject alone, before all other actors,
    // effects and loose equipment. The next update restores full counts.
    if(local){actor(local);draw.mark()}
    for(const p of people)if(p!==local)actor(p)
    draw.light.setRGB(1,1,1)
    // Reuse the depth-tested low-poly sphere batch. Airborne drops pass
    // in front of the victim but are still occluded by walls and cover.
    airborne?.(t,(x,y,z,size,a,pitch)=>{
      if(x<view.x||x>view.x+view.w||y<view.y||y>view.y+view.h+2)return
      const base=elevation({x,y})
      const drop=draw.fork(identity,x,base+z,y+Math.tan(tilt)*base,a,pitch)
      draw.details.fire(drop,0,0,0,5.8*size,1.48*size,1.48*size,0x740412)
      draw.details.fire(drop,size*1.65,size*.21,0,2.5*size,1.6*size,1.6*size,size>.035?0xb60a18:0xdf1922)
    })
    for(const [id,p] of tracks)if(t-p.t>90)tracks.delete(id)
    for(const p of drops)if(visible(p)){
      const item=forkDrop(p)
      weaponMesh(draw.details,item,p.gun.k)
    }
    function forkDrop(p){
      const base=draw.fork(identity,p.x,elevation(p)+.132+(p.z||0),p.y,p.a??-.35,0,Math.PI/2)
      return draw.fork(base,-.62*weaponScale(p.gun.k),0,0)
    }
    for(const p of grenades)if(visible(p)){
      const h=.24+.91*Math.sin(Math.PI*sat(((p.until??t)-t)/46))
      const item=draw.fork(identity,p.x,elevation(p)+h,p.y+.435*h,t*.18,.24*t)
      weaponMesh(draw.details,draw.fork(item,-.55,0,0),p.k)
    }
    if(bomb&&visible(bomb)){
      const height=elevation(bomb)
      const base=draw.fork(identity,bomb.x,height+.06,bomb.y+Math.tan(tilt)*(height+.36),-.18)
      draw.blob(draw.fork(base,0,-.038,0,0,0,-Math.PI/2),0,0,0,1.52,1.14,.01,0x0c0907)
      draw.box(base,0,0,0,1.04,.112,.73,sole)
      for(const j of [-1,0,1]){
        draw.box(base,0,.138,.235*j,1.02,.185,.224,j===0?0xab8957:0xcfaa6b)
        for(const s of [-1,1])draw.details.box(base,s*.502,.144,.235*j,.04,.14,.184,0x84603b)
      }
      for(const s of [-1,1]){
        draw.box(base,s*.36,.15,0,.089,.222,.746,0x393e31)
        draw.details.box(base,s*.36,.265,-.21,.114,.032,.091,0xaba58a)
        const color=s<0?0xd0311c:0x334955
        draw.rod(base,s*.235,.27,.12,s*.38,.326,.27,.033,color)
        draw.rod(base,s*.38,.326,.27,s*.48,.29,.15,.033,color)
        draw.rod(base,s*.48,.29,.15,s*.468,.225,-.12,.033,color)
      }
      draw.box(base,-.025,.261,0,.538,.13,.61,soot)
      draw.details.box(base,-.025,.328,0,.477,.018,.55,0x41494b)
      draw.details.box(base,-.025,.348,-.16,.428,.03,.164,sole)
      // Seven-segment display in the same depth-tested batch as the LED.
      // A roof, a foot or a weapon can occlude the digits.
      const digits=bomb.armed?String(bomb.seconds).padStart(2,'0'):'--'
      const color=bomb.armed&&bomb.seconds<=10?0xff654b:0x9cff99
      for(let j=0;j<2;j++){
        const bits=digits[j]==='-'?64:[63,6,91,79,102,109,125,7,127,111][+digits[j]]
        const x=-.09+j*.13
        for(const [bit,dx,dz] of [[1,0,-1],[2,1,-.5],[4,1,.5],[8,0,1],[16,-1,.5],[32,-1,-.5],[64,0,0]]){
          if(bits&bit)draw.details.fire(base,x+dx*.039,.37,-.16+dz*.058,dx?.023:.079,.012,dx?.056:.021,color)
        }
      }
      for(let i=0;i<3;i++)for(let j=0;j<3;j++)
        draw.details.box(base,-.025+(i-1)*.134,.35,j*.096,.104,.028,.068,i===2&&j===2?0xe18c31:0xe1d7b7)
      draw.details.box(base,.369,.315,-.068,.15,.065,.18,sole)
      draw.details.fire(base,.369,.36,-.068,.1,.049,.119,bomb.pulse?0xff3a13:bomb.armed?0x721609:0xffae26)
    }
    draw.finish()
  }
  return {update,isolate:draw.isolate,dispose:draw.dispose}
}
