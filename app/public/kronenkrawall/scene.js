import {C,MID,SIZE,tileSize,health,sites,towers,power,flightTime,releaseDelay} from './rules.js'
import {firePool} from './balance-data.js'
import {reach,minimum,weapon,entrances,strip,at,vacant,center,footprint,width,planMove} from './defense.js'
import {grass,island,ocean,landmark,worldScale,troopBody} from './art.js'
import {actor,building,fieldArt,flag,burning,combat,facing,prepareBattle,shellBall} from './motion.js'
import {profile} from './champions.js'
import {championArt,prepareChampion,heroLift,heroBody} from './champion-art.js'
const fighters=s=>s.guards?.length?s.groups.concat(s.guards):s.groups
import {spellColors,spellStats} from './magic.js'
import {fps,motion} from './practice-data.js'
import {available,rival,position,mapChoices} from './raids.js'
const badges=['goblin-open','goblin-active','goblin-locked'].map(name=>{
 const img=new Image()
 img.src=new URL('./ui/'+name+'.png',import.meta.url).href
 return img
})
const pointer=new Image()
pointer.src=new URL('./practice-arrow.png',import.meta.url).href
const gold='#ffe190',dark='#122339',white='#fffbec'
const palette=['none','hue-rotate(-35deg) saturate(.95)','saturate(.2) brightness(1.38) hue-rotate(120deg)','hue-rotate(-70deg) saturate(.9) brightness(.77)']
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const TAU=Math.PI*2
function ellipse(c,x,y,w,h,color){
 c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);c.fill()
}
function line(c,x,y,X,Y,color,w){
 c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
}
function tag(c,text,x,y,color=white,size=12,bg=dark){
 c.font='800 '+size+'px "Segoe UI",sans-serif';c.textAlign='center';c.textBaseline='middle'
 const w=c.measureText(text).width+14
 c.fillStyle=bg;c.beginPath();c.roundRect(x-w/2,y-size*.8,w,size*1.65,5);c.fill()
 c.fillStyle=color;c.fillText(text,x,y)
}
function diamond(c,x,y,z,fill,stroke){
 c.beginPath();c.moveTo(x-z,y);c.lineTo(x,y-z*.54);c.lineTo(x+z,y);c.lineTo(x,y+z*.54);c.closePath()
 if(fill){c.fillStyle=fill;c.fill()}
 if(stroke){c.lineWidth=1;c.strokeStyle=stroke;c.stroke()}
}
function bar(c,x,y,n,w,color){
 c.fillStyle=dark;c.fillRect(x-w/2-1,y-1,w+2,6)
 c.fillStyle=color;c.fillRect(x-w/2,y,w*clamp(n,0,1),4)
}
function ring(c,x,y,z,r,color){
 c.beginPath();c.ellipse(x,y,z*r*Math.SQRT2,z*r*Math.SQRT2*.54,0,0,TAU)
 c.fillStyle=color+'22';c.fill();c.strokeStyle=color;c.lineWidth=2;c.stroke()
}
export function scene(canvas,tr){
 const c=canvas.getContext('2d',{alpha:false}),bg=document.createElement('canvas')
 let W,H,z,ox,oy,keys=[],enabled=[],hits=[],last,fx=[],prev=new Map(),received=0,bgkey=''
 const pos=(x,y)=>[ox+(x-y)*z,oy+(x+y-2*MID)*z*.54]
 function xy(x,y){
  const u=(x-ox)/z,v=(y-oy)/(z*.54)
  return [Math.round(MID+(u+v)/2),Math.round(MID+(v-u)/2)]
 }
 function pick(x,y,world,precise){
  if(world){
   let best=-1,nearest=Math.max(26,z*1.24)
   keys.forEach(([a,b],i)=>{
    const d=Math.hypot(x-a,y-b)
    if(enabled[i]&&d<nearest){nearest=d;best=i}
   })
   return best
  }
  const hit=!precise&&hits.findLast(([a,b,w])=>Math.abs(a-x)<w*.36&&y>b-w*.85&&y<b)
  return hit?hit.slice(3):xy(x,y)
 }
 const guns=new Map(),swings=new Map(),heading=new Map()
 let latest=0
 function update(s,now=performance.now()){
  if(!last||last.round!==s.round||s.t<last.t){
   fx=[];latest=0;prev.clear();guns.clear();swings.clear();heading.clear()
   last=null;prepareBattle()
   for(const p of s.players)if(p.hero>=0)prepareChampion(p)
  }
  // Joining spectators can trigger additional broadcasts within a tick.
  if(!last||s.t!==last.t){
   prev=new Map(last&&fighters(last).map(u=>[u.id,u]))
   received=now
   const ids=new Set(fighters(s).map(u=>u.id))
   for(const id of heading.keys())if(!ids.has(id))heading.delete(id)
   for(const [id,times] of swings){
    while(times.length&&now-times[0]>500)times.shift()
    if(!times.length)swings.delete(id)
   }
   for(const [key,v] of guns)if(now-v.at>5000)guns.delete(key)
   for(const u of fighters(s)){
    const old=prev.get(u.id)
    if(u.pose)heading.set(u.id,facing(u.pose[0]-u.x,u.pose[1]-u.y))
    else if(old&&(old.x!==u.x||old.y!==u.y))heading.set(u.id,facing(u.x-old.x,u.y-old.y))
   }
   if(last)for(const p of s.players){
    const before=new Map(last.players[p.i].base.map(v=>[v.y*SIZE+v.x,v]))
    for(const v of p.base){
     const b=before.get(v.y*SIZE+v.x)
     if(!b||v.k!==b.k)continue
     const {x,y}=center(v)
     if(!b.repair&&v.repair){
      if(v.k===18)continue
      const impact=s.fx.find(([to,,,a,d,k])=>to===p.i&&a===x&&d===y&&k===2)
      const delay=impact?releaseDelay(s.t,impact[12])+flightTime(...impact.slice(1,5)):0
      fx.push({data:[p.i,x,y,x,y,4,x+y],at:now+delay})
     }else if(b.until&&!v.until&&(!b.job||v.l>b.l))fx.push({data:[p.i,x,y,x,y,6,x+y],at:now})
    }
   }
  }
  for(const data of s.fx){
   const [to,x,y,a,b,k,id,unit,source]=data
   if(id<=latest)continue
   latest=id
   const face=facing(a-x,b-y)
   const at=now+releaseDelay(s.t,data[12])
   if(source<0)guns.set([to,x,y].join(),{face,at})
   if(unit&&k!==4){
    if(!swings.has(unit))swings.set(unit,[])
    swings.get(unit).push(at)
    heading.set(unit,face)
   }
   const delay=k===4&&(x!==a||y!==b)?flightTime(x,y,a,b):0
   fx.push({data,at:at+delay})
  }
  for(const {to,x,y,fromX,fromY,start} of s.shells??[]){
   const key=[to,fromX,fromY].join()
   if(guns.get(key)?.start!==start)guns.set(key,{start,at:now-(s.t-start)*1000,face:facing(x-fromX,y-fromY)})
  }
  last=s
 }
 function background(theme,{world,zoom=1,dx=0,dy=0}){
  const id=[W,H,theme,world,zoom,dx,dy,grass.naturalWidth,ocean.naturalWidth].join()
  if(id!==bgkey){
   bgkey=id;bg.width=W;bg.height=H
   const b=bg.getContext('2d')
   if(world&&ocean.naturalWidth)b.drawImage(ocean,0,0,W,H)
   else if(world){
    const g=b.createRadialGradient(W/2,H/2,0,W/2,H/2,W*.7)
    g.addColorStop(0,'#2b969a');g.addColorStop(1,'#0c294d')
    b.fillStyle=g;b.fillRect(0,0,W,H)
    for(let i=1;i<510;i++){
     const x=(i*117.71)%W,y=(i*i*8.92)%H
     line(b,x,y,x+8+i%14,y,'#b4fff524',1.5)
    }
   }else if(grass.naturalWidth){
    b.filter=palette[theme]
    // Keep the entire playable diamond on the clearing, including wide tablets.
    const tile=Math.min(W/29,H/16.6)
    const gw=Math.max(W,tile*36.5)*zoom,gh=Math.max(H*1.1,tile*20.5)*zoom
    b.drawImage(grass,(W-gw)/2+dx,H*.535-gh*.5+dy,gw,gh)
   }
  }
  c.drawImage(bg,0,0)
 }
 function pointAt(x,y,w,time){
  if(!pointer.naturalWidth)return
  const [scale,dy]=motion[Math.floor(time*fps/1000)%motion.length]
  const h=w*pointer.naturalHeight/pointer.naturalWidth
  c.drawImage(pointer,x-w/2,Math.max(1,y-h*scale+dy*h/pointer.naturalHeight),w,h*scale)
 }
 function map(s,opt,time){
  const n=s.players.length,prefs=window.lcPersonal??{},size=clamp(Math.min(W/15,H/9),24,79)
  z=size*.64;keys=[]
  for(let i=0;i<n;i++){
   const a=TAU*i/n
   keys.push([W*.5-Math.cos(a)*W*.39,H*.52-Math.sin(a)*H*.367])
  }
  keys.push([W*.5,H*.52],[W*.36,H*.32],[W*.64,H*.32],[W*.64,H*.72],[W*.36,H*.72])
  const player=s.players[opt.me]
  const shown=mapChoices(s,player,opt.mapFilter)
  enabled=keys.map((_,i)=>shown.includes(i))
  c.setLineDash([3,5])
  for(const [x,y] of keys)line(c,W*.5,H*.52,x,y,'#b2ece860',2)
  c.setLineDash([])
  for(const [i,[x,y]] of keys.entries()){
   const p=s.players[i],q=p||s.players[s.sites[i-n].owner],color=q?.color||gold
   c.globalAlpha=enabled[i]?1:.27
   const w=size*(i===n?1.42:p?1.12:.84)
   if(i===opt.focus||i===opt.me)ellipse(c,x,y+w*.16,w*.86,w*.38,i===opt.focus?gold:'#a2f9fd')
   if(island.naturalWidth)c.drawImage(island,x-w*.83,y-w*.29,w*1.66,w*.83)
   landmark(c,i-n,x,y,w,p)
   if(q)flag(c,x+w*.42,y-w*.07,w*.6,color,time)
   if(i===opt.suggest){
    const r=w*(.97+.04*Math.sin(time/310))
    c.beginPath();c.ellipse(x,y,r,r*.75,0,0,TAU)
    c.strokeStyle='#422d12';c.lineWidth=4;c.stroke()
    c.strokeStyle=gold;c.lineWidth=2;c.stroke()
    tag(c,'★',x,y-r*.75,gold,15)
    if(opt.practice)pointAt(x,y-r*.75-10,clamp(w*.67,23,44),time)
   }
   if(p&&rival(player,p)&&!p.invaded){
    const badge=badges[!available(s,p)?2:opt.focus===i||i===opt.suggest?1:0]
    const d=clamp(w*.34,15,32)
    if(badge.naturalWidth)c.drawImage(badge,x-w*.57,y-w*.48,d,d)
   }
   if(p?.invaded)tag(c,'⚔',x-w*.44,y-w*.37,white,14,'#932e21')
   const name=p?p.name:tr(sites[i-n])
   tag(c,(p?.out||p?.dnf?'× ':'')+(name.length>13?name.slice(0,12)+'…':name),x,y+w*.42,color,clamp(W/69,10,15))
  }
  c.globalAlpha=1
  for(const u of s.groups){
   const f=(s.t+(performance.now()-received)/1000-u.start)/(u.eta-u.start)
   if(f<0||f>1||(!enabled[u.to]&&u.i!==opt.me))continue
   const [x,y]=keys[u.i]||[W*.5,0],[a,b]=keys[u.to],t=u.back?1-f:f
   const col=s.players[u.i]?.color||'#ff694f'
   if(prefs.paths!==false)line(c,x,y,a,b,col+'96',2)
   if(u.i===opt.me){
    const px=x+(a-x)*t,py=y+(b-y)*t
    c.save();c.translate(px,py);c.rotate(Math.atan2(b-y,a-x)+(u.back?Math.PI:0))
    c.beginPath();c.moveTo(20,0);c.lineTo(-8,-11);c.lineTo(-8,11);c.closePath()
    c.strokeStyle=dark;c.lineWidth=3;c.stroke();c.fillStyle=gold;c.fill();c.restore()
   }
   ellipse(c,x+(a-x)*t,y+(b-y)*t,8,8,dark)
   ellipse(c,x+(a-x)*t,y+(b-y)*t,6,6,col)
  }
 }
 function render(s,opt,now){
  const dpr=Math.min(devicePixelRatio,1.75)
  W=canvas.clientWidth;H=canvas.clientHeight
  if(!W||!H)return
  if(canvas.width!==Math.round(W*dpr)||canvas.height!==Math.round(H*dpr)){canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr)}
  c.imageSmoothingQuality='high'
  c.setTransform(dpr,0,0,dpr,0,0)
  const reduced=window.LANcadeMotion?.matches,time=reduced?0:now,prefs=window.lcPersonal??{}
  fx=fx.filter(f=>now-f.at<850)
  background(s.settings.theme,opt)
  if(opt.world)return map(s,opt,time)
  z=tileSize(W,H)*opt.zoom
  const scale=worldScale(z)
  ox=W*.5+opt.dx;oy=H*.535+opt.dy
  const p=s.players[opt.focus],site=s.sites[opt.focus-s.players.length]
  const placing=opt.placing&&opt.k!=null
  const layout=placing?strip(opt.x,opt.y,opt.length??1,opt.axis):[]
  const move=opt.move&&planMove(p.base,{...opt,...opt.move,count:opt.length})
  const original=move?.parts??[]
  const cells=layout.length===1?footprint(opt.k,opt.x,opt.y):layout
  const valid=move?move.valid:!layout.length||vacant(p.base,cells)
  const projected=b=>{const v=center(b);return pos(v.x,v.y)}
  const size=k=>width(k)
  hits=[]
  if(p&&opt.guard){
   for(const b of p.base)if(power(b)&&towers.includes(b.k)){
    ring(c,...pos(b.x,b.y),z,reach(b.k),'#6dddef')
    if(minimum(b.k))ring(c,...pos(b.x,b.y),z,minimum(b.k),'#f66047')
   }
   for(const lane of opt.lanes){
    const [x,y]=pos(...entrances[lane.edge])
    const end=lane.point(1)
    diamond(c,...pos(lane.point(6).x,lane.point(6).y),z*.95,lane.guns.length?'#48e2ec88':'#eb792c8f',white)
    c.setLineDash([6,5])
    line(c,x,y,...pos(end.x,end.y),lane.alert?'#ff3d32':lane.guns.length?'#217779':'#af571b',3)
    c.setLineDash([])
   }
  }
  if(opt.approach!=null){
   // The paths and the highlighted deployment rim share the host lattice.
   for(let q=0;q<4*SIZE;q++){
    const [x,y]=projected(position(q))
    diamond(c,x,y,z*.92,'#0c617480','#97fff8')
   }
   for(const gun of opt.route?.exposed??[])ring(c,...projected(gun),z,reach(gun.k),'#ff9569')
  }
  const preview=layout.length?opt:opt.inspect??opt.selected
  if(p&&preview?.k&&reach(preview.k)){
   const [x,y]=projected(preview)
   ring(c,x,y,z,reach(preview.k),valid?'#c5fbff':'#fe6258')
   if(minimum(preview.k))ring(c,x,y,z,minimum(preview.k),'#f66047')
  }
  if(prefs.grid!==2||opt.placing){
   const end=SIZE-.5
   c.beginPath()
   for(let i=-.5;i<=end;i++){
    c.moveTo(...pos(i,-.5));c.lineTo(...pos(i,end))
    c.moveTo(...pos(-.5,i));c.lineTo(...pos(end,i))
   }
   c.lineWidth=1;c.strokeStyle=prefs.grid===1||opt.placing?'#33432698':'#32492832';c.stroke()
  }
  for(const v of cells.length?cells:opt.cursor?[opt]:[]){
   diamond(c,...pos(v.x,v.y),z,!valid?'#e83325cf':move?.swap?'#61edffbe':'#fff39ba6',white)
  }
  if(site){
   const w=z*7
   landmark(c,opt.focus-s.players.length,ox,oy,w)
   bar(c,ox,oy-w*.8,site.hp/site.max,w*.8,gold)
   flag(c,ox+w*.42,oy,w*.8,s.players[site.owner]?.color||gold,time)
  }
  const flames=new Set()
  for(const fire of s.fires??[]){
   const key=fire.x+fire.y*SIZE*2
   if(fire.to!==opt.focus||flames.has(key))continue
   flames.add(key)
   const [x,y]=pos(fire.x,fire.y)
   ring(c,x,y,z,firePool.radius,'#ff912b')
   if(!reduced)burning(c,x,y,z*3,time+key)
  }
  for(const field of s.fields??[]){
   if(field.to!==opt.focus||field.end<=s.t)continue
   const {radius}=spellStats(field.k,field.level)
   const [x,y]=pos(field.x,field.y),color=spellColors[field.k]
   ring(c,x,y,z,radius,color)
   if(s.t>=field.start)fieldArt(c,field.k,x,y,z,radius,Math.max(0,(s.t-field.start)*1000+now-received),reduced)
  }
  const sprites=[]
  const busy=p?.base.some(b=>b.until&&!b.repair)
  const walls=new Set()
  const keyOf=(x,y)=>x+SIZE*y
  if(p)for(const b of p.base)if(b.k===16&&b.hp&&!original.includes(b))walls.add(keyOf(b.x,b.y))
  if(opt.k===16&&valid)for(const v of layout)walls.add(keyOf(v.x,v.y))
  const links=({k,x,y})=>k===16?((x>0&&walls.has(keyOf(x-1,y))?1:0)|(y>0&&walls.has(keyOf(x,y-1))?2:0)):0
  if(p)for(const b of p.base){
   if(b.k===18&&opt.me!=null&&opt.me!==p.i&&b.hp)continue
   const [x,y]=projected(b),span=z*size(b.k),w=span*1.76
   const shadow=b.k===9||b.k===23||b.k===19?.4+b.l*.13:.85
   c.save();c.translate(x-w*.04,y);c.scale(shadow,shadow*.52)
   const shade=c.createRadialGradient(0,0,w*.1,0,0,w*.6)
   shade.addColorStop(0,'#1c250a50');shade.addColorStop(1,'#1c250a00')
   c.fillStyle=shade;c.fillRect(-w*.6,-w*.6,w*1.2,w*1.2);c.restore()
   sprites.push([y,()=>{
    hits.push([x,y+w*.23,w,b.x,b.y])
    if(opt.selected===b)diamond(c,x,y,z*width(b.k),'#ffec6088',gold)
    c.save()
    if(original.includes(b)||move?.swap===b)c.globalAlpha=.25
    const origin=center(b)
    building(c,b,x,y,span,time,guns.get([p.i,origin.x,origin.y].join()),now,reduced,busy,links(b))
    c.restore()
    if(!b.k&&b.hp)flag(c,x+w*.33,y-w*.28,w*.49,p.color,time)
    const max=health(b.k,b.l)
    if(b.ice>s.t)tag(c,'❄ '+Math.ceil(b.ice-s.t)+'s',x,y-w*.63,'#abf7ff')
    if(b.until)tag(c,'⚒ '+Math.ceil(b.until-s.t)+'s',x,y,gold)
    else if((b.l>1||!b.k)&&(b.k!==16||opt.guard||opt.selected===b))tag(c,['','I','II','III','IV','V'][b.l],x,y+w*.18,gold,11)
    if(prefs.bars!==false&&b.hp<max&&b.hp>0)bar(c,x,y-w*.76,b.hp/max,w*.8,'#9bfa69')
    if(b.hp>0&&b.hp<max*.4&&!reduced)burning(c,x,y,w,time+b.x*153)
   }])
  }
  if(p&&p.reserve.some(Boolean)){
   const camp=p.base.find(b=>b.k===19&&power(b))
   const home=camp?center(camp):{x:MID,y:MID}
   const ready=p.reserve.map((n,k)=>n?k:-1).filter(k=>k>=0).slice(0,5)
   const slots=ready.map(k=>Math.max(z*.9,troopBody(k).width*scale))
   const [cx,cy]=pos(home.x,home.y)
   let left=-slots.reduce((a,b)=>a+b,0)/2
   for(const [i,k] of ready.entries()){
    const offset=left+slots[i]/2
    left+=slots[i]
    const x=cx+offset,y=cy+(camp?1.6:2.5)*z-Math.min(2*z,Math.abs(offset))*.33
    sprites.push([y+(k>=9?6*z:z*.1),()=>actor(c,k,x,y,z,facing(1,0),time?time+i*220:0)])
   }
  }
  if(!reduced)for(const owner of s.players){
   const f=owner.fallen
   if(f?.to!==opt.focus||s.t-f.t>=1)continue
   const [x,y]=pos(f.x,f.y)
   sprites.push([y+z,()=>championArt(c,owner,x,y,z,facing(1,0),time,false,null,clamp(s.t-f.t+(now-received)/1000,0,1))])
  }
  for(const u of fighters(s)){
   if(u.to!==opt.focus||u.back||u.eta>s.t)continue
   const prior=prev.get(u.id),a=prior?.to===u.to?prior:u,f=clamp((now-received)/250,0,1),col=s.players[u.i]?.color||'#ff6666'
   const [x,y]=pos(a.x+(u.x-a.x)*f,a.y+(u.y-a.y)*f)
   const air=u.k>=9
   const frozen=u.ice>s.t,walk=!reduced&&!frozen&&(a.x!==u.x||a.y!==u.y)
   const face=heading.get(u.id)??facing(C-u.x,C-u.y)
   let phase=null
   if(!reduced&&!frozen){
    const times=swings.get(u.id)
    const elapsed=now-times?.findLast(at=>at<=now)
    const time=s.t-(1-f)*.25
    const pose=prior?.pose?.[3]>=time?prior.pose:u.pose
    const next=times?.find(at=>at>now)
    const remaining=next!=null?next-now:pose?(pose[3]-time)*1000:Infinity
    const follow=u.k===7?75:250
    if(!walk&&elapsed<follow&&remaining>follow-elapsed)phase=elapsed/follow
    else if(remaining>=0&&remaining<Infinity){
     const windup=pose?clamp((pose[3]-pose[2])*1000,1,550):follow
     if(remaining<=windup)phase=-remaining/windup
    }
   }
   const depth=y+(air?z*6:z*.55)
   if(u.hero!=null){
    const owner=s.players[u.i],on=owner.boost>s.t
    const body=heroBody(profile(owner).skin),lift=air?heroLift(z):0
    const top=y-lift-body.top*scale-5,bottom=y-lift-body.bottom*scale
    sprites.push([y-.1,()=>{
     ellipse(c,x,y,z*1.05,z*.54,col+'60')
     ring(c,x,y,z,.78,on?'#fff5b0':gold)
     if(air)ellipse(c,x,y,z*.66,z*.31,'#1f2a1659')
    }])
    sprites.push([depth,()=>{
     c.save()
     if(u.gear===3)c.globalAlpha*=.45
     championArt(c,owner,x,y,z,face,reduced||frozen?0:time,walk,phase)
     c.restore()
    }])
    sprites.push([depth+z*2,()=>{
     if(frozen)ellipse(c,x,(top+bottom)/2,body.width*scale*.43,(bottom-top)*.5,'#8eeeff88')
     bar(c,x,top,u.hp/u.max,Math.max(28,z*2.15),u.hp<u.max*.3?'#ff785f':'#a0f055')
     tag(c,(frozen?'❄ ':u.gear===1?'◆ ':u.gear===2?'⚔ ':'★ ')+u.level,x,top-12,gold,clamp(z*.3,10,14),on?'#824300':dark)
    }])
    continue
   }
   const body=troopBody(u.k),w=body.width*scale
   const count=Math.min(air||u.k===6||u.k===7?2:4,u.n)
   const gap=Math.max(.79*z,w*.79),row=Math.min(.48*z,gap*.48)
   const spread=count===1?0:count===2?.5:.84
   const radius=gap*spread+w*.45
   sprites.push([y-.1,()=>ellipse(c,x,y,radius,Math.min(z*.61,radius*.37),col+'37')])
   for(let j=0;j<count;j++){
    const dx=count===2?j-.5:[0,-.84,.84,0][j]
    const dy=(count===1?0:count===2?j*.5-.25:[-.6,.15,.15,1][j])*row
    sprites.push([depth+dy,()=>{
     c.save()
     if(u.gear===3)c.globalAlpha*=.45
     actor(c,u.k,x+dx*gap,y+dy,z,face,reduced||frozen?0:time+j*143+u.id*57,walk,phase)
     c.restore()
    }])
   }
   sprites.push([depth+z,()=>{
    const top=y-body.top*scale-(count>1?row*.6:0),bottom=y-body.bottom*scale
    if(frozen)ellipse(c,x,(top+bottom)/2,radius,(bottom-top)*.6,'#8eeeff88')
    tag(c,frozen?'❄ '+u.n:u.gear?(u.gear===1?'◆ ':u.gear===3?'◌ ':'⚔ ')+u.n:u.n,x,top-11-z*.32,col,clamp(z*.29,10,14))
   }])
  }
  sprites.sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw())
  if(opt.cast&&opt.x>=0&&opt.x<SIZE&&opt.y>=0&&opt.y<SIZE){
   const [x,y]=pos(opt.x,opt.y)
   ring(c,x,y,z,opt.cast.radius,spellColors[opt.cast.k])
   diamond(c,x,y,z,'#ffffff50',white)
  }
  if(opt.guard)for(const lane of opt.lanes){
   const [x,y]=pos(...entrances[lane.edge])
   tag(c,lane.alert?lane.alert+' ⚔':lane.guns.length?lane.guns.length+' ◆':tr('Offen|Open'),x,y,gold,12,
    lane.alert?'#952f1d':lane.guns.length?'#175059':'#7d4421')
  }
  for(const shell of s.shells??[]){
   if(shell.to!==opt.focus)continue
   const f=clamp((s.t+(now-received)/1000-shell.start)/(shell.end-shell.start),0,1)
   const [a,b]=pos(shell.fromX,shell.fromY),[x,y]=pos(shell.x,shell.y)
   ring(c,x,y,z,weapon(23).splash,'#ff912b')
   if(!reduced)shellBall(c,a+(x-a)*f,b+(y-b)*f-z*(.8*(1-f)+9*f*(1-f)),z,f)
  }
  if(opt.approach!=null){
   for(const [q,n] of opt.markers){
    const active=q===opt.drop
    const [x,y]=projected(position(q))
    diamond(c,x,y,z,active?'#ffbf2f':'#2ce7c9',white)
    if(opt.markers.size>1||q===opt.heroPoint)tag(c,(q===opt.heroPoint?'★ ':'')+n,x,y,white,clamp(z*.43,10,14),active?'#814106':'#10504f')
   }
   if(opt.suggestEdge!=null){
    const [x,y]=pos(...entrances[opt.suggestEdge])
    pointAt(clamp(x,24,W-24),clamp(y,24,H-24)-22,clamp(z,25,42),time)
   }
   if(opt.route){
    const {points,target,wall}=opt.route
    c.save()
    c.beginPath()
    for(const v of points)c.lineTo(...pos(v.x,v.y))
    c.lineWidth=5;c.strokeStyle='#312018b0';c.stroke()
    c.setLineDash([6,5]);c.strokeStyle=gold;c.lineWidth=2.5;c.stroke()
    c.restore()
    diamond(c,...projected(target),z*width(target.k),null,gold)
    if(wall)tag(c,'⚒',...projected(wall),white,16,'#a8411b')
   }
  }
  for(const [i,cell] of layout.entries()){
   const [x,y]=projected({...cell,k:opt.k})
   const ghost={...cell,k:opt.k,l:original[i]?.l??1,hp:1}
   c.globalAlpha=valid?.75:.32
   building(c,ghost,x,y,z*size(opt.k),0,null,0,true,busy,links(ghost))
   c.globalAlpha=1
   if(move?.swap){
    const [a,d]=projected(original[0])
    building(c,move.swap,a,d,z*size(move.swap.k),0,null,0,true,busy)
    tag(c,tr('Tauschen|Swap'),x,y,white,12,'#18586c')
   }
  }
  if(opt.practice&&placing&&valid){
   const [x,y]=projected(opt)
   pointAt(x,y-z*width(opt.k)*1.1,clamp(z*2.35,28,54),time)
  }
  for(const {data,at} of fx)if(data[0]===opt.focus&&now>=at)combat(c,data,now-at,pos,z,reduced)
 }
 return {render,update,pick,pos}
}
