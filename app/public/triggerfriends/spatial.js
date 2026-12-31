import {relief,weathering,localLight,contactShade,floorFinish,partitionLights} from './surface.js'
import {buildLandmarks} from './landmarks.js'
import {finishGround} from './ground-detail.js'
// Orthographic scenery. Game (x,y) is the ground plane (X,Z). The vertical
// frustum compensates for tilt, so sight rays and the free cursor stay 1:1.
import {sites,paintSite,buildSite} from './sites.js'
import {company} from './operators.js'
import {propFinish,paintSteel,canvasCloth,rug} from './prop-finish.js'
import {detailAtlas} from './prop-atlas.js'
import * as T from './three.module.min.js'
import {tiles,props,tau} from './field.js'

const up=new T.Vector3(0,1,0)
const plane=()=>document.createElement('canvas')
function texture(c){
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=4
  return t
}
function crop(image,i){
  const c=plane(),n=image.width/4
  c.width=c.height=256
  c.getContext('2d').drawImage(image,i%4*n+3,(i>>2)*n+3,n-6,n-6,0,0,256,256)
  return c
}
function normal(c,strength=.008,finish){
  const t=new T.DataTexture(relief(c,strength,finish),c.width,c.height)
  t.flipY=true;t.generateMipmaps=true;t.minFilter=T.LinearMipMapLinearFilter
  t.magFilter=T.LinearFilter;t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true
  return t
}
function floor(m,office,lighting){
  const c=plane(),k=32,pad=17
  c.width=(m.W+2*pad)*k;c.height=(m.H+2*pad)*k
  const p=c.getContext('2d')
  p.scale(k,k);p.translate(pad,pad)
  const heights=plane(),scale=12,cache=new Map()
  heights.width=(m.W+2*pad)*scale;heights.height=(m.H+2*pad)*scale
  const depth=heights.getContext('2d')
  depth.scale(scale,scale);depth.translate(pad,pad)
  const finish=floorFinish(heights.width,heights.height,scale)
  function tile(id,x,y,w,h,n,water){
    finish.paint(id,x+pad,y+pad,w,h,water)
    if(!cache.has(id))cache.set(id,crop(tiles,id))
    const img=cache.get(id)
    for(const ctx of [p,depth]){
      ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip()
      for(let i=x;i<x+w;i+=n)for(let j=y;j<y+h;j+=n)ctx.drawImage(img,i,j,n+.02,n+.02)
      ctx.restore()
    }
  }
  function pool(x,y,r,color){
    const g=p.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent')
    p.fillStyle=g;p.fillRect(x-r,y-r,2*r,2*r)
  }
  const a=m.W/56,b=m.H/28
  const theme=sites[m.name]
  tile(theme?.ground??(office?11:0),-pad,-pad,m.W+pad*2,m.H+pad*2,theme?3.5:office?6:1.55)
  if(theme)paintSite(m,p,tile,pool)
  if(office){
    tile(12,7*a,2*b,46*a,24*b,5)
    for(const y of [3,18])tile(14,42*a,y*b,10*a,7*b,5)
    for(const x of [1,2.7,4.4,6.1,54,55]){
      p.strokeStyle='#28354455';p.lineWidth=.25;p.beginPath();p.moveTo(x*a,-7)
      p.quadraticCurveTo(x*a-1,12,x*a,m.H+7);p.stroke()
    }
    p.fillStyle='#14264447';p.fillRect(-pad,-pad,c.width/k,c.height/k)
    for(const [x,y,w] of m.beams){
      if(w>2.3)pool(x,y+1,4.2,'#c4f1ff9f')
    }
    for(const y of [4,9,19,24])for(const x of [43.2,46.6,50.4])pool(x*a,y*b,4.2,'#ffa642da')
  }
  finishGround(m,p,tile,pool)
  weathering(m,p)
  lighting.bake(p)
  if(m.rescue){
    const {x,y}=m.exit
    p.strokeStyle='#30ebb7';p.lineWidth=.1;p.setLineDash([.48,.26])
    p.beginPath();p.arc(x,y,1.9,0,tau);p.stroke();p.setLineDash([])
    p.font='900 .68px Arial';p.textAlign='center';p.fillStyle='#14605c';p.fillText('EVAC',x,y+.22)
  }else if(m.targets.length){
    if(!theme){p.fillStyle='#8543262a';p.fillRect(-pad,-pad,c.width/k,c.height/k)}
    for(const [i,{x,y}] of m.targets.entries()){
      p.save();p.translate(x,y);p.rotate(-.11)
      p.strokeStyle=p.fillStyle=theme?.metal?'#ffbf43ee':theme?'#ffe196ee':'#ac3114cd';p.lineWidth=.16
      p.setLineDash([1.2,.03,.35,.035]);p.beginPath();p.arc(0,0,1.47,0,tau);p.stroke()
      p.font='bold 2.5px Arial';p.textAlign='center';p.fillText('AB'[i],0,.86);p.restore()
    }
    for(const [x,y,r] of [[15,11,-.4],[29,7,0],[24,19,.4],[36,19,.38]]){
      if(y>=13&&m.targets.length<2)continue
      p.save();p.translate(x*a,y*b);p.rotate(r);p.fillStyle=theme?'#ffe6a4dd':'#a8391d9e'
      p.font='900 1px Arial';p.fillText((y<13?'A':'B')+' ➜',0,0);p.restore()
    }
  }
  contactShade(m,p)
  for(const [x,y,w,h] of [[-pad,-pad,pad,m.H+34],[m.W,-pad,pad,m.H+34],[0,-pad,m.W,pad],[0,m.H,m.W,pad]]){
    p.fillStyle='#10172970';p.fillRect(x,y,w,h)
  }
  return {map:texture(c),normalMap:normal(heights,office?.0034:theme?.metal?.0055:.0064,finish.data)}
}

