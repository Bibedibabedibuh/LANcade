import {snowLine,cableway,main} from './alpine.js'
import {tunnelLightOffset,tunnelLights,uniformFloats} from './alpine-tunnel.js'

// The two graphics APIs share the lighting equations. Only local declarations,
// vector constructors and the back-end texture accessors differ.
function body(source,gpu){
  if(!gpu)return source
  return source.replace(/\b(bool|float|vec[234]) (\w+)\s*=/g,'var $2: $1 =')
    .replace(/\bfloat\b/g,'f32').replace(/\b(vec[234])\b/g,'$1f')
}
const lift=main[cableway.node]
// Skip the whole row of luminaires outside its combined sphere bounds.
const nearTunnel=['x','y','z'].map((axis,k)=>{
  const centers=tunnelLights.filter((_,i)=>i%4===k)
  const reach=Math.max(...tunnelLights.filter((_,i)=>i%4===3))
  return `world.${axis}>${Math.floor(Math.min(...centers)-reach)}.0 && world.${axis}<${Math.ceil(Math.max(...centers)+reach)}.0`
}).join(' && ')
const vertexMath=`
  vec4 p=vec4(pos,1.0);
  vec3 world=vec3(dot(mx,p),dot(my,p),dot(mz,p));
  if(face.y==99.0){world+=u[0].xyz;}
  vec2 shift=corner;
  vec4 surfaceData=vec4(pos,role.w);
  if(face.y==88.0 && tex.z>=0.0){
    vec2 axis=u[1].xz;
    float width=corner.x/max(.001,length(axis));
    world.x+=axis.x*width;
    world.z+=axis.y*width;
    shift=vec2(.0);
  }
  if(u[6].z==7.0 && face.y==82.0){
    float gust=u[0].w*4.3+world.x*.055;
    world.y+=3.0*sin(gust);
    world.z+=6.0*cos(gust*.84);
  }
  if(u[6].z==7.0 && (face.y==79.0 || face.y==80.0) && tex.z>=0.0){
    float travel=${(cableway.halfSpan-81).toFixed(1)}*cos(u[0].w*.25);
    if(face.y==80.0){travel=-travel;}
    float sag=travel/${cableway.halfSpan.toFixed(1)};
    vec3 offset=vec3(${-lift.dz}*travel,${cableway.rise}*travel+${cableway.sag.toFixed(1)}*sag*sag,${lift.dx}*travel);
    world+=offset;
    surfaceData=vec4(vec3(corner.x,face.x,corner.y)+offset,0.0);
    shift=vec2(.0);
  }
  vec3 atlasUV=tex;
  if(face.z<0.0 && role.x==0.0){
    float slot=-1.0-face.z;
    float address=u[57+int(floor(slot*.25))][int(fract(slot*.25)*4.0)];
    atlasUV.z=floor(address/16.0);
    atlasUV.x=fract(tex.x*4.0)*.25+floor(fract(address*.25)*4.0)*.25;
    atlasUV.y=fract(tex.y*4.0)*.25+floor(fract(address/16.0)*4.0)*.25;
  }
  float sway=face.z;
  if(tex.z>=0.0 && role.x==0.0 && sway>0.0 && u[6].z!=6.0 && u[6].z!=7.0){
    world.x+=sway*(2.2*sin(u[0].w*1.7+world.z*.009)+.8*sin(u[0].w*3.1+world.x*.025));
    world.z+=sway*1.5*cos(u[0].w*1.45+world.x*.006);
  }
  vec4 rel=vec4(world-u[0].xyz,1.0);
  float d=dot(u[3],rel);
  float nearClip=8.0;
  if(tex.z<0.0){nearClip=8.05;}
  if(u[6].z==7.0 && face.y==74.0 && tex.z>=0.0){
    // Solid terrain reuses the billboard offsets for rock exposure and page.
    surfaceData=vec4(corner,.0,.0);
    shift=vec2(.0);
  }
  if(u[6].z==7.0 && (face.y==77.0 || face.y==78.0) && tex.z>=0.0){
    // Keep lane position and mileage separate from the mineral grain.
    surfaceData=vec4(tex.xy,corner.x,.0);
    shift=vec2(.0);
    atlasUV=vec3((world.xz+world.y*vec2(.18,-.21))/238.0,tex.z);
  }
  if(u[6].z==7.0 && (face.y==72.0 || face.y==73.0 || face.y==78.0) && tex.z>=0.0){
    surfaceData=vec4(surfaceData.xy,corner);
    shift=vec2(.0);
  }
  if(tex.z< -2.0){shift=corner*vec2(1.25,1.64);}
  vec2 screen=vec2(dot(u[1],rel),dot(u[2],rel))+shift;
  vec2 motion=vec2(.0);
  if(u[16].y>.5 && d>8.0){
    vec3 travel=cross(role.yzw,pos);
    if(role.x==1.0){travel=vec3(.0);}
    if(role.x==2.0){travel=vec3(-role.y*5.0,role.y*2.0,.0);}
    vec3 moved=vec3(dot(mx.xyz,travel),dot(my.xyz,travel),dot(mz.xyz,travel));
    vec2 shift2=vec2(dot(u[1].xyz,moved),dot(u[2].xyz,moved));
    motion=clamp(shift2*vec2(640.0,400.0)/d,vec2(-7.0),vec2(7.0));
  }
`

