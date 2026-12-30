import {materialMap,mipChain,environment} from './materials.js'
import {fxCapacity} from './effects.js'
import {uniformFloats} from './alpine-tunnel.js'
import {directions} from './scenery.js'
import {wgCapture,wgShadow,wgScene,wgPost} from './shading.js'
import {webgl} from './webgl.js'

const width=1280,height=800
async function webgpu(canvas,device,lost){
  device.lost.then(info=>{if(info.reason!=='destroyed')lost()})
  device.addEventListener('uncapturederror',e=>console.error('Turbo Rally GPU',e.error.message))
  const ctx=canvas.getContext('webgpu'),format=navigator.gpu.getPreferredCanvasFormat()
  ctx.configure({device,format,alphaMode:'opaque'})
  const attributes=(first,formats,offsets)=>formats.map((format,i)=>({format,shaderLocation:first+i,offset:offsets[i]}))
  const buffers=[
    {arrayStride:48,attributes:attributes(0,['float32x3','float32x3','float32x2','float32x4'],[0,12,24,32])},
    {arrayStride:64,stepMode:'instance',attributes:attributes(4,Array(4).fill('float32x4'),[0,16,32,48])}
  ]
  const module=device.createShaderModule({code:wgScene})
  const sun=device.createShaderModule({code:wgShadow})
  const probe=device.createShaderModule({code:wgCapture})
  const post=device.createShaderModule({code:wgPost})
  const scene=(transparent)=>device.createRenderPipelineAsync({
    layout:'auto',vertex:{module,entryPoint:'vertex',buffers},
    fragment:{module,entryPoint:'pixel',targets:[{format:'rgba8unorm',blend:{
      color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},alpha:{srcFactor:'one',dstFactor:'zero'}
    }}]},depthStencil:{format:'depth24plus',depthWriteEnabled:!transparent,depthCompare:'less'},
    multisample:{count:4}
  })
  const screen=(entryPoint,target)=>device.createRenderPipelineAsync({
    layout:'auto',vertex:{module:post,entryPoint:'full'},
    fragment:{module:post,entryPoint,targets:[{format:target}]}
  })
  const [opaque,blend,shadow,bright,grade,capture]=await Promise.all([scene(false),scene(true),
    device.createRenderPipelineAsync({layout:'auto',vertex:{module:sun,entryPoint:'vertex',buffers},
      fragment:{module:sun,entryPoint:'alpha',targets:[]},
      depthStencil:{format:'depth24plus',depthWriteEnabled:true,depthCompare:'less',depthBias:1,depthBiasSlopeScale:1.6}}),
    screen('extract','rgba8unorm'),screen('grade',format),device.createRenderPipelineAsync({
      layout:'auto',vertex:{module:probe,entryPoint:'vertex',buffers},
      fragment:{module:probe,entryPoint:'snapshot',targets:[{format:'rgba8unorm'}]},
      depthStencil:{format:'depth24plus',depthWriteEnabled:true,depthCompare:'less'}
    })])
  const target=(format,w=width,h=height,sampleCount=1)=>device.createTexture({size:[w,h],format,sampleCount,
    usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}).createView()
  const color=target('rgba8unorm',width,height,4),depth=target('depth24plus',width,height,4)
  const resolved=target('rgba8unorm'),small=target('rgba8unorm',320,200),sunMap=target('depth24plus',2048,1024)
  const reflection=target('rgba8unorm',512,128),probeDepth=target('depth24plus',512,128)
  const buffer=(size,usage=GPUBufferUsage.VERTEX)=>device.createBuffer({size,usage:usage|GPUBufferUsage.COPY_DST})
  const transforms=buffer(8193*64),fx=buffer(fxCapacity*4),uniform=buffer(uniformFloats*4,GPUBufferUsage.UNIFORM)
  const extras=Array.from({length:5},()=>buffer(uniformFloats*4,GPUBufferUsage.UNIFORM))
  const global={buffer:uniform}
  const group=(pipeline,resources)=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
    entries:resources.flatMap((resource,binding)=>resource?[{binding,resource}]:[])})
  const linear=device.createSampler({minFilter:'linear',magFilter:'linear'})
  const pcf=device.createSampler({minFilter:'linear',magFilter:'linear',compare:'less-equal'})
  const extract=group(bright,[null,resolved,linear])
  const final=group(grade,[global,resolved,linear,small,depth])
  let geometry,texture,details,env,groups,sunGroup,aux
  function reset(){
    for(const entry of [geometry,texture,details,env])entry?.destroy()
    groups=sunGroup=aux=null
  }
  function upload(vertices,pages,track){
    reset()
    geometry=buffer(vertices.byteLength)
    device.queue.writeBuffer(geometry,0,vertices)
    const usage=GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING
    const atlas=()=>device.createTexture({size:[256,256,pages.length],mipLevelCount:9,format:'rgba8unorm',usage})
    texture=atlas()
    details=atlas()
    env=device.createTexture({size:[256,128],format:'rgba8unorm',usage})
    device.queue.writeTexture({texture:env},environment(track),{bytesPerRow:1024},[256,128])
    function write(dest,layer,levels){
      levels.forEach((rgba,mipLevel)=>{
        const side=256>>mipLevel
        device.queue.writeTexture({texture:dest,mipLevel,origin:[0,0,layer]},rgba,{bytesPerRow:side*4},[side,side])
      })
    }
    pages.forEach((rgba,z)=>{
      write(texture,z,mipChain(rgba,true))
      write(details,z,mipChain(materialMap(rgba),false))
    })
    const colorView=texture.createView({dimension:'2d-array'}),detailView=details.createView({dimension:'2d-array'})
    sunGroup=group(shadow,[global,colorView,linear])
    aux=extras.map((buffer,i)=>group(i===4?shadow:capture,[{buffer},colorView,linear]))
    const sampler=device.createSampler({addressModeU:'repeat',addressModeV:'repeat',mipmapFilter:'linear'})
    groups=[opaque,blend].map(pipe=>group(pipe,[global,colorView,sampler,detailView,env.createView(),sunMap,pcf,reflection,linear]))
  }
  const depthPass=view=>({view,depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'store'})
  function draw(rows,commands,u,casters,split,effects,far,probes){
    const sky=[u[16],u[17],u[18],1]
    device.queue.writeBuffer(transforms,0,rows)
    device.queue.writeBuffer(uniform,0,u)
    if(effects.length)device.queue.writeBuffer(fx,0,effects)
    const encoder=device.createCommandEncoder()
    if(probes.length){
      const probePass=encoder.beginRenderPass({colorAttachments:[{view:reflection,loadOp:'clear',storeOp:'store',clearValue:[0,0,0,0]}],
        depthStencilAttachment:depthPass(probeDepth)})
      probePass.setPipeline(capture)
      probePass.setVertexBuffer(0,geometry)
      probePass.setVertexBuffer(1,transforms)
      for(let i=0;i<4;i++){
        u.set(directions[i],72)
        device.queue.writeBuffer(extras[i],0,u)
        probePass.setViewport(i*128,0,128,128,0,1)
        probePass.setBindGroup(0,aux[i])
        for(const {count,first,instance,instances=1} of probes[i])probePass.draw(count,instances,first,instance)
      }
      probePass.end()
    }
    const light=encoder.beginRenderPass({colorAttachments:[],depthStencilAttachment:depthPass(sunMap)})
    light.setViewport(0,0,1024,1024,0,1)
    light.setPipeline(shadow)
    light.setBindGroup(0,sunGroup)
    light.setVertexBuffer(0,geometry)
    light.setVertexBuffer(1,transforms)
    for(const {count,first,instance,instances=1} of casters)light.draw(count,instances,first,instance)
    if(u[64]){
      u[31]=3072
      device.queue.writeBuffer(extras[4],0,u)
      u[31]=512
      light.setViewport(1024,0,1024,1024,0,1)
      light.setBindGroup(0,aux[4])
      for(const {count,first,instance,instances=1} of far)light.draw(count,instances,first,instance)
    }
    light.end()
    const pass=encoder.beginRenderPass({colorAttachments:[{view:color,resolveTarget:resolved,
      clearValue:sky,loadOp:'clear',storeOp:'discard'}],depthStencilAttachment:depthPass(depth)})
    pass.setVertexBuffer(0,geometry)
    pass.setVertexBuffer(1,transforms)
    for(let i=0;i<2;i++){
      pass.setPipeline(i?blend:opaque)
      pass.setBindGroup(0,groups[i])
      for(let j=i?split:0;j<(i?commands.length:split);j++){
        const {count,first,instance,instances=1}=commands[j]
        pass.draw(count,instances,first,instance)
      }
    }
    if(effects.length){
      pass.setVertexBuffer(0,fx)
      pass.draw(effects.length/12,1,0,rows.length/16-1)
    }
    pass.end()
    function fullscreen(view,pipe,bindings){
      const p=encoder.beginRenderPass({colorAttachments:[{view,clearValue:sky,loadOp:'clear',storeOp:'store'}]})
      p.setPipeline(pipe)
      p.setBindGroup(0,bindings)
      p.draw(3)
      p.end()
    }
    fullscreen(small,bright,extract)
    fullscreen(ctx.getCurrentTexture().createView(),grade,final)
    device.queue.submit([encoder.finish()])
  }
  return {draw,upload,reset,close(){device.destroy()}}
}

// A busy adapter can leave a late spectator waiting indefinitely. Choose the
// fallback before binding the canvas, then release any device that arrives late.
export async function raceDevice(gpu){
  if(!gpu)return null
  let expired=false,timer
  const timeout=new Promise(resolve=>{
    timer=setTimeout(()=>{expired=true;resolve(null)},3000)
  })
  async function acquire(){
    const adapter=await gpu.requestAdapter({powerPreference:'high-performance'})
    if(!adapter||expired)return null
    const device=await adapter.requestDevice()
    if(!expired)return device
    device.destroy()
    return null
  }
  try{return await Promise.race([acquire().catch(()=>null),timeout])}
  finally{clearTimeout(timer)}
}

export async function createRenderer(canvas,lost){
  canvas.width=width
  canvas.height=height
  const device=await raceDevice(navigator.gpu)
  if(device){
    const gpu=await webgpu(canvas,device,lost)
    canvas.dataset.renderer='webgpu'
    return gpu
  }
  const gl=webgl(canvas)
  canvas.dataset.renderer='webgl2'
  return gl
}
