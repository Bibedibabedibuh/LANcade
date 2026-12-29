// The source canvas remains the game's drawing surface and mouse target.
// The same post-processing pass is used for the preview and the playfield.
;(()=>{
const vertex=`
attribute vec2 point;
varying vec2 uv;
void main(){
  uv=point*vec2(.5,-.5)+.5;
  gl_Position=vec4(point,0.,1.);
}`
const fragment=`
precision highp float;
varying vec2 uv;
uniform sampler2D frame;
uniform vec2 src, dest;
uniform vec4 optics, tone, edge;
uniform float time;
vec3 palette(vec3 c){
  float y=dot(c,vec3(.299,.587,.114));
  if(edge.z==1.){
    if(y<.23)return vec3(.059,.22,.059);
    if(y<.48)return vec3(.19,.38,.19);
    if(y<.72)return vec3(.55,.67,.06);
    return vec3(.75,.85,.23);
  }
  if(edge.z==2.)return vec3(1.,.61,.12)*y*1.22;
  if(edge.z==3.){
    // Six intensity levels per channel plus the VGA greyscale ramp.
    if(max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b))<.055)return vec3(floor(y*31.+.5)/31.);
    return floor(c*5.+.5)/5.;
  }
  return c;
}
void main(){
  vec2 p=uv*2.-1.;
  vec2 at=uv+optics.z*.036*p*(dot(p,p)-.65);
  if(min(at.x,at.y)<0.||max(at.x,at.y)>1.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
  vec2 px=at*src;
  vec2 nearest=(floor(px)+.5)/src;
  // At integer zoom hold each texel, interpolate only at boundaries.
  vec2 scale=max(vec2(1.),floor(dest/src));
  vec2 sharp=nearest+clamp((fract(px)-.5)*scale,vec2(-.5),vec2(.5))/src;
  vec2 pos=tone.w<.5?mix(nearest,sharp,tone.w*2.):mix(sharp,at,2.*tone.w-1.);
  vec4 sample0=texture2D(frame,pos);
  vec3 c=sample0.rgb;
  if(optics.w>0.){
    vec2 shift=vec2(optics.w*3./dest.x,0.)*(.25+dot(p,p));
    c.r=texture2D(frame,pos+shift).r;
    c.b=texture2D(frame,pos-shift).b;
  }
  if(optics.y>0.){
    vec2 d=max(1./src,2.4/dest);
    vec3 glow=(texture2D(frame,at+d).rgb+texture2D(frame,at-d).rgb+
      texture2D(frame,at+vec2(d.x,-d.y)).rgb+texture2D(frame,at+vec2(-d.x,d.y)).rgb)*.25;
    c+=optics.y*glow*glow*(1.-c)*1.6;
  }
  c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,tone.x);
  c=palette(clamp(((c-.5)*tone.y+.5)*tone.z,0.,1.));
  c*=1.-edge.x*.84*smoothstep(.15,1.9,dot(p,p));
  c*=1.-optics.x*.54*(.5+.5*cos(gl_FragCoord.y*3.14159265*.666667));
  if(edge.y>0.)c+=edge.y*.19*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))+time))-.5);
  gl_FragColor=vec4(c,sample0.a);
}`

function gpu(canvas){
  const gl=canvas.getContext('webgl',{antialias:false,depth:false,stencil:false,premultipliedAlpha:false})
  if(!gl)return
  const program=gl.createProgram()
  for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,code);gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const point=gl.getAttribLocation(program,'point')
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
  gl.enableVertexAttribArray(point)
  gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  const [src,dest,optics,tone,edge,time]=['src','dest','optics','tone','edge','time'].map(k=>gl.getUniformLocation(program,k))
  return (image,s,w,h,t)=>{
    if(gl.isContextLost())throw Error('WebGL context lost')
    gl.viewport(0,0,w,h)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
    gl.uniform2f(src,image.naturalWidth||image.width,image.naturalHeight||image.height)
    gl.uniform2f(dest,w,h)
    gl.uniform4f(optics,s.lines/100,s.glow/100,s.curve/100,s.fringe/100)
    gl.uniform4f(tone,s.sat/100,s.contrast/100,s.light/100,s.smooth/100)
    gl.uniform4f(edge,s.shade/100,s.noise/100,s.palette,0)
    gl.uniform1f(time,(Math.floor(t/65)%100)*.128)
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
}

// Reduced-resolution software path for machines without WebGL.
function software(canvas){
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  const greens=[[15,56,15],[48,97,48],[140,171,15],[191,217,59]]
  return (image,s,w,h)=>{
    ctx.clearRect(0,0,w,h)
    ctx.imageSmoothingEnabled=s.smooth>=50
    ctx.filter='saturate('+s.sat+'%) contrast('+s.contrast+'%) brightness('+s.light+'%)'
    ctx.drawImage(image,0,0,w,h)
    ctx.filter='none'
    if(s.glow){
      ctx.globalCompositeOperation='screen';ctx.globalAlpha=s.glow/150;ctx.filter='blur(2px)'
      ctx.drawImage(canvas,0,0);ctx.globalAlpha=1;ctx.filter='none';ctx.globalCompositeOperation='source-over'
    }
    const pixels=ctx.getImageData(0,0,w,h),a=pixels.data
    const raw=s.curve||s.fringe?a.slice():a,shift=Math.round(s.fringe*w/36000)
    for(let y=0,i=0;y<h;y++){
      const v=y*2/h-1,scan=1-(y%3===0?s.lines*.005:0)
      for(let x=0;x<w;x++,i+=4){
        const u=x*2/w-1,r=u*u+v*v,k=s.curve*.00036*(r-.65)
        const X=x+Math.round(u*k*w),Y=y+Math.round(v*k*h)
        if(X<0||X>=w||Y<0||Y>=h){a[i]=a[i+1]=a[i+2]=0;a[i+3]=255;continue}
        const j=4*(X+Y*w)
        let red=raw[j+4*Math.min(shift,w-X-1)],green=raw[j+1],blue=raw[j+2-4*Math.min(shift,X)]
        const l=.299*red+.587*green+.114*blue
        if(s.palette===1)[red,green,blue]=greens[Math.min(3,l>>6)]
        if(s.palette===2){red=l*1.22;green=l*.74;blue=l*.15}
        if(s.palette===3){red=Math.round(red/51)*51;green=Math.round(green/51)*51;blue=Math.round(blue/51)*51}
        const f=scan*(1-s.shade*.004*r),n=s.noise?(Math.random()-.5)*s.noise*.48:0
        a[i]=red*f+n;a[i+1]=green*f+n;a[i+2]=blue*f+n;a[i+3]=raw[j+3]
      }
    }
    ctx.putImageData(pixels,0,0)
  }
}
window.retroSurface=function(doc){
  let canvas=doc.createElement('canvas'),draw
  try{draw=gpu(canvas)}catch(err){console.warn(err);canvas=doc.createElement('canvas')}
  const accelerated=!!draw
  draw??=software(canvas)
  canvas.setAttribute('aria-hidden','true')
  canvas.dataset.retroSurface=accelerated?'webgl':'software'
  let budget=accelerated?2304000:320000,slow=0,last=0
  return {canvas,accelerated,
    paint(image,s,width,height,t,force=false){
      if(!force&&t-last<(accelerated?0:45))return
      if(!force&&last&&accelerated){
        slow=t-last>30?slow+1:Math.max(0,slow-2)
        if(slow>=15){budget=Math.max(520000,Math.floor(budget*.68));slow=0}
      }
      last=t
      const scale=Math.min(devicePixelRatio,Math.sqrt(budget/(width*height)),4096/Math.max(width,height))
      const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale))
      if(canvas.width!==w)canvas.width=w
      if(canvas.height!==h)canvas.height=h
      draw(image,s,w,h,t)
    },
    dispose(){
      canvas.remove()
      if(accelerated)canvas.getContext('webgl').getExtension('WEBGL_lose_context')?.loseContext()
    }
  }
}
})()

