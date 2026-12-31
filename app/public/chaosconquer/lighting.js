import * as T from '../triggerfriends/three.module.min.js'

// One camera-local light field, shared by every draw call. Its red channel
// holds stationary lamps, green headlights. Costs do not scale per pixel
// with the number of sources on a twelve-player map.
function sheet(size){
 const c=document.createElement('canvas')
 c.width=c.height=size
 return c.getContext('2d')
}
function halo(stops){
 const ctx=sheet(128),gradient=ctx.createRadialGradient(64,64,0,64,64,64)
 for(const [t,color] of stops)gradient.addColorStop(t,color)
 ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128)
 return ctx.canvas
}
function cone(){
 const ctx=sheet(128)
 // Precompute a feathered, widening beam with a hot spot ahead of the lamp.
 const data=ctx.createImageData(128,128)
 for(let j=0;j<128;j++)for(let i=0;i<128;i++){
  const t=i/127,y=(j-63.5)/64
  const spread=.085+.93*t
  const d=y/spread
  const a=Math.exp(-d*d*3)*Math.min(1,t*12)*(1-t*t)**2
  const k=4*(j*128+i)
  data.data[k+1]=255;data.data[k+3]=Math.round(255*a)
 }
 ctx.putImageData(data,0,0)
 return ctx.canvas
}

