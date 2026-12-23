import {bosses} from './advancement.js'
import {cameraMotion,glide,shakeOffset} from './camera-motion.js'
import {Perspective,terrainRenderer} from './perspective.js'
import {drawSymbol,goodsSymbol} from './symbol-catalog.js'
import {skillSymbol,commandSymbols,resourceSymbols} from './symbols.js'
import {reinforcements,bossName} from './reinforcements.js'
import {illuminate} from './daylight.js'
import {landmark} from './landmarks.js'
import {ruinTile,smoulder} from './ruins.js'
import {Fog} from './fog.js'
import {flyingShots,drawShot,explosion,explosive,heavy} from './air.js'
import {lamps,lightsFor,groundLight,lightSpill,dusk} from './lighting.js'
import {waterSurface} from './water.js'
import {flightHeight,mobSize,enemyRange,petReach} from './units.js'
import {halo,gemBar,supportAura,regenerationSources,regenerationLight,fireMark,rangeMark,explosionLight,burst} from './indicators.js'
import {attackCue} from './combat.js'
import {spellCapacity,upgradeSeconds,castleStages,shopRadius,heroColor,range,mapFor,blocked,distance,radius,buildings,castRange,roles,mapTitle} from './rules.js'
import {Motion,towerMotion,impactFlash} from './motion.js'
import {tileLayer} from './tiles.js'
import {cameraX,landscape,margin} from './landscape.js'
import {courtyardOnly,repairKit,CELL,buildSite,attackRange,inCourtyard,courtyardRadius} from './rules.js'
import {updateAlerts,outline,fortFire,drawSignals,siegeWarning} from './feedback.js'
import {heroSize,unitSize,same,boxHitsHero,portalPosition,healthColor} from './selection.js'
import {gate,overview,portalsClosed} from './overview.js'
import {art,biome,stronghold,structure,effect} from './art.js'
import {castShadow} from './shadows.js'
import {bossAura} from './aura.js'
export {ready} from './art.js'
import {clouds,weather} from './weather.js'
import {splatter,debris,boneRain} from './gore.js'
import {arrival,drawMist,emerging,mistDuration} from './spawn.js'
const make=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a}
// Units, targeting circles and both ends of a command line share one frame.
function groundPosition(a,prev,alpha){
 const old=prev?.get(a.id)??a
 return {x:old.x+(a.x-old.x)*alpha,y:old.y+(a.y-old.y)*alpha}
}
export function orderRoute(hero,t,prev,alpha=1){
 const list=[hero,...(hero.orders??[])]
 const result=[]
 for(const o of list){
  if(o.site)result.push(o.site)
  else if(o.follow!=null){
   const ally=t.heroes.find(a=>a.id===o.follow&&!a.dead)
   if(ally)result.push(groundPosition(ally,prev,alpha))
  }else if(o.target!=null){
   const a=t.mobs.find(m=>m.id===o.target)
   if(a)result.push({...groundPosition(a,prev,alpha),attack:true})
  }else if(o.goal){
   result.push({...o.goal,attack:o.attackMove})
   if(o===hero&&hero.patrol&&!hero.orders?.length)result.push({...hero.patrol,attack:true})
  }
 }
 return result
}
function path(c,points,width,color){
 c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round'
 c.beginPath()
 for(const p of points)c.lineTo(p.x,p.y)
 c.stroke()
}
function oval(c,x,y,r,color,f=.5,stroke=0){
 c.beginPath();c.ellipse(x,y,r,r*f,0,0,Math.PI*2)
 if(stroke){c.lineWidth=stroke;c.strokeStyle=color;c.stroke()}
 else{c.fillStyle=color;c.fill()}
}
function terrain(map,land){
 const {W,H}=map
 const tiles=tileLayer(landscape(map),land),theme=biome(land)
 return (c,{left=0,top=0,w=W,h=H}={},groundEffects,overviewOnly=false,level=1,sites=[],closed=false,castleTint,time=0,destroyed=false,groundOnly=false)=>{
  const visible=(x,y,r)=>x+r>=left&&x-r<=left+w&&y+r>=top&&y-r<=top+h
  c.save()
  c.save()
  c.translate(-margin,0)
  tiles.draw(c,left+margin,top,w,h)
  c.restore()
  groundEffects?.()
  if(overviewOnly){c.restore();return}
  // All shadows belong to the ground, including when two buildings overlap.
  if(level&&visible(map.end.x,map.end.y,220))castShadow(c,art.forts,(level-1)*160,theme*160,160,map.end.x,map.end.y-134,188)
  for(const b of sites)if(visible(b.x,b.y,100)){
   const size=67+b.level*2
   castShadow(c,art.structures,b.k*128,(theme*2+Number(!!b.time))*128,128,b.x,b.y-size*.8,size)
  }
  for(const line of map.paths){
   const {x,y}=portalPosition(map,line[0])
   if(!visible(x,y,65))continue
   castShadow(c,art.forts,640,theme*160,160,x,y-66,132)
   if(!groundOnly)gate(c,x,y,116,theme,closed)
  }
  if(groundOnly){c.restore();return}
  if(visible(map.end.x,map.end.y,175)){
   if(level&&!destroyed)stronghold(c,theme,level-1,map.end.x,map.end.y-40,188,castleTint)
   else c.drawImage(ruinTile(theme,level,castleTint),map.end.x-94,map.end.y-134,188,188)
  }
  if(map.shrine&&visible(map.shrine.x,map.shrine.y,92))landmark(c,'shrine',map.shrine.x,map.shrine.y-17,84,theme,time)
  c.restore()
 }
}
let cached
function background(config,map){
 const key=config.layout+'/'+config.land
 if(cached?.key!==key)cached={key,draw:terrain(map,config.land)}
 return cached.draw
}
export function preview(canvas,config,current,closed=false,destroyed=false,level=3){
 const map=current??mapFor(config.layout,config.land)
 canvas.toggleAttribute('data-route',!!map.roads)
 overview(canvas,map,background(config,map),biome(config.land),mapTitle(config.layout),closed,destroyed,level)
}
export function heroName(a,profile=globalThis.parent?.PARTY){
 if(!profile||a.bot||a.id!==profile.id)return a.name
 const nick=profile.name||a.name
 return nick==='Host'&&profile.host&&!profile.linked?'Du':nick
}
function label(c,text,x,y,tint='#fff5cf',font=16){
 c.save()
 c.font='700 '+font+'px Grenze,Georgia,serif';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#120e12'
 c.lineJoin='round'
 c.strokeText(text,x,y);c.fillStyle=tint;c.fillText(text,x,y)
 c.restore()
}
function meter(c,x,y,w,f,color){
 if(w<40){
  c.fillStyle='#140d10';c.fillRect(x-w/2-1,y-1,w+2,4)
  c.fillStyle=color;c.fillRect(x-w/2,y,Math.round(w*Math.max(0,f)),2)
  return
 }
 c.fillStyle='#140d10';c.fillRect(x-w/2-2,y-2,w+4,9)
 c.fillStyle=color;c.fillRect(x-w/2,y,w*Math.max(0,f),5)
}
export class Field{
 constructor(canvas,mini,config){
  this.canvas=canvas;this.mini=mini;this.ctx=canvas.getContext('2d');this.config=config
  this.map=mapFor(config.layout,config.land);this.terrain=background(config,this.map)
  this.reflect=waterSurface(this.map)
  this.theme=biome(config.land);this.motion=new Motion()
  this.alerts=new Map()
  this.poses=new Map()
  this.arrivals=new Map()
  this.regeneration=new Map()
  this.reduced=matchMedia('(prefers-reduced-motion: reduce)')
  this.pitch=0
  const tall=this.map.H>this.map.W*2
  mini.height=tall?324:144;mini.width=Math.round(mini.height*this.map.W/this.map.H)
  mini.parentElement?.classList.toggle('tall',tall)
  if(mini.parentElement)mini.parentElement.style.aspectRatio=this.map.W+' / '+this.map.H
  mini.style.aspectRatio=this.map.W+' / '+this.map.H
  mini.style.setProperty('--map-ratio',this.map.W/this.map.H)
  this.miniBack=make(mini.width,mini.height);preview(this.miniBack,config,this.map)
  this.center(this.map.end);this.zoom=1;this.fx=[];this.stains=[];this.keys=new Set()
 }
 center(p){this.travel=null;this.vx=this.vy=0;this.x=p.x;this.y=p.y}
 intro(p){glide(this,p,true)}
 focus(p){glide(this,p);if(this.travel)this.travel.duration=.52}
 drawSelection(hero){
  const c=this.ctx
  const screen=p=>this.depth?this.depth.project(p.x,p.y):p
  const origin=screen(this.box.origin),end=screen(this.box.end)
  const x=Math.min(origin.x,end.x),y=Math.min(origin.y,end.y)
  const w=Math.abs(end.x-origin.x),h=Math.abs(end.y-origin.y)
  c.save()
  if(this.depth)c.resetTransform()
  c.fillStyle='#73ff7225'
  c.fillRect(x,y,w,h)
  c.strokeStyle='#10220fc9';c.lineWidth=3.5/this.scale
  c.strokeRect(x,y,w,h)
  c.strokeStyle='#9bff6c';c.lineWidth=1.5/this.scale
  c.strokeRect(x,y,w,h)
  if(boxHitsHero(hero,this.poses,this.box,this.depth)){
   const p=this.poses.get(hero.id)??hero
   this.depth?.anchor(c,p.x,p.y)
   outline(c,p.x,p.y-heroSize*.31,heroSize,heroSize,'#75ff60',this.scale)
  }
  c.restore()
 }
 markOrder(type,data){
  this.marker={target:type==='attack'||type==='follow'?data.i:null,point:data,attack:type==='attack'||data.attack,start:performance.now()}
 }
 drawOrder(now){
  const {target,point,attack,start}=this.marker
  const p=target===null?point:this.poses.get(target)
  const u=Math.max(0,now-start)/(attack?780:620)
  if(!p||u>=1){this.marker=null;return}
  const c=this.ctx,unit=target!==null
  // Follow the rendered sprite, including flight and interpolation between ticks.
  const size=unit?p.size:0,zoom=Math.min(1.25,Math.max(1,this.scale))
  const radius=unit?size*.45*this.scale/zoom:8
  const slide=this.reduced.matches?0:19*Math.max(0,1-u*2.6)**2
  const color=attack?'#ff3429':'#58ff38',light=attack?'#ffdf97':'#eaff94'
  c.save()
  this.depth?.anchor(c,p.x,p.y)
  c.translate(p.x,p.y-size*.33)
  c.scale(zoom/this.scale,zoom/this.scale)
  c.globalAlpha=Math.min(1,(1-u)*2.5)
  c.lineJoin='round'
  if(unit)c.rotate(Math.PI/4)
  else{
   c.scale(1,.75)
   oval(c,0,0,5,'#132314',1,5)
   oval(c,0,0,5,color,1,2.5)
  }
  for(let i=0;i<4;i++){
   const r=radius+slide
   c.beginPath();c.moveTo(r,0);c.lineTo(r+15,-8);c.lineTo(r+12,0);c.lineTo(r+15,8);c.closePath()
   c.strokeStyle=attack?'#3e090e':'#102816';c.lineWidth=4;c.stroke()
   c.fillStyle=color;c.fill()
   c.beginPath();c.moveTo(r,0);c.lineTo(r+15,-8);c.lineTo(r+12,-2);c.closePath()
   c.fillStyle=light;c.fill()
   c.rotate(Math.PI/2)
  }
  c.restore()
 }
 dispose(){this.renderer?.release()}
 camera(){
  const {W,H}=this.map
  const {canvas}=this,w=canvas.clientWidth,h=canvas.clientHeight
  if(canvas.width!==w)canvas.width=w
  if(canvas.height!==h)canvas.height=h
  this.scale=Math.max(w/W,h/H,.78)*this.zoom
  this.depth=null
  if(this.pitch&&w&&h){
   if(!this.renderer){
    this.projection=new Perspective(this.map)
    try{this.renderer=terrainRenderer(this.projection)}catch(e){console.warn('3D-Kamera',e)}
   }
   if(this.renderer&&!this.renderer.lost()){
    const depth=this.depth=this.projection
    depth.configure(this,this.pitch)
    this.w=depth.width;this.h=depth.height;this.left=depth.left;this.top=depth.top
    return
   }
   this.pitch=0
   this.targetPitch=null
   this.noDepth=true
  }
  this.w=w/this.scale;this.h=h/this.scale
  this.x=cameraX(this.x,W,this.w)
  this.y=Math.max(this.h/2,Math.min(H-this.h/2,this.y))
  this.left=this.x-this.w/2;this.top=this.y-this.h/2
 }
 position(e){
  const box=this.canvas.getBoundingClientRect()
  if(this.depth)return this.depth.unproject(e.clientX-box.left,e.clientY-box.top)
  return {x:(e.clientX-box.left)/this.scale+this.left,y:(e.clientY-box.top)/this.scale+this.top}
 }
 update(state){
  const {team:t}=state
  const before=this.state?.team
  const closed=portalsClosed(state,this.config)
  if(closed!==!!this.closed||!t.hp!==!!this.destroyed||t.castle!==before?.castle){
   this.destroyed=!t.hp
   this.closed=closed
   preview(this.miniBack,this.config,this.map,closed,this.destroyed,t.castle)
  }
  if(before?.hp&&!t.hp)glide(this,this.map.end)
  updateAlerts(this.alerts,before,t,state.tick)
  // Store the location at the instant of the event, never a live unit reference.
  if(before){
   const attacked=t.heroes.find(h=>this.alerts.get(h.id)===state.tick+16)
   const ping=t.signals?.findLast(p=>p.tick>=this.state.tick&&!before.signals?.some(q=>q.slot===p.slot&&q.tick===p.tick))
   const where=ping??(t.hp<before.hp?this.map.end:attacked)
   if(where)this.eventPoint={x:where.x,y:where.y}
  }
  if(t.vision)(this.fog??=new Fog(margin)).update(t.vision,t.dark)
  else this.fog=null
  this.prev=new Map()
  if(this.state)for(const group of ['heroes','pets','mobs'])for(const a of this.state.team[group])this.prev.set(a.id,a)
  // A return to the castle or a respawn is instantaneous, never a walk
  // through the whole battlefield between two adjacent network frames.
  this.regeneration.clear()
  for(const a of t.heroes){
   const sources=regenerationSources(t,a,this.map.shrine)
   if(sources)this.regeneration.set(a.id,sources)
   const old=this.prev.get(a.id)
   if(old&&(old.dead&&!a.dead||Math.hypot(old.x-a.x,old.y-a.y)>96))this.prev.delete(a.id)
  }
  this.state=state;this.time=performance.now()
  if(!this.reduced.matches)for(const m of t.mobs){
   if(!m.arrival||this.arrivals.has(m.id))continue
   const entry=arrival(this.map,t,m,this.time)
   if(entry)this.arrivals.set(m.id,entry)
  }
  const previous=this.previousTracks=this.motion.tracks
  this.motion.update(t,this.prev,this.time)
  for(const f of t.fx){
   if(f.type==='shot'&&f.projectile)continue
   if(f.type==='blood'||f.type==='bones'){
    const bones=f.type==='bones',owner=f.owner!=null&&t.heroes.find(h=>h.id===f.owner)
    const fallen=bones?previous.get(f.actor)??{row:7}:previous.get(f.victim)
    this.stains.push({...f,gore:!bones&&f.deathSkin!=null?this.config.gore||0:0,r:(fallen?.hero?heroSize:f.r*mobSize)/46,start:this.time,fallen,tint:owner&&heroColor(owner)})
    if(this.stains.length>145)this.stains.shift()
   }else{
    const track=this.motion.tracks.get(f.actor)??previous.get(f.actor)
    const cue=attackCue(f,track)
    const cloud=f.projectile==='venom'&&f.type==='impact'||track?.hero&&track.k===4&&f.skill===1
    const duration=cloud?680:f.type==='impact'?(f.projectile==='ice'?490:f.r?400:f.projectile==='lightning'?285:210):cue?.duration??590
    const start=this.time+(cue?.delay??0)
    this.fx.push({...f,cloud,start,duration})
    if(heavy(f)&&!this.reduced.matches&&(!this.shake||start-this.shake.start>360)){
     const d=Math.hypot(f.x-this.x,f.y-this.y)*(this.scale||1)
     const size=Math.max(0,1-d/750)*(f.action==='breach'?3.8:2.6)
     if(size>.35)this.shake={start,size}
    }
   }
  }
 }
 grid(c,t,mode,hero){
  const build=mode?.type==='build'
  const firstX=Math.max(0,Math.floor(this.left/CELL)),firstY=Math.floor(this.top/CELL)
  const xEnd=Math.min(this.map.W/CELL,Math.ceil((this.left+this.w)/CELL)),yEnd=Math.ceil((this.top+this.h)/CELL)
  if(build&&(this.gridTeam!==t||this.gridType!==mode.i)){
   this.gridTeam=t;this.gridType=mode.i;this.cells=new Map()
  }
  for(let row=firstY;row<yEnd;row++)for(let col=firstX;col<xEnd;col++){
   const x=col*CELL,y=row*CELL,odd=(col+row)%2
   if(!build){
    if(odd){c.fillStyle='#1517270d';c.fillRect(x,y,CELL,CELL)}
    continue
   }
   const key=row*256+col,p={x:x+CELL/2,y:y+CELL/2}
   if(courtyardOnly(mode.i)&&!inCourtyard(this.map,p)){
    c.fillStyle='#100c1e55';c.fillRect(x,y,CELL,CELL)
    continue
   }
   if(!this.cells.has(key))this.cells.set(key,!!blocked(this.map,t,p,mode.i,hero))
   const bad=this.cells.get(key)
   c.fillStyle=bad?(odd?'#82253870':'#b3344259'):(odd?'#3cc86644':'#e0ff9a42')
   c.fillRect(x,y,CELL,CELL)
   c.lineWidth=1;c.strokeStyle=bad?'#ff8b777d':'#dfffadb0'
   c.strokeRect(x+.5,y+.5,CELL-1,CELL-1)
  }
 }
 aim(c,t,mode,hero,origin,route){
  if(mode&&this.pointer){
   const p=mode.type==='build'?buildSite(this.pointer):this.pointer
   if(mode.type==='build'){
    const ok=!blocked(this.map,t,p,mode.i,hero)
    if(ok){
     c.setLineDash([7,7])
     path(c,[route.at(-1)??origin,p],2,heroColor(hero))
     c.setLineDash([])
    }
    c.strokeStyle=ok?'#dbff86':'#ff4444';c.lineWidth=4
    c.strokeRect(p.x-CELL/2,p.y-CELL/2,CELL,CELL)
    if(buildings[mode.i][3])rangeMark(c,p.x,p.y,range({k:mode.i,level:1,owner:hero.id},t),ok?'jade':'amber')

   }else if(mode.type==='cast'){
    rangeMark(c,origin.x,origin.y,castRange(hero),'gold')
    rangeMark(c,p.x,p.y,radius(hero.k,mode.i),distance(hero,p)<=castRange(hero)?'ice':'amber')
   }else if(mode.type==='attack'){
    rangeMark(c,origin.x,origin.y,attackRange(hero,t),'gold')
   }
  }
 }
 // These markings belong on the ground, including when they cross slopes.
 groundHints(c,t,mode,hero,selected,route,origin,alpha){
  const {end,shrine}=this.map
  if(shrine&&selected?.kind==='shrine')rangeMark(c,shrine.x,shrine.y,shrine.radius,'jade')
  if(t.hp&&mode?.type==='build'&&courtyardOnly(mode.i))rangeMark(c,end.x,end.y,courtyardRadius,'gold')
  if(selected?.kind==='buildings'){
   const b=t.buildings.find(o=>o.id===selected.id)
   if(b){
    if(b.k===15)rangeMark(c,b.x,b.y,shopRadius,'jade')
    const r=range(b,t)
    if(r)rangeMark(c,b.x,b.y,r,b.k===9?'jade':b.k===12?'mana':'gold')
   }
  }
  if(!mode&&['mobs','pets'].includes(selected?.kind)){
   const a=t[selected.kind].find(o=>o.id===selected.id)
   const enemy=selected.kind==='mobs'
   if(a){
    const p=groundPosition(a,this.prev,alpha)
    rangeMark(c,p.x,p.y,enemy?enemyRange(a):petReach,enemy?'amber':'jade')
   }
  }
  if(same(selected,'heroes',hero.id)&&route.length){
   c.save();c.setLineDash([6,6]);path(c,[origin,...route],2,heroColor(hero));c.restore()
  }
  this.aim(c,t,mode,hero,origin,route)
  drawSignals(c,t,this.state.tick,false,1,1,this.reduced.matches)
 }
 scenery(c,t,colors,now){
  const {map,depth,theme}=this
  const visible=p=>!t.vision||t.vision.circles.some(([x,y,r])=>Math.hypot(p.x-x,p.y-y)<=r)
  for(const path of map.paths){
   const portal=portalPosition(map,path[0])
   if(!visible(portal))continue
   depth.anchor(c,portal.x,portal.y)
   gate(c,portal.x,portal.y,116,theme,this.closed)
  }
  const {x,y}=map.end,tint=t.heroes.length===1?colors.get(t.heroes[0].id):null
  depth.anchor(c,x,y)
  if(t.castle&&t.hp)stronghold(c,theme,t.castle-1,x,y-40,188,tint)
  else c.drawImage(ruinTile(theme,t.castle,tint),x-94,y-134,188,188)
  const p=map.shrine
  if(p&&visible(p)){
   depth.anchor(c,p.x,p.y)
   landmark(c,'shrine',p.x,p.y-17,84,theme,this.reduced.matches?0:now)
  }
 }
 drawStains(c,now){
  while(this.stains.length&&now-this.stains[0].start>=15000)this.stains.shift()
  c.save()
  for(const s of this.stains){
   const age=Math.max(0,now-s.start)
   if(s.x<this.left-90*s.r||s.x>this.left+this.w+90*s.r||s.y<this.top-65*s.r||s.y>this.top+this.h+65*s.r)continue
   c.globalAlpha=Math.min(1,(15000-age)/5000)
   splatter(c,s,age)
   if(this.reduced.matches||age>=760)debris(c,s,1,this)
  }
  c.restore()
 }
 draw(hero,mode,selected,now,pan){
  if(!this.state)return
  const t=this.state.team
  let c=this.ctx
  const dt=Math.min(this.travel ? .18 : .06,(now-(this.last||now))/1000);this.last=now
  cameraMotion(this,Math.max(0,dt),pan)
  const offset=shakeOffset(this,now)
  const {x:cx,y:cy}=this
  if(offset){this.x+=offset.x;this.y+=offset.y}
  this.camera()
  if(offset){this.x=cx;this.y=cy}
  if(this.cursor&&mode)this.pointer=this.position(this.cursor)
  c.imageSmoothingEnabled=false
  c.setTransform(this.scale,0,0,this.scale,-this.left*this.scale,-this.top*this.scale)
  const depth=this.depth
  if(depth)c=this.renderer.begin(this.canvas)
  const {W,H}=this.map
  const colors=new Map(t.heroes.map(h=>[h.id,heroColor(h)]))
  const alpha=Math.max(0,Math.min(1,(now-this.time)/100)),night=dusk(this.state.tick)
  this.shots=flyingShots(this,t,alpha)
  this.fx=this.fx.filter(f=>now-f.start<(explosive(f)?Math.max(900,f.duration):f.duration))
  this.lights=lightsFor(this,t,now)
  this.terrain(c,this,()=>{
   this.reflect(c,this,t,now,alpha,colors)
   this.drawStains(c,now)
   if(!this.reduced.matches)clouds(c,this,now)
   illuminate(c,this.state.tick)
   groundLight(c,this)
   if(mode?.type!=='build')this.grid(c,t,mode,hero)
  },false,t.castle,t.buildings,this.closed,t.heroes.length===1?colors.get(t.heroes[0].id):null,this.reduced.matches?0:now,!t.hp,!!depth)

  if(mode?.type==='build')this.grid(c,t,mode,hero)
  for(const [id,p] of this.arrivals){
   const age=now-p.start
   if(age>=mistDuration||this.reduced.matches)this.arrivals.delete(id)
   else drawMist(c,p,age,id)
  }
  this.fog?.draw(c,W,H)
  const origin=groundPosition(hero,this.prev,alpha)
  const route=orderRoute(hero,t,this.prev,alpha)
  if(depth){
   this.groundHints(c,t,mode,hero,selected,route,origin,alpha)
   c=this.ctx
   this.renderer.finish(c)
   this.scenery(c,t,colors,now)
  }
  this.poses.clear()
  const {end}=this.map
  if(this.map.shrine&&selected?.kind==='shrine'){
   depth?.anchor(c,this.map.shrine.x,this.map.shrine.y)
   const {x,y,radius}=this.map.shrine
   if(!depth)rangeMark(c,x,y,radius,'jade')
   outline(c,x,y-17,82,86,'#75ff60',this.scale)
  }
  depth?.anchor(c,end.x,end.y)
  if(!depth&&t.hp&&mode?.type==='build'&&courtyardOnly(mode.i))rangeMark(c,end.x,end.y,courtyardRadius,'gold')
  if(t.castle&&t.hp)lamps(c,end,t.castle,this.reduced.matches?0:now,night,this.theme)
  if(!t.hp)smoulder(c,end,this.reduced.matches?0:now)
  else fortFire(c,end,t.hp,this.config.base,this.reduced.matches?0:now)
  if(selected?.kind==='castle'||mode?.type==='build')outline(c,end.x,end.y-40,170,158,selected?.kind==='castle'?'#75ff60':'#f1e2b3',this.scale)
  if(selected?.kind==='portal'){
   const p=portalPosition(this.map,this.map.paths[selected.id][0])
   depth?.anchor(c,p.x,p.y)
   outline(c,p.x,p.y,102,108,'#ff553f',this.scale)
  }
  depth?.anchor(c,end.x,end.y)
  if(t.hp){
   if(t.shield||t.warcry)halo(c,end.x,end.y-32,148,t.shield?'#76cbff':'#ffb030',.58)
   meter(c,end.x,end.y+47,125,t.hp/this.config.base,healthColor(t.hp,this.config.base))
   const tint=t.heroes.length===1?colors.get(t.heroes[0].id):'#ffcd57'
   gemBar(c,end.x,end.y+58,t.castle,tint,castleStages.length)
  }
  if(t.hp&&t.expansion){
   const progress=1-t.expansion*this.config.speed/(100*castleStages[t.castle].seconds)
   meter(c,end.x,end.y-127,124,progress,'#ffc450')
   label(c,'Ausbau · '+Math.ceil(t.expansion)+' s',end.x,end.y-136,'#ffdf76')
  }
  for(const b of t.buildings){
   const {x,y}=b,r=range(b,t)
   depth?.anchor(c,x,y)
   supportAura(c,b,now,this.reduced.matches)
   if(b.boost)oval(c,x,y,40,'#ffb84c',.55,4)
   if(mode?.type==='build'&&b.owner===hero.id)outline(c,x,y,CELL,CELL,'#f1e2b3',this.scale)
   if(same(selected,'buildings',b.id)){
    outline(c,x,y-19,66,72,b.owner===hero.id?'#75ff60':'#ffdd45',this.scale)
    if(!depth&&b.k===15)rangeMark(c,x,y,shopRadius,'jade')
    if(!depth&&r)rangeMark(c,x,y,r,b.k===9?'jade':b.k===12?'mana':'gold')
   }
   const size=67+b.level*2,tint=colors.get(b.owner)
   if(b.time){
    const progress=1-b.time*this.config.speed/(b.level>1?upgradeSeconds*100:b.k>=13?500:300)
    structure(c,art.structures,this.theme,b.k,x,y,size,true,false,tint)
    c.save();c.beginPath();c.rect(x-size/2,y+size*(.2-progress),size,size);c.clip()
    structure(c,art.structures,this.theme,b.k,x,y,size,false,false,tint);c.restore()
    effect(c,10,Math.floor(now/85)%6,x,y-30,65)
    meter(c,x,y-60,54,progress,'#ffc450')
   }else towerMotion(c,art.structures,b,size,this.motion.tracks.get(b.id),now,this.theme,tint)
   lamps(c,b,null,this.reduced.matches?0:now,night,this.theme)
   if(b.k===16&&!b.time){
    // Leave the crystal unobstructed. A blue track also identifies an empty pool.
    const mp=Math.min(1,Math.max(0,b.mana/spellCapacity))
    c.save()
    c.lineCap='round'
    path(c,[{x:x-22,y:y-64},{x:x+22,y:y-64}],4,'#405c99b3')
    if(mp)path(c,[{x:x-22,y:y-64},{x:x-22+44*mp,y:y-64}],3,'#75caff')
    c.restore()
   }
  }
  // Draw over neighbouring roofs. The server counts the new level at upgrade start.
  for(const b of t.buildings){
   const {x,y}=b,tint=colors.get(b.owner)
   depth?.anchor(c,x,y)
   if(b.k<13||b.k===17)gemBar(c,x,y+17,b.level-(b.time?1:0),tint,b.k===17?3:5)
   if(b.time||b.study)label(c,Math.ceil(b.time||b.study.time)+' s',x,b.time&&b.level>1?y-34:y+24,tint)
   else if(b.k>=13&&b.k<=16)label(c,buildings[b.k][0],x,y+24,tint)
  }
  // Only reservations are translucent. They cannot fire or be selected.
  for(const owner of t.heroes){
   if(owner===hero||!owner.buildQueue.length)continue
   const tint=heroColor(owner)
   c.save()
   for(const [i,plan] of owner.buildQueue.entries()){
    const {x,y,k}=plan
    depth?.anchor(c,x,y)
    oval(c,x,y,32,tint,.6,3)
    c.globalAlpha=.55;structure(c,art.structures,this.theme,k,x,y,65,false,false,tint);c.globalAlpha=1
    label(c,'⚒ '+(i+1),x,y+6,tint,16)
   }
   c.restore()
  }
  for(const z of t.zones??[]){
   depth?.anchor(c,z.x,z.y)
   halo(c,z.x,z.y,z.r,'#fb370d',.54)
   for(let i=0;i<13;i++){
    const r=z.r*Math.sqrt(i/14),a=i*2.4
    effect(c,10,(i+Math.floor(now/95))%6,z.x+Math.cos(a)*r,z.y+Math.sin(a)*r,32)
   }
  }
  for(const drop of t.drops??[]){
   const {x,y,item}=drop
   depth?.anchor(c,x,y)
   const pulse=this.reduced.matches?0:Math.sin(now*.004+x)
   const rise=this.reduced.matches?0:Math.max(0,(drop.ready??0)-this.state.tick-alpha)/6
   const ink=item===7?'#ff3e32':'#ffc255'
   halo(c,x,y,32+pulse*3,ink,.68)
   oval(c,x,y,14,'#170909',.5,2)
   c.save();c.translate(x,y-14+pulse*4+14*rise*rise)
   c.fillStyle='#160c05';c.fillRect(-18,-15,36,30)
   c.fillStyle=ink;c.fillRect(-17,-14,34,28)
   c.imageSmoothingEnabled=true
   drawSymbol(c,art,drop.gold?(drop.gold>=75?53:resourceSymbols.gold):item===repairKit?commandSymbols.build:goodsSymbol(item),-16,-13,32,26)
   if(drop.gold)label(c,'+'+drop.gold,0,24,'#ffd966',15)
   c.restore()
  }
  if(!depth&&same(selected,'heroes',hero.id)&&route.length){
   c.save()
   c.setLineDash([6,6])
   path(c,[origin,...route],2,heroColor(hero))
   c.restore()
  }
  for(const [i,p] of route.entries()){
   depth?.anchor(c,p.x,p.y)
   if(p.k!=null){
    c.globalAlpha=.48;structure(c,art.structures,this.theme,p.k,p.x,p.y,70,false,false,colors.get(hero.id));c.globalAlpha=1
    c.strokeStyle=heroColor(hero);c.lineWidth=2;c.strokeRect(p.x-32,p.y-32,64,64)
   }else if(!same(selected,'heroes',hero.id))continue
   const tint=heroColor(hero)
   oval(c,p.x,p.y,12,tint,.7,2)
   label(c,i+1,p.x,p.y-15,tint,15)
  }
  for(const a of t.mobs)if(a.aim){
   const {x,y,time}=a.aim
   depth?.anchor(c,x,y)
   fireMark(c,x,y,time,now,this.reduced.matches)
   label(c,'Feuer · '+time.toFixed(1).replace('.',',')+' s',x,y+11,'#ffdd9b')
  }
  const drawUnit=({a,kind,x,y})=>{
   depth?.anchor(c,x,y)
   const player=kind===0,enemy=kind===1,marked=same(selected,['heroes','mobs','pets'][kind],a.id)
   const tint=player?heroColor(a):a.boss?'#ffd633':a.hunt?'#7ceccc':a.elite?'#ff8b38':'#ff4141'
   if(a.dead){
    if(marked)outline(c,x,y-8,heroSize,heroSize,'#ffdd45',this.scale)
    if(!this.stains.some(s=>s.victim===a.id&&now-s.start<14000))effect(c,16,17,x,y-8,36)
    label(c,heroName(a)+' · '+Math.ceil(a.dead),x,y+16,tint)
    return
   }
   const size=unitSize(a,kind)
   if(!depth&&marked&&!mode&&(enemy||kind===2))rangeMark(c,x,y,enemy?enemyRange(a):petReach,enemy?'amber':'jade')
   const py=y-(enemy&&a.k===4?flightHeight+Math.sin(now*.006+a.id)*3:0)
   const entry=enemy&&this.arrivals.get(a.id)
   if(entry)c.globalAlpha=emerging(now-entry.start)
   oval(c,x,y,size*.48,'#150c189e')
   const sources=player&&!a.hidden&&this.regeneration.get(a.id)
   if(sources)regenerationLight(c,x,py,size,sources,a.slot,now,this.reduced.matches)
   if(!a.hidden)this.poses.set(a.id,{x,y:py,size})
   if(player&&a.level>=50&&!a.dead)halo(c,x,y-6,32,'#ffd350',.55)
   if(player&&a.guard>0&&!a.dead)halo(c,x,y-12,31,'#70ddff',.65)
   if(a.boss&&!a.hidden)bossAura(c,x,y,size,now,this.reduced.matches)
   else if(!marked&&a.elite&&!a.hidden)oval(c,x,y,size*.48,tint,.48,2)
   if(marked)outline(c,x,py-size*.29,size*.93,size,enemy?'#ff473b':(player?a.id:a.owner)===hero.id?'#75ff60':'#ffdd45',this.scale)
   if(a.guard||a.stun)oval(c,x,py-size*.31,size*.65,'#9bfbffab',1,1.5)
   this.motion.unit(c,art.actors,a,kind,x,py,size,alpha,now,colors.get(a.owner))
   if((player||enemy||a.max)&&!a.hidden){
    meter(c,x,py-size-1,player?28:Math.round(size*.92),a.hp/a.max,a.poison?'#abeb55':a.slow?'#79dbff':player?healthColor(a.hp,a.max):tint)
    if(player)label(c,heroName(a)+' · '+a.level,x,py-size-6,tint,Math.max(15,13/this.scale))
    if(enemy&&(marked||a.boss)){
     const leader=bossName(a)
     if(leader)label(c,leader,x,py-size-22,tint,15)
     const name=a.hunt?'Bonusjagd':a.boss?bosses[a.crown]?.[0]??'Boss · '+a.trait:(a.silence?'Stille · ':'')+(reinforcements[a.skin]?.name??roles[a.role][0])+(a.elite?' ◆':'')
     label(c,name,x,py-size-6,a.silence?'#93dfff':a.role==='healer'?'#86ffaf':tint,15)
    }
    if(player&&marked){
     const buffs=['power','haste','armor','guard','beat'].filter(k=>a[k]>0)
     for(const [i,key] of buffs.entries()){
      const x0=x+size*.73+i*12,y0=py-size*.6
      const slot=key==='power'||key==='haste'?goodsSymbol(key==='power'?3:2):
       key==='beat'?skillSymbol(7,2):key==='armor'?skillSymbol(3,0):skillSymbol(0,5)
      drawSymbol(c,art,slot,x0,y0,11,9)
     }
    }
   }
   if(entry)c.globalAlpha=1
  }
  // Draw by ground contact, with airborne attackers on the upper layer.
  const units=[]
  for(const [kind,list] of [t.heroes,t.mobs,t.pets].entries())for(const a of list){
   const p=groundPosition(a,this.prev,alpha)
   units.push({a,kind,x:p.x,y:p.y,depth:p.y+(kind===1&&a.k===4?H:0)})
  }
  units.sort((a,b)=>a.depth-b.depth)
  for(const unit of units)drawUnit(unit)
  lightSpill(c,this)
  if(!this.reduced.matches)for(const s of this.stains){
   const age=now-s.start
   if(age>=0&&age<760&&s.x>=this.left-150&&s.x<=this.left+this.w+150&&s.y>=this.top-150&&s.y<=this.top+this.h+200)debris(c,s,age/760,this)
  }
  for(const shot of this.shots)drawShot(c,shot)
  for(const f of this.fx){
   if(now<f.start)continue
   const u=(now-f.start)/f.duration
   const {x,y,r,color,to}=f
   depth?.anchor(c,to?.x??x,to?.y??y)
   const blast=explosive(f)
   if(blast)explosion(c,this,f,now-f.start)
   if(u>=1)continue
   const diameter=Math.min(154,72+(r||0)*.58)
   if(blast)explosionLight(c,x,y-(f.height??12),diameter,u,this.reduced.matches)
   if(f.type==='boneRain'){
    halo(c,x,y,40,color,1-u)
    if(!this.reduced.matches)boneRain(c,this,f,u)
    continue
   }
   if(f.type==='nova'){
    halo(c,x,y-15,100+u*48,'#ff0816',1-u)
    if(!this.reduced.matches){
     c.save();c.globalAlpha=1-u
     burst(c,x,y-15,r,Math.sqrt(u),'#fd1424')
     burst(c,x,y-15,r*.73,u,'#ff907a')
     c.restore()
    }
    continue
   }
   if(f.cloud){
    const width=r?Math.min(r*1.6,180):54
    c.save()
    c.globalAlpha=.86*Math.min(1,(1-u)*3)
    if(r)burst(c,x,y,r,u,color)
    c.drawImage(art['packs/cloud'],0,Math.floor(u*4)*56,56,56,x-width/2,y-width*.53-u*9,width,width)
    c.restore()
   }else if(to){
    effect(c,10,Math.floor(u*6),to.x,to.y-(f.height??9),28)
   }else if(f.type==='impact'&&!r){
    const heal=f.projectile==='heal'
    if(!impactFlash(c,f.projectile,x,y-f.height,u,this.reduced.matches))
     effect(c,blast?8:heal?7:10,Math.floor(u*(blast?16:6)),x,y-f.height,blast?78:48)
   }else{
    c.globalAlpha=1-u
    if(r)burst(c,x,y,r,u,color)
    const spell=f.type==='level'||f.action==='revive'?7:blast?8:15
    effect(c,spell,Math.floor(u*(spell===8?16:6)),x,y-(f.height??24),diameter)
    if(f.type==='level')label(c,'Aufstieg!',x,y-50*u,color,20)
    c.globalAlpha=1
   }
  }
  if(mode?.type==='build'&&this.pointer){
   const p=buildSite(this.pointer)
   depth?.anchor(c,p.x,p.y)
   c.globalAlpha=.76;structure(c,art.structures,this.theme,mode.i,p.x,p.y,70,false,false,colors.get(hero.id));c.globalAlpha=1
  }
  if(!depth)this.aim(c,t,mode,hero,origin,route)
  if(depth)c.setTransform(this.scale,0,0,this.scale,-this.left*this.scale,-this.top*this.scale)
  if(!this.reduced.matches)weather(c,this,now)
  const tick=this.state.tick
  if(!depth)drawSignals(c,t,tick,false,1,1,this.reduced.matches)
  if(this.marker)this.drawOrder(now)
  if(this.box?.active){
   if(this.cursor)this.box.end=this.position(this.cursor)
   this.drawSelection(hero)
  }
  if(t.hp&&this.alerts.has(null))siegeWarning(c,this,end,now,this.reduced.matches)
  const m=this.mini.getContext('2d')
  const sx=this.mini.width/W,sy=this.mini.height/H
  m.drawImage(this.miniBack,0,0)
  if(this.fog)m.drawImage(this.fog.canvas,margin/4,0,W/4,H/4,0,0,this.mini.width,this.mini.height)
  for(const owner of t.heroes)for(const plan of owner.buildQueue){
   m.strokeStyle=heroColor(owner);m.lineWidth=1
   m.strokeRect(plan.x*sx-2,plan.y*sy-2,4,4)
  }
  for(const a of [...t.buildings,...t.mobs,...t.pets,...t.heroes]){
   if(a.hidden)continue
   const r=a===hero?4:a.slot!==undefined?3:2
   m.fillStyle=colors.get(a.slot!==undefined?a.id:a.owner)??'#fa3024'
   m.fillRect(a.x*sx-r,a.y*sy-r,r*2,r*2)
  }
  if(this.reduced.matches||tick%6<3){
   const flash=p=>outline(m,p.x*sx,p.y*sy,13,13,'#ff3e2d',1)
   if(this.alerts.has(null))flash(end)
   for(const a of t.heroes)if(this.alerts.has(a.id))flash(a)
  }
  drawSignals(m,t,tick,true,sx,sy,this.reduced.matches)
  m.strokeStyle='white'
  if(depth)depth.outline(m,sx,sy)
  else{
   const left=Math.max(0,this.left),right=Math.min(W,this.left+this.w)
   m.strokeRect(left*sx,this.top*sy,(right-left)*sx,this.h*sy)
  }
 }
}
