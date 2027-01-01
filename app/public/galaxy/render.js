import {shortLabel} from '../bot-label.js'
import {W,H,reserveInterval,spectatorCooldown,levels,vanguard,ships,pilotColor,upgrades,guns,attacks,upgradeValue,speedBonus,speedPercent,secondsRemaining,upgradeLimit,weaponLevels,maxNova,debuffDuration,trackingTime,throttle,cashPoints,waveDistance,railMuzzle,openSpace,levelNumber,countdown,seekerKind,seekerInterval} from './rules.js'
import {installed,upgradeHint,salvageLabel,attackFlight,scrap} from './feedback.js'
import {bitmap,sprite,glow,shadow,explosion,hullDamage,ellipse,breakup,blastLight} from './art.js'
import {environment} from './environment.js'
import {structures} from './sites.js'
import {pickup,pickupColor} from './pickups.js'
import {jets,lateralJets} from './hulls.js'
import {controls,exhaust,wake,fittings} from './flight.js'
import {launch,specialRound,seekerLock,seekerRound,lockColor} from './special.js'
import {primaryRound,gunPods,maximumBanner} from './primary.js'
import {bossFrames} from './bosses.js'
import {detonation} from './finale.js'
import {label,hudBox,fieldScale} from './pixels.js'
const round=Math.round
const lowEnergy=.3
// Keep the exact paint on sprites and markers. Raise contrast for small labels.
const inks=new Map()
function pilotInk(color){
  if(!color||!globalThis.parent?.PARTY?.playerInk)return color
  if(!inks.has(color))inks.set(color,parent.PARTY.playerInk(color))
  return inks.get(color)
}
const ink='#e6f4ff',frost='#86abc6',aqua='#60e9ff',amber='#ffbd51',pink='#ff795b'
function box(c,x,y,w,h,col){
  c.fillStyle=col;c.fillRect(round(x),round(y),round(w),round(h))
}
const burst=[
  '  r   r  ',
  'r or ro r',
  ' rooooor ',
  ' royyyor ',
  'royywyyor',
  ' royyyor ',
  ' rooooor ',
  'r or ro r',
  '  r   r  '
]
const sparks={r:'#d94120',o:'#ff871b',y:'#ffde46',w:'#ffffee'}
function deathMark(c,x,y,unit){
  for(let j=0;j<burst.length;j++)for(let i=0;i<burst[j].length;i++){
    const col=sparks[burst[j][i]]
    if(col)hudBox(c,x+(i-4)*unit,y+(j-4)*unit,unit,unit,col)
  }
}
function arcadeBonuses(c,fx,dx,top){
  let placed
  for(const f of fx){
    if(f.type!=='formation'&&f.type!=='arcade')continue
    const accent=f.type==='arcade'?aqua:amber
    // Keep the award in the cropped playfield, clear of the HUD and
    // other awards when a single Nova clears several flights.
    const x=round(Math.max(inset+68,Math.min(W-inset-68,f.x+dx)))
    const anchor=round(Math.max(86,Math.min(H-51,f.y+(f.y<108?40:-27)-f.t*18)))
    let y=anchor
    placed??=[]
    for(let i=0;i<20;i++){
      const candidate=anchor+(i%2?-1:1)*Math.ceil(i/2)*24
      if(candidate<Math.max(86,top+14)||candidate>H-51)continue
      if(placed.some(a=>Math.abs(a.x-x)<136&&Math.abs(a.y-candidate)<23))continue
      y=candidate
      break
    }
    placed.push({x,y})
    c.save()
    c.globalAlpha=Math.min(1,(1.5-f.t)*3)
    hudBox(c,x-66,y-10,132,21,'#081225ed')
    hudBox(c,x-66,y-10,132,1,accent)
    hudBox(c,x-66,y+10,132,1,f.title?'#318494':'#ae6a36')
    for(const d of [-1,1])for(let i=0;i<3;i++){
      const span=6-i*2
      hudBox(c,x-52+(d<0?-span-3:4),y-4+3*i,span,2,i===0?ink:accent)
    }
    hudBox(c,x-54,y-2,5,5,accent)
    hudBox(c,x-52,y-4,1,9,ink)
    hudBox(c,x-55,y,7,1,ink)
    if(f.title==='30 S OHNE TREFFER'){
      label(c,'30 SEK.',x-38,y-1,ink,9)
      label(c,'OHNE TREFFER',x-38,y+8,ink,9,'left',5.1)
    }else label(c,f.title??'FORMATION',x-38,y+4,ink,10,'left',f.points>=1000?5.3:6.1)
    label(c,'+'+f.points,x+61,y+5,f.t<.15?'#fff7bd':accent,14,'right')
    c.restore()
  }
}
function speedLines(c,w,p,time){
  if(time<0||p.dead||w.slow)return
  const boost=((w.speed??throttle(p.y))-1)*5
  if(boost<=0)return
  c.save()
  for(let i=0;i<64;i++){
    const u=((i*43)%67)/67,depth=.45+((i*37)%59)/79
    const x=(i%2?W-2:1)+(i%2?-1:1)*u*u*W*.46
    const y=(i*117+w.scroll*(2+depth*3))%(H+60)-60
    const len=round((8+boost*40)*depth)
    c.globalAlpha=boost*(1-u*.78)*depth*.46
    box(c,x,y,1,len,'#95dfff')
    box(c,x,y+len*.75,1,len*.25,'#efffff')
  }
  c.restore()
}
function gauge(c,x,y,w,h,k,col){
  const level=w*Math.min(1,Math.max(0,k))
  hudBox(c,x,y,w,h,'#27354a')
  hudBox(c,x,y,w,.5,'#141e2e')
  hudBox(c,x,y,level,h,col)
  hudBox(c,x,y,level,.5,'#ffffff65')
  hudBox(c,x,y+h-.5,level,.5,'#050d2340')
}
export const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
function blast(c,f){
  const {x,y,size,t,type}=f
  const n=t/.55
  if(type==='impact'){
    const k=t/.15
    c.save()
    c.globalAlpha=1-k
    const cold=f.id%2===0
    glow(c,x,y,11,cold?'#85adff':'#ffb445')
    const span=round((size>9?12:6)*(1-k))
    box(c,x-span,y,2*span+1,1,'#fffada')
    box(c,x,y-span,1,2*span+1,'#ffffff')
    for(let i=0;i<8;i++){
      const a=i*2.4+f.id,b=size*(1+i%3)*Math.sqrt(k)
      const u=x+Math.cos(a)*b,v=y+Math.sin(a)*b*.8+5*k
      box(c,u-Math.cos(a)*2,v-Math.sin(a)*2,2,2,cold?'#7291ff':'#ef7323')
      box(c,u,v,1+i%2,2,i%3?(cold?'#dceaff':'#ffc46a'):'#ffffff')
    }
    c.restore()
    return
  }
  if(type==='nova'){
    const radius=size*Math.sqrt(n)*2.35
    c.save()
    c.globalAlpha=1-n
    const wave=c.createRadialGradient(x,y,0,x,y,radius+4)
    wave.addColorStop(0,'#1b7bdc06')
    wave.addColorStop(.82,'#3596f320')
    wave.addColorStop(.95,'#65deff90')
    wave.addColorStop(.985,'#e1fcff')
    wave.addColorStop(1,'#58a7ff00')
    box(c,0,0,W,H,wave)
    c.restore()
    return
  }
  if(type==='arc'){
    c.beginPath();c.moveTo(x,y)
    for(let i=1;i<=5;i++)c.lineTo(x+(f.x2-x)*i/5,y+(f.y2-y)*i/5+Math.sin(t*74+i)*4)
    c.strokeStyle='#88efff';c.stroke();return
  }
  c.save()
  c.globalAlpha=1-n
  const hot=type==='boom'||type==='hit'
  if(hot){
    glow(c,x,y,size*(1+n),'#ff73296a')
    c.globalAlpha=Math.min(1,(1-n)*3)
    explosion(c,x,y,n,size)
    if(size>=16)for(let i=0;i<10;i++){
      const a=f.id+i*2.4,reach=size*(.95+i%4*.37)*Math.sqrt(n)
      const u=x+Math.sin(a)*reach,v=y+Math.cos(a)*reach+n*n*size*.64
      const w=round(2+Math.cos(i+t*33))
      box(c,u-1,v-1,w+2,3,'#15141c')
      box(c,u,v,w,1,n<.35?'#ffd373':i%2?'#747277':'#bd6541')
    }
    if(size>=24)for(let i=0;i<4;i++){
      const phase=(n-i*.067)*1.5
      const a=i*2.4+(f.id||0)
      if(phase>0&&phase<1)explosion(c,x+Math.sin(a)*size*.64,y+Math.cos(a)*size*.61,phase,size*(.31+.055*i))
    }
    c.globalAlpha=1-n
  }else glow(c,x,y,size*(1+n),f.pickup?pickupColor(f.pickup):aqua)
  for(let i=0;i<24;i++){
    const a=i*13.4,b=size*Math.sqrt(n)*(1+i%4*.5),w=1+Math.floor((1-n)*size*(i%3+1)*.024)
    const col=hot?['#ff582c','#ffe194','#fffbe1','#ab6955'][i%4]:f.pickup?pickupColor(f.pickup):aqua
    box(c,x+Math.cos(a)*b-w/2,y+Math.sin(a)*b-w/2,w,w,col)
  }
  c.restore()
}
// Sample actual rocket positions in world space, including diagonal salvos.
// The trail belongs to this viewport and is discarded on a sector change.
const wakes=new WeakMap()
function rocketTrails(c,w,time){
  let trail=wakes.get(c)
  if(!trail||trail.stage!==w.stage||trail.slot!==w.slot||time<trail.time){
    trail={stage:w.stage,slot:w.slot,time:-1,points:[]}
    wakes.set(c,trail)
  }
  if(time-trail.time>=.03){
    trail.time=time
    for(const [id,k,x,y,heading] of w.shots){
      if(k===seekerKind){
        const angle=heading/100
        for(const d of [6,11])trail.points.push({x:x-d*Math.cos(angle),y:y-w.scroll-d*Math.sin(angle),t:time,id,seeker:true})
      }else if(k===3||k===4)trail.points.push({x,y:y-w.scroll+6,t:time,id})
    }
  }
  let keep=0
  for(const point of trail.points){
    const t=(time-point.t)/(point.seeker?.32:.22)
    if(t>=1)continue
    trail.points[keep++]=point
    if(t<(point.seeker?.045:.11))continue
    const x=point.x+t*Math.sin(point.id+point.t*17)*3,y=point.y+w.scroll
    const radius=round(1+3*t)
    if(t>.55){
      for(let j=0;j<6;j++){
        const a=j*1.05+point.id
        box(c,x+Math.cos(a)*radius,y+Math.sin(a)*radius,2,1,t>.8?'#d7e2ea15':'#d7e2ea32')
      }
    }else ellipse(c,x,y,radius,radius+1,t<.32?'#e7e9f15e':'#c6d4e33e')
  }
  trail.points.length=keep
}
function ordnance(c,kind,x,y,time){
  if(kind===3||kind===4){
    box(c,x-1,y-5,3,10,'#4a4b55');box(c,x,y-5,1,10,'#e1e4d8')
    box(c,x-1,y-6,3,2,'#de4826');box(c,x-2,y+2,5,2,'#8a8fa1')
    box(c,x-1,y+5,3,4,'#4c91f8')
    box(c,x,y+5,1,4+Math.sin(time*64),'#defaff')
    return
  }
  if(kind===0){
    box(c,x-1,y-4,3,6,'#526fb6')
    box(c,x-1,y-3,3,3,'#b4d2ff')
    box(c,x,y-4,1,7,'#ffffff')
    box(c,x,y+3,1,3,'#56aaffaf')
    return
  }
  const col=['#7e99ed','#64a3ff',amber,pink,'#fadb8d','#bb9bff',aqua,'#ff632b'][kind]
  const b=kind===7?3:1
  const h=kind===1?21:8
  box(c,x-b,y-3,b*2+1,h,col)
  box(c,x,y-3,1,h-1,'#ffffff')
  box(c,x-1,y-4,3,2,'#eaf6ff')
  box(c,x,y+h-3,1,3,col+'8c')
  if(kind===7)glow(c,x,y,12,col)
}
// Retarget from the current position, even halfway through a HUD slide.
const slideMs=240
function slideTo(slide,target,now){
  if(!slide)return {from:target,target,start:now,position:target}
  const t=(now-slide.start)/slideMs
  const position=t>=1?slide.target:slide.from+(slide.target-slide.from)*fadeOpacity(t)
  return target===slide.target?{...slide,position}:{from:position,target,start:now,position}
}
// Hit areas and drawing share one layout, including the compact two-column roster.
export function rankCell(i,open,count){
  const compact=open&&count>5
  const height=open?12:Math.min(20,Math.floor(168/count))
  return {x:W+7+(compact&&i>=6?82:0),y:147+(compact?i%6:i)*height,
    width:compact?80:162,height,compact}
}
export function rankLayout({rows,world},open,now=0,previous=[]){
  const cells=rows.map((a,i)=>{
    const cell=rankCell(i,open,rows.length)
    const old=previous.find(c=>c.slot===a.slot)
    // Opening the controls changes the grid, not the pilots' standings.
    const prev=old?.height===cell.height&&old.width===cell.width?old:null
    const horizontal=slideTo(prev?.horizontal,cell.x,now)
    const vertical=slideTo(prev?.vertical,cell.y,now)
    const moving=horizontal.position!==cell.x||vertical.position!==cell.y
    return {...cell,x:horizontal.position,y:vertical.position,horizontal,vertical,moving,slot:a.slot,i}
  })
  // Keep the local pilot in front and the other layers stable during reversals.
  return cells.sort((a,b)=>Number(a.slot===world.slot)-Number(b.slot===world.slot)||a.slot-b.slot)
}
export function rankAt(cells,x,y){
  return cells.findLast(c=>x>=c.x&&x<c.x+c.width&&y>=c.y&&y<c.y+c.height)?.slot
}
function ui(c,state,p,target,keys){
  const box=hudBox
  const {world:w,rows,settings:s,time}=state
  const x=W+10,t=s.mode==='survival'?Math.max(0,time+1e-8):Math.max(0,Math.ceil(s.minutes*60-Math.max(0,time)))
  box(c,W,0,176,H,'#10121b')
  for(let i=0;i<6;i++)box(c,W+i,0,1,H,['#07080f','#272b36','#747784','#454855','#30313e','#07080f'][i])
  for(let y=4;y<H;y+=4)box(c,W+1,y,4,1,'#181922')
  box(c,W+6,0,170,25,'#2c303f')
  box(c,W+6,0,170,.5,'#737d90')
  box(c,W+6,24,170,1,'#555967')
  label(c,levels[w.stage][0].toUpperCase(),x,16,aqua,10)
  const leftTime=secondsRemaining(s,time)
  if(leftTime<=30){
    const pulse=(leftTime%1)**3
    const accent=leftTime<=5?'#ff7464':amber
    box(c,581,1,58,23,leftTime<=5?'#601b2b':'#422532')
    box(c,581,22,58*(leftTime%1),2,accent)
    label(c,clock(Math.ceil(leftTime)),610,18,pulse>.66?ink:accent,14+pulse*(leftTime<=5?4:2),'center')
  }else label(c,clock(t),631,17,amber,13,'right')
  const score=String(p.score).padStart(8,'0')
  label(c,score,x,47,'#923c1e',20,'left',117/score.length)
  const sy=(c.panelHeight||c.canvas.height)/H
  const gold=c.createLinearGradient(0,29*sy,0,45*sy)
  gold.addColorStop(0,'#ffec9e')
  gold.addColorStop(.46,'#ffbd55')
  gold.addColorStop(.47,'#ffa33c')
  gold.addColorStop(1,'#ff8744')
  label(c,score,x,45,gold,20,'left',117/score.length)
  label(c,'#'+p.rank,630,46,amber,18,'right')
  const hp=w.hp/ships[p.ship].hp
  const critical=!p.dead&&hp>0&&hp<lowEnergy
  const energy=w.hp+' / '+ships[p.ship].hp
  if(critical){
    const center=630-energy.length*6.26-11
    c.save()
    c.globalAlpha=.5+.3*Math.sin(time*6)
    box(c,x-1,64,158,8,'#ff3349')
    c.restore()
    for(let i=0;i<6;i++)box(c,center-i-1,51+2*i,2+i*2,2,'#ff4855')
    box(c,center-1,54,2,4,'#260815')
    box(c,center-1,59,2,2,'#260815')
  }
  label(c,ships[p.ship].name.toUpperCase(),x,61,pilotInk(pilotColor(p)))
  if(p.lives!=null){
    for(let i=0;i<3;i++){
      const left=x+51+i*9,lit=i<p.lives
      const color=lit?(p.lives===1?pink:aqua):'#37465c'
      for(let j=0;j<4;j++)box(c,left+3-j,53+2*j,1+2*j,2,color)
      box(c,left+2,59,3,2,'#10121b')
    }
  }
  label(c,energy,630,61,critical?'#ff6468':ink,10,'right')
  gauge(c,x,65,156,6,hp,critical?'#ff3547':'#64e5ac')
  for(let j=1;j<26;j++)box(c,x+6*j,65,.65,6,'#131720')
  label(c,guns[w.weapon]+' '+(w.up[1]+1)+'/'+weaponLevels,x,84,ink,9)
  label(c,'NOVA '+w.nova+'/'+maxNova,630,84,pickupColor('nova'),9,'right')
  const rockets=w.up[4],reload=w.rocketReload??0
  const status=!rockets?'RAKETEN AUS':w.effect===1?'RAKETEN STOP':reload?
    'RAKETEN '+secondsLeft(reload*seekerInterval[rockets]):'RAKETEN OK'
  gauge(c,x,89,74,3,rockets?1-reload:0,lockColor)
  gauge(c,x+82,89,74,3,1-w.special/4.5,amber)
  label(c,status,x,103,rockets&&w.effect!==1?lockColor:frost,9)
  const jam=w.effect===1
  const specialLeft=jam?w.afflicted:w.special
  label(c,specialLeft?(jam?'STOP ':'SPEZ. ')+secondsLeft(specialLeft):'SPEZIAL OK',x+82,103,jam?pink:frost,9)
  if(rows.length===1){
    label(c,'ABSCHÜSSE '+p.kills,x,122,aqua,9)
    label(c,'TODE '+p.deaths,630,122,amber,9,'right')
    box(c,x,128,156,1,'#27354a')
  }else{
    const charge=w.observer?.attack??w.attack
    const blocked=w.observer&&(p.dead||p.lock)
    label(c,blocked||leftTime<=1?'GESPERRT':leftTime<=6?'KURZANGRIFF':'SABOTAGE',x,120,blocked?pink:charge===100?amber:frost)
    const chargeLabel=w.observer&&charge<100?Math.ceil((100-charge)*spectatorCooldown/100)+' s':Math.floor(charge)+'%'
    label(c,chargeLabel,630,120,ink,10,'right')
    gauge(c,x,125,156,4,charge/100,amber)
  }
  const compact=keys&&rows.length>5
  label(c,'#  LV PILOT',x,143,frost,9)
  const unit=({survival:'LEBEN',team:'TEAM',boss:'BOSSE'})[s.mode]||'PUNKTE'
  const objective=compact?unit+' '+p.value:unit
  label(c,objective,622,143,compact?aqua:frost,9,'right',80/objective.length)
  if(keys){
    const top=329-keys.length*10.8
    box(c,x-3,top-1,162,1,'#597080')
    keys.forEach(([action,key],i)=>{
      const y=top+i*10.8
      box(c,x-3,y,162,10.8,i%2?'#142133':'#19293b')
      label(c,action,x+1,y+8.8,frost,9)
      label(c,key,630,y+8.8,ink,Math.min(9,148/key.length),'right')
    })
  }else if(rows.length===1){
    label(c,'SOLOFLUG',x,326,amber)
  }else{
    const dest=rows.find(a=>a.id===target)
    label(c,'ZIEL',x,326,amber)
    label(c,dest?.name.slice(0,15)||'Kein Ziel frei',x+38,326,dest?pilotInk(pilotColor(dest)):frost)
  }
  box(c,x-3,334,162,23,'#4a677c')
  box(c,x-2,335,160,21,keys?'#134155':'#1a2e43')
  box(c,x-2,335,160,.5,'#7292ac')
  label(c,'STEUERUNG',x+6,350,aqua,11)
  label(c,keys?'▼':'▲',624,350,aqua,13,'right')
  if(w.observer)return
  let left=5
  const widths=[63,96,56,70,102,69]
  upgrades.forEach((name,i)=>{
    const on=w.cursor===i,width=widths[i]-2,base=i===1?1:0
    const level=upgradeValue(w,i)+base,total=upgradeLimit(i)+base
    const disabled=on&&level>=total
    if(w.hint?.slot===i&&!p.dead)upgradeHint(c,w,left+width/2,disabled)
    const color=on?'#102136':level===total?'#64e5ac':level?aqua:frost
    box(c,left,341,width,17,disabled?'#a4a8ae':on?amber:'#081422ed')
    box(c,left,341,width,.5,disabled?'#e1e4e8':on?'#fff5b9':'#54647b')
    label(c,(i===1?guns[w.weapon]:name).toUpperCase(),left+4,352,on?'#111929':ink,10)
    label(c,level+'/'+total,left+width-4,352,color,10,'right')
    const step=(width-6)/total
    for(let j=0;j<total;j++)box(c,left+4+j*step,354,step-2,2,j<level?color:on?'#bc7931':'#34465a')
    left+=widths[i]
  })
  if(w.hint?.points)upgradeHint(c,w,W/2)
}
// Between game snapshots only the standings need to be repainted for a slide.
export function drawRanks(c,state,target,keys,cells=rankLayout(state,keys)){
  const {rows,settings:s}=state,box=hudBox
  const max=Math.max(1,...rows.map(a=>a.distance))
  box(c,W+7,147,162,keys?72:168,'#10121b')
  for(const {i,x:l,y,width,height,compact} of cells){
    const a=rows[i]
    const mine=a.slot===state.world.slot,focus=a.id===target&&!a.lock&&!a.dead
    box(c,l,y,width,height-1,mine?'#174158':focus?'#513724':i%2?'#101e2e':'#142536')
    box(c,l,y+height-1,width,1,'#10121b')
    const color=pilotColor(a)
    box(c,l,y,2,height-1,color)
    if(s.mode==='team')box(c,l+width-2,y,2,height-1,a.team?pink:aqua)
    const baseline=y+(keys?9:height<17?8:10)
    label(c,a.rank,l+4,baseline,frost,9)
    const wait=a.outAt!=null?'AUS':a.lock>0?a.lock+'s':a.lock?'AKT':a.dead?'KO':''
    box(c,l+17,baseline-8,14,9,'#081220')
    label(c,levelNumber(a.stage),l+24,baseline,ink,9,'center')
    if(focus)label(c,'›',l+31,baseline,amber,8)
    // Leave room for the chat tab along the right edge.
    const scoreX=622,scoreLeft=scoreX-4-String(a.value).length*6.3
    const end=compact?l+width-4:Math.min(l+101,scoreLeft)
    const room=(wait?end-22:compact?end:scoreLeft)-(l+36)
    const chars=Array.from(a.name??'')
    const limit=Math.max(1,Math.floor(room/5))
    const name=chars.length>limit&&a.bot>=0?shortLabel(a.name,true,limit):callsign(chars,limit)
    label(c,name,l+36,baseline,pilotInk(color),keys?9:10,'left',room/Math.max(1,Array.from(name).length))
    if(wait){
      box(c,end-20,baseline-8,20,9,'#301e31')
      label(c,wait,end-1,baseline,pink,9,'right')
    }
    if(!compact)label(c,a.value,scoreX,baseline,a.lives===1?pink:a.lives===0?frost:ink,10,'right')
    if(!keys){
      const unit=Math.min(1,(height-9)/9),track=y+height-1-5*unit
      box(c,l+3,track,156*a.distance/max,1,color+'90')
      for(const d of state.marks[a.slot])deathMark(c,l+6+Math.min(1,d/max)*150,track,unit)
    }
  }
}
function message(c,a,b){
  const box=hudBox
  box(c,73,137,318,76,'#08101bea')
  box(c,73,137,318,2,amber);box(c,73,211,318,2,amber)
  label(c,a,232,172,ink,23,'center')
  label(c,b,232,194,amber,12,'center')
}
function levelIntro(c,w,p,time){
  const start=time<0,left=start?-time:w.startIn
  if(!(left>1e-8))return
  const age=countdown-left,number=Math.ceil(left-1e-8)
  const [name,,accent]=levels[w.stage]
  const fade=Math.min(1,age/.14,left/.14)
  const zoom=1-.28*Math.max(0,1-age/.38)**3
  const pulse=Math.max(0,1-(number-left)/.58)**2
  c.save()
  c.translate(fieldScale(c)*232*(1-zoom),c.canvas.height/H*171*(1-zoom))
  c.scale(zoom,zoom)
  c.globalAlpha=fade
  hudBox(c,70,111,324,119,'#061322ed')
  hudBox(c,70,111,324,1,accent)
  hudBox(c,70,228,324,2,'#29415b')
  hudBox(c,70,228,324*age/countdown,2,accent)
  for(let i=0;i<4;i++)for(const d of [-1,1]){
    hudBox(c,230+d*(149-i*4),123+i*2,4,2,accent)
  }
  const title=start?p.name||'Galaxy Brawl':'Level completed.'
  label(c,title,232,131,accent,13,'center',266/Array.from(title).length)
  label(c,(start?'Level ':'Next Level: ')+levelNumber(w.stage),232,148,ink,12,'center')
  label(c,name.toUpperCase(),232,170,accent,22,'center')
  label(c,'START IN',232,186,ink,11,'center')
  label(c,number,232,215+6*pulse,amber,28+14*pulse,'center')
  c.restore()
}
// Step on the longer axis so even shallow diagonals have no gaps.
function railgun(c,x,y,angle,ready){
  const sx=Math.sin(angle),sy=Math.cos(angle),vertical=Math.abs(sy)>Math.abs(sx)
  const scale=Math.max(Math.abs(sx),Math.abs(sy))
  const layers=ready?[[3,'#ec234049'],[1,ready<6?'#ffcd85':'#ff7167ce']]:
    [[13,'#ff315438'],[7,'#ff3649aa'],[5,'#ff8432'],[3,'#fffada']]
  for(const [width,color] of layers){
    const r=(width-1)/2
    c.fillStyle=color
    for(let d=0;d<=Math.max(W,H);d++){
      const u=x+round(d*sx/scale),v=y+round(d*sy/scale)
      if(u<0||u>=W||v<0||v>=H)break
      if(vertical)c.fillRect(u-r,v,width,1)
      else c.fillRect(u,v-r,1,width)
    }
  }
  glow(c,x,y,ready?9:24,ready?'#ff6441bb':'#fffba5')
}
const cadence=[13,12,10,16,11,8,15,17,14,12]
const bossPose=(s,t)=>Math.floor(Math.max(0,t)*cadence[s]*bossFrames/16)%bossFrames
function poseFor(e,s,p,time){
  const [id,type,x,y]=e
  if(type==='turret')return (round(Math.atan2(p.x-x,p.y-y)*16/Math.PI)+32)%32
  if(type==='spinner')return Math.floor(time*15+id)%16
  if(type==='mine')return Math.floor(time*15+id)%8
  if(type==='wall')return Math.floor(time*11)%8
  if(type==='rock')return [0,4,8,12,16,20,24,28][id%8]
  if(type==='core'||type==='pod'||type==='guard')return bossPose(s,time)
  return e[9]||0
}
function enemyPart(c,draw,e,s,pose,core){
  const [,type,x,y]=e
  const flip=type==='pod'&&core&&x<core[2]&&(s===1||s===2)
  if(flip){c.save();c.translate(x*2,0);c.scale(-1,1)}
  if(draw===shadow)shadow(c,type,x,y,s,pose)
  else sprite(c,type,x,y,s,1,pose)
  if(flip)c.restore()
}

