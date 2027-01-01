import * as T from '../triggerfriends/three.module.min.js'
import {reactorMaterial} from './cells.js'
import {paint} from './art.js'
import {mix} from './rules.js'

// Linear data maps. The same recessed cuts drive the tangent normals and
// the matte edges on the brushed plating. No image readback during play.
function panelMaps(){
  const n=256
  const relief=paint(c=>{
    c.fillStyle='#888';c.fillRect(0,0,n,n)
    // UV1 selects one of four baked panels. Use continuous lines across
    // the wrap of the nacelle and leave the turbine lip almost polished.
    for(let i=0;i<880;i++){
      const h=mix(85,i)
      c.fillStyle=i%2?'#ffffff0d':'#00000012'
      c.fillRect(h%256,(h>>8)&255,9+h%53,1)
    }
    for(const [x,y,w,h] of [[3,3,121,121],[11,11,45,17],[65,11,51,17],[11,36,105,79]]){
      c.strokeStyle='#444';c.lineWidth=2;c.strokeRect(x,y,w,h)
      c.strokeStyle='#bcbcbc';c.lineWidth=1;c.strokeRect(x+2,y+2,w-4,h-4)
    }
    for(let i=0;i<6;i++)c.fillRect(72,45+i*6,33,3)
    for(let i=0;i<8;i++){
      c.fillStyle='#686868'
      c.beginPath();c.moveTo(18+10*i,104);c.lineTo(24+10*i,95)
      c.lineTo(30+10*i,95);c.lineTo(24+10*i,104);c.fill()
    }
    for(const x of [18,109])for(const y of [43,108]){
      c.fillStyle='#222';c.fillRect(x-1,y-1,3,3)
    }
    function groove(x,y,w,h){
      c.fillStyle='#585858';c.fillRect(x,y,w,h)
      c.fillStyle='#adadad';c.fillRect(x,y+h,w,1)
    }
    for(const y of [145,188,216,239])groove(0,y,128,2)
    for(const x of [19,47,81,109]){
      groove(x,148,1,39)
      for(let j=0;j<5;j++)groove(x-4,164+4*j,8,2)
    }
    for(const x of [142,151,232,241])groove(x,128,1,128)
    for(let i=0;i<9;i++){
      groove(165+2*i,168+4*i,28,2)
      groove(134+i*14,40,1,14)
    }
    groove(128,28,128,1);groove(128,95,128,1)
    for(let i=0;i<320;i++){
      const h=mix(154,i)
      c.fillStyle='#ffffff38';c.fillRect(h%256,(h>>9)&255,1+h%6,1)
    }
  },n,n)
  const src=relief.image.getContext('2d').getImageData(0,0,n,n).data
  const at=(x,y)=>src[((y&255)*n+(x&255))*4]
  // Match the source canvas' byte rounding and Y convention. A raw data
  // texture preserves normal RGB even where the roughness byte is low.
  const bytes=new Uint8ClampedArray(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*4,p=((n-1-y)*n+x)*4
    const a=(at(x-1,y)-at(x+1,y))/95,b=(at(x,y+1)-at(x,y-1))/95
    const k=127/Math.hypot(a,b,1)
    bytes[p]=128+a*k;bytes[p+1]=128+b*k;bytes[p+2]=128+k
    bytes[p+3]=176+Math.abs(at(x,y)-136)+(mix(75,i)%38)+18*Math.sin(y*.17+x*.04)
  }
  const normalMap=new T.DataTexture(new Uint8Array(bytes.buffer),n,n)
  normalMap.channel=1;normalMap.colorSpace=T.NoColorSpace
  normalMap.magFilter=T.LinearFilter;normalMap.minFilter=T.LinearMipmapLinearFilter
  normalMap.wrapS=normalMap.wrapT=T.RepeatWrapping
  normalMap.generateMipmaps=true;normalMap.needsUpdate=true
  relief.dispose()
  return {normalMap}
}

