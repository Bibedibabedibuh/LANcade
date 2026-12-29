import {materialMap,mipChain,environment} from './materials.js'
import {directions} from './scenery.js'
import {glCapture,glSnapshot,glVertex,glScene,glShadow,glAlpha,glFull,glBright,glGrade} from './shading.js'

// Same passes as the WebGPU path for guests using HTTP LAN addresses.
export function webgl(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false})
  if(!gl)throw Error('WebGPU / WebGL 2')
  const textures=[],programs=[],targets=[],buffers=[]
  const texture=()=>{const t=gl.createTexture();textures.push(t);return t}
  const buffer=()=>{const b=gl.createBuffer();buffers.push(b);return b}
  function program(vertex,fragment,units){
    const p=gl.createProgram()
    programs.push(p)
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const sh=gl.createShader(type)
      gl.shaderSource(sh,'#version 300 es\n'+src)
      gl.compileShader(sh)
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
      gl.attachShader(p,sh)
      gl.deleteShader(sh)
    }
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
    gl.useProgram(p)
    for(const [name,index] of Object.entries(units))gl.uniform1i(gl.getUniformLocation(p,name),index)
    const loc=gl.getUniformLocation(p,'u[0]')
    return u=>{gl.useProgram(p);if(loc)gl.uniform4fv(loc,u)}
  }
  const shade=program(glVertex,glScene,{atlas:0,detailMap:1,panorama:2,sunDepth:3,probeImage:7})
  const capture=program(glCapture,glSnapshot,{atlas:0})
  const shadow=program(glShadow,glAlpha,{atlas:0})
  const bright=program(glFull,glBright,{image:4})
  const grade=program(glFull,glGrade,{image:4,blurred:5,depthTex:6})
  const array=gl.TEXTURE_2D_ARRAY,flat=gl.TEXTURE_2D,fb=gl.FRAMEBUFFER
  function bind(unit,t,target=flat){
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(target,t)
  }
  function frame(w,h,colorUnit,depthUnit){
    const f=gl.createFramebuffer()
    targets.push(f)
    gl.bindFramebuffer(fb,f)
    for(const [unit,depth] of [[colorUnit,false],[depthUnit,true]]){
      if(unit==null)continue
      const t=texture()
      bind(unit,t)
      gl.texStorage2D(flat,1,depth?gl.DEPTH_COMPONENT24:gl.RGBA8,w,h)
      for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(flat,axis,gl.CLAMP_TO_EDGE)
      for(const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(flat,filter,unit===6||unit===8?gl.NEAREST:gl.LINEAR)
      if(unit===3)gl.texParameteri(flat,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
      gl.framebufferTexture2D(fb,depth?gl.DEPTH_ATTACHMENT:gl.COLOR_ATTACHMENT0,flat,t,0)
    }
    if(colorUnit==null){gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)}
    if(gl.checkFramebufferStatus(fb)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Turbo Rally WebGL framebuffer')
    return ()=>{gl.bindFramebuffer(fb,f);gl.viewport(0,0,w,h)}
  }
  const probe=frame(512,128,7,8)
  const sun=frame(2048,1024,null,3),view=frame(1280,800,4,6),bloom=frame(320,200,5,null)
  const geometry=buffer(),transforms=buffer(),fx=buffer(),atlas=texture(),details=texture(),env=texture()
  const vao=gl.createVertexArray()
  gl.bindVertexArray(vao)
  for(let i=0;i<8;i++)gl.enableVertexAttribArray(i)
  for(let i=4;i<8;i++)gl.vertexAttribDivisor(i,1)
  function vertices(b){
    gl.bindBuffer(gl.ARRAY_BUFFER,b)
    for(let i=0;i<4;i++)gl.vertexAttribPointer(i,[3,3,2,4][i],gl.FLOAT,false,48,[0,12,24,32][i])
    gl.bindBuffer(gl.ARRAY_BUFFER,transforms)
  }
  function issue({count,first,instance,instances=1}){
    for(let i=0;i<4;i++)gl.vertexAttribPointer(i+4,4,gl.FLOAT,false,64,instance*64+i*16)
    gl.drawArraysInstanced(gl.TRIANGLES,first,count,instances)
  }
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
  function upload(data,pages,track){
    gl.bindBuffer(gl.ARRAY_BUFFER,geometry)
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
    for(const [i,t] of [atlas,details].entries()){
      bind(i,t,array)
      // Premultiply only while reducing the colour atlas. Hardware mip
      // generation darkens translucent spray and cutouts on the LAN path.
      for(let level=0;level<(i?1:9);level++){
        const side=256>>level
        gl.texImage3D(array,level,gl.RGBA8,side,side,pages.length,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
      }
      pages.forEach((rgba,z)=>{
        const levels=i?[materialMap(rgba)]:mipChain(rgba,true)
        levels.forEach((pixels,level)=>{
          const side=256>>level
          gl.texSubImage3D(array,level,0,0,z,side,side,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        })
      })
      gl.texParameteri(array,gl.TEXTURE_MIN_FILTER,gl.NEAREST_MIPMAP_LINEAR)
      gl.texParameteri(array,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
      if(i)gl.generateMipmap(array)
    }
    bind(2,env)
    gl.texImage2D(flat,0,gl.RGBA8,256,128,0,gl.RGBA,gl.UNSIGNED_BYTE,environment(track))
    gl.texParameteri(flat,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  }
  function draw(rows,commands,u,casters,split,effects,far,probes){
    gl.bindVertexArray(vao)
    vertices(geometry)
    gl.bufferData(gl.ARRAY_BUFFER,rows,gl.DYNAMIC_DRAW)
    gl.enable(gl.DEPTH_TEST)
    gl.depthMask(true)
    if(probes.length){
      probe()
      gl.clearBufferfv(gl.COLOR,0,new Float32Array(4))
      gl.clear(gl.DEPTH_BUFFER_BIT)
    }
    for(let i=0;i<probes.length;i++){
      gl.viewport(i*128,0,128,128)
      u.set(directions[i],72)
      capture(u)
      probes[i].forEach(issue)
    }
    sun()
    gl.viewport(0,0,1024,1024)
    shadow(u)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.POLYGON_OFFSET_FILL)
    gl.polygonOffset(1.6,1)
    casters.forEach(issue)
    if(u[64]){
      gl.viewport(1024,0,1024,1024)
      u[31]=3072
      shadow(u)
      far.forEach(issue)
      u[31]=512
    }
    gl.disable(gl.POLYGON_OFFSET_FILL)
    view()
    shade(u)
    gl.clearColor(u[16],u[17],u[18],1)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.BLEND)
    for(let i=0;i<commands.length;i++){
      if(i===split)gl.depthMask(false)
      issue(commands[i])
    }
    if(effects.length){
      gl.depthMask(false)
      gl.bindBuffer(gl.ARRAY_BUFFER,fx)
      gl.bufferData(gl.ARRAY_BUFFER,effects,gl.STREAM_DRAW)
      vertices(fx)
      issue({count:effects.length/12,first:0,instance:rows.length/16-1})
    }
    gl.disable(gl.BLEND)
    gl.disable(gl.DEPTH_TEST)
    gl.bindVertexArray(null)
    bloom()
    bright(u)
    gl.drawArrays(gl.TRIANGLES,0,3)
    gl.bindFramebuffer(fb,null)
    gl.viewport(0,0,canvas.width,canvas.height)
    grade(u)
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
  return {draw,upload,close(){
    gl.deleteVertexArray(vao)
    targets.forEach(f=>gl.deleteFramebuffer(f))
    textures.forEach(t=>gl.deleteTexture(t))
    buffers.forEach(b=>gl.deleteBuffer(b))
    programs.forEach(p=>gl.deleteProgram(p))
  }}
}