function damageSmoke(c,x,y,time,size){
  for(let i=0;i<8;i++){
    const t=(time*2.7+i/8)%1,a=x+Math.sin(i*12+time*5)*t*size,b=y+t*size*2
    const r=round(size*(.15+.32*t))
    ellipse(c,a,b,r+1,r+1,t<.18?'#f56921d0':t<.5?'#241b23ba':'#30293860')
    ellipse(c,a+r*.35,b-r*.3,r+1,r+1,t<.2?'#ffa72ca7':'#9e8d8032')
    if(t<.25)box(c,a,b,2,2,'#ffec92')
  }
}
function bossJets(c,stage,type,x,y,t){
  if(stage!==0&&stage!==8)return
  const guard=type==='guard'
  const u=guard?(stage===0?19:17):stage===0?27:20
  const v=guard?15:stage===0?24:40
  const span=guard?4:6
  for(const d of [-1,1]){
    const a=x+d*u,b=y-v
    const len=round((guard?10:17)+Math.sin(t*31+d)*2+Math.cos(t*17)*2)
    glow(c,a,b,span+8,'#5daaff86')
    for(let i=0;i<len;i++){
      const k=i/len,r=round(span*(1-k*.7))
      box(c,a-r,b-i,2*r+1,1,k<.21?'#bbfaffbf':k<.53?'#6daff788':k<.81?'#86aeee41':'#c3eff526')
      if(k<.55)for(const dx of [-2,2])box(c,a+dx,b-i,1,1,k<.25?'#efffff':'#9fe4ff9a')
    }
  }
}
// All boss bolts originate at the centre of their own component. The
// contracting charge and expanding muzzle flash follow the server's salvo.
function bossVolley(c,e,stage){
  const [,type,x,y,,,,,,,ready=8,since]=e
  const r=type==='core'?15:9
  const col=levels[stage][2]
  if(ready<8){
    const t=1-ready/8
    glow(c,x,y,5+r*t,col+'c9')
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3+t*1.6,d=r*(1-t)+2
      box(c,x+Math.cos(a)*d-1,y+Math.sin(a)*d-1,2,2,j%2?'#fffbd8':col)
    }
    if(ready<=3)ellipse(c,x,y,2,2,'#ffffe9')
  }
  if(since===undefined||since>=12)return
  const t=since/12
  c.save()
  c.globalAlpha=1-t
  glow(c,x,y,r*(1.55-t),'#ffb341c4')
  const length=round(r*(1-t))
  box(c,x-length,y,2*length+1,1,'#ffecb3')
  box(c,x,y-length,1,2*length+1,'#ffecb3')
  if(t<.5)ellipse(c,x,y,3,3,'#fffada')
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,d=4+r*t
    box(c,x+Math.cos(a)*d,y+Math.sin(a)*d,2,2,col)
  }
  c.restore()
}
function bossLights(c,stage,x,y,t,hp,pose){
  const phase=hp<.5?2:1,beat=(Math.sin(t*phase*5)+1)/2
  const col=levels[stage][2]
  if(stage===3||stage===9){
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4+t*phase
      box(c,x+Math.cos(a)*22-1,y+Math.sin(a)*22-1,2,2,col)
    }
  }
  if(stage===8){
    for(const lane of [-16,21]){
      for(let j=0;j<4;j++)box(c,x+lane-1,y+((t*28+j*14)%56)-28,2,3,'#fff6bb')
    }
  }else{
    const cy=[2,14,37,0,4,0,10,2,0,0][stage]
    const dx=stage===2?-3+round(3*Math.sin(pose*Math.PI*2/bossFrames))*3:[0,11,0,0,10,0,7,0,0,0][stage]
    const light=stage===2?'#c6ff8c':stage===3?'#ffc348':stage===0?'#ff6431':col
    const size=(stage===3?18:6)+beat*5
    glow(c,x+dx,y+cy,size,light+'95')
    if(stage!==2&&dx>0)glow(c,x-dx,y+cy,size,light+'95')
  }
}
const inset=12
export function cameraOffset(x){
  const travel=Math.max(0,Math.min(1,(x-15)/(W-30)))
  return inset-round(travel*2*inset)
}
function startWorld(c,dx){
  const scale=fieldScale(c)
  c.save()
  c.beginPath()
  c.rect(round(inset*scale),0,round((W-inset)*scale)-round(inset*scale),c.canvas.height)
  c.clip()
  c.translate(round(dx*scale),0)
}
function sideRails(c){
  for(const left of [true,false]){
    const x=left?0:W-inset
    box(c,x,0,inset,H,'#080e19')
    box(c,x+2,0,inset-4,H,'#152234')
    box(c,x+(left?inset-2:1),0,1,H,'#46617a')
    for(let y=4;y<H;y+=8){
      const length=(y-4)%40?3:6
      box(c,x+(left?inset-3-length:3),y,length,1,length===6?'#6589a0':'#32485f')
    }
  }
}
export function interpolateBots(previous,rows,t){
  if(!previous||t>=1)return rows
  return rows.map(a=>{
    if(a.bot<0||a.dead)return a
    const b=previous.find(p=>p.id===a.id)
    // Never draw a path through a respawn, sector change or Phantom jump.
    if(!b||b.dead||a.sector!==b.sector||Math.hypot(a.x-b.x,a.y-b.y)>42)return a
    return {...a,x:b.x+(a.x-b.x)*t,y:b.y+(a.y-b.y)*t,bank:round(2*(b.bank+(a.bank-b.bank)*t))/2}
  })
}
// Match the whole metre on the HUD. Different flight
// speeds almost never produce identical fractional distances.
export function alongside(a,p){
  return a.slot!==p.slot&&!p.dead&&!a.dead&&a.stage===p.stage&&a.sector===p.sector&&
    Math.floor(a.distance)===Math.floor(p.distance)
}
// Ships, callsigns and edge markers use the same timing in milliseconds.
const fadeInMs=150,fadeOutMs=260
const fadeOpacity=level=>level*level*(3-2*level)
// Keep a short sighting visible across metre boundaries. Travel along the
// same smooth curve in both directions so a renewed tie never resets opacity.
export function animateGhosts(motion,rows,p,now){
  const last=motion.time??now
  motion.time=now
  let moving=false
  const pilots=motion.pilots??=new Map()
  if(motion.slot!==p.slot||motion.sector!==p.sector||now<last)pilots.clear()
  motion.slot=p.slot
  motion.sector=p.sector
  for(const a of rows){
    const prev=pilots.get(a.slot)
    const tied=alongside(a,p)
    if(!tied&&!prev)continue
    if(p.dead||a.dead||a.stage!==p.stage||a.sector!==p.sector||
       Math.abs(a.distance-p.distance)>=waveDistance/2){
      pilots.delete(a.slot)
      continue
    }
    const fade=prev??{level:0}
    if(tied)fade.until=now+100
    const start=prev?last:now
    const turn=Math.max(start,Math.min(now,fade.until))
    const peak=Math.min(1,fade.level+(turn-start)/fadeInMs)
    fade.level=Math.max(0,peak-(now-turn)/fadeOutMs)
    fade.alpha=fadeOpacity(fade.level)
    if(!tied&&!fade.level)pilots.delete(a.slot)
    else{
      pilots.set(a.slot,fade)
      if(!tied||fade.level<1)moving=true
    }
  }
  return moving
}
// Preserve distinguishing suffixes when a squad shares a long prefix.
function callsign(chars,limit){
  if(chars.length<=limit)return chars.join('')
  if(limit<5)return chars.slice(-limit).join('')
  return chars.slice(0,limit-3).join('')+'…'+chars.slice(-2).join('')
}
function ghosts(c,hud,rows,p,target,dx,motion,bullets){
  const opacity=a=>motion?motion.pilots.get(a.slot)?.alpha??0:Number(alongside(a,p))
  const others=rows.filter(a=>opacity(a)>0).sort((a,b)=>
    Number(b.id===target)-Number(a.id===target)||a.slot-b.slot)
  if(!others.length)return
  const overlaps=(a,b)=>a!==b&&Math.abs(a.x-b.x)<23&&Math.abs(a.y-b.y)<24
  for(let i=others.length-1;i>=0;i--){
    const a=others[i]
    const density=1+others.reduce((sum,b)=>sum+(overlaps(a,b)?opacity(b):0),0)
    c.globalAlpha=opacity(a)*(a.id===target?.78:.67)/Math.sqrt(density)
    sprite(c,'ghost',a.x,a.y,a.ship,1,a.bank,pilotColor(a),a.stage)
  }
  c.globalAlpha=1
  // Keep individual callsigns legible when pilots share a launch position.
  const placed=[]
  for(const a of others){
    const stacked=overlaps(a,p)||others.some(b=>overlaps(a,b))
    const limit=stacked&&others.length>3?8:16
    const text=a.bot>=0?shortLabel(a.name,true,limit):callsign(Array.from(a.name),limit),color=pilotColor(a)
    const half=Math.ceil(text.length*2.85)+4+(stacked?7:0)
    const min=inset+half+2-dx,max=W-inset-half-2-dx
    const anchor=Math.max(min,Math.min(max,a.x))
    for(let i=0;i<48;i++){
      const y=a.y+(i%2?27:-25)+(i%2?1:-1)*Math.floor(i/2)*13
      if(y<39||y>(p.y<70?297:335)||y<55&&anchor+dx-half<91)continue
      const line=placed.filter(b=>Math.abs(b.y-y)<12)
      const x=[anchor,...line.flatMap(b=>[b.x-b.half-half-2,b.x+b.half+half+2])].find(x=>
        x>=min&&x<=max&&Math.abs(x-anchor)<=84&&
        !(Math.abs(x-p.x)<half+18&&Math.abs(y-p.y)<24)&&
        line.every(b=>Math.abs(b.x-x)>=half+b.half+2))
      if(x===undefined)continue
      placed.push({x,y,half})
      hud.save()
      hud.globalAlpha=opacity(a)
      hudBox(hud,x-half,y-8,half*2,11,'#08101cd9')
      hudBox(hud,x-half,y-8,1,11,color)
      // The local hull can completely cover a rival at the same coordinates.
      // Keep the actual position intact and put a miniature on the callsign.
      if(stacked){
        const scale=fieldScale(hud)
        hud.save()
        hud.imageSmoothingEnabled=false
        hud.globalAlpha*=.88
        const sy=hud.canvas.height/H
        sprite(hud,'ghost',(x-half+8)*scale,(y-3)*sy,a.ship,.32*Math.min(scale,sy),0,color,a.stage)
        hud.restore()
      }
      label(hud,text,x+(stacked?7:0),y,pilotInk(color),9,'center')
      hud.restore()
      break
    }
  }
  // The scene and high-resolution callsigns use separate canvases. Reveal
  // hostile rounds through the labels without moving the labels each frame.
  if(hud!==c&&placed.length){
    const sx=fieldScale(hud),sy=hud.canvas.height/H
    for(const [,kind,x,y] of bullets){
      const r=kind?12:5
      if(placed.some(a=>Math.abs(a.x-x)<a.half+r&&Math.abs(a.y-3-y)<6+r))
        hud.clearRect(Math.floor((x-r)*sx),Math.floor((y-r)*sy),Math.ceil((2*r+1)*sx),Math.ceil((2*r+1)*sy))
    }
  }
}
// One dark pixel around the original 7×7 core keeps it visible over lava and snow.
let bulletSprite
function makeBullet(){
  const c=bitmap(9,9)
  box(c,0,2,9,5,'#30112c')
  box(c,2,0,5,9,'#30112c')
  box(c,1,1,7,7,'#30112c')
  box(c,1,2,7,5,'#8a3515');box(c,2,1,5,7,'#d9580d')
  box(c,2,2,5,5,'#ffab16');box(c,3,3,3,3,'#fff180')
  box(c,4,1,1,7,'#fff0ab');box(c,1,4,7,1,'#fff0ab')
  return c.canvas
}
export function render(c,state,target,shake,hud=c,keys=null,ghostMotion=null,rankCells){
  if(hud!==c)hud.clearRect(0,0,hud.canvas.width,hud.canvas.height)
  const {world:w,rows,time}=state,p=rows.find(a=>a.slot===w.slot)
  const dx=cameraOffset(p.x)
  startWorld(c,dx)
  if(hud!==c)startWorld(hud,dx)
  if(shake&&w.fx.some(f=>f.type==='hit'&&f.t<.15))c.translate(round(Math.sin(time*236)*3),round(Math.cos(time*226)*3))
  const final=w.fx.find(f=>f.hull==='core')
  if(final&&shake){
    const amplitude=4*Math.max(0,1-Math.abs(final.t-.57)*2.5)
    c.translate(round(Math.sin(time*123)*amplitude),round(Math.cos(time*92)*amplitude))
  }
  const left=time<0?-time:w.startIn
  if(left){
    c.save()
    const zoom=1+.22*(left/countdown)**2
    c.translate(W/2*(1-zoom),H/2*(1-zoom))
    c.scale(zoom,zoom)
  }
  const shadowAlpha=environment(c,w,time)
  if(left)c.restore()
  speedLines(c,w,p,time)
  const core=w.enemies.find(a=>a[1]==='core')
  const poses=w.enemies.map(e=>poseFor(e,w.stage,p,Math.max(0,time)))
  if(!openSpace(w.stage)&&shadowAlpha>0){
    c.save()
    c.globalAlpha=shadowAlpha
    if(w.stage===0){
      c.beginPath()
      c.arc(-470,round(w.scroll*.29)-30,813,0,2*Math.PI)
      c.clip()
    }
    w.enemies.forEach((e,i)=>enemyPart(c,shadow,e,w.stage,poses[i],core))
    if(!p.dead)shadow(c,'player',p.x,p.y,p.ship,p.bank)
    c.restore()
  }
  ghosts(c,hud,rows,p,target,dx,ghostMotion,w.bullets)
  for(const f of w.fx)if(f.hull)breakup(c,f,w.stage,bossPose(w.stage,time-f.t))
  if(core&&[5,7].includes(w.stage)){
    for(const [,type,x,y] of w.enemies)if(type==='pod'){
      for(let j=0;j<36;j++){
        const k=j/36
        const u=core[2]+(x-core[2])*k,v=core[3]+(y-core[3])*k+Math.sin(Math.PI*k)*Math.sin(time*3+5*k)*6
        box(c,u-3,v-3,7,7,'#261e22')
        box(c,u-2,v-2,5,4,w.stage===5?'#687c2f':'#a33242')
        box(c,u-1,v-2,3,1,w.stage===5?'#98ac54':'#d77366')
        if(j%5===0)box(c,u-1,v-3,2,6,'#25131a98')
        if((j+Math.floor(time*34))%17===0)box(c,u,v-1,2,2,'#ffcc7c')
      }
    }
  }
  for(const [i,e] of w.enemies.entries()){
    const [id,type,x,y,width,height,hp,max,flash,,ready=8]=e
    if(type==='sniper'&&e[11]!==undefined)railgun(c,x,y+railMuzzle,e[11],ready)
    if(type==='core'||type==='guard')bossJets(c,w.stage,type,x,y,time)
    wake(c,e,time)
    if(flash&&shake)c.filter=type==='core'||type==='guard'?'brightness(1.24)':'brightness(1.6)'
    enemyPart(c,sprite,e,w.stage,poses[i],core)
    if(flash)c.filter='none'
    if(type==='core'){
      bossLights(c,w.stage,x,y,time,hp/max,poses[i])
      if(hp/max<=.8)hullDamage(c,x,y,w.stage,poses[i],hp/max,time)
    }
    if(e[11]==='bonus'||e[11]==='weapon'){
      const weapon=e[11]==='weapon',color=weapon?'#70ffc3':amber
      glow(c,x,y,23,color+'73')
      for(const d of [-1,1]){
        box(c,x+d*14,y-7,2,14,color)
        for(const j of [-1,1])box(c,x+d*12-1,y+j*7,4,2,color)
      }
      const text=weapon?'WAFFE +1':'BONUS'
      const top=y<65?y+13:y-22
      box(c,x-25,top,50,12,'#071323dc')
      label(c,text,x,top+9,color,9,'center')
    }
    if(type==='mine')glow(c,x,y,7+Math.sin(time*9+id)*4,'#ff7b32df')
    if(type==='guard'||type==='core'||type==='pod')bossVolley(c,e,w.stage)
    else fittings(c,e,poses[i],time)
    if(hp/max<.35&&type!=='rock'){
      const rear=lateralJets[type]?Math.sign(poses[i]):1
      damageSmoke(c,x-rear*width*.48,y+height*.3,time+id,Math.min(11,width*.42))
    }
    if(type==='pod')gauge(hud,x-13,y-22,26,2,e[6]/e[7],pink)
  }
  if(final)detonation(c,final)
  // Keep the fireball behind the pilot. Only the strongest nearby blast
  // lights the fuselage, even in a chain reaction.
  let source,strength=0
  for(const f of w.fx){
    if(f===final||(f.type!=='boom'&&f.type!=='hit'))continue
    blast(c,f)
    if(!shake||p.dead||f.t>=.36)continue
    const reach=24+f.size*1.6
    const light=(1-f.t/.36)*(1-Math.hypot(f.x-p.x,f.y-p.y)/reach)
    if(light>strength){source=f;strength=light}
  }
  for(const item of w.items){
    if(item.type==='salvage')salvageLabel(hud,item,w)
    else if(w.effect===7){
      const gap=Math.hypot(item.x-p.x,item.y-p.y)
      if(gap<118){
        const phase=(time*2.7)%1
        for(let i=0;i<3;i++){
          const r=(phase+i)/3
          box(c,p.x+r*(item.x-p.x),p.y+r*(item.y-p.y),2,2,'#ee91ffb0')
        }
      }
    }
    pickup(c,item,time)
  }
  for(const f of w.fx)if(f.type==='special')launch(c,f,p,w.stage)
  rocketTrails(c,w,time)
  let clusters,locks
  for(const shot of w.shots){
    const [,kind,x,y,heading]=shot
    if(kind===seekerKind){
      const [,,,,,tx,ty,tw,th]=shot
      locks??=new Set()
      const key=ty*1024+tx
      if(tx!==undefined&&!locks.has(key)){
        locks.add(key)
        seekerLock(c,tx,ty,tw,th,time)
      }
      seekerRound(c,x,y,heading,time)
    }else if(shot.length===6)primaryRound(c,kind,x,y,heading,shot[5],time)
    else if(heading===undefined)ordnance(c,kind,x,y,time)
    else if(kind===3){
      clusters??=new Map()
      const key=y*1024+x,group=clusters.get(key)
      if(group)group.count++
      else clusters.set(key,{x,y,heading,count:1})
    }else specialRound(c,kind,x,y,heading,time)
  }
  if(clusters)for(const m of clusters.values())specialRound(c,3,m.x,m.y,m.heading,time,m.count)
  if(!p.dead){
    for(const d of w.trail){box(c,d.x-4,d.y-4,9,9,'#6895ab');box(c,d.x-2,d.y-3,5,6,aqua)}
    const {x,y,bank=0}=p
    if(!w.slow)exhaust(c,x,y,bank,p.ship,time)
    if(w.hp<ships[p.ship].hp*lowEnergy)damageSmoke(c,x+jets[p.ship],y+12,time,8)
    if(w.safe&&Math.sin(time*37)>0)c.globalAlpha=.55
    sprite(c,'player',x,y,p.ship,1,bank,pilotColor(p),w.stage)
    if(source)blastLight(c,p,w.stage,pilotColor(p),source,strength)
    controls(c,x,y,bank,p.ship,time,w.slow)
    if(w.up[1]===weaponLevels-1)gunPods(c,x,y,bank,w.weapon,time,w.muzzle)
    c.globalAlpha=1
    for(const f of w.fx)if(f.type==='installed')installed(c,p,w,f)
    for(const [,kind,u,v] of w.shots){
      if(kind!==w.weapon||v>y-7||v<y-25||Math.abs(u-x)>13)continue
      glow(c,u,v,w.up[1]===weaponLevels-1?9:6,kind===1?'#81d6ffda':'#ffce87d6')
    }
  }
  if(w.pending)attackFlight(c,p,rows,w.pending,false,dx)
  if(w.outgoing)attackFlight(c,p,rows,w.outgoing,true,dx)
  for(const f of w.fx){
    if(f.type==='seekers'){
      if(f.t<.15)glow(c,f.x,f.y-7,18*(1-f.t/.15),lockColor)
      continue
    }
    if(f.type==='boom'||f.type==='hit'||f.type==='installed'||f===final||f.type==='ground'||f.type==='special'||f.type==='formation'||f.type==='arcade'||f.type==='maximum')continue
    blast(c,f)
    if(f.pickup==='teleport'||f.pickup==='cash'){
      const text=f.pickup==='cash'?'+'+cashPoints:'+'+waveDistance+' m'
      const x=Math.max(inset+26-dx,Math.min(W-inset-26-dx,f.x)),y=Math.max(45,f.y-26-36*f.t)
      hudBox(hud,x-24,y-10,48,13,'#080c1ae0')
      label(hud,text,x,y,pickupColor(f.pickup),11,'center')
    }
  }
  for(const [id,homing,x,y] of w.bullets){
    if(homing===2){scrap(c,id,x,y,time);continue}
    if(homing){
      box(c,x-2,y-9,5,8,'#281c2e')
      box(c,x-1,y-11,3,6,'#ff722a')
      box(c,x,y-10,1,5,'#fff8b6')
      for(const d of [-1,1])box(c,x+d*4-1,y-7,3,5,pink)
    }
    bulletSprite??=makeBullet()
    c.drawImage(bulletSprite,round(x)-4,round(y)-4)
  }
  if(w.shade>0){
    c.globalAlpha=w.shade*w.shade*(3-2*w.shade)
    const phase=w.shadePhase??0
    for(let i=0;i<8;i++){
      const angle=phase+i*2.4+.42*Math.sin(time*.67+i)
      const radius=.48+.48*(i%3)/2
      const x=W/2+Math.cos(angle)*W*.45*radius
      const y=H/2+Math.sin(angle)*H*.43*radius
      glow(c,x,y,112+8*Math.sin(time*.8+i),'#040511')
    }
  }
  for(const [type,x,y,hp,hitAt,,earned] of w.ground||[]){
    const age=time-hitAt
    if(hp||age>=1||age<0||y<0||y>340)continue
    const baseline=Math.max(26,y-11-age*24)
    const points='+'+(earned??structures[type].points)
    label(c,points,x+1,baseline+1,'#301623',11,'center')
    label(c,points,x,baseline,amber,11,'center')
  }
  c.restore()
  if(hud!==c)hud.restore()
  sideRails(c)
  overlay(hud,state,p,target,keys,dx)
  drawRanks(hud,state,target,keys,rankCells)
  if(state.freeze!==undefined)finishFrame(hud,state.freeze,state.settings.mode)
}
const debuffText=['Steuerung umgekehrt','Waffen blockiert','Gegner im Anflug','Tempo -52 %','Upgrade verloren','Sicht eingeschränkt','Zielverfolgung','Extras weichen aus','Träge Steuerung','Trümmern ausweichen','Unregelmäßiges Feuer']
const secondsLeft=left=>(Math.ceil(left*10-1e-8)/10).toFixed(1).replace('.',',')+' s'
// The combat area only gets a cue inside the two non-playable rails.
function alarmRails(c,w){
  const flight=w.pending
  if(!flight&&!w.alert)return
  const t=flight?flight.t:w.alert.t
  const color=flight?amber:pink
  const reduced=globalThis.LANcadeMotion?.matches
  c.save()
  c.globalAlpha=reduced?.7:.35+.6*Math.max(0,1-t/.4)
  for(const x of [2,W-inset+2]){
    hudBox(c,x,44,8,262,color)
    for(const y of [65,175,285]){
      hudBox(c,x+3,y,2,7,'#210f1a')
      hudBox(c,x+3,y+9,2,2,'#210f1a')
    }
  }
  c.restore()
}
const shortName=(name,limit)=>Array.from(name||'').slice(0,limit).join('')
export function borderNotice(w,ahead,selected){
  if(!ahead){
    if(w.targetRefused)return {title:'ZIEL NICHT VERFÜGBAR',detail:'Ladung behalten',color:amber}
    const send=w.outgoing
    if(send?.kind!=null)return {title:attacks[send.kind].toUpperCase(),detail:'→ '+send.name,color:aqua,fill:1-send.t}
    if(selected&&!selected.dead&&!selected.lock)
      return {title:'ZIEL GEWÄHLT',detail:selected.name,color:pilotInk(pilotColor(selected))}
    return
  }
  if(w.pending){
    const {from,t}=w.pending
    return {title:'! SABOTAGE',detail:'Von '+shortName(from,20),color:amber,time:secondsLeft(1-t),fill:1-t}
  }
  const tracking=w.missiles?.length?Math.max(...w.missiles):0
  const kind=w.alert?.kind??(w.effect>=0?w.effect:w.missiles?.length?6:w.theft?4:w.reinforcements?2:-1)
  if(kind<0)return
  const duration=kind===6&&tracking?trackingTime:debuffDuration[kind]
  const left=kind===6?tracking:w.afflicted
  const from=w.alert?.from||w.attacker
  let detail=debuffText[kind]
  if(kind===4)detail=w.theft||detail
  if(kind===6&&!tracking)detail=w.missiles?.length?'Geradeausflug':'Verfolgung beendet'
  if(kind===2)detail=w.reinforcements+' zusätzliche Gegner'
  // Preserve the full explanation and timer. Only shorten the callsign.
  if(from)detail=shortName(from,Math.max(3,24-detail.length))+' · '+detail
  return {title:attacks[kind].toUpperCase(),detail,color:pink,
    time:duration?secondsLeft(left):'',fill:duration?left/duration:undefined}
}
function borderStatus(c,w,ahead,count,selected){
  const info=borderNotice(w,ahead,selected)
  const dir=ahead?1:-1
  for(let j=0;j<5;j++)for(const d of [-1,1]){
    hudBox(c,W+12+d*j,(info?9:17)+dir*(j-2),2,2,aqua)
  }
  label(c,count,info?W+12:631,info?29:23,count?ink:'#506d86',info?11:14,info?'center':'right')
  if(!info){
    label(c,ahead?'VORAUS':'HINTER DIR',W+26,22,frost,11)
    return
  }
  const {title,detail,time,color,fill}=info
  hudBox(c,W+25,1,151,34,ahead?'#281826':'#102b39')
  hudBox(c,W+25,1,2,34,color)
  label(c,title,W+33,14,color,10,'left',(time?99:140)/title.length)
  if(time)label(c,time,635,14,ink,10,'right')
  label(c,detail,W+33,28,ink,9,'left',140/Array.from(detail).length)
  if(fill!=null)hudBox(c,W+27,33,149*Math.max(0,Math.min(1,fill)),2,color)
}
function warnings(c,w,y,wall){
  alarmRails(c,w)
  if(wall){
    hudBox(c,95,y,274,17,'#400c19f7')
    label(c,'BLOCKADE · KONTAKT TÖDLICH',232,y+13,'#ffdd9c',12,'center')
    y+=18
  }
  if(w.notice){
    hudBox(c,92,y,280,18,'#101929eb')
    label(c,w.notice,232,y+13,amber,11,'center')
    y+=20
  }
  return y
}
// Keep the line of fire, nearby enemy rounds and the ship silhouette clear.
export function specialPosition(w,x,y,dx){
  for(const [l,t] of [[x+22,y-8],[x-130,y-8],[x-54,y+26],[x-54,y-42]]){
    if(l<inset+2||l+108>W-inset-2||t<45||t+16>323)continue
    const overlaps=([,,px,py,width=12,height=12])=>
      px+dx+width/2>=l-3&&px+dx-width/2<=l+111&&py+height/2>=t-3&&py-height/2<=t+19
    if(!w.bullets.some(overlaps)&&!w.enemies.some(overlaps))return [l,t]
  }
}
function specialNotice(c,hint,w,p,dx){
  const x=round(p.x+dx),y=round(p.y)
  if(hint.pending){
    for(const d of [-1,1]){
      const l=x+19*d
      hudBox(c,l,y-5,1,11,ink)
      for(const t of [y-5,y+5])hudBox(c,l-(d>0?3:0),t,4,1,ink)
    }
    return
  }
  const jam=hint.reason==='jam',color=jam?pink:amber
  const pos=specialPosition(w,x,y,dx)
  const [l,t]=pos??[W+91,93]
  const text=(jam?(pos?'Waffen aus ':'STOP '):pos?'Spezial in ':'In ')+secondsLeft(hint.left)
  c.save()
  c.globalAlpha=hint.alpha
  hudBox(c,l,t,pos?108:76,pos?16:12,'#101929f5')
  hudBox(c,l,t,2,pos?16:12,color)
  const cy=t+(pos?8:6)
  hudBox(c,l+7,cy-5,5,6,color)
  hudBox(c,l+8,cy-4,3,4,'#101929')
  hudBox(c,l+5,cy-1,9,6,color)
  hudBox(c,l+9,cy,1,3,'#101929')
  label(c,text,l+17,cy+4,color,pos?10:9,'left',(pos?89:57)/text.length)
  c.restore()
}
function passNotice(c,event,rows,y,final){
  const other=rows.find(p=>p.slot===event.slot)
  if(!other)return y
  const color=pilotColor(other),ahead=event.ahead
  const text=other.name+(event.more?' +'+event.more:'')
  const left=round(232-(100+Math.min(140,text.length*7))/2)
  c.save()
  c.globalAlpha=Math.min(1,(1.65-event.t)*3)
  if(final){
    const color=ahead?'#65f7ae':pink
    const shift=round(4*Math.sin(event.t*13))
    hudBox(c,left-1,y-1,466-2*left,20,color)
    for(const d of [-1,1])for(let i=0;i<6;i++)hudBox(c,232+d*(240-left+shift+i),y+2+i,2,14-i*2,color)
  }
  hudBox(c,left,y,464-2*left,18,'#071522ed')
  hudBox(c,left,y,2,18,color)
  for(let i=0;i<5;i++)hudBox(c,left+13-i,y+(ahead?5+i:11-i),i*2+1,2,ahead?'#65f7ae':pink)
  label(c,ahead?'ÜBERHOLT':'ÜBERHOLT VON',left+23,y+13,ink,9)
  label(c,text,left+94,y+13,pilotInk(color),11,'left',140/text.length)
  c.restore()
  return y+20
}
const band=36
// Subtract the minimum pitch, then pool out-of-order neighbors. A cluster
// stays centered on the pilots unless the edge of the playfield pushes it in.
function separatedCenters(sorted,step){
  const margin=6,runs=[],centers=[]
  for(const [i,m] of sorted.entries()){
    let sum=m.pin-i*step,count=1
    while(runs.length&&runs.at(-1).mean>sum/count){
      const prev=runs.pop()
      sum+=prev.sum
      count+=prev.count
    }
    runs.push({sum,count,mean:sum/count})
  }
  const end=W-1-margin-(sorted.length-1)*step
  let i=0
  for(const {count,mean} of runs){
    const start=Math.max(margin,Math.min(end,mean))
    for(let n=0;n<count;n++,i++)centers.push(start+i*step)
  }
  return centers
}
// A pass can leave a fading marker on one edge while the other fades in.
const edgeKey=(slot,ahead)=>slot*2+Number(ahead)
function spreadArrows(group,previous){
  const last=m=>previous?.get(edgeKey(m.a.slot,m.ahead))?.goal??m.pin
  group.sort((a,b)=>a.pin-b.pin||last(a)-last(b)||a.a.slot-b.a.slot)
  const centers=separatedCenters(group,8)
  group.forEach((m,i)=>{m.pin=round(centers[i])})
  for(const [i,m] of group.entries()){
    const left=group[i-1]?.pin??-Infinity,right=group[i+1]?.pin??Infinity
    m.radius=Math.min(5,Math.floor(Math.min(m.pin-left,right-m.pin)/2)-1)
  }
}
// The visible arrow order determines the destination slots on each border.
function orderCaptions(markers){
  markers.sort((a,b)=>Number(b.ahead)-Number(a.ahead)||a.pin-b.pin||a.a.slot-b.a.slot)
  let index=0
  for(const [i,m] of markers.entries()){
    if(i&&markers[i-1].ahead!==m.ahead)index=0
    m.x=m.left+index++*m.pitch
    m.captionX=m.x
  }
}
export function edgeMarkers(rows,p,team,previous,{elapsed,now,ghostMotion}={}){
  const markers=[],dx=cameraOffset(p.x)
  const rivals=rows.filter(a=>a.outAt==null&&a.slot!==p.slot&&(!team||a.team!==p.team))
  for(const ahead of [true,false]){
    const group=[]
    for(const a of rivals){
      // Fractional distances can straddle consecutive metre boundaries on
      // alternating frames. Respect the ship's short hold through those gaps.
      const delta=a.distance-p.distance
      const held=Math.abs(delta)<1&&ghostMotion?.pilots?.get(a.slot)?.until>now
      const live=!held&&!alongside(a,p)&&(ahead?delta>0:delta<0)
      const old=previous?.get(edgeKey(a.slot,ahead))
      let level=live?1:0
      if(elapsed!=null&&elapsed>=0){
        // Integrate the previous interval before changing direction. Reversing
        // halfway through a fade continues from the opacity already on screen.
        level=old?Math.max(0,Math.min(1,old.level+elapsed/(old.live?fadeInMs:-fadeOutMs))):0
      }
      if(!live&&!level)continue
      const gap=live?Math.abs(delta):old.gap
      group.push({a,ahead,live,level,alpha:fadeOpacity(level),gap,pin:round(a.x+dx),entered:old?.entered??now??0})
    }
    if(!group.length)continue
    // Reserve outgoing labels until fully transparent, even in a full lobby.
    const pitch=Math.min(108,Math.floor((W-5)/group.length))
    const spacing=group.length>9?2:3
    const width=pitch-spacing,left=round((W-group.length*pitch+spacing)/2)
    const size=width<70?9:width<95?10:11
    const limit=Math.floor((width-7)/4)
    for(const marker of group){
      const {a,gap}=marker
      let metres=gap<1?'<1 m':round(gap)+' m'
      if(width<76)metres=metres.replace(' ','')
      const chars=Array.from(a.name)
      const room=Math.max(1,limit-metres.length)
      // Preserve the distinguishing number of a short AI callsign.
      let name=chars.slice(0,room).join('')
      if(chars.length>room&&/\d$/.test(a.name)){
        const suffix=a.name.match(/\d+$/)[0].slice(-room)
        name=chars.slice(0,room-suffix.length).join('').trimEnd()+suffix
      }
      const advance=Math.min(size*.626,(width-7)/(Array.from(name).length+metres.length))
      Object.assign(marker,{left,pitch,width,size,advance,name,metres})
    }
    spreadArrows(group,previous)
    markers.push(...group)
  }
  orderCaptions(markers)
  return markers
}
// Track the centre when the number of labels changes.
function slideCaption(m,prev,state,now){
  const target=m.x+m.width/2
  state.slide=slideTo(prev?.slide,target,now)
  const center=state.slide.position
  m.captionX=Math.max(0,Math.min(W-m.width,center-m.width/2))
  return center!==target
}
// Follow the separated positions by pilot, independent of caption order.
// Two cascaded 32 ms filters give a smooth start and stop at any refresh rate.
export function animateArrows(motion,markers,now){
  const elapsed=now-(motion.time??now)
  const z=elapsed/32,decay=Math.exp(-z)
  const next=new Map()
  let moving=false
  for(const m of markers){
    const key=edgeKey(m.a.slot,m.ahead),goal=m.pin,prev=motion.pilots?.get(key)
    let lead=goal
    if(prev&&elapsed>=0&&elapsed<250){
      lead=goal+(prev.lead-goal)*decay
      m.pin=goal+(prev.pin-goal+(prev.lead-goal)*z)*decay
      if(Math.abs(m.pin-goal)<.05&&Math.abs(lead-goal)<.05)m.pin=lead=goal
      else moving=true
    }
    const {level=1,live=true,gap}=m
    if(!live||level<1)moving=true
    next.set(key,{goal,lead,pin:m.pin,level,live,gap})
  }
  orderCaptions(markers)
  for(const m of markers){
    if(!Number.isFinite(m.x))continue
    const key=edgeKey(m.a.slot,m.ahead)
    const prev=elapsed>=0&&elapsed<250?motion.pilots?.get(key):null
    const state=next.get(key)
    state.entered=m.entered
    if(slideCaption(m,prev,state,now))moving=true
  }
  motion.time=now
  motion.pilots=next
  return moving
}
// Rasterize one span per physical scanline to keep shallow lines continuous.
function connector(c,pin,anchor,ahead,color){
  const sx=fieldScale(c),sy=c.canvas.height/band
  const x0=round((pin+.5)*sx),x1=round(anchor*sx)
  const y0=round((ahead?29:7)*sy)-(ahead?1:0),y1=round(18*sy)-(ahead?1:0)
  const steps=Math.abs(y1-y0),dir=ahead?-1:1,stroke=Math.max(1,round(.7*sx))
  c.fillStyle=color
  let x=x0
  for(let i=1;i<=steps;i++){
    const t=i/steps
    const next=round(x0+(x1-x0)*t*t*(3-2*t))
    c.fillRect(Math.min(x,next)-Math.floor(stroke/2),y0+dir*(i-1),Math.abs(next-x)+stroke,1)
    x=next
  }
}
function drawTriangles(c,group,ahead){
  const centers=separatedCenters(group,1)
  for(const [i,{a,radius,captionX,name,advance,alpha}] of group.entries()){
    c.save()
    c.globalAlpha=alpha
    const pin=centers[i]
    const color=pilotColor(a)
    const left=i?(centers[i-1]+pin+1)/2:0
    const right=i+1<group.length?(pin+centers[i+1]+1)/2:W
    const anchor=captionX+3+Array.from(name).length*advance/2
    connector(c,pin,anchor,ahead,color)
    hudBox(c,anchor-1.5,ahead?17:18,3,1,color)
    for(let j=0;j<=6;j++){
      const r=round(radius*j/6),start=Math.max(left,pin-r)
      hudBox(c,start,ahead?band-7+j:6-j,Math.min(right,pin+r+1)-start,1,color)
    }
    c.restore()
  }
}
export function drawBorders(borders,state,motion,now,ghostMotion,selected){
  const p=state.rows.find(a=>a.slot===state.world.slot)
  const elapsed=motion?.time==null?null:now-motion.time
  const markers=edgeMarkers(state.rows,p,state.settings.mode==='team',motion?.pilots,{elapsed,now,ghostMotion})
  const moving=motion&&animateArrows(motion,markers,now)
  for(const [index,c] of borders.entries()){
    c.logicalHeight=band
    const ahead=index===0,edge=ahead?band-1:0
    const group=markers.filter(m=>m.ahead===ahead)
    hudBox(c,0,0,640,band,'#08101d')
    hudBox(c,0,edge,W,1,'#426079')
    for(let x=8;x<W;x+=8){
      const h=(x-8)%32?2:4
      hudBox(c,x,ahead?edge-h:1,1,h,'#233c52')
    }
    hudBox(c,W,0,640-W,band,'#111f31')
    hudBox(c,W,edge,640-W,1,'#3b5166')
    borderStatus(c,!ahead&&state.world.observer?state.world.observer:state.world,ahead,group.filter(m=>m.live).length,selected)
    const y=ahead?1:18
    // Keep the stacking order stable through a crossing. Newly appearing
    // cards slide out from behind existing ones as space opens up.
    const cards=group.slice().sort((a,b)=>b.entered-a.entered||a.a.slot-b.a.slot)
    for(const {a,captionX:x,width,name,metres,size,advance,alpha} of cards){
      const color=pilotColor(a)
      c.save()
      hudBox(c,x-1,y,width+2,17,'#08101d')
      c.globalAlpha=alpha*(a.dead?.62:1)
      hudBox(c,x,y,width,17,'#142337')
      hudBox(c,x,y,1,17,color)
      label(c,name,x+3,y+12,pilotInk(color),size,'left',advance)
      label(c,metres,x+width-2,y+12,ink,size,'right',advance)
      c.restore()
    }
    drawTriangles(c,group,ahead)
  }
  return moving
}
// Compare the places actually shown to this pilot. A pass event can involve
// several pilots or a tie without changing the displayed number.
const positions=new WeakMap()
function positionBadge(c,p,count,time){
  let prev=positions.get(c)
  if(!prev||prev.slot!==p.slot||time<prev.time||time<0){
    prev={slot:p.slot,rank:p.rank,changed:-Infinity}
    positions.set(c,prev)
  }
  if(prev.rank!==p.rank){
    prev.up=p.rank<prev.rank
    prev.changed=time
    prev.rank=p.rank
  }
  prev.time=time
  const age=time-prev.changed,active=age<.9
  const accent=prev.up?'#54ff99':'#ff5166'
  const flash=active&&age%.45<.27
  const color=flash?accent:ink
  hudBox(c,3,3,87,26,'#050d1ce6')
  if(flash)hudBox(c,3,3,87,26,prev.up?'#13be623d':'#fa273c42')
  hudBox(c,3,28,87,1,active?accent:'#56748c')
  if(active){
    for(let i=0;i<6;i++)hudBox(c,15-i,prev.up?9+i:20-i,2+2*i,1,accent)
    hudBox(c,14,prev.up?15:10,4,5,accent)
  }else{
    for(let j=0;j<3;j++)for(let i=0;i<4;i++)hudBox(c,9+i*3,11+j*3,3,3,(i+j)%2?'#324861':ink)
  }
  label(c,p.rank,41,26,'#284259',23,'center')
  label(c,p.rank,41,24,color,23,'center')
  label(c,'/ '+count,86,22,frost,11,'right')
}
function finalRival(c,state,p,y,left){
  const mode=state.settings.mode
  const others=state.rows.filter(a=>a.slot!==p.slot&&(mode!=='team'||a.team!==p.team))
  const rival=others.filter(a=>a.rank<p.rank).at(-1)??others[0]
  if(!rival&&left<28)return y
  const next=y+18
  hudBox(c,109,y,246,16,'#111424ef')
  if(!rival||left>=28){
    label(c,'FINALE · 30 SEKUNDEN',232,y+12,amber,11,'center')
  }else{
    const diff=p.value-rival.value
    const gap=mode==='boss'&&!diff?p.score-rival.score:diff
    const unit=mode==='boss'&&diff?' B':' P'
    const text=gap?(gap>0?'+':'')+gap+unit:'GLEICHAUF'
    hudBox(c,109,y,3,16,pilotColor(rival))
    label(c,'#'+rival.rank+' '+rival.name.slice(0,16),117,y+12,pilotInk(pilotColor(rival)),10)
    label(c,text,349,y+12,gap<0?pink:'#70ffc3',10,'right')
  }
  return next
}
function overlay(c,state,p,target,keys,dx){
  const {world:w,time}=state,box=hudBox
  const multi=state.rows.length>1
  const big=w.enemies.find(a=>a[1]==='guard'||a[1]==='core')
  // Keep the entire upper flight path usable, including both cropped corners.
  const high=!p.dead&&p.y<70
  c.save()
  if(high&&p.x+dx<115)c.translate(0,round(288*c.canvas.height/H))
  if(multi)positionBadge(c,p,state.settings.mode==='team'?2:state.rows.length,time)
  if(!big){
    const y=multi?29:3
    box(c,3,y,87,14,'#030815b0')
    label(c,'S'+levelNumber(w.stage)+'  '+Math.floor(p.distance)+' m',8,y+11,ink)
  }
  c.restore()
  c.save()
  if(high&&p.x+dx>347)c.translate(0,round(288*c.canvas.height/H))
  box(c,372,3,90,25,'#030815c0')
  label(c,'Geschwindigkeit',417,13,ink,9,'center')
  const velocity=time<0?0:w.speed??throttle(p.y)
  const speed=speedPercent(velocity),bonus=speedBonus(state.settings.mode,velocity)
  label(c,speed+' %',417,25,speed>100?amber:aqua,12,'center')
  if(bonus){
    box(c,372,28,90,14,'#173329ec')
    label(c,'PUNKTE +'+bonus+' %',417,39,'#70ffc3',10,'center')
  }
  c.restore()
  const leftTime=secondsRemaining(state.settings,time)
  const wall=w.enemies.some(([,type,,y])=>type==='wall'&&y>=-17&&y<100)
  const maximum=w.fx.find(f=>f.type==='maximum')
  const maxed=maximum&&w.up[1]===weaponLevels-1&&!p.dead
  const height=(big?22:0)+(wall?18:0)+(w.notice?20:0)+(leftTime<=30?18:0)+(w.pass?21:0)+(maxed?23:0)
  const lower=!p.dead&&p.y<height+26&&p.x+dx>68&&p.x+dx<396
  let top=lower?335-height:2
  if(big){
    box(c,95,top,274,20,'#0b1528de')
    label(c,(w.boss===1?'Vorhut · '+vanguard[w.stage]:levels[w.stage][1]).toUpperCase(),232,top+11,ink,10,'center')
    gauge(c,102,top+14,260,4,big[6]/big[7],pink)
    top+=22
  }
  top=warnings(c,w,top,wall)
  if(leftTime<=30)top=finalRival(c,state,p,top,leftTime)
  if(w.pass)top=passNotice(c,w.pass,state.rows,top,leftTime<=15)
  if(maxed){
    maximumBanner(c,top,w.weapon,maximum.t)
    top+=23
  }
  arcadeBonuses(c,w.fx,dx,lower?2:top)
  if(w.gap!=null){
    // The tightest obstacles leave 66 - 19 - 6 = 41 pixels per side.
    // Indicate the route, not a promise of immunity from enemy fire.
    const x=w.gap+dx
    box(c,x-41,0,82,3,'#062331')
    box(c,x-40,0,80,2,aqua)
    for(const d of [-1,1]){
      for(let j=0;j<2;j++)for(let i=-3;i<=3;i++)
        box(c,x+d*(33-j*6+Math.abs(i)),4+i,3,1,ink)
      for(let j=0;j<5;j++)box(c,x+d*(44+j*5),0,3,3,amber)
    }
  }
  for(const e of w.enemies){
    if(!lateralJets[e[1]])continue
    const dir=Math.sign(e[9]),y=e[3]
    const distance=dir>0?inset-e[2]-dx:e[2]+dx-W+inset
    if(distance<=0||distance>156)continue
    const rail=dir>0?0:W-1
    box(c,dir>0?0:W-12,y-10,12,21,'#400f1b')
    const pulse=round(2*Math.sin(time*12))
    for(let i=0;i<2;i++)for(let j=-5;j<=5;j++){
      const x=rail+dir*(8+pulse+6*i-Math.abs(j))
      box(c,x,y+j,2,1,i?amber:pink)
    }
  }
  for(const [,type,worldX,y] of w.enemies){
    if(type!=='raider'||y<H-14)continue
    const x=Math.max(inset+12,Math.min(W-inset-12,worldX+dx))
    box(c,x-12,320,24,19,'#2c111cea')
    for(let i=0;i<2;i++)for(let j=0;j<7;j++){
      const color=Math.sin(time*14+i*3)>0?amber:pink
      box(c,x-j-1,322+j+7*i,3,2,color)
      box(c,x+j-1,322+j+7*i,3,2,color)
    }
  }
  if(p.outAt!=null)message(c,'AUSGESCHIEDEN','Survival · '+clock(p.outAt))
  else if(p.dead){
    const cause={wall:'Blockade',rock:'Asteroid',mine:'Mine',collision:'Gegner',Schrottregen:'Schrottregen'}[w.cause]
    message(c,'SCHIFF ZERSTÖRT',(cause?cause+' · ':'')+'Wiedereinstieg in '+p.dead+' s')
  }
  if(!p.dead)levelIntro(c,w,p,time)
  if(state.settings.mode==='survival')survivalHud(c,state,p)
  ui(c,state,p,target,keys)
  if(state.specialHint&&!p.dead&&!w.startIn&&time>=0&&state.freeze==null)specialNotice(c,state.specialHint,w,p,dx)
}

