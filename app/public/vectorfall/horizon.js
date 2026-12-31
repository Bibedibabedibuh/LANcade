import * as T from '../triggerfriends/three.module.min.js'
import {paint,panorama} from './art.js'

// Fixed angular coverage, independent of track pools, fork selection and rebasing.
// Downsample the actual panoramas to three filtered reflection bands. The
// mirrored wrap has no azimuth seam. No scene capture or PMREM regeneration.
function reflections(maps){
  const strip=paint(c=>{
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high'
    for(let i=0;i<3;i++){
      const y=64*i
      c.drawImage(maps[i].image,0,y,128,64)
      const glow=c.createLinearGradient(0,y+12,0,y+51)
      glow.addColorStop(0,'#00000000')
      glow.addColorStop(.4,['#77dbff88','#ff8620ac','#9553ff8c'][i])
      glow.addColorStop(.53,['#b6faff97','#ffdb759e','#ff445b8f'][i])
      glow.addColorStop(1,'#000010b0')
      c.fillStyle=glow;c.fillRect(0,y,128,64)
    }
  },128,192)
  strip.wrapS=T.MirroredRepeatWrapping
  strip.magFilter=T.LinearFilter;strip.minFilter=T.LinearFilter
  strip.generateMipmaps=false
  return strip
}
export function horizon(world,palettes,mobile=false){
  const maps=palettes.map((_,i)=>panorama(i)),colors=palettes.map(p=>new T.Color(p[0]))
  const env=reflections(maps)
  const old={value:maps[0]},weight={value:1}
  const material=new T.MeshBasicMaterial({map:maps[0],fog:false,depthWrite:false})
  const steady=mobile?material.clone():null
  material.onBeforeCompile=shader=>{
    shader.uniforms.oldSky=old
    shader.uniforms.daylight=weight
    shader.fragmentShader='uniform sampler2D oldSky; uniform float daylight;\n'+
      shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        if(daylight < 1.0) diffuseColor.rgb=mix(texture2D(oldSky,vMapUv).rgb,diffuseColor.rgb,daylight);`)
  }
  const geo=new T.PlaneGeometry(2,1180,24),pos=geo.attributes.position
  for(let i=0;i<pos.count;i++){
    const angle=pos.getX(i)*1.76
    pos.setXYZ(i,650*Math.sin(angle),pos.getY(i),-650*Math.cos(angle))
  }
  const sky=new T.Mesh(geo,material)
  // Let opaque geometry reject covered sky samples before either sky map is read.
  sky.renderOrder=10000;sky.frustumCulled=false;world.add(sky)
  return {env,sky,transition:material,steady,maps,
    update(a,b,t,x,y,c){
      weight.value=a===b?1:T.MathUtils.smoothstep(t,0,1)
      old.value=maps[a];material.map=maps[b]
      sky.material=steady&&weight.value===1?steady:material
      sky.material.map=maps[b]
      sky.position.set(-x*.42,-12-y*.34,0)
      world.background.copy(colors[a]).lerp(colors[b],weight.value)
      if(c)material.color.setRGB(c.r,c.g,c.b)
      else material.color.setRGB(1,1,1)
      if(steady)steady.color.copy(material.color)
      world.background.multiply(material.color)
      world.fog.color.copy(world.background)
      return weight.value
    },
    close(){env.dispose();steady?.dispose();material.dispose();for(const map of maps)map.dispose()}
  }
}
