import {heroColor,range,mapFor,blocked,distance,radius,buildings,onRoad,crossroad,castRange,roles,settings} from './rules.js'
import {Motion,towerMotion} from './motion.js'
import {tileLayer} from './tiles.js'
import {CELL,buildSite} from './rules.js'
import {same} from './selection.js'
import {gate,overview} from './overview.js'
import {clouds,weather} from './weather.js'
import {bone,splatter,debris} from './gore.js'
const palettes=[
 ['#508637','#8eb547','#305b2e','#d1d96c','#654528','#c49355','#e7c480',''],
 ['#a7c7d7','#d6e5ec','#7fa1b8','#f4faff','#546068','#8f9dad','#e1e7e6','saturate(.4) brightness(1.3) hue-rotate(95deg)'],
 ['#414858','#5a556c','#303244','#90799b','#2d2130','#877469','#b8a087','hue-rotate(185deg) saturate(.5) brightness(.65)'],
 ['#483336','#634037','#2c2230','#ff6727','#251c24','#87543c','#d99159','sepia(.7) saturate(3) brightness(.67)'],
 ['#cf9b56','#e5b967','#ad743d','#ffdc99','#6e422b','#ac7042','#e3b57b','sepia(.9) saturate(2)'],
 ['#772f37','#954039','#4e1f31','#e74731','#30192a','#8a6458','#ddaf7d','sepia(1) hue-rotate(300deg) saturate(3) brightness(.7)']
]
const units=new Image(),towers=new Image(),animation=new Image()
units.src='units.webp';towers.src='towers.webp';animation.src='motion.webp'
export const ready=Promise.all([units.decode(),towers.decode(),animation.decode()])
const make=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a}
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
function sprite(c,img,k,x,y,w,flip=false){
 c.save();c.translate(Math.round(x),Math.round(y));if(flip)c.scale(-1,1)
 const cols=4
 c.drawImage(img,k%cols*128+2,Math.floor(k/cols)*128+2,124,124,-w/2,-w*.82,w,w)
 c.restore()
}