// View rays stay in world space, including during camera transitions.
const skyColor=`
  float night=u[4].a;
  float storm=step(.5,u[19].x);
  float h=clamp(ray.y+.09,.0,1.0);
  vec2 xz=ray.xz/max(.01,length(ray.xz));
  float ridge=.025+.068*valueNoise(xz*7.0)+.032*valueNoise(xz*25.0);
  float t=u[0].w;
  vec2 q=ray.xz*1.52/max(.14,h+.09)+vec2(.014*t,u[6].z*6.37);
  float cloud=.55*valueNoise(q)+.29*valueNoise(q*2.7)+.16*valueNoise(q*7.6);
  float cover=smoothstep(.43-.18*storm,.78-.14*storm,cloud);
  vec3 horizon=mix(u[4].rgb,vec3(.69,.83,.98),.45*(1.0-night));
  horizon+=night*vec3(.07,.105,.19);
  vec3 zenith=mix(vec3(.12,.43,.84),vec3(.013,.025,.104),night);
  vec3 c=mix(horizon,zenith,smoothstep(.02,.85,h));
  float dusk=night*(1.0-night)*4.0;
  c+=vec3(.58,.13,.025)*dusk*(1.0-smoothstep(.04,.44,h));
  vec2 stars=(ray.xz+ray.y*vec2(.375,.68))*241.0;
  float radius=length(fract(stars)-vec2(.5));
  c+=vec3(.84,.9,1.0)*night*step(.987,hash2(floor(stars)))*(1.0-smoothstep(.03,.31,radius));
  float disc=max(.0,dot(ray,normalize(vec3(.52,.37,-.79))));
  c+=mix(vec3(1.,.88,.55),vec3(.64,.81,1.),night)*(.27*pow(disc,34.)+smoothstep(.9986,.9991,disc));
  vec3 cloudLight=mix(vec3(.99,.97,.94),vec3(.31,.38,.55),night);
  c=mix(c,cloudLight*(.72+.29*cloud-.22*storm),cover*.92);
  if(u[6].z==7.0){
    // Two distant ranges, fixed to the compass. The snowline breaks
    // across ridges while the lower valleys disappear into the haze.
    float crest=1.0-abs(2.0*valueNoise(xz*6.4)-1.0);
    float peaks=.006+.088*valueNoise(xz*3.1)+.094*crest+.028*valueNoise(xz*35.0)+.009*valueNoise(xz*107.0);
    vec2 fold=xz+vec2(.38,-.49)*ray.y;
    float ledge=valueNoise(fold*27.0)-valueNoise((xz+vec2(ray.y*.86))*32.0);
    float crag=.39+.38*ledge+.26*valueNoise(fold*112.0+vec2(ray.y*57.0));
    float snow=smoothstep(.112,.13,ray.y+.092*(crag-.5));
    vec3 granite=horizon*vec3(.73,.79,.87)*(.76+.52*crag);
    vec3 cap=mix(vec3(.97,.98,1.),vec3(.22,.31,.52),night)*(.80+.23*crag);
    vec3 mountain=mix(granite,cap,snow);
    float veil=.22+.37*storm+.47*(1.0-smoothstep(.0,.17,ray.y));
    c=mix(c,mix(mountain,horizon,min(.94,veil)),1.0-smoothstep(peaks-.002,peaks+.002,ray.y));
    float spur=ridge-.103+.029*valueNoise(xz*58.0)+.05*valueNoise(xz*4.1);
    float mist=1.0-smoothstep(-.18,.083,ray.y);
    vec3 foothills=horizon*vec3(.62,.74,.79)*(.89+.22*valueNoise((xz+vec2(ray.y*.64))*29.0));
    c=mix(c,mix(foothills,horizon,mist),1.0-smoothstep(spur-.002,spur+.002,ray.y));
  }else{
    float land=1.0-smoothstep(ridge-.002,ridge+.002,ray.y);
    c=mix(c,horizon*(.60+.29*valueNoise(xz*12.0)),land);
  }
  // The avalanche can carry the chase camera past the last slope.
  // Project a snowfield below the map for those downward sky rays.
  vec3 ground=u[4].rgb;
  if(u[6].z==4.0 && ray.y<-.04){
    vec2 basin=u[0].xz+ray.xz*(max(800.,u[0].y+1900.)/(-ray.y));
    float snow=.79+.11*valueNoise(basin*.014)+.05*valueNoise(basin*.043);
    vec3 tint=mix(vec3(.99,1.,.98),vec3(.17,.22,.38),night);
    ground=mix(ground,tint*snow,smoothstep(.04,.40,-ray.y));
  }
  return mix(ground,c,smoothstep(-.19,.04,ray.y));
`
// One continuous field across triangles, verges and both sides of the pass.
// Wind drifts and small melt patches stay fixed in world space.
const snowCover=`
  float height=world.y-${snowLine.toFixed(1)};
  if(height< -660.0){return .0;}
  if(height>490.0 && kind!=71.0){return 1.0;}
  vec2 ground=world.xz;
  float drift=valueNoise(ground*.0036)-.5;
  float flecks=valueNoise(ground*.025)-.5;
  float melt=valueNoise(ground*.093)-.5;
  float field=height+drift*480.0+flecks*174.0+melt*64.0;
  if(kind==78.0 || kind==77.0){
    float lateral=abs(uv.x-.5);
    float bank=smoothstep(.30,.5,lateral);
    float tyre=1.0-smoothstep(.025,.115,abs(lateral-.207));
    float road=height+drift*94.0+flecks*62.0+melt*28.0+bank*93.0-tyre*39.0;
    if(kind==77.0){road=mix(road,field,.39)+45.0;}
    return smoothstep(-155.0,155.0,road);
  }
  float settled=smoothstep(-295.0,128.0,field);
  if(kind==71.0){settled*=smoothstep(.15,.83,uphill);}
  return settled;
`
const shading=`
  vec3 dx=diffX(world);
  vec3 dy=diffY(world);
  vec3 N=normalize(cross(dx,dy)+vec3(0.0,.0000001,0.0));
  vec3 V=normalize(u[0].xyz-world);
  if(dot(N,V)<0.0){N=-N;}
  vec2 groundUV=uv;
  bool alpine=u[6].z==7.0 && face.z>.0 && face.y>=71.0 && layer>=.0;
  vec2 variation=vec2(.5);
  if(alpine){
    vec2 p=world.xz+world.y*vec2(.49,.23);
    variation=vec2(valueNoise(p*.0023),valueNoise(p*.0097));
    groundUV+=vec2(.48*variation.x+.069*variation.y,.35*variation.x-.08*variation.y);
  }
  vec2 du=uvX(groundUV);
  vec2 dv=uvY(groundUV);
  vec4 color=sampleColor(groundUV,layer,du,dv);

  if(dot(motion,motion)>.20 && layer>=.0){
    vec2 offset=(du*motion.x+dv*motion.y)*.25;
    color=(color+sampleColor(groundUV+offset,layer,du,dv)+sampleColor(groundUV-offset,layer,du,dv)
       +sampleColor(groundUV+offset*2.0,layer,du,dv)+sampleColor(groundUV-offset*2.0,layer,du,dv))*.2;
  }
  float t=u[0].w;
  float night=u[4].a;
  float track=u[6].z;
  if(face.y==99.0){return vec4(skyColor(-V),1.0);}
  if(layer< -1.0){
    float a=face.a;
    vec3 tint=face.rgb;
    // A tapered chip of water with two flat facets and a short glint.
    if(layer< -5.0){
      float wing=abs(uv.x)*1.98;
      float edge=max(wing+.45*abs(uv.y),abs(uv.y)+.4*wing)+.15*uv.y;
      float fleck=abs(uv.x-sign(a-.74)*.67)*4.6+abs(uv.y+.39)*3.;
      if(a>.69){edge=min(edge,fleck);}
      float facet=step(uv.x*.8,uv.y);
      float glint=max(step(.36,uv.y-.54*uv.x),1.-step(.75,fleck));
      vec3 water=tint*(.91+.28*facet)+vec3(.25,.25,.23)*glint;
      return vec4(water*mix(vec3(1.),vec3(.44,.55,.72),night),a*(1.-smoothstep(.56,1.,edge)));
    }
    if(layer< -2.0){
      float g=max(0.0,1.0-dot(uv,uv));
      if(layer< -4.0){
        float star=max(.0,1.0-abs(uv.x*uv.y)*11.0);
        g*=star;
      }
      a*=g*g;
      if(layer< -3.0){tint=mix(tint,vec3(1.0),.78*g*g*g);}
    }
    return vec4(tint,a);
  }
  if(layer<0.0){
    if(role==3.0 && u[56].x<.5){
      vec2 edge=abs(uv*2.0-vec2(1.0));
      vec2 corner=max(edge-vec2(.55,.48),vec2(.0));
      float contact=1.0-smoothstep(.0,.48,length(corner));
      return vec4(.019,.023,.052,.50*contact);
    }
    return vec4(.024,.018,.045,.18);
  }
  // The large native spray billboards encode opacity as a checkerboard.
  // Reconstruct its 2x2 coverage even under magnification. Keep the fine
  // texels of sparks, terrain, lettering and cutout fences intact.
  if(role==4.0 && face.y==7.0 && u[56].x<.5){
    float footprint=max(dot(du,du),dot(dv,dv));
    float magnified=1.0-smoothstep(1.0,4.0,footprint*65536.0);
    if(magnified>.0){
      vec4 mist=sprayColor(uv,layer);
      mist.a*=.70;
      color=mix(color,mist,magnified);
    }
  }
  // Snakebyte Island has a separate transparent moving water sheet.
  // Keep the seafloor visible, even where an indexed foam frame is clear.
  if(track==2.0 && face.z<0.0 && face.y==19.0){
    vec2 waveUV=world.xz*.011;
    float ripple=valueNoise(waveUV+vec2(.62,-.54)*t)+.45*valueNoise(2.4*waveUV+vec2(-.73,.42)*t);
    vec3 tide=mix(vec3(.015,.39,.56),vec3(.11,.81,.85),clamp(ripple*.73,.0,1.0));
    float foam=smoothstep(.82,1.36,ripple);
    color=vec4(mix(tide,color.rgb,.60*color.a)+vec3(.11,.14,.12)*foam,.32+.33*color.a+.09*foam);
  }
  if(color.a<.025){discard;}
  if(role==4.0){
    // Native light sprites use additive black. Keep smoke and debris opaque.
    if(face.y==7.0){
      color.a*=smoothstep(.0,.32,max(color.r,max(color.g,color.b)));
    }
    return color;
  }
  // The start line crosses X=0. Clear the gantry when the chase camera
  // passes under it, including low viewpoints and driving backwards.
  if(track==7.0 && face.y==83.0 && (u[17].x*u[0].x<.0 || abs(u[0].x)<75.0)){discard;}
  // Cut away overhead rock and the tunnel roof over the followed car.
  if(track==7.0 && face.y==73.0 && u[0].y>u[17].y+125.0){
    vec2 delta=world.xz-u[17].xz;
    if(dot(delta,delta)<124000.0){discard;}
  }
  // Hide the entire cabin if it would block the followed car. Keep the
  // shadow moving across the road even in the overhead cameras.
  if(track==7.0 && (face.y==79.0 || face.y==80.0)){
    vec3 sight=u[17].xyz-u[0].xyz;
    vec3 cabin=shell.xyz-u[0].xyz;
    float nearest=clamp(dot(cabin,sight)/max(1.0,dot(sight,sight)),.0,1.0);
    if(length(cabin-sight*nearest)<119.0 || length(cabin)<178.0){discard;}
  }
  vec4 detail=sampleDetail(groundUV,layer,du,dv);
  float snowWeight=.0;
  float mudWater=.0;
  if(alpine){
    snowWeight=snowCover(world,shell.xy,face.y,abs(N.y));
    if(face.y==74.0){
      float dry=smoothstep(.22,.85,variation.x*.76+variation.y*.42);
      color=vec4(color.rgb*mix(vec3(.58,.84,.83),vec3(1.19,1.04,.89),dry),color.a);
    }
    if(face.y==74.0 && shell.x>.0){
      float rock=smoothstep(.16,.76,shell.x+.24*(valueNoise(world.xz*.018)-.5));
      snowWeight*=1.0-.85*smoothstep(.59,1.0,shell.x);
      // Project cliffs sideways to keep the stone grain at the same scale.
      vec2 stone=groundUV;
      vec2 sx=du;
      vec2 sy=dv;
      if(abs(N.y)<.64){
        stone=world.xy/320.0;sx=dx.xy/320.0;sy=dy.xy/320.0;
        if(abs(N.x)>abs(N.z)){stone=world.zy/320.0;sx=dx.zy/320.0;sy=dy.zy/320.0;}
      }
      float rockPage=floor(shell.y+.5);
      color=mix(color,sampleColor(stone,rockPage,sx,sy),rock);
      detail=mix(detail,sampleDetail(stone,rockPage,sx,sy),rock);
    }
    if(snowWeight>.0){
      color=mix(color,sampleColor(groundUV,face.z,du,dv),snowWeight);
      detail=mix(detail,sampleDetail(groundUV,face.z,du,dv),snowWeight);
    }
    float stain=.68*variation.x+.32*variation.y-.5;
    vec3 surface=color.rgb*(1.0+stain*mix(.36,.14,snowWeight));
    if(face.y==77.0 || face.y==78.0){
      float across=abs(shell.x-.5);
      float grit=valueNoise(world.xz*.095);
      float wear=1.0-smoothstep(.022,.103,abs(across-.205+stain*.049));
      float lip=across+.056*(grit-.5)+.043*(variation.y-.5);
      if(face.y==77.0){
        float margin=smoothstep(.386,.48,lip);
        surface*=1.0-wear*(.11+.17*variation.y);
        surface=mix(surface,surface*vec3(.69,1.06,.76),margin*(1.0-snowWeight));
        if(shell.z>.5){
          vec2 patchUV=clamp(shell.xy,vec2(.006),vec2(.994));
          vec4 earth=sampleColor(patchUV,floor(shell.z+.5),du,dv);
          // Keep the broken grassy lip and gravel grain visible through the silt.
          float soak=earth.a*(1.0-snowWeight);
          surface*=1.0-.33*soak;
          surface=mix(surface,earth.rgb*(.76+.41*grit),soak*(.86-.65*margin));
          mudWater=earth.a*wear;
        }
      }else{
        surface*=1.0-wear*(.035+.13*variation.y);
        vec3 shoulder=mix(vec3(.58,.50,.36),vec3(.81,.86,.89),snowWeight);
        surface=mix(surface,shoulder*(.72+.48*grit),smoothstep(.451,.49,lip));
        float line=(1.0-smoothstep(.004,.009,across))*step(fract(shell.y),.42);
        surface=mix(surface,vec3(.99,.91,.72),line*(.63+.34*grit)*(1.0-.71*snowWeight));
      }
    }
    color=vec4(surface,color.a);
  }
  vec3 T=dx*dv.y-dy*du.y;
  vec3 B=dy*du.x-dx*dv.x;
  float orientation=sign(du.x*dv.y-du.y*dv.x);
  float gain=.26*orientation*inverseRoot(max(.000000001,max(dot(T,T),dot(B,B))));
  vec2 slope=detail.rg*2.0-vec2(1.0);
  vec3 n=normalize(N+gain*(T*slope.x+B*slope.y));
  vec3 base=color.rgb;
  if(face.y>=50.0){base*=face.w;}
  if(track==7.0 && face.y==81.0){
    float board=hash2(vec2(floor(uv.y*8.0),.0));
    float damp=valueNoise(world.xz*.011)*smoothstep(.15,.49,abs(uv.x-.5));
    base*=mix(vec3(.81+.34*board),vec3(.55,.69,.73),damp);
  }
  float rough=detail.b;
  float spec=.09;
  float glass=.0;
  float sheen=.0;
  float reflectivity=.0;
  float grain=0.0;
  float glow=0.0;
  float alpha=color.a;
  vec3 sun=normalize(vec3(.52,1.0,-.38));
  float cameraDepth=dot(u[3],vec4(world-u[0].xyz,1.0));
  if(face.y==76.0){
    vec2 stream=vec2(uv.y*19.0,world.y*.014+t*4.8);
    stream.x+=.53*valueNoise(stream*.49);
    float streak=valueNoise(stream)+.46*valueNoise(stream*2.7+vec2(.0,t*2.0));
    float foam=smoothstep(.45,1.3,streak);
    float bank=smoothstep(.0,.085,min(uv.y,1.0-uv.y));
    base=mix(vec3(.24,.56,.63),vec3(.92,.99,.96),foam);
    alpha=bank*(.43+.46*foam);
    rough=.21;
  }
  if(u[56].x>.5){
    n=N;
    spec=.0;
  }else if(role==1.0){
    float paint=smoothstep(.12,.54,max(base.r,max(base.g,base.b)));
    // Dark neutral upper panels carry the glass response. Avoid applying
    // the same clear coat to the underbody, grilles or coloured decals.
    float hi=max(base.r,max(base.g,base.b));
    float chroma=hi-min(base.r,min(base.g,base.b));
    glass=(1.0-smoothstep(.04,.16,chroma))*(1.0-smoothstep(.24,.45,hi))
      *smoothstep(8.0,17.0,-shell.y);
    rough=mix(.46-.21*paint,.14,glass);
    spec=.19+.18*paint+.24*glass;
    reflectivity=.055+.13*paint+.32*glass;
    n=normalize(mix(n,N,.74+.26*glass));
    if(track==2.0){spec+=.09;rough*=.88;}
  }else if(role==2.0){
    rough=.88;
    base+=vec3(.043,.047,.058)*(1.0-smoothstep(.0,.25,base.r));
  }else if(face.y==7.0 || face.y==8.0){
    return color;
  }else{
    if(face.y==65.0){
      base=vec3(.245,.285,.36)+(base.r-.53)*vec3(.42);
      float stripe=1.0-smoothstep(.011,.026,abs(uv.x-.5));
      base=mix(base,vec3(1.0,.95,.77),stripe*step(.48,fract(uv.y*2.0)));
    }
    if(face.y==66.0){
      rough=.26;
      reflectivity=.17;
      base+=vec3(.025,.01,.05)*sin(uv.y*6.283);
    }
    if(face.y==69.0){
      vec2 slab=fract(uv*6.0);
      base*=.58+.42*smoothstep(.0,.052,min(slab.x,slab.y));
    }
    if(face.y==71.0){
      vec2 ridge=world.xz*.008+world.y*vec2(.004,.012);
      float seam=valueNoise(ridge)+.36*valueNoise(ridge*2.7);
      float moss=smoothstep(.67,1.05,seam)*(1.0-smoothstep(2080.,2800.,world.y));
      base*=mix(mix(vec3(.74+.32*seam),vec3(.62,.85,.39),moss),vec3(1.0),snowWeight);
    }
    if(face.y==74.0 || face.y==75.0){
      vec2 leaf=world.xz+world.y*vec2(.67,-.39);
      float meadow=valueNoise(leaf*.009);
      float blades=valueNoise(floor(leaf*.32)*.46);
      base*=mix(.68+.33*meadow+.23*blades,1.0,snowWeight);
      if(face.y==75.0){base+=vec3(.085,.044,.0)*blades;}
    }
    if(face.y==62.0){
      float dash=1.0-smoothstep(.15,.16,abs(uv.y-.5));
      float middle=(1.0-smoothstep(.019,.028,uv.x))*dash;
      float edge=1.0-smoothstep(.014,.02,abs(uv.x-.897));
      base=mix(base,vec3(.98,.96,.83),max(middle,edge));
      float stripe=step(.5,fract(uv.y*3.0));
      vec3 kerb=mix(vec3(.99,.23,.09),vec3(.99,.95,.8),stripe);
      base=mix(base,kerb,smoothstep(.939,.946,uv.x));
    }
    if(face.y==63.0){
      vec2 cell=fract(uv*vec2(6.0,2.0));
      float checker=abs(step(.5,cell.x)-step(.5,cell.y));
      base=mix(vec3(.065,.086,.14),vec3(1.0,.965,.87),checker);
      if(abs(uv.y-.5)>.466){base=vec3(1.0,.63,.08);}
      n=N;
    }
    if(face.x<30.0 || face.x==79.0){
      float coarse=valueNoise(world.xz*.012);
      float fine=valueNoise(world.xz*.47);
      grain=((coarse-.5)*.11+(fine-.5)*.12)*(1.0-smoothstep(480.0,1600.0,cameraDepth));
      rough=clamp(rough+.12*grain,.32,.94);
      if(face.x<30.0){
        float wet=max(night,1.0-step(.1,abs(u[19].x-1.0)));
        rough=mix(rough,.38+.25*coarse,wet);
        // Wet asphalt breaks up the reflected skyline in broad patches.
        sheen=wet*smoothstep(.60,.94,N.y)*(.24+.76*smoothstep(.22,.80,coarse));
        reflectivity=wet*.12+.18*sheen;
        base*=1.0-.12*sheen;
      }
    }
    if(face.y==64.0 || face.z<0.0 || (abs(N.y)>.68 && (face.x==78.0 || face.x==131.0 || face.x==6.0 || face.x==16.0 || face.x==26.0)
       && (base.b>base.r*1.08 || base.g>base.r*1.18) && track!=6.0)){
      vec2 q=world.xz*.024;
      float w1=valueNoise(q+vec2(.61,-.58)*t);
      float w2=valueNoise(q*2.6+vec2(-.49,.62)*t);
      vec2 waves=vec2(w1-.5,w2-.5);
      float crest=.0;
      for(int j=0;j<24;j++){
        if(float(j)>=u[16].z){break;}
        vec4 wake=u[20+j];
        vec2 delta=world.xz-wake.xz;
        float age=t-wake.w;
        float radius=length(delta);
        float front=radius-128.0*age;
        if(abs(front)<51.0 && abs(world.y-wake.y)<55.0){
          float fade=(1.0-smoothstep(.15,1.6,age))*(1.0-smoothstep(8.0,51.0,abs(front)));
          waves+=delta/max(1.0,radius)*sin(.28*front)*fade*.51;
          crest+=max(.0,cos(.28*front))*fade;
        }
      }
      n=normalize(N+vec3(waves.x,.0,waves.y)*.45);
      if(face.z>=.0 && face.x!=26.0){base=sampleColor(uv+.015*waves,layer,du,dv).rgb;}
      float foam=smoothstep(.72,.93,w1*.52+w2*.48);
      base=mix(base,vec3(.85,.96,1.0),min(.74,foam*.45+crest*.36));
      rough=.16;
      spec=.72;
      reflectivity=.29;
      if(face.y==64.0){
        vec2 lattice=world.xz*.014+vec2(.24,-.17)*t;
        // Advect two wave bands rather than exposing the diagonal grid.
        float facet=valueNoise(lattice+waves*.42);
        float distanceSea=smoothstep(.0,.48,uv.x);
        float swell=clamp(.19+.35*facet+.29*w2+.18*uv.y,.0,1.0);
        vec3 blue=mix(vec3(.015,.32,.58),vec3(.0,.84,.79),swell);
        base=mix(vec3(.17,.95,.85),blue,distanceSea);
        if(face.x==6.0){base=mix(base,vec3(.31,.91,.85),.37);}
        float line=uv.x+.085*(w1-.5)+.013*sin(t*3.0+world.x*.04);
        float surf=1.0-smoothstep(.016,.052,abs(line-.055));
        float glitter=smoothstep(.56,.85,facet)*smoothstep(.62,.86,w2);
        base*=vec3(.75,.90,.98);
        base+=vec3(.055,.105,.11)*smoothstep(.62,.89,w1);
        base=mix(base,vec3(.95,1.0,.99),clamp(surf+.76*glitter+crest*.48,.0,1.0));
        n=normalize(N+vec3(waves.x,.0,waves.y)*.65);
        reflectivity=.17;
      }
    }
    glow=night*smoothstep(.53,1.0,max(base.r,max(base.g,base.b)))*.32;
  }
  if(u[56].y>.5 && role==.0){
    spec*=.52;
    reflectivity*=.64;
    grain*=.6;
    if(face.y==50.0 || face.y==60.0){
      base=mix(base,vec3(dot(base,vec3(.30,.59,.11))),.26)*.82;
      if(track==3.0 && face.y==50.0){
        float leafShade=valueNoise((world.xz+vec2(world.y*.31))*.065);
        base=base*vec3(1.05,.82,.59)*(.77+.36*leafShade)+vec3(.043,.008,.0);
      }
    }
  }
  if(face.y==68.0||face.y==70.0){
    glow+=.36*smoothstep(.37,.84,max(base.r,max(base.g,base.b)));
  }
  if(role==1.0 && shell.w>.0){
    // Car-local coordinates keep splashes attached through turns and rolls.
    vec2 patchUV=shell.xz+shell.y*vec2(.67,1.43);
    float fleck=.6*valueNoise(patchUV*.29)+.4*valueNoise(patchUV*1.41);
    float band=1.0-smoothstep(4.0,23.0,-shell.y);
    float coverage=band*shell.w*smoothstep(.15,.64,fleck+shell.w*.12);
    vec3 mud=mix(vec3(.23,.13,.06),vec3(.61,.43,.24),fleck);
    if(track==4.0){mud=mix(vec3(.48,.52,.57),vec3(.94,.97,.99),fleck);}
    base=mix(base,mud,coverage*.87);
    rough=mix(rough,.94,coverage);
    spec*=1.0-coverage;
    glass*=1.0-coverage;
    reflectivity*=1.0-coverage;
  }
  if(track==7.0 && face.y==81.0 && u[56].x<.5){
    rough=.83;
    spec=.035;
  }
  if(mudWater>.0 && u[56].x<.5){
    rough=mix(rough,.26,mudWater);
    spec+=.23*mudWater;
  }
  vec3 R=reflect(-V,n);
  vec3 env=vec3(.0);
  if(reflectivity>.0){
    env=environment(R);
    vec4 reflected=reflection(R);
    // A flat window gets the broad skyline, not an enlarged patch of
    // a low-resolution side capture projected from the centre of the car.
    env=mix(env,reflected.rgb,reflected.a*(.89-.56*glass));
  }
  float fresnel=pow(1.0-max(0.0,dot(n,V)),3.0);
  float sunlit=visibility(world+N*1.35);
  float diffuse=max(0.0,dot(n,sun));
  float highlight=pow(max(0.0,dot(sun,R)),mix(128.0,5.0,rough*rough));
  float lit=(.76+.36*diffuse)*(.77+.23*sunlit);
  lit=mix(lit,.87+.14*diffuse,night);
  vec3 rgb=base*(lit+glow+grain)*detail.a;
  if(u[56].x>.5){rgb=base*(.8+.2*sunlit);}
  if(role==.0 && (face.y==50.0 || (face.w>.5 && face.y<50.0))){
    float back=max(.0,dot(-n,sun));
    float through=pow(max(.0,dot(-V,sun)),3.0);
    rgb+=base*vec3(1.03,1.3,.52)*(.14+.34*back+.37*through)*(.43+.57*sunlit)*(1.0-night);
  }
  if(u[56].y>.5 && role==.0){rgb=mix(rgb,base*(.83+.17*sunlit),.32);}
  if(u[56].x<.5){
    // Cool skylight in shade, warm ground bounce on steep surfaces.
    // Use the geometric normal to keep the large forms still in motion.
    float up=clamp(.5+.5*N.y,.0,1.0);
    float openSky=up*(.44+.56*sunlit);
    vec3 fill=mix(vec3(.86,.79,.74),vec3(.91,.97,1.06),openSky);
    // Sunlit snow should remain nearly neutral. Keep the cooler sky fill
    // in the shaded banks of Yodel, Cape Thor and the Alpine summit.
    float snowLight=snowWeight;
    if(track==4.0 || track==5.0){
      snowLight=smoothstep(.53,.82,min(base.r,min(base.g,base.b)));
    }
    vec3 direct=mix(vec3(1.06,1.015,.95),vec3(.99,1.,1.02),snowLight);
    vec3 key=mix(fill,direct,sunlit*smoothstep(.05,.88,diffuse));
    rgb*=mix(key,vec3(1.),night);
    rgb*=1.0-(1.0-sunlit)*(.18-.14*night);
    if(role==1.0){
      float rim=pow(1.0-clamp(dot(N,V),.0,1.0),2.0);
      float horizon=1.0-smoothstep(.025,.19,abs(R.y-.19));
      rgb+=vec3(.65,.82,1.)*(.14*rim+.23*horizon*glass)*(.45+.55*openSky);
    }
  }
  if(track!=6.0){
    if(role==1.0){rgb*=mix(vec3(1.0),vec3(.72,.74,.85),night);}
    else{rgb*=mix(vec3(1.0),vec3(.42,.50,.66),night);}
  }
  if(track==6.0){rgb=mix(sqrt(max(rgb,vec3(.0)))*vec3(1.08,1.12,1.17),rgb,night);}
  rgb*=mix(vec3(1.0),vec3(.91,.97,1.135),night);
  if(track==7.0 && face.y==84.0){
    rgb+=night*vec3(1.36,.70,.19)*(1.0-alpha);
    alpha=1.0;
  }
  if(track==7.0 && face.y==68.0){rgb+=night*vec3(.66,.38,.07);}
  if(track==7.0 && face.y==86.0){
    float lens=smoothstep(.12,.38,base.r-2.2*max(base.g,base.b));
    rgb+=night*lens*vec3(1.0,.045,.007);
  }
  if(face.y==85.0){rgb+=base*(.32+.54*night+.11*sin(t*5.0));}
  if(track==5.0&&role==.0){
    float vent=length(world.xz-vec2(27445.,23730.));
    float warmth=1.0-smoothstep(180.,840.,vent);
    float molten=smoothstep(.24,.57,base.r-base.b)*smoothstep(.065,.19,base.r-base.g);
    float flicker=.88+.16*sin(.033*world.x+t*3.)+.11*sin(.027*world.z-t*2.);
    rgb+=vec3(1.,.285,.022)*flicker*(.07*warmth+molten*(.32-.09*warmth));
    if(face.z<.0){
      float froth=valueNoise(world.xz*.052+vec2(.0,world.y*.022+t*3.8));
      rgb+=vec3(.18,.24,.28)*froth*smoothstep(.46,.79,base.b);
    }
  }
  if(u[56].z>.5){env*=mix(vec3(1.0),vec3(.21,.26,.45),night);}
  rgb=mix(rgb,env,reflectivity*(.76+fresnel)*(1.0-rough*.45));
  rgb+=vec3(1.0,.92,.78)*highlight*spec*sunlit*(1.0-.82*night);
  // Surface lighting uses world positions and the face normal. The two
  // lamps follow chassis pitch and converge into a single pool at range.
  vec3 response=base*vec3(.97,.94,.87)+vec3(.093);
  if(track==7.0 && face.y==87.0){
    float tube=smoothstep(.08,.38,base.r-base.b);
    rgb=mix(rgb,base*vec3(1.34,1.22,1.08)+vec3(.16,.12,.08),tube);
  }else if(track==7.0 && (face.y==72.0 || face.y==73.0 || face.y==78.0) && shell.z>=1.0){
    vec3 contribution=response*bakedLight(shell.zw);
    rgb+=contribution/(vec3(1.)+contribution*.95);
  }else if(track==7.0 && role!=3.0 && face.y!=74.0 && face.y!=71.0 && ${nearTunnel}){
    vec3 glow=vec3(.0);
    for(int j=0;j<${tunnelLights.length/4};j++){
      vec4 fixture=u[${tunnelLightOffset/4}+j];
      vec3 ray=fixture.xyz-world;
      float d2=dot(ray,ray);
      if(d2>=fixture.w*fixture.w){continue;}
      float fall=1.0-d2/(fixture.w*fixture.w);
      float cosine=max(.0,dot(N,ray)*inverseRoot(max(1.,d2)));
      float power=fall*fall*(.21+.79*cosine)*(1.82-.36*smoothstep(.0,90.,ray.y));
      glow+=vec3(1.,.59+.18*fall,.25+.22*fall)*power;
    }
    // Keep detail where overlapping beams strike snow or bright paint.
    vec3 contribution=response*glow;
    rgb+=contribution/(vec3(1.)+contribution*.95);
  }
  vec3 fireLight=vec3(.0);
  for(int j=0;j<8;j++){
    vec4 source=u[72+2*j];
    if(source.w<.5){break;}
    vec4 energy=u[73+2*j];
    vec3 incoming=source.xyz-world;
    float d2=dot(incoming,incoming);
    if(energy.w>.0){
      // Closest point on the visible ray, clipped to the surface and camera.
      // A soft glow around the fireball without a full-screen flash.
      float along=clamp(dot(incoming,V),.0,length(u[0].xyz-world));
      vec3 offset=incoming-V*along;
      float halo=max(.0,1.0-dot(offset,offset)/(energy.w*energy.w));
      fireLight+=energy.rgb*halo*halo*(.05+.09*night);
    }
    if(d2>=source.w*source.w){continue;}
    float fall=max(.0,1.0-d2/(source.w*source.w));
    vec3 direction=incoming*inverseRoot(max(1.,d2));
    float incidence=max(.0,dot(n,direction));
    if(energy.w>.0){
      float shine=pow(max(.0,dot(R,direction)),mix(32.,5.,rough));
      fireLight+=energy.rgb*fall*fall*(response*(.24+.76*incidence)+vec3(shine*spec*.68));
    }else{
      rgb+=response*energy.rgb*fall*fall*(.18+.82*incidence);
    }
  }
  // Keep the road texture visible when multiple cars explode together.
  rgb+=fireLight/(vec3(1.)+fireLight*.74);
  if(role!=3.0){
    for(int j=0;j<6;j++){
      if(float(j)>=u[6].w){break;}
      vec4 lamp=u[8+2*j];
      vec4 heading=u[9+2*j];
      if(j>=4){
        lamp=u[67+2*(j-4)];
        heading=u[68+2*(j-4)];
      }
      vec3 delta=world-lamp.xyz;
      float along=dot(delta.xz,heading.xy);
      float side=dot(delta.xz,vec2(-heading.y,heading.x));
      float dist2=dot(delta,delta);
      if(dist2>722500.0){continue;}
      bool traffic=heading.z<.0;
      float nose=31.0;
      float spacing=12.0;
      if(traffic){nose=-heading.z;spacing=14.0;}
      if(night>.0 && along>nose){
        float range=along-nose;
        float across=abs(side)-spacing;
        float height=delta.y-heading.w*along;
        float sx=across/(12.0+.325*range);
        float sy=(height+.065*range)/(20.0+.175*range);
        float beam=1.0-smoothstep(.04,1.0,sx*sx+sy*sy);
        vec3 fromLamp=vec3(heading.x*range-heading.y*across*sign(side),
          delta.y-heading.w*nose,heading.y*range+heading.x*across*sign(side));
        float cosIn=dot(-n,fromLamp)*inverseRoot(max(1.,dot(fromLamp,fromLamp)));
        float diffuseLamp=smoothstep(-.095,.19,cosIn)*(.75+.32*max(.0,cosIn));
        if(track==7.0 && (face.y==78.0 || face.y==77.0 || face.y==81.0)){
          // Neighbouring road triangles can have different grades. Blend
          // their grazing response towards the lamp's road-relative pitch.
          float roadLight=.36+.39/(1.+range*range*.000045);
          diffuseLamp=mix(roadLight,diffuseLamp,.12);
          diffuseLamp/=1.0+1.25*max(.0,base.g-.44);
        }
        float reach=(1.0-smoothstep(220.,810.,range))*smoothstep(.0,12.,range);
        rgb+=vec3(1.,.89,.64)*response*night*beam*reach*diffuseLamp*1.72;
        if(sheen>.0 && beam>.0){
          float glint=max(.0,dot(-R,fromLamp)*inverseRoot(max(1.,dot(fromLamp,fromLamp))));
          rgb+=vec3(.84,.90,1.)*pow(glint,18.0)*sheen*beam*reach*.48;
        }
      }
      if(traffic){
        // A pair of short red pools behind the bumper. Use the actual
        // surface normal so nearby rails and other cars catch the light.
        float back=-along-lamp.w;
        if(back>-15.0 && back<108.0){
          float across=abs(side)-spacing;
          float dy=delta.y+heading.w*lamp.w;
          vec3 ray=vec3(-heading.x*back-heading.y*across*sign(side),dy,
            -heading.y*back+heading.x*across*sign(side));
          float incidence=max(.0,dot(-n,ray)*inverseRoot(max(1.,dot(ray,ray))));
          float height=dy+heading.w*back;
          float pool=max(.0,1.0-back*back*.00009-across*across*.00039-height*height*.00034);
          float fade=smoothstep(-15.,12.,back);
          rgb+=vec3(1.0,.042,.008)*night*response*pool*pool*fade*(.42+.85*incidence);
        }
        continue;
      }
      float rear=along+42.0;
      float spill=max(.0,1.0-(rear*rear+side*side+delta.y*delta.y)*.00012);
      if((int(lamp.w)&4)!=0){rgb+=vec3(.51,.027,.009)*spill*spill;}
      if((int(lamp.w)&8)!=0){rgb+=vec3(.12,.58,1.0)*response*spill*spill;}
      if(heading.z==3.0){
        vec3 flash=mix(vec3(.02,.14,1.0),vec3(1.0,.025,.02),step(.0,sin(t*23.0)));
        rgb+=flash*.24*max(.0,1.0-dist2*.000072);
      }
    }
  }
  // Integrate light in the air column ahead of the visible surface. Only
  // exposed samples contribute to sunlight, night beams terminate at depth.
  float span=min(940.0,cameraDepth);
  float shaft=.0;
  float haze=.0;
  float beams=.0;
  for(int j=0;j<5;j++){
    vec3 point=world+V*((float(j)+.5)*.2*span);
    if(night<1.0){
      float exposed=visibility(point);
      haze+=exposed*.2;
      if(track==.0 || track==3.0){
        vec2 projected=point.xz+point.y*vec2(-.52,.38);
        float canopy=valueNoise(projected*.014);
        shaft+=exposed*.2*smoothstep(.48,.75,canopy);
      }
    }
    if(night>.0 && u[6].w>.0){
      vec3 offset=point-u[8].xyz;
      float f=dot(offset.xz,u[9].xy);
      if(f>26.0 && f<320.0){
        float w=8.0+f*.23;
        offset.y-=u[9].w*f;
        float cone=1.0-smoothstep(.0,w*w,dot(offset,offset)-f*f);
        beams+=cone*(1.0-f/320.0);
      }
    }
  }
  rgb+=vec3(.10,.09,.06)*beams*night;
  rgb+=vec3(1.0,.94,.79)*haze*u[6].y*span*.00041*(1.0-night);
  rgb+=vec3(1.0,.86,.54)*(1.0-night)*shaft*min(1.0,span/680.0)*.20;
  if(u[19].x>.0){
    vec3 veil=vec3(.48,.59,.65);
    if(u[19].x==2.0){veil=vec3(.80,.86,.94);}
    if(u[19].x==3.0){veil=vec3(.96,.62,.27);}
    rgb=mix(rgb,veil*(1.0-night*.69),.035+.31*smoothstep(200.0,1950.0,cameraDepth));
  }
  float fog=smoothstep(1380.0,3600.0,cameraDepth)+u[6].y*.35*smoothstep(200.0,1800.0,cameraDepth);
  if(track==7.0){fog*=.78; if(face.y==64.0){fog*=.60;}}
  if(track==4.0){
    rgb*=.87;
    // Integrate the visible chord through the snow mist, clipped by opaque
    // geometry and by the camera when it is inside a bank.
    float density=.0;
    for(int j=0;j<5;j++){
      vec4 center=u[57+j*2];
      if(center.w<.5){break;}
      vec3 scale=u[58+j*2].xyz;
      vec3 q=(world-center.xyz)*scale;
      vec3 r=V*scale;
      float rr=dot(r,r);
      float mid=-dot(q,r)/rr;
      vec3 closest=q+mid*r;
      float chord=sqrt(max(.0,1.0-dot(closest,closest))/rr);
      float a=max(.0,mid-chord);
      float b=min(length(u[0].xyz-world),mid+chord);
      if(b>a){
        vec3 samplePos=world+V*(a+b)*.5;
        float mist=valueNoise(samplePos.xz*.012+vec2(t*.28,samplePos.y*.01));
        density+=(b-a)*(.0011+.0017*mist)*min(1.0,chord*.007);
      }
    }
    rgb=mix(rgb,vec3(.965,.985,1.0)*(1.0-.54*night),1.0-exp(-density));
  }
  if(fog>.01 && -V.y>-.19){
    rgb=mix(rgb,skyColor(-V),smoothstep(.21,1.,fog)*smoothstep(-.19,.04,-V.y));
    fog*=1.0-smoothstep(-.19,.04,-V.y);
  }
  return vec4(mix(rgb,u[4].rgb,clamp(fog,0.0,1.0)),alpha);
`

