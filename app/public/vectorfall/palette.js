import * as T from '../triggerfriends/three.module.min.js'

// Linear shadow, midtone and highlight multipliers. The fog and the
// physical lights follow the very same interval as the panorama dissolve.
const grades=[
  [[.64,.78,1.08],[.79,.98,1.10],[.92,1.12,1.16],0x64dfff],
  [[.90,.57,.60],[1.13,.82,.68],[1.23,1.04,.78],0xff982f],
  [[.64,.52,1.04],[.82,.78,1.19],[1.14,.91,1.19],0xb8a4ff]
].map(([s,m,h,l])=>[new T.Vector3(...s),new T.Vector3(...m),new T.Vector3(...h),new T.Color(l)])
export function palette(panels,boxes,relief,mobile){
  const tone=grades[0].map(v=>({value:v.clone()}))
  const range={value:0},strength={value:0}
  function apply(material,instance){
    const previous=material.onBeforeCompile
    material.onBeforeCompile=shader=>{
      previous.call(material,shader)
      Object.assign(shader.uniforms,{
        vfDark:tone[0],vfMid:tone[1],vfBright:tone[2],vfLamp:tone[3],
        vfRange:range,vfGloss:strength,vfSurface:{value:relief}
      })
      // vfReceiver is already in camera-rebased coordinates in the light shader.
      // Keep high-contrast signals and all moving game objects out of the grade.
      shader.fragmentShader=`
        uniform sampler2D vfSurface;
        uniform vec3 vfDark,vfMid,vfBright,vfLamp;
        uniform float vfRange,vfGloss;
      `+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        if(vfReceiver.w>.5 && vfReceiver.w<1.5){
          vec3 albedo=diffuseColor.rgb;
          float y=dot(albedo,vec3(.2126,.7152,.0722));
          vec3 grade=mix(vfDark,vfMid,smoothstep(.018,.23,y));
          grade=mix(grade,vfBright,smoothstep(.28,.92,y));
          vec3 shaded=mix(vec3(y),albedo,1.07)*grade;
          float depth=abs(vfReceiver.z);
          if(depth<vfRange){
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
          diffuseColor.rgb=max(shaded,vec3(0.));
        }
      `)
    }
  }
  apply(panels,false);apply(boxes,true)
  return (a,b,t,quality,c)=>{
    for(let i=0;i<tone.length;i++)tone[i].value.copy(grades[a][i]).lerp(grades[b][i],t)
    if(c){
      for(let i=0;i<3;i++){
        const v=tone[i].value
        v.x*=.48+.52*c.r;v.y*=.48+.52*c.g;v.z*=.48+.52*c.b
      }
      if(c.alarm)tone[3].value.r+=c.pulse*c.power
    }
    range.value=quality===1?21:quality===0?(mobile?38:54):(mobile?62:86)
    strength.value=(quality===1?0:quality===0?.67:1)*(c?.rain?1+2.7*c.power:1)
  }
}
