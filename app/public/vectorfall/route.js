import * as T from '../triggerfriends/three.module.min.js'
import {shaftShell} from './shaft.js'
import {gallery,outerRing} from './branches.js'
import {motionShader} from './kinetic.js'
import {atlasProfile} from './hardware.js'
import {sectionVisibility} from './visibility.js'
import {layerWriter,layerReader} from './layers.js'
import {landscape} from './worlds.js'
import {areaAt,architecture} from './districts.js'
import {trim} from './trim.js'
import {receivers} from './shadows.js'
import {Panels,natural,tile as tex} from './art.js'
import {sectorKit,FORK_LOCK,FORK_MERGE,mix,clamp,smooth,sideGate,fall,travel,BLOCK} from './rules.js'
import {inside,bridgeAt,landmarks,seam} from './scenery.js'
export {inside}
const {sin,cos,atan}=Math
export const palettes=[
  ['#97a5b4','#a3acb0','#707e8d','#a83d32','#202435','#ffe2ad'],
  ['#9d5740','#af8263','#806668','#c74721','#241e2a','#ffcb77'],
  ['#595e80','#77869d','#596886','#ea3027','#212941','#9bd7ed'],
  ['#78b6cf','#96c0d0','#647f98','#f76613','#172944','#ffe5ac'],
  ['#125475','#82c4ca','#427193','#ffb42b','#0a2033','#a9fff5'],
  ['#ce7956','#c7946e','#977963','#f35221','#342337','#74fffa'],
  ['#131532','#a4acc9','#75799b','#6544c4','#14152b','#bfafff'],
  ['#71958c','#a0a997','#526967','#efb937','#172932','#f4e3a9']
]
// A slow phase drift separates open sweepers from short bends. Compute
// heading and slope from the same functions, including their derivatives.
// Distances, lane centres in simulation space and timing never depend on it.
const sweep=z=>z/148+.45*sin(z/268)
const bend=z=>z/71-.52*sin(z/202)
const grade=z=>z/124+.38*sin(z/234)
export const cx=z=>sin(sweep(z))*36+sin(bend(z))*8.3
export const cy=z=>sin(grade(z))*9.6+cos(z/69)*3.1
export const yaw=z=>-atan(cos(sweep(z))*36*(1/148+.45*cos(z/268)/268)+
  cos(bend(z))*8.3*(1/71-.52*cos(z/202)/202))
export const pitch=z=>atan(cos(grade(z))*9.6*(1/124+.38*cos(z/234)/234)-sin(z/69)*3.1/69)
export const bank=z=>sin(sweep(z))*.054+sin(bend(z))*.068
// Direct mapped and bounded. Fractional positions have exact Float64
// tags, so the sampled path is identical through lane changes and jumps.
const frames=Array.from({length:512},()=>({z:NaN}))
function localFrame(z){
  const f=frames[((z*16)^((z*16)>>9))&511]
  if(f.z!==z){
    f.z=z;f.a=yaw(z);f.angle=bank(z);f.pitch=pitch(z)
    f.x=cx(z);f.y=cy(z);f.ca=cos(f.a);f.sa=sin(f.a)
    f.cb=cos(f.angle);f.sb=sin(f.angle)
  }
  return f
}
const stone='#e3e7ed',paper='#ffffff'
const decks=[tex.deck,tex.steelDeck,tex.ceramicDeck,tex.ceramicDeck,tex.deck,tex.steelDeck,tex.ceramicDeck,tex.deck]
const bounce=new T.Color('#30405a')
const steam=new T.Color('#ffcb92'),dust=new T.Color('#98b2ca')
const pose=new T.Object3D(),color=new T.Color()