// r160 uses the same UV1, filter and mip selection for both fields.
// Apply after the plate material has established its joint roughness.
function packedPanels(material){
  const extend=material.onBeforeCompile
  material.onBeforeCompile=shader=>{
    extend.call(material,shader)
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <normal_fragment_begin>',`
        vec4 vfPanel=texture2D(normalMap,vNormalMapUv);
        roughnessFactor*=vfPanel.a;
        #include <normal_fragment_begin>
      `)
      .replace('#include <normal_fragment_maps>',T.ShaderChunk.normal_fragment_maps
        .replaceAll('texture2D( normalMap, vNormalMapUv )','vfPanel'))
  }
}

function studio(){
  const env=paint((c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h)
    for(const [p,color] of [[0,'#e5f6ff'],[.26,'#869bb9'],[.44,'#ffffff'],[.49,'#495267'],
      [.54,'#151927'],[.77,'#746860'],[1,'#272836']])g.addColorStop(p,color)
    c.fillStyle=g;c.fillRect(0,0,w,h)
    for(const x of [4,84,156,214]){
      c.fillStyle='#222c42';c.fillRect(x,12,24,44)
      c.fillStyle='#ffffff';c.fillRect(x+24,12,12,44)
    }
  },256,128)
  env.mapping=T.EquirectangularReflectionMapping
  env.magFilter=T.LinearFilter
  return env
}

// XY outline, local +Z towards the viewer. Keep the final bounds exactly
// one unit wide on each axis so the same fittings work on gantries and ships.
function casting(mobile){
  const a=.36,b=.5
  const path=new T.Shape()
  path.moveTo(mobile?-b:-a,-b)
  const outline=mobile?[[b,-b],[b,a],[a,b],[-a,b],[-b,a]]:
    [[a,-b],[b,-a],[b,a],[a,b],[-a,b],[-b,a],[-b,-a]]
  for(const [x,y] of outline)path.lineTo(x,y)
  path.closePath()
  const bsize=.038,thick=.06
  const geo=new T.ExtrudeGeometry(path,{depth:1-2*thick,bevelEnabled:true,bevelSegments:mobile?1:2,
    bevelThickness:thick,bevelSize:bsize,curveSegments:1,steps:1})
  geo.center().scale(1/(1+2*bsize),1/(1+2*bsize),1)
  const {position:p,normal,uv}=geo.attributes
  for(let i=0;i<p.count;i++){
    const x=normal.getX(i),y=normal.getY(i)
    uv.setXY(i,.5+(Math.abs(x)>.7?-p.getZ(i)*Math.sign(x):p.getX(i)),
      .5+(Math.abs(y)>.7?-p.getZ(i)*Math.sign(y):p.getY(i)))
  }
  // ExtrudeGeometry duplicates vertices at UV cuts. Merge the face
  // contributions only within the bevel, retaining deliberate creases.
  const groups=new Map(),origin=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3()
  for(let i=0;i<p.count;i+=3){
    origin.fromBufferAttribute(p,i)
    v.fromBufferAttribute(p,i+1).sub(origin)
    w.fromBufferAttribute(p,i+2).sub(origin)
    const area=v.cross(w).length()
    for(let j=i;j<i+3;j++){
      const key=[p.getX(j),p.getY(j),p.getZ(j)].map(x=>Math.round(x*1e5)).join('/')
      if(!groups.has(key))groups.set(key,[])
      groups.get(key).push([j,new T.Vector3().fromBufferAttribute(normal,j),area])
    }
  }
  for(const group of groups.values())for(const [i,n] of group){
    v.set(0,0,0)
    for(const [,other,area] of group)if(n.dot(other)>.48)v.addScaledVector(other,area)
    v.normalize();normal.setXYZ(i,v.x,v.y,v.z)
  }
  // A vertex is reusable only when every Float32 component (including
  // signed zero) matches. Preserve UV seams, creases and triangle order.
  const table=new Map(),vertices=[],index=new Uint16Array(p.count)
  const tuple=new Float32Array(8),bits=new Uint32Array(tuple.buffer)
  for(let i=0;i<p.count;i++){
    tuple.set(p.array.subarray(i*3,i*3+3))
    tuple.set(normal.array.subarray(i*3,i*3+3),3)
    tuple.set(uv.array.subarray(i*2,i*2+2),6)
    const key=bits.join('/')
    if(!table.has(key)){
      table.set(key,vertices.length/8)
      vertices.push(...tuple)
    }
    index[i]=table.get(key)
  }
  const block=new T.InterleavedBuffer(new Float32Array(vertices),8)
  const result=new T.BufferGeometry()
  result.setAttribute('position',new T.InterleavedBufferAttribute(block,3,0))
  result.setAttribute('normal',new T.InterleavedBufferAttribute(block,3,3))
  result.setAttribute('uv',new T.InterleavedBufferAttribute(block,2,6))
  result.setIndex(new T.BufferAttribute(index,1))
  geo.dispose()
  return result
}

// Printed skins, distant silhouettes and thin track trim use an indexed
// six-sided extrusion with two clipped shoulders. No repeated bevel rings
// behind a decal or at subpixel scale. The full fittings use casting().
export function atlasProfile(){
  const ring=[[-.5,-.5],[.5,-.5],[.5,.46],[.46,.5],[-.46,.5],[-.5,.46]]
  const pos=[],uv=[],indices=[]
  for(const z of [.5,-.5]){
    const base=pos.length/3
    for(const [x,y] of ring){pos.push(x,y,z);uv.push(.5+x*Math.sign(z),y+.5)}
    for(let i=1;i<5;i++){
      if(z>0)indices.push(base,base+i,base+i+1)
      else indices.push(base,base+i+1,base+i)
    }
  }
  for(let i=0;i<6;i++){
    const [x,y]=ring[i],[u,v]=ring[(i+1)%6],base=pos.length/3
    pos.push(x,y,.5,x,y,-.5,u,v,-.5,u,v,.5)
    if(i===3)uv.push(1,0,1,1,0,1,0,0)
    else if(i===0)uv.push(0,1,0,0,1,0,1,1)
    else if(i>3)uv.push(1,1,0,1,0,0,1,0)
    else uv.push(0,0,1,0,1,1,0,1)
    indices.push(base,base+1,base+2,base,base+2,base+3)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices);geo.computeVertexNormals()
  return geo
}

// r160: retain the filtered studio map for broad highlights. Sample the
// sector panorama along the material's actual reflected view direction.
function environment(parts,sky,fill,key,rim){
  const blend={value:new T.Vector4()}
  const source=T.ShaderChunk.envmap_physical_pars_fragment.replace(
    'return envMapColor.rgb * envMapIntensity;',`
      vec2 uv=vec2(0.5+reflectVec.x*.45+reflectVec.z*.55,
        clamp(.51+reflectVec.y*.53,.06,.94));
      vec3 local=texture2D(vfSky,vec2(uv.x,(uv.y+vfBlend.y)/8.)).rgb;
      if(vfBlend.z<1.)local=mix(texture2D(vfSky,vec2(uv.x,(uv.y+vfBlend.x)/8.)).rgb,local,vfBlend.z);
      float strength=(1.-roughness*.76)*vfBlend.w;
      return (envMapColor.rgb*mix(vec3(1.),.52+local*1.6,strength)+local*.52*strength)*envMapIntensity;`)
  for(const mat of Object.values(parts))if(mat.envMap){
    const extend=mat.onBeforeCompile
    mat.onBeforeCompile=shader=>{
      extend.call(mat,shader)
      shader.uniforms.vfSky={value:sky}
      shader.uniforms.vfBlend=blend
      shader.fragmentShader=shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>',
        'uniform sampler2D vfSky; uniform vec4 vfBlend;\n'+source)
    }
  }
  const lamps=[fill,key,rim],tints=[
    [0xc6deff,0xffccb5,0xc0adff,0xaedfff,0x71d6f7,0xffccb1,0x9caaff,0xbce7d7],[0xfff3df,0xffce88,0xe3d6ff,0xfff0cc,0xc0ffff,0xffd18e,0xe3efff,0xffedb5],[0x5bddff,0xff853c,0xfa567f,0x67fbff,0x38f2ff,0x62e8f1,0xac77ff,0xadc56a]
  ].map(row=>row.map(rgb=>new T.Color(rgb)))
  return (a,b,t,quality,tunnel,sun)=>{
    blend.value.set(7-a,7-b,t,(1-.67*tunnel)*(quality===1?.44:quality===0?.73:1))
    for(let i=0;i<3;i++)lamps[i].color.copy(tints[i][a]).lerp(tints[i][b],t)
    const open=1-tunnel
    key.position.copy(sun.dir).multiplyScalar(open)
    key.position.x+=.39*tunnel;key.position.y+=.78*tunnel;key.position.z+=.49*tunnel
    rim.position.set(-key.position.x,.43,-key.position.z)
    key.intensity=1.14*tunnel+open*(.94+sun.params.w*1.86)
    fill.intensity=1.09-.13*open
    rim.intensity=2.1+.44*open
  }
}

export function hardware(world,atlas,mobile=false,sky){
  const maps=panelMaps(),env=studio()
  const metal=(roughness,metalness,extra={})=>new T.MeshStandardMaterial({
    ...maps,normalScale:new T.Vector2(.36,.36),roughness,metalness,envMap:env,envMapIntensity:1.55,
    ...extra})
  const hull=metal(.35,.8),frame=metal(.6,.9)
  const glow=new T.MeshStandardMaterial({roughness:.27,metalness:.25,emissive:0xffffff,emissiveIntensity:2.2})
  // Colour the emission with the same RGB as the instance or the vertex.
  glow.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n totalEmissiveRadiance *= diffuseColor.rgb;')
  }
  const enamel=atlas.clone()
  enamel.magFilter=T.LinearFilter;enamel.needsUpdate=true
  const skin=metal(.61,.23,{map:enamel,vertexColors:true,side:T.DoubleSide,envMapIntensity:.46})
  skin.normalScale.set(.46,.46)
  const joints=metal(.6,.9,{map:atlas,vertexColors:true,side:T.DoubleSide,envMapIntensity:.52})
  const visor=new T.MeshStandardMaterial({map:enamel,side:T.DoubleSide,vertexColors:true,color:0xa2ccf7,
    emissive:0x488dc1,emissiveIntensity:2.1,emissiveMap:enamel,
    roughness:.28,metalness:.32,envMap:env,envMapIntensity:.91})
  // Plate castings share a draw, including brushed and gunmetal instances.
  const plates=hull.clone()
  plates.customProgramCacheKey=()=>sky?'vf-plates-sky':'vf-plates'
  plates.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float joint; varying float vJoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vJoint=joint;')
    shader.fragmentShader='varying float vJoint;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',T.ShaderChunk.roughnessmap_fragment.replace('= roughness;','= mix(roughness,0.6,vJoint);'))
      .replace('#include <metalnessmap_fragment>',T.ShaderChunk.metalnessmap_fragment.replace('= metalness;','= mix(metalness,0.9,vJoint);'))
  }
  const clock={value:0},inventory=reactorMaterial(skin,clock,mobile)
  const parts={hull,frame,glow,skin,joints,visor,plates,inventory}
  for(const mat of Object.values(parts))if(mat.normalMap)packedPanels(mat)
  // The visor uses the same filtered enamel for both terms.
  visor.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
      'totalEmissiveRadiance *= sampledDiffuseColor.rgb;')
  }
  const geometry={plate:casting(mobile),echo:atlasProfile(),
    strut:new T.CylinderGeometry(.5,.5,1,mobile?12:20),lens:new T.SphereGeometry(.5,mobile?10:16,mobile?6:8)}
  for(const g of Object.values(geometry))g.setAttribute('uv1',g.attributes.uv)
  const fill=new T.HemisphereLight(0xe4f2ff,0xa58475,1.28)
  const key=new T.DirectionalLight(0xffefd7,1.75),rim=new T.DirectionalLight(0xa6eaff,2.1)
  key.position.set(4,8,5);rim.position.set(-5,3,-7)
  world.add(fill,key,rim)
  const exhaust=new T.PointLight(0xff6729,.9,2.5,2)
  // Reparent this one lamp when the followed pilot changes. Hidden pilots
  // and ghosts must not add another light or another shader permutation.
  const magnetic=new T.Color(0x66efff)
  const overdrive=new T.Color(0x74caff),idle=new T.Color(0xff6314),turbo=new T.Color(0x27ffab),stop=new T.Color(0xff1126)
  function power(root,t,speed,motion,crash,pulse=0,fx,loss,over=false){
    const {socket,rotors,cores}=root.userData
    // A hidden ship would otherwise remove a point light and trigger new
    // permutations of every lit shader on the very first crash.
    const host=crash?world:socket
    if(exhaust.parent!==host)host.add(exhaust)
    const phase=motion?Math.sin(t*.31):0
    exhaust.color.copy(idle).lerp(over?overdrive:pulse>0?turbo:stop,Math.abs(pulse))
    exhaust.intensity=crash?0:.34+.18*speed+.04*phase+Math.abs(pulse)*.38
    const field=fx?Math.min(1,fx.pulse+.79*fx.pre+.34*fx.apex):0
    if(field&&!crash){
      exhaust.color.lerp(magnetic,field*(1-Math.abs(pulse)))
      exhaust.intensity+=field*.55
    }
    if(loss)exhaust.intensity*=loss.power
    if(root.userData.shoes)root.userData.shoes.position.y=fx&&motion?-.14*field-.51*fx.settle:0
    for(const rotor of rotors)rotor.rotation.z=motion?t*.066:0
    for(const core of cores)core.scale.z=.97+.32*speed+.08*phase+.54*pulse
  }
  const daylight=sky?environment(parts,sky,fill,key,rim):()=>{}
  // r160 unrolls the point-light loop. Reject disabled and out-of-range
  // lamps before evaluating their BRDF. Keep all other light types intact.
  const pointChunk=T.ShaderChunk.lights_fragment_begin.replace('RE_Direct( directLight',
    'if(directLight.visible) RE_Direct( directLight')
  for(const mat of Object.values(parts)){
    const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey()
    mat.customProgramCacheKey=()=>key+'-local'
    mat.onBeforeCompile=shader=>{
      compile.call(mat,shader)
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',pointChunk)
    }
  }
  return {parts,geometry,power,mobile,clock,daylight,dispose(){
    exhaust.removeFromParent()
    for(const m of Object.values(parts))m.dispose()
    for(const g of Object.values(geometry))g.dispose()
    for(const m of [...Object.values(maps),env,enamel])m.dispose()
  }}
}

// Attach a reusable part to its local mechanical parent. Templates keep
// their hierarchy, but repeated parts share immutable vertex data.
export function fitting(kit,parent,name,shape,role,tint,x,y,z,w,h,d,rx=0,ry=0,rz=0){
  const part=new T.Mesh(kit.geometry[shape],kit.parts[role])
  part.name=name;part.userData.tint=new T.Color(tint)
  part.position.set(x,y,z);part.scale.set(w,h,d);part.rotation.set(rx,ry,rz)
  parent.add(part)
  return part
}

