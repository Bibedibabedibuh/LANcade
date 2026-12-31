import * as T from '../triggerfriends/three.module.min.js'

// Shallow shelves along the piles, deeper water in the fairway. Animate
// highlights in world space so they stay anchored when the camera pans.
export function canal(chartWidth=0,coast=null,snow=false){
 const geo=new T.PlaneGeometry(chartWidth?chartWidth*2.5:44,chartWidth?chartWidth*2.5:1040)
 geo.rotateX(-Math.PI/2)
 const tide={value:0}
 const material=new T.ShaderMaterial({
  uniforms:{tide,winter:{value:snow},chartWidth:{value:chartWidth},shore:{value:coast}},vertexShader:`
   varying vec2 p;
   void main(){
    p=position.xz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec2 p;
   uniform float tide,chartWidth;
   uniform bool winter;
   uniform sampler2D shore;
   float random(vec2 a){
    vec3 h=fract(a.xyx*vec3(.1031,.1030,.0973));
    h+=dot(h,h.yzx+33.33);
    return fract((h.x+h.y)*h.z);
   }
   float ripple(vec2 a){
    vec2 i=floor(a),f=fract(a);
    vec2 u=f*f*(3.-2.*f);
    return mix(mix(random(i),random(i+vec2(1,0)),u.x),
      mix(random(i+vec2(0,1)),random(i+1.),u.x),u.y);
   }
   void main(){
    float t=tide;
    vec2 a=abs(p);
    float island=max(a.x-11.,a.y-10.);
    float edge=min(min(20.8-a.x,island),max(a.x-4.,abs(a.y-45.5)-5.));
    if(chartWidth>0.){
     float band=texture2D(shore,.5+vec2(p.x,-p.y)/chartWidth).r;
     // Avoid stretching the last texel (e.g. a moored ship) out to sea.
     band*=1.-smoothstep(chartWidth*.5,chartWidth*.5+7.,a.x);
     edge=13.*pow(1.-band,2.4);
    }
    float pattern=ripple(p*.45+vec2(0,t*.12));
    float w=ripple(p*vec2(.95,4.1)+pattern+vec2(t*.3,-t*.58));
    float d=edge+pattern*.83+w*.58;
    vec3 water=mix(vec3(.13,.57,.53),vec3(.046,.235,.293),smoothstep(.2,12.,d));
    water+=vec3(.03,.085,.076)*(ripple(p*.23)+pattern-.88);
    water+=vec3(.15,.24,.21)*smoothstep(.8,1.,1.-abs(d-1.6)*.18)*.44;
    float glint=smoothstep(.76,.97,w)*(.1+.65*ripple(p*.29-t*.13));
    water+=glint*vec3(.74,.85,.77);
    float foam=1.-smoothstep(.44,1.35,d);
    foam+=.64*(1.-smoothstep(.03,.17,abs(d-1.48-.2*sin(t+p.y))))*smoothstep(.23,.74,pattern);
    water=mix(water,vec3(.75,.91,.77),clamp(foam,0.,1.));
    // Occlusion and broken reflections at the quay, barges and tugboats.
    if(chartWidth==0.){
    float quay=max(16.85-a.x,abs(a.y-23.)-11.3);
    float hull=p.x*p.y>0.?max(abs(a.x-13.)-3.5,abs(a.y-23.)-9.)
     :max(abs(a.x-13.4)-2.87,abs(a.y-23.)-6.55);
    float wet=min(quay,hull)+w*.42;
    water=mix(water,vec3(.39,.8,.71),.64*(1.-smoothstep(.0,.45,wet)));
    water=mix(water,vec3(.19,.225,.21),.6*(1.-smoothstep(.3,2.1,hull+pattern+w-.65)));
    water*=.49+.51*smoothstep(-.1,1.8,wet);
    float shade=min(min(abs(a.y-43.)-2.,a.y-3.),island);
    water*=.44+.56*smoothstep(-.4,1.35,shade+.38*w);
    }
    if(chartWidth>0.)water*=.8+.2*smoothstep(.35,2.3,d);
    if(winter){
     water=mix(water,vec3(.12,.28,.46),.42);
     float ice=1.-smoothstep(.85,2.4,d+1.6*ripple(p*.6));
     water=mix(water,vec3(.82,.92,1.),ice);
    }
    #ifdef HARBOR_LIGHTS
     water*=mix(vec3(1.),vec3(.20,.33,.68),ccNight);
     if(ccPower>0.){
      vec2 lights=localLight(p+vec2(w-.5,pattern-.5));
      water+=(lights.x*vec3(1.,.61,.24)+lights.y*vec3(.94,.88,.59))*(.21+.53*w);
     }
    #endif
    gl_FragColor=vec4(water,1.);
   }`
 })
 const mesh=new T.Mesh(geo,material)
 mesh.position.y=-1.85
 mesh.onBeforeRender=()=>{
  tide.value=document.documentElement.hasAttribute('data-reduced-effects')?0:performance.now()*.001
 }
 return mesh
}
