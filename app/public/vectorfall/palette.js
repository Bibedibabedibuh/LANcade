import * as T from '../triggerfriends/three.module.min.js'

import {daylight,outsideGLSL} from './daylight.js'

// Linear shadow, midtone and highlight multipliers. The fog and the
// physical lights follow the very same interval as the panorama dissolve.
const grades=[
  [[.64,.78,1.08],[.79,.98,1.10],[.92,1.12,1.16],0x64dfff],
  [[.90,.57,.60],[1.13,.82,.68],[1.23,1.04,.78],0xff982f],
  [[.64,.52,1.04],[.82,.78,1.19],[1.14,.91,1.19],0xb8a4ff],
  [[.52,.79,1.13],[.73,1.06,1.21],[1.,1.16,1.22],0x57f5ff],
  [[.41,.84,1.04],[.58,1.09,1.24],[.79,1.18,1.26],0x45f4ff],
  [[.93,.56,.59],[1.22,.83,.68],[1.25,1.08,.82],0x6efbf5],
  [[.59,.55,1.04],[.83,.87,1.15],[1.05,1.13,1.3],0x9b85ff],
  [[.62,.82,.77],[.93,1.05,.86],[1.2,1.14,.91],0xffe399]
].map(([s,m,h,l])=>[new T.Vector3(...s),new T.Vector3(...m),new T.Vector3(...h),new T.Color(l)])
export function palette(panels,boxes,relief,mobile,sand){
  const tone=grades[0].map(v=>({value:v.clone()}))
  const water={value:new T.Vector2()},range={value:0},strength={value:0}
  const sun=daylight()
  const orbit={value:0}
  const terrain=new T.Texture(),season={value:new T.Vector2()}
  const image=new Image()
  let disposed=false
  image.src=new URL('./nature.png',import.meta.url).href
  const ready=image.decode().then(()=>{
    if(disposed)return false
    terrain.image=image;terrain.needsUpdate=true
    season.value.y=1
    return true
  },()=>false)
  function apply(material,instance){
    const previous=material.onBeforeCompile
    material.onBeforeCompile=shader=>{
      previous.call(material,shader)
      Object.assign(shader.uniforms,sun.uniforms,{
        vfDark:tone[0],vfMid:tone[1],vfBright:tone[2],vfLamp:tone[3],
        vfSand:sand,vfWater:water,vfOrbit:orbit,vfRange:range,vfGloss:strength,vfSurface:{value:relief}
      })
      if(!instance){
        shader.uniforms.vfNature={value:terrain}
        shader.uniforms.vfSeason=season
        shader.vertexShader='uniform vec2 vfSeason;\n'+shader.vertexShader.replace('#include <project_vertex>',`
          if(vfCast.w==-3.||vfCast.w==-5.||vfCast.w==-6.){
            float flex=vfCast.w==-6.?1.-vfCast.y:vfCast.y;
            transformed.x+=flex*.26*sin(vfSeason.x*.034+vfCast.z+position.x*.17);
          }
          if(vfCast.w==-9.){
            float phase=vfSeason.x*.021+vfCast.z;
            transformed.x+=sin(phase*.39)*5.;
            transformed.y+=.97*cos(phase)+vfCast.x*1.35*sin(phase*1.5);
            transformed.z+=cos(phase*.39)*4.;
          }
          #include <project_vertex>`)
        // Negative w is reserved for scenery. Keep normal/roughness/AO
        // close to the camera. The two halves share one mipmapped sampler.
        shader.fragmentShader='uniform sampler2D vfNature; uniform vec2 vfSeason;\n'+
          shader.fragmentShader.replace('#include <map_fragment>',`
            float materialId=floor(-caster.w-.5);
            if(materialId==3.){
              // A continuous curtain, independent of atlas UV seams. Use
              // absolute depth to join adjacent sheets and shear the strands.
              vec3 point=vfReceiver.xyz+vfOrigin;
              vec2 uv=vec2(point.z*.127,point.y*.013+vfSeason.x*.0031);
              vec4 coarse=texture2D(vfField,uv*vec2(.45,.83));
              vec4 fine=texture2D(vfField,uv*vec2(1.65,1.08)+vec2((coarse.r-.5)*.12,vfSeason.x*.0021));
              float ribbons=smoothstep(.31,.77,fine.r*.61+fine.g*.29+coarse.g*.18);
              float threads=smoothstep(.47,.67,fine.g)*(.16+.48*coarse.r);
              float foam=1.-smoothstep(.0,.28,caster.y+(coarse.g-.5)*.23);
              float ripples=smoothstep(.32,.68,coarse.r+fine.g*.21);
              vec3 body=mix(vec3(.015,.102,.136),vec3(.52,.8,.89),ribbons*ripples)+threads*vec3(.39,.55,.57);
              body+=vec3(.19,.28,.29)*fine.b*coarse.g;
              diffuseColor.rgb*=mix(body,vec3(.89,1.,1.),foam*(.54+.45*ribbons));
            }else if(materialId>=0. && materialId!=8. && vfSeason.y>0.){
              float id=materialId;
              vec2 st=caster.xy;
              if(id==9.)id=3.;
              vec2 tile=vec2(mod(id,4.),3.-floor(id*.25));
              vec2 uvN=(tile+.024+st*.952)*.25;
              // Use the same gradients for colour and relief even where
              // only the foreground samples the second half of the atlas.
              vec2 dx=dFdx(caster.xy)*.19,dy=dFdy(caster.xy)*.19;
              vec4 texel=textureGrad(vfNature,uvN,dx,dy);
              if(texel.a<.32)discard;
              vec3 pigment=texel.rgb*texel.rgb;
              float distanceZ=abs(vfReceiver.z);
              if(distanceZ<vfRange){
                vec4 surface=textureGrad(vfNature,uvN-vec2(0.,.5),dx,dy);
                float amount=1.-smoothstep(.6*vfRange,vfRange,distanceZ);
                vec2 slope=surface.rg*2.-1.;
                float key=dot(slope,vec2(.52,.46));
                float shine=max(key,0.)*(1.-surface.b);
                pigment*=1.+amount*(key+surface.a-1.);
                pigment+=shine*amount*vec3(.39,.46,.54);
              }
              if(id==0.){
                vec3 p=vfReceiver.xyz+vfOrigin;
                vec4 frost=texture2D(vfField,p.zy*.048+p.xy*.021);
                float snow=smoothstep(.72,.86,st.y+frost.r*.29+frost.g*.14-.19);
                pigment+=vec3(.017,.13,.23)*st.y;
                pigment=mix(pigment,vec3(.81,.92,1.)*(.79+.41*frost.g),snow);
              }
              if(id==2.||id==4.||id==5.)pigment+=vec3(.084,.13,.018)*texel.g*st.y;
              diffuseColor.rgb*=pigment;
            }else if(materialId<0.||vfSeason.y<.5){
              #include <map_fragment>
            }`)
      }
      // vfReceiver is already in camera-rebased coordinates in the light shader.
      // Keep high-contrast signals and all moving game objects out of the grade.
      shader.fragmentShader=`
        uniform sampler2D vfSurface;
        uniform vec3 vfDark,vfMid,vfBright,vfLamp;
        uniform vec2 vfWater;
        uniform vec4 vfSand;
        uniform float vfOrbit,vfRange,vfGloss;
        ${outsideGLSL}
      `+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        if(vfReceiver.w>.5 && vfReceiver.w<1.5){
          vec3 albedo=diffuseColor.rgb;
          float y=dot(albedo,vec3(.2126,.7152,.0722));
          vec3 grade=mix(vfDark,vfMid,smoothstep(.018,.23,y));
          grade=mix(grade,vfBright,smoothstep(.28,.92,y));
          vec3 shaded=mix(vec3(y),albedo,1.07)*grade;
          float depth=abs(vfReceiver.z);
          if(depth<vfRange${instance?'':'&&caster.w>=0.'}){
            vec4 field=texture2D(vfSurface,vMapUv);
            float fall=1.-smoothstep(vfRange*.55,vfRange,depth);
            vec2 slope=field.rg*2.-1.;
            float visibility=field.a*fall;
            vec3 normalTS=normalize(vec3(slope,1.));
            float reliefLight=dot(normalTS,vec3(.26,.22,.21))-.21;
            float polish=1.-field.b;
            // Windows get a soft grazing highlight in the existing pass.
            ${mobile?'if(vfReceiver.w>1.125){':`
            vec2 tile=floor(vMapUv*8.);
            if((tile.y==6.&&(tile.x==7.||tile.x==2.))||(tile.y==2.&&tile.x==4.)){`}
              vec3 view=normalize(vfReceiver.xyz);
              float rim=1.-abs(view.x);
              shaded+=vfLamp*visibility*polish*(.024+.104*rim*rim);
            }
            shaded*=1.+visibility*(reliefLight-(1.-field.a)*1.7);
            ${instance?`
            // Grazing light on ribs and seams, baked AO at the base.
            shaded+=vfLamp*visibility*polish*max(0.,reliefLight)*.24;
            `:`
            if(roadCoord.w>0.){
              if(vfOrbit>0.){
                float band=abs(fract((roadCoord.y-36.)/96.+.5)-.5);
                shaded*=1.-vfOrbit*.33*(1.-smoothstep(.032,.118,band));
              }
              float u=roadCoord.z;
              float rail=roadCoord.w-abs(u);
              float side=sign(u);
              // Broken pools of reflected light, stretched at grazing angles.
              float offset=rail-1.42+normalTS.x*.72;
              float axis=1.-smoothstep(.0,.48+field.b*1.35,abs(offset));
              float repeatZ=fract((roadCoord.y-12.+normalTS.y*7.)/48.+.5)-.5;
              float streak=1.-smoothstep(.015,.39,abs(repeatZ));
              float ripple=clamp(.65+reliefLight*2.,.12,1.);
              float strip=1.-smoothstep(.02,.31,abs(offset+.44*side));
              shaded+=vfLamp*visibility*vfGloss*polish*ripple*
                (axis*axis*(.13+.48*streak)+strip*.23*streak);
            }else{
              shaded+=vfLamp*visibility*polish*max(0.,reliefLight)*.34;
            }`}
          }
          vec3 face=cross(dFdx(vfReceiver.xyz),dFdy(vfReceiver.xyz));
          vec3 n=face*inversesqrt(max(dot(face,face),1.e-16));
          float detail=1.-smoothstep(42.,122.,depth);
          shaded=outdoorLight(shaded,vfReceiver.xyz+vfOrigin,n,depth,detail);
          // Sand hangs low in the canyon. Leave the first 25 m, all
          // warning decals, obstacles and the ship out of this extra veil.
          if(vfSand.w>.001){
            float ground=1.-smoothstep(3.,34.,vfReceiver.y);
            float haze=smoothstep(25.,174.,depth)*(.12+.18*ground);
            shaded=mix(shaded,vfSand.rgb*mix(vec3(1.),vfMid,.18),vfSand.w*vfDay.x*haze);
          }
          diffuseColor.rgb=max(shaded,vec3(0.));
        }
      `)
    }
  }
  apply(panels,false);apply(boxes,true)
  const grade=(a,b,t,quality,c,clock=0)=>{
    season.value.x=clock
    orbit.value=(a===6?1-t:0)+(b===6?t:0)
    const tide=(a===4?1-t:0)+(b===4?t:0)
    water.value.set(tide*(quality===1?.37:mobile?.52:.64),clock*.023)
    for(let i=0;i<tone.length;i++)tone[i].value.copy(grades[a][i]).lerp(grades[b][i],t)
    if(c){
      for(let i=0;i<3;i++){
        const v=tone[i].value
        v.x*=.48+.52*c.r;v.y*=.48+.52*c.g;v.z*=.48+.52*c.b
      }
      if(c.alarm)tone[3].value.r+=c.pulse*c.power
    }
    range.value=quality===1?21:quality===0?(mobile?38:54):(mobile?62:86)
    strength.value=(quality===1?0:quality===0?.67:1)*(c?.rain?1+2.7*c.power:b===7||b===4?2.45:1)
  }
  grade.sun=sun
  grade.ready=ready
  grade.close=()=>{disposed=true;terrain.dispose();sun.close()}
  return grade
}