const hash=`
  vec3 p=fract(vec3(coord.x,coord.y,coord.x)*.1031);
  p+=vec3(dot(p,p.yzx+vec3(33.33)));
  return fract((p.x+p.y)*p.z);
`
const noise=`
  vec2 i=floor(coord);
  vec2 f=fract(coord);
  f=f*f*(vec2(3.0)-2.0*f);
  return mix(mix(hash2(i),hash2(i+vec2(1.0,0.0)),f.x),
    mix(hash2(i+vec2(0.0,1.0)),hash2(i+vec2(1.0)),f.x),f.y);
`
const lightSpace=`
  vec2 p=world.xz+world.y*vec2(-.52,.38)-u[7].xz;
  return vec3(p/u[7].w,.5-(world.y-u[7].y)/4096.0);
`
const visibility=`
  vec3 proj=lightSpace(world);
  float border=max(abs(proj.x),abs(proj.y));
  float fade=smoothstep(.78,.99,border);
  vec2 p=shadowUV(proj.xy);
  float d=proj.z-.0005;
  float shadow=compareDepth(p+vec2(-.0008,-.0004),d)+compareDepth(p+vec2(.0004,-.0008),d)
              +compareDepth(p+vec2(.0008,.0004),d)+compareDepth(p+vec2(-.0004,.0008),d);
  float distant=1.0;
  if(u[16].x>.5 && fade>.0){
    vec2 other=shadowUV(proj.xy/6.0)+vec2(1.0,0.0);
    distant=mix(compareDepth(other,d-.001),1.0,smoothstep(5.1,5.98,border));
  }
  return mix(shadow*.25,distant,fade);
`
const reflection=`
  float major=max(.001,max(abs(r.x),abs(r.z)));
  float side=r.z;
  float index=.0;
  if(abs(r.x)>=abs(r.z)){
    if(r.x<.0){index=2.0;side=-r.z;}
  }else if(r.z>.0){index=1.0;side=-r.x;}
  else{index=3.0;side=r.x;}
  vec2 coord=clamp(vec2(side,r.y)/major*.5+vec2(.5),vec2(.006),vec2(.994));
  vec4 c=readProbe(vec2((coord.x+index)*.25,coord.y));
  return vec4(c.rgb,c.a*(1.0-smoothstep(.62,1.14,abs(r.y)/major)));
`
const capture=`
  vec3 q=world-u[17].xyz;
  float f=dot(q.xz,u[18].xy);
  float side=dot(q.xz,vec2(-u[18].y,u[18].x));
  return vec4(side,q.y,f-3.0,f);
`
const wgUniform=`@group(0) @binding(0) var<uniform> u: array<vec4f,${uniformFloats/4}>;`
const glUniform=`uniform vec4 u[${uniformFloats/4}];`
export const wgVertex=wgUniform+`
struct V {
  @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) uv: vec2f,
  @location(2) @interpolate(flat) layer: f32,
  @location(3) @interpolate(flat) face: vec4f,
  @location(4) @interpolate(flat) role: f32,
  @location(5) motion: vec2f,
  @location(6) shell: vec4f,
}
fn lightSpace(world:vec3f)->vec3f{${body(lightSpace,true)}}
@vertex fn vertex(@location(0) pos: vec3f,@location(1) tex: vec3f,@location(2) corner: vec2f,
    @location(3) face: vec4f,@location(4) mx: vec4f,@location(5) my: vec4f,
    @location(6) mz: vec4f,@location(7) role: vec4f)->V{
  ${body(vertexMath,true).replaceAll('int(','i32(')}
  var o: V;
  o.clip=vec4f(screen,d-nearClip,d);
  o.world=world;o.uv=atlasUV.xy;o.layer=atlasUV.z;o.face=face;o.role=role.x;o.motion=motion;o.shell=surfaceData;
  return o;
}`
// Far tree silhouettes face the light in its pass, even when the player
// looks back. Otherwise a camera turn rotates the shadows on the road.
const shadowTrees=source=>source.replace('axis: vec2f =u[1].xz','axis: vec2f =vec2f(.38,.52)')
  .replace('vec2 axis=u[1].xz','vec2 axis=vec2(.38,.52)')
