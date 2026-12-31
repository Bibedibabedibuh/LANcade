import {chart} from './districts.js'
import {conditions} from './rules.js'
import {production,animateFactory,productionPlate,workLights} from './production.js'
import {motionSource} from './movement.js'
import {cameraTilt} from './camera.js'
import {lighting} from './lighting.js'
import {palettes,landscapeField,weatherLayer} from './environment.js'
import * as T from '../triggerfriends/three.module.min.js'
import {finale} from './finale.js'
import {actors} from './actors.js'
import {terrain,factory,paint} from './models.js'
import {effects} from './effects.js'
import {neutral,badge,targetPoint,fieldFor,colors,types,clamp,dist} from './rules.js'
const roofHeight={hq:8.1,press:5.1,garage:6.4,mill:6.7,crane:8.6}

// Sparse windblown dust over the desert only. One transparent draw for all
// the clouds, depth-tested so the tops of vehicles and buildings stay clear.
function dust(field){
 const sheet=document.createElement('canvas')
 sheet.width=sheet.height=128
 const ctx=sheet.getContext('2d')
 for(let j=0;j<20;j++){
  const x=64+Math.sin(j*19)*26,y=64+Math.cos(j*11)*24
  const soft=ctx.createRadialGradient(x,y,0,x,y,34)
  soft.addColorStop(0,'#ffdea766');soft.addColorStop(1,'#ffdea700')
  ctx.fillStyle=soft;ctx.fillRect(0,0,128,128)
 }
 const map=new T.CanvasTexture(sheet)
 map.colorSpace=T.SRGBColorSpace
 const geo=new T.PlaneGeometry(1,1);geo.rotateX(-Math.PI/2)
 const clouds=new T.InstancedMesh(geo,new T.MeshBasicMaterial({map,transparent:true,opacity:.23,depthWrite:false}),Math.min(96,field.city*9))
 const m=new T.Matrix4()
 clouds.frustumCulled=false
 function wind(time,strength){
  clouds.visible=strength>0
  if(!clouds.visible)return
  clouds.material.opacity=.23*strength
  for(let i=0;i<clouds.count;i++){
   const t=(time*(.000024+.000003*(i%4))+i*.618)%1
   const district=field.centers[i%field.centers.length]
   const x=district.x+Math.sin(i*2.4)*84+(t-.5)*68
   const z=district.y+Math.cos(i*2.4)*67+Math.sin(t*5)*3
   const size=Math.sin(Math.PI*t)
   m.makeScale(size*(28+i%5*4),1,size*(7+i%3*3)).setPosition(x,1.15,z)
   clouds.setMatrixAt(i,m)
  }
  clouds.instanceMatrix.needsUpdate=true
 }
 return {clouds,wind}
}