// Reuse a single instanced profile per 64 metre section. Only the newly
// exposed section is uploaded as the track scrolls past the camera.
export function boxMaterial(map,kind='shared'){
  // The standalone hangar can share a material. The race has separate
  // programs, so static sections never fetch animation parameters.
  const staticOnly=kind==='static',dynamicOnly=kind==='dynamic'
  const material=new T.MeshBasicMaterial({map,vertexColors:true})
  material.customProgramCacheKey=()=> 'vf-box-'+kind
  material.userData.kind=kind
  material.userData.range={value:315}
  material.userData.tick={value:0}
  material.onBeforeCompile=shader=>{
    const mode=staticOnly?'const float moving=0.;':dynamicOnly?'const float moving=1.;':'attribute float moving;'
    shader.vertexShader=mode+' attribute vec2 cell;\n'+shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\n vMapUv=(cell+vec2(4.5)+uv*vec2(119.,cell.x==896.&&(cell.y==640.||cell.y==704.)?55.:119.))/1024.0;')
    // Bake a stronger contact gradient at the base of static supports.
    if(!dynamicOnly)shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      if(moving<.5 && position.y<0. && cell.y!=640. && cell.y!=384.)
        vColor.rgb*=mix(.96,.69,smoothstep(1.7,9.,length(instanceMatrix[1].xyz)));
    `)
    // Keep active gates clear through the preparation window. Only their
    // last few metres at the back of the draw range blend into the horizon.
    if(staticOnly)return
    shader.vertexShader='uniform float vfFar;\n'+shader.vertexShader.replace('#include <fog_vertex>',`
      #include <fog_vertex>
      #ifdef USE_FOG
        if(moving>0.5) vFogDepth=max(0.0,vFogDepth-vfFar+68.0)*vfFar/68.0;
      #endif`)
    shader.uniforms.vfFar=material.userData.range
    motionShader(shader,material.userData.tick)
  }
  return material
}
export function boxes(parent,material,capacity,dynamic=false,attach){
  const geo=atlasProfile()
  const tint=[],normals=geo.getAttribute('normal'),points=geo.getAttribute('position')
  for(let i=0;i<normals.count;i++){
    const light=(.77+normals.getY(i)*.23-normals.getX(i)*.16+normals.getZ(i)*.16)*(points.getY(i)<0?.76:1)
    tint.push(light,light,light)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  if(material.userData.kind==='shared')geo.setAttribute('moving',new T.BufferAttribute(new Float32Array(normals.count).fill(dynamic?1:0),1))
  // The normals have already been baked into the tint. Atlas offsets
  // are exact integer texels from 0 to 896, never normalised.
  geo.deleteAttribute('normal')
  const cells=new T.InstancedBufferAttribute(new Uint16Array(capacity*2),2)
  geo.setAttribute('cell',cells)
  if(material.userData.kind!=='static')geo.setAttribute('vfMotion',new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage))
  const mesh=new T.InstancedMesh(geo,material,capacity)
  mesh.frustumCulled=false;mesh.count=0;parent.add(mesh)
  mesh.setColorAt(0,color)
  for(const a of [cells,mesh.instanceColor,mesh.instanceMatrix])a.setUsage(T.DynamicDrawUsage)
  function put(z,x,y,w,h,depth,tone,id=0,roll=0,vertical=false,sweep=0,asset,tumble=0){
    const f=localFrame(z),a=f.a,b=vertical?0:f.angle
    const side=vertical?x:f.cb*x-f.sb*y
    pose.position.set(f.x+side*f.ca,vertical?f.y+y:f.y+f.sb*x+f.cb*y,-z-side*f.sa)
    pose.scale.set(w,h,depth)
    pose.rotation.set(vertical?0:f.pitch+tumble,a,roll+b,'YXZ')
    if(sweep)pose.rotateY(sweep)
    pose.updateMatrix()
    if(asset!=null&&attach?.(asset,pose.matrix,z))return
    const i=mesh.count++
    if(i>=capacity)throw Error('VECTOR FALL instance budget')
    mesh.setMatrixAt(i,pose.matrix)
    color.set(tone)
    if(id===tex.jump||id===tex.duck||id===tex.stop)color.multiplyScalar(1.09)
    // Fixed local haze on the distant furnace tops and the base of the
    // containment stacks, never on a deck, moving obstacle or route sign.
    if(vertical&&Math.abs(x)>19){
      if(id===tex.factory||id===tex.heat)color.lerp(steam,.16)
      if(id===tex.reactor||id===tex.grate)color.lerp(dust,.12)
    }
    // Vary exposure and wear across repeated cladding without extra UV sets.
    if(!dynamic&&(id===tex.metal||id===tex.jacket||id===tex.spire||id===tex.grate||
        id===tex.factory||id===tex.reactor||id===tex.bulkhead)){
      color.multiplyScalar(.87+(mix(Math.floor(z),Math.round(x*11))%19)*.01)
    }
    // Grade only the scenery as sections enter the pool. Leave dynamic
    // hazards, lane cues, liveries and graphic panels outside this grade.
    if(!dynamic&&id!==tex.stripe&&(id<tex.kest||id>tex.fork)&&
      (id<tex.station||id===tex.conduit)&&color.g<.6){
      const grey=(color.r*.21+color.g*.72+color.b*.07)*.15
      color.multiplyScalar(.85).addScalar(grey)
      // Cool reflected light keeps the unlit sides of concrete and steel readable.
      if(id!==tex.plain)color.add(bounce)
    }
    mesh.setColorAt(i,color)
    cells.setXY(i,id%8*128,896-(id>>3)*128+(id===tex.fork&&x<0?64:0))
  }
  function finish(){
    if(!mesh.count)return
    for(const a of [cells,mesh.instanceColor,mesh.instanceMatrix]){
      a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*a.itemSize);a.needsUpdate=true
    }
  }
  return {mesh,put,finish}
}
export function route(track,r,index){
  const sections=[]
  for(let i=Math.max(0,index-1);i<=index+2;i++){
    const b=track(i)
    const prev=i?track(i-1).n:b.n,next=track(i+1).n
    const split=travel(b.base+FORK_LOCK,r).d,merge=travel(b.base+FORK_MERGE,r).d
    // Scale both bends by speed. Neither overlaps the first or last encounter.
    const entry=b.fork?travel(b.base+FORK_LOCK+55,r).d-split:0
    const exit=b.fork?merge-travel(b.base+FORK_MERGE-52,r).d:0
    sections.push({...b,prev,next,entry,exit,announce:b.fork?travel(b.base+FORK_LOCK-180,r).d:0,from:travel(b.base,r).d,
      narrowEnd:travel(b.base+86,r).d,widenStart:travel(b.base+(b.fork?FORK_MERGE:668),r).d,to:travel(b.base+BLOCK,r).d,split,merge})
  }
  return trackPath(sections)
}
export function trackPath(sections){
  const band=z=>sections.find(b=>z<b.to)??sections.at(-1)
  function gap(z){
    const b=band(z)
    if(!b.fork||z<=b.split||z>=b.merge)return 0
    const u=Math.min(1,(z-b.split)/b.entry,(b.merge-z)/b.exit)
    return u*u*(3-2*u)*(b.n*2+3.4)
  }
  // Widen before enabling the outer lanes and narrow only after merging.
  // Both cells sharing an endpoint sample exactly the same world width.
  function width(z,sign=0){
    const b=band(z)
    if(sign<0&&b.fork&&z>b.split&&z<b.merge)return b.n*2+1.25*gap(z)/(b.n*2+3.4)
    if(b.prev>b.n&&z<b.narrowEnd)
      return 2*(b.prev+(b.n-b.prev)*smooth(clamp((z-b.from)/(b.narrowEnd-b.from),0,1)))
    if(b.next>b.n&&z>b.widenStart)
      return 2*(b.n+(b.next-b.n)*smooth(clamp((z-b.widenStart)/(b.to-b.widenStart),0,1)))
    return b.n*2
  }
  const roads=z=>gap(z)?[-gap(z),gap(z)]:[0]
  return {sections,band,gap,width,roads,gates:sections.flatMap(b=>b.gates)}
}
const identity=x=>x,leftHalf=x=>Math.min(x,0),rightHalf=x=>Math.max(x,0)
// Cache a cross-section transform instead of evaluating the spline
// four times per panel. Every profile uses exactly the same endpoint.
function edgeTransform(z){
  const {ca,sa,cb,sb,x:ox,y:oy}=localFrame(z)
  return (x,y)=>{
    const side=x*cb-y*sb
    return [ox+side*ca,oy+x*sb+y*cb,-z-side*sa]
  }
}
// Bake pools of light into the deck endpoints. Adjacent strips share their
// light source across the join. Keep the CPU work out of the render loop.
const ambient=[new T.Color('#e6eef7'),new T.Color('#dbc5ba'),new T.Color('#b6c8e3'),...['#cee9ff','#99ddf8','#ffcca6','#b0ade8','#bedeca'].map(c=>new T.Color(c))]
const spill=[new T.Color('#fff3d4'),new T.Color('#ffb067'),new T.Color('#ff6656'),...['#ffb960','#56faff','#7cecdf','#8a78ff','#fff3ae'].map(c=>new T.Color(c))]
const cold=new T.Color('#bae2ff')
function deckLight(colors,first,j,x,edge,sector,tunnel,bridge){
  const step=sector===0?6:sector===1?4:5
  const side=Math.floor((j+step/2)/step)%2?-1:1
  const across=Math.max(0,1-Math.abs(x-side*edge*.6)/(edge*1.6))
  const phase=tunnel?j%4:(j-1)%step
  const lamp=tunnel?cold:sector===2&&side>0?cold:spill[sector]
  const gain=tunnel?(phase===0?.68:.04):phase===0?.87:Math.abs(phase)===1?.26:.03
  const bay=j%4===1,arc=bay&&[0,1,5,6].includes(areaAt(j))
  const f=gain*(.25+.75*across)+(bay?.12*across:0)
  const ao=Math.max(0,1-(edge-Math.abs(x))*.32)
  const base=ambient[sector],shade=(tunnel?.65:bridge?.81:1)*(1-ao*(tunnel?.30:bay?.25:.16))*(arc?.88:1)
  colors[first]*=Math.min(1,base.r*shade+lamp.r*f)
  colors[first+1]*=Math.min(1,base.g*shade+lamp.g*f)
  colors[first+2]*=Math.min(1,base.b*shade+lamp.b*f)
}
// One reusable compiler per JS realm. Workers and synchronous fallback
// execute the exact same procedural factories, with no WebGL context.
let compiler
export function compileLayer(start,path,detail,lightweight=false,buffer){
  compiler??=createCompiler()
  return compiler(start,path,detail,lightweight,buffer)
}
function createCompiler(){
  const parent=new T.Group(),material=new T.MeshBasicMaterial(),boxMat=material
  const fixtures=[],fixtureSlots=[]
  function attach(id,matrix,z){
    // Retain a smaller atlas core as the distant silhouette. Collect local
    // transforms once per section, never regenerate the assembly per frame.
    const f=fixtureSlots[fixtures.length]??={matrix:new T.Matrix4()}
    f.id=id;f.z=z;f.matrix.copy(matrix);fixtures.push(f)
    matrix.scale(coreScale)
  }
  const coreScale=new T.Vector3(.91,.93,.91)
  const strips=new Panels(material,1080),batch=boxes(parent,boxMat,670,false,attach)
  const mark=receivers(strips),writer=layerWriter(strips,batch,fixtures)
  parent.add(strips.mesh)
  const put=batch.put
  // Local architectural panels are upright relative to their anchor.
  // Always clear receiver metadata on reused non-road quads.
  let anchor,ox,oy,dx,dz
  const world=([u,h,v])=>[ox+dx*u-dz*v,oy+h,-anchor-dz*u-dx*v]
  // A non-road quad has no shadow caster. Use that free stream for
  // material, independent UVs and sway phase. All normals stay in the atlas.
  const surfaceData=strips.mesh.geometry.attributes.vfCast
  function nature(tile,z,u0=0,u1=1,v0=0,v1=1){
    if(!(tile>=natural.ice))return
    const id=natural.ice-1-tile,k=(strips.count-1)*4
    surfaceData.setXYZW(k,u0,v0,z,id)
    surfaceData.setXYZW(k+1,u1,v0,z,id)
    surfaceData.setXYZW(k+2,u1,v1,z,id)
    surfaceData.setXYZW(k+3,u0,v1,z,id)
  }
  function facade(z,a,b,c,d,color,tile,light,fade,v0,v1){
    if(anchor!==z){
      const f=localFrame(z)
      anchor=z;ox=f.x;oy=f.y;dx=f.ca;dz=f.sa
    }
    strips.quad(world(a),world(b),world(c),world(d),color,tile,light,fade)
    mark(z,0,0,0,0,0,0,0)
    nature(tile,z,0,1,v0,v1)
  }
  let rockZ
  const endpoint=(z,[x,h])=>{
    const f=localFrame(z)
    return [f.x+f.ca*x,f.y+h,-z-f.sa*x]
  }
  function wall(a,b,c,d,color,tile=0,light=1,fade=1,u0,u1,v0,v1){
    strips.quad(endpoint(rockZ-4,a),endpoint(rockZ+4,b),endpoint(rockZ+4,c),endpoint(rockZ-4,d),color,tile,light,fade)
    mark(rockZ,0,0,0,0,0,0,0)
    nature(tile,rockZ,u0,u1,v0,v1)
  }
  // Share the panel batch and its atlas. Store signed half-widths in
  // otherwise unused receiver data, so camera motion needs no CPU rebuild.
  function card(z,x,lo,hi,base,top,color,tile=0,light=1,fade=.8,slant=0){
    const f=localFrame(z),u=f.x+f.ca*x,v=-z-f.sa*x,h=f.y
    const a=[u,h+lo,v],b=[u,h+hi,v]
    strips.quad(a,a,b,b,color,tile,light,fade)
    mark(z,0,0,0,0,0,0,0)
    nature(tile,z)
    const floor=strips.mesh.geometry.attributes.vfFloor,i=(strips.count-1)*4
    floor.setXYZW(i,-base/2-slant,0,0,-1)
    floor.setXYZW(i+1,base/2-slant,0,0,-1)
    floor.setXYZW(i+2,top/2+slant,0,0,-1)
    floor.setXYZW(i+3,-top/2+slant,0,0,-1)
  }
  // Base contains every permanent lane strip and its three tiers of
  // hardware. Overlay contains the independently replaceable skyline.
  return function compile(start,path,detail,lightweight,buffer){
    const base=detail===null,impostor=detail<0?card:null
    batch.mesh.count=0;strips.count=0;fixtures.length=0;writer.begin()
    for(let j=start/8;j<start/8+8;j++){
      const z=j*8+4,b=path.band(z),edge=b.n*2,a=mix(954,j),sector=b.sector,kit=sectorKit(sector)
      const standardWidth=path.width?.(z)??edge
      const near=detail>0,tunnel=!b.fork&&inside(z),bridge=bridgeAt(j),area=areaAt(j)
      if(!base){
        if(sector>=3){
          rockZ=z
          const bound=at=>(path.width?.(at)??edge)+path.gap(at)
          landscape(put,facade,wall,z,j,bound(z-4),bound(z+4),sector,detail,lightweight,b.fork,tunnel,card)
          writer.endCell(j-start/8)
          continue
        }
        const width=standardWidth
        if(!b.fork)architecture(put,facade,z,j,width,sector,area,detail,lightweight)
        const band=width===edge?b:{...b,n:width/2}
        landmarks(put,facade,z,j,band,near,tunnel,bridge,impostor)
        if(!tunnel&&!b.fork&&!bridge)district(put,z,j,band,near,impostor)
        writer.endCell(j-start/8)
        continue
      }
      const from=edgeTransform(z-4),to=edgeTransform(z+4)
      const [,concrete,metal,signal,carbon,glow]=palettes[sector]
      const hole=path.gates.find(g=>fall(g.k)&&(g.start!=null?z>g.start&&z<g.end:Math.floor(g.d/8)===j))
      const gantry=sector<3&&(j===6||j>12&&(j+sector*5)%27===6)&&!tunnel&&!bridge&&!b.fork&&
        !(sector===2&&[11,12,13,14,15,16,20,21,22].includes(j%32))
      const hall=sector===1&&!b.fork&&(area===0||area===6)
      const open=bridge||b.fork
      const castStyle=gantry?3:(tunnel||hall&&j%2===0)?2:(bridge||j%4===0)?1:0
      const crossing=path.gates.find(g=>!fall(g.k)&&Math.abs(g.d-z)<8)
      for(const mid of path.roads(z)){
        const sign=Math.sign(mid),gate=sideGate(crossing,sign)
        const width=sign<0?(path.width?.(z,sign)??edge):standardWidth
        const loWidth=path.width?.(z-4,sign)??edge,hiWidth=path.width?.(z+4,sign)??edge
        // Widen the gallery shoulders while keeping all lane centres on the
        // same four-metre grid as collisions, pads and pickup models.
        const taper=(x,w)=>x+(w-edge)*(sign<0?Math.sign(x)*clamp((Math.abs(x)-4)/2,0,1):clamp(x/edge,-1,1))
        const put=width===edge?batch.put:(at,x,...args)=>batch.put(at,mid+taper(x-mid,width),...args)
        const branch=sign<0?'#62ebff':'#ffaf49'
        const broken=gate?.hazard==='collapse'&&Math.floor(gate.d/8)===j
        const l=sign*path.gap(z-4),r=sign*path.gap(z+4)
        function strip(x0,h0,x1,h1,tone,id,light=1,fade=1,lane=null){
          // Clip each deck to its half at a split. Coplanar pieces otherwise
          // overlap until both lanes have fully separated.
          const clip=sign===0?identity:sign<0?leftHalf:rightHalf
          const a=clip(l+taper(x0,loWidth)),b=clip(l+taper(x1,loWidth))
          const c=clip(r+taper(x1,hiWidth)),d=clip(r+taper(x0,hiWidth))
          // Coincident x coordinates can also denote a vertical panel.
          if(a===b&&c===d&&(x0!==x1||(a!==l+taper(x0,loWidth)&&c!==r+taper(x0,hiWidth))))return
          strips.quad(from(a,h0),from(b,h1),to(c,h1),to(d,h0),
            tone,id,light,fade)
          mark(z,a,b,c,d,lane==null?0:width,mid,castStyle,gate?.hazard&&gate.hazard!=='cargo'?null:gate,lane)
          if(lane!=null&&id!==tex.check&&id!==tex.plain){
            const i=(strips.count-1)*12
            deckLight(strips.shade,i,j,x0,edge,sector,tunnel,bridge)
            deckLight(strips.shade,i+3,j,x1,edge,sector,tunnel,bridge)
            deckLight(strips.shade,i+6,j+1,x1,edge,sector,tunnel,bridge)
            deckLight(strips.shade,i+9,j+1,x0,edge,sector,tunnel,bridge)
          }
        }
        const shade=sign<0?.85:sign>0?.76:tunnel?.64:gantry?.6:hall?.82:sector===0?.98:.94
        const base=sign<0?'#bceaff':sign>0?'#ffc694':paper
        if(!hole){
          for(let k=0;k<b.n;k++){
            const x=k*4-edge,m=mix(j,k)
            if(broken&&gate.closed.includes((x+2)/4)){
              strip(x,-9,x+4,-9,carbon,tex.grate,.34)
              for(const u of [x,x+4])strip(u,-9,u,0,metal,tex.bulkhead,.48)
              continue
            }
            const surface=sign<0?(sector===2?tex.ceramicDeck:tex.deck):sign>0?(j%5===0?tex.grid:tex.steelDeck):j>=0&&j<3?tex.check:bridge&&j%5===0?tex.grid:decks[sector]
            strip(x,0,x+4,0,base,surface,shade*(.91+(m%9)*.01),gantry?.52:.94,(x+2)/4)
            if(k){
              const fade=Math.min(1,b.prev!==b.n?Math.abs(z-b.from)/29:1,b.next!==b.n?Math.abs(z-b.to)/29:1)
              strip(x-.035,.018,x+.035,.018,'#efe5c5',0,shade*(.1+.65*fade),1,x/4)
            }
          }
          if(!broken){
            // Closed, tapered deck edges stay attached at lane transitions.
            for(const s of [-1,1]){
              const x=s*edge
              strip(x,0,x+s*.47,-.37,concrete,trim.cap,.78)
              strip(x+s*.47,-.37,x+s*.47,-.98,metal,trim.duct,.61)
              strip(x+s*.47,-.98,x-s*.6,-1.37,carbon,trim.rail+kit,.72)
              if(open){
                strip(x-s*.6,-1.37,x-s*.6,-2.31,metal,trim.drain)
                strip(x-s*.6,-2.31,x-s*1.17,-2.31,concrete,trim.cap)
                {
                  const first=batch.mesh.count
                  batch.put(z,mid+s*(width-.68),-2.85,.44,3.8,.56,metal,tex.grate,s*.81)
                  batch.put(z,mid+s*(width-.68),-2.85,.48,.43,7.99,carbon,tex.tube)
                  writer.tier(first,1)
                }
              }
            }
            strip(-edge+.6,-1.37,edge-.6,-1.37,carbon,tex.grate,.71)
            {
              const first=batch.mesh.count
              put(z,mid,-.64,Math.min(width,hiWidth,loWidth)*2,1.22,7.99,metal,tex.grate)
              if(open)put(z,mid,-2.06,2*width,.54,.73,concrete,tex.grate)
              writer.tier(first,1)
            }
          }
        }else{
          shaftShell(put,strip,z,mid,edge,hole,kit,metal,carbon,lightweight)
        }
        const separate=Math.abs(mid)>width+1.6
        if(separate){
          if(sign<0)gallery(strip,put,z,mid,j,kit,lightweight)
          else outerRing(strip,put,z,mid,j,kit,lightweight)
        }
        for(const s of [-1,1]){
          if(mid&&sign!==s&&Math.abs(mid)<width+1.6)continue
          const x=s*edge
          if(!hole){
            strip(x-s*.25,.021,x,.021,metal,trim.drain,shade)
            strip(x-s*.45,.023,x-s*.25,.023,paper,j%8<2?tex.stripe:tex.curb,shade+.12)
            strip(x-s*.65,.024,x-s*.45,.024,sign?branch:j%4?seam[sector]:carbon,trim.light,.95)
          }
          if(separate){
            if(!hole){
              const h=sign<0?1.12:.72
              strip(x,0,x+s*.54,h-.16,paper,trim.rail+kit,.85)
              strip(x+s*.54,h-.16,x+s*.7,h,branch,trim.light)
              strip(x+s*.7,h,x+s*1.04,h,metal,trim.cap)
            }
            continue
          }
          // Four metre reflectors, eight metre joints, sixteen metre
          // dampers. Only the nearest sections need individual fasteners.
          if(!hole){
            const mounts=batch.mesh.count
            for(const dz of [-2,2]){
              const at=z+dz,r=sign*path.gap(at)+s*((path.width?.(at,sign)??edge)+.68)
              batch.put(at,r,1.08,.14,.12,.43,sign?branch:seam[sector])
            }
            const r=mid+s*(width+.59)
            batch.put(z,r,.68,.26,.89,.26,metal,tex.jacket,-s*.44)
            writer.tier(mounts,0)
            if(j%2===0){
              const first=batch.mesh.count
              batch.put(z,r+s*.33,.34,.53,.73,.77,carbon,tex.grate)
              batch.put(z,r+s*.45,.69,.19,1.14,.28,concrete,tex.tube,-s*.38)
              if(!lightweight)for(const dz of [-.25,.25])batch.put(z+dz,r,.66,.28,.24,.14,concrete,tex.metal)
              writer.tier(first,1)
            }
            if(j%4===0){
              const first=batch.mesh.count
              batch.put(z,r+s*.95,.1,.79,1.8,2.52,carbon,tex.vents)
              batch.put(z,r+s*.91,.96,.96,.17,2.73,concrete,tex.metal)
              if(j%8===0)batch.put(z-1.34,r+s*.96,.14,.74,.98,.15,paper,tex.station+kit)
              writer.tier(first,0)
            }
          }
          if(hole&&!tunnel)continue
          if(tunnel&&j%3===0)put(z,mid+x+s*.41,.76,.22,.8,2.34,paper,tex.stripe,-s*.52)
          const outer=s*yaw(z+4)<s*yaw(z-4)
          strip(x,0,x+s*.21,.19,metal,trim.cap,.75)
          strip(x+s*.21,.19,x+s*.32,.4,carbon,trim.duct,.71)
          strip(x+s*.32,.4,x+s*.69,1.01,paper,j<3&&j>=0?tex.check:trim.rail+kit,tunnel?.64:1,.71)
          strip(x+s*.69,1.01,x+s*.82,1.14,outer||bridge?seam[sector]:metal,trim.light,.84)
          strip(x+s*.82,1.14,x+s*1.25,1.22,j%5?concrete:signal,trim.cap)
          if(open||tunnel)strip(x+s*.81,1.16,x+s*.85,1.25,j%6?seam[sector]:carbon,trim.light)
          if(tunnel){
            // Distinct tunnel cross-sections share a 6.1 m minimum shoulder.
            // These wall panels use the longitudinal strips' exact end points.
            const lip=x+s*.82
            if(kit===0){
              strip(lip,1.14,x+s*1.72,2.1,metal,trim.drain,.7)
              // Leave the middle of the gallery open to the skyline.
              strip(x+s*1.72,2.1,x+s*1.72,2.48,paper,tex.glass,.78,.62)
              strip(x+s*1.72,5.63,x+s*1.25,6.12,paper,trim.cap,.62)
              strip(x+s*1.72,5.24,x+s*1.72,5.63,seam[sector],trim.light)
              strip(x+s*1.25,6.12,x-s*.9,7.6,metal,tex.grate)
            }else if(kit===1){
              strip(lip,1.14,x+s*2.17,6.12,paper,j%4?tex.jacket:tex.furnace,.8,.67)
              strip(x+s*1.91,5.34,x+s*1.97,5.58,seam[sector],trim.light)
              strip(x+s*2.17,6.12,x-s*.9,7.6,metal,trim.duct,.6)
            }else{
              strip(lip,1.14,x+s*1.8,3.55,paper,tex.reactor,.53)
              strip(x+s*1.8,3.55,x+s*1.52,5.28,paper,tex.grate,.91)
              strip(x+s*1.52,5.28,x+s*1.39,5.55,seam[sector],trim.light,.84)
              strip(x+s*1.39,5.55,x+s*.58,6.86,metal,trim.duct,.76)
              strip(x+s*.58,6.86,x-s*.9,7.6,paper,tex.bulkhead,.53)
            }
            if(j%2===0)put(z,mid+x+s*.98,5.84,.54,.22,4.6,seam[sector],0,0,false,0,'Lamp')
            put(z,mid+x+s*1.22,3.63,.93,5.36,.41,carbon,tex.metal)
            put(z-.25,mid+x+s*1.09,3.6,.24,2.73,.11,seam[sector])
            writer.tier(batch.mesh.count-1,1)
          }else{
            if(!bridge&&j%4===0){
              put(z,mid+x+s*1.16,.22,.52,3.42,.51,metal,tex.metal,0,false,0,'Pylon')
              put(z,mid+x+s*1.16,1.26,.62,.18,.65,carbon)
              writer.tier(batch.mesh.count-1,1)
              put(z,mid+x+s*1.16,1.87,.6,.21,.53,j%8?glow:signal)
            }
            if(sector<3&&j>4&&(j+sector*2)%13===2&&!open&&s===(a%2?1:-1)&&!gate){
              put(z,x+s*2.85,2.4,4.35,2.25,.39,carbon,0,0,false,0,'Billboard')
              put(z-.24,x+s*2.85,2.4,4.21,1.97,.13,paper,tex.kest+(a+sector)%4)
            }
            if(bridge&&!b.fork&&j%6===0){
              put(z,x+s*1.9,3.4,.74,12,.7,metal,tex.metal,0,false,0,'Pylon')
              put(z,x+s*1.9,5.3,.32,10,.34,signal,0,s*.18)
              put(z,x+s*1.9,8.65,1.21,.82,1.65,seam[sector])
            }else if(j%6===1){
              put(z,mid+x+s*1.54,3.2,.23,7.4,.31,carbon)
              put(z,mid+x+s*.98,6.92,1.52,.23,.55,glow,0,0,false,0,'Lamp')
            }
          }
        }
        if(tunnel){
          strip(-edge+.87,7.6,edge-.87,7.6,'#424b62',tex.bulkhead,.42)
          if(kit===0){
            for(const s of [-1,1])strip(s*edge*.46,7.51,s*(edge*.46+.41),7.51,seam[sector],trim.light)
          }else if(kit===1&&j%3===0)put(z-3.5,mid,7.21,edge*1.31,.24,1.2,seam[sector])
          else if(kit===2&&j%2===0){
            put(z,mid,7.14,edge*1.8,.22,.52,seam[sector])
            for(const s of [-1,1])put(z,mid+s*(edge-.29),6.24,.27,2.54,.52,seam[sector],0,s*.74)
          }
          put(z,mid,7.47,edge*2,.48,.43,carbon)
        }
        if(hall){
          // Frame the furnace galleries, leaving the crane yards open.
          const span=edge+17
          strip(-span,17,span,17,'#b18a85',tex.roof,.6,.48)
          if(j%4===3){
            put(z,mid,16.3,span*2,1.3,1.14,metal,tex.grate,0,false,0,'Truss')
            for(const s of [-1,1]){
              const x=mid+s*(edge+6)
              put(z,x,9.3,.85,14,.92,metal,tex.metal,0,false,0,'Pylon')
              put(z,x-s*2.15,13,.83,7,.82,concrete,tex.metal,-s*.72)
              put(z,x-s*4.8,15.46,3.8,.26,1.25,j%4===0?'#ffdf9e':metal)
            }
          }
          for(const s of [-1,1]){
            const x=s*(edge+2)
            strip(x,13.4,x+s*1.6,13.4,'#b37853',trim.duct)
            strip(x,13.4,x,14.45,metal,trim.drain)
          }
        }
        if(gantry||j===6&&sector>=3){
          for(const s of [-1,1]){
            put(z,s*(edge+1.23),3.7,1.25,9.3,1.25,sector>=3?metal:signal,tex.metal,0,false,0,'Pylon')
            put(z,s*(edge+1.2),2.1,1.54,3.2,1.64,paper,tex.stripe)
          }
          put(z,0,8.04,edge*2+4,1.56,1.98,signal,0,0,false,0,'Gantry')
          put(z-1.08,0,7.91,8.15,2.44,.42,paper,tex.kest+(a+sector)%4)
          for(const x of [-4.94,4.94])put(z-1.09,x,7.82,1.42,1.67,.43,paper,tex.station+kit)
          if(j===6)put(z-1,0,6.12,4.6,1.03,1.3,carbon,0,0,false,0,'Start')
        }
        if(!hole&&!broken&&j%4===0){
          put(z,mid,-3.3,2*edge+3.5,1.5,3.8,concrete,tex.metal)
          put(z,mid,-23,6,40,5,carbon,tex.bulkhead,0,true)
        }
      }
      writer.endCell(j-start/8)
    }
    return writer.pack(base,buffer)
  }
}

