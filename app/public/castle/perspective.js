import {terrainFor} from './terrain.js'
import {cameraX,landscape,margin} from './landscape.js'
// Subdivide each art tile into four quads for both rendering and picking.
// Coordinates on the server, navigation masks and the minimap stay in map space.
const tile=16
const bottom=-13,top=46
export const maxPitch=36
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
export function readPitch(){
 try{
  const saved=localStorage.getItem('castle.pitch')
  if(saved!=null&&Number.isFinite(+saved))return clamp(Math.round(+saved),0,maxPitch)
 }catch{}
 return maxPitch
}
export function savePitch(value){
 const pitch=clamp(Math.round(value),0,maxPitch)
 try{localStorage.setItem('castle.pitch',String(pitch))}catch{}
 return pitch
}
export function wheelPitch(view,e){
 // Chromium on Windows redirects Shift + wheel to the horizontal axis.
 const steps=e.deltaY||e.deltaX
 return (view.targetPitch??view.pitch)-Math.sign(steps)*clamp(Math.round(Math.abs(steps)/40),1,5)
}
export function tiltCamera(view){
 view.depth=null
 if(!view.pitch||!view.canvas.width||!view.canvas.height)return false
 if(!view.renderer){
  view.projection=new Perspective(view.map)
  try{view.renderer=terrainRenderer(view.projection,view.slopeLight,view.flora)}catch(e){console.warn('3D-Kamera',e)}
 }
 if(!view.renderer||view.renderer.lost()){
  view.pitch=0;view.targetPitch=null;view.noDepth=true
  return false
 }
 const depth=view.depth=view.projection
 depth.configure(view,view.pitch)
 view.w=depth.width;view.h=depth.height;view.left=depth.left;view.top=depth.top
 return true
}
export function heightMesh(map,offset=0){
 const cols=map.W/tile,rows=map.H/tile,stride=cols+1
 const regular=stride*(rows+1)
 const vertices=new Float32Array((regular+cols*rows)*3)
 const indices=new Uint32Array(cols*rows*12)
 const centres=new Uint32Array(regular)
 let count=regular
 const {codes,stride:row}=terrainFor(map)
 const base=Float32Array.from(codes,(code,k)=>{
  const x=k%row,y=Math.floor(k/row)
  if(code<=2)return bottom
  const level=((map.relief?.[k]??(code===8?4:2))&7)-2
  // Smooth low frequency undulations, independent of the tile variants.
  const roll=1.6*Math.sin(x*.71+y*.22)+1.2*Math.cos(y*.63-x*.14)
  return level*12+(code===3?-4:code===4?-2:roll)
 })
 let cursor=0
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const n=j*stride+i,x=i*tile,y=j*tile
  const k=(j>>1)*row+(i>>1),r=i%2,d=(j%2)*row
  let elevation=(base[k]+base[k+r]+base[k+d]+base[k+d+r])*.25
  const forest=[k,k+r,k+d,k+d+r].filter(a=>codes[a]===7).length
  if(forest){
   // Four sloping facets per fir, with staggered peaks and shared valleys.
   const peak=!d&&!r?14+(k*37%5):d&&r?1:4
   elevation+=peak*forest/4
  }
  // At 36° the back of a steep ridge can hide the next cell centre at
  // the far edge. Limit only rises towards the camera, on the shared
  // drawing and picking mesh. Leave the bridge deck and front faces intact.
  if(j)elevation=Math.min(elevation,vertices[(n-stride)*3+2]+13)
  for(const b of map.bridges??[]){
   const side=Math.abs(x-b.x)-b.halfWidth,end=b.halfLength-Math.abs(y-b.y)
   if(side<=0&&end>=0)elevation=-2+8*Math.min(1,end/48)
  }
  vertices.set([x-offset,y,elevation],n*3)
 }
 // Split steep, exposed banks into four triangular facets. The centre
 // vertex lies entirely inside the original quad so no T-junctions form.
 // The pick ray below follows precisely the same planes as the GPU.
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const n=j*stride+i,k=n*3+2
  const a=vertices[k],b=vertices[k+3],c=vertices[k+stride*3],d=vertices[k+stride*3+3]
  const x=i*tile+8,y=j*tile+8
  if(Math.max(a,b,c,d)-Math.min(a,b,c,d)>5&&
     !map.bridges?.some(t=>Math.abs(x-t.x)<t.halfWidth+16&&Math.abs(y-t.y)<t.halfLength)&&
     codes[(j>>1)*row+(i>>1)]!==7){
   const z=(a+b+c+d)*.25+.71*Math.sin(x*.17+y*.37)
   const m=centres[n]=count++
   vertices.set([x-offset,y,clamp(z,bottom,top)],3*m)
   indices.set([n,n+1,m,n+1,n+stride+1,m,n+stride+1,n+stride,m,n+stride,n,m],cursor)
   cursor+=12
  }else{
   indices.set([n,n+1,n+stride,n+1,n+stride+1,n+stride],cursor)
   cursor+=6
  }
 }
 function height(x,y){
  const u=clamp((x+offset)/tile,0,cols),v=clamp(y/tile,0,rows)
  const i=Math.min(cols-1,Math.floor(u)),j=Math.min(rows-1,Math.floor(v))
  const k=3*(i+j*stride)+2,a=vertices[k],b=vertices[k+3],c=vertices[k+stride*3],d=vertices[k+stride*3+3]
  const s=u-i,t=v-j
  const m=centres[i+j*stride]
  if(m){
   const mid=vertices[3*m+2]
   if(t<=s&&t<=1-s)return a+s*(b-a)+t*(2*mid-a-b)
   if(t>s&&t<=1-s)return a+t*(c-a)+s*(2*mid-a-c)
   if(t<=s)return d+(1-t)*(b-d)+(1-s)*(2*mid-b-d)
   return d+(1-s)*(c-d)+(1-t)*(2*mid-c-d)
  }
  return s+t<=1?a+s*(b-a)+t*(c-a):d+(1-s)*(c-d)+(1-t)*(b-d)
 }
 return {vertices:vertices.slice(0,count*3),indices:indices.slice(0,cursor),height}
}