export function lighting(world,lights,limit,seats){
 const ctx=sheet(512),map=new T.CanvasTexture(ctx.canvas)
 map.generateMipmaps=false;map.minFilter=T.LinearFilter;map.flipY=false
 const pool=halo([[0,'#ff0000'],[.32,'#ff000098'],[.7,'#ff000023'],[1,'#ff000000']])
 const beam=cone()
 const spark=new T.CanvasTexture(halo([[0,'#fff'],[.09,'#ffffee'],[.18,'#fff7bdaa'],[.44,'#ffd59543'],[1,'#ffae4d00']]))
 const bulbs=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
  map:spark,transparent:true,blending:T.AdditiveBlending,depthWrite:false,forceSinglePass:true
 }),lights.length+seats*(limit*3+6)+3)
 bulbs.frustumCulled=false;bulbs.renderOrder=3;bulbs.instanceMatrix.setUsage(T.DynamicDrawUsage)
 world.add(bulbs)
 const point=new T.Vector3(),size=new T.Vector3(),matrix=new T.Matrix4(),color=new T.Color()
 const rect=new T.Vector3(),night={value:0},power={value:0}
 const uniforms={ccNight:night,ccPower:power,ccPatch:{value:rect},ccLight:{value:map}}
 const header=`
 uniform float ccNight,ccPower;
 uniform vec3 ccPatch;
 uniform sampler2D ccLight;
 vec2 localLight(vec2 xz){
  vec2 uv=(xz-ccPatch.xy)*ccPatch.z+.5;
  return texture2D(ccLight,uv).rg*ccPower;
 }`
 // Work in display space so that the mobile layer receives half of the
 // visible dusk-to-night colour change even on dark team paints.
 const materials=new Set()
 function shade(material,mobile=false){
  if(materials.has(material))return
  materials.add(material)
  const previous=material.onBeforeCompile
  const key=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>key+'-harbor-'+mobile
  material.onBeforeCompile=(shader,renderer)=>{
   previous.call(material,shader,renderer)
   Object.assign(shader.uniforms,uniforms)
   shader.vertexShader='varying vec3 ccPos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    ccPos=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz+cameraPosition;`)
   shader.fragmentShader=header+'\nvarying vec3 ccPos;\n'+shader.fragmentShader.replace('#include <colorspace_fragment>',`
    #include <colorspace_fragment>
    if(ccPower>0. || ccNight>0.){
     vec3 day=gl_FragColor.rgb;
     float luma=dot(day,vec3(.25,.62,.13));
     vec3 blue=day*vec3(.135,.245,.47)+luma*vec3(.07,.18,.36)+vec3(.008,.025,.095);
     vec2 light=localLight(ccPos.xz);
     light*=1.-smoothstep(1.2,9.,max(0.,ccPos.y));
     vec3 lit=mix(day,blue,ccNight*${mobile?'0.5':'1.0'});
     vec3 lamp=light.x*vec3(1.,.62,.24)+light.y*vec3(.94,.88,.59);
     gl_FragColor.rgb=lit+(day*.78+.23)*lamp*${mobile?'0.33':'0.91'};
    }`)
  }
 }
 function terrain(group){
  group.traverse(o=>{
   if(o.material?.isMeshStandardMaterial)shade(o.material)
   if(o.material?.uniforms?.shore){
    Object.assign(o.material.uniforms,uniforms)
    o.material.defines.HARBOR_LIGHTS=1
    o.material.fragmentShader=header+o.material.fragmentShader
   }
  })
 }
 let span,camera
 function visible(x,z,r){
  return Math.abs(x-rect.x)<span*.5+r&&Math.abs(z-rect.y)<span*.5+r
 }
 function bulb(x,y,z,r,white=false){
  if(bulbs.count>=bulbs.instanceMatrix.count)return
  const i=bulbs.count++
  matrix.compose(point.set(x,y,z),camera.quaternion,size.setScalar(r))
  bulbs.setMatrixAt(i,matrix)
  bulbs.setColorAt(i,color.set(white?0xfffbe6:0xffce73).multiplyScalar(1.55))
 }
 function lamp(x,y,z,r,strength,diameter){
  if(!visible(x,z,r))return
  ctx.globalAlpha=strength
  ctx.drawImage(pool,x-r,z-r,r*2,r*2)
  bulb(x,y,z,diameter)
 }
 function begin(cam,view,pitch,env,sites,jobs){
  camera=view
  night.value=env.night
  power.value=Math.min(1,env.night+.65*env.twilight)
  bulbs.count=0;bulbs.visible=power.value>0
  if(!bulbs.visible)return
  bulbs.material.opacity=power.value
  span=Math.hypot(view.right-view.left,(view.top-view.bottom)/Math.sin(pitch))+64
  rect.set(cam.x,cam.y,1/span)
  const k=ctx.canvas.width/span
  // Keep the field opaque so the GPU receives the feathered falloff
  // in the colour channels even where only one lamp contributes.
  ctx.resetTransform();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'
  ctx.fillStyle='#000';ctx.fillRect(0,0,map.image.width,map.image.height)
  ctx.setTransform(k,0,0,k,map.image.width/2-cam.x*k,map.image.height/2-cam.y*k)
  ctx.globalCompositeOperation='lighter'
  for(const [x,y,z,r,windowLight] of lights){
   lamp(x,y,z,windowLight?6:5.7*r,windowLight?.61:.91,r*3.1)
  }
  for(const a of sites){
   if(!a.hp||a.kind==='crane')continue
   const dir=Math.atan2(-a.dx,-a.offset),c=Math.cos(dir),s=Math.sin(dir)
   for(const d of [-1,1]){
    lamp(a.x+a.dx+d*1.85*c+3.3*s,3,a.y+a.offset+3.3*c-d*1.85*s,8,.75,3.8)
   }
   if(a.kind==='mill'&&jobs[a.id].running)lamp(a.x,1,a.y+a.offset+3.2,10,.87,5)
  }
 }
 function headlight(pose,front,height,side,range){
  point.set(front,height,side).applyMatrix4(pose)
  const {x,y,z}=point
  if(!visible(x,z,range))return
  const infantry=side===0
  bulb(x,y,z,infantry?1.55:2.55,true)
  ctx.save()
  ctx.translate(x,z)
  ctx.rotate(Math.atan2(pose.elements[2],pose.elements[0])+side*.035)
  ctx.globalAlpha=infantry?.48:.76
  ctx.drawImage(beam,0,-range*.55,range,range*1.1)
  ctx.restore()
 }
 function end(){
  if(!bulbs.visible)return
  map.needsUpdate=true
  bulbs.instanceMatrix.needsUpdate=true
  if(bulbs.instanceColor)bulbs.instanceColor.needsUpdate=true
 }
 return {terrain,shade,begin,headlight,end,close(){bulbs.dispose();map.dispose()}}
}
