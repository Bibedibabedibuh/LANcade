// The browser and the room use the same metre coordinates and simulation clock.
export const HZ=60, GOAL=180, LIMIT=120*HZ, SPEED=6.5, ACCEL=44, FOOT=.23, EDGE=.08
export const MARKS=[60,120,165]
export const courseCode=seed=>seed.toString(36).toUpperCase().padStart(7,'0')
export function decodeCourse(value){
  if(typeof value!=='string'||!/^[0-9a-z]{7}$/i.test(value))return null
  const seed=Number.parseInt(value,36)
  return seed<=0xffffffff?seed:null
}
export const wrap=x=>((x%10)+10)%10
export const delta=(to,from)=>wrap(to-from+5)-5
export const stable=a=>a.kind!=='glass'&&a.kind!=='rail'
export const at=(a,t)=>a.kind==='rail'?wrap(a.x+.85*Math.sin(t*.026+a.id)):a.x
// A missed step costs 60 ticks. Leave six ticks for a pursuer who
// lands exactly one full jump later, even on a perfectly regular route.
export const ARM=6, WINDOW=HZ
export const remaining=(a,t)=>a.charge==null?0:Math.max(0,a.charge+ARM+WINDOW-t)
export const ready=(a,t)=>remaining(a,t)>0&&t>=a.charge+ARM
export const available=(a,t,id)=>ready(a,t)&&!a.owners?.includes(id)
export const SPRING_HALF=.84
// At 20 m/s² these reach 2.50, 3.60 and 4.90 m above the takeoff.
export const JUMP=10, SPRING=12, RESONANCE=14
export function launchSpeed(a,t,id,gap){
  if(a.kind!=='spring'||gap>SPRING_HALF)return JUMP
  return available(a,t,id)?RESONANCE:SPRING
}
export const absent=(a,t)=>a.crack!=null&&t>=a.crack+27&&t<a.crack+267
export const flight=(v,h)=>(v+Math.sqrt(v*v-40*h))/20
export function random(seed){
  let x=seed>>>0
  return ()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296)
}
export function tower(seed){
  const next=random(seed), pads=[]
  function add(x,y,w,kind){
    pads.push({x:wrap(x),y,w,kind,id:pads.length})
  }
  add(5,0,9.8,'flag')
  let x=5,sign=next()<.5?-1:1
  for(let n=1;n<120;n++){
    if(next()<.62)sign=-sign
    const y=n*1.5+(n>=12&&n<117&&n%2?(next()-.5)*.4:0)
    const dx=n<12?2.12+next()*.22:2+next()*.6
    // Reserve edge crossings for deliberate shortcuts. Keep most main
    // platforms intact on small screens, especially during the introduction.
    if(Math.abs(x+sign*dx-5)>3.65&&(n<12||next()<.81))sign=-sign
    x=wrap(x+sign*dx)
    const kind=n===118||n>5&&n<117&&n%7===0?'spring':n%10===0?'flag':'step'
    const w=kind==='flag'?4:kind==='spring'?3.6:n<15?3.2:3.1-.65*n/120
    add(x,y,w,kind)
    // Keep the entire optional lane clear of the normal landing corridor.
    if(n>=18&&n<114&&n%3===0)add(x+5,y+.75,1.9,n<50||next()<.55?'rail':'glass')
  }
  if(!safePath(pads))throw Error('Keine sichere Route im Spielwerk')
  return pads
}
// A constructive route from rest to rest, even if every spring is live.
// Aim for the near shoulder. Optional pads lie at least 4.15 m away
// from this landing lane and cannot intercept the descent.
export function safePath(pads){
  let x=5,y=0
  for(const a of pads){
    if(!stable(a)||a.y===0)continue
    const gap=delta(a.x,x),shoulder=a.kind==='spring'?1.17:0
    const target=wrap(a.x-Math.sign(gap||1)*shoulder)
    const travel=Math.abs(delta(target,x))
    const time=flight(10,a.y-y)
    if(!(time>0)||a.w/2<shoulder+.36||a.y<=y)return false
    // Reserve one tick for discretisation and a further 12 cm of travel.
    if(travel+.12>SPEED*(time-SPEED/ACCEL-1/HZ))return false
    x=target
    y=a.y
  }
  return y+2.5>=GOAL
}
export function horizontal(p){
  const acc=p.vx*p.dir<0?54:ACCEL
  p.vx+=Math.max(-acc/HZ,Math.min(acc/HZ,p.dir*SPEED-p.vx))
  p.x=wrap(p.x+p.vx/HZ)
}
export function jumper(person,slot){
  // The slot determines the badge, never the reach of the opening jump.
  return {...person,slot,x:5,y:0,
    vx:0,vy:10,dir:0,best:0,safe:0,launch:0,base:0,jumps:0,falls:0,edges:0,
    boosts:0,rescues:0,online:true,finish:null,seq:0,splits:[]}
}
export function bounce(p,a,t,gap=Infinity){
  p.y=p.base=a.y
  p.vy=launchSpeed(a,t,p.id,gap)
  p.launch=t
  p.jumps++
  if(p.vy>JUMP)p.springAt=t
  if(p.vy===RESONANCE){p.boosts++;p.boostAt=t}
  if(stable(a)&&a.y>=(p.safeY??0)){
    p.safe=a.id
    p.safeY=a.y
  }
  p.last=a.id
}
// Crossing is swept, including the horizontal wrap and moving platform.
export function fly(p,pads,t){
  if(p.dnf||p.finish!=null||t<=0)return
  if(p.reset!=null){
    if(t>=p.reset){
      const a=pads[p.safe]
      p.x=a.x
      p.vx=0
      p.reset=null
      bounce(p,a,t)
    }
    return
  }
  const lastX=p.x, lastY=p.y
  horizontal(p)
  p.y+=p.vy/HZ-10/HZ**2
  p.vy-=20/HZ
  p.best=Math.max(p.best,Math.min(18000,Math.round(p.y*100)))
  const mark=MARKS[p.splits.length]
  if(mark!=null&&p.y>=mark-1e-8)p.splits.push(t)
  if(p.y>=GOAL-1e-8){
    p.finish=t
    p.y=GOAL
    p.best=18000
    return
  }
  if(p.vy>=0)return
  const floor=(p.safeY??0)-4
  for(let i=pads.length-1;i>=0;i--){
    const a=pads[i]
    if(a.y>lastY+1e-8)continue
    if(a.y<p.y-1e-8||a.y<floor)break
    if(absent(a,t))continue
    const f=Math.min(1,Math.max(0,(lastY-a.y)/(lastY-p.y||1)))
    const x=wrap(lastX+delta(p.x,lastX)*f)
    const gap=Math.abs(delta(x,at(a,t-1+f)))
    if(gap>a.w/2+FOOT+EDGE)continue
    if(gap>=a.w/2+FOOT-.1)p.edges++
    if(p.base-a.y>=2)p.rescues++
    p.x=x
    return {p,a,gap}
  }
  if(p.y<floor){
    p.falls++
    p.reset=t+48
    p.vx=p.vy=0
  }
}
export function compare(a,b){
  return Number(!!a.dnf)-Number(!!b.dnf)||(a.finish??Infinity)-(b.finish??Infinity)||b.best-a.best
}
export function ranked(players){
  const rows=[...players].sort(compare)
  let rank=1
  return rows.map((p,i)=>{
    if(i&&compare(p,rows[i-1]))rank=i+1
    return {...p,rank:p.dnf?null:rank}
  })
}