export class Perspective{
 constructor(map){
  this.map=map
  // Procedural arenas already contain the playable banks and have no extra columns.
  this.mesh=map.relief?heightMesh(landscape(map),margin):heightMesh(map)
 }
 configure(view,pitch){
  const {canvas}=view,{W,H}=this.map
  const angle=clamp(pitch,0,maxPitch)*Math.PI/180
  this.sin=Math.sin(angle);this.cos=Math.cos(angle)
  // Fit even on ultrawide displays, including submerged banks and treetops.
  const ratio=2.9,tan=Math.tan(angle),margin=1-tan/(2*ratio)
  const scale=view.scale=Math.max(view.scale,
   canvas.width/W*(1+37*this.sin/2000)/margin,
   canvas.height/(H-65*tan/margin)/(this.cos*margin))
  this.w=canvas.width/scale;this.h=canvas.height/scale
  this.focal=Math.max(2000,this.h*ratio)
  this.depth=this.sin*2
  this.scale=scale
  // The far edge is wider than the near edge. Cover the entire frustum,
  // including the tallest ridge, before clipping against the map bounds.
  const skew=this.h*.5*this.sin/this.focal
  const far=(this.h*.5-bottom*(this.sin+2*skew))/(this.cos-skew)
  const near=this.h*.5/(this.cos+skew)+top*tan
  const wide=this.w*(1+(far-2*bottom)*this.sin/this.focal)
  this.x=view.x=this.map.relief?cameraX(view.x,W,wide):clamp(view.x,wide/2,W-wide/2)
  this.y=view.y=clamp(view.y,far,H-near)
  this.left=this.x-wide/2;this.top=this.y-far
  this.width=wide;this.height=near+far
 }
 project(x,y,z=this.mesh.height(x,y)){
  const dy=y-this.y
  const k=this.scale/(1-(dy*this.sin+z*this.depth)/this.focal)
  return {x:this.w*this.scale/2+(x-this.x)*k,y:this.h*this.scale/2+(dy*this.cos-z*this.sin)*k,k}
 }
 unproject(x,y){
  const u=x/this.scale-this.w/2,v=y/this.scale-this.h/2
  // Intersection of a camera ray with the piecewise planar terrain. The
  // height step and angle limit keep the slope below the grazing angle.
  // On steep banks the fixed-point iteration may oscillate. Keep a
  // bracket so that a bisection finishes even those clicks reliably.
  let z=0,px,py,lo=bottom,hi=top
  for(let i=0;i<22;i++){
   const dy=(v*(1-z*this.depth/this.focal)+z*this.sin)/(this.cos+v*this.sin/this.focal)
   px=this.x+u*(1-(dy*this.sin+z*this.depth)/this.focal)
   py=this.y+dy
   const next=this.mesh.height(px,py)
   if(Math.abs(z-next)<.001)break
   if(next>z)lo=z
   else hi=z
   z=i<5&&next>=lo&&next<=hi?next:(lo+hi)/2
  }
  return {x:px,y:py}
 }
 // Billboard sprites retain their aspect ratio at every pitch.
 anchor(c,x,y){
  const p=this.project(x,y)
  c.setTransform(p.k,0,0,p.k,p.x-x*p.k,p.y-y*p.k)
 }
 outline(c,sx,sy){
  const w=this.w*this.scale,h=this.h*this.scale
  c.beginPath()
  for(const [x,y] of [[0,0],[w,0],[w,h],[0,h]]){
   const p=this.unproject(x,y)
   c.lineTo(clamp(p.x,0,this.map.W)*sx,p.y*sy)
  }
  c.closePath();c.stroke()
 }
}

