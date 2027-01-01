import {blocked} from './ultra-ground.js'
import {noise,puddleDarkening,waterOverlay} from './materials.js'
import {trialGroups} from './rules.js'
import {flatDensity,flatSize,atlasWidth,atlasHeight,hornAtlas} from './flat-sprites.js'

// The match packs omit the non-colliding timbers. Their full coordinates
// are retained in the course's time-trial object table.
export function supports(road){
  const {key,id}=road.art
  if(road.dx)return road.obstacles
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

// The starter and all three lamp tiles share the driver's depth plane.
// Convert the console offsets at the end of the move into world distances.
// The live camera then supplies the same perspective and parallax as the kart.
export function gridSignal(cam,driver,driveBack,driveFoot,top,ref){
  const pt=screenPoint(cam,driver.x,driver.y)
  if(!pt)return
  const ratio=driveBack/pt.z
  const left=36*cam.w/256
  return {x:pt.u+(left-cam.w/2)*ratio,y:pt.v+(top*ref-driveFoot)*ratio,unit:ref*ratio}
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
  // Extend just the plane. UVs outside the map address one border tile.
  if(!ghost)floor(-384,-384,size+768,size+768)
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
out float wallHeight;
void main(){
  vec2 delta=position.xy-eye.xy;
  float depth=dot(delta,eye.zw);
  float side=dot(delta,vec2(-eye.w,eye.z));
  gl_Position=vec4(side*lens.x, depth*lens.z+(position.z-drop-lens.w)*lens.y,
                   depth*1.00278164-2.00278164,depth);
  material=atlas;
  world=position.xy;
  wallHeight=position.z/1.6;
}`
// Surface classes use the mirrored collision map, never the RGB of an item or wall.
const surfacesByRoad=new WeakMap()
export function terrainMask(road){
  if(surfacesByRoad.has(road))return surfacesByRoad.get(road)
  const width=128*(road.art.resolution??1),cell=unit,edge=cell*width/2
  const mask=new Uint8Array(width*width)
  for(let i=0;i<mask.length;i++){
    const tile=road.surface((i%width+.5)*cell-edge,(Math.floor(i/width)+.5)*cell-edge)
    if(tile===22)mask[i]=6
    else if(tile===34||tile===92)mask[i]=1
    else if(tile===36)mask[i]=2
    else if(tile===78&&road.art.theme===4)mask[i]=3
    else if(tile>=64&&tile<80)mask[i]=4
    else if(tile===32||tile===40||tile>=128)mask[i]=5 // void or wall
  }
  surfacesByRoad.set(road,mask)
  return mask
}

// Some packs use a shaded liquid tile as the outer frame. Extend the
// typical adjacent liquid instead. Only identical frame tiles may change.
export function matchLiquidEdge(pixels,mask,left,top,stride=2048){
  const n=Math.sqrt(mask.length),size=stride/n,edge=top*stride+left
  const kind=mask[top/size*n+left/size]
  if(kind!==1&&kind!==2)return false
  function brightness(at){
    let sum=0
    for(let y=0;y<size;y++,at+=stride)for(let x=0;x<size;x++){
      const c=pixels[at+x]
      sum+=(c&255)+(c>>8&255)+(c>>16&255)
    }
    return sum/(size*size)
  }
  const rim=[],inner=[]
  function sample(x,y,dx,dy){
    if(mask[y*n+x]!==kind)return
    const at=y*size*stride+x*size
    if(mask[(y+dy)*n+x+dx]===kind){
      const offset=at+size*(dy*stride+dx)
      inner.push({offset,value:brightness(offset)})
    }
    for(let j=0;j<size;j++)for(let i=j*stride;i<j*stride+size;i++){
      if(pixels[at+i]!==pixels[edge+i])return
    }
    rim.push(at)
  }
  for(let i=0;i<n;i++){
    sample(i,0,0,1);sample(i,n-1,0,-1)
    if(i>0&&i<n-1){sample(0,i,1,0);sample(n-1,i,-1,0)}
  }
  if(!rim.length||inner.length<8)return false
  inner.sort((a,b)=>a.value-b.value)
  const {offset,value}=inner[inner.length>>1]
  if(value-brightness(edge)<36)return false
  for(const at of rim)for(let j=0;j<size;j++){
    const start=offset+j*stride
    pixels.copyWithin(at+j*stride,start,start+size)
  }
  return true
}

const surfaceAt=(mask,tx,ty)=>mask.length===65536?mask[(ty>>3)*256+(tx>>3)]:mask[(ty>>4)*128+(tx>>4)]
const fade=x=>x<=0?0:x>=1?1:x*x*(3-2*x)

// Each question panel covers 2x2 material cells at both track resolutions.
export function markPanel(mask,left,top,span,active){
  const width=4096/span
  const cell=2*(top*width+left)/span
  for(const i of [cell,cell+1,cell+width,cell+width+1])mask[i]=(mask[i]&7)|(active?8:0)
}

function beam(d,lateral){
  const side=Math.abs(lateral)/(1.35+d*.38)
  return fade((1-side)/.58)*fade((d-.3)/1.7)*fade((52-d)/42)
}
export function headlightAt(cam,x,y){
  const {lamps}=cam
  let light=0
  for(let i=0;i<lamps.length;i+=4){
    const dx=x-lamps[i],dy=y-lamps[i+1],cos=lamps[i+2],sin=lamps[i+3]
    const d=dx*cos+dy*sin
    if(d>.3&&d<52&&!blocked(cam,i/4,dx,dy))light=Math.max(light,beam(d,dy*cos-dx*sin))
  }
  return light
}

const neutral={gain:1,saturation:1,r:0,g:0,b:0}
// Software equivalent of the terrain shader. Two soft pools overlap
// behind the rear axle. Nearby karts cannot add up to a white patch.
export function nightPixel(rgb,x,y,cam,floor=true){
  const {lamps,night,exhaust}=cam
  let light=0,red=0,green=0,blue=0
  for(let i=0;i<lamps.length;i+=4){
    const dx=x-lamps[i],dy=y-lamps[i+1],cos=lamps[i+2],sin=lamps[i+3]
    const d=dx*cos+dy*sin
    if(d<0&&d> -7&&floor&&exhaust[i+3]){
      const inv=exhaust[i+3]
      const along=1+d*inv/2.25,side=Math.abs(dy*cos-dx*sin)*inv
      const a=Math.max(0,1-along*along-((side-.65)/1.65)**2)
      const b=Math.max(0,1-along*along-((side+.65)/1.65)**2)
      const power=(a*a+b*b)*.78
      red=Math.max(red,power*exhaust[i])
      green=Math.max(green,power*exhaust[i+1])
      blue=Math.max(blue,power*exhaust[i+2])
    }
    if(d<=.3||d>=52)continue
    const side=dy*cos-dx*sin
    if(Math.abs(side)<1.35+d*.38&&!blocked(cam,i/4,dx,dy))light=Math.max(light,beam(d,side))
  }
  if(floor&&cam.mask){
    const density=cam.mask.length===65536?2.5:5
    const k=surfaceAt(cam.mask,1024+x*density,1024+y*density)
    if(k&8)return rgb
    if(k===5)red=green=blue=0
  }
  const r=rgb&255,g=rgb>>8&255,b=rgb>>16&255
  const a=cam.ambient||neutral
  const lit=(a.beams??night)*light,dark=1-lit
  const gray=(.2126*r+.7152*g+.0722*b)*(1-a.saturation)
  const gain=dark*a.gain
  const scatter=cam.ultra&&floor?lit*(1-.72*light)*(.045+.19*cam.fog)*255:0
  return 0xff000000|Math.min(255,(gray+a.saturation*r)*gain*(1-.62*night)+dark*a.r+lit*r+red*night*255+scatter*.99)|
    Math.min(255,(gray+a.saturation*g)*gain*(1-.46*night)+dark*a.g+lit*g+green*night*255+scatter*.93)<<8|
    Math.min(255,(gray+a.saturation*b)*gain*(1-.10*night)+dark*a.b+lit*b+blue*night*255+scatter*.73)<<16
}

export function surfacePixel(rgb,tx,ty,cam,sx=tx,sy=ty){
  const k=surfaceAt(cam.mask,sx,sy)
  if(!k||k>=5)return rgb
  const density=cam.mask.length===65536?2.5:5
  const x=(tx-1024)/density,y=(ty-1024)/density
  let r=0,g=0,b=0
  if(k===1||k===2){
    const value=Math.sin((tx|0)*.32+(ty|0)*.57+cam.clock)+Math.sin((ty|0)*.8-cam.clock)
    if(k===1){r=g=b=waterOverlay*(value>1.55?39:value< -1.5?-13:0)}
    else{r=39+value*14;g=16+value*6}
  }
  for(let i=0;i<cam.glows.length;i+=4){
    const dx=x-cam.glows[i],dy=y-cam.glows[i+1],radius=cam.glows[i+2]
    const power=1-(dx*dx+dy*dy)/(radius*radius)
    if(power<=0||cam.occlusion&&blocked(cam,(cam.lamps.length+i)/4,dx,dy))continue
    const light=power*power*114,kind=cam.glows[i+3]
    r+=light*(kind===2?.22:1);g+=light*(kind===1?.37:.76);b+=light*(kind===2?1:.13)
  }
  const cap=v=>Math.min(255,Math.max(0,v))
  return 0xff000000|cap((rgb&255)+r)|cap((rgb>>8&255)+g)<<8|cap((rgb>>16&255)+b)<<16
}
const fragment=`#version 300 es
precision highp float;
uniform sampler2D ground;
uniform sampler2D flatAtlas;
uniform int flatCount;
uniform vec4 flats[12];
uniform sampler2D objects;
in vec4 material;
in vec2 world;
in float wallHeight;
uniform float night;
uniform vec3 lighting;
uniform vec3 tint;
uniform vec4 borderTile;
uniform int lightCount;
uniform vec4 lamps[12];
uniform vec4 exhaust[12];
uniform sampler2D surfaceMask;
uniform bool enhancedTerrain;
uniform float waveTime;
uniform int glowCount;
uniform vec4 glows[8];
uniform sampler2D details;
uniform sampler2D pattern;
uniform sampler2D panoramaMap;
uniform vec3 panoramaView;
uniform vec3 grade;
uniform vec4 climate;
uniform vec4 sunParams;
uniform vec4 eye;
float field(vec2 p){return textureLod(pattern,(p+.5)/128.,0.).r;}
uniform sampler2D tracksMap;
uniform sampler2D lightDepthMap;
uniform vec4 air;
uniform vec3 fogColor;
const float waterOverlay=${waterOverlay};
uniform float markTime;
uniform float canopy;
bool hiddenLight(int i,vec2 rel){
  if(dot(rel,rel)<.01)return false;
  int b=int(floor(fract(atan(rel.y,rel.x)/6.2831853)*128.));
  float d=texelFetch(lightDepthMap,ivec2(b,i),0).r*63.75;
  return dot(rel,rel)>d*d;
}
vec3 environment(vec3 base,vec3 source,float k,vec2 uv,bool outside){
  float depth=1./gl_FragCoord.w;
  vec2 p=floor(world*2.5)*.4;
  float t=climate.x;
  vec3 tone=base;
  if(k<5.||k==6.){
    bool space=air.w>.5&&k==4.;
    if(k==1.||k==2.||space||k==6.){
      // Quantized palette phases retain the native texel boundaries.
      float speed=k==1.?2.6:1.75;
      float phase=dot(p,vec2(.53,.28))-speed*t;
      float wave=floor(4.+4.*sin(phase))/8.;
      if(k==1.){
        float flow=field(p*vec2(1.6,3.8)-t*vec2(5.,1.4));
        // Foam blends into the crests instead of stacking two bright layers.
        float crest=smoothstep(.57,.82,flow+wave*.13);
        float foam=air.z>.5?smoothstep(.8,1.04,flow+wave*.27):0.;
        tone+=waterOverlay*mix(vec3(.11,.18,.2)*crest,vec3(.23,.29,.31),foam);
      }else{
        float weight=k==2.?1.:.77;
        vec3 glow=k==2.?vec3(1.,.36,.06):source;
        tone=max(tone,source*(.8+.22*wave)*weight)+glow*(.06+.19*wave);
        if(space)tone=mix(tone,tone.gbr,.13*wave);
      }
    }
    if(k==0.||k==3.||k==4.){
      if(canopy>0.){
        float leaves=field(p*1.1+vec2(t*.45,0.))+.13*field(p*6.+t*.67);
        tone*=1.-.16*sunParams.x*smoothstep(.67,.79,leaves);
      }
      if(k==3.){
        float seam=abs(field(p*1.7)-.48);
        if(seam<.008&&field(p*.67)>.65)tone*=vec3(.69,.77,.91);
      }
      vec4 mark=outside?vec4(0.):textureLod(tracksMap,uv,0.);
      float kind=floor(mark.r*255.+.5);
      float age=max(0.,markTime-dot(floor(mark.ba*255.+.5),vec2(1.,256.)));
      float lifetime=kind==4.?180.:kind==3.?245.:kind==2.?1060.:2800.;
      float strength=mark.g*max(0.,1.-age/lifetime);
      if(kind==1.||kind==3.)tone*=1.-strength*(kind==1.?.46:.27);
      if(kind==2.)tone=mix(tone,vec3(.36,.21,.094),strength*.72);
      if(air.x>0.){
        float cover=air.x*(k==4.?.36:.75)*(.6+field(p*3.));
        if(kind==4.)cover*=1.-strength;
        tone=mix(tone,vec3(.86,.93,1.)*(1.-night*.53),min(cover,1.));
      }
    }
  }
  // Pixel bloom only samples the emissive road. Ordinary white paint and
  // sprites cannot create halos. Each tap is a whole source texel group.
  if((air.w>.5||k==2.||k==6.)&&k!=5.&&depth<95.){
    vec2 d=vec2(2./1024.,0.);
    vec3 glow=vec3(0.);
    for(int i=0;i<4;i++){
      vec2 tap=uv+(i==0?d:i==1?-d:i==2?d.yx:-d.yx);
      vec3 rgb=textureLod(ground,tap,0.).rgb;
      glow+=rgb*smoothstep(.72,.96,max(rgb.r,max(rgb.g,rgb.b)));
    }
    tone+=floor(glow*4.)*(.009*(1.-smoothstep(50.,95.,depth)));
  }
  return mix(tone,fogColor,air.y*smoothstep(18.,153.,depth));
}
vec3 finishMaterial(vec3 base,vec2 uv,float k,float lit,vec2 dx,vec2 dy){
  vec4 detail=textureGrad(details,uv,dx,dy);
  float nearWeight=1.-smoothstep(24.,92.,1./gl_FragCoord.w);
  vec2 normal=(detail.xy*255.-128.)/128.;
  vec2 p=floor(world*2.5)*.4;
  float time=climate.x;
  float rain=climate.y;
  float pool=0.;
  if(climate.z>0.&&k==4.){
    float edge=.77-climate.z*.31;
    pool=smoothstep(edge,edge+.1,field(p*4.7))*climate.z;
  }
  float shade=1.;
  if(climate.w>0.){
    float cloud=field(p*.29+time*vec2(.9,.35));
    shade-=.16*climate.w*smoothstep(.37,.67,cloud);
  }
  bool beach=sunParams.w>.5;
  float rough=k==1.?.13:k==3.?.18:beach?.93:detail.b;
  float gloss=mix(1.-rough*(1.-rain*.65),.96,pool);
  if(k==1.||k==2.||pool>.0){
    float ripple=field(p*2.+time*vec2(.8,-1.7))-.5;
    normal+=vec2(ripple,-ripple*.7)*.53;
  }
  float relief=dot(normal,vec2(.19,.13))*sunParams.x+lit*dot(normal,-eye.zw)*.24;
  vec3 tone=base*grade*detail.a*shade*(1.+nearWeight*relief)*(1.-${puddleDarkening}*pool);
  if(beach&&(k==1.||k==4.)&&nearWeight>0.&&detail.b>0.&&detail.b<1.){
    float dist=(detail.b*255.-128.)/16.;
    float edge=dist+1.5-2.*sin(time*2.6+dot(p,vec2(.46,.31)));
    float wet=smoothstep(-.5,.5,dist)*(1.-smoothstep(2.,6.,dist));
    float foam=1.-smoothstep(.0,1.47,abs(edge));
    tone*=1.-nearWeight*wet*vec3(.17,.14,.10);
    tone+=vec3(.23,.32,.35)*sunParams.x*nearWeight*foam;
  }
  // Grazing light catches wet ridges along the road, not the full beam.
  if(rain>0.&&lit>0.&&k==4.&&nearWeight>0.){
    float streak=field(p*vec2(4.5,2.4)+normal*3.);
    float glint=smoothstep(.57,.80,streak)*(.55+pool*.45);
    tone+=vec3(.23,.19,.12)*rain*lit*nearWeight*glint;
  }
  float reflection=gloss*gloss*(.045+nearWeight*max(0.,dot(normal,eye.zw))*.30+pool*.10);
  vec3 sky=mix(vec3(.79,.91,1.),vec3(1.,.64,.36),sunParams.y);
  if(sunParams.z>.5&&gloss>.4&&k!=2.){
    float glint=field(p*vec2(.52,1.3)+time*.3);
    reflection+=gloss*gloss*(smoothstep(.53,.73,glint)*.085+lit*.07);
    // Invert the elevation of the visible sky strip about the horizon.
    vec2 delta=world-eye.xy;
    float slope=dot(delta,vec2(-eye.w,eye.z))*gl_FragCoord.w;
    float column=panoramaView.x+slope*panoramaView.y+normal.x*6.;
    float row=clamp(107.-panoramaView.z*gl_FragCoord.w+normal.y*8.,2.,107.);
    vec3 mirrored=textureLod(panoramaMap,vec2(column/1024.,row/120.),0.).rgb;
    float strength=(k==1.?.22*waterOverlay:k==3.?.19:.05+.21*pool)*gloss;
    tone=mix(tone,mirrored*mix(vec3(1.),vec3(.23,.32,.49),night),strength);
  }
  if(k==1.)reflection*=waterOverlay;
  return tone+sky*reflection*(1.-night*.72*(1.-lit));
}
out vec4 color;
void main(){
  vec2 uv=material.xy;
  bool outside=material.w<.5&&(any(lessThan(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.))));
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  vec2 at=outside?borderTile.xy+fract(uv/borderTile.z)*borderTile.z:uv;
  vec4 pixel=material.w>.5?texture(objects,at):textureGrad(ground,at,dx,dy);
  if(pixel.a<.5)discard;
  vec3 surface=pixel.rgb*material.z;
  float k=material.w<.5?floor(textureLod(surfaceMask,at,0.).r*255.+.5):0.;
  float light=0.;
  if((lighting.y<1.||lighting.z>0.)&&k<8.){
    vec3 spill=vec3(0.);
    for(int i=0;i<lightCount;i++){
      vec2 rel=world-lamps[i].xy;
      vec2 dir=lamps[i].zw;
      float d=dot(rel,dir);
      if(d<0.&&d> -7.&&exhaust[i].w>0.){
        float inv=exhaust[i].w;
        float along=1.+d*inv/2.25;
        vec2 lateral=(dot(rel,vec2(-dir.y,dir.x))*inv+vec2(-.65,.65))/1.65;
        vec2 power=max(vec2(0.),1.-along*along-lateral*lateral);
        spill=max(spill,exhaust[i].rgb*dot(power,power)*.78);
      }
      if(d<.3||d>52.)continue;
      float side=abs(dot(rel,vec2(-dir.y,dir.x)));
      float radius=1.35+d*.38;
      if(side>=radius)continue;
      if(enhancedTerrain&&sunParams.z>.5&&hiddenLight(i,rel))continue;
      float beam=(1.-smoothstep(.42*radius,radius,side))*smoothstep(.3,2.,d)*(1.-smoothstep(10.,52.,d));
      light=max(light,beam);
    }
    vec3 ambient=mix(vec3(dot(surface,vec3(.2126,.7152,.0722))),surface,lighting.x);
    ambient=ambient*lighting.y*(1.-night*vec3(.62,.46,.10))+tint;
    surface=mix(ambient,surface,lighting.z*light);
    // One continuous scattering term for the strongest visible beam.
    // Overlapping headlamps share a falloff instead of stacking white bands.
    if(enhancedTerrain&&sunParams.z>.5&&light>0.&&k!=5.&&material.w<.5){
      float scatter=lighting.z*light*(1.-.72*light)*(.045+.19*air.y);
      surface+=vec3(.99,.93,.73)*scatter;
    }
    if(!outside&&material.w<.5&&k<4.5)surface+=night*spill;
  }
  if(enhancedTerrain&&material.w<.5&&k<8.){
    // Side quads already have directional shading. The rolled edge stays
    // attached to the stone while it falls, without changing its silhouette.
    if(material.z<.99){
      float visible=1.-smoothstep(38.,104.,1./gl_FragCoord.w);
      float lip=smoothstep(.83,.91,wallHeight);
      float foot=1.-smoothstep(.0,.48,wallHeight);
      surface*=1.+visible*(.18*lip-.24*foot);
      surface+=visible*lip*.07*sunParams.x*vec3(1.,.96,.81);
    }
    if(k!=5.)surface=finishMaterial(surface,at,k,light*lighting.z,dx,dy);
    if(k==1.||k==2.){
      vec2 cell=floor(material.xy*2048.);
      float variation=field(floor(world*2.5)*.8+climate.x*vec2(1.,-.7))-.5;
      float wave=sin(dot(cell,vec2(.32,.57))+waveTime)+sin(cell.y*.8-waveTime)+variation*.9;
      if(k==1.)surface+=waterOverlay*vec3(wave>1.55?.15:wave< -1.5?-.05:0.);
      else surface+=vec3(.16,.06,0.)*(1.+wave*.35);
    }
    for(int i=0;i<glowCount;i++){
      vec2 delta=(world-glows[i].xy)/glows[i].z;
      float power=max(0.,1.-dot(delta,delta));
      if(sunParams.z>.5&&power>0.&&hiddenLight(lightCount+i,world-glows[i].xy))continue;
      vec3 tint=glows[i].w>1.5?vec3(.22,.76,1.):glows[i].w>.5?vec3(1.,.37,.13):vec3(1.,.76,.13);
      if(sunParams.z>.5&&glows[i].w==0.)tint=.66+.34*cos(floor(climate.x*7.)*1.57+vec3(0.,2.,4.));
      surface+=tint*power*power*.45;
    }
  }
  if(enhancedTerrain&&sunParams.z>.5&&k<8.)surface=environment(surface,pixel.rgb,material.w>.5?5.:k,at,outside);
  // Sample flat sprites in track space, before depth testing the walls.
  if(flatCount>0&&!outside&&material.w<.5&&wallHeight==0.&&k!=5.){
    for(int i=0;i<flatCount;i++){
      vec2 texel=(world-flats[i].xy)*${flatDensity}.+${flatSize/2}.;
      if(any(lessThan(texel,vec2(0.)))||any(greaterThanEqual(texel,vec2(${flatSize}.))))continue;
      vec4 ink=texelFetch(flatAtlas,ivec2(flats[i].zw+floor(texel)),0);
      surface=mix(surface,ink.rgb,ink.a);
    }
  }
  // Match the native surface right across the seam even at grazing angles.
  vec2 beyond=max(-uv,uv-1.);
  float fade=outside?smoothstep(0.,12.*borderTile.z,max(beyond.x,beyond.y))*smoothstep(65.,415.,1./gl_FragCoord.w):0.;
  color=vec4(surface,1.)*(1.-fade);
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
  const lightCount=gl.getUniformLocation(program,'lightCount'),exhaust=gl.getUniformLocation(program,'exhaust[0]')
  const loc=name=>gl.getUniformLocation(program,name)
  const flatCount=loc('flatCount'),flats=loc('flats[0]')
  let flatTexture
  const lighting=loc('lighting'),tint=loc('tint')
  const borderTile=loc('borderTile')
  const enhanced=loc('enhancedTerrain'),wave=loc('waveTime'),glows=loc('glows[0]'),glowCount=loc('glowCount')
  const grade=loc('grade'),climate=loc('climate'),sunParams=loc('sunParams')
  const panoramaView=loc('panoramaView')
  gl.activeTexture(gl.TEXTURE5)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  gl.uniform1i(loc('panoramaMap'),5)
  const canopy=loc('canopy')
  const air=loc('air'),fogColor=loc('fogColor'),markTime=loc('markTime')
  let lastAtlas
  for(const slot of [6,7]){
    gl.activeTexture(gl.TEXTURE0+slot)
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
    gl.uniform1i(loc(slot===6?'tracksMap':'lightDepthMap'),slot)
  }
  let lastDetails,lastSky
  for(const slot of [3,4]){
    gl.activeTexture(gl.TEXTURE0+slot)
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,slot===3?gl.NEAREST:gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,slot===3?gl.NEAREST_MIPMAP_NEAREST:gl.LINEAR)
    gl.uniform1i(loc(slot===3?'details':'pattern'),slot)
    if(slot===4)gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,128,128,0,gl.RED,gl.UNSIGNED_BYTE,noise)
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  }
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
  // Allow recovery. A restored context has lost all programs, buffers and textures.
  canvas.addEventListener('webglcontextlost',event=>event.preventDefault())
  canvas.addEventListener('webglcontextrestored',()=>surfaces.delete(el))
  const drop=gl.getUniformLocation(program,'drop')
  let last,texture,mesh,count,falling
  const draw=(ctx,road,cam,pixels,sheet,dirty)=>{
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
    if(last===road&&dirty.length){
      const mask=terrainMask(road),width=Math.sqrt(mask.length)
      gl.activeTexture(gl.TEXTURE2)
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,width,width,gl.RED,gl.UNSIGNED_BYTE,mask)
      gl.activeTexture(gl.TEXTURE0)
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
    gl.uniform1i(flatCount,cam.flats?.length/4||0)
    if(cam.flats?.length){
      if(!flatTexture){
        flatTexture=gl.createTexture()
        gl.activeTexture(gl.TEXTURE8)
        gl.bindTexture(gl.TEXTURE_2D,flatTexture)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,atlasWidth,atlasHeight,0,gl.RGBA,gl.UNSIGNED_BYTE,hornAtlas())
        gl.uniform1i(loc('flatAtlas'),8)
        gl.activeTexture(gl.TEXTURE0)
      }
      gl.uniform4fv(flats,cam.flats)
    }
    gl.uniform4f(lens,2*cam.fx/cam.w,2*cam.f/cam.h,1-2*cam.vanish/cam.h,cam.height)
    gl.uniform1f(night,cam.night||0)
    gl.uniform4f(borderTile,cam.edgeX/2048,cam.edgeY/2048,cam.edgeSize/2048,0)
    const a=cam.ambient||neutral
    gl.uniform3f(lighting,a.saturation,a.gain,a.beams??cam.night??0)
    gl.uniform3f(tint,a.r/255,a.g/255,a.b/255)
    gl.uniform1i(lightCount,cam.lamps.length/4)
    if(a.beams||cam.night){
      if(cam.lamps.length){
        gl.uniform4fv(lamps,cam.lamps)
        gl.uniform4fv(exhaust,cam.exhaust)
      }
    }
    gl.uniform1i(enhanced,cam.deluxe?1:0)
    if(cam.deluxe){
      if(lastDetails!==cam.details){
        gl.activeTexture(gl.TEXTURE3)
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1024,1024,0,gl.RGBA,gl.UNSIGNED_BYTE,cam.details)
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.activeTexture(gl.TEXTURE0)
        lastDetails=cam.details
      }
      if(cam.sky){
        if(cam.sky!==lastSky){
          gl.activeTexture(gl.TEXTURE5)
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cam.sky)
          gl.activeTexture(gl.TEXTURE0)
          lastSky=cam.sky
        }
        gl.uniform3f(panoramaView,cam.skyCenter,cam.gba?cam.fx*546/cam.f:1024/(2*Math.PI),cam.height*546)
      }
      const l=cam.light
      if(l.ultra){
        const {atlas,occlusion}=cam
        gl.activeTexture(gl.TEXTURE6)
        if(lastAtlas!==atlas||atlas.dirty.has(-1)){
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1024,1024,0,gl.RGBA,gl.UNSIGNED_BYTE,atlas.pixels)
          lastAtlas=atlas
        }else if(atlas.dirty.size){
          gl.pixelStorei(gl.UNPACK_ROW_LENGTH,1024)
          for(const page of atlas.dirty){
            const x=(page&15)*64,y=(page>>4)*64
            gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,64,64,gl.RGBA,gl.UNSIGNED_BYTE,atlas.pixels,(y*1024+x)*4)
          }
          gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0)
        }
        atlas.dirty.clear()
        gl.activeTexture(gl.TEXTURE7)
        gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,128,20,0,gl.RED,gl.UNSIGNED_BYTE,occlusion)
        gl.activeTexture(gl.TEXTURE0)
        gl.uniform4f(air,cam.snow,cam.fog,+(l.style.type==='beach'),+cam.space)
        gl.uniform1f(canopy,+cam.canopy)
        gl.uniform3fv(fogColor,cam.fogColor)
        gl.uniform1f(markTime,atlas.clock)
      }
      gl.uniform3fv(grade,l.style.gain)
      gl.uniform4f(climate,l.time,l.rain,l.pools,l.clouds)
      gl.uniform4f(sunParams,l.sun,l.dusk,+l.ultra,+(l.style.type==='beach'))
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
  }
  return {gl,draw}
}
export function fallDistance(block,tick){
  const age=block.start==null?(block.stage-1)*8:Math.max(0,tick-block.start)
  return .028*age*age
}
// Select once per frame before preparing the floor and its dynamic layers.
export function terrainRenderer(el){
  if(!surfaces.has(el))surfaces.set(el,renderer(el))
  const surface=surfaces.get(el)
  return surface&&!surface.gl.isContextLost()?surface.draw:null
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
