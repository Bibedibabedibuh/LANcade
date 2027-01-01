// Bake a two-second loop once. No GL readbacks in the battle loop.
const width=192,height=96,count=48,cols=8
const fragment=`
precision highp float;
void main(){
 vec2 p=vec2(gl_FragCoord.x,576.-gl_FragCoord.y)*.5;
 vec2 cell=floor(p/vec2(96.,48.));
 float t=(cell.x+cell.y*8.)*6.2831853/48.;
 vec2 v=mod(p,vec2(96.,48.))/vec2(48.,24.)-1.;
 float r=length(v),a=atan(v.y,v.x);
 float wave=sin(a*5.-3.*t+r*5.)*.044+sin(3.*a+2.*t)*.059;
 float ridge=r-.53-wave;
 float tongues=pow(.5+.5*cos(a*18.-t*3.+r*3.+wave*4.),9.);
 float flicker=.54+.46*sin(a*7.+t*4.);
 float ray=tongues*exp(-20.*ridge*ridge)*(.5+flicker);
 float embers=pow(.5+.5*sin(a*27.+t*5.),22.)*exp(-680.*pow(abs(r-.79-wave),2.));
 float core=exp(-92.*abs(ridge))*(.6+.4*sin(a*4.-t*3.));
 float mist=exp(-10.*ridge*ridge)*(.46+.12*sin(2.*t));
 vec3 rgb=vec3(1.,.34,.04)*mist+vec3(1.,.78,.26)*(core+ray)+vec3(1.,.96,.68)*embers;
 gl_FragColor=vec4(rgb*(1.-smoothstep(.85,1.,r)),1.);
}`
let atlas
function createAtlas(){
 const cv=document.createElement('canvas')
 cv.width=cols*width;cv.height=count/cols*height
 const c=cv.getContext('2d')
 const gpu=document.createElement('canvas')
 gpu.width=cv.width;gpu.height=cv.height
 const gl=gpu.getContext('webgl',{alpha:false,antialias:false})
 if(gl){
  const program=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(type)
   gl.shaderSource(shader,src);gl.compileShader(shader)
   gl.attachShader(program,shader)
  }
  gl.linkProgram(program)
  if(gl.getProgramParameter(program,gl.LINK_STATUS)){
   gl.useProgram(program)
   const p=gl.getAttribLocation(program,'p')
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
   gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0)
   gl.drawArrays(gl.TRIANGLES,0,3)
   if(!gl.isContextLost()){
    c.drawImage(gpu,0,0)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return cv
   }
  }
 }
 // Hardware acceleration can be disabled on LAN clients.
 for(let i=0;i<count;i++){
  const t=i*Math.PI*2/count
  c.setTransform(2,0,0,1,(i%cols+.5)*width,(Math.floor(i/cols)+.5)*height)
  const light=c.createRadialGradient(0,0,5,0,0,45)
  light.addColorStop(0,'#ff760010');light.addColorStop(.5,'#ff901589');light.addColorStop(1,'#ff580000')
  c.fillStyle=light;c.fillRect(-45,-45,90,90)
  for(let j=0;j<20;j++){
   c.rotate(Math.PI/10)
   c.fillStyle='#ffcc5e';c.fillRect(15+4*Math.sin(t*3+j),-1,15+6*Math.cos(t*2+j*4),2)
   c.fillStyle='#ffefa4';c.fillRect(30+7*Math.sin(t*4+j),-1,2,2)
  }
 }
 return cv
}
export function bossAura(c,x,y,size,now,reduced){
 atlas??=createAtlas()
 const i=reduced?0:Math.floor(now*count/2000)%count
 c.save()
 c.globalCompositeOperation='lighter'
 c.drawImage(atlas,i%cols*width,Math.floor(i/cols)*height,width,height,Math.round(x-size),Math.round(y-size/2),size*2,size)
 c.restore()
}
