import {drawSymbol,goodsSymbol} from './symbol-catalog.js'
import {skillSymbol,commandSymbols} from './symbols.js'
import {reinforcements,bossName} from './reinforcements.js'
import {illuminate} from './daylight.js'
import {landmark} from './landmarks.js'
import {ruinTile,smoulder} from './ruins.js'
import {Fog} from './fog.js'
import {flightPosition} from './projectiles.js'
import {flightHeight,mobSize,enemyRange,petReach} from './units.js'
import {halo,supportAura,regenerationSources,regenerationLight,fireMark,rangeMark,explosionLight,burst} from './indicators.js'
import {attackCue} from './combat.js'
import {spellCapacity,upgradeSeconds,castleStages,shopRadius,heroColor,range,mapFor,blocked,distance,radius,buildings,castRange,roles,mapTitle} from './rules.js'
import {Motion,towerMotion,missile,impactFlash} from './motion.js'
import {tileLayer} from './tiles.js'
import {courtyardOnly,repairKit,CELL,buildSite,attackRange,inCourtyard,courtyardRadius} from './rules.js'
import {updateAlerts,outline,fortFire,drawSignals,siegeWarning} from './feedback.js'
import {heroSize,unitSize,same,boxHitsHero,portalPosition,healthColor} from './selection.js'
import {gate,overview,portalsClosed} from './overview.js'
import {art,biome,stronghold,structure,effect} from './art.js'
import {castShadow} from './shadows.js'
import {bossAura} from './aura.js'
export {ready} from './art.js'
import {clouds,weather} from './weather.js'
import {splatter,debris} from './gore.js'
import {arrival,drawMist,emerging,mistDuration} from './spawn.js'
const make=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a}
export function orderRoute(hero,t){
 const list=[hero,...(hero.orders??[])]
 const result=[]
 for(const o of list){
  if(o.site)result.push(o.site)
  else if(o.follow!=null){
   const ally=t.heroes.find(a=>a.id===o.follow&&!a.dead)
   if(ally)result.push({x:ally.x,y:ally.y})
  }else if(o.target){
   const a=t.mobs.find(m=>m.id===o.target)
   if(a)result.push({x:a.x,y:a.y,attack:true})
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
 const tiles=tileLayer(map,land),theme=biome(land)
 return (c,{left=0,top=0,w=W,h=H}={},groundEffects,overviewOnly=false,level=1,sites=[],closed=false,castleTint,time=0,destroyed=false)=>{
  const visible=(x,y,r)=>x+r>=left&&x-r<=left+w&&y+r>=top&&y-r<=top+h
  c.save()
  c.beginPath();c.rect(0,0,W,H);c.clip()
  tiles.draw(c,left,top,w,h,sites)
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
   gate(c,x,y,116,theme,closed)
  }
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
// A nine-pixel escutcheon. Cache the shaded enamel once per player colour.
const shields=new Map()
function rankShields(c,x,y,level,tint,scale){
 if(!shields.has(tint)){
  const tile=document.createElement('canvas')
  tile.width=9;tile.height=10
  const g=tile.getContext('2d')
  const palette={'#':'#160f13','+':'#ffeba0','o':'#d99a37','-':'#894221','*':'#ffffff88','s':'#210f255e'}
  const rows=['#########','#+ooooo+#','#+*****o#','#+*cccs-#','#o*ccss-#','#occcss-#',' #ocss-# ',' #+os--# ','  #+o-#  ','   ###   ']
  rows.forEach((row,j)=>[...row].forEach((p,i)=>{
   if(p===' ')return
   g.fillStyle=tint;g.fillRect(i,j,1,1)
   if(palette[p]){g.fillStyle=palette[p];g.fillRect(i,j,1,1)}
  }))
  shields.set(tint,tile)
 }
 const tile=shields.get(tint),pixel=Math.max(1,Math.round(scale))/scale
 const step=10*pixel
 for(let i=0;i<level;i++)c.drawImage(tile,x+(i-(level-1)/2)*step-4.5*pixel,y,9*pixel,10*pixel)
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
  this.theme=biome(config.land);this.motion=new Motion()
  this.alerts=new Map()
  this.poses=new Map()
  this.arrivals=new Map()
  this.regeneration=new Map()
  this.reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const tall=this.map.H>this.map.W*2
  mini.height=tall?324:144;mini.width=Math.round(mini.height*this.map.W/this.map.H)
  mini.parentElement?.classList.toggle('tall',tall)
  if(mini.parentElement)mini.parentElement.style.aspectRatio=this.map.W+' / '+this.map.H
  mini.style.aspectRatio=this.map.W+' / '+this.map.H
  mini.style.setProperty('--map-ratio',this.map.W/this.map.H)
  this.miniBack=make(mini.width,mini.height);preview(this.miniBack,config,this.map)
  this.center(this.map.end);this.zoom=1;this.fx=[];this.stains=[];this.keys=new Set()
 }
 center(p){this.x=p.x;this.y=p.y}
 drawSelection(hero){
  const c=this.ctx,{origin,end}=this.box
  const x=Math.min(origin.x,end.x),y=Math.min(origin.y,end.y)
  const w=Math.abs(end.x-origin.x),h=Math.abs(end.y-origin.y)
  c.save()
  c.fillStyle='#73ff7225'
  c.fillRect(x,y,w,h)
  c.strokeStyle='#10220fc9';c.lineWidth=3.5/this.scale
  c.strokeRect(x,y,w,h)
  c.strokeStyle='#9bff6c';c.lineWidth=1.5/this.scale
  c.strokeRect(x,y,w,h)
  if(boxHitsHero(hero,this.poses,this.box)){
   const p=this.poses.get(hero.id)??hero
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
 camera(){
  const {W,H}=this.map
  const {canvas}=this,w=canvas.clientWidth,h=canvas.clientHeight
  if(canvas.width!==w)canvas.width=w
  if(canvas.height!==h)canvas.height=h
  this.scale=Math.max(w/W,h/H,.78)*this.zoom
  this.w=w/this.scale;this.h=h/this.scale
  this.x=Math.max(this.w/2,Math.min(W-this.w/2,this.x))
  this.y=Math.max(this.h/2,Math.min(H-this.h/2,this.y))
  this.left=this.x-this.w/2;this.top=this.y-this.h/2
 }
 position(e){
  const box=this.canvas.getBoundingClientRect()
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
  updateAlerts(this.alerts,before,t,state.tick)
  // Store the location at the instant of the event, never a live unit reference.
  if(before){
   const attacked=t.heroes.find(h=>this.alerts.get(h.id)===state.tick+16)
   const ping=t.signals?.findLast(p=>p.tick>=this.state.tick&&!before.signals?.some(q=>q.slot===p.slot&&q.tick===p.tick))
   const where=ping??(t.hp<before.hp?this.map.end:attacked)
   if(where)this.eventPoint={x:where.x,y:where.y}
  }
  if(t.vision)(this.fog??=new Fog()).update(t.vision)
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
    this.fx.push({...f,cloud,start:this.time+(cue?.delay??0),duration})
   }
  }
 }
 grid(c,t,mode,hero){
  const build=mode?.type==='build'
  const firstX=Math.floor(this.left/CELL),firstY=Math.floor(this.top/CELL)
  const xEnd=Math.ceil((this.left+this.w)/CELL),yEnd=Math.ceil((this.top+this.h)/CELL)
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
 drawStains(c,now){
  while(this.stains.length&&now-this.stains[0].start>=15000)this.stains.shift()
  c.save()
  for(const s of this.stains){
   const age=Math.max(0,now-s.start)
   if(s.x<this.left-90*s.r||s.x>this.left+this.w+90*s.r||s.y<this.top-65*s.r||s.y>this.top+this.h+(age<590?140:65)*s.r)continue
   c.globalAlpha=Math.min(1,(15000-age)/5000)
   splatter(c,s,age)
   debris(c,s,this.reduced.matches?1:age/590)
  }
  c.restore()
 }
 draw(hero,mode,selected,now,pan){
  if(!this.state)return
  const t=this.state.team,c=this.ctx
  const dt=Math.min(.06,(now-(this.last||now))/1000);this.last=now
  if(pan&&this.scale){
   this.x+=pan.x*dt/this.scale
   this.y+=pan.y*dt/this.scale
  }
  this.x+=((+this.keys.has('ArrowRight'))-this.keys.has('ArrowLeft'))*dt*630
  this.y+=((+this.keys.has('ArrowDown'))-this.keys.has('ArrowUp'))*dt*630
  this.camera()
  if(this.cursor&&mode)this.pointer=this.position(this.cursor)
  c.imageSmoothingEnabled=false
  c.setTransform(this.scale,0,0,this.scale,-this.left*this.scale,-this.top*this.scale)
  const {W,H}=this.map
  const colors=new Map(t.heroes.map(h=>[h.id,heroColor(h)]))
  this.terrain(c,this,()=>{
   this.drawStains(c,now)
   if(!this.reduced.matches)clouds(c,this,now)
   illuminate(c,this.state.tick)
   if(mode?.type!=='build')this.grid(c,t,mode,hero)
  },false,t.castle,t.buildings,this.closed,t.heroes.length===1?colors.get(t.heroes[0].id):null,this.reduced.matches?0:now,!t.hp)

  if(mode?.type==='build')this.grid(c,t,mode,hero)
  for(const [id,p] of this.arrivals){
   const age=now-p.start
   if(age>=mistDuration||this.reduced.matches)this.arrivals.delete(id)
   else drawMist(c,p,age,id)
  }
  this.fog?.draw(c,W,H)
  this.poses.clear()
  const {end}=this.map
  if(this.map.shrine&&selected?.kind==='shrine'){
   const {x,y,radius}=this.map.shrine
   rangeMark(c,x,y,radius,'jade')
   outline(c,x,y-17,82,86,'#75ff60',this.scale)
  }
  if(t.hp&&mode?.type==='build'&&courtyardOnly(mode.i))rangeMark(c,end.x,end.y,courtyardRadius,'gold')
  if(!t.hp)smoulder(c,end,this.reduced.matches?0:now)
  else fortFire(c,end,t.hp,this.config.base,this.reduced.matches?0:now)
  if(selected?.kind==='castle'||mode?.type==='build')outline(c,end.x,end.y-40,170,158,selected?.kind==='castle'?'#75ff60':'#f1e2b3',this.scale)
  if(selected?.kind==='portal'){
   const p=portalPosition(this.map,this.map.paths[selected.id][0])
   outline(c,p.x,p.y,102,108,'#ff553f',this.scale)
  }
  if(t.hp)meter(c,end.x,end.y+47,125,t.hp/this.config.base,healthColor(t.hp,this.config.base))
  if(t.hp&&t.expansion){
   const progress=1-t.expansion*this.config.speed/(100*castleStages[t.castle].seconds)
   meter(c,end.x,end.y-127,124,progress,'#ffc450')
   label(c,'Ausbau · '+Math.ceil(t.expansion)+' s',end.x,end.y-136,'#ffdf76')
  }
  for(const b of t.buildings){
   const {x,y}=b,r=range(b,t)
   supportAura(c,b,now,this.reduced.matches)
   if(b.boost)oval(c,x,y,40,'#ffb84c',.55,4)
   if(mode?.type==='build'&&b.owner===hero.id)outline(c,x,y,CELL,CELL,'#f1e2b3',this.scale)
   if(same(selected,'buildings',b.id)){
    outline(c,x,y-19,66,72,b.owner===hero.id?'#75ff60':'#ffdd45',this.scale)
    if(b.k===15)rangeMark(c,x,y,shopRadius,'jade')
    if(r)rangeMark(c,x,y,r,b.k===9?'jade':b.k===12?'mana':'gold')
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
   if(b.k===16&&!b.time)meter(c,x,y-60,54,b.mana/spellCapacity,'#75bfff')
   if(b.time||b.study)label(c,Math.ceil(b.time||b.study.time)+' s',x,y+24,tint)
   else if(b.k<13)rankShields(c,x,y+14,b.level,tint,this.scale)
   else label(c,buildings[b.k][0],x,y+24,tint)
  }
  // Only reservations are translucent. They cannot fire or be selected.
  for(const owner of t.heroes){
   if(owner===hero||!owner.buildQueue.length)continue
   const tint=heroColor(owner)
   c.save()
   for(const [i,plan] of owner.buildQueue.entries()){
    const {x,y,k}=plan
    oval(c,x,y,32,tint,.6,3)
    c.globalAlpha=.55;structure(c,art.structures,this.theme,k,x,y,65,false,false,tint);c.globalAlpha=1
    label(c,'⚒ '+(i+1),x,y+6,tint,16)
   }
   c.restore()
  }
  for(const drop of t.drops??[]){
   const {x,y,item}=drop
   const pulse=this.reduced.matches?0:Math.sin(now*.004)
   const ink=item===7?'#ff3e32':'#ffc255'
   halo(c,x,y,32+pulse*3,ink,.68)
   c.save();c.translate(x,y-6+pulse*2)
   c.fillStyle='#160c05';c.fillRect(-18,-15,36,30)
   c.fillStyle=ink;c.fillRect(-17,-14,34,28)
   c.imageSmoothingEnabled=true
   drawSymbol(c,art,item===repairKit?commandSymbols.build:goodsSymbol(item),-16,-13,32,26)
   c.restore()
  }
  const route=orderRoute(hero,t)
  if(same(selected,'heroes',hero.id)&&route.length){
   c.save()
   c.setLineDash([6,6])
   path(c,[hero,...route],2,heroColor(hero))
   c.restore()
  }
  for(const [i,p] of route.entries()){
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
   fireMark(c,x,y,time,now,this.reduced.matches)
   label(c,'Feuer · '+time.toFixed(1).replace('.',',')+' s',x,y+11,'#ffdd9b')
  }
  const alpha=Math.max(0,Math.min(1,(now-this.time)/100))
  const drawUnit=(a,kind)=>{
   const old=this.prev.get(a.id)||a,dx=a.x-old.x,dy=a.y-old.y
   const x=old.x+dx*alpha,y=old.y+dy*alpha
   const player=kind===0,enemy=kind===1,marked=same(selected,['heroes','mobs','pets'][kind],a.id)
   const tint=player?heroColor(a):a.boss?'#ffd633':a.hunt?'#7ceccc':a.elite?'#ff8b38':'#ff4141'
   if(a.dead){
    if(marked)outline(c,x,y-8,heroSize,heroSize,'#ffdd45',this.scale)
    if(!this.stains.some(s=>s.victim===a.id&&now-s.start<14000))effect(c,16,17,x,y-8,36)
    label(c,heroName(a)+' · '+Math.ceil(a.dead),x,y+16,tint)
    return
   }
   const size=unitSize(a,kind)
   if(marked&&!mode&&(enemy||kind===2))rangeMark(c,x,y,enemy?enemyRange(a):petReach,enemy?'amber':'jade')
   const py=y-(enemy&&a.k===4?flightHeight+Math.sin(now*.006+a.id)*3:0)
   const entry=enemy&&this.arrivals.get(a.id)
   if(entry)c.globalAlpha=emerging(now-entry.start)
   oval(c,x,y,size*.48,'#150c189e')
   const sources=player&&!a.hidden&&this.regeneration.get(a.id)
   if(sources)regenerationLight(c,x,py,size,sources,a.slot,now,this.reduced.matches)
   if(!a.hidden)this.poses.set(a.id,{x,y:py,size})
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
     const name=a.hunt?'Bonusjagd':a.boss?'Boss · '+a.trait:(a.silence?'Stille · ':'')+(reinforcements[a.skin]?.name??roles[a.role][0])+(a.elite?' ◆':'')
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
   const old=this.prev.get(a.id)??a
   units.push({a,kind,depth:old.y+(a.y-old.y)*alpha+(kind===1&&a.k===4?H:0)})
  }
  units.sort((a,b)=>a.depth-b.depth)
  for(const {a,kind} of units)drawUnit(a,kind)
  for(const shot of t.missiles??[]){
   const p=flightPosition(shot,alpha)
   if(p)missile(c,p,shot.projectile)
  }
  this.fx=this.fx.filter(f=>now-f.start<f.duration)
  for(const f of this.fx){
   if(now<f.start)continue
   const u=(now-f.start)/f.duration
   const {x,y,r,color,to}=f
   const explosive=['shell','rocket','meteor','fire'].includes(f.projectile)||f.action==='blast'||f.action==='breach'
   const diameter=Math.min(154,72+r*.58)
   if(explosive)explosionLight(c,x,y-(f.height??12),diameter,u,this.reduced.matches)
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
     effect(c,explosive?8:heal?7:10,Math.floor(u*(explosive?16:6)),x,y-f.height,explosive?78:48)
   }else{
    c.globalAlpha=1-u
    if(r)burst(c,x,y,r,u,color)
    const spell=f.type==='level'||f.action==='revive'?7:explosive?8:15
    effect(c,spell,Math.floor(u*(spell===8?16:6)),x,y-(f.height??24),diameter)
    if(f.type==='level')label(c,'Aufstieg!',x,y-50*u,color,20)
    c.globalAlpha=1
   }
  }
  if(mode&&this.pointer){
   const p=mode.type==='build'?buildSite(this.pointer):this.pointer
   if(mode.type==='build'){
    const ok=!blocked(this.map,t,p,mode.i,hero)
    if(ok){
     c.setLineDash([7,7])
     path(c,[route.at(-1)??hero,p],2,'#fffac7b0')
     c.setLineDash([])
    }
    c.strokeStyle=ok?'#dbff86':'#ff4444';c.lineWidth=4
    c.strokeRect(p.x-CELL/2,p.y-CELL/2,CELL,CELL)
    if(buildings[mode.i][3])rangeMark(c,p.x,p.y,range({k:mode.i,level:1,owner:hero.id},t),ok?'jade':'amber')
    c.globalAlpha=.76;structure(c,art.structures,this.theme,mode.i,p.x,p.y,70,false,false,colors.get(hero.id));c.globalAlpha=1
   }else if(mode.type==='cast'){
    rangeMark(c,hero.x,hero.y,castRange(hero),'gold')
    rangeMark(c,p.x,p.y,radius(hero.k,mode.i),distance(hero,p)<=castRange(hero)?'ice':'amber')
   }else if(mode.type==='attack'){
    rangeMark(c,hero.x,hero.y,attackRange(hero,t),'gold')
   }
  }
  if(!this.reduced.matches)weather(c,this,now)
  const tick=this.state.tick
  drawSignals(c,t,tick,false,1,1,this.reduced.matches)
  if(this.marker)this.drawOrder(now)
  if(this.box?.active){
   if(this.cursor)this.box.end=this.position(this.cursor)
   this.drawSelection(hero)
  }
  if(t.hp&&this.alerts.has(null))siegeWarning(c,this,end,now,this.reduced.matches)
  const m=this.mini.getContext('2d')
  const sx=this.mini.width/W,sy=this.mini.height/H
  m.drawImage(this.miniBack,0,0)
  if(this.fog)m.drawImage(this.fog.canvas,0,0,W/4,H/4,0,0,this.mini.width,this.mini.height)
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
  m.strokeStyle='white';m.strokeRect(this.left*sx,this.top*sy,this.w*sx,this.h*sy)
 }
}
