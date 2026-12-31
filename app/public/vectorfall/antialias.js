import * as T from '../triggerfriends/three.module.min.js'

// The retro path renders directly. Resolve only the 3D canvas, never the DOM
// instruments. Use one reusable full-screen triangle, no depth on the copy.
export function edgeFilter(renderer,mobile){
  const gl=renderer.getContext()
  const available=format=>Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)||[])
  const depth=available(gl.DEPTH_COMPONENT24)
  const supported=available(gl.SRGB8_ALPHA8).filter(n=>n>1&&n<=4&&depth.includes(n)).sort((a,b)=>a-b)
  const pass=new T.Scene(),camera=new T.Camera()
  const quad=new T.BufferGeometry()
  quad.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const source={value:null},texel={value:new T.Vector2()},smooth={value:false}
  const shader=new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:{source,texel,smoothEdges:smooth},
    vertexShader:`
      varying vec2 coord;
      void main(){coord=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      uniform sampler2D source;
      uniform vec2 texel;
      uniform bool smoothEdges;
      varying vec2 coord;
      float luma(vec3 c){return sqrt(dot(c,vec3(.299,.587,.114)));}
      vec3 fxaa(vec3 centre){
        vec2 d=texel*.75;
        float nw=luma(texture2D(source,coord+vec2(-d.x,d.y)).rgb);
        float ne=luma(texture2D(source,coord+d).rgb);
        float sw=luma(texture2D(source,coord-d).rgb);
        float se=luma(texture2D(source,coord+vec2(d.x,-d.y)).rgb);
        float y0=luma(centre);
        float lo=min(y0,min(min(nw,ne),min(sw,se)));
        float hi=max(y0,max(max(nw,ne),max(sw,se)));
        if(hi-lo<max(.05,hi*.14))return centre;
        vec2 axis=vec2(sw+se-nw-ne,ne+se-nw-sw);
        axis/=min(abs(axis.x),abs(axis.y))+max(.012,(ne+nw+sw+se)*.03125);
        vec2 stepUV=texel*clamp(axis,vec2(-5.),vec2(5.));
        vec3 a=.5*(texture2D(source,coord+stepUV/6.).rgb+texture2D(source,coord-stepUV/6.).rgb);
        vec3 b=.5*a+.25*(texture2D(source,coord+.5*stepUV).rgb+texture2D(source,coord-.5*stepUV).rgb);
        float y=luma(b);
        return mix(centre,(y<lo||y>hi)?a:b,.85);
      }
      void main(){
        // Pass and source have identical physical dimensions.
        vec3 c=texelFetch(source,ivec2(gl_FragCoord.xy),0).rgb;
        if(smoothEdges)c=fxaa(c);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }
    `})
  if(mobile){
    // No MSAA on this path. The source is single-level, so even divergent
    // edge taps can use explicit LOD 0 with the same bilinear footprint.
    shader.fragmentShader=shader.fragmentShader
      .replace('uniform bool smoothEdges;', 'vec3 tap(vec2 p){return textureLod(source,p,0.).rgb;}')
      .replaceAll(/texture2D\(source,(.*?)\)\.rgb/g,'tap($1)')
      .replace('if(smoothEdges)c=fxaa(c);','c=fxaa(c);')
      .replace('vec2 d=texel*.75;','vec2 d=offsetUV;')
      .replace('uniform vec2 texel;', 'uniform vec2 texel,offsetUV;')
    shader.uniforms.offsetUV={value:new T.Vector2()}
  }
  const screen=new T.Mesh(quad,shader)
  screen.frustumCulled=false;pass.add(screen)
  const discardDepth=[gl.DEPTH_ATTACHMENT]
  let target,failed=false
  function release(){
    target?.dispose();target=null;source.value=null
  }
  function draw(paint,w,h,quality,retro,preview,reduced=false){
    if(failed||(!preview&&(retro||quality===1))){
      // Keep at most one handheld target through a temporary retro toggle.
      if(!mobile||quality===1||failed)release()
      return paint()
    }
    // Identical still frames must resolve identically. Multisample edge
    // coverage can vary at overlapping light decals on desktop ANGLE.
    const samples=mobile||reduced?0:(preview||quality===2?supported.at(-1):supported[0])||0
    if(!target||target.width!==w||target.height!==h||target.samples!==samples){
      release()
      target=new T.WebGLRenderTarget(w,h,{samples,stencilBuffer:false,colorSpace:T.SRGBColorSpace})
      // Only colour is sampled. r160 honours this flag when resolving
      // multisampled targets. Leave depth testing in the world pass intact.
      if(samples&&T.REVISION==='160')renderer.properties.get(target).__ignoreDepthValues=true
      source.value=target.texture;texel.value.set(1/w,1/h);smooth.value=!samples
      if(mobile)shader.uniforms.offsetUV.value.copy(texel.value).multiplyScalar(.75)
      renderer.setRenderTarget(target)
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
        renderer.setRenderTarget(null);release();failed=true
        return paint()
      }
    }else renderer.setRenderTarget(target)
    let result
    try{
      result=paint()
      // Discard only the depth attachment of the still-bound scene FBO.
      // The display pass consumes colour and the next world pass clears depth.
      if(mobile&&renderer.getRenderTarget()===target)gl.invalidateFramebuffer(gl.FRAMEBUFFER,discardDepth)
    }finally{renderer.setRenderTarget(null)}
    renderer.render(pass,camera)
    return result
  }
  return {draw,prepare(){renderer.compile(pass,camera)},dispose(){release();quad.dispose();shader.dispose()}}
}