const vertex=`#version 300 es
layout(location=0) in vec3 position;
uniform vec4 view;
uniform vec3 lens;
uniform vec4 crop;
out vec2 uv;
out vec3 terrain;
void main(){
 vec3 p=position-vec3(view.xy,0.);
 float depth=1.-(p.y*lens.x+p.z*(2.*lens.x))/lens.z;
 gl_Position=vec4(2.*p.x/view.z,-2.*(p.y*lens.y-p.z*lens.x)/view.w,0.,depth);
 terrain=position;
 uv=(position.xy-crop.xy)/crop.zw;
}`
const fragment=lit=>`#version 300 es
${lit?'#define DIRECTIONAL':''}
precision highp float;
uniform sampler2D ground;
uniform sampler2D normals;
uniform vec3 materialSpace;
uniform vec4 climate;
uniform vec4 lamps[4];
uniform vec3 lampTint[4];
uniform int lampCount;
in vec2 uv;
out vec4 color;
in vec3 terrain;
uniform vec3 lens;
void main(){
 vec3 n=normalize(cross(dFdy(terrain),dFdx(terrain)));
 #ifdef DIRECTIONAL
 // Warm key on the slope facing the light. Cool fill on the reverse
 // facets keeps the palette legible without lighting the fog texture.
 float shade=clamp(dot(n.xy,vec2(.24,.35))-.10*(1.-n.z),-.32,.22);
 color=texture(ground,uv);
 vec3 tint=mix(vec3(1.,.87,.58),vec3(1.,.95,.76),smoothstep(-.2,.15,shade));
 color.rgb*=1.+shade*tint*lens.x;
 if(materialSpace.x>0. && climate.w>0.){
  vec4 surface=texture(normals,(terrain.xy+vec2(materialSpace.z,0.))*materialSpace.xy);
  vec2 slope=surface.rg*2.-1.;
  float gloss=surface.b;
  float shine=gloss*(.65+climate.x*.72);
  float exposure=dot(slope,vec2(.31,.38));
  vec3 gain=exposure*vec3(.76,.71,.56)*(.31+gloss*.43);
  gain+=vec3(.49,.65,.76)*shine*smoothstep(.10,.29,exposure)*.54;
  for(int j=0;j<4;j++){
   if(j>=lampCount)break;
   vec2 dist=(lamps[j].xy-terrain.xy)*lamps[j].z;
   float d=max(0.,1.-dot(dist,dist));
   float local=max(0.,dot(dist,slope)*1.8+.23);
   gain+=lampTint[j]*lamps[j].w*d*d*local*(.54+shine*1.6);
  }
  gain+=climate.y*vec3(.08,.095,.12)*smoothstep(.42,.85,surface.a);
  // Multiplication preserves completely hidden areas, including boss darkness.
  color.rgb*=1.+gain;
  float farSide=1.-smoothstep(.05,.81,uv.y);
  float haze=lens.x*farSide*(.10+climate.z*.15);
  float lum=dot(color.rgb,vec3(.27,.60,.13));
  color.rgb=mix(color.rgb,lum*vec3(.94,1.08,1.34),haze);
 }
 #else
 float shade=clamp(dot(n.xy,vec2(-.34,-.53))-.14*(1.-n.z),-.39,.24);
 color=texture(ground,uv);
 color.rgb*=1.+shade*lens.x;
 #endif
}`

