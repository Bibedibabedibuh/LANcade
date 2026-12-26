// Distances in metres, simulation time in ticks. Client and server share all trajectories.
export const HZ=60,W=14.7,V=13,SPEED=7,CHARGE=144
export const DOCK=42,HATCH=1.55
export const FINAL=15*HZ
export const finale=(s,t)=>t>=s.seconds*HZ-FINAL
export const oreVisible=(a,s,t)=>a.gems&&(!a.finale||finale(s,t))
export const defaults={seconds:120,contact:1,powers:1,hazards:1,assist:1}
// All three aids use the same tier. A saved best and the points earned so far
// keep an intentional fall from unlocking a shortcut.
export const aids=[
  {rate:1,reset:48},
  {start:10,stop:6,rate:4/3,reset:30,every:4,half:.6,rise:3.4},
  {start:6,stop:3,rate:1.6,reset:18,every:3,half:.85,rise:3.8}
]
export function updraft(p,a){
  const aid=aids[p.assist]
  if(p.assist&&a.kind==='step'&&a.y>p.safeY&&a.y%(1.5*aid.every)===0)return aid
}
export const durations=[60,90,120,150,180]
// Art uses a 180-unit sky. Keep all splits fixed even if the ship is farther
// away. Sprints follow the first part of the 120 s climb without docking.
export const distance=s=>s.seconds*3
export const goal=s=>s.seconds<120?Infinity:s.target??distance(s)
const section=s=>Math.max(distance(defaults),distance(s))/4
export const scale=s=>section(s)/45
export const marks=s=>[1,2,3].map(i=>i*section(s)).filter(m=>m<distance(s))
export function altitude(y,s){
  const orbit=3*section(s)
  if(s.seconds>=120&&y>orbit)return Math.min(180,135+45*(y-orbit)/(goal(s)-orbit))
  return Math.max(0,Math.min(y/scale(s),s.seconds<120?distance(s)/scale(s)-1:180))
}
export const zone=h=>['Boden','Mooswald','Berggipfel','Luft','Wolken','Stratosphäre','Weltall','Raumschiff'][[10,45,75,90,110,135,168].filter(m=>h>=m).length]
export const bottom=(p,s)=>Math.min(goal(s)-V+4.85,Math.max(-1.25,p.cam??p.y-4.9))
export const courseCode=seed=>seed.toString(36).toUpperCase().padStart(7,'0')
export function decodeCourse(value){
  if(typeof value!=='string'||!/^[0-9a-z]{7}$/i.test(value))return null
  const seed=Number.parseInt(value,36)
  return seed<=0xffffffff?seed:null
}
export const wrap=x=>((x%W)+W)%W
export const delta=(to,from)=>wrap(to-from+W/2)-W/2
export const stable=a=>!a.side
export const travel=a=>a.risk ? .4 : a.kind==='rail'?1.05:.64
export const at=(a,t)=>a.kind==='rail'?a.x+travel(a)*Math.sin(t*.026+a.id):a.x
export const high=(a,t)=>a.kind==='lift'?a.y+travel(a)*Math.sin(t*.033+a.id):a.y
export const aim=(a,t)=>.54*Math.sin(t*.052+a.id)
export const pulse=(a,t)=>(t+1560+a.id*31)%156
export const absent=(a,t)=>a.kind==='phase'?pulse(a,t)>=96:a.crack!=null&&t>=a.crack+27&&t<a.crack+267
export function random(seed){
  let x=seed>>>0
  return ()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296)
}
export const names={turbo:'Turbofeder',triple:'Dreifachfeder',jet:'Jetpack',net:'Fangnetz',magnet:'Uranmagnet',portal:'Taschenportal',
  frost:'Frost',swap:'Polwechsel',rubber:'Gummifeder',leak:'Leck im Beutel'}