export function scene(canvas,overlay,mini,field=fieldFor(),landscape='desert'){
 const {map,lanes,yards,rx,ry}=field
 const palette=palettes[landscape],precipitation=weatherLayer()
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false})
 renderer.setPixelRatio(Math.min(1.6,devicePixelRatio))
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 const world=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,3000)
 world.background=new T.Color(0xe4aa74)
 const sun=new T.DirectionalLight(0xffdeae,2.65)
 sun.position.set(-177,169.5,102).multiplyScalar(2.5);sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-ry-70,right:ry+70,bottom:-ry-56,top:ry+56,near:.5,far:1400})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0003;sun.shadow.normalBias=.05
 const {clouds,wind}=dust(field)
 world.add(clouds,sun.target)
 const lights=[]
 const district=landscapeField(field,landscape)
 const scenery=terrain(lights,district)
 const lamps=lighting(world,lights,field.limit,field.city)
 const fleet=actors(world,field.limit,lamps)
 const sky=new T.HemisphereLight(0xfff1e8,0xb7afdc,1.37)
 lamps.terrain(scenery)
 const daylight=new T.Color(landscape==='desert'?0xffdeae:landscape==='snow'?0xfff8ef:0xfff0ce)
 const dusk=new T.Color(0xff873d),overcast=new T.Color(0xc5d5e9)
 world.add(scenery,sky,sun)
 const toolPoint=new T.Vector3()
 const smoke=Array.from({length:10},(_,i)=>{
  const puff=new T.Mesh(new T.IcosahedronGeometry(1),new T.MeshStandardMaterial({color:0x575360,transparent:true,flatShading:true,depthWrite:false}))
  world.add(puff)
  return puff
 })
 const stacks=yards.filter(a=>a.kind==='kiln')
 const vapor=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshStandardMaterial({
  transparent:true,opacity:.32,depthWrite:false,flatShading:true,color:0x62545a
 }),Math.max(1,stacks.length*6))
 vapor.frustumCulled=false;world.add(vapor)
 const plume=new T.Matrix4()
 function exhaust(time,quiet){
  vapor.visible=!!stacks.length&&!quiet
  if(!vapor.visible)return
  vapor.count=0
  for(const a of stacks){
   const f=Math.min(a.w,a.h)/5
   for(let i=0;i<6;i++){
    const t=(time*.00024+i/6+a.x*.73%1+1)%1
    const r=(.64+2.6*t)*(1-t**4)*f
    plume.makeScale(r*1.3,r,r).setPosition(a.x+f*t*t*9,(14.5+7*t)*f,a.y+.6*Math.sin(6*t))
    vapor.setMatrixAt(vapor.count++,plume)
   }
  }
  vapor.instanceMatrix.needsUpdate=true
 }
 const templates=new Map(),placed=new Map(),flags=[],seen=new Set()
 mini.height=Math.round(mini.width*map.height/map.width)
 mini.style.aspectRatio=String(map.width/map.height)
 const cam={x:0,y:0,span:68},ctx=overlay.getContext('2d'),mc=mini.getContext('2d')
 const vec=new T.Vector3(),angle=.094,cs=Math.cos(angle),sn=Math.sin(angle)
 const tilt=cameraTilt()
 let pitch=Math.PI/2-tilt.update(0,true),fitMap=false
 let w,h,scale
 function project(p,height=0){
  vec.set(p.x,height,p.y).project(camera)
  return {x:(vec.x+1)*w/2,y:(1-vec.y)*h/2}
 }
 function ground(x,y){
  const u=(x-w/2)/scale,v=(y-h/2)/scale/Math.sin(pitch)
  return {x:cam.x+cs*u-sn*v,y:cam.y+sn*u+cs*v}
 }
 function pan(dx,dy){
  cam.x=clamp(cam.x+cs*dx-sn*dy,-rx,rx);cam.y=clamp(cam.y+sn*dx+cs*dy,-ry,ry)
 }
 function dragPixels(dx,dy){
  if(scale)pan(dx/scale,dy/(scale*Math.sin(pitch)))
 }
 function overviewSpan(){
  const aspect=Math.min(1.95,(canvas.clientWidth||1)/(canvas.clientHeight||1))
  return Math.max(map.width*cs+map.height*sn+9,(Math.sin(pitch)*(map.width*sn+map.height*cs)+24)*aspect)
 }
 function focus(x,y,span=cam.span,fit=false){
  fitMap=fit
  Object.assign(cam,{x,y,span:clamp(span,23,Math.max(260,overviewSpan()))})
 }
 function model(id,key,build){
  seen.add(id)
  let obj=placed.get(id)
  if(obj?.name===key)return obj
  if(obj)world.remove(obj)
  if(!templates.has(key))templates.set(key,build())
  obj=templates.get(key).clone();obj.name=key
  world.add(obj);placed.set(id,obj)
  return obj
 }
 function flag(s,time){
  if(!flags[s.id]){
   const pole=new T.Mesh(new T.CylinderGeometry(.065,.1,3.8,6),new T.MeshStandardMaterial({color:0x31343b}))
   pole.position.set(s.x,1.98,s.y);pole.castShadow=true
   const fabric=new T.Mesh(new T.PlaneGeometry(1.86,1.05,5,1),new T.MeshBasicMaterial({side:T.DoubleSide}))
   fabric.position.set(s.x+.93,3.37,s.y)
   flags[s.id]=fabric;world.add(fabric,pole)
  }
  const f=flags[s.id],a=f.geometry.attributes.position
  f.visible=!!s.hp
  f.material.color.set(paint[s.owner])
  for(let i=0;i<a.count;i++)a.setZ(i,Math.sin(time*.006-i%6)*.18*(i%6)/5)
  a.needsUpdate=true
 }
 function ring(p,r,color,percent=1,lw=2){
  ctx.strokeStyle=color;ctx.lineWidth=lw
  ctx.beginPath();ctx.ellipse(p.x,p.y,r,r*Math.sin(pitch),0,-Math.PI/2,Math.PI*2*percent-Math.PI/2);ctx.stroke()
 }
 function line(a,b,color,width=2){
  ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()
 }
 function label(p,name,color){
  ctx.font='bold 11px system-ui';ctx.textAlign='center'
  const width=ctx.measureText(name).width+14
  ctx.fillStyle='#13222dea';ctx.fillRect(p.x-width/2,p.y-14,width,19)
  ctx.fillStyle=color;ctx.fillText(name,p.x,p.y)
 }
 // Make interactive sites readable among the industrial silhouettes.
 function icon(p,kind,color){
  ctx.save();ctx.translate(Math.round(p.x),Math.round(p.y))
  ctx.fillStyle='#192532';ctx.strokeStyle=color;ctx.lineWidth=1.5
  ctx.beginPath();ctx.roundRect(-8,-8,16,16,kind==='crane'?8:3);ctx.fill();ctx.stroke()
  ctx.lineWidth=1.7;ctx.lineCap='round';ctx.lineJoin='round'
  ctx.beginPath()
  if(kind==='garage'){
   ctx.moveTo(-3,3);ctx.lineTo(1,-1)
   ctx.moveTo(1,-5);ctx.lineTo(0,-2);ctx.lineTo(2,0);ctx.lineTo(5,-1)
   ctx.moveTo(-2,3.5);ctx.arc(-3.5,3.5,1.5,0,Math.PI*2)
  }else if(kind==='press'){
   for(const y of [-4,0]){ctx.moveTo(-4,y+3);ctx.lineTo(0,y);ctx.lineTo(4,y+3)}
  }else{
   ctx.moveTo(-3,-4);ctx.lineTo(2,-4);ctx.lineTo(2,0);ctx.arc(-.5,1.2,2.7,-.45,Math.PI)
  }
  ctx.stroke();ctx.restore()
 }
 const drawEffects=effects(ctx,project,ring,line)
 function minimap(s,ui,now){
  const px=x=>120+x*120/rx,py=y=>mini.height*.5*(1+y/ry)
  mc.fillStyle='#135765';mc.fillRect(0,0,240,mini.height)
  mc.save();mc.translate(120,mini.height/2);mc.scale(120/rx,mini.height/2/ry)
  chart(mc,field,palette.map,palette.water)
  mc.restore()
  mc.fillStyle=palette.block
  for(const a of yards)mc.fillRect(px(a.x-a.w),py(a.y-a.h),2*a.w*120/rx,a.h*mini.height/ry)
  mc.lineWidth=field.city>6?1.35:2.5
  for(const [a,b,c,d,,walk] of lanes){
   mc.strokeStyle=walk?'#ffcd61':palette.road
   mc.beginPath();mc.moveTo(px(a),py(b));mc.lineTo(px(c),py(d));mc.stroke()
  }
  for(const u of [...s.units,...s.sites]){
   const r=u.kind?(field.city>7?3.5:5):2.4,x=px(u.x),y=py(u.y)
   if(u.kind==='hq'){
    mc.fillStyle=u.hp?colors[u.owner]:'#635952';mc.beginPath();mc.arc(x,y,8,0,Math.PI*2);mc.fill()
    mc.fillStyle='#151721';mc.font='bold 11px system-ui';mc.textAlign='center';mc.fillText(u.hp?u.owner+1:'×',x,y+4)
    continue
   }
   mc.fillStyle=colors[u.owner];mc.fillRect(x-r,y-r,r*2,r*2)
   if(u.kind){mc.strokeStyle='#18252b';mc.strokeRect(x-r,y-r,r*2,r*2)}
  }
  for(const c of ui.contacts??[]){
   mc.strokeStyle=c.priority>=4?'#ff5337':'#ffe988';mc.lineWidth=2.7
   mc.beginPath();mc.arc(px(c.x),py(c.y),7+(now%16)*.44,0,2*Math.PI);mc.stroke()
  }
  mc.strokeStyle='white';mc.lineWidth=1.6;mc.beginPath()
  for(const [x,y] of [[0,0],[w,0],[w,h],[0,h]]){
   const p=ground(x,y);mc.lineTo(px(p.x),py(p.y))
  }
  mc.closePath();mc.stroke()
 }
 const finish=finale(world,ctx,project)
 function draw(s,ui,time,prev,ratio,ending=-1){
  const width=canvas.clientWidth,height=canvas.clientHeight
  if(!width||!height)return
  if(w!==width||h!==height){
   w=width;h=height;renderer.setSize(w,h,false)
   overlay.width=w;overlay.height=h
  }
  const quiet=document.documentElement.hasAttribute('data-reduced-effects')
  const now=Math.max(0,s.tick-2+2*ratio)
  const env=conditions(now,s.dayNight,s.weather,s.weatherSeed,landscape)
  if(quiet||ending>=0)env.flash=0
  const {night,storm,twilight}=env
  const headlights=!!(night||twilight)
  const shade=storm*(landscape==='desert'?.27:.65)
  sun.color.copy(daylight).lerp(dusk,twilight).lerp(overcast,shade)
  sun.intensity=(2.65-.55*twilight)*(1-shade)+env.flash*1.35
  sky.intensity=1.37-.18*twilight+env.flash*1.6
  const ruins=ending<0?[]:s.fallen.map(i=>s.sites[i])
  finish.prepare(ruins,ending,quiet)
  if(ending>=0){
   const a=ruins[0]??s.sites.find(a=>a.kind==='hq'&&a.team===s.winner&&a.hp)??s.sites.find(a=>a.kind==='mill')
   const j=quiet||!ruins.length?0:Math.max(0,1-ending)*Math.min(1,ending*4)
   focus(targetPoint(a).x+Math.sin(ending*84)*j*.44,a.y+a.offset+Math.cos(ending*61)*j*.56,quiet?47:38+Math.min(1,ending*.4)*14)
  }
  pitch=Math.PI/2-tilt.update(time,quiet||globalThis.LANcadeMotion?.matches)
  if(fitMap)cam.span=overviewSpan()
  scale=Math.min(w/cam.span,h*1.95/cam.span)
  Object.assign(cam,{width:w/scale,height:h/(scale*Math.sin(pitch)),cs,sn})
  scenery.updateGround(cam)
  Object.assign(camera,{left:-w/scale/2,right:w/scale/2,top:h/scale/2,bottom:-h/scale/2})
  // Explicit up vector keeps the map orientation stable in the vertical view.
  const reach=1400*Math.cos(pitch)
  camera.up.set(sn*Math.sin(pitch),Math.cos(pitch),-cs*Math.sin(pitch))
  camera.position.set(cam.x-sn*reach,1400*Math.sin(pitch),cam.y+cs*reach)
  camera.lookAt(cam.x,0,cam.y);camera.updateProjectionMatrix();camera.updateMatrixWorld()
  {
   // Track a snapped patch of ground so close-ups keep crisp shadows
   // even on the widest map without increasing the texture size.
   const span=Math.min(rx+64,Math.ceil(Math.hypot(w,h/Math.sin(pitch))/(32*scale))*16+22)
   const step=span/1024,tx=Math.round(cam.x/step)*step,tz=Math.round(cam.y/step)*step
   sun.target.position.set(tx,0,tz)
   const len=span+38
   sun.position.set(tx-len*(1+.58*env.sun),len*(.94-.45*twilight),tz+len*(.58-.7*env.sun))
   const shadow=sun.shadow.camera
   if(span!==shadow.right){
    Object.assign(shadow,{left:-span,right:span,bottom:-span,top:span,near:1,far:len*3})
    shadow.updateProjectionMatrix()
   }
  }
  seen.clear();ctx.clearRect(0,0,w,h)
  const jobs=s.sites.map(a=>production(a,prev?.sites[a.id],ratio))
  env.jobs=jobs
  for(const f of s.fx)if(f.type==='built'&&jobs[f.site]&&!quiet)
   jobs[f.site].release=clamp(1-(now-f.at)/14,0,1)
  if(ending>=0||s.countdown)for(const job of jobs)job.running=job.transport=job.wait=false
  lamps.begin(cam,camera,pitch,env,s.sites,jobs)
  precipitation(ctx,landscape,w,h,now,scale,env,quiet,cam,angle,pitch)
  const foundry=jobs[s.sites.find(a=>a.kind==='mill').id]
  smoke.forEach((puff,i)=>{
   const t=(foundry.seconds*.31+(i%5)*.2)%1
   puff.visible=foundry.running&&!quiet
   puff.position.set((i<5?-3.24:3.24)+t*t*6,7.6+t*5.2,-6.45)
   puff.scale.setScalar(.43+t*1.22)
   puff.rotation.z=t*1.7
   puff.material.opacity=(1-t)*.59
  })
  fleet.begin(s)
  const shots=new Map()
  for(const f of s.fx)if(f.fromX!=null)shots.set(f.source,f)
  for(const wreck of s.wrecks){
   fleet.draw({...wreck,dir:-.62,k:2,owner:neutral},wreck,.14,null,now,time,true)
   if(scale>5){
    const tag=project(wreck,3.6)
    tag.y-=2*scale*Math.sin(pitch)+7
    label(tag,types[2].name+' · frei','#f9d690')
   }
  }
  for(const a of s.sites){
   const m=model(a.id,a.kind+a.owner,()=>{
    const obj=factory(a.kind,a.owner)
    obj.material=obj.material.clone()
    for(const child of obj.children)child.material=obj.material
    lamps.shade(obj.material)
    return obj
   })
   if(a.kind!=='crane')m.rotation.y=Math.atan2(-a.dx,-a.offset)
   else if(a.landing)m.rotation.y=Math.atan2(a.y-a.landing.y,a.landing.x-a.x)
   m.position.set(targetPoint(a).x,0,a.y+a.offset);m.scale.y=a.hp?1:ruins.includes(a)?1-.93*clamp((ending-.18)/.77,0,1):.22
   const job=jobs[a.id]
   animateFactory(m,a,job,quiet)
   flag(a,time)
   if(ending>=0)continue
   const selected=ui.site===a.id,color=colors[a.owner]
   ring(project(a),3*scale,selected?'white':color,.999,selected?3:2)
   if(a.kind==='hq'&&s.mode==='teams')ring(project(a),scale*3.65,colors[a.team],1,2.4)
   if(a.cap&&a.kind!=='hq')label(project(a,4),badge(s.players[a.by]),colors[a.by])
   if(a.contested)ring(project(a),scale*3.25,'#ffc038',.999,3+Math.sin(time*.008))
   if(a.cap)ring(project(a),scale*3.23,colors[a.by],a.cap/(a.kind==='hq'?100:30),4)
   // Height alone collapses to zero screen offset in a vertical view.
   const pos=project(targetPoint(a),roofHeight[a.kind]*m.scale.y)
   pos.y-=2.55*scale*Math.sin(pitch)+8
   const title=a.kind==='hq'?'HQ '+badge(s.players[a.owner])+(a.hp?'':' ×'):
    a.contested?'UMKÄMPFT':a.name+(a.hp<a.max?' '+Math.ceil(a.hp*100/a.max)+'%':'')
   if(job.running||job.wait||a.kind==='crane'&&job.seconds&&a.owner!==neutral&&a.hp){
    // Keep the flag, newly deployed units and their health bars clear at rear exits.
    const center=project(targetPoint(a))
    if(project(a).y<center.y-3*scale)
     pos.y=center.y+3.8*scale*Math.sin(pitch)+(scale<=8&&!selected?25:42)
    productionPlate(ctx,pos,title,color,a,job,scale,selected,quiet)
   }else if(scale<=5&&!selected&&!['hq','mill'].includes(a.kind))
    icon(project(a),a.kind,a.contested?'#ff6735':a.owner===neutral?'#ffe9b5':color)
   else label(pos,title,color)
   if(a.hp<a.max||a.hit>now-32){
    ctx.fillStyle='#13222d';ctx.fillRect(pos.x-26,pos.y+9,52,6)
    ctx.fillStyle=a.hp/a.max>.3?'#ffc455':'#ff6045';ctx.fillRect(pos.x-25,pos.y+10,50*a.hp/a.max,4)
   }
   if(selected&&a.landing){
    ctx.setLineDash([6,6]);line(project(a),project(a.landing),'#ffeab1');ctx.setLineDash([])
    ring(project(a.landing),scale*2,'#ffeab1')
   }
   if(a.rally&&selected)line(project(a),project(a.rally),'#fee089')
  }
  env.motion=[]
  const elapsed=prev&&!s.countdown&&ending<0?s.tick-prev.tick:0
  for(const u of s.units){
   const old=prev?.units.find(v=>v.id===u.id)
   const pos=old&&!old.lift?{x:old.x+(u.x-old.x)*ratio,y:old.y+(u.y-old.y)*ratio}:{...u}
   const moving=motionSource(u,old,pos,elapsed)
   if(moving)env.motion.push(moving)
   let height=.15
   if(u.lift){
    const amt=1-(u.lift-s.tick)/60
    pos.x=u.x+(u.land.x-u.x)*amt;pos.y=u.y+(u.land.y-u.y)*amt;height+=Math.sin(Math.PI*amt)*9
    ring(project(u.land),scale*1.7,'#ffec8a')
   }
   const p=project(pos,height),selected=ui.ids.includes(u.id)
   const margin=headlights?20:6
   if(p.x<-margin*scale||p.x>w+margin*scale||p.y<-margin*scale||p.y>h+(margin+4)*scale)continue
   fleet.draw(u,pos,height,shots.get(u.id),now,time,quiet,
    ending>1&&s.winner===u.team&&!quiet?.78+.22*Math.sin(ending*9+u.id):0,
    !u.lift&&headlights)
   if(ending>=0)continue
   if(old&&u.k>=2&&!u.lift&&dist(old,u)>.06){
    for(let i=0;i<4;i++){
     const life=(time/590+i*.25)%1,along=life*2+1.6
     const tail=project({x:pos.x-Math.cos(u.dir)*along,y:pos.y-Math.sin(u.dir)*along+(i%2?.65:-.65)},.1)
    ctx.fillStyle='rgba('+palette.trail+','+(.35*(1-life))+')'
     ctx.beginPath();ctx.arc(tail.x,tail.y,scale*(.18+.53*life),0,Math.PI*2);ctx.fill()
    }
   }
   if(selected&&ui.ids.length===1){
    ctx.setLineDash([5,6]);ring(p,types[u.k].range*scale,'#ffffffaa',1,1.3);ctx.setLineDash([])
   }
   if(scale<3&&!selected)continue
   const radius=scale*(u.k<2?1.95:u.k===4?3.12:2.52)
   if(selected||u.owner===ui.seat||u.k<2)ring(p,radius,selected?'#fff':colors[u.owner],1,selected?2.5:1.5)
   if(u.orders?.length&&(window.lcPersonal?.paths??true)){
    let a=p
    ctx.setLineDash([5,6])
    for(const d of u.orders){const b=project(d);line(a,b,d.target!=null?'#ff5252':colors[u.owner],selected?2:1);a=b}
    ctx.setLineDash([]);ring(a,6,colors[u.owner])
   }
   const bar=project(pos,height+(u.k<2?2.52:u.k===3?4.1:3.36))
   bar.y-=radius*.87*Math.sin(pitch)+6
   if(selected||scale>5&&window.lcPersonal?.bars!==false){
    ctx.fillStyle='#14202d';ctx.fillRect(bar.x-15,bar.y-3,30,6)
    ctx.fillStyle=now-u.hit<4?'#fff':u.hp/types[u.k].hp<.25?'#ff4838':colors[u.owner];ctx.fillRect(bar.x-14,bar.y-2,28*u.hp/types[u.k].hp,4)
   }
   if(s.mode==='teams'&&u.owner!==ui.seat){
    ctx.setLineDash(u.team===ui.team?[5,2]:[2,5]);ring(p,radius+3,colors[u.team],.999,2);ctx.setLineDash([])
   }
  }
  for(const [id,m] of placed)if(!seen.has(id)){placed.delete(id);world.remove(m)}
  fleet.end()
  lamps.end()
  wind(time,quiet||landscape!=='desert'?0:storm);exhaust(time,quiet)
  for(const m of scenery.children)if(m.userData.fittings)m.visible=scale>3.1
  renderer.render(world,camera)
  ctx.save()
  ctx.globalCompositeOperation='lighter'
  function flare(x,y,z,size,alpha){
   ctx.globalAlpha=alpha
   const p=project({x,y:z},y),r=scale*size
   if(p.x<-r||p.x>w+r||p.y<-r||p.y>h+r)return
   const glow=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r)
   glow.addColorStop(0,'#ffeaa2dd');glow.addColorStop(.24,'#ffb74c72');glow.addColorStop(1,'#ff872000')
   ctx.fillStyle=glow;ctx.fillRect(p.x-r,p.y-r,2*r,2*r)
  }
  for(const [x,y,z,size,windowLight] of lights)if(scale>3||size>1.5||night){
   if(windowLight){
    if(night)flare(x,y,z,size*1.35,night*.78)
    continue
   }
   flare(x,y,z,size*(1+night*.53),.91)
  }
  for(const a of s.sites){
   if(!a.hp||a.kind==='crane')continue
   const z=a.y+a.offset
   const angle=Math.atan2(-a.dx,-a.offset)
   for(const d of [-1,1]){
    const x=targetPoint(a).x+d*1.85*Math.cos(angle)+3.18*Math.sin(angle)
    flare(x,3,z+3.18*Math.cos(angle)-d*1.85*Math.sin(angle),.79,.78)
   }
   workLights(ctx,placed.get(a.id),a,jobs[a.id],scale,quiet,project,toolPoint)
  }
  ctx.restore()
  drawEffects(s,scale,now,fleet.muzzles)
  if(ending>=0){finish.paint(s,ruins,ending,scale,quiet);return}
  for(const f of s.pings){
   const p=project(f);ring(p,15+time%700/21,'#fff484');label(p,f.label,'#fff484')
  }
  if(ui.drag?.box){
   const {x,y,x2,y2}=ui.drag
   ctx.fillStyle='#23eee825';ctx.fillRect(x,y,x2-x,y2-y)
   ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.strokeRect(x,y,x2-x,y2-y)
  }
  if(ui.marker?.end>time)ring(project(ui.marker),6+(ui.marker.end-time)/26,'#fff')
  minimap(s,ui,now)
  return env
 }
 function close(){
  for(const obj of [...templates.values(),...world.children]){
   obj.traverse(part=>{part.geometry?.dispose();part.material?.map?.dispose();part.material?.uniforms?.shore?.value?.dispose();part.material?.dispose()})
  }
  for(const m of scenery.children)if(m.isInstancedMesh)m.dispose()
  finish.close()
  lamps.close()
  fleet.close()
  clouds.dispose();vapor.dispose()
  renderer.dispose()
 }
 return {draw,project,ground,pan,dragPixels,tilt:tilt.wheel,focus,cam,field:district,close,overviewSpan,landscape}
}