export function section(parent,material,boxMat,hardware,cover){
  const fixtures=[],strips=new Panels(material,1080),batch=boxes(parent,boxMat,670)
  receivers(strips)
  const visibility=sectionVisibility(strips,batch,fixtures,cover)
  const reader=layerReader(strips,batch,fixtures,visibility)
  parent.add(strips.mesh)
  let foundation,anchor,source,lite,scratch
  function build(start,path,detail,lightweight=false,ready,retain=false){
    const same=anchor===start&&lite===lightweight&&(retain||source===path)
    const retired=ready?.base&&!same?foundation?.buffer:null
    if(!same){
      foundation=ready?.base??compileLayer(start,path,null,lightweight,foundation?.buffer)
      anchor=start;source=path;lite=lightweight
      strips.mesh.userData.sectionStart=batch.mesh.userData.sectionStart=start
    }
    const overlay=ready?.overlay??compileLayer(start,path,detail,lightweight,scratch)
    if(!ready)scratch=overlay.buffer
    reader(foundation,overlay,detail,same)
    return retired
  }
  return {build,show(v,frustum){
    if(!visibility.show(v,frustum))return
    for(const item of fixtures)if(!frustum||frustum.intersectsBox(item.box)&&!cover?.hidden(item.box))hardware.place(item.id,item.matrix,item.z)
  }}
}
// Architectural silhouettes and large signage survive the distant LOD.
// Service bridges, tie rods and pipes are only near the road.
function district(put,z,j,b,near,card){
  const sec=b.sector,far=!near||j%2!==0
  const [,concrete,metal,signal,carbon,glow]=palettes[sec]
  for(const s of [-1,1]){
    const a=mix(768+j,s),side=s*(b.n*2+6.6)
    const plaza=j%76<36&&s===(Math.floor(j/24)%2?-1:1)
    const upright=(x,y,w,h,d,col,id=0,roll=0,dz=0,asset)=>put(z+dz,s*x,y,w,h,d,col,id,roll,true,0,asset)
    if(!far&&j%3===0){
      put(z,side,-3,4.7,1.96,24.5,metal,tex.grate)
      put(z,side-s*1.89,-1.91,.54,.35,24.5,signal)
      if(sec===1)put(z,side,-4.75,2,1.75,24.8,glow,tex.tube)
    }
    if(j%3!==0)continue
    if(!sec&&plaza){
      // Keep high bridges and their piers through LOD changes. Only the
      // smaller service galleries and side rails drop out in the distance.
      if(!far||j%12===3)upright(17,1,3.6,23,3.2,concrete,tex.bulkhead,0,0,'Pylon')
      if(j%24===3){
        upright(-17,.5,4.7,28,5.1,stone,tex.spire)
        upright(17,12.58,4.7,2.1,5,metal,tex.metal)
        upright(0,14.4,39,2.2,6.2,paper,tex.window)
        upright(0,13.42,39,.32,6.48,signal)
        upright(0,15.77,39,.63,6.36,carbon)
        upright(0,13.25,13,.18,2,glow)
      }
    }
    if(!sec&&!far&&plaza){
      upright(17,12,5.6,2.2,26,paper,tex.glass)
      upright(17,13.4,6,.41,26,signal)
      upright(17,10.3,4.2,1.1,2.9,carbon)
      upright(17,9.54,3.8,.48,2.61,concrete)
      upright(15.65,7.13,.37,4.6,1.56,metal,tex.metal,s*.26)
      upright(17,1.9,3.14,1.28,2.82,carbon,tex.grate)
    }
    if(!sec&&a%5===1||areaAt(j)===7&&s===(j%2?-1:1))continue
    const x=28+(a%22),h=3+(a>>>9)%(sec===0?33:24)
    if(card){
      const face=(offset,lo,hi,w,col,id=0,gain=.86,tilt=0)=>
        card(z,s*(x-offset),lo,hi,w,w,col,id,gain,.73,tilt)
      if(!sec){
        face(0,-34,h,21,stone,a%2?tex.spire:tex.office)
        face(0,h,h+.85,21.5,carbon)
        if(a%3===0){
          face(0,h+.85,h+12.4,12,stone,tex.office)
          face(0,h+12.4,h+12.85,13,metal)
          face(0,h+12.85,h+19.5,.31,carbon)
          face(0,h+19.5,h+20,.5,signal)
        }
      }else if(sec===1){
        face(0,-26,h,19,'#ebdfce',tex.factory)
        face(0,h,h+1.76,20,carbon,tex.roof)
        face(5,h+1.76,h+15.2,3.8,concrete,tex.bulkhead)
        face(5,h+15.2,h+17,4.16,signal)
        face(5,h+17,h+17.74,3.77,glow,0,1)
      }else{
        const lean=s*(a%3-1)*.17
        face(0,-28,h,15,stone,tex.reactor,.81,-Math.sin(lean)*(h+28)*.5)
        face(4,h,h+4.9,3.2,metal,tex.bulkhead)
        face(4,h+4.9,h+6.5,3.6,signal)
        if(!(j%32<24&&a%3)&&j%16!==15)
          face(x-21,-10.5,16.5,8,metal,tex.grate,.91,-Math.sin(lean)*13.5)
      }
      continue
    }
    if(!sec){
      // Concrete terraces, express rail and asymmetric terminal towers.
      upright(x,h/2-17,19,h+34,21,stone,a%2?tex.spire:tex.office)
      upright(x,h+.3,19.5,1.1,22,carbon,0,0,0,'Terminal')
      if(a%3===0){
        upright(x,h+6.4,11,12,14,stone,tex.office)
        upright(x,h+12.6,12,.5,15,metal)
        upright(x,h+16,.24,7,.28,carbon)
        upright(x,h+19.5,.43,.48,.43,signal)
      }
      if(far)continue
      upright(x-6,h-9,3.8,22,20,concrete,tex.metal)
      upright(x-6,h-4,4.04,1.2,20.2,signal)
      if(a%2===0)upright(x+1.21,h-3,8.1,3.3,.24,paper,tex.kest+a%3,0,-9.6)

    }else if(sec===1){
      // Furnace sheds, exhaust stacks and yellow crane frames.
      upright(x,h/2-13,17,h+26,22,stone,tex.factory)
      upright(x,h+.8,18,1.93,23,carbon,tex.roof)
      const stack=x-5
      upright(stack,h+5,3.72,24,3.62,concrete,tex.bulkhead,0,0,'Furnace')
      upright(stack,h+16,4.16,1.56,4.08,signal)
      upright(stack,h+17.4,3.77,.68,3.6,glow)
      if(far||j%28>=8&&j%28<=19)continue
      upright(18,1,1.75,29,1.69,'#a16a38',tex.metal,0,0,'Pylon')
      upright(18,13,1.84,2.31,25,'#bc894a',tex.grate)
      upright(20,7,5.3,1.95,24.5,'#c38b63',tex.conduit)
      upright(18,6.12,2.56,.54,1.74,concrete,tex.metal)
      upright(18,8.37,1.87,.55,1.82,carbon)
      upright(17.39,4.85,.45,2.68,.78,metal,tex.metal,s*.43)
      if(a%3===1){
        upright(14,15.2,22,1.58,2.3,'#ffb52e',tex.grate)
        upright(10,12.76,3.8,2.6,2,carbon,tex.stripe)
      }
      upright(22,2,4,8,19,carbon,tex.metal)
      upright(19.88,2,1.1,4.6,16,a%4?paper:'#a4756a',tex.furnace)
    }else{
      // Split containment housings, fractured pylons, exposed red cores.
      const lean=s*(a%3-1)*.17
      upright(x,h/2-14,13,h+28,17,stone,tex.reactor,lean)
      upright(x-4,h+1,3.2,12,3,metal,tex.bulkhead,lean)
      upright(x-4,h+5.7,3.6,1.6,3.4,signal)
      if((j%32<24&&a%3)||j%16===15)continue
      upright(21,3,7.2,27,7.4,metal,tex.grate,lean,0,'Reactor')
      const outage=a%5
      for(const y of [4,12])upright(21-(y-3)*Math.sin(lean)*s,y,7.64,.52,7.73,
        outage<2?signal:outage===2&&y===12?glow:carbon,0,lean)
      if(far)continue
      upright(21,15,7.8,1.52,7.92,carbon)
      if(outage<3)upright(18,7.7,2.6,5.63,3.86,paper,tex.ventLight,lean)
      upright(24,1,4,2.4,25,metal,tex.conduit)
      upright(21,18,1.76,8,2.7,outage<2?signal:metal,tex.grate)
      for(let k=0;k<3;k++)upright(17+k*2,-1,.89,18,1,concrete,tex.metal,s*(k-1)*.25,-8)
    }
  }
}