function fort(c,end){
 const {x,y}=end
 oval(c,x,y,95,'#1b140c66')
 oval(c,x,y,86,'#605141')
 oval(c,x,y,81,'#968574')
 for(let j=0;j<20;j++){
  const a=j*Math.PI/10
  c.fillStyle=j%2?'#b8a991':'#c6af8a';c.fillRect(x+Math.sin(a)*74-7,y+Math.cos(a)*37-3,13,7)
 }
 sprite(c,units,12,x,y+12,174)
}
function terrain(map,land){
 const {W,H}=map
 const tiles=tileLayer(map,land,palettes[land])
 let seed=438
 const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
 const [,,dark,,border,,light,filter]=palettes[land]
 const props=[],arrows=[]
 for(let i=0;i<80;i++){
  const p={x:rnd()*W,y:rnd()*H,w:10+rnd()*40}
  if(!onRoad(map,p)&&!crossroad(map,p))props.push(p)
 }
 if(map.link){
  const [a,b]=map.link
  for(let y=a.y+100;y<b.y-50;y+=100)arrows.push({x:a.x,y,angle:y<(a.y+b.y)/2?-Math.PI/2:Math.PI/2})
 }
 for(const route of map.roads??[]){
  let step=154
  for(let i=1;i<route.length;i++){
   const a=route[i-1],b=route[i],len=distance(a,b)
   while(step<len){
    arrows.push({x:a.x+(b.x-a.x)*step/len,y:a.y+(b.y-a.y)*step/len,angle:Math.atan2(b.y-a.y,b.x-a.x)})
    step+=245
   }
   step-=len
  }
 }
 const decor=[]
 for(let i=0;i<165;i++){
  const x=rnd()*W,y=rnd()*H,edge=Math.min(x,y,W-x,H-y)<90
  if(!edge&&rnd()<.63)continue
  for(let j=0;j<(edge?16:6);j++){
   const p={x:x+(rnd()-.5)*140,y:y+(rnd()-.5)*105}
   if(onRoad(map,p,88)||crossroad(map,p)||distance(map.end,p)<195||tiles.wet(p.x,p.y))continue
   const rock=rnd()<(land>=3?.78:.19)
   decor.push({...p,k:rock?15:land===0&&rnd()<.75?13:14,w:(edge?70:35)+rnd()*39})
  }
 }
 decor.sort((a,b)=>a.y-b.y)
 const trees=make(units.width,units.height),tc=trees.getContext('2d')
 tc.filter=filter||'none';tc.drawImage(units,0,0)
 return (c,{left=0,top=0,w=W,h=H}={},groundEffects,overviewOnly=false)=>{
  const visible=(x,y,r)=>x+r>=left&&x-r<=left+w&&y+r>=top&&y-r<=top+h
  c.save()
  c.beginPath();c.rect(0,0,W,H);c.clip()
  tiles.draw(c,left,top,w,h)
  groundEffects?.()
  for(const {x,y,w} of props){
   if(!visible(x,y,52))continue
   if(land===1)oval(c,x,y,w,'#ffffff6b')
   if(land===2||land===4){
    const size=land===2?16:27
    oval(c,x,y,size,'#180f2255')
    c.fillStyle=border;c.fillRect(x-size/2-2,y-size*1.6,size+4,size*1.6)
    c.fillStyle=land===2?'#7d7483':'#e5bf7d';c.fillRect(x-size/2,y-size*1.6,size-3,size*1.5)
    if(land===2){
     c.fillStyle=dark;c.fillRect(x-2,y-22,3,14);c.fillRect(x-6,y-18,11,3)
    }else{
     c.fillStyle=light;c.fillRect(x-17,y-size*1.6,34,7);c.fillRect(x-17,y-5,34,7)
    }
   }else if(land===5)bone(c,x,y,.5)
  }
  if(!overviewOnly)for(const {x,y,angle} of arrows){
   if(!visible(x,y,24))continue
   c.save();c.translate(x,y);c.rotate(angle)
   for(const [width,col] of [[10,'#352012b0'],[5,'#ffed9a']])path(c,[{x:-7,y:-12},{x:7,y:0},{x:-7,y:12}],width,col)
   c.restore()
  }
  for(const {x,y,k,w:size} of decor){
   if(!visible(x,y,size))continue
   oval(c,x,y,size*.55,'#17101c72');sprite(c,trees,k,x,y,size)
  }
  if(overviewOnly){c.restore();return}
  for(const line of map.paths){
   const {x,y}=line[0]
   if(!visible(x,y,65))continue
   oval(c,x,y+34,56,'#15132688')
   gate(c,x,y,98)
  }
  if(visible(map.end.x,map.end.y,175))fort(c,map.end)
  c.restore()
 }
}
let cached
function background(config){
 const key=config.layout+'-'+config.land
 if(cached?.key!==key)cached={key,draw:terrain(mapFor(config.layout),config.land)}
 return cached.draw
}
export function preview(canvas,config){
 const map=mapFor(config.layout)
 canvas.toggleAttribute('data-route',!!map.roads)
 overview(canvas,map,background(config),units,settings.layout[1][config.layout])
}
function label(c,text,x,y,tint='#fff5cf',font=15){
 c.font='bold '+font+'px Segoe UI';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#120e12'
 c.strokeText(text,x,y);c.fillStyle=tint;c.fillText(text,x,y)
}
function meter(c,x,y,w,f,color){
 c.fillStyle='#140d10';c.fillRect(x-w/2-2,y-2,w+4,9)
 c.fillStyle=color;c.fillRect(x-w/2,y,w*Math.max(0,f),5)
}
export class Field{
 constructor(canvas,mini,config){
  this.canvas=canvas;this.mini=mini;this.ctx=canvas.getContext('2d');this.config=config
  this.map=mapFor(config.layout);this.terrain=background(config)
  this.motion=new Motion()
  this.poses=new Map()
  this.reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const tall=this.map.H>this.map.W*2
  mini.height=tall?324:144;mini.width=Math.round(mini.height*this.map.W/this.map.H)
  mini.parentElement?.classList.toggle('tall',tall)
  if(mini.parentElement)mini.parentElement.style.aspectRatio=this.map.W+' / '+this.map.H
  mini.style.aspectRatio=this.map.W+' / '+this.map.H
  this.miniBack=make(mini.width,mini.height);preview(this.miniBack,config)
  this.center(this.map.end);this.zoom=1;this.fx=[];this.stains=[];this.keys=new Set()
 }
 center(p){this.x=p.x;this.y=p.y}
 markOrder(type,data){
  this.marker={target:type==='attack'?data.i:null,point:data,attack:type==='attack'||data.attack,start:performance.now()}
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
  this.prev=new Map()
  if(this.state)for(const group of ['heroes','pets','mobs'])for(const a of this.state.team[group])this.prev.set(a.id,a)
  this.state=state;this.time=performance.now()
  this.motion.update(t,this.prev,this.time)
  for(const f of t.fx){
   if(f.type==='blood'){
    this.stains.push({...f,start:this.time})
    if(this.stains.length>145)this.stains.shift()
   }else this.fx.push({...f,start:this.time})
  }
 }
 grid(c,t,mode){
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
   const key=row*256+col
   if(!this.cells.has(key))this.cells.set(key,!!blocked(this.map,t,{x:x+CELL/2,y:y+CELL/2},mode.i))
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
   if(age<590)debris(c,s,age/590)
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
  this.terrain(c,this,()=>{
   this.drawStains(c,now)
   if(!this.reduced.matches)clouds(c,this,now)
   if(mode?.type!=='build')this.grid(c,t,mode)
  })
  if(mode?.type==='build')this.grid(c,t,mode)
  this.poses.clear()
  const {end}=this.map
  if(selected?.kind==='castle')oval(c,end.x,end.y,102,'#adff66',.55,4)
  if(selected?.kind==='portal'){
   const p=this.map.paths[selected.id][0]
   oval(c,p.x,p.y,67,'#ffc251',1,4)
  }
  meter(c,end.x,end.y+47,125,t.hp/this.config.base,'#7ae647')
  for(const b of t.buildings){
   const {x,y}=b,r=range(b,t)
   if(b.boost)oval(c,x,y,40,'#ffb84c',.55,4)
   if(same(selected,'buildings',b.id)){
    oval(c,x,y,40,'#adff66',.55,4)
    if(r)oval(c,x,y,r,'#ffe899bb',1,2)
   }
   oval(c,x,y,33,'#130d1480')
   const size=67+b.level*2
   if(b.time){
    const progress=1-b.time*this.config.speed/(b.level>1?200:b.k>=13?500:300)
    c.fillStyle='#55351c'
    for(let i=-1;i<=1;i++)c.fillRect(x+27*i-3,y-48,6,58)
    for(let i=0;i<3;i++)c.fillRect(x-33,y-39+i*20,66,5)
    c.save();c.beginPath();c.rect(x-size/2,y+size*(.18-progress),size,size);c.clip()
    sprite(c,towers,b.k,x,y,size);c.restore()
    meter(c,x,y-60,54,progress,'#ffc450')
   }else towerMotion(c,towers,b,size,this.motion.tracks.get(b.id),now)
   const owner=t.heroes.find(h=>h.id===b.owner)
   label(c,b.time||b.study?Math.ceil(b.time||b.study.time)+' s':b.k<13?'◆'.repeat(b.level):buildings[b.k][0],x,y+21,heroColor(owner),12)
  }
  // Only reservations are translucent. They cannot fire or be selected.
  for(const owner of t.heroes){
   if(!owner.buildQueue.length)continue
   const tint=heroColor(owner)
   c.save()
   if(owner===hero){
    c.setLineDash([9,8])
    path(c,[owner,...owner.buildQueue],2,tint)
    c.setLineDash([])
   }
   for(const [i,plan] of owner.buildQueue.entries()){
    const {x,y,k}=plan
    oval(c,x,y,32,tint,.6,3)
    c.globalAlpha=.55;sprite(c,towers,k,x,y,65);c.globalAlpha=1
    label(c,'⚒ '+(i+1),x,y+6,tint,16)
   }
   c.restore()
  }
  if(same(selected,'heroes',hero.id)){
   for(const order of hero.waypoints)oval(c,order.goal.x,order.goal.y,10,'#effe96',.6,2)
  }
  for(const a of t.mobs)if(a.aim){
   const {x,y,time}=a.aim
   oval(c,x,y,105,'#ff36183d',1);oval(c,x,y,105,'#ff9b62',1,3)
   oval(c,x,y,105*time/1.6,'#ff3826',1,5)
   label(c,'Feuer · '+time.toFixed(1),x,y,'#ffdd9b')
  }
  const alpha=Math.max(0,Math.min(1,(now-this.time)/100))
  const drawUnit=(a,kind)=>{
   const old=this.prev.get(a.id)||a,dx=a.x-old.x,dy=a.y-old.y
   const x=old.x+dx*alpha,y=old.y+dy*alpha
   const player=kind===0,enemy=kind===1,marked=same(selected,['heroes','mobs','pets'][kind],a.id)
   const tint=player?heroColor(a):a.boss?'#ffd633':a.elite?'#ff8b38':'#ff4141'
   if(a.dead){
    if(marked)oval(c,x,y,30,'#adff66',.5,4)
    label(c,'✝',x,y,'#ffe5c0',35);label(c,a.name+' · '+Math.ceil(a.dead),x,y+16,tint)
    return
   }
   const size=player?68:a.boss?98:a.elite?57:46
   const py=y-(enemy&&a.k===4?15+Math.sin(now*.006+a.id)*6:0)
   oval(c,x,y,size*.48,'#150c189e')
   if(!a.hidden)this.poses.set(a.id,{x,y:py,size})
   if(player||a.boss||a.elite)oval(c,x,y,size*.48,tint,.48,2)
   if(marked)oval(c,x,py,size*.56,enemy?'#ff6249':'#adff66',.5,4)
   if(a.guard||a.stun)oval(c,x,py-15,size*.63,'#9bfbffab',1,3)
   c.globalAlpha=a.hidden?.25:1
   this.motion.unit(c,animation,a,kind,x,py,size,alpha,now)
   c.globalAlpha=1
   if((player||enemy)&&!a.hidden){
    meter(c,x,py-size*.85,size*.8,a.hp/a.max,a.poison?'#abeb55':a.slow?'#79dbff':player?'#72ed59':tint)
    if(player)label(c,a.name+' · '+a.level,x,py-size*.85-6,tint)
    if(enemy&&(a.elite||a.boss||['healer','mage','summoner','archer'].includes(a.role))){
     const name=a.boss?'Boss · '+a.trait:(a.silence?'Stille · ':'')+roles[a.role][0]+(a.elite?' ◆':'')
     label(c,name,x,py-size*.85-6,a.silence?'#93dfff':a.role==='healer'?'#86ffaf':tint,12)
    }
   }
  }
  t.pets.forEach(a=>drawUnit(a,2));t.mobs.forEach(a=>drawUnit(a,1));t.heroes.forEach(a=>drawUnit(a,0))
  this.fx=this.fx.filter(f=>now-f.start<(f.type==='shot'?190:590))
  for(const f of this.fx){
   const u=Math.max(0,now-f.start)/(f.type==='shot'?190:590)
   const {x,y,r,color,to}=f
   if(to){
    const tower=this.motion.tracks.get(f.actor)?.tower
    const arc=tower&&f.r===8?4*u*(1-u)*40:0
    const p={x:x+(to.x-x)*u,y:y-25+(to.y-y)*u-(tower?15*(1-u):0)-arc}
    path(c,[{x:p.x-(to.x-x)*.14,y:p.y-(to.y-y)*.14},p],r,color);oval(c,p.x,p.y,r,'#fff8e9',1)
   }else{
    c.globalAlpha=1-u;oval(c,x,y,r*u,color,.85,6)
    for(let i=0;i<16;i++){
     const a=i*Math.PI/8+u,d=r*u
     c.fillStyle=i%2?color:'#fff6d8'
     c.fillRect(x+Math.cos(a)*d-3,y+Math.sin(a)*d*.85-40*u,6,12)
    }
    if(f.type==='level')label(c,'Aufstieg!',x,y-50*u,color,20)
    c.globalAlpha=1
   }
  }
  if(mode&&this.pointer){
   const p=mode.type==='build'?buildSite(this.pointer):this.pointer
   if(mode.type==='build'){
    const ok=!blocked(this.map,t,p,mode.i)
    if(ok){
     c.setLineDash([7,7])
     path(c,[hero.buildQueue.at(-1)??hero,p],2,'#fffac7b0')
     c.setLineDash([])
    }
    c.strokeStyle=ok?'#dbff86':'#ff4444';c.lineWidth=4
    c.strokeRect(p.x-CELL/2,p.y-CELL/2,CELL,CELL)
    if(buildings[mode.i][3])oval(c,p.x,p.y,buildings[mode.i][3],c.strokeStyle,1,2)
    c.globalAlpha=.76;sprite(c,towers,mode.i,p.x,p.y,70);c.globalAlpha=1
   }else if(mode.type==='cast'){
    oval(c,hero.x,hero.y,castRange(hero),'#fffac798',1,2)
    oval(c,p.x,p.y,radius(hero.k,mode.i),distance(hero,p)<=castRange(hero)?'#9aeaff':'#ff4444',1,3)
   }
  }
  if(!this.reduced.matches)weather(c,this,now)
  if(this.marker)this.drawOrder(now)
  const m=this.mini.getContext('2d')
  const sx=this.mini.width/W,sy=this.mini.height/H
  m.drawImage(this.miniBack,0,0)
  for(const owner of t.heroes)for(const plan of owner.buildQueue){
   m.strokeStyle=heroColor(owner);m.lineWidth=1
   m.strokeRect(plan.x*sx-2,plan.y*sy-2,4,4)
  }
  for(const a of [...t.buildings,...t.mobs,...t.heroes]){
   if(a.hidden)continue
   const r=a===hero?4:a.slot!==undefined?3:2
   m.fillStyle=a.slot!==undefined?heroColor(a):a.owner?'#99ecff':'#fa3024'
   m.fillRect(a.x*sx-r,a.y*sy-r,r*2,r*2)
  }
  m.strokeStyle='white';m.strokeRect(this.left*sx,this.top*sy,this.w*sx,this.h*sy)
 }
}
