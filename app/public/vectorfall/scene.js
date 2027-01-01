import * as T from '../triggerfriends/three.module.min.js'
import {response} from './contact.js'
import {collisionFX} from './collision.js'
import {descent} from './descent.js'
import {dropCamera,wreckEffects} from './wreck.js'
import {suspension,ionWake} from './magnetic.js'
import {shaftLights} from './shaft.js'
import {cameraRig} from './camera.js'
import {followLane,laneMotion,chaseLane} from './steering.js'
import {portals,branchEffects} from './branches.js'
import {districtMotion} from './activity.js'
import {drivePulse} from './drive.js'
import {bridgeAt} from './scenery.js'
import {atmosphere,shelter,flurry} from './atmosphere.js'
import {palette} from './palette.js'
import {weatherAtlas} from './weathering.js'
import {kineticBatch} from './kinetic.js'
import {roadStream,thresholds} from './stream.js'
import {blockers} from './occlusion.js'
import {trackFrustum} from './visibility.js'
import {edgeFilter} from './antialias.js'
import {groundShadows} from './shadows.js'
import {beacons} from './beacons.js'
import {powerCell,receipts,absorb} from './cells.js'
import {pilotEffects} from './effects.js'
import {surface} from './materials.js'
import {horizon} from './horizon.js'
import {atlas,liveries,tile as tex} from './art.js'
import {machinery} from './machinery.js'
import {hardware} from './hardware.js'
import {craft,exhaustMap} from './craft.js'
import {section,route,boxes,boxMaterial,palettes,cx,cy,bank,yaw,pitch,inside} from './route.js'
import {condition,incidents} from './conditions.js'
import {airUnit,movingGate,laneWarning,actionLights,scanner} from './hazards.js'
import {sectorKit,HOVER,cellHeight,driving,FORK_LOCK,routeSide,impactLoad,sideGate,BLOCK,flight,courseTime,padAt,smooth,height,jumpPitch,clamp,lanes,action,fall,lateral} from './rules.js'
const {sin,cos,PI}=Math
const lane=4
const white='#fffdf2',yellow='#f5ce21',cyan='#00c8de',ink='#18202a'
const wall=tex.metal,solid=tex.plain
const mobile=/Android|LANcadeHandheld/i.test(navigator.userAgent)
// The fork uses the existing dynamic instance and deck-glow streams.
// Only a short section near the camera needs a live selection highlight.
function guideFork(b,d,side,gap,part,lights,lite,t,motion,remaining,age){
  const stop=b.split+b.entry
  if(d>=stop||d<b.announce)return
  if(b.split>d){
    portals(b,d,side,part,lights,t,lite,motion,remaining)
    part(b.split,0,.055,11.8,.055,.32,white)
  }
  if(!side){
    for(const s of [-1,1]){
      const x=s*2.65
      lights.deck(d+5,x,d+(lite?50:90),x,.95,.95,s<0?cyan:'#ffaf49',.69,.13)
    }
    return
  }
  const tone=side<0?'#62ebff':'#ffaf49'
  // Parallel guides before the line, then converge on the chosen deck.
  const pathX=z=>side*(gap(z)+2.65*(1-smooth(clamp((z-b.split)/b.entry,0,1))))
  const stride=lite?8:6,end=Math.min(stop,d+(lite?64:112))
  let z=b.split+Math.floor((d-4-b.split)/stride)*stride
  let x=pathX(z)
  for(;z<end;z+=stride){
    const far=z+stride,next=pathX(far)
    lights.deck(z,x,far,next,1.8,1.8,tone,.91,.08)
    const delta=next-x
    part(z+stride*.5,(x+next)*.5,.052,.23,.054,Math.hypot(stride,delta)+.08,tone,solid,0,false,-Math.atan(delta/stride))
    x=next
  }
  if(motion&&age>=0&&age<28){
    const pulse=d+Math.min(100,Math.max(14,b.split-d))*age/28
    lights.spread(pulse,pathX(pulse),.21,3.8,.71,tone,.92)
  }
  if(remaining<=0&&remaining>-15){
    const u=-remaining/15
    lights.deck(d-2,side*gap(d),d+3,side*gap(d+3),5+u*5,6+u*6,tone,(1-u)*(motion?.72:.23))
    if(motion)lights.sprite(7,d,side*gap(d),.15,3+u*11,3+u*11,0,1-u)
  }
  for(const s of [-1,1]){
    const active=side===s,color=active?tone:'#718698'
    for(let i=0;i<(lite?5:8);i++){
      const at=b.split-7-13*(i+Math.max(0,Math.floor((b.split-d-7)/13)))
      if(at<d||at>d+100)continue
      for(const k of [-1,1])
        part(at,s*2.65+k*.55,.107,1.48,.065,.37,color,solid,0,false,-k*.68+s*.24)
    }
  }
}
export function scene(canvas){
  const context=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'})
  if(!context||T.REVISION!=='160')return
  const gl=new T.WebGLRenderer({canvas,context}),world=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.15,1150)
  if(!gl.capabilities.isWebGL2){gl.dispose();return}
  // Linear vertex colours + sRGB atlas. One output transform, no auto exposure.
  const aa=edgeFilter(gl,mobile)
  // Match r160's opaque ordering, replacing stale sphere depths only inside
  // a recycled road batch. Keep material runs, decals and alpha order intact.
  gl.setOpaqueSort((a,b)=>a.groupOrder-b.groupOrder||a.renderOrder-b.renderOrder||
    a.material.id-b.material.id||
    (a.object.userData.sectionStart-b.object.userData.sectionStart)||a.z-b.z||a.id-b.id)
  gl.info.autoReset=false
  gl.outputColorSpace=T.SRGBColorSpace
  gl.toneMapping=T.NoToneMapping
  gl.toneMappingExposure=1
  world.fog=new T.Fog('#d6d4ce',125,490)
  world.background=new T.Color()
  const map=atlas(),relief=weatherAtlas(map.image),boxMat=boxMaterial(map,'static'),sky=horizon(world,palettes,mobile)
  map.anisotropy=Math.min(mobile?2:4,gl.capabilities.getMaxAnisotropy())
  const panels=surface(map),kit=hardware(world,map,mobile,sky.env)
  const hull=panels.clone(),ghostHull=panels.clone()
  ghostHull.transparent=true;ghostHull.opacity=.31;ghostHull.depthWrite=false;ghostHull.forceSinglePass=true
  const flame=new T.MeshBasicMaterial({map:exhaustMap(),transparent:true,side:T.DoubleSide,depthWrite:false,
    blending:T.AdditiveBlending,forceSinglePass:true})
  const cover=mobile?blockers():null
  const stage=new T.Group(),viewVolume=trackFrustum()
  world.add(stage)
  const models=machinery(kit,world)
  const movingMat=boxMaterial(map,'dynamic')
  const collect=receipts()
  const ships=new Map(),pool=[],stream=roadStream()
  const ground=groundShadows(panels)
  const lights=beacons(world,panels,boxMat,flame,mobile)
  // Pair the motion cache with its own instance storage so no stale
  // transforms survive a frame with fewer animated objects.
  const streams=Array.from({length:mobile?2:1},()=>{
    const effects=boxes(stage,movingMat,760,true,models.place),part=effects.put
    effects.mesh.visible=false
    return {effects,part,feedback:pilotEffects(part),animateDistrict:districtMotion(part,lights,kineticBatch(effects))}
  })
  let slot=0
  const panLane=chaseLane(),bankLane=followLane(.54)
  let selection=0,selectedAt=0,cachedTrack,cachedIndex,path,lastT=-1,follow,warp,roadX=0
  let warm=false,pending,closed=false,linearVariants
  function prepare(){
    // Ship skins, obstacles and pickups share shaders across all models.
    // Compile one representative of each missing material/attribute layout.
    // Ghost opacity, sector grade, drive, damage and VFX are uniforms.
    const variants=new T.Group()
    const {plate,strut,echo}=kit.geometry
    for(const [geo,mat] of [[plate,kit.parts.plates],[strut,kit.parts.frame],[plate,kit.parts.glow]]){
      const proxy=new T.InstancedMesh(geo,mat,1)
      proxy.setColorAt(0,new T.Color())
      variants.add(proxy)
    }
    variants.add(new T.Mesh(echo,ghostHull),new T.Mesh(echo,kit.parts.inventory))
    if(sky.steady)variants.add(new T.Mesh(sky.sky.geometry,sky.transition),new T.Mesh(sky.sky.geometry,sky.steady))
    linearVariants=variants
    for(const map of sky.maps)gl.initTexture(map)
    aa.prepare()
    // Only use the parallel path when the driver supports it. r160 polls
    // material properties until completion, so dispose after polling ends.
    if(gl.compileAsync&&gl.extensions.has('KHR_parallel_shader_compile')){
      pending=Promise.all([gl.compileAsync(world,cam),gl.compileAsync(variants,cam,world)])
        .catch(()=>{warm=false}).finally(()=>{pending=null;if(closed)dispose()})
    }else{
      gl.compile(world,cam)
      gl.compile(variants,cam,world)
    }
    warm=true
  }
  const ghosts=new Map(),shoot=cameraRig(),suspend=suspension(),descend=descent(),react=response()
  const grade=palette(panels,boxMat,relief,mobile,sky.sand)
  sky.field.value=grade.sun.map
  const ready=Promise.all([sky.ready,grade.ready]).then(ok=>ok.every(Boolean))
  const up=new T.Vector3(0,1,0),forward=new T.Vector3(),arm=new T.Vector3()
  function render(frame){
    function paintWorld(){
      // r160 caches distinct programs for screen (sRGB) and scene target
      // (linear). Include normally absent ghosts, sky blend and reactors
      // while the actual scene framebuffer is bound.
      if(linearVariants&&gl.getRenderTarget()){
        gl.compile(linearVariants,cam,world)
        linearVariants=null
      }
      gl.render(world,cam)
    }
    const {t,r,track,me,shot,others=[],prefs={},preview=false,poster=false}=frame
    const quality=prefs.quality??2,compact=quality===1,retro=prefs.retro!==false
    const width=canvas.clientWidth||640,h=canvas.clientHeight||320
    const cap=preview?(mobile?1280:1920):compact?640:mobile?(quality===2?1280:960):(quality===2?1920:1280)
    const scale=preview?Math.min(cap/width,2):Math.min(cap/width,retro?1:1.45)*(retro?.87:1)
    const w=Math.max(1,Math.round(width*scale)),ch=Math.max(1,Math.round(h*scale))
    if(w!==canvas.width||ch!==canvas.height)gl.setSize(w,ch,false)
    const run=flight(me,Math.max(0,me.exit??frame.finishTick??t),r),time=run.time,index=Math.floor(time/BLOCK),block=track(index)
    const loss=preview||poster?null:frame.loss??descend(me,t,block,run)
    if(loss)run.d+=loss.travel
    const motion=!frame.reduced,tilt=motion&&prefs.bank!==false
    // Never rewind to the scored metre when a replay holds its last frame.
    const impactTick=me.exit!=null&&me.contact?.level==='fatal'?Math.min(t,me.exit+69):t
    const hit=loss||preview||poster?null:react(me,impactTick,motion,run.v)
    const scored=run.d
    run.d+=hit?.travel||0
    const pit=hit&&hit.split===hit.pit?hit.pit:null
    if(pit&&Number.isFinite(hit.c.centre)){
      // The intact far edge limits how far the wreck can slide into a slab.
      const room=Math.max(0,hit.c.centre+2.6-run.d)
      if(room)run.d+=room*-Math.expm1(-run.v*pit.t/(216*room))
    }
    const advance=hit?run.d-scored:0
    const {d,v}=run,load=impactLoad(me,me.exit??t),nominal=v/(1-.5*load)
    const speed=clamp((nominal-180)/540,0,1)
    const dip=load?smooth(clamp((t-me.crash.at)/6,0,1))*load:0
    const powers=r.mode==='solo'||(r.mode==='standard'&&t<21600)
    const shields=powers||(r.mode==='pure'&&t<21600)
    const recoil=shot||pit?null:hit
    cam.aspect=w/ch
    const [,,metal,signal,carbon]=palettes[block.sector]
    const horizonRange=shot?292:Math.max(295,Math.min(nominal,720)/3.6*1.65+85)
    // Once the lens faces the shaft, keep the immediate lip and its
    // surroundings. Fade the distant road before retiring its sections.
    const plunge=loss||pit?smooth(clamp(((loss||pit).u-.45)*2,0,1)):0
    const maxDistance=horizonRange+(116-horizonRange)*plunge
    // 200 m/s * (0.85 s preview + 0.50 s input) = 270 m. Retain the
    // existing 415 m look-ahead for combinations and the native second cue.
    world.fog.near=(81+nominal/10)*(1-.66*plunge);world.fog.far=maxDistance+18-24*plunge
    movingMat.userData.range.value=maxDistance
    const reset=cachedTrack!==track
    const cut=reset||preview||me.slot!==follow||t<lastT-2||t-lastT>12
    const fx=preview||poster?null:suspend(me,t,block,cut,motion)
    const chase=shot?null:fx
    const fov=poster?69:preview?68:motion?89+speed*10-(recoil?recoil.fov:4*dip)+(chase?.fov||0):94
    cam.fov=360/PI*Math.atan(Math.tan(fov*PI/360)/Math.max(1.25,cam.aspect))
    cam.updateProjectionMatrix()
    const dt=cut?0:clamp(t-lastT,0,6)
    if(cut)ghosts.clear()
    if(reset||cachedIndex!==index){
      path=route(track,r,index);cachedIndex=index;cachedTrack=track
    }
    const {roads,gap,band}=path
    const gates=path.gates.filter(g=>g.d>d-15&&g.d<d+maxDistance)
    const offset=(z,p)=>(p.branch||0)*gap(z)
    models.begin(d,cx(d),cy(d),motion?t:0,compact,mobile)
    const start=Math.floor((d-(shot?146:16))/64),end=Math.floor((d+maxDistance)/64)
    const lite=compact||mobile
    // Consume previous predictions first. Invalidate jobs before any
    // camera cut into a different course or graphics profile.
    stream.plan(path,d,end,lite,false)
    const [nearLOD,farLOD]=thresholds(path,d,lite)
    // The span is at most 438 metres. Keep section buffers alive over laps.
    for(let i=0;i<8;i++){
      const n=start+i,slot=(n+8)%8
      let item=pool[slot]
      if(n>end){item?.show(false);if(reset&&item)item.start=null;continue}
      // Offset the two LOD changes by ~21 m from each other and
      // from pool recycling. At race speed they fall on separate frames.
      const ahead=n*64-d
      const detail=ahead>farLOD?-1:ahead>nearLOD?0:1
      if(!item)item=pool[slot]=section(stage,panels,boxMat,models,cover)
      if(reset||item.start!==n||item.detail!==detail||item.lite!==lite){
        stream.apply(item,n,path,detail,lite,!reset&&item.start===n&&item.lite===lite)
        item.lite=lite
        item.start=n;item.detail=detail
      }
    }
    if(!preview&&!poster&&!reset)stream.plan(path,d,end,lite,true)
    const ox=cx(d),oy=cy(d),dir=yaw(d),roll=bank(d)
    stage.position.set(-ox,-oy,d)
    lights.begin(d,ox,oy,compact||mobile)
    const previous=index%4===0&&index>0?track(index-1).sector:block.sector
    const c=condition(block,time,r.events,motion)
    const lightMix=sky.update(previous,block.sector,(time-block.base)/94,ox,oy,c,motion?t:0,d)
    grade(previous,block.sector,lightMix,quality,c,motion?t:0)
    const branch=block.fork?me.branch||0:0,choice=block.fork?routeSide(me):0
    const selected=block.fork&&time-block.base<FORK_LOCK+55?choice:0
    if(selected!==selection||cut){selection=selected;selectedAt=t}
    const age=t-selectedAt,remaining=FORK_LOCK+block.base-time
    const enclosed=block.fork?branch<0&&gap(d)>8.85:inside(d)
    const tunnelLight=block.fork?enclosed?1:0:shelter(d)
    grade.sun.update(previous,block.sector,lightMix,ox,oy,d,tunnelLight)
    kit.daylight(previous,block.sector,lightMix,quality,tunnelLight,grade.sun)
    streams[slot].effects.mesh.visible=false
    slot=(slot+1)%streams.length
    const {effects,part,feedback,animateDistrict}=streams[slot]
    effects.mesh.visible=true
    effects.mesh.count=0
    // Moving scenery is isolated from the static section buffers.
    for(let j=Math.floor(d/24);j<Math.ceil((d+175)/24);j++){
      const z=j*24+4,b=band(z)
      if(inside(z)||b.fork)continue
      if(b.event===2)for(const s of [-1,1]){
        const train=z+(time*.9)%24
        part(train,s*(b.n*2+6.6),.2,3.8,4,23.72,white,tex.window,0,false,0,'Railcar')
        part(train,s*(b.n*2+6.6),1.99,4,.45,23.9,signal)
      }
    }
    for(const mid of roads(d-18))for(let k=0;k<7;k++){
      const w=(d%8)+k*.57
      part(d-16-w,mid+(k-3)*1.76,-1-w*.64,1.6,.6,6,carbon,wall,sin(k+w))
    }
    for(const b of path.sections)if(b.fork)
      guideFork(b,d,b.i===index?choice:0,gap,part,lights,lite,t,motion,b.base+FORK_LOCK-time,age)

    function obstacle(base){
      const a=action(base.k),z=base.d,edge=base.n*2,delta=base.tick-time
      if(!fall(base.k)&&(me.brokenGate===base.tick||me.impact===base.k&&me.flash-20===base.tick-(me.shift||0)))return
      const open=clamp(delta/60,0,1)
      for(const mid of roads(z)){
        const g=sideGate(base,mid)
        const district=sectorKit(band(z).sector),detailed=z-d<(branch*mid<0?30:compact?58:mobile?81:110)
        models.district(district)
        if(g.hazard)movingGate(g,mid,time,part,lights,gap,motion,detailed,district)
        const bar=(x,y,w,h,depth,c,m=solid,roll=0,asset)=>part(z,x+mid,y,w,h,depth,c,m,roll,false,0,asset)
        if(lateral(g.k)){
          laneWarning(g,mid,time,lights,gap,motion,compact||mobile)
          if(!g.hazard)for(const x of g.closed){
            const drone=g.k===4,lift=g.k===13?open*3:drone?.32+(motion?.22*sin(t*.12):0):0
            const dx=g.k===5?open*3:0
            const pos=mid+x*lane+dx
            if(detailed){
              if(drone||g.k===3)airUnit(part,drone,z,pos,1.6+lift,motion?t*.11:0)
              else{
                const id=g.k===17?'Iris':g.k===5?'Slide':g.k>=13?'Door':'Block'
                bar(x*lane+dx,1.6+lift,1,1,1,white,wall,0,id)
                if(g.k>=13)for(const s of [-1,1])
                  part(z-.84,pos+s*1.52,1.61+lift*.5,s,1+lift/3,1,ink,solid,0,false,0,g.k===13?'Ram':'Rail')
              }
            }else bar(x*lane+dx,1.6+lift,3.83,drone?1.6:3.2,drone?1.6:2.6,g.k===3?'#d25526':white,wall)
            if(drone)scanner(part,lights,z,pos,1.6+lift,pos,motion?.84+.16*sin(t*.21):1,detailed)
            else{
              // Inset running light and retroreflective corner tape.
              part(z-1.37,pos,2.79+lift,2.45,.26,.12,'#ff2310')
              if(detailed&&g.k<3)for(const side of [-1,1]){
                part(z-1.32,pos+side*1.52,1.67,.24,1.71,.12,'#ff2712')
                part(z-1.36,pos+side*1.52,1.67,.083,1.55,.09,'#ff4330')
              }
              part(z-1.38,pos,.99+lift,1.81,.23,.11,'#ff2012')
              lights.spread(z-1.49,pos,2.79+lift,3.54,.87,'#ff2012',.63)
              if(z-d<108)for(const side of [-1,1]){
                const latch=pos+side*1.29
                part(z-1.36,latch,.67+lift,.79,.43,.12,white,tex.stripe)
                part(z-1.38,latch,2.51+lift,.52,.11,.08,white)
              }
            }
            for(const s of [-1,1]){
              const post=mid+x*lane+dx+s*(drone?1.45:1.55)
              lights.spread(z-1.36,post,1.6+lift,1.25,drone?2.16:4.15,'#ff2716',.4)
              if(!drone&&z-d<88){
                const y=.21+lift
                part(z-1.34,post,y,.63,.36,.29,ink)
                part(z-1.51,post,y,.45,.11,.08,'#ff4933')
                lights.spread(z-1.64,post,y,2.38,.67,'#ff3321',.58)
              }
              if(drone){
                if(!detailed)bar(x*lane+s*1.5,2.3+lift,1.35,.17,.8,ink)
                bar(x*lane+s*1.77,1.57+lift,.13,1.14,1.42,'#ff4726')
              }else bar(x*lane+dx+s*1.77,1.52+lift,.14,3.05,2.62,'#ff331b')
            }
            if(g.k===15||g.k===17)bar(x*lane,3.57,3.72,.45,1.8,signal,solid,(g.k===17?PI:1.57)*open)
          }
          if(g.target!=null&&!g.coast)for(const x of lanes(g.n))if(!g.closed.includes(x)){
            const sign=padAt(g,x),tone=sign>0?'#29ff75':'#ff4145'
            if(z-d<110)part(z-4.58,mid+x*4,.018,3.04,.034,8.74,'#131825')
            for(let q=0;q<3;q++){
              const at=z-1.6-q*3
              for(const side of [-1,1])
                part(at,mid+x*4+side*.65,.083,1.56,.075,.53,tone,solid,0,false,-sign*side*.54)
              if(z-d<85)lights.spread(at,mid+x*4,.09,4,.34,tone,.25)
            }
          }
        }else if(fall(g.k)){
          // One shoulder sign at the actual takeoff lip, outside the playable
          // surface. On a fork each road uses its own outer guardrail.
          const at=g.start??z,side=Math.sign(mid)||1
          const w=inside(at+4)?1.54:2.46
          const x=side*(gap(at)+path.width(at,side)+w*.5+.08)
          part(at,x,1.04,.24,2.1,.28,ink,tex.stripe)
          part(at,x,2.65,w,2.1,.24,ink)
          part(at-.16,x,2.97,w-.2,1.24,.1,white,tex.jump)
          // Two ledges separated by negative space below the jump chevrons.
          for(const s of [-1,1])part(at-.16,x+s*w*.31,2,w*.29,.37,.1,yellow)
          lights.spread(at-.26,x,2.89,w*1.6,2.3,yellow,.29)
        }else if(!g.hazard&&a==='J'){
          const laser=g.k===8
          if(laser){
            bar(0,.62,edge*2,.087,.12,white)
            bar(0,.62,edge*2,.18,.08,yellow)
            lights.spread(z-.18,mid,.62,edge*3,1.31,'#ffba10',.74)
            for(const s of [-1,1]){
              const x=s*(edge-.31)
              if(detailed)bar(x,.67,1,1,1,ink,solid,0,'Laser')
              else bar(x,.71,.56,1.42,1.3,ink,tex.grate)
              bar(x,1.43,.57,.18,1.32,yellow)
              bar(x,.62,.65,.42,1.47,white)
              lights.spread(z-.86,mid+x,.62,2.31,2.31,yellow,.92)
            }
          }else{
            if(detailed)for(let x=2-edge;x<edge;x+=4)bar(x,.52,1,1,1,yellow,solid,0,'Jump')
            else bar(0,.52,edge*2,1.05,1.05,yellow,solid)
            part(z-.57,mid,.973,edge*2,.17,.14,'#ffdc19')
            if(z-d<96)for(const s of [-1,1])
              part(z-.59,mid+s*(edge-.63),.43,1.1,.38,.15,white,tex.stripe)
          }
          actionLights(g,mid,part,lights,z-d<96,laser?.62:.98,z-.73)
        }else if(!g.hazard){
          const y=2.64
          if(detailed){
            for(let x=2-edge;x<edge;x+=4)bar(x,y,1,1,1,metal,wall,0,g.k===11?'Pipe':'Shutter')
            for(const s of [-1,1])bar(s*(edge+.24),y,1,.87,1,ink,solid,0,'Rail')
          }else bar(0,y,edge*2+1,2.7,1.8,metal,wall)
          part(z-.97,mid,1.39,edge*2,.19,.17,'#1cefff')
          actionLights(g,mid,part,lights,z-d<96,1.39,z-1.05)
          if(g.k===14)for(const s of [-1,1]){
            const x=s*(edge-.45)
            bar(x,3.2,1.28,.25,2.14,cyan,solid,s*PI*open)
          }
          if(g.k===11){
            // A cooling rack above the shutter. Avoid red on duck gates.
            for(let j=0;j<3;j++)bar(0,4+j*.48,edge*2,.36,.91,'#92a7b5',tex.conduit)
            for(const x of [-edge+.45,0,edge-.45]){
              bar(x,4.52,.62,1.66,1.16,ink)
              bar(x,4.52,.17,1.3,1.21,cyan)
            }
          }
          if(g.k===12)for(const x of [-edge,edge])bar(x,4,.3,7,.5,ink)
          if(z-d<94)for(const s of [-1,1]){
            const x=mid+s*(edge+.24)
            part(z-1.03,x,y,.54,2.78,.53,ink)
            part(z-1.34,x,y,.17,2.27,.15,cyan)
            lights.spread(z-1.5,x,y,1.15,3.73,'#15ddea',.36)
          }
        }
        if(g.target!=null&&powers&&me.scan>t)for(const s of [-1,1])
          part(z-6,mid+4*g.target+s*1.65,.09,.11,.08,11,'#99f7ff')
        if(g.cell&&delta>0&&powers){
          const y=cellHeight(g)
          powerCell(part,lights,g.cell,z,mid+g.pick*4,y,d,t,motion,compact||mobile)
        }
      }
    }
    // Once the pilot clears an overhead gate, don't let it mask the chase camera.
    if(shot?.kind!=='hero'){
      for(const g of gates)if(g.d>=d||action(g.k)==='J'&&!fall(g.k))obstacle(g)
    }
    if(!preview)for(const g of path.gates){
      if(fall(g.k)&&g.start<d+135&&g.end>d-8)shaftLights(path,g,d,t,lights,part,lite,motion)
    }
    if(d<48)for(let i=0;i<3;i++){
      const lit=t>=0||t>=-180+i*60
      part(50.27,(i-1)*1.32,6.12,.84,.72,.24,lit?(t>=0?'#64ffa4':'#ff2a16'):'#160e18')
    }
    if(shot?.kind!=='hero'&&powers&&me.threat?.a===4)obstacle({k:4,closed:[me.threat.x],n:block.n,d:flight(me,me.threat.at,r).d,tick:courseTime(me,me.threat.at)})
    const used=new Set()
    let secondary
    function rider(p,ghost,opacity=1){
      const z=ghost?d+(p.ahead||0)-advance:d
      const axis=yaw(z),banking=bank(z)

      const key=[p.ship,p.slot,p.profileColor,ghost,quality,preview].join(':')
      let model=ships.get(key)
      if(!model){
        const paint=ghost?ghostHull.clone():hull
        model=craft(p.ship||0,p.slot,p.profileColor,ghost,paint,flame,quality,kit,preview)
        if(ghost)model.userData.echo=paint
        world.add(model);ships.set(key,model)
      }
      used.add(key)
      model.userData.resident=true
      // The opposite road peels away from the pilot. Accent the ghost
      // only while the silhouettes separate, respecting its normal fade.
      const separation=ghost&&p.branch*branch<0?smooth(clamp(gap(z)/4,0,1))*smooth(clamp((9.4-gap(z))/3,0,1)):0
      if(ghost){
        model.userData.echo.opacity=(shot?.88:.32+.24*separation)*opacity
        if(shot)secondary=model
      }
      const m=model.userData,init=cut||m.last==null||t-m.last>10||!motion
      m.laneMotion??=laneMotion()
      const laneX=m.laneMotion(m,p,dt,init,frame.laneFraction,v)
      m.last=t
      m.low=(m.low||0)+((p.low?1:0)-(m.low||0))*(init?1:1-Math.exp(-dt*.47))
      // Follow the signed tangent of the fork on entry and on rejoining.
      const bend=p.branch?Math.atan(p.branch*(gap(z+3)-gap(z-3))/6):0
      const compression=smooth(m.low),turn=clamp(m.turn+(motion?bend*1.65:0),-1.12,1.12)
      const recoilHit=ghost?null:hit
      const crash=ghost?null:loss||pit
      const pos=offset(z,p)+laneX*lane+(crash?.x||recoilHit?.x||0)+(recoilHit?.drift||0),dead=p.exit!=null
      const hurt=!recoilHit&&motion&&p.flash>t&&!dead?clamp((p.flash-t)/20,0,1):0
      const falling=crash?crash.age<2.4:recoilHit?.fatal&&recoilHit.age<2.4
      let lift=crash?crash.y:HOVER-.5*compression+height(p)+(recoilHit?recoilHit.y-3.1*recoilHit.drop:0)+(!ghost&&fx?fx.settle:0)+(motion?.032*sin(t*.15):0)
      if(recoilHit?.speed){
        lift=Math.max(.48,lift+recoilHit.rise)
        recoilHit.lift=lift
      }
      if(separation){
        const color=p.profileColor||liveries[p.slot%12]
        for(const s of [-1,1])lights.spread(z-1.6,pos+s*.76,lift,1.31,.53,color,opacity*separation*.88)
      }
      const side=pos*cos(banking)-lift*sin(banking)
      model.position.set(cx(z)-ox+side*cos(axis),cy(z)-oy+pos*sin(banking)+lift*cos(banking),d-z-side*sin(axis))
      model.rotation.set(pitch(z)+(crash?crash.pitch:jumpPitch(p)+(recoilHit?.pitch||0))-.12*compression*(1-compression),
        axis-m.turn*.16-bend+(recoilHit?.yaw||0)-(crash&&motion?crash.dir*crash.u*.22:0),
        banking-turn*.27+(recoilHit?.roll||0)+(crash&&motion?crash.roll:0)+hurt*.16*sin(t*1.14),'YXZ')
      model.scale.set(.93-.09*compression,1-.45*compression,.96+.055*compression)
      const debris=crash||recoilHit?.split
      const wreck=m.damage?.update(p,t,motion,debris)
      if(ghost&&motion&&p.contact&&t-p.contact.at<12&&t>=p.contact.at&&p.contact.level!=='near'){
        lights.spread(z,pos,lift,3.8,2,p.contact.guard?cyan:yellow,opacity*.49*(1-(t-p.contact.at)/12))
      }
      model.visible=!dead||falling||wreck
      if(!ghost){
        const receipt=collect(p,t,cut||!powers)
        if(receipt&&!(p.flash>t))absorb(receipt,lights,d,pos,lift,compact||mobile,motion)
        if(loss)wreckEffects(loss,z,pos,lift,lights,lite,motion)
        else if(!preview){
          if(hit){
            models.district(hit.c.sector)
            collisionFX(hit,d,offset(d,p)+p.x*lane+hit.drift,lift,part,lights,lite,motion)
          }
          feedback(p,t,d,pos,lift,lite,motion,lights,compression,hit)
        }
        const drive=drivePulse(p,t),boost=Math.max(0,drive),brake=Math.max(0,-drive)
        const over=driving(p,t)&&drive>0
        kit.power(model,t,speed,motion,dead&&!falling,drive,fx,loss,over)
        const warpAge=t-p.warp?.at
        if(!dead&&warpAge>=0&&warpAge<25){
          const u=warpAge/25
          for(const s of [-1,1]){
            const x=pos+s*(motion?1.45+1.6*u:1.7)
            lights.spread(d,x,lift,1.8,2.4,'#937bff',.85*(1-u))
            if(motion)for(let i=0;i<(lite?4:8);i++){
              const z=d+((i*5+25*(1-u))%25)
              lights.spark(z,x,lift+.22*(i%4),.088,1.6,.6*s,'#bddeff',1-u)
            }
          }
        }
        const jet=model.userData.jet
        jet.visible=!dead||falling
        jet.scale.z=motion?(1.54+.53*speed+.078*sin(t*.63)+.04*sin(t*1.37))*(1-.79*brake)+.71*boost:
          1.45+.32*boost-.68*brake
        if(falling)jet.scale.z*=crash?crash.power:.36
        const scar=p.scar
        const repair=scar&&p.repairAt>=scar.at?clamp((t-p.repairAt)/20,0,1):0
        m.cracked=scar?.zone==='visor'&&repair<.65
        const flicker=scar&&motion?(1-repair)*(.5+.5*sin(t*.71))**3*(scar.zone==='engine'?.83:.42):0
        if(hit&&motion)jet.scale.z*=1-.66*hit.power*(1-smooth(Math.min(1,hit.age/16)))
        jet.scale.y=fx&&motion?1-.19*fx.apex:1
        if(fx){
          if(motion)jet.scale.z*=1+.4*fx.launch+.25*fx.apex
          ionWake(fx,lights,d,pos,lift,t,turn,lite,motion)
        }
        flame.opacity=.88+.09*speed+.09*boost+(motion?.046*sin(t*.47):0)
        lights.exhaust(jet,drive,crash,scar,flicker,over)
        hull.color.setScalar(enclosed?.62:1)
        const charge=loss&&motion&&loss.sector===2?loss.u:hit&&hit.c.material==='plasma'&&motion?.5*hit.fade*(1+sin(t*1.72)):0
        kit.parts.skin.color.setRGB(1+charge*.36,1-hurt*.7,1-hurt*.83+charge*1.56)
        const sweep=motion&&selected&&age<28
        const wave=sweep?d+Math.min(100,Math.max(14,band(d).split-d))*age/28:0
        ground(pos,d,lift,turn,dead?1:0,compact,enclosed,sectorKit(block.sector),over?2:drive,
          selected,wave,sweep?.85:0,selected&&remaining<=30?.08:0,fx)
        // Two short guards on the followed ship. No solid plate over a jump or gap.
        if(shields&&!dead&&t>=0&&!preview&&(p.shield||p.immune>t)){
          const hit=p.immune>t
          for(const s of [-1,1]){
            part(d-1.42,pos+s*1.41,lift-.21,.094,.084,hit?1.46:.77,hit?'#c3faff':'#45d6e7')
            part(d-1.83,pos+s*1.31,lift-.28,.24,.068,.12,cyan,solid,s*.56)
          }
        }
      }
      if(!dead||falling||wreck&&debris)models.ship(model,debris,lite)
      m.bankAngle=turn
      return m
    }
    // Retain a departing ghost until its opacity reaches zero. Each one
    // has a single transparent draw with its own independently faded material.
    const count=shot?1:[1,3,0][prefs.ghosts??(others.length>1?1:0)]
    const ghostKeys=new Set()
    for(const p of others){
      const key=p.id??p.slot
      if(ghostKeys.size>=count)break
      const dz=(p.ahead||0)-advance
      const separation=Math.max(Math.abs(p.x-me.x+(offset(d+dz,p)-offset(d,me))/lane),Math.abs(dz)*.114)
      const rear=shot?24:3.2
      if(separation<.32||dz< -rear||dz>64)continue
      const a=smooth(clamp((separation-.32)/.43,0,1))*smooth(clamp((dz+rear)/2,0,1))*smooth(clamp((64-dz)/17,0,1))
      const old=ghosts.get(key)
      if(!old&&ghosts.size>=count)continue
      ghostKeys.add(key)
      ghosts.set(key,{p,target:a,f:old?.f??0})
    }
    for(const [key,g] of ghosts){
      const goal=ghostKeys.has(key)?g.target:0
      g.f+=clamp(goal-g.f,-dt/9,dt/11)
      if(!goal&&g.f<=0){ghosts.delete(key);continue}
      rider(g.p,true,smooth(g.f))
    }
    const pilotPose=rider(me,false)
    for(const [key,obj] of ships)if(!used.has(key)){
      obj.visible=false
      // Keep the CPU templates warm for camera cuts. Release only this
      // pilot's unique panel buffers, never the shared castings.
      if(obj.userData.resident){
        obj.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh)o.geometry.dispose()})
        obj.userData.resident=false
      }
      if(ships.size>16){obj.userData.echo?.dispose();world.remove(obj);ships.delete(key)}
    }
    // Keep fork geometry and impact momentum independent of lane damping.
    const road=offset(d,me)+(hit?.eyeSide||0),side=road+me.x*lane
    const resetPan=cut||!motion||me.warp?.at!==warp
    warp=me.warp?.at
    roadX=resetPan?road:roadX+(road-roadX)*(1-Math.exp(-dt*.38))
    const cameraX=roadX+panLane(pilotPose,dt,resetPan)*lane
    const lean=bankLane(resetPan?0:pilotPose.bankAngle,dt,resetPan)
    lastT=t;follow=me.slot
    const back=preview?5.67:7.18+speed*.28+(chase?.back||0)+(recoil?.back||0),orbit=poster?3.7:preview?3.25:0
    const base=cameraX*sin(roll)
    const camHeight=(preview?2.45:2.61)+height(me)*.37+(recoil?recoil.jolt+.32*recoil.rise+(recoil.speed?1.12*smooth(Math.min(1,recoil.real/35)):0):0)+(chase?chase.rise+chase.camera:0)+(tilt&&!preview?.014*speed*sin(t*1.07):0)
    arm.set(orbit+cameraX*cos(roll),camHeight+base-pitch(d)*back,back).applyAxisAngle(up,dir)
    cam.position.copy(arm)
    if(preview){
      cam.lookAt(side*cos(dir),base+(poster?1.19:1.04),-side*sin(dir))
      if(poster)cam.rotateZ(-.105)
    }else{
      const look=24+speed*8,at=d+look
      const blend=me.branch?smooth(clamp((time-block.base-FORK_LOCK)/16,0,1)):0
      const nextSide=cameraX*.87+(offset(at,me)-offset(d,me))*blend
      forward.set(cx(at)-ox+nextSide*cos(yaw(at)),cy(at)-oy+1.37+base+height(me)*.29-(chase?.rise||0)*.26,-look-nextSide*sin(yaw(at)))
      cam.lookAt(forward)
      if(recoil?.fatal&&motion){
        const blend=smooth(Math.min(1,recoil.age/22))
        const target=offset(d,me)+me.x*lane+recoil.drift
        arm.set(target*cos(dir),target*sin(roll)+1.16+recoil.rise*.58,-target*sin(dir))
        cam.lookAt(forward.lerp(arm,blend))
      }
      if(loss||pit)dropCamera(cam,arm,forward,up,loss||pit,roll,dir,pitch(d),cameraX,motion)
      if(tilt)cam.rotateZ(clamp(roll*.43+lean*.022+(recoil?.tilt||0)+(yaw(at)-dir)*.18,-.103,.103))
    }
    if(shot&&!loss&&!pit){
      shoot(cam,shot,me,others[0],d,t,v,path,sectorKit(block.sector),cameraX,dt,cut,motion,tilt,0,hit)
      if(secondary){
        const distance=secondary.position.distanceTo(cam.position)
        secondary.userData.echo.opacity*=smooth(clamp((distance-3.6)/2.3,0,1))
      }
      const rear=[2,3,4,7].includes(shot.active)
      if(rear){world.fog.near=52;world.fog.far=142}
      sky.sky.rotation.y=Math.atan2(2*(cam.quaternion.x*cam.quaternion.z+cam.quaternion.w*cam.quaternion.y),
        1-2*(cam.quaternion.x**2+cam.quaternion.y**2))
    }else sky.sky.rotation.y=0
    const frustum=viewVolume(cam,stage)
    cover?.begin(cam,stage)
    for(let n=start;n<=end;n++)pool[(n+8)%8].show(true,frustum)
    animateDistrict(path,d,motion?t:0,compact,mobile,frustum,Infinity,shot?146:16)
    // Two drifting steam sprites per visible stack, last in the budget
    // so debris and pilot cues always have priority. Towers are upright.
    const haze=compact||mobile?208:288
    for(let j=Math.floor(d/128)*16+14;j*8+4<d+haze;j+=16){
      const z=j*8+4,dist=z-d
      if(dist<40||inside(z)||bridgeAt(j))continue
      const b=band(z)
      if(!b.sector||b.sector>=3||b.fork)continue
      const x=((j>>4)%2?-1:1)*(b.n*2+17),a=bank(z)
      const fade=clamp(Math.min((dist-40)/30,(haze-dist)/64),0,1)
      for(let k=0;k<2;k++){
        const age=((motion?t:0)+j*13+k*110)%220/220
        const w=(b.sector===1?10:17)*(1+age),u=x+age*7,y=25+age*18
        lights.sprite(2,z,cos(a)*u+sin(a)*y,cos(a)*y-sin(a)*u,w,w*1.1,
          age+k*2,.24*fade*sin(age*PI))
      }
    }
    models.district(sectorKit(block.sector))
    if(branch)branchEffects(band(d),d,branch,gap,part,lights,t,lite,motion)
    incidents(c,path,part,lights,d,time,compact||mobile,motion)
    atmosphere(lights,band,d,t,quality,mobile,motion,path.width)
    if(block.sector===3&&motion&&!shot&&!loss&&!pit&&!enclosed&&!preview)
      flurry(lights,band,d,t,v,quality,mobile,cameraX,camHeight)
    effects.finish();models.finish(frustum);lights.finish(cam,ch)
    // Warm up the actual garage/grid permutations before active racing.
    if(!warm&&(preview||t<0))prepare()
    gl.info.reset()
    return aa.draw(paintWorld,w,ch,quality,retro,preview,!motion)
  }
  function dispose(){
    for(const model of ships.values())model.userData.echo?.dispose()
    models.dispose();lights.dispose();aa.dispose()
    world.traverse(o=>{o.geometry?.dispose();if(o.isInstancedMesh)o.dispose()})
    for(const m of [panels,boxMat,movingMat,hull,ghostHull,flame])m.dispose()
    for(const m of [map,relief,flame.map])m.dispose()
    grade.close();kit.dispose();sky.close();ships.clear();pool.length=0;gl.dispose();gl.forceContextLoss()
  }
  return {render,ready,close(){
    if(closed)return
    closed=true;stream.stop()
    if(!pending)dispose()
  }}
}
