import * as T from '../triggerfriends/three.module.min.js'
import {clamp,action,lateral} from './rules.js'

// Store positions in track metres, not projected screen or world depth.
// Only deck triangles are receivers. Cuts, parapets, signs, vehicles and
// technical markings keep their original materials, even at a fork.
export function receivers(strips){
  const floor=new T.BufferAttribute(new Float32Array(strips.max*16),4)
  const cast=new T.BufferAttribute(new Float32Array(strips.max*16),4)
  strips.mesh.geometry.setAttribute('vfFloor',floor)
  strips.mesh.geometry.setAttribute('vfCast',cast)
  return function mark(z,left,right,farRight,farLeft,edge,mid,style,gate,lane){
    const first=(strips.count-1)*4
    if(!edge){
      floor.array.fill(0,first*4,first*4+16)
      cast.array.fill(0,first*4,first*4+16)
      return
    }
    floor.setXYZW(first,left,z-4,left-mid,edge)
    floor.setXYZW(first+1,right,z-4,right-mid,edge)
    floor.setXYZW(first+2,farRight,z+4,farRight-mid,edge)
    floor.setXYZW(first+3,farLeft,z+4,farLeft-mid,edge)
    // Only the occupied lane receives a block shadow. Skip laterally moving
    // cargo to avoid suggesting that the neighbouring lane is closed.
    let center=0,depth=0
    if(gate&&gate.k!==5&&(!lateral(gate.k)||gate.closed.includes(lane))){
      const overhead=action(gate.k)==='C'
      center=gate.d-(overhead?1.32:lateral(gate.k)?.86:.4)
      depth=overhead?1.29:lateral(gate.k)?1.61:.66
    }
    for(let i=first;i<first+4;i++)cast.setXYZW(i,z,style,center,depth)
  }
}