export const wgShadow=shadowTrees(wgVertex).replace('vec4f(screen,d-nearClip,d)','vec4f(lightSpace(world),1.0)')+`
@group(0) @binding(1) var atlas:texture_2d_array<f32>;
@group(0) @binding(2) var linear:sampler;
@fragment fn alpha(v:V){
  if(textureSampleLevel(atlas,linear,v.uv,i32(v.layer),0.0).a<.45){discard;}
}`
// The low-resolution reflection probe needs the broad transition only.
const winterProbe=`
  if(u[6].z==7.0 && face.z>.0 && face.y>=71.0){
    float snow=smoothstep(-220.0,155.0,world.y-${snowLine.toFixed(1)});
    if(face.y==74.0){
      c=mix(c,probeColor(uv,floor(shell.y+.5)),smoothstep(.16,.76,shell.x));
      snow*=1.0-.85*smoothstep(.59,1.0,shell.x);
    }
    c=mix(c,probeColor(uv,face.z),snow);
  }
`
export const wgCapture=wgUniform+'fn capture(world:vec3f)->vec4f{'+body(capture,true)+'}'+
  wgVertex.slice(wgUniform.length).replace('vec4f(screen,d-nearClip,d)','capture(world)')+`
@group(0) @binding(1) var atlas:texture_2d_array<f32>;
@group(0) @binding(2) var linear:sampler;
fn probeColor(uv:vec2f,l:f32)->vec4f{return textureSampleLevel(atlas,linear,uv,i32(l),1.);}
@fragment fn snapshot(v:V)->@location(0) vec4f{
  let uv=v.uv;let world=v.world;let face=v.face;let shell=v.shell;
  var c=probeColor(uv,v.layer);
  ${body(winterProbe,true)}
  if(c.a<.45){discard;}
  return vec4f(c.rgb,1.);
}`
export const wgScene=wgVertex+`
@group(0) @binding(1) var atlas:texture_2d_array<f32>;
@group(0) @binding(2) var linear:sampler;
@group(0) @binding(3) var detailMap:texture_2d_array<f32>;
@group(0) @binding(4) var panorama:texture_2d<f32>;
@group(0) @binding(5) var sunDepth:texture_depth_2d;
@group(0) @binding(6) var pcf:sampler_comparison;
@group(0) @binding(7) var probeImage:texture_2d<f32>;
@group(0) @binding(8) var lightFilter:sampler;
fn sprayColor(uv:vec2f,l:f32)->vec4f{
  return textureSampleLevel(atlas,lightFilter,uv,i32(l),1.);
}
fn bakedLight(p:vec2f)->vec3f{
  return textureSampleLevel(atlas,lightFilter,fract(p),i32(floor(p.x)),0.).rgb*(255./64.);
}
fn readProbe(p:vec2f)->vec4f{return textureSampleLevel(probeImage,lightFilter,vec2f(p.x,1.-p.y),0.);}
fn reflection(r:vec3f)->vec4f{${body(reflection,true)}}
fn sampleColor(uv:vec2f,l:f32,a:vec2f,b:vec2f)->vec4f{return textureSampleGrad(atlas,linear,uv,max(0,i32(l)),a,b);}
fn sampleDetail(uv:vec2f,l:f32,a:vec2f,b:vec2f)->vec4f{return textureSampleGrad(detailMap,linear,uv,max(0,i32(l)),a,b);}
fn environment(r:vec3f)->vec3f{return textureSampleLevel(panorama,linear,vec2f(atan2(r.z,r.x)*.159155,r.y*.49+.5),0.0).rgb;}
fn hash2(coord:vec2f)->f32{${body(hash,true)}}
fn valueNoise(coord:vec2f)->f32{${body(noise,true)}}
fn snowCover(world:vec3f,uv:vec2f,kind:f32,uphill:f32)->f32{${body(snowCover,true)}}
fn skyColor(ray:vec3f)->vec3f{${body(skyColor,true)}}
fn shadowUV(p:vec2f)->vec2f{return p*vec2f(.5,-.5)+vec2f(.5);}
fn compareDepth(p:vec2f,d:f32)->f32{return textureSampleCompareLevel(sunDepth,pcf,p*vec2f(.5,1.),d);}
fn visibility(world:vec3f)->f32{${body(visibility,true)}}
@fragment fn pixel(v:V)->@location(0) vec4f{
  let shell=v.shell;let world=v.world;let uv=v.uv;let layer=v.layer;let face=v.face;let role=v.role;let motion=v.motion*vec2f(1.,-1.);
  ${body(shading,true).replaceAll('int j=0','var j=0').replaceAll('int(','i32(')
    .replaceAll('inverseRoot','inverseSqrt').replace(/(diff|uv)X\(/g,'dpdx(').replace(/(diff|uv)Y\(/g,'dpdy(')}
}`
const glVarying=`
out vec4 vShell;
out vec3 vWorld;
out vec2 vUV;
flat out float vLayer;
flat out float vRole;
flat out vec4 vFace;
out vec2 vMotion;
`
export const glVertex=glUniform+glVarying+`
layout(location=0) in vec3 pos;
layout(location=1) in vec3 tex;
layout(location=2) in vec2 corner;
layout(location=3) in vec4 face;
layout(location=4) in vec4 mx;
layout(location=5) in vec4 my;
layout(location=6) in vec4 mz;
layout(location=7) in vec4 role;
vec3 lightSpace(vec3 world){${lightSpace}}
void main(){
  ${vertexMath}
  gl_Position=vec4(screen,d-2.0*nearClip,d);
  vWorld=world;vShell=surfaceData;vUV=atlasUV.xy;vLayer=atlasUV.z;vRole=role.x;vFace=face;vMotion=motion;
}`
export const glShadow=shadowTrees(glVertex).replace('gl_Position=vec4(screen,d-2.0*nearClip,d);',
 'vec3 light=lightSpace(world);gl_Position=vec4(light.xy,light.z*2.-1.,1.);')
