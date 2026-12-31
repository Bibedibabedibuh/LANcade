import * as T from '../triggerfriends/three.module.min.js'
import {breakaway} from './impact.js'
import {ships} from './rules.js'
import {Surface,fairing,foil} from './aero.js'
import {finish} from './materials.js'
import {Panels,paint,liveries,tile as tex} from './art.js'

// Four folded-delta families with individual sweep, tail cuts and nozzle
// spacing. Dimensions are visual only. Flight and collisions use rules.js.
// Half-span, nose z, tip z, tip drop, trailing width, knee width, rear
// height, engine separation from centre (0 = slot), family, accent.
const designs=[
  [1.50,-4.76,2.14,.55,1.04,1.08,.22,.52,0,'#24347f'], // Nadir
  [1.45,-4.58,2.07,.42,1.04,.67,.15,0,1,'#151c38'], // Talon
  [1.51,-4.98,1.93,.54,.91,.72,.24,.41,2,'#262371'], // Kite
  [1.43,-4.65,2.02,.52,1.16,.78,.20,.46,3,'#151926'], // Wasp
  [1.47,-4.82,2.10,.49,1.13,.97,.18,.55,0,'#ffc01b'], // Quill
  [1.50,-4.60,2.14,.39,.99,.74,.24,0,1,'#321d49'], // Anvil
  [1.52,-4.73,2.00,.55,1.22,.81,.21,.36,2,'#141b2b'], // Manta
  [1.44,-4.89,1.92,.47,1.11,.69,.14,.48,3,'#fa5724'], // Flux
  [1.42,-4.56,2.13,.51,.89,1.00,.17,.51,0,'#252434'], // Finch
  [1.50,-4.81,2.09,.45,1.19,.82,.22,0,1,'#162a27'], // Rook
  [1.46,-4.70,2.12,.56,.94,.71,.24,.39,2,'#ffb415'], // Kestrel
  [1.49,-4.87,1.99,.53,1.04,.82,.19,.52,3,'#17192a'] // Drift
]
const {ceramic:enamel,soot:ink,steel:iron,alloy:silver}=finish
export function exhaustMap(){
  const map=paint((c,width,h)=>{
    const w=width/2
    for(let i=0;i<64;i++){
      const g=c.createLinearGradient(0,0,0,h)
      g.addColorStop(0,'#fffffd');g.addColorStop(.28,'#ffe389')
      g.addColorStop(.56,'#ff5628');g.addColorStop(1,'#d6371200')
      c.globalAlpha=.045
      c.fillStyle=g;c.beginPath();c.moveTo(i,0);c.lineTo(w-i,0);c.lineTo(w/2,h-i*.65);c.fill()
    }
    const light=c.createRadialGradient(192,64,0,192,64,60)
    light.addColorStop(0,'#fff9daff');light.addColorStop(.105,'#ffec92ed')
    light.addColorStop(.21,'#ffa53aa0');light.addColorStop(.48,'#ff5b184c')
    light.addColorStop(.77,'#fc390e14')
    light.addColorStop(1,'#fb453000')
    c.globalAlpha=1;c.fillStyle=light;c.fillRect(128,0,128,128)
    // A separate core survives the rapid falloff of the wide outer plume.
    c.globalCompositeOperation='lighter'
    const core=c.createLinearGradient(0,0,0,h)
    core.addColorStop(0,'#fffef7ff');core.addColorStop(.22,'#fffbcacc')
    core.addColorStop(.58,'#ffa84472');core.addColorStop(1,'#ff571200')
    c.fillStyle=core;c.beginPath();c.moveTo(42,0);c.lineTo(86,0);c.lineTo(64,126);c.fill()
  },256,128)
  map.magFilter=T.LinearFilter
  return map
}
// One draw per bank of repeated fittings. The rotor pivots are in engine
// space, independent of steering, roll and the exhaust trail.
function fittings(parent,name,geo,material,list){
  const mesh=new T.InstancedMesh(geo,material,list.length)
  const pose=new T.Object3D(),color=new T.Color()
  mesh.name=name;mesh.frustumCulled=false
  for(const [i,[tint,x,y,z,w,h,d,rx=0,ry=0,rz=0]] of list.entries()){
    pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(rx,ry,rz)
    pose.updateMatrix()
    mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,color.set(tint))
  }
  parent.add(mesh)
  return mesh
}
function powerplant(root,kit,exhaust,compact){
  const mount=new T.Group()
  mount.name='Drive assembly';root.add(mount)
  const rotors=[],cores=[],socket=new T.Group()
  socket.name='Exhaust light'
  socket.position.set(0,exhaust[0][1],exhaust[0][2]+.32);mount.add(socket)
  const burners=[]
  for(const [x,y,z,r,stretch] of exhaust){
    const vanes=[]
    const n=compact?6:8
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n
      vanes.push([i%2?'#76838c':'#a5a9ae',Math.cos(a)*r*.655,Math.sin(a)*r*.655,0,
        r*.29,r*.105,r*.13,0,0,a+.33])
    }
    const sleeve=new T.Group()
    const rotor=fittings(sleeve,'Turbine vanes',kit.geometry.plate,kit.parts.hull,vanes)
    sleeve.position.set(x,y,z-.021);sleeve.scale.x=stretch
    mount.add(sleeve);rotors.push(rotor)
    burners.push(['#d6560e',x,y,0,r*.73*stretch,r*.73,r*.32],['#ff9920',x,y,.016,r*.36*stretch,r*.36,r*.23])
  }
  const fire=fittings(mount,'Ion cores',kit.geometry.lens,kit.parts.glow,burners)
  fire.position.z=exhaust[0][2];cores.push(fire)
  const shoes=fittings(mount,'Magnetic dampers',kit.geometry.plate,kit.parts.glow,[
    ['#93f5ff',-.37,-.249,.86,.21,.062,.76,0,-.08,-.14],
    ['#93f5ff', .37,-.249,.86,.21,.062,.76,0, .08, .14]
  ])
  Object.assign(root.userData,{rotors,cores,socket,shoes})
}

