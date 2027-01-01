import {flow,lanes,plots,inField} from './labyrinth.js'
import {trainWeapons} from './artillery.js'
import {footMark,orderSeal} from './combat-marks.js'
import {decorate,prepareCombat,groundCombat,strikeView,impactView,emphasis} from './combat-view.js'
import {classFields,classStatus} from './hero-effects.js'
import {invaders,wardRadius,landingError,champions,buildingSight,ritualTime,ritualRange} from './rules.js'
import {bosses,commands,commandRadius} from './advancement.js'
import {cameraMotion,glide,shakeOffset} from './camera-motion.js'
import {tiltCamera} from './perspective.js'
import {drawSymbol,goodsSymbol,skillSymbol,commandSymbols,resourceSymbols} from './symbols.js'
import {reinforcements,bossName} from './reinforcements.js'
import {regaliaFor} from './regalia.js'
import {lightGround,atmosphere} from './environment.js'
import {landmark} from './landmarks.js'
import {ruinTile,smoulder} from './ruins.js'
import {Fog} from './fog.js'
import {flyingShots,drawShot,explosion,explosive,heavy} from './air.js'
import {lamps,lightsFor,lightSpill,dusk} from './lighting.js'
import {waterSurface} from './water.js'
import {flightHeight,mobSize,enemyRange,petReach} from './units.js'
import {fallenGlow,halo,gemBar,supportAura,regenerationSources,regenerationLight,rangeMark,explosionLight,burst} from './indicators.js'
import {attackCue} from './combat.js'
import {meter,constructionFrame} from './construction-view.js'
import {spellCapacity,upgradeSeconds,castleStages,stagesFor,shopRadius,heroColor,range,mapFor,blocked,distance,radius,buildings,castRange,roles} from './rules.js'
import {Motion,towerMotion,impactFlash,spriteRow,appearance} from './motion.js'
import {banks} from './banks.js'
import {surfaceWeather} from './weather.js'
import {season} from './season.js'
import {woodland} from './canopy.js'
import {wilds} from './wilds.js'
import {tileLayer,GroundBuffer} from './tiles.js'
import {GraphicsQuality} from './quality.js'
import {openWater} from './water-detail.js'
import {foundation,shadeFacade} from './facade.js'
import {litTiles,unitShadow} from './terrain-light.js'
import {heroLabel,drawHeroLabels} from './hero-labels.js'
import {cameraX,landscape,margin} from './landscape.js'
import {courtyardOnly,repairKit,CELL,buildSite,attackRange,inCourtyard,courtyardRadius} from './rules.js'
import {updateAlerts,outline,fortFire,drawSignals,siegeWarning} from './feedback.js'
import {heroSize,unitSize,same,boxHitsHero,portalPosition,healthColor} from './selection.js'
import {gate,overview,portalsClosed} from './overview.js'
import {art,biome,stronghold,structure,effect} from './art.js'
import {castShadow} from './shadows.js'
import {isStore} from './rules.js'
import {artifactTile} from './artifact-art.js'
import {titans} from './endgame.js'
import {bossAura} from './aura.js'
import {HealthNumbers} from './health-numbers.js'
export {ready} from './art.js'
import {deathPhase,splatter,debris,boneRain} from './gore.js'
import {arrival,drawMist,emerging,mistDuration} from './spawn.js'
const make=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a}
// Units, targeting circles and both ends of a command line share one frame.
const enemyRadius=a=>commands[a.crown]?commandRadius:a.role==='raiser'&&(!a.spent||a.rite)?ritualRange:enemyRange(a)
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
 const ground=landscape(map),tiles=tileLayer(ground,land,{vary:true,grove:land===0}),theme=biome(land)
 const flora=wilds(ground,land,map.end,map.paths.map(p=>p[0]))
 const forest=woodland(ground,land,art['canopy-'+land])
 const lit=litTiles(ground,{draw(c,...bounds){tiles.draw(c,...bounds,[],true);flora.draw(c,...bounds);forest.shadows(c,...bounds)}})
 const draw=(c,{left=0,top=0,w=W,h=H,groundBuffer}={},groundEffects,overviewOnly=false,level=1,sites=[],closed=false,castleTint,time=0,destroyed=false,groundOnly=false)=>{
  const visible=(x,y,r)=>x+r>=left&&x-r<=left+w&&y+r>=top&&y-r<=top+h
  c.save()
  c.save()
  c.translate(-margin,0)
  if(groundBuffer&&!overviewOnly)groundBuffer.draw(lit,c,left+margin,top,w,h)
  else (overviewOnly?tiles:lit).draw(c,left+margin,top,w,h)
  c.restore()
  groundEffects?.()
  if(overviewOnly){c.restore();return}
  // All shadows belong to the ground, including when two buildings overlap.
  if(level&&!destroyed&&visible(map.end.x,map.end.y,220)){
   foundation(c,map.end.x,map.end.y,172)
   castShadow(c,art.forts,(level-1)*160,theme*160,160,map.end.x,map.end.y-134,188)
  }
  for(const b of sites)if(visible(b.x,b.y,100)){
   const size=67+b.level*2
   foundation(c,b.x,b.y,size)
   castShadow(c,art.structures,b.k*128,(!b.time&&(b.k===1||b.k===6)?theme+8:theme*2+Number(!!b.time))*128,128,b.x,b.y-size*.8,size)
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
 return {draw,forest,flora}
}
let cached
function background(config,map){
 const key=config.layout+'/'+config.land
 if(cached?.key!==key)cached={key,draw:terrain(map,config.land)}
 return cached.draw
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
export class Field{
 constructor(canvas,mini,config){
  this.canvas=canvas;this.mini=mini;this.ctx=canvas.getContext('2d');this.config=config
  this.map=mapFor(config.layout,config.land)
  const scene=background(config,this.map)
  this.terrain=scene.draw;this.forest=scene.forest;this.flora=scene.flora
  this.slopeLight=true
  this.groundBuffer=new GroundBuffer()
  this.cullDistant=true
  this.graphics=new GraphicsQuality()
  this.water=openWater(this.map)
  this.banks=banks(this.map,config.land)
  this.reflect=waterSurface(this.map)
  this.theme=biome(config.land);this.motion=new Motion()
  this.alerts=new Map()
  this.poses=new Map()
  this.labelOffsets=new Map()
  this.labelObstacles=[]
  this.numbers=new HealthNumbers()
  this.arrivals=new Map()
  this.fadingLoot=[]
  this.regeneration=new Map()
  this.reduced=globalThis.LANcadeMotion
  this.pitch=0
  const tall=this.map.H>this.map.W*2
  mini.height=tall?324:144;mini.width=Math.round(mini.height*this.map.W/this.map.H)
  mini.parentElement?.classList.toggle('tall',tall)
  if(mini.parentElement)mini.parentElement.style.aspectRatio=this.map.W+' / '+this.map.H
  mini.style.aspectRatio=this.map.W+' / '+this.map.H
  mini.style.setProperty('--map-ratio',this.map.W/this.map.H)
  this.miniBack=make(mini.width,mini.height);overview(this.miniBack,this.map,this.terrain,biome(config.land))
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
   footMark(c,p.x,p.y,heroSize,heroColor(hero),true,this.pitch)
  }
  c.restore()
 }
 markOrder(type,data,seq,hero){
  if(type==='stop'){this.marker=null;return}
  const target=['attack','follow'].includes(type)?data.i:null
  const p=type==='revive'?this.state.team.heroes.find(a=>a.id===data.i):
   target!=null?this.poses.get(target):data.x!=null?data:hero
  this.marker={target,point:p&&{x:p.x,y:p.y},attack:type==='attack'||data.attack,seq,
   spell:type==='cast',status:seq==null?'accepted':'pending',start:performance.now()}
 }
 confirmOrder(result){
  const m=this.marker
  if(!m||m.seq!==result.seq||m.status!=='pending')return
  Object.assign(m,{status:result.status,start:performance.now(),position:result.position,
   reason:result.type==='build'?null:result.message==='Patrouillenziel zu nah'?'Zu nah':result.message})
 }
 drawOrder(now){
  const {target,point,attack,start,status,reason,position,spell}=this.marker
  const pending=status==='pending',failed=status==='failed'
  const unit=target!=null&&!failed
  const p=unit?this.poses.get(target):point
  const u=pending?0:Math.max(0,now-start)/(failed?800:attack||position?600:300)
  if(!p||u>=1){if(!pending)this.marker=null;return}
  const c=this.ctx
  // Follow the rendered sprite, including flight and interpolation between ticks.
  const size=unit?p.size:0,zoom=Math.min(1.25,Math.max(1,this.scale))
  const radius=unit?size*.45*this.scale/zoom:8
  const slide=this.reduced.matches?0:19*Math.max(0,1-u*2.6)**2
  c.save()
  this.depth?.anchor(c,p.x,p.y)
  c.translate(p.x,p.y-size*.33)
  if(!pending&&this.traceSeq===this.marker.seq){
   const {e:x,f:y}=c.getTransform()
   if(x>=0&&x<c.canvas.width&&y>=0&&y<c.canvas.height&&
      !this.labelObstacles.some(b=>x>=b.left&&x<b.left+b.w&&y>=b.top&&y<b.top+b.h))
    this.drawnSeq=this.marker.seq
  }
  c.scale(zoom/this.scale,zoom/this.scale)
  c.globalAlpha=Math.min(1,(1-u)*(failed?4:2.5))
  c.lineJoin='round'
  if(pending||failed){
   // Neutral open corners while waiting. The rejection is readable without color.
   c.beginPath()
   for(let i=0;i<4;i++){
    const r=radius+5
    if(failed){c.moveTo(1,1);c.lineTo(9,9);c.lineTo(12,9)}
    else{c.moveTo(r-7,r);c.lineTo(r,r);c.lineTo(r,r-7)}
    c.rotate(Math.PI/2)
   }
   c.strokeStyle='#1a1110';c.lineWidth=5;c.stroke()
   c.strokeStyle=failed?'#ff9573':'#fff3c9';c.lineWidth=2.5;c.stroke()
   if(failed&&!spell&&reason){
    // Put the reason below the click, away from the name above the unit.
    const {e:x,f:y}=c.getTransform()
    c.resetTransform()
    c.font='700 17px Grenze,Georgia,serif'
    const pad=c.measureText(reason).width/2+8
    label(c,reason,Math.max(pad,Math.min(c.canvas.width-pad,x)),y+38<c.canvas.height?y+31:y-21,'#ffb397',17)
   }
   c.restore();return
  }
  if(position)label(c,'+'+position,0,-radius-16,'#ffe9a8',17)
  orderSeal(c,unit,attack,spell,radius,slide,u)
  c.restore()
 }
 dispose(){this.groundBuffer.release();this.renderer?.release()}
 camera(){
  const {W,H}=this.map
  const {canvas}=this,w=canvas.clientWidth,h=canvas.clientHeight
  if(canvas.width!==w)canvas.width=w
  if(canvas.height!==h)canvas.height=h
  this.scale=Math.max(w/W,h/H,.78)*this.zoom
  if(tiltCamera(this))return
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
  const field=this.map.field
  if(field){
   this.maze=lanes(field,flow(field,t.buildings))
   this.plans=plots(t,true)
  }
  const owner=t.heroes.find(h=>state.view!=null?h.id===state.view:h.slot===this.localSlot)??t.heroes[0]
  const tint=t.castle&&t.hp&&owner?heroColor(owner):undefined
  if(closed!==!!this.closed||!t.hp!==!!this.destroyed||t.castle!==before?.castle||this.castleTint!==tint){
   this.castleTint=tint
   this.destroyed=!t.hp
   this.closed=closed
   overview(this.miniBack,this.map,this.terrain,biome(this.config.land),closed,this.destroyed,t.castle,tint)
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
  else this.fog?.clear()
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
  this.numbers.update(state.tick,t.numbers,this.prev,this.time,t.heroes,t.numberOwners,this.localSlot)
  if(before?.drops?.length){
   const same=(a,b)=>a.x===b.x&&a.y===b.y&&a.until===b.until&&a.artifact===b.artifact&&a.item===b.item&&a.gold===b.gold
   this.fadingLoot=this.fadingLoot.filter(d=>!t.drops.some(o=>same(d,o)))
   for(const drop of before.drops){
    if(state.tick>=drop.until||t.drops.some(o=>same(drop,o)))continue
    this.fadingLoot.push({...drop,removed:this.time})
   }
  }
  if(!this.reduced.matches)for(const m of t.mobs){
   if(!m.arrival||this.arrivals.has(m.id))continue
   const entry=arrival(this.map,t,m,this.time)
   if(entry)this.arrivals.set(m.id,entry)
  }
  const previous=this.previousTracks=this.motion.tracks
  this.motion.update(t,this.prev,this.time,state.finalBoss)
  trainWeapons(t,this.motion.tracks,this.time)
  // One contact flash per target per network frame. Damage events remain separate.
  const contacts=new Set()
  for(const f of t.fx){
   if(f.type==='impact'&&f.victim!=null&&!f.r){
    const key=f.victim+':'+(f.projectile==='heal')
    if(contacts.has(key))continue
    contacts.add(key)
   }
   if(f.type==='cast'||f.type==='shot'&&f.projectile)continue
   const wreck=reinforcements[f.deathSkin]?.id==='ballista'
   if(f.type==='blood'||f.type==='bones'||wreck){
    const bones=f.type==='bones'
    let fallen=previous.get(bones?f.actor:f.victim)
    if(!fallen&&bones)fallen={row:7}
    if(!fallen&&f.deathSkin!=null){
     // A fast kill may arrive in the first snapshot containing this unit.
     const row=spriteRow({skin:f.deathSkin,role:f.role},1)
     fallen={row,pack:reinforcements[f.deathSkin]?.id,lord:regaliaFor(f,state.finalBoss),appearance:appearance(row,f,false),size:unitSize(f,1),air:f.role==='air'}
    }
    const owner=t.heroes.find(h=>h.id===(fallen?.hero?f.victim:f.owner))
    const r=(fallen?.hero?heroSize:wreck?mobSize:f.r*mobSize)/46
    this.stains.push({...f,wreck,gore:!bones&&f.deathSkin!=null?this.config.gore||0:0,r,start:this.time,fallen:fallen&&{...fallen},tint:owner&&heroColor(owner)})
    if(this.stains.length>145)this.stains.shift()
   }
   if(f.type!=='blood'&&f.type!=='bones'){
    const track=this.motion.tracks.get(f.actor)??previous.get(f.actor)
    const cue=attackCue(f,track)
    const cloud=f.projectile==='venom'&&f.type==='impact'||track?.hero&&track.k===4&&f.skill===1
    const duration=f.type==='class'?(f.shape==='sun'||f.shape==='pierce'?190:340):cloud?680:f.type==='impact'?(f.projectile==='ice'?490:f.r?400:f.projectile==='lightning'?285:210):cue?.duration??590
    const start=this.time+(cue?.delay??0)
    const spell=cloud||['class','teleport','nova','boneRain'].includes(f.type)||f.type==='ring'&&f.action!=='breach'||
     f.type==='impact'&&['fire','ice','lightning','heal','magic','venom'].includes(f.projectile)
    this.fx.push(decorate({...f,cloud,start,spell,duration:spell?Math.max(1000,duration):duration},track,this.motion.tracks,previous,this.config.gore))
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
  if(mode?.type==='raid'){
   const end=this.map.end
   rangeMark(c,end.x,end.y,wardRadius,'amber')
   if(this.pointer){
    const p=buildSite(this.pointer),invalid=landingError(this.map,t,p)
    c.save()
    c.strokeStyle=invalid?'#ff7052':'#80ffb0'
    c.fillStyle=invalid?'#e11d153d':'#3dff903d';c.lineWidth=2
    c.fillRect(p.x-CELL/2,p.y-CELL/2,CELL,CELL)
    c.strokeRect(p.x-CELL/2,p.y-CELL/2,CELL,CELL)
    c.restore()
   }
   return
  }
  if(mode&&this.pointer){
   const p=mode.type==='build'?buildSite(this.pointer):this.pointer
   if(mode.type==='build'){
    const ok=!blocked(this.map,t,p,mode.i,hero)
    if(this.map.field){
     const f=this.map.field
     const sites=ok&&inField(f,p)?[...this.plans,p]:this.plans
     const lines=lanes(f,flow(f,sites))
     c.save()
     c.strokeStyle='#8ff3dc';c.lineWidth=3
     c.strokeRect(f.left*CELL,f.top*CELL,(f.right-f.left+1)*CELL,(f.bottom-f.top+1)*CELL)
     for(const line of lines)path(c,line,9,'#231606b0')
     for(const line of lines)path(c,line,4,'#ffdf78')
     c.restore()
    }
    if(ok){
     c.setLineDash([7,7])
     path(c,[route.at(-1)??origin,p],2,heroColor(hero))
     c.setLineDash([])
    }
    c.strokeStyle=ok?'#dbff86':'#ff4444';c.lineWidth=4
    c.strokeRect(p.x-CELL/2,p.y-CELL/2,CELL,CELL)
    if(buildings[mode.i][3])rangeMark(c,p.x,p.y,range({k:mode.i,level:1,owner:hero.id},t),ok?'jade':'amber')

   }else if(mode.type==='champion'){
    rangeMark(c,p.x,p.y,champions[mode.i].radius,'jade')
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
    if(isStore(b.k))rangeMark(c,b.x,b.y,shopRadius,'jade')
    const r=b.k===8?buildingSight(b,t):range(b,t)
    if(r)rangeMark(c,b.x,b.y,r,b.k===9?'jade':b.k===12?'mana':'gold')
   }
  }
  if(!mode&&['mobs','pets'].includes(selected?.kind)){
   const a=t[selected.kind].find(o=>o.id===selected.id)
   const enemy=selected.kind==='mobs'
   if(a){
    const p=groundPosition(a,this.prev,alpha)
    rangeMark(c,p.x,p.y,enemy?enemyRadius(a):champions[a.champion]?.radius??petReach,enemy?'amber':'jade')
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
  const {x,y}=map.end,tint=this.castleTint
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
  prepareCombat(this,hero)
  this.conditions=surfaceWeather(this)
  this.lights=lightsFor(this,t,now)
  if(!this.closed)for(const path of this.map.paths){
   const {x,y}=portalPosition(this.map,path[0])
   if(x<this.left-100||x>this.left+this.w+100||y<this.top-120||y>this.top+this.h+100)continue
   if(!t.vision||t.vision.circles.some(([u,v,r])=>Math.hypot(u-x,v-y)<=r))this.lights.push({x,y:y+20,r:96,color:'#2eabff',power:.34+.23*night})
  }
  if(night>.01)for(const l of this.lights){
   if(l.color==='#ff8b23'){
    l.r*=1.24
    l.power*=1.65
   }
  }
  this.terrain(c,this,()=>{
   this.forest.draw(c,this,now,this.conditions)
   this.banks.draw(c,this,now)
   if(this.graphics.level===2)this.reflect(c,this,t,now,alpha,colors)
   if(this.graphics.level>0)this.water.draw(c,this,now)
   season(c,this,now,night)
   this.drawStains(c,now)
   lightGround(c,this,now)
   if(this.conditions.flash&&t.vision){
    c.save();c.globalAlpha=this.conditions.flash;c.fillStyle='#b9daff'
    c.fillRect(this.left,this.top,this.w,this.h);c.restore()
   }
   if(mode?.type!=='build')this.grid(c,t,mode,hero)
  },false,t.castle,t.buildings,this.closed,this.castleTint,this.reduced.matches?0:now,!t.hp,!!depth)

  if(mode?.type==='build')this.grid(c,t,mode,hero)
  for(const [id,p] of this.arrivals){
   const age=now-p.start
   if(age>=mistDuration||this.reduced.matches)this.arrivals.delete(id)
   else drawMist(c,p,age,id)
  }
  if(this.fog?.draw(c,W,H,now,this.reduced.matches))this.fog=null
  const origin=groundPosition(hero,this.prev,alpha)
  const route=orderRoute(hero,t,this.prev,alpha)
  groundCombat(c,this,t,hero,now)
  if(depth){
   this.groundHints(c,t,mode,hero,selected,route,origin,alpha)
   c=this.ctx
   this.renderer.finish(c,this)
   this.scenery(c,t,colors,now)
  }
  this.poses.clear()
  const {end}=this.map
  this.poses.set(null,{x:end.x,y:end.y,ground:end.y,size:134,clearance:t.expansion?22:0})
  if(this.map.shrine&&selected?.kind==='shrine'){
   depth?.anchor(c,this.map.shrine.x,this.map.shrine.y)
   const {x,y,radius}=this.map.shrine
   if(!depth)rangeMark(c,x,y,radius,'jade')
   outline(c,x,y-17,82,86,'#75ff60',this.scale)
  }
  depth?.anchor(c,end.x,end.y)
  if(!depth&&t.hp&&mode?.type==='build'&&courtyardOnly(mode.i))rangeMark(c,end.x,end.y,courtyardRadius,'gold')
  if(t.castle&&t.hp){
   shadeFacade(c,end,t.castle,this.theme,night)
   lamps(c,end,t.castle,this.reduced.matches?0:now,night,this.theme)
  }
  if(!t.hp)smoulder(c,end,this.reduced.matches?0:now)
  else fortFire(c,end,t.hp,(t.maxHp??this.config.base),this.reduced.matches?0:now)
  if(selected?.kind==='castle'||mode?.type==='build')outline(c,end.x,end.y-40,170,158,selected?.kind==='castle'?'#75ff60':'#f1e2b3',this.scale)
  if(selected?.kind==='portal'){
   const p=portalPosition(this.map,this.map.paths[selected.id][0])
   depth?.anchor(c,p.x,p.y)
   outline(c,p.x,p.y,102,108,'#ff553f',this.scale)
  }
  depth?.anchor(c,end.x,end.y)
  if(t.hp){
   if(t.shield||t.warcry)halo(c,end.x,end.y-32,148,t.shield?'#76cbff':'#ffb030',.58)
   meter(c,end.x,end.y+47,125,t.hp/(t.maxHp??this.config.base),healthColor(t.hp,(t.maxHp??this.config.base)))
   const tint=this.castleTint??'#ffcd57'
   gemBar(c,end.x,end.y+58,t.castle,tint,castleStages.length)
  }
  if(t.hp&&t.expansion){
   const progress=1-t.expansion*this.config.speed/(100*stagesFor(t)[t.castle].seconds)
   meter(c,end.x,end.y-127,124,progress,'#ffc450')
   label(c,'Ausbau · '+Math.ceil(t.expansion)+' s',end.x,end.y-136,'#ffdf76')
  }
  // The world bounds include the tilted frustum. Leave room for wings,
  // effects and interpolation. Keep the complete team for the minimap.
  const left=this.left-190,right=this.left+this.w+190,top=this.top-190,bottom=this.top+this.h+190
  const distant=p=>this.cullDistant&&(p.x<left||p.x>right||p.y<top||p.y>bottom)
  for(const b of t.buildings){
   if(distant(b)&&!same(selected,'buildings',b.id)&&!this.numbers.stacks.has(b.id))continue
   const {x,y}=b
   depth?.anchor(c,x,y)
   supportAura(c,b,now,this.reduced.matches)
   if(b.boost)oval(c,x,y,40,'#ffb84c',.55,4)
   if(mode?.type==='build'&&b.owner===hero.id)outline(c,x,y,CELL,CELL,'#f1e2b3',this.scale)
   if(same(selected,'buildings',b.id)){
    const r=b.k===8?buildingSight(b,t):range(b,t)
    outline(c,x,y-19,66,72,b.owner===hero.id?'#75ff60':'#ffdd45',this.scale)
    if(!depth&&isStore(b.k))rangeMark(c,x,y,shopRadius,'jade')
    if(!depth&&r)rangeMark(c,x,y,r,b.k===9?'jade':b.k===12?'mana':'gold')
   }
   const size=67+b.level*2,tint=colors.get(b.owner)
   this.poses.set(b.id,{x,y,ground:y,size:size*.8,clearance:b.time||b.k===16?14:0})
   if(b.time){
    const progress=1-b.time*this.config.speed/(b.level>1?upgradeSeconds(b.level-1,t)*100:b.k>=13?500:300)
    structure(c,art.structures,this.theme,b.k,x,y,size,true,false,tint)
    constructionFrame(c,x,y,size,progress,now,()=>structure(c,art.structures,this.theme,b.k,x,y,size,false,false,tint))
    this.poses.get(b.id).progress=progress
   }else towerMotion(c,art.structures,b,size,this.motion.tracks.get(b.id),now,this.theme,tint,this)
   shadeFacade(c,b,null,this.theme,night)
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
   if(!this.poses.has(b.id))continue
   const {x,y}=b,tint=colors.get(b.owner)
   depth?.anchor(c,x,y)
   if(b.k<13||b.k===17)gemBar(c,x,y+17,b.level-(b.time?1:0),tint,b.k===17?3:5)
   if(b.project)meter(c,x,y-37,62,1-b.project.time/b.project.total,'#ffcb51')
   if(b.time){
    // Put the timer and the progress on the same roof, above all sprites.
    const progress=this.poses.get(b.id).progress
    c.fillStyle='#100d15cc';c.fillRect(x-18,y-35,36,18)
    label(c,Math.ceil(b.time)+' s',x,y-22,'#ffe9ae',15)
    meter(c,x,y-16,38,progress,'#ffc450')
   }else if(b.study||b.project)label(c,Math.ceil(b.study?.time||b.project.time)+' s',x,y+24,tint)
   else if(b.k>=13&&b.k!==17)label(c,buildings[b.k][0],x,y+24,tint)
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
  classFields(c,depth,t,hero,selected,this.reduced.matches?0:now)
  for(const z of [...t.zones??[],...t.fires??[]]){
   depth?.anchor(c,z.x,z.y)
   halo(c,z.x,z.y,z.r,'#fb370d',.54)
   for(let i=0;i<13;i++){
    const r=z.r*Math.sqrt(i/14),a=i*2.4
    const X=z.x+Math.cos(a)*r,Y=z.y+Math.sin(a)*r
    depth?.anchor(c,X,Y)
    effect(c,10,(i+Math.floor((this.reduced.matches?0:now)/95))%6,X,Y,29)
   }
  }
  if(this.fadingLoot.length)this.fadingLoot=this.fadingLoot.filter(d=>now-d.removed<360)
  for(const drop of this.fadingLoot.length?[...t.drops,...this.fadingLoot]:t.drops??[]){
   const left=drop.until==null?1:(drop.until-this.state.tick-alpha)/15
   const f=Math.max(0,Math.min(1,left,drop.removed==null?1:1-(now-drop.removed)/360))
   if(!f)continue
   const {x,y,item}=drop
   depth?.anchor(c,x,y)
   const pulse=this.reduced.matches?0:Math.sin(now*.004+x)
   const rise=this.reduced.matches?0:Math.max(0,(drop.ready??0)-this.state.tick-alpha)/6
   const ink=item===7?'#ff3e32':'#ffc255'
   c.save();c.globalAlpha*=f*f*(3-2*f)
   if(drop.artifact!=null){
    halo(c,x,y-12,54,'#ffad18',.63+pulse*.16)
    c.translate(x,y-16+pulse*4+14*rise*rise)
    c.imageSmoothingEnabled=false
    c.drawImage(artifactTile(drop.artifact),-22,-18,44,36)
    c.fillStyle='#ffed94'
    for(let i=0;i<5;i++){
     const a=i*2.4+(this.reduced.matches?0:now*.0015)
     c.fillRect(Math.round(26*Math.cos(a)),Math.round(22*Math.sin(a)),2,3)
    }
    c.restore()
    continue
   }
   halo(c,x,y-14+pulse*4,25,ink,.38)
   c.translate(x,y-14+pulse*4+14*rise*rise)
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
   if(!p.attack||!this.marker?.attack){
    const color=p.attack?'#ff6047':tint
    oval(c,p.x,p.y,12,'#201015cb',.56,3.8/this.scale)
    oval(c,p.x,p.y,12,color,.56,1.8/this.scale)
    if(route.length>1)label(c,i+1,p.x,p.y-15,color,15)
   }
  }
  for(const a of t.mobs)if(a.rite){
   const {x,y,time}=a.rite
   depth?.anchor(c,x,y)
   const phase=this.reduced.matches?0:now*.004
   halo(c,x,y,32,'#a166ff',.85)
   for(let j=0;j<5;j++){
    const angle=phase+j*Math.PI*.4
    halo(c,x+Math.cos(angle)*15,y+Math.sin(angle)*9,6,'#e1bbff')
   }
   meter(c,x,y+14,36,1-time/ritualTime,'#dca4ff')
  }
  for(const a of t.mobs)if(a.aim&&!a.hidden){
   const {x,y,time}=a.aim
   depth?.anchor(c,x,y)
   label(c,'Feuer · '+time.toFixed(1).replace('.',',')+' s',x,y+46,'#ffdd9b',13)
  }
  const tags=[]
  const drawUnit=({a,kind,x,y})=>{
   depth?.anchor(c,x,y)
   const player=kind===0,enemy=kind===1,marked=same(selected,['heroes','mobs','pets'][kind],a.id)
   const tint=player?heroColor(a):a.champion!=null?'#88ffca':a.boss?'#ffd633':a.hunt?'#7ceccc':a.elite?'#ff8b38':'#ff4141'
   if(a.dead){
    const glow=this.reduced.matches?.88:.84+.16*Math.cos(now*.004)
    fallenGlow(c,x,y-6,glow)
    if(marked)footMark(c,x,y,heroSize,tint,true,this.pitch)
    const remains=this.stains.findLast(s=>s.victim===a.id&&s.fallen?.hero)
    const phase=remains&&deathPhase(remains.fallen.row,now-remains.start)
    if(!phase||(!phase.opacity&&phase.body===null))effect(c,16,17,x,y-8,36)
    label(c,heroName(a)+' · '+Math.ceil(a.dead),x,y+16,tint)
    return
   }
   const size=unitSize(a,kind)
   if(!depth&&marked&&!mode&&(enemy||kind===2))rangeMark(c,x,y,enemy?enemyRadius(a):champions[a.champion]?.radius??petReach,enemy?'amber':'jade')
   const py=y-(enemy&&a.k===4?flightHeight+Math.sin(now*.006+a.id)*3:0)
   const entry=enemy&&this.arrivals.get(a.id)
   if(entry)c.globalAlpha=emerging(now-entry.start)
   unitShadow(c,x,y,size,enemy&&a.k===4)
   const sources=player&&!a.hidden&&this.regeneration.get(a.id)
   if(sources)regenerationLight(c,x,py,size,sources,a.slot,now,this.reduced.matches)
   if(!a.hidden){
    const named=player||a.champion!=null||enemy&&(marked||a.boss||a.rite)
    const clearance=named?(enemy&&!a.rite&&bossName(a)?36:Math.max(20,16/this.scale)):0
    this.poses.set(a.id,{x,y:py,ground:y,size,clearance})
   }
   if(player&&a.level>=21&&!a.dead)halo(c,x,y-6,32,'#ffd350',.55)
   if(player&&a.guard>0&&!a.dead)halo(c,x,y-12,31,'#70ddff',.65)
   if(a.titan!=null&&!a.hidden){
    const tint=titans[a.titan][3],angle=this.reduced.matches?0:now*.002
    halo(c,x,y-12,size,tint,.58)
    for(let i=0;i<6;i++)halo(c,x+Math.cos(angle+i*Math.PI/3)*size*.55,y+Math.sin(angle+i*Math.PI/3)*size*.26,19,tint,.82)
   }
   if(enemy&&!a.hidden){
    if(a.raid===0||a.fury){
     halo(c,x,py-size*.35,size,'#ff2614',.86)
     if(a.raid===0)rangeMark(c,x,y,invaders[0].radius,'rage')
    }
    if(a.raid===1){
     halo(c,x,y-9,size*1.35,'#ff6717',.82)
     for(let j=0;j<9;j++){
      const u=j*2*Math.PI/9+(this.reduced.matches?0:now*.002)
      halo(c,x+Math.cos(u)*28,y+Math.sin(u)*14-7,12,'#ffb62d',.94)
     }
    }
    const aura=commands[a.order]??commands[a.crown]
    if(aura)halo(c,x,py-size*.27,size*.91,aura.color,.62)
    if(a.raised||a.rite)halo(c,x,py-size*.36,size*.86,'#ab64fa',a.rite?.9:.45)
   }
   if((a.boss||a.champion!=null)&&!a.hidden)bossAura(c,x,y,size,now,this.reduced.matches)
   else if(!marked&&a.elite&&!a.hidden)oval(c,x,y,size*.48,tint,.48,2)
   const personal=player&&a.id===hero.id&&globalThis.lcPersonal?.mark
   if((marked||personal)&&!a.hidden)footMark(c,x,y,size,enemy?'#ff5444':player?tint:colors.get(a.owner)??'#ffdb80',marked,this.pitch)
   if(a.guard||a.stun){
    c.save();c.translate(x,py-size*.32)
    const phase=this.reduced.matches?0:now*.002
    for(let i=0;i<3;i++){
     const a0=i*2.094+phase
     c.strokeStyle=a.guard?'#9be5ffc9':'#ffe19f';c.lineWidth=1.6
     c.beginPath();c.ellipse(0,a.guard?0:-size*.44,size*.58,size*(a.guard?.58:.16),0,a0,a0+1.6);c.stroke()
    }
    c.restore()
   }
    if(a.fury||a.raid===0){c.save();c.filter='sepia(1) saturate(6) hue-rotate(320deg)'}
   this.motion.unit(c,art.actors,a,kind,x,py,size,alpha,now,colors.get(a.owner))
    if(a.fury||a.raid===0)c.restore()
   classStatus(c,a,x,py)
   if((player||enemy||a.max)&&!a.hidden){
    meter(c,x,py-size-1,player?28:Math.round(size*.92),a.hp/a.max,a.poison?'#abeb55':a.slow?'#79dbff':player?healthColor(a.hp,a.max):tint,!player&&a.hp<a.max)
    if(a.champion!=null)label(c,champions[a.champion].name,x,py-size-6,tint,15)
    if(player){
     const tag=heroLabel(c,a,heroName(a),tint,this.poses.get(a.id),a.id===hero.id)
     if(tag)tags.push(tag)
    }
    if(enemy&&a.order){
     const u=x+size*.46+5,v=py-size-1
     c.fillStyle='#160d12';c.fillRect(u-4,v-4,9,9)
     c.fillStyle=commands[a.order].color
     c.fillRect(u-3,v-3,7,3)
     if(a.order===8){c.fillRect(u-1,v,3,2);c.fillRect(u-3,v+2,7,2)}
     else if(a.order===4){c.fillRect(u-3,v,2,2);c.fillRect(u+2,v,2,2)}
     else{c.fillRect(u-2,v,5,2);c.fillRect(u-1,v+2,3,2)}
    }
    if(enemy&&a.rite)label(c,'Ritual · '+a.rite.time.toFixed(1).replace('.',',')+' s',x,py-size-8,'#e7c2ff',15)
    else if(enemy&&(marked||a.boss)){
     const leader=bossName(a)
     if(leader)label(c,leader,x,py-size-22,tint,15)
     const name=a.raid!=null?invaders[a.raid].name:a.flock?'Greif':a.titan!=null?titans[a.titan][0]:a.hunt?'Bonusjagd':a.boss?bosses[a.crown]?.[0]??'Boss · '+a.trait:(a.fast?'Schnell · ':'')+(a.silence?'Stille · ':'')+(reinforcements[a.skin]?.name??roles[a.role][0])+(a.elite?' ◆':'')
     label(c,name,x,py-size-6,a.silence?'#93dfff':a.role==='healer'?'#86ffaf':tint,15)
    }
    if(player&&marked){
     const buffs=['power','haste','armor','guard','beat'].filter(k=>a[k]>0)
     for(const [i,key] of buffs.entries()){
      const x0=x+size*.73+i*12,y0=py-size*.6
      const slot=key==='power'||key==='haste'?goodsSymbol(key==='power'?3:2):
       key==='beat'?skillSymbol(7,2):key==='armor'?skillSymbol(3,3):skillSymbol(0,1)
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
   if(kind===1&&distant(p)&&
      !a.boss&&!a.rite&&a.titan==null&&a.raid==null&&!same(selected,'mobs',a.id)&&
      hero.target!==a.id&&this.marker?.target!==a.id&&!this.numbers.stacks.has(a.id)&&
      !hero.orders?.some(o=>o.target===a.id))continue
   units.push({a,kind,x:p.x,y:p.y,depth:p.y+(kind===1&&a.k===4?H:0)})
  }
  units.sort((a,b)=>a.depth-b.depth)
  for(const unit of units)drawUnit(unit)
  lightSpill(c,this)
  if(!this.reduced.matches)for(const s of this.stains){
   const age=now-s.start
   if(age>=0&&age<760&&s.x>=this.left-150&&s.x<=this.left+this.w+150&&s.y>=this.top-150&&s.y<=this.top+this.h+200)debris(c,s,age/760,this)
  }
  const comet=t.bosses?.find(a=>a.raid===1&&a.call<=30)
  if(comet){
   const {x,y}=this.map.end
   depth?.anchor(c,x,y)
   const z=comet.call*7
   halo(c,x+z*.55,y-z,52,'#ff5314',.92)
   oval(c,x+z*.55,y-z,11,'#ffdb77')
   label(c,'Komet · '+Math.ceil(comet.call/10)+' s',x,y-145,'#ffaf70',20)
  }
  for(const shot of this.shots)drawShot(c,shot,shot.school===hero.k?1:shot.origin==='tower'?.45+.2*this.fxBudget:.54+.28*this.fxBudget,this.reduced.matches?0:this.conditions.wind)
  for(const f of this.fx){
   if(f.onGround||now<f.start)continue
   const u=(now-f.start)/f.duration
   const {x,y,r,color,to}=f
   depth?.anchor(c,to?.x??x,to?.y??y)
   const blast=explosive(f)
   if(blast)explosion(c,this,f,now-f.start,emphasis(f,hero,this.fxBudget))
   if(u>=1)continue
   c.save()
   try{
    c.globalAlpha*=emphasis(f,hero,this.fxBudget)
    if(f.type==='contact'){impactView(c,this,f,u);continue}
    if(f.type==='impact'&&(!f.spell||blast))impactView(c,this,f,u)
    if(f.spell)c.globalAlpha*=Math.min(1,u*f.duration/500,(1-u)*f.duration/500)
    if(f.type==='teleport'){
     halo(c,x,y-22,56,color,.85)
     oval(c,x,y,28,color,.62,2)
     for(let j=0;j<16;j++){
      const angle=Math.PI*j/8+u*3
      halo(c,x+Math.cos(angle)*21,y+Math.sin(angle)*9-65*((u+j/16)%1),6,color,.94)
     }
     continue
    }
    const diameter=Math.min(154,72+(r||0)*.58)
    if(blast)explosionLight(c,x,y-(f.height??12),diameter*.82,u,this.reduced.matches)
    if(f.type==='class'){
     strikeView(c,this,f,u,hero)
     continue
    }
    if(f.type==='boneRain'){
     halo(c,x,y,40,color,1-u)
     if(!this.reduced.matches)boneRain(c,this,f,u)
     continue
    }
    if(f.type==='nova'){
     halo(c,x,y-15,100+u*48,'#ff0816',1-u)
     if(!this.reduced.matches){
      c.save()
      burst(c,x,y-15,r,Math.sqrt(u),'#fd1424')
      burst(c,x,y-15,r*.73,u,'#ff907a')
      c.restore()
     }
     continue
    }
    if(f.cloud){
     const width=r?Math.min(r*1.6,180):54
     c.save()
     c.globalAlpha*=.86
     if(r)burst(c,x,y,r,u,color)
     c.drawImage(art['packs/cloud'],0,Math.min(3,Math.floor(u*4))*112,112,112,x-width/2,y-width*.53-u*9,width,width)
     c.restore()
    }else if(to){
     effect(c,10,Math.floor(u*6),to.x,to.y-(f.height??9),28)
    }else if(f.type==='impact'&&!r){
     if(['arrow','bolt','axe','siegeBolt','volley'].includes(f.projectile))continue
     const heal=f.projectile==='heal'
     if(!impactFlash(c,f.projectile,x,y-f.height,u,this.reduced.matches))
      effect(c,blast?8:heal?7:10,Math.floor(u*(blast?16:6)),x,y-f.height,blast?78:48)
    }else{
     if(!f.spell)c.globalAlpha*=1-u
     if(r)burst(c,x,y,r,u,color)
     const spell=f.type==='level'||f.action==='revive'?7:blast?8:15
     if(blast)c.globalAlpha*=.68
     effect(c,spell,Math.floor(u*(spell===8?16:6)),x,y-(f.height??24),diameter)
     if(f.type==='level')label(c,'Aufstieg!',x,y-50*u,color,20)
    }
   }finally{c.restore()}
  }
  const preview=mode?.type==='build'&&this.pointer?buildSite(this.pointer):null
  const allowed=preview&&!blocked(this.map,t,preview,mode.i,hero)
  if(allowed){
   const p=preview
   depth?.anchor(c,p.x,p.y)
   c.globalAlpha=.76;structure(c,art.structures,this.theme,mode.i,p.x,p.y,70,false,false,colors.get(hero.id));c.globalAlpha=1
  }
  if(!depth)this.aim(c,t,mode,hero,origin,route)
  if(depth)c.setTransform(this.scale,0,0,this.scale,-this.left*this.scale,-this.top*this.scale)
  atmosphere(c,this,now)
  let obstacles=this.labelObstacles
  if(preview){
   const {x,y}=depth?depth.project(preview.x,preview.y):{x:(preview.x-this.left)*this.scale,y:(preview.y-this.top)*this.scale}
   const half=Math.ceil(CELL*this.scale/2)+6
   obstacles=[...obstacles,{left:Math.floor(x)-half,top:Math.floor(y)-half,w:2*half,h:2*half}]
  }
  this.labels=drawHeroLabels(c,tags,obstacles,this.labelOffsets)
  this.numbers.draw(c,this,now)
  const tick=this.state.tick
  if(!depth)drawSignals(c,t,tick,false,1,1,this.reduced.matches)
  if(preview){
   // Anchor to the tile, after combat effects. Keep the centre clear for the cursor.
   c.save()
   depth?.anchor(c,preview.x,preview.y)
   c.translate(preview.x-CELL*.34,preview.y+CELL*.34)
   c.scale(1/this.scale,1/this.scale)
   c.fillStyle='#160f0a';c.fillRect(-10,-10,20,20)
   c.strokeStyle='#d2a964';c.lineWidth=1;c.strokeRect(-9.5,-9.5,19,19)
   c.strokeStyle=allowed?'#aeff85':'#ff7162';c.lineWidth=3
   c.beginPath()
   if(allowed){c.moveTo(-6,0);c.lineTo(-2,4);c.lineTo(6,-5)}
   else{c.moveTo(-5,-5);c.lineTo(5,5);c.moveTo(5,-5);c.lineTo(-5,5)}
   c.stroke();c.restore()
  }
  this.drawnSeq=null
  if(this.marker)this.drawOrder(now)
  if(this.box?.active){
   if(this.cursor)this.box.end=this.position(this.cursor)
   this.drawSelection(hero)
  }
  if(t.hp&&this.alerts.has(null))siegeWarning(c,this,end,now,this.reduced.matches)
  const m=this.mini.getContext('2d')
  const sx=this.mini.width/W,sy=this.mini.height/H
  m.drawImage(this.miniBack,0,0)
  if(this.maze){
   m.save();m.scale(sx,sy)
   for(const line of this.maze)path(m,line,1.35/sx,'#ffda80')
   m.restore()
  }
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
