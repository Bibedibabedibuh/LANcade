import {trialGroups} from './rules.js'

// The match packs omit the non-colliding timbers. Their full coordinates
// are retained in the course's time-trial object table.
export function supports(road){
  const {key,id}=road.art
  const pack=key?.startsWith('horizons/')?'horizons':'classic'
  const points=trialGroups[pack][Number(id?.slice(4))]?.points
  if(!points)return road.obstacles
  const unique=new Map()
  for(let i=0;i<points.length;i+=2){
    const x=points[i],y=points[i+1]
    unique.set(y*128+x,road.world(x+.5,y+.5))
  }
  return unique.values()
}

// Perspective camera, in the same world units as road.world(). Elevation
// is the third axis. The GPU and upright sprite planes use the same frustum.
export function screenPoint(camera,x,y,elevation=0){
  const {cos,sin,fx,f,height,vanish,w}=camera
  const dx=x-camera.x,dy=y-camera.y,z=dx*cos+dy*sin
  if(z<=1||z>720)return
  return {z,u:w*.5+(dy*cos-dx*sin)*fx/z,v:vanish+(height-elevation)*f/z,scale:f/z}
}

const unit=3.2
// Intersect a vertical strip of an upright sprite with the raised wall
// grid. Walk from the sprite towards the eye to find the far edge of the
// nearest overlapping cap. Closer caps project lower on screen.
export function wallTop(road,cam,u,depth){
  const edge=204.8*(road.art?.resolution??1)
  const side=(u-cam.w*.5)/cam.fx
  const dx=cam.cos-side*cam.sin,dy=cam.sin+side*cam.cos
  const bottom=depth*(1-unit*.5/cam.height)
  let d=depth
  for(let crossed=0;d>bottom&&crossed<260;crossed++){
    const x=cam.x+dx*(d-1e-6),y=cam.y+dy*(d-1e-6)
    const tile=road.surface(x,y)
    if(tile===128||tile===130||tile===132)return cam.vanish+(cam.height-unit*.5)*cam.f/d
    const ix=Math.floor((x+edge)/unit)+(dx<0?1:0)
    const iy=Math.floor((y+edge)/unit)+(dy<0?1:0)
    const nextX=Math.abs(dx)>1e-10?(ix*unit-edge-cam.x)/dx:-Infinity
    const nextY=Math.abs(dy)>1e-10?(iy*unit-edge-cam.y)/dy:-Infinity
    d=Math.min(d-1e-6,Math.max(nextX,nextY))
  }
  return Infinity
}
// Each vertex carries a world position, atlas UV, light and texture index.
export function buildScene(road){
  const size=128*(road.art.resolution??1),edge=unit*size/2
  const vertices=[]
  function quad(a,b,c,d,u,v,right,bottom,shade=1,sprite=0){
    for(const [p,s,t] of [[a,u,v],[b,right,v],[c,right,bottom],[a,u,v],[c,right,bottom],[d,u,bottom]])
      vertices.push(...p,s,t,shade,sprite)
  }
  function floor(x,y,w,h){
    const l=x*unit-edge,r=l+w*unit,t=y*unit-edge,b=t+h*unit
    quad([l,t,0],[r,t,0],[r,b,0],[l,b,0],x/size,y/size,(x+w)/size,(y+h)/size)
  }
  const ghost=road.art.objectType===1
  // Ghost Valley $82 cells have no floor underneath. Keep their
  // original UVs after a hit so all five visible faces fall together.
  const falling=[]
  const walls=new Set()
  for(let y=0;y<size;y++){
    let first=0
    for(let x=0;x<size;x++){
      const tile=road.surface((x-(size-1)/2)*unit,(y-(size-1)/2)*unit)
      if(tile===128||tile===130||tile===132)walls.add(y*size+x)
      if(ghost&&(tile===32||tile===40||tile===130)){
        if(x>first)floor(first,y,x-first,1)
        first=x+1
      }
    }
    if(ghost&&first<size)floor(first,y,size-first,1)
  }
  if(!ghost)floor(0,0,size,size)
  const groundCount=vertices.length/7
  function cube(i,loose=false){
    const x=i%size,y=Math.floor(i/size),l=x*unit-edge,r=l+unit,t=y*unit-edge,b=t+unit
    const z=unit/2,a=[l,t,z],e=[r,t,z],c=[r,b,z],d=[l,b,z]
    // Inset half a texel to keep neighbouring grass out of the side faces.
    const u=(x+.0625)/size,v=(y+.0625)/size,U=(x+.9375)/size,V=(y+.9375)/size
    quad(a,e,c,d,u,v,U,V)
    function side(p,q,light){
      quad(p,q,[q[0],q[1],-z],[p[0],p[1],-z],u,v,U,V,light)
    }
    if(loose||!walls.has(i-size))side(a,e,.79)
    if(loose||!walls.has(i+size))side(c,d,.71)
    if(loose||!x||!walls.has(i-1))side(d,a,.59)
    if(loose||x===size-1||!walls.has(i+1))side(e,c,.66)
  }
  for(const i of walls)cube(i)
  // Pole.asm places the top of the wood object at deck height. The
  // open strips in the mesh expose the supports below the bridge.
  if(ghost)for(const {x,y} of supports(road)){
    const a=[x-1.6,y-1.6,0],b=[x+1.6,y-1.6,0],c=[x+1.6,y+1.6,0],d=[x-1.6,y+1.6,0]
    for(const [p,q] of [[a,b],[b,c],[c,d],[d,a]])
      quad(p,q,[q[0],q[1],-9],[p[0],p[1],-9],.904,0,.996,1,.85,1)
  }
  const staticCount=vertices.length/7
  if(ghost)for(const [i,index] of road.broken.entries()){
    if(road.blockStages[i]>=4)continue
    const row=index>>7,col=index&127
    falling.push({first:vertices.length/7,start:road.blockTimes?.[i],stage:road.blockStages[i]})
    cube((road.mirror?127-row:row)*128+col,true)
  }
  return {data:new Float32Array(vertices),groundCount,staticCount,falling}
}

const vertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec4 atlas;
uniform vec4 eye;
uniform vec4 lens;
uniform float drop;
out vec4 material;
out vec2 world;
void main(){
  vec2 delta=position.xy-eye.xy;
  float depth=dot(delta,eye.zw);
  float side=dot(delta,vec2(-eye.w,eye.z));
  gl_Position=vec4(side*lens.x, depth*lens.z+(position.z-drop-lens.w)*lens.y,
                   depth*1.00278164-2.00278164,depth);
  material=atlas;
  world=position.xy;
}`
// Surface classes use the mirrored collision map, never the RGB of an item or wall.
const surfacesByRoad=new WeakMap()
export function terrainMask(road){
  if(surfacesByRoad.has(road))return surfacesByRoad.get(road)
  const width=128*(road.art.resolution??1),cell=unit,edge=cell*width/2
  const mask=new Uint8Array(width*width)
  for(let i=0;i<mask.length;i++){
    const tile=road.surface((i%width+.5)*cell-edge,(Math.floor(i/width)+.5)*cell-edge)
    if(tile===34||tile===92)mask[i]=1
    else if(tile===36)mask[i]=2
    else if(tile===78&&road.art.theme===4)mask[i]=3
    else if(tile>=64&&tile<80)mask[i]=4
  }
  surfacesByRoad.set(road,mask)
  return mask
}

export function surfacePixel(rgb,tx,ty,cam){
  const k=cam.mask.length===65536?cam.mask[(ty>>3)*256+(tx>>3)]:cam.mask[(ty>>4)*128+(tx>>4)]
  if(!k)return rgb
  const density=cam.mask.length===65536?2.5:5
  const x=(tx-1024)/density,y=(ty-1024)/density
  let r=0,g=0,b=0
  if(k===1||k===2){
    const value=Math.sin((tx|0)*.32+(ty|0)*.57+cam.clock)+Math.sin((ty|0)*.8-cam.clock)
    if(k===1){r=g=b=value>1.55?39:value< -1.5?-13:0}
    else{r=39+value*14;g=16+value*6}
  }
  for(let i=0;i<cam.glows.length;i+=4){
    const dx=x-cam.glows[i],dy=y-cam.glows[i+1],radius=cam.glows[i+2]
    const power=1-(dx*dx+dy*dy)/(radius*radius)
    if(power<=0)continue
    const light=power*power*114,kind=cam.glows[i+3]
    r+=light*(kind===2?.22:1);g+=light*(kind===1?.37:.76);b+=light*(kind===2?1:.13)
  }
  const cap=v=>Math.min(255,Math.max(0,v))
  return 0xff000000|cap((rgb&255)+r)|cap((rgb>>8&255)+g)<<8|cap((rgb>>16&255)+b)<<16
}
const fragment=`#version 300 es
precision highp float;
uniform sampler2D ground;
uniform sampler2D objects;
in vec4 material;
in vec2 world;
uniform float night;
uniform int lightCount;
uniform vec4 lamps[12];
uniform sampler2D surfaceMask;
uniform bool enhancedTerrain;
uniform float waveTime;
uniform int glowCount;
uniform vec4 glows[8];
out vec4 color;
void main(){
  vec4 pixel=material.w>.5?texture(objects,material.xy):texture(ground,material.xy);
  if(pixel.a<.5)discard;
  vec3 surface=pixel.rgb*material.z;
  if(night>0.){
    float light=0.;
    for(int i=0;i<lightCount;i++){
      vec2 rel=world-lamps[i].xy;
      vec2 dir=lamps[i].zw;
      float d=dot(rel,dir);
      if(d<.3||d>52.)continue;
      float side=abs(dot(rel,vec2(-dir.y,dir.x)));
      float radius=1.35+d*.38;
      float beam=(1.-smoothstep(.42*radius,radius,side))*smoothstep(.3,2.,d)*(1.-smoothstep(10.,52.,d));
      light=max(light,beam);
    }
    vec3 moon=mix(surface,vec3(dot(surface,vec3(.2126,.7152,.0722))),.48)*vec3(.38,.54,.90);
    vec3 lit=surface*vec3(1.45,1.35,1.08)+vec3(.13,.11,.05);
    surface=mix(surface,mix(moon,lit,light),night);
  }
  if(enhancedTerrain&&material.w<.5){
    float k=floor(texture(surfaceMask,material.xy).r*255.+.5);
    if(k==1.||k==2.){
      vec2 cell=floor(material.xy*2048.);
      float wave=sin(dot(cell,vec2(.32,.57))+waveTime)+sin(cell.y*.8-waveTime);
      if(k==1.)surface+=vec3(wave>1.55?.15:wave< -1.5?-.05:0.);
      else surface+=vec3(.16,.06,0.)*(1.+wave*.35);
    }
    for(int i=0;i<glowCount;i++){
      vec2 delta=(world-glows[i].xy)/glows[i].z;
      float power=max(0.,1.-dot(delta,delta));
      vec3 tint=glows[i].w>1.5?vec3(.22,.76,1.):glows[i].w>.5?vec3(1.,.37,.13):vec3(1.,.76,.13);
      surface+=tint*power*power*.45;
    }
  }
  color=vec4(surface,1.);
}`

// Reuse a context across cup heats. A fresh context per road eventually
// causes Chromium to evict the canvas of the still-running race.
const surfaces=new WeakMap()
function renderer(el){
  const canvas=document.createElement('canvas')
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,depth:true})
  if(!gl)return null
  const program=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,src);gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const eye=gl.getUniformLocation(program,'eye'),lens=gl.getUniformLocation(program,'lens')
  const night=gl.getUniformLocation(program,'night'),lamps=gl.getUniformLocation(program,'lamps[0]')
  const lightCount=gl.getUniformLocation(program,'lightCount')
  const loc=name=>gl.getUniformLocation(program,name)
  const enhanced=loc('enhancedTerrain'),wave=loc('waveTime'),glows=loc('glows[0]'),glowCount=loc('glowCount')
  gl.activeTexture(gl.TEXTURE2)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
  gl.uniform1i(loc('surfaceMask'),2)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  for(const index of [0,1]){
    gl.enableVertexAttribArray(index)
    gl.vertexAttribPointer(index,index?4:3,gl.FLOAT,false,28,index*12)
    gl.activeTexture(gl.TEXTURE0+index)
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,index?gl.NEAREST:gl.NEAREST_MIPMAP_NEAREST)
    gl.uniform1i(gl.getUniformLocation(program,index?'objects':'ground'),index)
  }
  gl.activeTexture(gl.TEXTURE0)
  gl.enable(gl.DEPTH_TEST)
  canvas.onwebglcontextlost=e=>e.preventDefault()
  canvas.onwebglcontextrestored=()=>surfaces.delete(el)
  const drop=gl.getUniformLocation(program,'drop')
  let last,texture,mesh,count,falling
  return (ctx,road,cam,pixels,sheet,dirty)=>{
    if(gl.isContextLost())return false
    if(canvas.width!==el.width||canvas.height!==el.height){
      canvas.width=el.width;canvas.height=el.height
      gl.viewport(0,0,canvas.width,canvas.height)
    }
    if(last!==road||mesh!==road.blockStages.join(',')){
      const scene=buildScene(road),{data}=scene
      falling=scene.falling
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
      count=scene.staticCount;mesh=road.blockStages.join(',')
      if(last!==road){
        gl.activeTexture(gl.TEXTURE2)
        const mask=terrainMask(road),width=Math.sqrt(mask.length)
        gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,width,width,0,gl.RED,gl.UNSIGNED_BYTE,mask)
        gl.activeTexture(gl.TEXTURE1)
        if(sheet?.naturalWidth)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet)
        else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
        gl.activeTexture(gl.TEXTURE0)
      }
    }
    if(last!==road||texture!==pixels||dirty.length){
      const bytes=new Uint8Array(pixels.buffer)
      if(last!==road||texture!==pixels)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,2048,2048,0,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
      else{
        // A panel covers 16 or 32 texels per side. Upload only touched tiles so an
        // item pickup does not transfer a fresh 16 MiB map mid-frame.
        gl.pixelStorei(gl.UNPACK_ROW_LENGTH,2048)
        for(const [x,y,size] of dirty){
          gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,size,size,gl.RGBA,gl.UNSIGNED_BYTE,bytes,(y*2048+x)*4)
        }
        gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0)
      }
      gl.generateMipmap(gl.TEXTURE_2D)
      texture=pixels;last=road
    }
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.uniform4f(eye,cam.x,cam.y,cam.cos,cam.sin)
    gl.uniform4f(lens,2*cam.fx/cam.w,2*cam.f/cam.h,1-2*cam.vanish/cam.h,cam.height)
    gl.uniform1f(night,cam.night||0)
    if(cam.night){
      gl.uniform1i(lightCount,cam.lamps.length/4)
      if(cam.lamps.length)gl.uniform4fv(lamps,cam.lamps)
    }
    gl.uniform1i(enhanced,cam.deluxe?1:0)
    if(cam.deluxe){
      gl.uniform1f(wave,cam.clock)
      gl.uniform1i(glowCount,cam.glows.length/4)
      if(cam.glows.length)gl.uniform4fv(glows,cam.glows)
    }
    gl.uniform1f(drop,0)
    gl.drawArrays(gl.TRIANGLES,0,count)
    for(const block of falling){
      gl.uniform1f(drop,fallDistance(block,cam.tick))
      gl.drawArrays(gl.TRIANGLES,block.first,30)
    }
    ctx.drawImage(canvas,0,0,cam.w,cam.h)
    return true
  }
}
export function fallDistance(block,tick){
  const age=block.start==null?(block.stage-1)*8:Math.max(0,tick-block.start)
  return .028*age*age
}
export function terrain(ctx,road,cam,pixels,sheet,dirty){
  const el=ctx.canvas
  if(!surfaces.has(el))surfaces.set(el,renderer(el))
  const draw=surfaces.get(el)
  return draw&&draw(ctx,road,cam,pixels,sheet,dirty)
}

// Canvas fallback for WebGL-disabled clients. Project the visible faces
// from the same world coordinates and sample the pack's own colours.
export function softwareBorders(c,cam,road,cells,atlas){
  const hits=new Map(road.broken.map((n,i)=>[road.mirror?n^0x3f80:n,i]))
  const visible=[]
  for(const n of cells){
    const x=(n%128-63.5)*unit,y=((n>>7)-63.5)*unit
    const centre=screenPoint(cam,x,y)
    if(!centre||centre.u< -centre.scale*4||centre.u>cam.w+centre.scale*4)continue
    const i=hits.get(n)
    if(i!=null&&road.blockStages[i]>=4)continue
    const drop=i==null?0:fallDistance({stage:road.blockStages[i],start:road.blockTimes[i]},cam.tick)
    const rgb=atlas[((n>>7)*16+8)*2048+(n&127)*16+8]
    visible.push({x,y,z:centre.z,drop,rgb})
  }
  for(const {x,y,drop,rgb} of visible.sort((a,b)=>b.z-a.z)){
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
    const layer=z=>corners.map(([u,v])=>screenPoint(cam,x+1.6*u,y+1.6*v,z-drop))
    const top=layer(1.6),bottom=layer(-1.6)
    if(top.some(p=>!p))continue
    function face(points,light){
      c.beginPath()
      for(const p of points)c.lineTo(p.u,p.v)
      c.closePath()
      c.fillStyle='rgb('+[rgb&255,rgb>>8&255,rgb>>16&255].map(v=>Math.round(v*light)).join(',')+')'
      c.fill();c.strokeStyle='#bba679';c.lineWidth=.55;c.stroke()
    }
    const sides=[cam.y<y-1.6,cam.x>x+1.6,cam.y>y+1.6,cam.x<x-1.6]
    for(let i=0;i<4;i++)if(sides[i]){
      const j=(i+1)%4
      face([top[i],top[j],bottom[j],bottom[i]],i%2?.54:.73)
    }
    face(top,1)
  }
}
