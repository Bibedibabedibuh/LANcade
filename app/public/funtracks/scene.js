import {trafficLights} from './alpine-traffic.js'
import {driverLabel} from './broadcast.js'
import {prepareTerrain,puddle,flagCloth,goldRushPoster} from './terrain.js'
import {alpineArt} from './alpine-art.js'
import {uniformFloats,tunnelLights,tunnelLightOffset} from './alpine-tunnel.js'
import {createRenderer} from './gpu.js'
import {makeTimeline,raceView,viewTransition,defaultView,driverView} from './motion.js'
import {raceEffects} from './effects.js'
import {dressMesh,wakes,capturePlanes} from './scenery.js'
import {paintedGrid} from './paint.js'
import {retroMaterials} from './retro.js'
import {islandPack} from './island.js'
import {climate} from './materials.js'
import {bottleId} from './nitro.js'
import {instanceBatches,blockers,occlusion,staticSectors} from './visibility.js'

const lengths=[0,3,3,0,0,0,0,9,9,0,0,4,4,6,0,5,5,11,11,11,5,11,11,11]
const rad=Math.PI/1800
// Expand the original MSH faces once. The position and rotation of each
// placement remain separate from this vertex buffer, including all wheels.
function mesh(data,vertices,pages,track,id,pack,classic,world){
  const item=world.items?.get(id),isTrack=item&&item.kind<100
  const first=vertices.length/12,late=[]
  let cursor=2+data[0]*3,radius=0
  // The simulator supplies a four-corner ground projection for each car.
  // Normalise its footprint once, including asymmetric vehicle origins.
  const contact=data[0]===4&&data[1]===2&&(data[cursor]&255)===20&&(data[cursor+5]&255)===20
  function coordinate(i,axis){
    const lo=Math.min(data[axis],data[axis+3],data[axis+6],data[axis+9])
    const hi=Math.max(data[axis],data[axis+3],data[axis+6],data[axis+9])
    return (data[i*3+axis]-lo)*65536/Math.max(1,hi-lo)
  }
  // Native track meshes use a mix of absolute and relative vertex heights.
  // Infer foliage from surface class and the original texels at the face,
  // then share wind weights at adjacent vertices to avoid cracks.
  const wind=new Map(),placed=[]
  for(let i=0;i<data[1];i++){
    const code=data[cursor]&255,n=lengths[code]
    const f=data.subarray(cursor,cursor+n)
    cursor+=n
    const key=world.keys[f[10]]
    const cloth=track===2&&key===203700876&&n===11&&(f[5]>>14)===0&&(f[4]>>14)===1
    if(item?.omit?.has(f.byteOffset))continue
    const animated=n===11&&item?world.strips.slot(f):0
    if(!animated && !cloth && pack && n===11 && f[10]>=0 && pack.replace(data,f,vertices))continue
    const stream=[7,8,19,20,23].includes(code)?late:vertices
    let leaf=0
    function point(index,u,v,page,x=0,y=0){
      const offset=2+3*index
      const a=data[offset],b=data[offset+1],c=data[offset+2]
      radius=Math.max(radius,Math.hypot(a,b,c))
      if(!animated)placed.push(stream,stream.length+10,index)
      stream.push(a,b,c,u/65536,v/65536,page<0?page:page+(pack?.offset??0),x,y,f[0]>>>16,code,animated,leaf)
    }
    if(n===11&&f[10]>=0){
      const surface=f[0]>>>16
      if(!classic&&!animated&&code===18&&(surface===79||surface===80)){
        const tex=pages[f[10]+(pack?.offset??0)]
        const centerU=(f[4]+f[6]+f[8])/3,centerV=(f[5]+f[7]+f[9])/3
        let green=0
        for(let j=0;j<3;j++){
          const x=((f[4+j*2]+centerU)/512)&255,y=((f[5+j*2]+centerV)/512)&255
          const at=4*(x+y*256)
          if(tex[at+3]>64&&tex[at+1]>tex[at]*1.17&&tex[at+1]>tex[at+2]*1.18)green++
        }
        if(green>=2){
          leaf=1
          const bottom=Math.max(data[3+3*f[1]],data[3+3*f[2]],data[3+3*f[3]])
          for(let j=1;j<=3;j++){
            const id=f[j],h=bottom-data[3+3*id]
            wind.set(id,Math.max(wind.get(id)??0,Math.min(1,h/78)))
          }
        }
      }
      for(let j=0;j<3;j++)point(f[1+j],f[4+j*2],f[5+j*2],f[10])
      // Gold Rush has different posters on coincident, double-sided faces.
      // Move each print half a unit towards its reader, perpendicular to U.
      if(goldRushPoster(track,key,f)){
        const a=stream.length-36,b=a+(f[4]===f[6]?24:12)
        const dx=stream[b]-stream[a],dz=stream[b+2]-stream[a+2]
        const scale=.5*Math.sign(stream[b+3]-stream[a+3])/Math.max(1,Math.hypot(dx,dz))
        for(let j=a;j<stream.length;j+=12){
          stream[j]-=dz*scale
          stream[j+2]+=dx*scale
        }
      }
    }else if(code===15){
      // Solid, unlit indexed faces include all 20 triangles of the bolt.
      const color=3*(f[4]&255)
      for(let j=1;j<=3;j++){
        const q=2+3*f[j],a=data[q],b=data[q+1],c=data[q+2]
        radius=Math.max(radius,Math.hypot(a,b,c))
        stream.push(a,b,c,0,0,-2,0,0,world.palette[color]/255,world.palette[color+1]/255,world.palette[color+2]/255,1)
      }
    }else if(code===20){
      for(let j=1;j<=3;j++)point(f[j],contact?coordinate(f[j],2):0,contact?coordinate(f[j],4):0,-1)
    }else if((code===7||code===8)&&f[6]>=0){
      const w=(f[4]-f[2])*f[7]/(2*65536*256*160),h=(f[5]-f[3])*f[8]/(2*65536*256*100)
      for(const k of [0,1,2,1,3,2]){
        const right=k&1,bottom=k&2
        point(f[1],right?f[4]:f[2],bottom?f[5]:f[3],f[6],right?w:-w,bottom?-h:h)
      }
    }
  }
  for(let i=0;i<placed.length;i+=3)placed[i][placed[i+1]]=wind.get(placed[i+2])??0
  if(item)for(const v of item.fill)vertices.push(v)
  const additions=pack?.finish(vertices)??0
  const core=vertices.length/12-first
  const clusters=classic?0:additions+(isTrack?dressMesh(vertices,first*12,vertices.length,pages,track,id):0)
  if(pack)for(let i=first*12;i<vertices.length;i+=12)radius=Math.max(radius,Math.hypot(vertices[i],vertices[i+1],vertices[i+2]))
  const blendFirst=vertices.length/12
  for(const value of late)vertices.push(value)
  // Many course sectors store absolute heights thousands of units above the
  // placement origin. A sphere around that origin includes most of the island.
  let bounds
  if((isTrack||item?.kind===200||pack||track===2)&&vertices.length>first*12){
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
    for(let i=first*12;i<vertices.length;i+=12){
      const pad=Math.max(5,Math.abs(vertices[i+6]),Math.abs(vertices[i+7]))
      for(let j=0;j<3;j++){
        lo[j]=Math.min(lo[j],vertices[i+j]-pad)
        hi[j]=Math.max(hi[j],vertices[i+j]+pad)
      }
    }
    bounds={x:(lo[0]+hi[0])/2,y:-(lo[1]+hi[1])/2,z:(lo[2]+hi[2])/2,
      w:(hi[0]-lo[0])/2,h:(hi[1]-lo[1])/2,d:(hi[2]-lo[2])/2}
  }
  const lod=core&&core<blendFirst-first?{first,count:core}:null
  return {first,count:blendFirst-first,blendFirst,blendCount:late.length/12,radius:radius+(clusters?25:0),clusters,bounds,lod}
}
function camera(values){
  const [x,y,z,pitch,yaw,sx,sy,bias]=values
  const p=-pitch*rad,q=-yaw*rad
  const cp=Math.cos(p),sp=Math.sin(p),cy=Math.cos(q),ss=Math.sin(q)
  const a=-sx/160,b=sy/100
  return {x,y,z,rows:[[cy*a,0,ss*a,0],[sp*ss*b,cp*b,-sp*cy*b,0],[-ss*cp,sp,cy*cp,bias]]}
}
function project(view,pose,i,axis){
  const [a,b,c,d]=view.rows[axis]
  return a*(pose[i+1]-view.x)+b*(pose[i+2]-view.y)+c*(pose[i+3]-view.z)+d
}
function sectorVisible(view,x,y,z,box){
  x-=view.x;y-=view.y;z-=view.z
  const [a,b,c,d]=view.rows[2]
  const depth=a*x+b*y+c*z+d
  const extent=Math.abs(a)*box.w+Math.abs(b)*box.h+Math.abs(c)*box.d
  if(depth+extent<8||depth-extent>3700)return false
  for(let j=0;j<2;j++){
    const [l,m,n]=view.rows[j]
    if(Math.abs(l*x+m*y+n*z)>depth+extent+Math.abs(l)*box.w+Math.abs(m)*box.h+Math.abs(n)*box.d)return false
  }
  return true
}
// Cache the two draw ranges and light-space extents of static scenery.
// Only projection and camera distance vary between frames. If a placement
// starts moving, fall back to the full transform path until it stops.
function staticDraw(model,instance,x,y,z){
  const box=model.bounds
  const {first,count,lod,radius}=model
  const full={first,count,instance,box,radius}
  const low=lod?{first:lod.first,count:lod.count,instance,box,radius}:full
  x+=box.x;y+=box.y;z+=box.z
  return {model,x,y,z,full,low,extent:Math.hypot(box.w,box.h,box.d),
    sx:x-.52*y,sz:z+.38*y,sw:box.w+.52*box.h,sd:box.d+.38*box.h}
}
function transform(rows,base,pose,i,role){
  const p=pose[i+4]*rad,q=pose[i+5]*rad,r=pose[i+6]*rad
  const cp=Math.cos(p),sp=-Math.sin(p),cy=Math.cos(q),sy=-Math.sin(q),cr=Math.cos(r),sr=Math.sin(r)
  rows[base]=cy*cr+sr*sp*sy
  rows[base+1]=sp*sy*cr-sr*cy
  rows[base+2]=cp*sy
  rows[base+3]=pose[i+1]
  rows[base+4]=-sr*cp
  rows[base+5]=-cp*cr
  rows[base+6]=sp
  rows[base+7]=pose[i+2]
  rows[base+8]=sp*cy*sr-sy*cr
  rows[base+9]=sy*sr+sp*cy*cr
  rows[base+10]=cp*cy
  rows[base+11]=pose[i+3]
  rows[base+12]=role
}
// Both shader APIs share a vec4 uniform array. Entries 0..7 hold view and
// light space, 8..15 vehicle lights, 16..19 options, probe and weather,
// 20..43 world-space wakes, and 44..55 projected engine heat sources.
// The race leader drives a shared daylight clock.
export function sunset(track,progress){
  const [sky,grade,sat,contrast,fog]=climate(track)
  const [dark,tone,s,c,f]=climate(6)
  const k=Math.min(1,Math.max(0,progress))
  const n=k*k*(3-2*k),warm=Math.sin(Math.PI*n)
  const mix=(a,b)=>a+(b-a)*n
  return [sky.map((v,i)=>mix(v,dark[i])+warm*[.24,.045,-.065][i]),
    grade.map((v,i)=>mix(v,tone[i])+warm*[.24,-.02,-.26][i]),mix(sat,s),mix(contrast,c),mix(fog,f),n]
}
function lighting(world,view,poses,time){
  const {track,slot,count,uniforms:u}=world
  const [sky,grade,saturation,contrast,mist,night]=world.cycle?sunset(world.lightingTrack,world.progress):climate(world.lightingTrack)
  const k=slot*40
  if(world.mist?.length){
    const distance=c=>(c[0]-view.x)**2+(c[2]-view.z)**2
    world.mist.sort((a,b)=>distance(a)-distance(b))
    for(let i=0;i<Math.min(5,world.mist.length);i++)u.set(world.mist[i],228+8*i)
  }
  if(world.phaseIndex)world.strips.set(u,((poses[world.phaseIndex]>>>10)-world.phaseBase)&16383)
  u[76]=world.weather
  u[224]=+world.classic // vec4 56, following the twelve heat sources
  u.set([view.x,view.y,view.z,time])
  view.rows.forEach((v,i)=>u.set(v,4+i*4))
  u.set([...sky,night,...grade,saturation,contrast,mist,track,0],16)
  u[226]=+world.cycle
  u[225]=world.retro?1:0
  if(world.retro)for(let i=20;i<=24;i++)u[i]=1+(u[i]-1)*.32
  // Snap the light camera to its texel grid so shadows remain stable.
  const y=Math.round(poses[k+2]/4)*4
  u.set([Math.round((poses[k+1]-.52*y)/2)*2,y,Math.round((poses[k+3]+.38*y)/2)*2,1024],28)
  u.set([+(window.lcPersonal?.cascades!==false),+(window.lcPersonal?.objectBlur!==false),0,0],64)
  if(u[64])u[31]=512
  u.set([poses[k+1],poses[k+2]+32,poses[k+3],0],68)
  world.water.fill(u,time,poses[k+1],poses[k+3])
  // Slots 72..87 hold up to eight transient point lights.
  world.fx.lights(u,time,poses[k+1],poses[k+2],poses[k+3])
  // Fill free slots only. Racing effects always have priority over street lamps.
  if(world.alpine && night>0){
    let offset=288
    while(offset<352 && u[offset+3]>0)offset+=8
    for(const [x,y,z] of world.alpine.lamps){
      if(offset>=352)break
      const fade=Math.min(1,(1800-Math.hypot(x-view.x,z-view.z))/400)*night
      if(fade<=0)continue
      u.set([x,y,z,223,1.18*fade,.72*fade,.29*fade,0],offset)
      offset+=8
    }
  }
  const lights=[]
  for(let i=0;i<count;i++){
    const driver=world.players[i]
    if(driver?.outAt||driver?.withdrawn||driver?.dnf||world.frozen&&!world.frozen.slots.includes(i))continue
    const n=i*40,flags=poses[n+7]|0
    const dist=Math.hypot(poses[n+1]-poses[k+1],poses[n+3]-poses[k+3])
    if(dist>1250||flags&160||poses[n+31]&3)continue
    if(flags&8){
      const yaw=poses[n+5]*rad
      const x=poses[n+1]-Math.cos(yaw)*52-view.x,y=poses[n+2]+14-view.y,z=poses[n+3]-Math.sin(yaw)*52-view.z
      const dot=([a,b,c,d])=>a*x+b*y+c*z+d
      const depth=dot(view.rows[2])
      if(depth>32){
        u.set([.5+.5*dot(view.rows[0])/depth,.5-.5*dot(view.rows[1])/depth,depth,Math.min(.11,22/depth)],176+u[67]*4)
        u[67]++
      }
    }
    lights.push({dist,n,flags})
  }
  lights.sort((a,b)=>a.dist-b.dist)
  u[27]=Math.min(4,lights.length)
  for(let j=0;j<u[27];j++){
    const {n,flags}=lights[j],a=poses[n+5]*rad
    const rise=-Math.sin(poses[n+6]*rad)*Math.cos(poses[n+4]*rad)
    u.set([poses[n+1],poses[n+2]+12,poses[n+3],flags&255,Math.cos(a),Math.sin(a),flags>>>26,rise],32+8*j)
  }
  if(track===7&&night>0&&!world.frozen)return trafficLights(u,poses,count,slot)
}
// Records carry their layout keys. No source pixels, blend tables or page
// hashing are needed on the client. Decode independent layers in parallel.
async function layers(buffer,size){
  const blocks=[]
  for(let offset=788;offset<788+size;){
    const [id,key,n]=new Uint32Array(buffer,offset,3)
    const end=offset+12+Math.ceil(n/4)*4
    if(!n||end>788+size||blocks.length>=256)throw Error('Invalid Retro Mix record')
    const blob=new Blob([new Uint8Array(buffer,offset+12,n)])
    blocks.push(new Response(blob.stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer().then(raw=>{
      if(raw.byteLength!==262144)throw Error('Invalid Retro Mix pixels')
      return {id,key,page:new Uint8Array(raw)}
    }))
    offset=end
  }
  return Promise.all(blocks)
}
function expandPages(world,images,logo){
  const {pages,pack,keys,track}=world
  for(const {id,key,page} of images){
    if(id>=256){world.local.push(page);continue}
    keys.push(key)
    pack?.register(key)
    if(track===2&&key===203700876)flagCloth(page,logo)
    if(track===0&&key===2991984871&&keys.includes(238537056)){
      const water=puddle(page,pages[keys.indexOf(238537056)+(pack?.offset??0)])
      if(water)world.fx.setPuddleColor(water)
    }
    pages.push(page)
  }
}

// Overhead, parallel to the direction of travel. Frame both cars even when
// they cross on opposite sides of the road. No finish times are interpolated.
export function finishView(poses,slots){
  const [a,b]=slots.map(i=>i*40)
  const dx=poses[b+1]-poses[a+1],dz=poses[b+3]-poses[a+3]
  const angle=poses[a+5]*rad
  const side=Math.abs(dz*Math.cos(angle)-dx*Math.sin(angle))
  const gap=Math.abs(dx*Math.cos(angle)+dz*Math.sin(angle))
  const height=Math.max(164,side+124,gap*.64+114)
  return [poses[a+1]+dx/2,Math.max(poses[a+2],poses[b+2])+height,
    poses[a+3]+dz/2,900,1800-poses[a+5],168,168,0]
}
export function raceScene(canvas,overlay,failed,onPhoto,map){
  let gpu,world,raf,closed,level=defaultView
  const logo=new Image()
  logo.onload=()=>{
    if(world?.track!==2)return
    world.keys.forEach((key,i)=>{
      if(key===203700876)flagCloth(world.pages[i+(world.pack?.offset??0)],logo)
    })
    world.dirty=true
    request()
  }
  logo.src='/lancade-logo.webp'
  const ctx=overlay.getContext('2d')
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
  let generation=0,pending=null
  function reset(){
    generation++
    pending=null
    cancelAnimationFrame(raf)
    raf=world=null
    canvas.style.visibility='hidden'
    delete canvas.dataset.frame
    delete canvas.dataset.draws
    delete canvas.dataset.blast
    map?.clear()
    gpu?.reset?.()
    ctx.clearRect(0,0,1280,800)
  }
  async function connect(retry=true){
    try{
      const api=await createRenderer(canvas,()=>{
        if(closed)return
        cancelAnimationFrame(raf)
        raf=gpu=null
        if(retry)connect(false)
        else failed(Error('GPU device lost'))
      })
      if(closed)return api.close()
      gpu=api
      if(world)world.dirty=true
      request()
    }catch(error){failed(error)}
  }
  const play=canvas.closest('#play')
  let viewportHeight=800
  function resize(){
    if(!play||play.hidden)return
    const ratio=play.clientWidth/Math.max(1,play.clientHeight-46)
    viewportHeight=Math.max(1,Math.min(800,Math.round(1280/ratio)))
    request()
  }
  const observer=play&&new ResizeObserver(resize)
  observer?.observe(play)
  connect()
  function request(){
    if(!raf&&gpu&&world?.motion)raf=requestAnimationFrame(draw)
  }
  function draw(now){
    raf=null
    // Keep rendering the outgoing camera until the view is covered. A rapid
    // second selection replaces the target without restarting the transition.
    if(!world.frozen){
      if(world.slot==null||reducedMotion.matches){
        world.slot=world.targetSlot
        world.fade=0
      }else if(world.slot!==world.targetSlot||world.fade){
        const dt=Math.min(50,Math.max(0,now-world.drawnAt))
        if(world.slot!==world.targetSlot){
          world.fade=Math.min(1,world.fade+dt/130)
          if(world.fade===1)world.slot=world.targetSlot
        }else world.fade=Math.max(0,world.fade-dt/180)
        request()
      }
      world.drawnAt=now
    }
    const {meshes,rows,players,slot,count,timeline,fx,uniforms,fixed,occluders}=world
    const frozen=world.frozen
    const sample=frozen??timeline.at(now,slot)
    const zoom=world.zoom.at(now)
    const {poses,time}=sample,view=camera(frozen?sample.view:raceView(sample.view,poses,slot,zoom))
    const height=play?viewportHeight:800
    if(canvas.height!==height)canvas.height=height
    if(overlay.height!==height)overlay.height=height
    // Keep vertical FOV, show the extra width at the sides. The offscreen
    // render targets stay at 1280x800 for both output sizes.
    view.rows[0]=view.rows[0].map(v=>v*height/800)
    uniforms[227]=height
    canvas.dataset.zoom=zoom.toFixed(3)
    const firstPerson=!frozen&&zoom>driverView-.38&&poses[slot*40]>=0
    canvas.dataset.view=level
    canvas.dataset.heading=Math.round(sample.view[4])
    if(world.dirty){
      const {data,layers,bodies}=paintedGrid(world,world.base)
      world.bodies=bodies
      gpu.upload(data,layers,world.lightingTrack)
      world.probe=null
      canvas.dataset.paint=players.map(p=>bodies[p.slot]?p.profileColor:'').join(',')
      world.dirty=false
    }
    const traffic=lighting(world,view,poses,time)
    if(frozen)uniforms[65]=0
    canvas.dataset.night=Number(uniforms[19].toFixed(3))
    canvas.dataset.dirt=players[slot].dirt??0
    canvas.dataset.trails=fx.markCount
    const commands=[],late=[],casters=[],far=[]
    const previous=world.previous,dt=time-(world.lastTime??time)
    const cascades=!!uniforms[64]
    occluders.begin(view)
    const sectors=world.sectors?.(poses)
    for(let i=0;i<poses.length;i+=8){
      if(poses[i]<0&&i>=count*40)continue
      const sector=sectors?.[i/8]
      if(sector===false)continue
      const body=i<count*40&&i%40===0?world.bodies[i/40]:null
      const vehicle=i<count*40?Math.floor(i/40):-1
      const flat=vehicle>=0&&!!(poses[vehicle*40+31]&2)
      const meshId=flat?world.base[i]:poses[i]
      const model=sector??(meshId===bottleId?world.bottle:body&&body.id===meshId?body:meshes[meshId])
      if(!model||i>=count*40&&(poses[i+7]&1023)===250&&world.track!==7)continue
      const instance=i/8,k=instance*16
      const role=instance<count*5?(instance%5===0?1:2):instance>=poses.length/8-count?3:0
      if(!role&&model.bounds&&meshId!==bottleId&&!poses[i+4]&&!poses[i+5]&&!poses[i+6]){
        let cached=fixed[instance]
        if(cached?.model!==model||poses[i+1]!==rows[k+3]||poses[i+2]!==rows[k+7]||poses[i+3]!==rows[k+11]){
          cached=fixed[instance]=staticDraw(model,instance,poses[i+1],poses[i+2],poses[i+3])
          transform(rows,k,poses,i,0)
          rows[k+13]=rows[k+14]=rows[k+15]=0
        }
        const {x,y,z,full,low,sx,sz,sw,sd}=cached
        const box=model.bounds
        if(model.count){
          const range=Math.max(Math.abs(sx-uniforms[28])-sw,Math.abs(sz-uniforms[30])-sd)
          if(range<uniforms[31])casters.push(full)
          if(cascades&&range<3072)far.push(low)
        }
        if(!sectorVisible(view,x,y,z,box))continue
        const distance=Math.max(Math.abs(x-view.x)-box.w,Math.abs(z-view.z)-box.d)
        if(distance<960&&model.blockers?.length)occluders.add(world.vertices,model.blockers,poses[i+1],poses[i+2],poses[i+3])
        if(model.count&&(cached.extent>=160||!occluders.hidden(x,y,z,cached.extent+6)))commands.push(distance>1500?low:full)
        if(model.blendCount)late.push({first:model.blendFirst,count:model.blendCount,instance,depth:project(view,poses,i,2)})
        continue
      }
      fixed[instance]=null
      const driver=role===3?players[instance-poses.length/8+count]:role?players[Math.floor(instance/5)]:null
      if(frozen&&driver&&!frozen.slots.includes(driver.slot))continue
      if(driver?.outAt||driver?.withdrawn||driver?.dnf||driver&&(poses[driver.slot*40+31]&1))continue
      const depth=project(view,poses,i,2),margin=model.radius*2.2
      const box=role===0&&!poses[i+4]&&!poses[i+5]&&!poses[i+6]?model.bounds:null
      const x=poses[i+1]+(box?.x??0),y=poses[i+2]+(box?.y??0),z=poses[i+3]+(box?.z??0)
      let visible=box?sectorVisible(view,x,y,z,box):depth>=8-model.radius&&depth<=3700+model.radius&&Math.abs(project(view,poses,i,0))<=depth+margin&&Math.abs(project(view,poses,i,1))<=depth+margin
      if(visible&&role===0&&!model.blendCount&&model.radius<160&&occluders.hidden(x,y,z,model.radius+6))visible=false
      const range=Math.max(Math.abs(x-.52*y-uniforms[28])-(box?box.w+.52*box.h:model.radius*1.2),
        Math.abs(z+.38*y-uniforms[30])-(box?box.d+.38*box.h:model.radius*1.2))
      const casts=model.count&&range<uniforms[31]
      const distant=cascades&&model.count&&range<3072
      if(!visible&&!casts&&!distant)continue
      transform(rows,k,poses,i,role)
      if(meshId===bottleId){
        const a=time*3.4+instance*1.72
        rows[k]=rows[k+10]=Math.cos(a)
        rows[k+2]=Math.sin(a);rows[k+8]=-rows[k+2]
        rows[k+7]+=4*Math.sin(a)
      }
      if(flat){
        // ft_sim_rebuild_car_mesh scales the source in vehicle space.
        for(let j=k;j<k+12;j+=4){
          rows[j]*=1.2;rows[j+1]*=.2;rows[j+2]*=1.6
        }
      }
      rows[k+13]=rows[k+14]=rows[k+15]=0
      if(role===1)rows[k+15]=(driver?.dirt??0)/100
      if(uniforms[65]&&dt>0&&dt<.1&&poses[i]===previous[i]){
        // Angular change over a short shutter interval. Wheel geometry in
        // the native game is pre-rotated, so use its car's speed instead.
        if(role===2)rows[k+13]=Math.min(1,((poses[Math.floor(instance/5)*40+7]>>>16)&1023)/125)
        else if(role===0){
          for(let j=0;j<3;j++){
            const angle=((poses[i+4+j]-previous[i+4+j])%3600+5400)%3600-1800
            rows[k+13+j]=Math.abs(angle)<800?angle*rad*.009/dt:0
          }
        }
      }
      const cmd={first:model.first,count:model.count,instance,box,radius:model.radius}
      if(distant)far.push(cmd)
      if(casts)casters.push(cmd)
      if(!visible)continue
      // Keep the car casting shadows, hide its body, wheels and attached model from the driver.
      if(firstPerson&&(Math.floor(instance/5)===slot||instance===poses.length/8-count+slot))continue
      if(model.count)commands.push(cmd)
      if(model.blendCount)late.push({first:model.blendFirst,count:model.blendCount,instance,depth})
    }
    rows.set([1,0,0,0,0,1,0,0,0,0,1,0,4,0,0,0],rows.length-16)
    // The reflection atlas has only 128 pixels per side. Reuse it for up
    // to 40 ms, unless the subject changes or moves more than half a car.
    const probe=world.probe
    const refresh=!probe||probe.slot!==slot||frozen||time<probe.time||time-probe.time>=.04||
      (uniforms[68]-probe.x)**2+(uniforms[69]-probe.y)**2+(uniforms[70]-probe.z)**2>32**2
    const probes=refresh?capturePlanes(rows,cascades?far:casters,meshes,poses,slot):[]
    if(refresh)world.probe={slot,time,x:uniforms[68],y:uniforms[69],z:uniforms[70]}
    instanceBatches(commands)
    instanceBatches(casters)
    instanceBatches(far)
    for(const plane of probes)instanceBatches(plane)
    commands.push({first:world.sky,count:36,instance:rows.length/16-1})
    const opaque=commands.length
    commands.push(...late.sort((a,b)=>b.depth-a.depth))
    world.previous.set(poses)
    world.lastTime=time
    gpu.draw(rows,commands,uniforms,casters,opaque,frozen?new Float32Array(0):fx.build(poses,count,time,slot,uniforms[19],players,traffic,view),far,probes)
    canvas.style.visibility=''
    canvas.dataset.cascades=uniforms[64]
    canvas.dataset.blur=uniforms[65]
    canvas.dataset.rings=uniforms[66]
    canvas.dataset.heat=uniforms[67]
    if(refresh)canvas.dataset.probe=probes.reduce((n,list)=>n+list.length,0)
    ctx.clearRect(0,0,1280,800)
    if(frozen){
      const markers=frozen.slots.map(i=>{
        const offset=i*40,depth=project(view,poses,offset,2)
        return {slot:i,x:640*(1+project(view,poses,offset,0)/depth),y:height/2*(1-project(view,poses,offset,1)/depth)}
      })
      onPhoto?.(canvas,markers,world.mirror)
      return
    }
    ctx.font='bold 17px system-ui'
    ctx.textAlign='center'
    for(const p of players){
      const k=p.slot*40,d=project(view,poses,k,2)
      if((poses[k+31]&1)||(firstPerson&&p.slot===slot)||d<80||d>1450||p.dnf||p.outAt||p.finish)continue
      const x=640*(1+(world.mirror?-1:1)*project(view,poses,k,0)/d),y=height/2*(1-project(view,poses,k,1)/d)-Math.min(140,31000/d)
      const self=p.slot===slot
      const rival=players[slot]?.rival===p.id
      const label=(rival?'⚑ ':'')+driverLabel(p)
      const w=Math.min(210,ctx.measureText(label).width+18)
      ctx.fillStyle=self?'#67ffe4':rival?'#ffcd68':p.team&&p.team===players[slot]?.team?'#155979ee':'#07162add'
      ctx.beginPath()
      ctx.roundRect(x-w/2,y-26,w,26,6)
      ctx.fill()
      ctx.fillStyle=self||rival?'#06172c':'white'
      ctx.fillText(label,x,y-7,w-12)
      ctx.beginPath()
      ctx.moveTo(x-6,y);ctx.lineTo(x+6,y);ctx.lineTo(x,y+7)
      ctx.fill()
    }
    if(world.fade){
      ctx.fillStyle='#080e1a'
      ctx.globalAlpha=world.fade*world.fade*(3-2*world.fade)
      ctx.fillRect(0,0,overlay.width,overlay.height)
      ctx.globalAlpha=1
    }
    canvas.dataset.camera=slot
    canvas.dataset.frame=sample.frame
    map?.draw(poses,players,slot,world.mirror)
    if(sample.live||zoom!==level)request()
    canvas.dataset.draws=commands.length
  }
  function packet(buffer,state,slot,telemetry){
    if(buffer.byteLength<20)return
    const [magic,round,kind,a,b]=new Uint32Array(buffer,0,5)
    if(magic!==0x46543344||round!==state.round)return
    if(kind===0)reset()
    if(pending||(kind<2&&a)){
      const token=generation
      const next=Promise.all([pending,kind<2&&a?layers(buffer,a):[]]).then(([,images])=>{
        if(token!==generation||closed)return
        if(pending===next)pending=null
        apply(buffer,state,slot,telemetry,kind,a,b,images)
      }).catch(error=>{
        if(token===generation){reset();failed(error)}
      })
      pending=next
      return next
    }
    apply(buffer,state,slot,telemetry,kind,a,b,[])
  }
  function apply(buffer,state,slot,telemetry,kind,a,b,images){
    if(kind===0){
      const base=new Int32Array(buffer,20+768+a+b)
      const track=state.track??0
      const lightingTrack=state.daylight==='night'?6:['day','cycle'].includes(state.daylight)&&track===6?5:track
      const weather=state.weather?(track===1?3:track===4?2:1):0
      canvas.style.transform=state.mirror?'scaleX(-1)':''
      canvas.dataset.weather=weather
      canvas.dataset.night=lightingTrack===6?'1':'0'
      const retro=retroMaterials(track),pack=islandPack(track,retro)
      canvas.dataset.graphicsSet='retro'
      resize()
      const palette=new Uint8Array(buffer,20,768)
      world={classic:false,local:[],retro,base,palette,players:state.players,keys:[],zoom:viewTransition(level),cycle:state.daylight==='cycle',track,lightingTrack,weather,pack,mirror:state.mirror,timeline:makeTimeline(base),fx:raceEffects(lightingTrack,weather,pack?.offset??0,palette,track),rows:new Float32Array((base.length/8+1)*16),
        previous:new Float64Array(base.length),water:wakes(),uniforms:new Float32Array(uniformFloats),pages:pack?.textures.slice()??[],vertices:[],meshes:[]}
      world.occluders=occlusion()
      world.fixed=new Array(base.length/8)
    }
    if(!world)return
    if(kind===4){
      if(a>0&&a<=1500&&buffer.byteLength===20+a*16)map?.load(new Int32Array(buffer,20))
      return
    }
    if(kind<2){
      expandPages(world,images,logo)
      const data=new Int32Array(buffer,788+a,b/4)
      const chunks=[]
      for(let i=0;i<data.length;i+=data[i]+1)chunks.push(data.subarray(i+1,i+1+data[i]))
      if(kind===0&&world.track!==7){
        prepareTerrain(world,world.base,chunks,lengths)
        canvas.dataset.seams=world.seams.merged+world.seams.stitched
        canvas.dataset.waterFrames=world.strips.size
      }
      for(const chunk of chunks)world.meshes.push(mesh(chunk,world.vertices,world.pages,world.track,world.meshes.length,world.pack,world.classic,world))
      if(kind===0){
        world.items=null
        world.sky=world.vertices.length/12
        for(let axis=0;axis<3;axis++)for(const side of [-1,1])for(const i of [0,1,2,2,1,3]){
          const xyz=[side*6400,i&1?6400:-6400,i&2?6400:-6400]
          world.vertices.push(...xyz.slice(axis),...xyz.slice(0,axis),0,0,0,0,0,0,99,0,0)
        }
      }
      if(world.track===7&&kind===0){
        world.alpine=alpineArt(world)
        world.local=null
        world.uniforms.set(tunnelLights,tunnelLightOffset)
      }
      if(kind===0){
        world.nitro=world.base.some((id,i)=>i%8===0&&id===bottleId)
        for(const m of world.meshes)if(m?.bounds&&m.count>=6)
          m.blockers=blockers(world.vertices,world.pages,m.first,m.count)
        if(world.track!==7)world.sectors=staticSectors(world)
      }
      canvas.dataset.retextured=world.classic?0:world.alpine?.materials??world.retro?.count??0
      canvas.dataset.replaced=world.classic?0:world.alpine?.faces??world.retro?.replaced??0
      canvas.dataset.clusters=world.classic?0:world.alpine?.clusters??world.meshes.reduce((sum,m)=>sum+m.clusters,0)
      world.dirty=true
    }else{
      if(kind===3){
        if(!state.photo||buffer.byteLength!==20+world.previous.length*Int32Array.BYTES_PER_ELEMENT)return
        const poses=new Int32Array(buffer,20),{slots}=state.photo
        world.frozen={poses,slots,view:finishView(poses,slots),frame:b,time:b*.028}
        world.motion=true
        world.count=a
        world.players=state.players
        world.slot=slots[0]
        world.progress=state.progress??1
        world.water=wakes()
        world.dirty=true
        return request()
      }
      if(world.players!==state.players&&state.players.some((p,i)=>p.profileColor!==world.players?.[i]?.profileColor))world.dirty=true
      world.players=state.players
      world.progress=state.progress??0
      const sample=world.timeline.push(new Float32Array(buffer,20,a*8),new Int32Array(buffer,20+a*32),b,performance.now())
      if(!sample)return
      world.targetSlot=slot
      world.motion=true
      world.count=a
      world.water.tick(sample.members,a,b*.028,state.players)
      const blast=world.fx.tick(sample.members,a,b*.028,slot,state.players)
      telemetry?.(sample.members,slot,blast,state.players,b*.028)
      if(blast>0)canvas.dataset.blast=b
      request()
    }
  }
  return {packet,reset,changeView(delta){
    level=Math.max(0,Math.min(driverView,level+delta))
    world?.zoom.to(level,performance.now())
    request()
    return level
  },close(){closed=true;observer?.disconnect();reset();gpu?.close()}}
}