function survivalHud(c,{world:w,time,rows,id},p){
  const me=rows.find(a=>a.id===id)
  const left=rows.filter(a=>a.outAt==null).length
  if(w.observer){
    if(time-me.outAt<2&&p.outAt==null){
      message(c,'AUSGESCHIEDEN','Platz '+me.rank+' · Kamera mit Zieltaste wechseln')
    }
    hudBox(c,0,338,W,22,'#111424f5')
    label(c,'AUS · #'+me.rank,10,353,pink,11)
    label(c,'KAMERA · '+p.name,79,353,pilotInk(pilotColor(p)),10,'left',190/(9+Array.from(p.name).length))
    label(c,'ZIEL WECHSELT KAMERA',W-10,353,amber,10,'right')
  }else if(time>=0&&p.lives){
    const ms=Math.round(time*1000)
    const interval=reserveInterval*1000
    const expiry=interval-ms%interval
    const warn=p.lives>1&&expiry<=10000
    const expired=ms>=interval&&ms%interval<2000&&p.deaths+Math.floor(ms/interval)<3
    const text=warn?'-1 LEBEN IN '+Math.ceil(expiry/1000)+' s':
      expired?'RESERVE VERFALLEN':p.lives===1?'LETZTES LEBEN':p.lives+' LEBEN'
    const y=!p.dead&&p.y>270?48:318
    hudBox(c,4,y,150,16,'#090f1fea')
    label(c,text,9,y+12,warn||expired||p.lives===1?pink:aqua,10)
    if(rows.length>1)label(c,left+'/'+rows.length,149,y+12,ink,9,'right')
  }
}
function finishFrame(c,f,mode){
  const field=c.fieldWidth
  c.fieldWidth=undefined
  c.save()
  c.globalAlpha=.6*Math.max(0,1-f*5)
  hudBox(c,0,0,640,H,ink)
  c.globalAlpha=1
  const h=H/2*Math.min(1,f*1.6)**3
  hudBox(c,0,0,640,h,'#070d1a')
  hudBox(c,0,H-h,640,h,'#070d1a')
  hudBox(c,0,h,640,1,amber)
  hudBox(c,0,H-h-1,640,1,amber)
  c.globalAlpha=Math.min(1,f*5,(1-f)*6)
  hudBox(c,214,158,212,42,'#070d1af0')
  label(c,mode==='survival'?'RUNDENENDE':'ZEIT ABGELAUFEN',320,186,amber,19,'center')
  c.restore()
  c.fieldWidth=field
}