const powers=['turbo','magnet','triple','net','portal','jet'],hazards=['frost','rubber','leak','swap']
export function tower(seed,s=defaults){
  const next=random(seed),pads=[],main=[]
  let x=W/2,sign=next()<.5?-1:1,bonus=seed%6,trap=seed%3
  const add=pad=>{pad.id=pads.length;pads.push(pad);return pad}
  add({x,y:0,w:W,kind:'start'})
  // Short races have no finish line. Even an uninterrupted run of boosts must have room.
  const length=Number.isFinite(goal(s))?goal(s):s.seconds*7.5
  for(let n=1;n*1.5<length;n++){
    if(next()<.55)sign=-sign
    const dx=2.55+next()*.72,y=n*1.5,h=altitude(y,s)
    if(Math.abs(x+sign*dx-W/2)>5.45)sign=-sign
    x+=sign*dx
    const gap=goal(s)-y
    const kind=gap>6&&n%9===5?(h<75?'mushroom':'boost'):'step'
    // At every fork two consecutive lines of ledges share the same ascent.
    // Their horizontal offsets mirror each other across the wrap boundary.
    const branch=n>=12&&n%10>=2&&n%10<=4&&gap>6
    const a=main[n]=add({x,y,w:n<5||n%10===0||branch?4:2.7,kind})
    // Funnel the last four jumps towards the ship without changing the seed sequence.
    if(gap<=6){
      a.x=W/2+(x-W/2)*(gap-1.5)/6
      if(gap===1.5)a.w=4
      continue
    }
    if(s.powers&&n%(s.powers===2?4:7)===3&&goal(s)-y>5)a.item=powers[bonus++%6]
    else if(n%4===2)a.gems=1
    else if(n%8===1&&n>1){a.gems=3;a.finale=true}
    if(branch){
      a.safeRoute=true
      const step=n%10-2
      const superOre=step===2&&(Math.floor(n/10)+seed)%3===1
      add({x:wrap(x+W/2),y:y+.18,w:1.6,side:true,risk:true,
        kind:['crack','rail','lift'][step],gems:superOre?6:step===0?3:1,superOre})
      continue
    }
    if(n%2||goal(s)-y<2)continue
    const k=['crack','rail','lift','cannon','phase','log','crack','lift','phase','rail'][n/2%10]
    const b=add({x:wrap(x+W/2),y:y+.55,w:k==='log'||k==='cannon'?2.7:1.6,kind:k,side:true})
    if(k==='log'){b.exit=n+4;continue}
    if(k==='cannon')continue
    if(s.hazards&&n%6===4&&goal(s)-b.y>5)b.item=hazards[trap++%(s.hazards===2?4:3)]
    else b.gems=k==='crack'?3:1
  }
  for(const a of pads)if(a.kind==='log'){
    const exit=main[a.exit]
    if(exit)a.exit=exit.id
    else{a.kind='rail';delete a.exit}
  }
  // Fit the entire swept sprite and pickup envelope inside the playfield.
  // Resolve logs first because an unavailable exit turns them into rails.
  for(const a of pads){
    if(a.kind==='start')continue
    const loot=a.superOre?1.15:a.gems===3?1.09:a.item?.95:0
    const extent=Math.max(a.w/2+.1,loot,a.kind==='cannon'?2.3:0)
    const margin=.25+extent+(a.kind==='rail'?travel(a):0)
    a.x=Math.max(margin,Math.min(W-margin,a.x))
    if(a.risk){
      const wide=pads[a.id-1],dx=wide.x-a.x
      if(Math.abs(dx)<6.1)wide.x=a.x+Math.sign(dx)*6.1
    }
  }
  return pads
}
export function safePath(pads){
  let prev=pads[0]
  for(const a of pads.slice(1).filter(stable)){
    const dt=(10+Math.sqrt(100-40*(a.y-prev.y)))/20
    if(!(dt>0)||Math.abs(delta(a.x,prev.x))>SPEED*(dt-SPEED/48-1/HZ))return false
    prev=a
  }
  return true
}
export function jumper(person,slot){
  return {...person,slot,x:W/2,y:0,vx:0,vy:10,dir:0,best:0,safe:0,safeY:0,launch:0,base:0,
    jumps:0,falls:0,boosts:0,rescues:0,heads:0,shoves:0,shots:0,online:true,finish:null,seq:0,splits:[],
    flow:0,flowY:0,peakFlow:0,flowJumps:0,superOre:0,
    uranium:0,taken:[],ready:CHARGE,immune:3*HZ,assist:0,drafts:0}
}
export const taken=(p,a)=>!!(p.taken[a.id>>>5]&(1<<(a.id%32)))
export const bad=a=>hazards.includes(a.item)
export const charged=(p,t)=>p.triple>0||t>=p.ready
export const chargeLevel=(p,t)=>charged(p,t)?1:Math.max(0,1-(p.ready-t)/CHARGE)
export const effect=(p,t,key)=>p.bad===key&&t<p.until
// A charge can become ready in flight. One second impulse per take-off,
// even with the triple spring. Do not cut short a faster launch.
export const canDouble=(p,t)=>t>0&&charged(p,t)&&!p.doubled&&!p.cannon&&!p.pipe&&!p.reset&&
  !p.dnf&&p.finish==null&&p.vy<10&&!effect(p,t,'rubber')