// One uniform update for the followed pilot. Neither ghost count nor the
// number of obstacles changes the number of draws, samplers or passes.
export function groundShadows(material){
  const ion=new T.Vector4()
  const fork=new T.Vector4(),contact=new T.Vector4(),shape=new T.Vector4(),glint=new T.Color()
  const tints=[0x6797ae,0xda7435,0x8977cc,0x7d9abb].map(c=>new T.Color(c).multiplyScalar(.23))
  material.onBeforeCompile=shader=>{
    shader.uniforms.vfIon={value:ion}
    shader.uniforms.vfFork={value:fork}
    shader.uniforms.vfContact={value:contact}
    shader.uniforms.vfShape={value:shape}
    shader.uniforms.vfGlint={value:glint}
    const varyings='varying vec4 roadCoord; varying vec4 caster;\n'
    shader.vertexShader=varyings+'uniform vec4 vfFork; attribute vec4 vfFloor; attribute vec4 vfCast;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
        roadCoord=vfFloor; caster=vfCast;
        // The stage only translates. Turn the silhouette about its vertical
        // axis without tilting towers when the camera rolls or pitches.
        if (vfFloor.w < 0.0) {
          vec2 view = cameraPosition.xz - modelMatrix[3].xz - position.xz;
          transformed.xz += normalize(vec2(view.y,-view.x)) * vfFloor.x;
        }`)
    // The branch centre is already encoded in the deck receiver. Never
    // dim a hazard, an item or a ghost. Sweep the light in vertex space.
    shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      if(vfFork.x!=0. && vfFloor.w>0.){
        float offset=vfFloor.x-vfFloor.z;
        if(offset*vfFork.x<-.1)vColor.rgb*=.69;
        float reach=max(0.,1.-abs(vfFloor.y-vfFork.y)*.083);
        float lane=max(0.,1.-abs(vfFloor.x-(offset+vfFork.x*2.6))*.235);
        vec3 hue=vfFork.x<0.?vec3(.04,.77,1.):vec3(1.,.34,.04);
        vColor.rgb+=hue*vfFork.z*reach*lane;
        if(offset*vfFork.x>1.)vColor.rgb+=hue*vfFork.w*(.5+.5*cos(vfFloor.y*.26-vfFork.w*4.));
      }`)
    shader.fragmentShader=varyings+'uniform vec4 vfIon; uniform vec4 vfContact; uniform vec4 vfShape; uniform vec3 vfGlint;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        if (roadCoord.w > 0.0) {
          vec2 p = roadCoord.xy - vfContact.xy;
          float edge = roadCoord.w + roadCoord.z;
          float z = roadCoord.y - caster.x;
          float blur = clamp(fwidth(z) * 0.8, 0.12, 1.8);
          // Long grazing reflections from the two fixed luminaire rows.
          // Reuse the deck grain as roughness. The lobe fades before the
          // warning zone and needs neither a reflection camera nor a sampler.
          if (vfShape.z > 0.5 && p.y < 53.0) {
            float across = roadCoord.w - abs(roadCoord.z);
            float pool = 1.0 - smoothstep(0.0,1.62,abs(across-1.48));
            float falloff = 1.0 - smoothstep(6.0,53.0,p.y);
            float sheen = clamp(diffuseColor.g*4.5-0.18,0.0,0.68);
            diffuseColor.rgb += vfGlint * (pool * pool * falloff * sheen);
          }
          // The high left parapet, periodic uprights and the angled shadow of a crossbeam.
          float occlusion = 0.34 * (1.0 - smoothstep(0.58, 1.52, edge));
          occlusion += 0.16 * (1.0 - smoothstep(0.45, 1.05, roadCoord.w-roadCoord.z));
          float base = roadCoord.w-abs(roadCoord.z);
          float seam = 1.-smoothstep(.04,.68,base);
          occlusion+=seam*.18;
          if (caster.y > 0.0 && vfShape.z > 0.5) {
            float line = z + roadCoord.z * 0.115;
            float radius = caster.y > 2.5 ? 1.32 : 0.34;
            float reach = caster.y > 1.5 ? 1.0 : 1.0-smoothstep(1.0,5.4,edge);
            float stripe = 1.0-smoothstep(radius-blur, radius+blur, abs(line+0.54));
            float wash=1.-smoothstep(radius*.54,radius+1.58,abs(line+.54));
            occlusion=max(occlusion,reach*(stripe*.31+wash*.19));
            float support=1.-smoothstep(.1,2.1,abs(z));
            occlusion+=support*(1.-smoothstep(.3,2.3,base))*.17;
          }
          if (caster.w > 0.0) {
            float gap = abs(roadCoord.y-caster.z+0.07*roadCoord.z);
            float core=1.-smoothstep(caster.w-blur,caster.w+blur,gap);
            float penumbra=1.-smoothstep(caster.w*.43,caster.w+.86,gap);
            occlusion=max(occlusion,.40*core+.21*penumbra);
          }
          // A tapered hull core inside a softer wash. With height the core
          // shrinks and the edge diffuses. Compression reverses that effect.
          if (abs(p.y)<4.0 && abs(p.x)<3.0) {
            p.x += p.y*vfShape.y;
            float width = vfShape.x - 0.23*max(0.0,p.y+0.45);
            float penumbra = vfContact.z;
            float tip = abs(p.y+0.12) - 1.96;
            float side = abs(p.x)-width;
            float body = max(max(tip,side),0.72*(tip+side)+0.21);
            float core = 1.0-smoothstep(-penumbra,penumbra,body);
            float halo = 1.0-smoothstep(-0.25,0.58+penumbra,body);
            vec2 pods=vec2(abs(p.x)-.87,p.y+.88)*vec2(2.4,.93);
            float motors=1.-smoothstep(.12,1.26+penumbra,dot(pods,pods));
            float contactShade=vfContact.w*(.61*core+.30*halo+.09*motors);
            occlusion += contactShade * (1.0-occlusion);
          }
          diffuseColor.rgb *= 1.0 - vec3(1.0,0.98,0.89)*occlusion;
          // Clip the magnetic footprint to real deck fragments, including
          // when just one end of the ellipse has crossed the landing lip.
          if(vfIon.w>0. && abs(p.x)<5.5 && abs(p.y)<6.5){
            float r=length(p*vec2(1.,.79));
            float ring=abs(r-vfIon.x);
            float footprint=1.-smoothstep(.62,1.24,r/(1.36+vfContact.z));
            diffuseColor.rgb*=1.-vfIon.z*footprint;
            float line=1.-smoothstep(.035,.145,ring);
            float aura=1.-smoothstep(.035,.64,ring);
            diffuseColor.rgb+=vec3(.29,.91,1.)*vfIon.y*(line+.24*aura)
              +vec3(.036,.37,.59)*vfIon.w*footprint*(1.-vfIon.z);
          }
          if(vfContact.w>.05 && p.y<-.9 && p.y> -5.8 && abs(p.x)<2.5){
            float boost=clamp(vfShape.w,0.,1.),brake=max(0.,-vfShape.w);
            vec3 tint=mix(vec3(1.,.136,.012),vfShape.w>1.5?vec3(.085,.51,1.):vec3(.018,1.,.4),boost);
            tint=mix(tint,vec3(1.,.006,.014),brake);
            vec2 uv=vec2((abs(p.x)-.38)*1.13,(p.y+2.63+.36*boost)*(.84-.15*boost+.4*brake));
            float heat=exp2(-2.2*dot(uv,uv))*vfContact.w*max(0.,1.-vfContact.z);
            diffuseColor.rgb+=tint*heat*(.23+.32*boost+.15*brake);
          }
        }`)
  }
  return (pos,d,lift,turn,crash,compact,tunnel,sector=0,drive=0,route=0,wave=0,gain=0,light=0,fx)=>{
    if(fx)ion.set(fx.radius,fx.pulse,.56*fx.shadow,.49*fx.pulse+.16*fx.pre+.018*fx.shadow)
    else ion.set(0,0,0,0)
    fork.set(route,wave,gain,light)
    glint.copy(tints[tunnel?3:sector])
    const h=clamp((lift-.46)/3.4,0,1)
    const sun=tunnel?.22:1
    contact.set(pos+sun*(.08+.68*h),d-sun*(.16+.63*h),.13+h*.94,
      (.94-.51*h)*clamp(1-crash*1.6,0,1))
    shape.set(1.37-h*.4,compact?0:turn*.09,compact?0:1,drive)
  }
}