export const glAlpha=`precision highp float;
in vec2 vUV;
flat in float vLayer;
uniform highp sampler2DArray atlas;
void main(){if(textureLod(atlas,vec3(vUV,vLayer),0.).a<.45)discard;}`
export const glCapture=glVertex.replace('void main(){','vec4 capture(vec3 world){'+capture+'}void main(){')
  .replace('gl_Position=vec4(screen,d-2.0*nearClip,d);','gl_Position=capture(world);gl_Position.z-=3.;')
export const glSnapshot='precision highp float;'+glUniform+`
in vec2 vUV;in vec3 vWorld;in vec4 vShell;flat in vec4 vFace;flat in float vLayer;uniform highp sampler2DArray atlas;
out vec4 pixel;
vec4 probeColor(vec2 uv,float l){return textureLod(atlas,vec3(uv,l),1.);}
void main(){
  vec2 uv=vUV;vec3 world=vWorld;vec4 face=vFace;vec4 shell=vShell;
  vec4 c=probeColor(uv,vLayer);
  ${winterProbe}
  if(c.a<.45)discard;
  pixel=vec4(c.rgb,1.);
}`
export const glScene='precision highp float;'+glUniform+glVarying.replaceAll('out ','in ')+`
uniform highp sampler2DArray atlas,detailMap;
vec4 sprayColor(vec2 uv,float l){
  vec2 texel=uv*128.-.5;
  ivec3 a=ivec3(clamp(floor(texel),vec2(.0),vec2(126.0)),l);
  vec2 f=fract(texel);
  vec4 lo=mix(texelFetch(atlas,a,1),texelFetch(atlas,a+ivec3(1,0,0),1),f.x);
  vec4 hi=mix(texelFetch(atlas,a+ivec3(0,1,0),1),texelFetch(atlas,a+ivec3(1,1,0),1),f.x);
  return mix(lo,hi,f.y);
}
vec3 bakedLight(vec2 p){
  vec2 texel=fract(p)*256.-.5;
  ivec3 a=ivec3(floor(texel),floor(p.x));
  vec2 f=fract(texel);
  vec3 lo=mix(texelFetch(atlas,a,0).rgb,texelFetch(atlas,a+ivec3(1,0,0),0).rgb,f.x);
  vec3 hi=mix(texelFetch(atlas,a+ivec3(0,1,0),0).rgb,texelFetch(atlas,a+ivec3(1,1,0),0).rgb,f.x);
  return mix(lo,hi,f.y)*(255./64.);
}
uniform highp sampler2D panorama,probeImage;
vec4 readProbe(vec2 p){return textureLod(probeImage,p,0.);}
vec4 reflection(vec3 r){${reflection}}
uniform highp sampler2DShadow sunDepth;
out vec4 pixel;
vec4 sampleColor(vec2 uv,float l,vec2 a,vec2 b){return textureGrad(atlas,vec3(uv,max(0.,l)),a,b);}
vec4 sampleDetail(vec2 uv,float l,vec2 a,vec2 b){return textureGrad(detailMap,vec3(uv,max(0.,l)),a,b);}
vec3 environment(vec3 r){return textureLod(panorama,vec2(atan(r.z,r.x)*.159155,r.y*.49+.5),0.).rgb;}
float hash2(vec2 coord){${hash}}
float valueNoise(vec2 coord){${noise}}
float snowCover(vec3 world,vec2 uv,float kind,float uphill){${snowCover}}
vec3 skyColor(vec3 ray){${skyColor}}
vec3 lightSpace(vec3 world){${lightSpace}}
vec2 shadowUV(vec2 p){return p*.5+vec2(.5);}
float compareDepth(vec2 p,float d){return texture(sunDepth,vec3(p*vec2(.5,1.),d));}
float visibility(vec3 world){${visibility}}
vec4 shade(vec4 shell,vec3 world,vec2 uv,float layer,vec4 face,float role,vec2 motion){
  ${shading.replaceAll('inverseRoot','inversesqrt').replace(/(diff|uv)X\(/g,'dFdx(').replace(/(diff|uv)Y\(/g,'dFdy(')}
}
void main(){pixel=shade(vShell,vWorld,vUV,vLayer,vFace,vRole,vMotion);}
`