// Mesh density changes only when constructing a cached assembly.
function resolution(ghost,mobile,preview,quality){
  // Ring, loft rows, span samples, rolled edge, turbine segments, subdivision
  if(ghost)return mobile||quality===1?[8,4,1,1,8,0]:[12,6,2,2,12,0]
  if(preview)return mobile?[16,14,6,4,24,1]:[24,24,10,6,36,2]
  if(quality===1||mobile)return [12,8,3,2,16,0]
  return quality===2?[20,16,6,4,28,1]:[16,12,5,3,24,1]
}

export function craft(index,slot,color,ghost,material,flameMaterial,quality,kit,preview=false){
  const [span,nose,tail,drop,cut,knee,deck,offset,family,accent]=designs[index]
  const [ring,rows,cols,bevel,steps,subdiv]=resolution(ghost,kit.mobile,preview,quality)
  const paint=color||liveries[index],compact=ghost||(!preview&&(quality===1||kit.mobile))
  const root=new T.Group(),airframe=new T.Group()
  root.name=ships[index];airframe.name='Airframe';root.add(airframe)
  const wings=[],skin=new Surface(),metal=ghost?skin:new Surface(),glass=ghost?skin:new Surface()
  const badge=ghost?skin:new Surface()
  const width=offset?offset+.135:.51,peak=[.49,.53,.56,.51][family]
  const aft=tail-[.42,.09,.19,.04][family],tip=[.033,.087,.116,.071][family]
  const hinge=[.98,1.22,1.33,1.06][family]
  const stations=[
    [aft,width,deck,cut,-drop+.03,tail-aft],
    [hinge,width*.82,deck+(peak-.045-deck)*(aft-hinge)/(aft-.48),span,-drop,.06],
    [.48,.29,peak-.045,(knee+span)*.5,-drop*.76,0],
    [-.28,.235,peak,knee,-drop*.45,0],
    [-1.03,.185,peak-.124,knee*.81,-drop*.33,0],
    [nose+.87,tip+.03,-.038,tip+.184,-.213,0],
    [nose,tip,-.196,tip+.041,-.23,0]
  ]
  // Continuous spine, tapered keel and dark lower chine. A single bow
  // terminates all three surfaces, including on the long split-tail craft.
  const floor=(i)=>[-.203,-.255,-.29,-.29,-.265,-.244,-.299][i]
  for(let i=0;i<stations.length-1;i++){
    const [z,w,y]=stations[i],[z1,w1,y1]=stations[i+1]
    const spine=(u,t,under=false)=>[(2*u-1)*(w+(w1-w)*t),
      under?floor(i)*(1-t)+floor(i+1)*t:y+(y1-y)*t,z+(z1-z)*t]
    skin.grid(1,1,(u,t)=>spine(u,t),i<2||family!==1?paint:accent,0,0,false,true)
    metal.grid(1,1,(u,t)=>spine(u,t,true),iron,0,1,false)
    for(const s of [-1,1])metal.grid(1,1,(u,t)=>{
      const p=spine(s>0?1:0,t),q=spine(s>0?1:0,t,true)
      return [p[0],q[1]+u*(p[1]-.09-q[1]),p[2]]
    },ink,0,1,false,s<0)
  }
  for(const i of [0,stations.length-1]){
    const [z,w,y]=stations[i]
    skin.grid(1,1,(u,t)=>[(2*u-1)*w,floor(i)+t*(y-floor(i)),z],i?paint:accent,0,0,false,!i)
  }

  // A low framed windscreen follows the spine. Only the glass and its
  // gasket get subdivision, leaving the neighbouring facets planar.
  const canopy=[[0,peak-.12,.64,.235,.039],[0,peak+.04,.25,.25,.127],
    [0,peak-.038,-.74,.19,.117],[0,peak-.289,-1.89,.086,.013]]
  const lines=ghost?4:preview?10:7,across=ghost?4:preview?8:6
  fairing(skin,canopy,across,lines,subdiv,ink,2)
  fairing(glass,canopy.map(([x,y,z,w,h])=>[x,y+.011,z,w*.82,h+.012]),
    across,lines,subdiv,ghost?'#74accc':'#d5e8ff',0,tex.canopy)

  // Exposed service bay, printed on the sloping deck behind the cockpit.
  const grate=width*[.66,.83,.57,.5][family],top=peak-.045
  const hood=(u,t)=>[(2*u-1)*(grate*(1-t)+.21*t),deck+.008+(top-deck)*t,aft+(.48-aft)*t]
  skin.grid(2,2,hood,'#ffffff',tex.drive,1,false,true)
  const pods=[],exhaust=[],armor=[],vents=[],lights=[],rails=[],vanes=[],sensors=[],struts=[]
  function nozzle(x,r,stretch=1){
    const y=-.034,at=aft+.052
    const pod={first:metal.pos.length,start:metal.index.length,side:x<0?-1:1}
    const lip=[]
    for(let i=0;i<=bevel;i++){
      const a=i*Math.PI/(2*bevel)
      lip.push([.907+.095*Math.cos(a),.038+.026*Math.sin(a)])
    }
    // Tapered heat shield. The flange is almost square at the deck
    // and closes around the nozzle without a second external pod.
    const shield=r*stretch
    metal.loft([[x,y,at-.008,shield*1.03,r*1.04],
      [x,y,at-.04,shield*1.15,r*1.075],[x,y,at-.16,shield*.98,r]],
      ring,rows,.51,iron,tex.nacelle,1)
    const start=metal.pos.length
    metal.lathe(x,y,at,r,[[1,-.078],...lip,[.772,.064]],steps,'#51535a')
    metal.lathe(x,y,at,r,[[.772,.064],[.68,.005],[.37,.006]],steps,ink)
    metal.lathe(x,y,at,r,[[.37,.006],[.29,.032],[.08,.031]],steps,'#e57913')
    for(let i=start;i<metal.pos.length;i+=3)metal.pos[i]=x+(metal.pos[i]-x)*stretch
    if(!ghost)pods.push({...pod,end:metal.pos.length,count:metal.index.length-pod.start})
    exhaust.push([x,y,at+.049,r,stretch])
  }
  if(!offset){
    nozzle(0,.15,2.77)
    badge.grid(1,1,(u,t)=>{
      const [,y,z]=hood(u,.035+t*.34)
      return [(u-.5)*.505,y+.02,z]
    },'#fffbee',tex.number+slot%12,0,false,true)
  }else{
    // A flush tail identifier remains visible from the low chase camera.
    const size=Math.min(.235,offset-.183)
    badge.grid(1,1,(u,t)=>[(2*u-1)*size,-.139+t*.281,aft+.007],
      '#fffbee',tex.number+slot%12,0,false,true)
  }
  for(const s of [-1,1]){
    const stripe=family===3||family===1?enamel:accent
    const end=s<0||family===1||family===2?paint:stripe
    const mid=family===2?accent:paint
    const band=family===0?paint:s>0?enamel:family===3?accent:paint
    const mark=family===1?tex.crest:family===2?tex.blade:tex.flash
    const livery=[[end,family===2?tex.flash:family===3?tex.vector:tex.edge],[s>0?mid:stripe,mark],[accent,tex.band],
      [band,tex.band],[family===3?enamel:mid,tex.arrowhead],[paint,0]]
    const first=skin.pos.length,start=skin.index.length
    foil(skin,s,stations,cols,bevel,livery,family===1?enamel:ink,iron,()=>{
      wings.push({side:s,first,end:skin.pos.length,start,count:skin.index.length-start})
    })
    // Project the unmirrored number onto each folded side. Leave the base
    // stripe visible around it, independent of the chosen profile colour.
    const inset=(u,t)=>{
      const a=stations[2],b=stations[3],v=.06+.88*t
      const [,x,y,w,h]=a.map((n,k)=>n+(b[k]-n)*v)
      const k=.10+(s>0?u:1-u)*.61
      return [s*(x+(w-x)*k),y+(h-y)*k+(w-x)*k*(1-k)*.083+.013,a[0]+(b[0]-a[0])*v]
    }
    badge.grid(cols,2,inset,'#fffbee',tex.number+slot%12,0,false,true)
    if(offset)nozzle(s*offset,.157)
    const x=s*width
    armor.push([paint,x*.83,deck-.017,aft+.016,width*.31,.052,.054])
    rails.push([silver,x*.83,-.175,aft+.029,width*.31,.026,.067])
    vents.push([ink,x*.85,.083,aft+.012,width*.23,.064,.03])
    sensors.push(['#c4280e',x*.85,.088,aft+.033,.045,.028,.018])
    lights.push([paint,s*cut,-drop+.008,tail+.003,.078,.024,.024])
    const [px,py,pz]=hood(s>0?1:0,.5)
    const slope=Math.hypot(aft-.48,top-deck),tilt=Math.atan2(top-deck,aft-.48)
    struts.push([iron,px,py+.011,pz,.04,Math.hypot(slope,grate-.21),.04,Math.PI/2+tilt,0,
      -s*Math.atan2(grate-.21,slope)])
    const n=ghost?1:compact?3:6
    for(let j=0;j<n;j++){
      const t=offset?.14+j*.68/n:.42+j*.45/n,[x,y,z]=hood(s>0?.81:.19,t)
      vanes.push([j%3?iron:silver,x,y+.015,z,Math.abs(x)*.64,.025,.052,tilt+.23])
    }
  }
  if(ghost){
    // Static translucent fittings can be packed with the hull. Keep one
    // sorted transparent draw per ghost, independent of engine count.
    const m=new T.Matrix4(),tint=new T.Color()
    for(const [name,list] of Object.entries({armor,vents,rails,vanes,lights,struts,sensors})){
      const bank=fittings(airframe,name,kit.geometry.echo,material,list)
      for(let i=0;i<list.length;i++){
        bank.getMatrixAt(i,m);bank.getColorAt(i,tint)
        skin.append(bank.geometry,m,tint)
      }
    }
    skin.finish(airframe,'Hologram',material)
  }else{
    const body=skin.finish(airframe,'Monocoque and lifting surfaces',kit.parts.skin)
    const turbines=metal.finish(airframe,'Turbines and ducts',kit.parts.joints)
    const canopy=glass.finish(airframe,'Canopy',kit.parts.visor)
    root.userData.damage=breakaway(body,wings,turbines,pods,canopy)
    badge.finish(airframe,'Race transponder',material)
    fittings(airframe,'Inlet rails and louvers',kit.geometry.plate,kit.parts.hull,[...armor,...rails,...vanes])
    fittings(airframe,'Hydraulic braces',kit.geometry.strut,kit.parts.frame,struts)
    fittings(airframe,'Transponders',kit.geometry.lens,kit.parts.glow,sensors)
    fittings(airframe,'Recesses and actuators',kit.geometry.plate,kit.parts.frame,vents)
    fittings(airframe,'Position lights',kit.geometry.plate,kit.parts.glow,lights)
    const cracks=fittings(airframe,'Canopy fractures',kit.geometry.plate,kit.parts.glow,[
      ['#b2dcff',-.054,peak+.166,.18,.014,.013,.25,.075,.59],
      ['#f1ffff',-.083,peak+.135,.36,.011,.014,.19,.32,-.41],
      ['#a7d6ef',.046,peak+.16,.088,.015,.013,.184,.12,-.9]
    ])
    cracks.userData.fracture=true
    powerplant(root,kit,exhaust,compact)
    const trail=new Panels(flameMaterial,16)
    for(const [x,y,,r,stretch] of exhaust){
      const a=1.28*r
      trail.quad([x-.062,y-.07,1],[x+.062,y-.07,1],[x+a*stretch,y+a,0],[x-a*stretch,y+a,0],'#fff4dd')
      trail.quad([x-.02,y-.13,1.17],[x+.02,y-.13,1.17],[x,y+a,0],[x,y-a,0],'#fff4dd')
    }
    const flames=trail.count
    // Glow stays on the nozzle plane as the plume stretches.
    for(const [x,y,,r,stretch] of exhaust){
      const a=5.1*r,z=.054
      trail.quad([x-a*stretch,y-a,z],[x+a*stretch,y-a,z],[x+a*stretch,y+a,z],[x-a*stretch,y+a,z],'#fff4dd')
    }
    const streaks=trail.count
    for(const [x,y,,r,stretch] of exhaust){
      const w=r*8.6*Math.sqrt(stretch),h=r*.82,z=.066
      trail.quad([x-w,y-h,z],[x+w,y-h,z],[x+w,y+h,z],[x-w,y+h,z],'#ffffff')
    }
    const mesh=trail.finish()
    // Stretch from a common nozzle plane towards the camera.
    for(let i=0;i<trail.count;i++){
      const u=i<flames?.01:.51
      if(i>=streaks)trail.shade.fill(94,i*12,i*12+12)
      trail.uv.set([u,0,u+.48,0,u+.48,1,u,1],i*8)
    }
    mesh.position.z=exhaust[0][2];mesh.userData.engines=exhaust.length
    mesh.renderOrder=3;root.add(mesh);root.userData.jet=mesh
  }
  root.userData.fittings=[]
  root.traverse(o=>{
    if(!o.isInstancedMesh)return
    o.visible=false
    if(!ghost){
      if(o.parent===airframe)o.userData.loose=o.count===2?2:4
      root.userData.fittings.push(o)
    }
  })
  return root
}