function collect(p,a,t){
  if(a.gems){p.uranium+=a.gems;p.gemAt=t;if(a.superOre)p.superOre++}
  else if(bad(a)){
    if(t<p.until)return
    p.bad=a.item
    p.until=t+({frost:150,swap:144,rubber:180,leak:180}[a.item])
    p.reverseAt=t+24
    p.reverseLeft=2
  }else if(a.item==='portal'||a.item==='jet'){
    if(p.stock)return
    p.stock=a.item
  }else if(a.item==='net')p.net=true
  else if(a.item==='triple')p.triple=3
  else p[a.item]=t+(a.item==='magnet'?600:360)
  p.pickup=a.item
  p.pickAt=t
  p.taken[a.id>>>5]|=1<<(a.id%32)
}
export function launch(p,t,height,type){
  p.base=p.y
  p.vy=Math.sqrt(40*height)
  p.launch=t
  p.type=type
  p.jumps++
  if(height>2.5||type==='double')p.boosts++
}
export function bounce(p,a,t,gap){
  const draft=gap!=null&&updraft(p,a)
  // Only actual landings count. Portals, tube exits and respawns cannot
  // farm Flow. Compare the nominal height so riding a lift is not a combo.
  if(gap!=null){
    if(a.y>p.flowY){
      p.flowY=a.y
      p.flow=Math.min(20,p.flow+1)
      p.peakFlow=Math.max(p.peakFlow,p.flow)
    }else if(p.flow<20)p.flow=Math.max(0,p.flow-2)
  }
  p.y=high(a,t)
  p.doubled=false
  p.last=a.id
  if(effect(p,t,'swap')&&t>=p.reverseAt&&--p.reverseLeft<=0)p.until=t
  if(stable(a)&&a.y>=p.safeY){p.safe=a.id;p.safeY=a.y}
  if(a.kind==='cannon'){
    p.x=a.x;p.vx=p.vy=0;p.cannon=a.id;p.enter=t
    return
  }
  if(a.kind==='log'&&(gap==null||gap<.65||t-a.open<48)){
    p.pipe=a.exit;p.enter=t;p.x=a.x;p.vx=p.vy=0
    return
  }
  if(a.kind==='mushroom'||a.kind==='boost'){
    const tilt=a.kind==='mushroom'&&t-a.hit<42&&a.sideUp*delta(p.x,a.x)>.18
    return launch(p,t,tilt?6:5,a.kind)
  }
  if(p.flow===20&&gap!=null){
    p.flow=0;p.flowJumps++
    return launch(p,t,7,'flow')
  }
  if(draft&&gap<=draft.half){
    p.drafts++
    return launch(p,t,draft.rise,'draft')
  }
  launch(p,t,2.5,'hop')
}
export function portalTarget(p,pads,t,s){
  const ceiling=bottom(p,s)+V-.18
  let best=p.y,target
  for(const a of pads){
    if(a.y>ceiling+.65)break
    const y=high(a,t)
    if(y>best&&y<=ceiling&&!absent(a,t)){best=y;target=a}
  }
  return target
}
export function command(p,pads,t,s,key){
  if(t<=0||p.reset||p.pipe||p.finish!=null||p.dnf)return
  if(key==='jump'){
    if(!canDouble(p,t))return
    p.doubled=true
    if(p.triple>0)p.triple--
    p.ready=t+CHARGE
    return launch(p,t,2.5,'double')
  }
  if(key!=='action'||p.type==='shot'&&p.vy>0&&!p.cannon)return
  if(p.cannon){
    const angle=aim(pads[p.cannon],t)
    p.vx=20*Math.tan(angle)
    p.cannon=null
    p.shots++
    p.pushEnd=t;p.immune=t+HZ
    return launch(p,t,10,'shot')
  }else if(p.stock==='portal'){
    const a=portalTarget(p,pads,t,s)
    if(!a)return
    p.x=at(a,t);p.y=high(a,t);p.vx=0;p.cam=p.y-3.4
    p.warp=t
    bounce(p,a,t)
  }else if(p.stock==='jet'){
    const rise=Math.min(8,goal(s)-5-p.y)
    if(rise<=0)return
    launch(p,t,rise,'jet')
  }else return
  p.stock=null
}
function horizontal(p,t,dt){
  if(!(p.type==='shot'&&p.vy>0)){
    const dir=effect(p,t,'swap')&&t>=p.reverseAt?-p.dir:p.dir
    const d=(effect(p,t,'frost')?24:48)*dt
    p.vx+=Math.max(-d,Math.min(d,SPEED*dir-p.vx))
  }
  p.x=wrap(p.x+p.vx*dt+(t<p.pushEnd?p.push/12:0))
}
// Find the first nominal height in a variable-density fork.
function index(pads,y){
  let lo=0,hi=pads.length
  while(lo<hi){
    const i=(lo+hi)>>1
    if(pads[i].y<y)lo=i+1
    else hi=i
  }
  return lo
}
export function fly(p,pads,t,s=defaults){
  if(p.dnf||p.finish!=null||t<=0||p.cannon)return
  // Only award the extra fraction of each tick spent catching up. Keep
  // earned charge when the aid ends. Fifteenths represent both rates exactly.
  if((p.assist||p.flow>=10)&&p.ready>t&&!p.triple){
    const earlier=p.ready-(aids[p.assist].rate-1)-(p.flow>=10 ? .2 : 0)
    p.ready=Math.max(t,Math.round(earlier*15)/15)
  }
  if(p.pipe){
    if(t-p.enter<20)return
    const a=pads[p.pipe]
    p.pipe=null;p.x=a.x;p.warp=t;p.cam=a.y-3.4
    bounce(p,a,t)
  }
  if(p.reset!=null){
    if(t>=p.reset){
      const a=pads[p.safe]
      p.x=a.x;p.vx=0;p.reset=null;p.immune=t+48
      bounce(p,a,t)
    }
    return
  }
  const lastX=p.x,lastY=p.y,dt=(t<p.turbo?1.25:1)/HZ
  horizontal(p,t,dt)
  p.y+=p.vy*dt-10*dt*dt
  // Leave room to plan ahead and keep the deck still during repeated bounces.
  const camera=p.cam??-1.25
  const desired=Math.max(p.y-6.2,Math.min(p.y-1.5,p.base-3.4))
  p.cam=camera+Math.max(-.24,Math.min(.36,(desired-camera)*.13))
  p.vy-=20*dt
  const dock=goal(s)
  p.best=Math.max(p.best,Math.min(dock*100-1,Math.round(p.y*100)))
  const mark=(p.splits.length+1)*section(s)
  if(mark<distance(s)&&p.y>=mark-1e-8)p.splits.push(t)
  if(goal(s)-p.y<=5)p.until=0
  if(p.y>=dock-1e-8){
    p.y=dock
    if(Math.abs(p.x-W/2)<=HATCH&&p.vy>=0){
      p.finish=t;p.best=dock*100;p.vy=p.vx=0;return
    }
    p.vy=Math.min(0,p.vy)
  }
  const floor=p.safeY-4
  let hit
  for(let i=index(pads,p.y-2.5);i<pads.length;i++){
    const a=pads[i]
    if(a.y>Math.max(lastY,p.y)+2.6)break
    const y=high(a,t),x=at(a,t)
    if((oreVisible(a,s,t)||a.item)&&!taken(p,a)&&!(a.kind==='crack'&&absent(a,t))){
      const radius=a.gems&&p.magnet>t&&!effect(p,t,'leak')?1.5:.65
      if(Math.hypot(delta(x,p.x),y+.15-p.y)<=radius)collect(p,a,t)
    }
    if(y<floor||p.vy>=0||absent(a,t))continue
    const from=lastY-high(a,t-1),to=p.y-y
    if(from< -1e-8||to>1e-8||from<=to)continue
    const f=Math.max(0,Math.min(1,from/(from-to)))
    const gap=Math.abs(delta(lastX+delta(p.x,lastX)*f,at(a,t-1+f)))
    if(gap<=a.w/2+.24&&(!hit||f<hit.f))hit={p,a,gap,f}
  }
  if(hit)return hit
  if(p.net&&p.y<floor+1&&p.vy<0){
    p.net=false;p.y=floor+1;p.rescues++
    launch(p,t,5,'net')
  }else if(p.y<floor){
    if(p.flow<20)p.flow=Math.max(0,p.flow-4)
    p.falls++;p.reset=t+aids[p.assist].reset;p.vx=p.vy=0
  }
}
export function landing(p,pads,t,s){
  if(t<=0||p.vy>2||p.reset||p.cannon||p.pipe||p.finish!=null)return
  const probe={...p,splits:[...p.splits],taken:[...p.taken]}
  for(let i=1;i<=30;i++){
    const hit=fly(probe,pads,t+i,s)
    if(hit)return {x:probe.x,y:high(hit.a,t+i)}
    if(probe.reset||probe.finish!=null)return
  }
}
export const score=p=>Math.round(p.best/10)+(p.uranium||0)*25
export function compare(a,b){
  return Number(!!a.dnf)-Number(!!b.dnf)||score(b)-score(a)||b.best-a.best||(a.finish??Infinity)-(b.finish??Infinity)||0
}
export function ranked(players){
  const rows=[...players].sort(compare)
  let rank=1
  return rows.map((p,i)=>{
    if(i&&compare(p,rows[i-1]))rank=i+1
    return {...p,rank:p.dnf?null:rank}
  })
}