// Quarter-resolution bright pass, then a soft tent filter. Depth is reconstructed
// using the same near plane as the projection. Opposite taps cancel planar slopes.
const bright=`
  vec3 c=picture(uv+vec2(.00078,.00125))+picture(uv-vec2(.00078,.00125))+
    picture(uv+vec2(.00078,-.00125))+picture(uv+vec2(-.00078,.00125));
  c*=.25;
  return vec4(c*smoothstep(.71,.99,max(c.r,max(c.g,c.b))),1.0);
`
const occlusion=`
  float a=depthAt(uv+offset);
  float b=depthAt(uv-offset);
  float scale=1.0/max(2.0,z*.014);
  float x=(z-a)*scale;
  float y=(z-b)*scale;
  return clamp(x+y-.11,0.0,1.0)*(1.0-smoothstep(3.0,14.0,max(abs(x),abs(y))));
`
const lightning=`if(u[17].w>.0){rgb=mix(rgb,vec3(1.0),u[17].w);}
  if(u[17].w<.0){rgb=mix(rgb,vec3(.133,.133,.192),-u[17].w);}`
const finish=`
  if(u[56].x>.5){
    vec3 rgb=picture(uv);
    ${lightning}
    return vec4(rgb,1.0);
  }
  vec2 stepUV=vec2(1.0/1280.0,1.0/800.0);
  float z=depthAt(uv);
  vec2 pos=topOrigin(uv);
  float heat=.0;
  vec2 warped=uv;
  if(u[6].z==1.0 && u[4].a<.5){
    float breeze=u[0].w;
    vec2 shimmer=vec2(sin(uv.y*156.0-5.0*breeze)+.32*cos(uv.x*92.0+4.0*breeze),.22*sin(uv.x*124.0-4.5*breeze));
    warped+=stepUV*.88*smoothstep(510.0,1390.0,z)*shimmer;
  }
  for(int j=0;j<12;j++){
    if(float(j)>=u[16].w){break;}
    vec4 jet=u[44+j];
    vec2 delta=(pos-jet.xy)*vec2(1.6,.72)/jet.w;
    if(z>jet.z-12.0){heat+=1.0-smoothstep(.08,1.0,dot(delta,delta));}
  }
  if(heat>.001){
    float t=u[0].w;
    vec2 wiggle=vec2(sin(uv.y*253.0+uv.x*53.0-17.0*t),cos(uv.x*170.0+uv.y*131.0+t*11.0));
    warped+=stepUV*min(heat,1.0)*wiggle*2.9;
  }
  float ao=pairAO(uv,vec2(4.0,0.0)*stepUV,z)+pairAO(uv,vec2(0.0,4.0)*stepUV,z)+
    pairAO(uv,vec2(8.0,8.0)*stepUV,z)+pairAO(uv,vec2(-8.0,8.0)*stepUV,z);
  // Occlusion belongs to the surface underneath the fog.
  float fog=smoothstep(1380.0,3600.0,z)+u[6].y*.35*smoothstep(200.0,1800.0,z);
  ao*=1.0-smoothstep(.0,.92,fog);
  vec3 bloom=halo(uv)*.2;
  for(int j=0;j<4;j++){
    float angle=float(j)*1.57079633;
    vec2 dir=vec2(cos(angle),sin(angle));
    bloom+=.13*halo(uv+stepUV*dir*6.0)+.07*halo(uv+stepUV*vec2(dir.x-dir.y,dir.x+dir.y)*11.0);
  }
  vec3 scene=picture(warped);
  float limit=1.0-smoothstep(.55,1.0,max(scene.r,max(scene.g,scene.b)));
  vec3 rgb=scene*(1.0-.035*ao*limit)+bloom*(.12+.27*u[4].a)*limit;
  float gray=dot(rgb,vec3(.2126,.7152,.0722));
  rgb=mix(vec3(gray),rgb,u[5].a)*u[5].rgb;
  rgb=(rgb-vec3(.45))*u[6].x+vec3(.45);
  vec3 shoulder=max(rgb-vec3(.80),vec3(0.0));
  rgb=min(rgb,vec3(.80))+shoulder/(vec3(1.0)+shoulder*2.35);
  ${lightning}
  return vec4(clamp(rgb,vec3(0.0),vec3(1.0)),1.0);
`
export const wgPost=wgUniform+`
@group(0) @binding(1) var image:texture_2d<f32>;
@group(0) @binding(2) var filtering:sampler;
@group(0) @binding(3) var blurred:texture_2d<f32>;
@group(0) @binding(4) var depthTex:texture_depth_multisampled_2d;
@vertex fn full(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
  return vec4f(f32(i&1u)*4.-1.,f32(i>>1u)*4.-1.,0.,1.);
}
fn topOrigin(p:vec2f)->vec2f{return p;}
fn picture(p:vec2f)->vec3f{return textureSampleLevel(image,filtering,p,0.).rgb;}
fn halo(p:vec2f)->vec3f{return textureSampleLevel(blurred,filtering,p,0.).rgb;}
fn depthAt(p:vec2f)->f32{
  let coord=clamp(vec2i(p*vec2f(1280,800)),vec2i(0),vec2i(1279,799));
  return 8./max(.001,1.-textureLoad(depthTex,coord,0));
}
fn pairAO(uv:vec2f,offset:vec2f,z:f32)->f32{${body(occlusion,true)}}
@fragment fn extract(@builtin(position) p:vec4f)->@location(0) vec4f{
  let uv=p.xy/vec2f(320,200);
  ${body(bright,true)}
}
@fragment fn grade(@builtin(position) p:vec4f)->@location(0) vec4f{
  let uv=p.xy/vec2f(1280.,u[56].w);
  ${body(finish,true).replaceAll('int j=0','var j=0')}
}`
export const glFull=`out vec2 vUV;
void main(){vUV=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.;gl_Position=vec4(vUV*2.-1.,0.,1.);}`
const glPost='precision highp float;'+glUniform+`
in vec2 vUV;
out vec4 pixel;
uniform highp sampler2D image,blurred,depthTex;
vec2 topOrigin(vec2 p){return vec2(p.x,1.-p.y);}
vec3 picture(vec2 uv){return texture(image,uv).rgb;}
vec3 halo(vec2 uv){return texture(blurred,uv).rgb;}
float depthAt(vec2 uv){return 8./max(.001,1.-texture(depthTex,uv).r);}
float pairAO(vec2 uv,vec2 offset,float z){${occlusion}}
`
export const glBright=glPost+`vec4 extract(vec2 uv){${bright}}void main(){pixel=extract(vUV);}`
export const glGrade=glPost+`vec4 grade(vec2 uv){${finish}}void main(){pixel=grade(vUV);}`