// Upload just the visible, freshly tiled ground pass. No whole-map bitmap,
// and no re-upload of the static elevation mesh as the camera moves.
export function terrainRenderer(camera,slopeLight=false,flora){
 const surface=document.createElement('canvas'),canvas=document.createElement('canvas')
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false})
 if(!gl)return null
 const ctx=surface.getContext('2d',{alpha:false})
 const program=gl.createProgram()
 for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment(slopeLight)]]){
  const shader=gl.createShader(type)
  gl.shaderSource(shader,src);gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
  gl.attachShader(program,shader);gl.deleteShader(shader)
 }
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const loc=name=>gl.getUniformLocation(program,name)
 const view=loc('view'),lens=loc('lens'),crop=loc('crop')
 for(const [target,data] of [[gl.ARRAY_BUFFER,camera.mesh.vertices],[gl.ELEMENT_ARRAY_BUFFER,camera.mesh.indices]]){
  gl.bindBuffer(target,gl.createBuffer());gl.bufferData(target,data,gl.STATIC_DRAW)
 }
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0)
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.NEAREST)
 for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE)
 const climate=loc('climate'),lamps=loc('lamps[0]'),lampTint=loc('lampTint[0]'),lampCount=loc('lampCount')
 const spots=new Float32Array(16),tints=new Float32Array(12)
 if(flora&&slopeLight){
  // Static data, uploaded once for the lifetime of the field.
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,flora.width,flora.height,0,gl.RGBA,gl.UNSIGNED_BYTE,flora.normal)
  for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR)
  for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE)
  gl.uniform1i(loc('normals'),1)
  gl.uniform3f(loc('materialSpace'),.25/flora.width,.25/flora.height,margin)
  gl.activeTexture(gl.TEXTURE0)
 }
 function begin(target){
  if(canvas.width!==target.width)canvas.width=target.width
  if(canvas.height!==target.height)canvas.height=target.height
  const s=camera.scale,w=Math.ceil(camera.width*s),h=Math.ceil(camera.height*s)
  if(surface.width!==w)surface.width=w
  if(surface.height!==h)surface.height=h
  ctx.imageSmoothingEnabled=false
  ctx.setTransform(s,0,0,s,-camera.left*s,-camera.top*s)
  return ctx
 }
 function finish(c,field){
  if(flora&&field){
   const {rain,snow,mist}=field.conditions
   gl.uniform4f(climate,rain,snow,mist,field.graphics.level)
   const lights=field.lights.slice().sort((a,b)=>b.power*b.r-a.power*a.r)
   let n=0
   for(const l of lights){
    if(n===4||l.power<.015||field.graphics.level===0)break
    const rgb=parseInt(l.color.slice(1),16)
    spots.set([l.x,l.y,1/l.r,l.power],n*4)
    tints.set([(rgb>>16)/255,(rgb>>8&255)/255,(rgb&255)/255],n*3)
    n++
   }
   gl.uniform1i(lampCount,n)
   if(n){gl.uniform4fv(lamps,spots);gl.uniform3fv(lampTint,tints)}
  }
  gl.viewport(0,0,canvas.width,canvas.height)
  gl.uniform4f(view,camera.x,camera.y,camera.w,camera.h)
  gl.uniform3f(lens,camera.sin,camera.cos,camera.focal)
  gl.uniform4f(crop,camera.left,camera.top,surface.width/camera.scale,surface.height/camera.scale)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,surface)
  gl.drawElements(gl.TRIANGLES,camera.mesh.indices.length,camera.mesh.indices.BYTES_PER_ELEMENT===4?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,0)
  c.resetTransform();c.drawImage(canvas,0,0)
 }
 return {begin,finish,lost:()=>gl.isContextLost(),release:()=>gl.getExtension('WEBGL_lose_context')?.loseContext()}
}
