import * as T from '../triggerfriends/three.module.min.js'
import {mix} from './rules.js'
import {paint,panorama} from './art.js'

// Fixed angular coverage, independent of track pools, fork selection and rebasing.
// Downsample the actual panoramas to filtered reflection bands. The
// mirrored wrap has no azimuth seam. No scene capture or PMREM regeneration.
function reflections(maps){
  const strip=paint(c=>{
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high'
    for(let i=0;i<maps.length;i++){
      const y=64*i
      c.drawImage(maps[i].image,0,y,128,64)
      const glow=c.createLinearGradient(0,y+12,0,y+51)
      glow.addColorStop(0,'#00000000')
      glow.addColorStop(.4,['#77dbff88','#ff8620ac','#9553ff8c','#59edffbc','#25cce2a8','#ffca7b91','#7364ff97','#90d39098'][i])
      glow.addColorStop(.53,['#b6faff97','#ffdb759e','#ff445b8f','#ffd69aa1','#63faff98','#ff834ead','#70afffb1','#ffeaa19d'][i])
      glow.addColorStop(1,'#000010b0')
      c.fillStyle=glow;c.fillRect(0,y,128,64)
    }
  },128,maps.length*64)
  strip.wrapS=T.MirroredRepeatWrapping
  strip.magFilter=T.LinearFilter;strip.minFilter=T.LinearFilter
  strip.generateMipmaps=false
  return strip
}
// A second, much nearer silhouette moves at a different angular rate.
// The narrow strip is read only below the upper skyline, in the sky pass.
function ridges(){
  const map=paint(c=>{
    for(const i of [3,4,5,7]){
      const top=(i-3)*128,seed=i*222
      c.save();c.translate(0,top);c.beginPath();c.rect(0,0,1024,128);c.clip()
      const col=['#4b92b5','#044768','#ae5036','','#244f42'][i-3]
      for(let j=0;j<2;j++){
        c.globalAlpha=j?.86:.54
        c.fillStyle=col
        for(let x=0;x<1024;x++){
          const a=Math.sin(x*.024+i)+Math.cos(x*.078+j*1.6)*.32
          const v=mix(seed,Math.floor(x/36))%17,n=mix(seed,x)%8
          const y=69+19*j+(i===5?Math.min(20,v*1.8)+Math.sin(x*.02)*9:15*a)+(i===7?n:n*.16)
          c.fillRect(x,y,1,128-y)
          if(i===7&&x%3===0){c.beginPath();c.arc(x,y,n+2,0,Math.PI*2);c.fill()}
          if(i===3){c.fillStyle='#badff1';c.fillRect(x,y,1,1+n*.31);c.fillStyle=col}
        }
      }
      c.restore()
    }
  },1024,640)
  map.wrapS=T.MirroredRepeatWrapping
  map.magFilter=map.minFilter=T.LinearFilter;map.generateMipmaps=false
  return map
}
// Both the horizon and the static surfaces use the same linear sand tint.
// Cross-fade it at sector boundaries, independent of the optional dust event.
export function sandWeight(a,b,t,c){
  const solar=(a===5?1-t:0)+(b===5?t:0)
  return solar*(c?.kind==='dust'?1+.23*c.power:1)
}
export function horizon(world,palettes,mobile=false){
  const sand={value:new T.Vector4()}
  const dune=new T.Color('#d7af80')
  sand.value.set(dune.r,dune.g,dune.b,0)
  const maps=palettes.map((_,i)=>panorama(i)),colors=palettes.map(p=>new T.Color(p[0]))
  const env=reflections(maps)
  const field={value:null}
  const ridge=ridges(),phase={value:new T.Vector4()}
  let closed=false
  // Decode local matte paintings in the garage. Keep the procedural sky
  // active if any individual asset is absent, e.g. in offline tools.
  const ready=Promise.all(maps.slice(3).map(async (map,k)=>{
    const image=new Image()
    image.src=new URL('./vista-'+(k+3)+'.webp',import.meta.url).href
    try{await image.decode()}catch{return false}
    if(closed)return false
    const c=map.image.getContext('2d'),y=[35,46,39,13,48][k],h=[324,296,282,312,300][k]
    const w=map.image.width
    c.drawImage(image,0,0,image.width,1,0,0,w,y)
    c.drawImage(image,0,y,w,h)
    c.drawImage(image,0,image.height-1,image.width,1,0,y+h,w,512-y-h)
    map.needsUpdate=true
    return true
  })).then(ok=>{
    if(!closed){
      const updated=reflections(maps)
      env.image=updated.image;env.needsUpdate=true;updated.dispose()
    }
    return ok.every(Boolean)
  })
  const old={value:maps[0]},weight={value:1}
  const material=new T.MeshBasicMaterial({map:maps[0],fog:false,depthWrite:false})
  const steady=mobile?material.clone():null
  for(const mat of steady?[material,steady]:[material])mat.onBeforeCompile=shader=>{
    shader.uniforms.vfSand=sand
    shader.uniforms.vfField=field
    shader.uniforms.vfRidges={value:ridge}
    shader.uniforms.vfPhase=phase
    const dissolve=mat===material
    shader.uniforms.oldSky=old
    shader.uniforms.daylight=weight
    shader.fragmentShader='uniform sampler2D oldSky,vfRidges,vfField; uniform vec4 vfPhase,vfSand;uniform float daylight;\n'+
      shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 uv=vMapUv;
        float id=vfPhase.x;
        float tick=vfPhase.y;
        if(id==3.)uv.x+=.014*smoothstep(.57,.84,uv.y)*sin(uv.y*13.+tick*.005);
        vec3 caustic=vec3(0.);
        if(id==4.){
          // Refract the water layer only. Do not bend the track, cockpit or HUD.
          vec2 pos=uv*vec2(2.8,1.6)+vec2(vfPhase.z,tick*.00031);
          vec4 flow=texture2D(vfField,pos);
          vec4 wave=texture2D(vfField,pos.yx*1.56+(flow.rg-.5)*.12-tick*.00046);
          uv+=(flow.rg+wave.gr-1.)*vec2(.008,.015);
          float surface=smoothstep(.42,.78,uv.y);
          caustic=vec3(.035,.39,.45)*(flow.b*wave.r+wave.b*flow.g)*(.08+.65*surface);
        }
        if(id==5.)uv.x+=.0012*(1.-smoothstep(.0,.11,abs(uv.y-.57)))*sin(uv.y*349.+tick*.092);
        vec3 pixel=texture2D(map,uv).rgb+caustic;
        if(id>=3.&&id!=6.&&uv.y<.68){
          float v=clamp((uv.y-.375)*3.25,.014,.99);
          vec4 layer=texture2D(vfRidges,vec2(uv.x+vfPhase.z,(7.-id+v)*.2));
          pixel=mix(pixel,layer.rgb,layer.a*.69*(1.-smoothstep(.53,.68,uv.y)));
        }
        ${dissolve?'if(daylight < 1.) pixel=mix(texture2D(oldSky,vMapUv).rgb,pixel,daylight);':''}
        if(vfSand.w>.001){
          float low=1.-smoothstep(.495,.714,uv.y);
          float drift=texture2D(vfField,vec2(uv.x*1.65+vfPhase.z+tick*.00018,uv.y*4.6)).r;
          float veil=low*(.42+.26*drift)*vfSand.w;
          pixel=mix(pixel,vfSand.rgb,veil*(1.-.56*smoothstep(.55,1.,pixel.g)));
        }
        diffuseColor.rgb*=pixel;`)
  }
  const geo=new T.PlaneGeometry(2,1180,24),pos=geo.attributes.position
  for(let i=0;i<pos.count;i++){
    const angle=pos.getX(i)*1.76
    pos.setXYZ(i,650*Math.sin(angle),pos.getY(i),-650*Math.cos(angle))
  }
  const sky=new T.Mesh(geo,material)
  // Let opaque geometry reject covered sky samples before either sky map is read.
  sky.renderOrder=10000;sky.frustumCulled=false;world.add(sky)
  return {ready,sand,field,env,sky,transition:material,steady,maps,
    update(a,b,t,x,y,c,clock=0,d=0){
      phase.value.set(b,clock,x*.00097+.011*Math.sin(d/304),0)
      weight.value=a===b?1:T.MathUtils.smoothstep(t,0,1)
      old.value=maps[a];material.map=maps[b]
      sky.material=steady&&weight.value===1?steady:material
      sky.material.map=maps[b]
      sky.position.set(-x*.42,-12-y*.34,0)
      world.background.copy(colors[a]).lerp(colors[b],weight.value)
      if(c)material.color.setRGB(c.r,c.g,c.b)
      else material.color.setRGB(1,1,1)
      if(steady)steady.color.copy(material.color)
      sand.value.w=sandWeight(a,b,weight.value,c)
      world.background.lerp(dune,Math.min(1,sand.value.w))
      world.background.multiply(material.color)
      world.fog.color.copy(world.background)
      return weight.value
    },
    close(){closed=true;ridge.dispose();env.dispose();steady?.dispose();material.dispose();for(const map of maps)map.dispose()}
  }
}