export function spatialScene(m){
  const surface=plane(),gl=surface.getContext('webgl2',{alpha:false,antialias:true,preserveDrawingBuffer:true})
  if(!gl)return null
  const renderer=new T.WebGLRenderer({canvas:surface,context:gl,alpha:false,antialias:true,preserveDrawingBuffer:true})
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,180)
  const office=m.name==='Headquarters',theme=sites[m.name],a=m.W/56,b=m.H/28
  const industrial=office||theme?.metal,lighting=localLight(m)
  scene.background=new T.Color(0x152438)
  const sun=new T.DirectionalLight(theme?.sun??(office?0xd4e5ff:0xffe6c6),office?1.62:industrial?2.74:3.09)
  sun.target.position.set(m.W/2,0,m.H/2)
  sun.position.copy(sun.target.position).add(new T.Vector3(office?9:-28,42,office?12:-24))
  sun.castShadow=true
  const side=Math.ceil(Math.hypot(m.W,m.H)*.53)
  Object.assign(sun.shadow.camera,{left:-side,right:side,top:side,bottom:-side,near:.1,far:140})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00015;sun.shadow.normalBias=.027
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
  scene.add(sun,sun.target,new T.HemisphereLight(theme?.sky??(office?0xb6cbf4:0xd9e4ff),theme?.base??(office?0x49405b:0xecad81),office?1.53:industrial?1.89:1.76))
  const materials=new Map(),geometries=new Set(),textures=new Set(),batches=new Map()
  const water=m.name==='Mercato'||m.name==='Lost Temple',flow={value:0}
  function floorShader(shader){
    // Tangent-space normal and finish in one sample. Keep Three's shared
    // lights, shadow filtering and final linear-to-sRGB conversion.
    shader.uniforms.flow=flow
    shader.fragmentShader='uniform float flow;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      vec4 field=texture2D(normalMap,vNormalMapUv);
      vec3 mapN=field.xyz*2.-1.;
      mapN.xy*=normalScale;
      specularStrength=field.a*(.52+.48*field.b);
      ${water?`
        if(field.a>.74){
          vec2 pos=vNormalMapUv*vec2(${m.W+34}.,${m.H+34}.);
          float drift=sin(pos.x*3.1+pos.y*1.6+flow);
          float wave=sin(pos.y*12.+drift*2.-flow*1.6)+sin(pos.y*8.+pos.x*3.+flow);
          mapN=vec3(drift*.065,wave*.078,1.);
          specularStrength=.29;
          totalEmissiveRadiance+=vec3(.022,.078,.096)*smoothstep(1.47,2.,wave);
        }` : ''}
      normal=normalize(tbn*mapN);
    `)
  }
  function material(id){
    if(materials.has(id))return materials.get(id)
    const cfg={vertexColors:true}
    if(id>=0&&id<16||id===tileRoof){
      const c=crop(tiles,id===tileRoof?1:id)
      if(id===tileRoof){
        // Use the same fluted profile for the colour and the relief.
        const p=c.getContext('2d')
        for(let i=0;i<8;i++){
          const x=i*32,g=p.createLinearGradient(x,0,x+32,0)
          g.addColorStop(0,'#210e0ccc');g.addColorStop(.14,'#5e221980')
          g.addColorStop(.39,'#ffb96a88');g.addColorStop(.62,'#ffd9a14d')
          g.addColorStop(1,'#46150a99')
          p.fillStyle=g;p.fillRect(x,0,32,256)
        }
      }
      cfg.map=texture(c);cfg.normalMap=normal(c)
    }else if(id===detail){
      const c=atlas.bake()
      cfg.map=texture(c);cfg.normalMap=normal(c,.0035)
    }else if(id>=paintSteel){
      const c=propFinish(id)
      cfg.map=texture(c);cfg.normalMap=normal(c,.003)
    }else if(id>=16){
      cfg.map=texture(crop(props,id-16));cfg.alphaTest=.38;cfg.side=T.DoubleSide
    }else if(id===-2)Object.assign(cfg,floor(m,office,lighting))
    else if(id===-4)Object.assign(cfg,{transparent:true,opacity:.57,depthWrite:false})
    if(cfg.map)textures.add(cfg.map)
    if(cfg.normalMap)textures.add(cfg.normalMap)
    if(id===-5||id===-6){
      const c=plane()
      c.width=c.height=128
      const p=c.getContext('2d'),g=p.createRadialGradient(64,64,0,64,64,64)
      g.addColorStop(0,'#ffffffaa');g.addColorStop(.28,'#ffffff44');g.addColorStop(1,'#ffffff00')
      p.fillStyle=g;p.fillRect(0,0,128,128)
      cfg.map=texture(c);textures.add(cfg.map)
      Object.assign(cfg,{transparent:true,depthWrite:false,blending:id===-5?T.AdditiveBlending:T.NormalBlending})
    }
    const gloss=id===4||id===5||id===6||id===14||id===paintSteel||id===-2&&industrial
    const mat=id===-3||id<=-5?new T.MeshBasicMaterial(cfg):new T.MeshPhongMaterial({...cfg,specular:gloss?0x282e31:0x0d0b09,shininess:gloss?26:9})
    if(id===-2){
      mat.specular.setHex(0x536477);mat.shininess=32
      mat.onBeforeCompile=floorShader
    }
    materials.set(id,mat);return mat
  }
  // Batch static details per surface. Each door leaf and breakable object
  // has its own transform and can change without rebuilding the scene.
  const cube=new T.BoxGeometry(),rimmed=new T.BoxGeometry(1,1,1,1,2,1)
  const round=new T.CylinderGeometry(.5,.5,1,12),sheet=new T.PlaneGeometry()
  const tileRoof=32,detail=36,atlas=detailAtlas()
  const col=new T.Color(),q=new T.Quaternion(),mat=new T.Matrix4(),v=new T.Vector3()
  function part(geo,x,y,z,w,d,h,color,id=-1,rot=0){
    // Named finishes are packed together for the static scenery pass.
    const tile=typeof id==='string'?atlas.slot(id):null
    if(tile)id=detail
    // One extra ring (eight triangles) on solid props. Preserve footprint and height.
    const bevel=geo===cube&&(tile||id>=-1&&id<16)&&w>.48&&d>.48&&h>.14?Math.min(.066,h*.22,w*.055,d*.055):0
    if(bevel)geo=rimmed
    if(!batches.has(id))batches.set(id,{pos:[],norm:[],uv:[],rgb:[],idx:[]})
    const dst=batches.get(id),base=dst.pos.length/3,att=geo.attributes
    col.set(color)
    if(typeof rot==='number')q.setFromAxisAngle(up,rot)
    else q.copy(rot)
    mat.compose(new T.Vector3(x,z+h/2,y),q,new T.Vector3(w,h,d))
    for(let i=0;i<att.position.count;i++){
      v.fromBufferAttribute(att.position,i)
      const cap=bevel&&v.y>0,shoulder=bevel&&v.y===0
      if(cap){v.x*=1-2*bevel/w;v.z*=1-2*bevel/d}
      if(shoulder)v.y=.5-bevel/h
      v.applyMatrix4(mat)
      dst.pos.push(v.x,v.y,v.z)
      v.fromBufferAttribute(att.normal,i)
      const tiled=id>=0&&id<16||id===tileRoof
      const tank=geo===round&&id===paintSteel&&h>3&&Math.abs(v.y)<.5
      const su=tank?Math.max(1,Math.round(Math.PI*w/2)):tiled?(Math.abs(v.x)>.6?d:w)/3:1
      const sv=tank?h/2:tiled?(Math.abs(v.y)>.6?d:h)/3:1
      const u=att.uv.getX(i)*su,vv=(shoulder?1-bevel/h:att.uv.getY(i))*sv
      if(tile)dst.uv.push(tile.u+u*tile.span,tile.v+vv*tile.span)
      else dst.uv.push(u,vv)
      if(cap&&v.y===0){v.y=1.6;v.normalize()}
      if(shoulder){v.y=.36;v.normalize()}
      v.applyQuaternion(q)
      dst.norm.push(v.x,v.y,v.z);// Soft contact shading on walls and plinths, baked into the static batch.
      const shade=shoulder?1.19:id===-1||tiled?1-.27*Math.max(0,1-dst.pos[dst.pos.length-2]*1.35):1
      dst.rgb.push(col.r*shade,col.g*shade,col.b*shade)
    }
    for(const i of geo.index.array)dst.idx.push(i+base)
  }
  function flush(parent=scene){
    for(const [id,d] of batches){
      const geo=new T.BufferGeometry()
      geometries.add(geo)
      for(const [key,data] of [['position',d.pos],['normal',d.norm],['uv',d.uv],['color',d.rgb]])
        geo.setAttribute(key,new T.Float32BufferAttribute(data,key==='uv'?2:3))
      geo.setIndex(d.idx)
      const mesh=new T.Mesh(geo,material(id))
      mesh.receiveShadow=id!==-3
      mesh.castShadow=parent===scene&&id!==-2&&id!==-3&&id>-5
      parent.add(mesh)
    }
    batches.clear()
  }
  const box=(...args)=>part(cube,...args),cyl=(...args)=>part(round,...args)
  function line(x,y,z,X,Y,Z,r,color,id=-1){
    const dir=new T.Vector3(X-x,Z-z,Y-y),h=dir.length()
    part(round,(x+X)/2,(y+Y)/2,(z+Z-h)/2,r,r,h,color,id,new T.Quaternion().setFromUnitVectors(up,dir.normalize()))
  }
  const flat=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2)
  function decal(x,y,z,w,d,id,color=0xffffff){
    part(sheet,x,y,z-d/2,w,1,d,color,id,flat)
  }
  const guard=new T.RingGeometry(.485,.5,32)
  function hoop(x,y,z,diameter,color){
    part(guard,x,y,z-diameter/2,diameter,1,diameter,color,-1,flat)
  }
  decal(m.W/2,m.H/2,0,m.W+34,m.H+34,-2)

  const black=0x202530,steel=0x586579,oak=0xffefcb,stone=0xffe6be,teal=0x438692
  function plant(x,y,z,palm=false){
    cyl(x,y,z,.57,.57,.55,office?steel:0xb95833)
    cyl(x,y,z+.45,.66,.66,.12,office?black:0xe08149)
    cyl(x,y,z+.57,.55,.55,.03,0x402915)
    if(palm){
      cyl(x,y,z+.56,.22,.22,2.4,0xa86831,13)
      decal(x,y,z+2.99,4.7,4.7,16)
    }else{
      decal(x,y,z+.71,1.15,1.15,18)
      decal(x+.04,y-.03,z+.89,.79,.79,18,0xedffad)
      if(!office)for(let i=0;i<6;i++)cyl(x+.28*Math.sin(i),y+.24*Math.cos(i),z+.9,.17,.17,.075,i%2?0xec3651:0xfe9274,'bloom',i)
    }
  }
  function stucco(x,y,w,d,i){
    const high=d>2&&w>1.5,h=high?3.5+i%3*.38:1.75
    const front=y+d/2,roof=i%3===0?0xffdab1:0xfff6df
    box(x,y,0,w,d,h,roof,i%2?3:0)
    box(x,y,.03,w+.1,d+.09,.21,0xcdb192,0)
    box(x,y,h-.13,w+.14,d+.12,.19,stone,0)
    box(x,y,h+.06,w-.12,d-.12,.04,0xcaa88b,0)
    for(const s of [-1,1]){
      box(x,y+s*(d/2-.075),h+.06,w,.15,.28,stone,0)
      box(x+s*(w/2-.075),y,h+.06,.15,d,.28,stone,0)
      box(x+s*(w/2-.12),front,.2,.24,.14,h-.24,stone,0)
    }
    // Capstones, drain holes and worn parapet joints catch grazing sun.
    const long=w>d,span=long?w:d
    if(span>2.3){
      const count=Math.ceil(span/1.26)
      for(let j=0;j<count;j++){
        const along=span*((j+.5)/count-.5),spacing=span/count-.032
        for(const s of [-1,1]){
          const u=long?x+along:x+s*(w/2-.083)
          const v=long?y+s*(d/2-.083):y+along
          box(u,v,h+.34,long?spacing:.22,long?.22:spacing,.054,(j+i)%3?0xf9dfbb:0xe6bf94,0)
        }
      }
      if(!high&&w>2.5)for(const side of [-1,1])box(x+w*.33*side,front+.03,h-.49,.21,.076,.16,0x644832)
    }
    if(!high)return
    for(let j=1;j<=Math.floor(w/2.2);j++){
      const u=x-w/2+w*j/(Math.floor(w/2.2)+1)
      box(u,front,h-2,.94,.13,1.38,0x332220)
      box(u,front+.06,h-2.14,1.23,.29,.15,stone,0)
      for(const s of [-1,1]){
        box(u+s*.66,front+.1,h-2,.4,.15,1.41,0x418294,'shutter')
        for(const z of [h-1.83,h-.79])box(u+s*.66,front+.19,z,.37,.034,.058,teal)
      }
      box(u,front+.09,h-2,.07,.07,1.35,0xa57751)
    }
    if(w>2.9){
      if(i%3===1){
        for(let l=0;l<6;l++){
          const u=x-1.25+.5*l
          box(u,front+.23,h-.53,.5,.72,.08,l%2?0xc04432:0xfff7dc,canvasCloth,
            new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),.24))
          box(u,front+.58,h-.78,.5,.058,.24,l%2?0xb23527:0xf9dfb9,canvasCloth)
          box(u,front+.58,h-.78,.5,.068,.025,0xe7be82)
        }
      }
      box(x-.42,y,h+.1,1.54,1.15,.42,0xc1ac96)
      // Roof services, exhaust shroud and drain pipe.
      decal(x-.42,y,h+.53,1.68,1.26,28)
      for(const s of [-1,1])box(x-.42+s*.82,y,h+.11,.075,1.27,.46,0x806758)
      for(let j=-3;j<=3;j++)box(x-.88,y+j*.123,h+.542,.43,.042,.048,0x63544a)
      line(x+.33,y+.29,h+.24,x+w/2-.23,y+.29,h+.24,.087,0x785a40)
      line(x+.33,y+.14,h+.24,x+w/2-.23,y+.14,h+.24,.059,0xb3835c)
      for(const side of [-1,1])box(x-.42,y+side*.61,h+.1,1.61,.058,.47,0x897562)
      if(i%2){
        line(x-.42,y-.52,h+.19,x-.42,y-d/2+.24,h+.19,.12,0x826550)
        cyl(x+w*.29,y-.33,h+.1,.26,.26,.54,0x93684a)
        cyl(x+w*.29,y-.33,h+.64,.39,.39,.09,stone)
      }
      plant(x+w/2-.43,front-.46,h+.1,i%3===0)
      if(i%2===0){
        const u=x-w/2+.92
        box(u,front-.34,h+.4,1.32,1,.05,0xffffff,rug)
        box(u,front+.16,h-1.26,1.32,.08,1.68,0xffeacb,rug)
        for(let j=0;j<14;j++)box(u-.61+j*.094,front+.17,h-1.35,.037,.036,.105,0xe5c68e)
      }
    }
  }
  function chair(x,y,z,s){
    cyl(x,y,z,.23,.23,.44,steel)
    box(x,y,z+.44,.75,.66,.14,0x405875,'hide')
    box(x,y+.28*s,z+.56,.74,.15,.7,0x33465a,'weave')
    box(x,y+.28*s,z+1.24,.71,.18,.05,steel)
    for(const k of [-1,1])box(x+k*.35,y,z+.67,.06,.5,.07,steel)
  }
  function desk(x,y,w,d,meeting){
    const top=meeting?d*.57:d
    for(const s of [-1,1])box(x+s*(w/2-.28),y,0,.32,top-.14,.8,black)
    box(x,y,.78,w,top,.18,meeting?0xffdab2:0xe9ceb5,13)
    for(const s of [-1,1])box(x,y+s*(top/2-.09),.961,w-.17,.034,.008,0xc29463)
    for(const s of [-1,1]){
      if(meeting)for(const l of [-1,0,1])chair(x+w*.33*l,y+s*d*.39,0,s)
      const u=x+s*w*.223
      box(u,y-.19,.96,.16,.17,.22,black)
      box(u,y-.2,1.13,.77,.09,.48,black)
      box(u,y-.14,1.19,.67,.02,.35,meeting?0x97afff:0xffffff,'screen')
      box(u,y+.19,.96,.67,.24,.041,0xe5eef7,'keys')
      cyl(u+.48,y+.19,.96,.13,.13,.21,0xf1eddd)
      cyl(u+.48,y+.19,1.17,.094,.094,.006,0x4e2414)
      box(u+.31,y-.125,1.161,.031,.01,.014,0x98ffe8,-3)
      box(u-.45,y+.19,.966,.113,.18,.067,0xc6cddd)
      if(top>1.3){
        box(u-.56,y-.33,.966,.38,.48,.03,0xffffff,'invoice',.18)
      }
    }
    if(meeting){
      cyl(x,y,.96,.32,.32,.26,steel)
      decal(x,y,1.25,.78,.78,18)
    }
  }
  function vehicle(x,y,w,d){
    box(x,y,.1,w,d,.94,0x40516a,paintSteel)
    box(x,y,1.04,w-.14,d*.73,.54,0x45566c,'sheet')
    box(x,y+.25,1.58,w-.29,d*.52,.14,0x425570,paintSteel)
    for(const s of [-1,1]){
      box(x+s*w*.415,y,1.04,.11,d*.57,.39,0x0e1520)
      box(x+s*w*.32,y+d/2,.67,.41,.07,.19,0xffbe66,-3)
      for(const t of [-1,1])box(x+s*w*.48,y+t*d*.32,.05,.22,.82,.57,black)
    }
    box(x,y+d/2,.32,w+.04,.14,.26,steel)
    box(x,y+d*.31,1.57,w*.81,d*.11,.035,0x7493a4)
    box(x,y-d*.31,1.585,w*.79,d*.095,.027,0x41586e,'sheet')
    for(const s of [-1,1])box(x+s*w*.2,y+d*.325,1.611,w*.28,.032,.02,black,-1,.12)
    for(const s of [-1,1]){
      box(x+s*w*.46,y+d*.19,1.09,.24,.31,.17,black)
      box(x+s*w*.318,y-d/2,.68,w*.18,.06,.24,0xc8311d)
      box(x+s*w*.31,y,1.72,.071,d*.47,.071,steel)
    }
    for(let i=-2;i<=2;i++)box(x+i*.137,y+d/2,.58,.076,.06,.25,black)
    box(x,y+d/2+.08,.45,.6,.04,.18,0xfcf9d1)
  }
  // Geometry follows the collision rectangles, including the reception desk,
  // both conference tables, workstations and parked vehicles.
  function partition(x,y,w,d,i){
    if(i===14){
      box(x,y,0,w,d,1,0xc0ad98,13)
      box(x,y,1,w+.06,d+.04,.14,0xc5c8c8,4)
      for(const s of [-1,1]){
        decal(x+s*w*.33,y,1.15,2.1,1.65,24)
        plant(x+s*(w/2-.45),y,1.15)
      }
      box(x,y+d/2,.67,w,.04,.055,0xcdeaff,-3)
      return
    }
    if(i>=36)return vehicle(x,y,w,d)
    if(i>=28)return desk(x,y,w,d,i<30)
    const front=y+d/2,outer=i<6,glazed=i>=24&&i<=27
    if(glazed){
      box(x,y,0,w,d,.27,black)
      box(x,y,.27,w,d*.45,1.79,0xb9e8ed,-4)
      for(let j=0;j<=4;j++)box(x+w*(j/4-.5),y,.26,.085,d*.55,1.8,black)
      box(x,y,1.17,w,d*.47,.065,0xe3f5ff)
    }else{
      box(x,y,0,w,d,2.1,outer?0x8996a9:0xb9c0c6,4)
      box(x,y,.02,w+.07,d+.09,.17,black)
    }
    box(x,y,2.06,w+.05,d+.05,.14,steel)
    box(x,y,2.2,w,d,.09,0x354357,4)
    for(const s of [-1,1]){
      if(w>d)box(x,y+s*(d/2-.05),2.29,w,.061,.034,steel)
      else box(x+s*(w/2-.05),y,2.29,.061,d,.034,steel)
    }
    partitionLights(x,y,w,d,a,(X,Y,warm,span)=>{
      box(X,Y,1.61,1.68,.22,.22,black)
      box(X,Y+.14,1.66,1.52,.11,.09,warm?0xffbd63:0xccf7ff,-3)
      decal(X,Y+.75,2.95,3.62,1.28,-5,warm?0xff9947:0x9bdcff)
      if(outer)for(const s of [-1,1])box(X+s*span*.45,Y,.18,.09,.1,1.88,steel)
    })
    if(d>3){
      for(const s of [-1,1])decal(x+s*(w/2+.11),y+.51,2.89,1.34,3.22,-5,0x86bede)
      for(const s of [-1,1])box(x+s*w/2,y,1.63,.085,1.29,.1,0xc5efff,-3)
    }
  }
  function light(x,y,color){
    const bulb=new T.PointLight(color,6.8,6,1.63)
    bulb.position.set(x,2.75,y);scene.add(bulb)
  }
  if(theme)buildSite(m,{box,cyl,line,decal,vehicle,plant,light,tileRoof,hoop})
  else buildPrototypes()
  buildLandmarks(m,{box,cyl,decal,plant,hoop})
  function buildPrototypes(){
    m.beams.slice(0,m.wallCount).forEach(([x,y,w,d],i)=>office?partition(x,y,w,d,i):stucco(x,y,w,d,i))
    for(const s of [-1,1]){
      const x=s<0?-.3:m.W+.3,y=s<0?-.3:m.H+.3
      box(x,m.H/2,0,.6,m.H,1.54,office?steel:stone,office?4:0)
      box(m.W/2,y,0,m.W+1,.6,1.54,office?steel:stone,office?4:0)
      for(let j=3;j<m.H;j+=8){
        if(office){
          vehicle(x+s*4,j,2.45,5)
          decal(x+s*1.95,j+3,1.8,4,4,17)
        }else stucco(x+s*5.2,j,6,6,j)
      }
      for(let j=2;j<m.W;j+=8){
        if(office)decal(j,y+s*3,1.6,5,5,17)
        else stucco(j,y+s*5.3,6,7,j)
      }
    }
    if(office){
      for(const y of [5,8,19,23])for(const x of [44,49]){
        light(x*a,y*b,0xffa351)
      }
      for(const [x,y] of [[11,10],[12,18],[34,11],[37,17],[43,10],[47,17],[31,8],[21,13]]){
        for(let i=0;i<6;i++)box(x*a+Math.sin(i*42)*1.5,y*b+Math.cos(i*31.7)*1.46,.012,.27,.39,.008,0xecebef,'invoice',i)
      }
      for(const [x,y] of [[11.5,9.5],[11.5,18.5],[35.5,10.5],[35.5,17.5],[41.5,10.5],[41.5,17.5]])plant(x*a,y*b,2.3)
      for(const y of [11.7,16.3])for(let i=0;i<4;i++){
        const u=7*a-.37,v=y*b+(y>14?1:-1)*i
        cyl(u,v,0,.19,.19,.81,black);cyl(u,v,.51,.2,.2,.17,0xffcc48)
      }
    }else{
      // Raised landing and shallow steps. Keep the painted objective registered
      // with the ground-plane server coordinates at every display resolution.
      const map=material(-2).map
      const x=42.5*a,y=9.6*b
      for(let i=0;i<5;i++){
        box(x,y+.68-i*.28,0,3*a,.295,.13*(i+1),stone,0)
        box(x,y+.828-i*.28,.13*i,3*a,.035,.086,0xb49071)
      }
      const deck=new T.PlaneGeometry(8*a,6*b),uv=deck.attributes.uv
      const X=45*a,Y=6.2*b
      for(let i=0;i<uv.count;i++){
        uv.setXY(i,(X+deck.attributes.position.getX(i)+17)/(m.W+34),1-(Y-deck.attributes.position.getY(i)+17)/(m.H+34))
      }
      const landing=new T.Mesh(deck,new T.MeshPhongMaterial({map,normalMap:material(-2).normalMap,specular:0x0d0b09,shininess:9}))
      geometries.add(deck);materials.set('landing',landing.material)
      landing.rotation.x=-Math.PI/2;landing.position.set(X,.64,Y);landing.receiveShadow=true;scene.add(landing)
      for(const s of [-1,1])box(X+s*4*a,Y,0,.12,6*b,.64,stone,0)
      box(X,Y-3*b,0,8*a,.14,.64,stone,0)
      for(const [u,v] of [[36.4,8.6],[40.5,4],[12,12],[22,14],[39,22]])plant(u*a,v*b,highAt(u,v),true)
      function highAt(u,v){
        const i=m.beams.findIndex(([x,y,w,d])=>Math.abs(x-u*a)<=w/2&&Math.abs(y-v*b)<=d/2)
        const [, ,w,d]=m.beams[i]
        return (d>2&&w>1.5?3.5+i%3*.38:1.75)+.1
      }
      for(const [x,y,w,d] of m.beams){
        for(const sign of [-1,1]){
          for(let i=0;i<6;i++){
            const u=x+sign*(w/2+.17+.18*Math.cos(i*13.4))
            const v=y+d*.45*Math.cos(i*7.42)
            box(u,v,0,.05+(i%3)*.06,.08+(i%4)*.03,.04+i*.009,i%2?0xbc956d:0xf7d0a6,-1,i)
          }
        }
      }
      for(const y of [3,15,26]){
        for(let x=0;x<m.W;x+=12){
          const offset=Math.min(m.W-x,12)
          for(const s of [0,.16])for(let i=0;i<12;i++){
            const height=t=>4.8-.96*Math.sin(t*Math.PI/12)
            line(x+i*offset/12,y*b+s,height(i),x+(i+1)*offset/12,y*b+s,height(i+1),.033,black)
          }
          if(!x)cyl(-.04,y*b,0,.08,.08,4.83,black)
          if(x+offset===m.W)cyl(m.W+.04,y*b,0,.08,.08,4.83,black)
        }
      }
    }
  }
  for(const [x,y,w] of m.doors){
    for(const s of [-1,1])box(x+s*(w/2+.065),y,0,.13,.37,2.38,industrial?black:stone,industrial?-1:0)
  }
  flush()
  // Keep overhead trim separate from structural walls. Only the lintel is
  // cut away when a visible character passes through the opening.
  const lintels=m.doors.map(([x,y,w])=>{
    if(!industrial){
      for(let i=0;i<17;i++){
        const t=(i+.5)*Math.PI/17
        part(cube,x+w*.53*Math.cos(t),y,2.14+w*.53*Math.sin(t),.39,.47,w*.099,i%2?stone:0xf7deba,0,
          new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),t))
      }
    }else{
      box(x,y,2.32,w,.25,.19,black)
      box(x,y+.13,2.36,.52,.06,.085,0x3dffb2,-3)
    }
    return group(0,0)
  })
  function group(x,y,z=0){
    const g=new T.Group()
    g.position.set(x,z,y);scene.add(g);flush(g);return g
  }
  const cover=m.crates.map(([x,y],i)=>{
    const glass=i>=m.windows
    if(!glass){
      decal(.04,.04,.022,2.38,2.1,-6,0x040513)
      if(!office)decal(.54,.42,.019,2.19,1.71,-6,0x271e27)
    }
    if(glass&&!industrial){
      box(0,0,0,.98,.46,2.25,0x77bcc9,-4)
      for(const z of [.19,1.12,2.08])box(0,0,z,1,.48,.12,black)
      for(const s of [-1,1])box(s*.31,0,0,.055,.49,2.25,steel)
    }else if(glass){
      box(0,0,0,.98,.18,2.18,0x93d4ea,-4)
      for(const s of [-1,1]){
        box(s*.46,0,0,.07,.31,2.3,black)
        box(0,0,1.08+s*1.07,1,.29,.12,black)
        box(s*.13,.11,1.03,.05,.024,.98,0xeafeff,-3,new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-.55))
      }
    }else if(office){
      box(0,0,0,.94,.92,1.24,0x758594,paintSteel)
      for(let j=0;j<3;j++){
        box(0,.47,.05+j*.4,.84,.05,.36,0x8894a0)
        box(0,.51,.28+j*.4,.24,.05,.055,black)
      }
      // Keep the cabinet top in perspective rather than a second front face.
      box(0,0,1.24,.98,.955,.048,0xabb7bf,paintSteel)
      if(i%3===0){
        box(-.12,0,1.294,.46,.61,.082,0xc79750,-1,-.22)
        box(-.07,0,1.38,.38,.54,.009,0xf4f3ea,-1,.11)
      }else if(i%3===1){
        box(.06,-.09,1.3,.73,.6,.27,0xd1d2cb)
        box(.06,.172,1.45,.64,.14,.084,black)
        box(.06,.26,1.43,.47,.29,.016,0xe9e9dc)
        box(.06,-.09,1.57,.62,.34,.023,steel)
      }
    }else if(theme?.metal&&i%3!==0){
      box(0,0,0,.98,.98,1.1,0x617680,5)
      for(const s of [-1,1]){
        box(0,0,.53+s*.48,1,1,.096,0x273440)
        box(s*.32,0,0,.063,1.024,1.176,0xe6a43b)
      }
      decal(0,0,1.13,.97,.97,i%2?21:23)
      box(0,.499,.67,.39,.018,.235,0xe8e5ce)
    }else if(i%5===0){
      cyl(0,0,0,.9,.9,1.31,0xda6238,paintSteel)
      for(const z of [.06,.44,.89,1.28]){
        cyl(0,0,z,.94,.94,.063,0x525a60,paintSteel)
        cyl(0,0,z+.061,.927,.927,.014,0x998775)
      }
      cyl(0,0,1.356,.83,.83,.025,0xc55833,paintSteel)
      hoop(0,0,1.385,.73,0x602915)
      for(const [x,y,d] of [[.22,-.13,.14],[-.21,.14,.09]]){
        cyl(x,y,1.38,d,d,.045,0xbaa17f)
        cyl(x,y,1.425,d*.66,d*.66,.008,black)
      }
      box(-.06,-.07,1.387,.24,.14,.006,0xdac6a0,-1,-.28)
      box(-.06,-.07,1.394,.17,.052,.006,0x49332b,-1,-.28)
      cyl(0,0,.61,.909,.909,.14,0xffdb94,paintSteel)
    }else{
      const h=i%4===0?1.84:1.13
      box(0,0,0,.97,.95,h,oak,13)
      // Braced lid, steel straps and a worn shipping label.
      box(0,0,h,.96,.096,.045,0xe9bf91,-1,.73)
      for(const side of [-1,1]){
        box(0,side*.44,h,.99,.094,.055,0xe9bf91)
        // Continuous straps clear both rails. Keep the upper rail below
        // the bevel so it never competes with the textured lid for depth.
        box(.33*side,0,0,.053,1.024,h+.081,black)
        box(0,0,side<0?.085:h-.155,1,1,.085,0xe7b684)
        box(.425*side,.49,h*.51,.081,.051,h*.93,0xe9bf91)
      }
      box(.092,.18,h+.054,.24,.21,.01,0xefe1c0,-1,.17)
      box(.092,.18,h+.065,.17,.061,.01,black,-1,.17)
    }
    const z=m.name==='Sandstorm'&&x>41*a&&x<49*a&&y>3.2*b&&y<9.2*b?.64:0
    if(!glass&&(office||theme?.metal&&i%3!==0||i%5!==0))box(.023,.023,-.008,1.02,1.02,.025,0x322c2b)
    return group(x,y,z)
  })
  const doors=m.doors.map(([x,y,w])=>[-1,1].map(s=>{
    const u=-s*w/4
    if(office){
      box(u,0,0,w/2,.18,2.25,0xf1d1b3,13)
      box(u,0,.96,w*.31,.206,1.08,black)
      box(u,0,1.02,w*.285,.217,.955,0x79969e)
      box(u,0,.03,w/2,.21,.21,steel)
      box(-s*w*.429,.132,.87,.23,.09,.061,0xcbd1ce)
      return group(x+s*w/2,y)
    }
    if(theme?.metal){
      box(u,0,0,w/2,.22,2.25,steel,4)
      for(const z of [.16,1.86])box(u,0,z,w/2,.26,.14,0xffb52c)
      box(u,0,1.23,w*.32,.28,.31,black)
      box(u,0,1.28,w*.29,.29,.2,0x658a9f)
      return group(x+s*w/2,y)
    }
    box(u,0,0,w/2,.22,2.25,office?0xffecc9:0xfff7dc,13)
    for(let i=1;i<5;i++)box(-s*w*i/10,.12,0,.015,.02,2.24,0x4c3629)
    for(const z of [.19,1.12,2.08])box(u,0,z,w/2,.29,.11,black)
    for(const pos of [.09,.39])for(const z of [.235,1.165,2.125])cyl(-s*w*pos,.148,z,.075,.075,.055,0xd3a559)
    cyl(-s*w*.43,.18,.88,.12,.12,.15,0xd3a559)
    return group(x+s*w/2,y)
  }))
  // Only react to shots already present in this client's filtered event stream.
  const flash=new T.PointLight(0xff9d42,0,4.6,1.45)
  scene.add(flash)
  const gpu=gl.getExtension('WEBGL_debug_renderer_info')
  const info=gpu?gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL):'WebGL2'
  // The cast uses its own lights but shares the terrain's depth buffer.
  // Draw stains on the floor, so walls, living actors and bodies occlude them.
  const film=plane(),floorInk=film.getContext('2d')
  film.width=896;film.height=448
  const ink=new T.CanvasTexture(film)
  ink.colorSpace=T.SRGBColorSpace;ink.generateMipmaps=false;ink.minFilter=T.LinearFilter
  textures.add(ink)
  const inkMaterial=new T.MeshBasicMaterial({map:ink,transparent:true,depthWrite:false})
  materials.set('ink',inkMaterial)
  function patch(){
    const geo=new T.PlaneGeometry()
    geometries.add(geo)
    const mesh=new T.Mesh(geo,inkMaterial)
    mesh.rotation.x=-Math.PI/2;scene.add(mesh)
    return mesh
  }
  const ground=patch(),landing=m.name==='Sandstorm'?patch():null
  function stainLayer(stains,me,w,tilt){
    ground.visible=!!stains
    if(landing)landing.visible=!!stains
    if(!stains)return
    const left=me.x-w/2,top=me.y-w/4,px=film.width/w
    floorInk.resetTransform();floorInk.clearRect(0,0,film.width,film.height)
    floorInk.setTransform(px,0,0,px,-left*px,-top*px)
    stains(floorInk)
    ink.needsUpdate=true
    ground.position.set(me.x,.047,me.y);ground.scale.set(w,w/2,1)
    if(landing){
      const x=45*a,y=6.2*b,uv=landing.geometry.attributes.uv
      landing.position.set(x,.675,y);landing.scale.set(8*a,6*b,1)
      for(let j=0;j<4;j++)uv.setXY(j,(x+(j%2?4:-4)*a-left)/w,1-(y+(j<2?-3:3)*b-top-.64*Math.tan(tilt))/(w/2))
      uv.needsUpdate=true
    }
  }
  const cast=new T.Scene(),rigs=company(cast,lighting)
  const key=new T.DirectionalLight(sun.color,2.52)
  key.position.subVectors(sun.position,sun.target.position)
  const flare=new T.PointLight(0xffbf79,0,3.8,1.45)
  const edge=new T.DirectionalLight(industrial?0x99d6ff:0xffe6bc,.91)
  edge.position.set(6,2,-9)
  cast.add(key,flare,edge,new T.HemisphereLight(0xe4f2ff,0xb7a58d,1.7))
  function elevation(p){
    if(m.name!=='Sandstorm')return 0
    if(p.x>41*a&&p.x<49*a&&p.y>3.2*b&&p.y<9.2*b)return .64
    if(p.x>41*a&&p.x<44*a&&Math.abs(p.y-9.6*b)<.82)return .64*(.5-(p.y-9.6*b)/1.64)
    return 0
  }
  let lost=false,behind=false
  surface.addEventListener('webglcontextlost',()=>{lost=true})
  function paint(ctx,me,w,opened,broken,shot,people,t,drops,grenades,bomb,tilt=.411,stains=null,airborne){
    if(lost||gl.isContextLost())return false
    const width=Math.min(1920,ctx.canvas.width)
    const slope=Math.tan(tilt)
    let near=false
    behind=!!me.alive&&tilt>.01&&m.beams.some(([x,y,width,depth],i)=>{
      const gap=y-depth/2-me.y,side=Math.abs(me.x-x)-width/2
      if(i>=m.wallCount||gap<0||side>1.3)return false
      const height=m.name==='Sandstorm'?(depth>2&&width>1.5?3.84+i%3*.38:2.09):office?2.4:3.4
      if(gap<height*slope+.4)near=true
      return side<.22&&gap<(height-1)*slope
    })
    const local=near&&people.find(p=>p.id===me.id&&p.deadAt==null&&!p.civilian&&!p.infected)
    rigs.update({x:me.x-w/2,y:me.y-w/4,w,h:w/2},people,t,1,elevation,drops,grenades,bomb,tilt,airborne,local)
    {
      if(surface.width!==width)renderer.setSize(width,width/2,false)
      camera.left=-w/2;camera.right=w/2;camera.top=w/4*Math.cos(tilt);camera.bottom=-camera.top
      camera.position.set(me.x,75,me.y+75*Math.tan(tilt));camera.lookAt(me.x,0,me.y)
      camera.updateProjectionMatrix()
      cover.forEach((g,i)=>{g.visible=!(broken>>i&1)})
      // Retract panels into the jambs like the 2D doors. A swinging leaf
      // would occupy walkable space after the server opened the passage.
      lintels.forEach((g,i)=>{
        const [x,y,width]=m.doors[i]
        const back=.72+Math.tan(tilt)*(industrial?1.44:1.28+width*.53)
        g.visible=!people.some(p=>Math.abs(p.x-x)<width/2+.54&&p.y>y-back&&p.y<y+.8)
      })
      doors.forEach((pair,i)=>pair.forEach(leaf=>{
        leaf.scale.x=Math.max(.012,1-opened[i])
        leaf.visible=opened[i]<.995
      }))
      const reduced=globalThis.LANcadeMotion?.matches
      const elapsed=shot?Math.max(0,t-(shot.t??t)):4
      flash.intensity=reduced?0:12*Math.max(0,1-elapsed*.25)**2
      flow.value=reduced?0:t*.013
      if(shot)flash.position.set(shot.x,1.25,shot.y)
      stainLayer(stains,me,w,tilt)
      renderer.render(scene,camera)
      flare.intensity=flash.intensity*.36;flare.position.copy(flash.position)
      renderer.autoClear=false
      renderer.render(cast,camera)
      renderer.autoClear=true
    }
    ctx.drawImage(surface,me.x-w/2,me.y-w/4,w,w/2)
    if(local){
      // Repaint just the subject over the intact facade. Visible fragments
      // match the first pass, occluded fragments contribute exactly 30%.
      const px=width/w,r=Math.min(Math.ceil(px*2.7),Math.floor(width/4))
      const left=width/2-r,top=Math.floor(surface.height/2)-r
      rigs.isolate()
      renderer.setScissor(left,surface.height-top-2*r,2*r,2*r)
      renderer.setScissorTest(true)
      renderer.autoClear=false
      renderer.clearDepth()
      renderer.render(cast,camera)
      renderer.autoClear=true
      renderer.setScissorTest(false)
      ctx.save();ctx.globalAlpha*=.3
      ctx.drawImage(surface,left,top,2*r,2*r,me.x-r/px,me.y+(top-surface.height/2)/px,2*r/px,2*r/px)
      ctx.restore()
    }
    return true
  }
  function dispose(){
    rigs.dispose()
    for(const a of [geometries,materials,textures])for(const entry of a.values())entry.dispose()
    sun.shadow.dispose();renderer.dispose();renderer.forceContextLoss()
  }
  return {paint,info,dispose,get behind(){return behind}}
}
