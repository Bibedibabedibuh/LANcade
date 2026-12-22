// Fixed 60 Hz simulation. Positions in metres, time in seconds, angles in
// radians. Positive y is up. A positive rotation lifts the front wheel.
export const HZ=60, WHEELBASE=1.5, RADIUS=.36
const dt=1/HZ, turn=2*Math.PI, gravity=20, maxSpin=8.5
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
const smooth=t=>t*t*(3-2*t)
const sector=90
// Run-up, ramp length, rise, next pass height, approach rollers, hazard.
const course=[
  [24,12,4,0,0,'log'],
  [15,14,6,-5,1,'rock'],
  [22,13,5,1,2],
  [16,16,8,-3,1,'log'],
  [25,10,3,-7,2,'rock'],
  [19,12,5,-3,0,'log'],
  [13,15,8,2,1,'rock'],
  [24,13,5,6,2],
  [16,13,6,1,1,'rock'],
  [22,12,4,-5,2,'log'],
  [13,16,8,-9,0,'rock'],
  [19,15,6,-4,1,'log'],
  [20,11,4,0,2,'rock'],
  [17,16,8,-4,1,'log'],
]
export const LENGTH=course.length*sector
export const checkpoints=course.map((_,i)=>i*sector)
export const ramps=course.map(([run,len],i)=>({x:i*sector+run,end:i*sector+run+len}))
export const obstacles=course.flatMap(([,,,,,type],i)=>type?[{
  type,x:ramps[i].end+9+(i%4)*2,width:type==='rock'?2:1.55,height:type==='rock'?1.5:1.12,
}]:[])
const section=x=>clamp(Math.floor(x/sector),0,course.length-1)
export function ground(x){
  if(x<=0)return 0
  if(x>=LENGTH)return course.at(-1)[3]
  const i=section(x), [run,len,height,next,bumps]=course[i]
  const base=i?course[i-1][3]:0
  const d=x-i*sector
  if(d<run)return base+.42*(1-Math.cos(turn*bumps*d/run))
  if(d<run+len)return base+height*((d-run)/len)**1.75
  const gap=d-run-len
  // Behind each lip the trail drops into a bowl and banks out to a flat
  // checkpoint. Both ends of the landing slope have zero grade.
  return base+height*(1-smooth(Math.min(1,gap/8)))+
    (next-base)*smooth(gap/(sector-run-len))
}
export const slope=x=>Math.atan((ground(x+.6)-ground(x-.6))/1.2)

// Compute suspension support from both tyres, including when the bike is
// tilted. Centre-only tests let the front wheel clip through steep slopes.
function support(x,angle){
  const dx=Math.cos(angle)*WHEELBASE/2,dy=Math.sin(angle)*WHEELBASE/2
  return Math.max(ground(x+dx)-dy,ground(x-dx)+dy)+RADIUS
}
export function createRider(player){
  return {...player,x:0,y:RADIUS,vx:0,vy:0,angle:0,spin:0,grounded:true,
    elapsed:0,finish:null,crash:0,crashes:0,checkpoint:0,tricks:0,flips:0,
    event:0,feedback:'',combo:0,flight:0}
}
function signal(p,feedback){
  p.event++
  p.feedback=feedback
}
function crash(p){
  p.crashes++
  p.crash=1.15
  p.vx=p.vy=p.spin=0
  signal(p,'crash')
}
function ride(p,gas,brake,lean){
  const i=section(p.x), lip=ramps[i].end
  const angle=slope(p.x),speed=Math.hypot(p.vx,p.vy)
  const force=(brake?-18:gas?13:-2.7)-7*Math.sin(angle)
  const v=clamp(speed+force*dt,0,23)
  const oldX=p.x
  p.x+=v*Math.cos(angle)*dt
  p.angle=slope(p.x)+lean*.13
  if(oldX<lip&&p.x>=lip&&v>3){
    const [,length,height]=course[i]
    const takeoff=Math.atan(1.75*height/length)
    p.angle=takeoff+lean*.13
    p.vx=v*Math.cos(takeoff)
    p.vy=v*Math.sin(takeoff)
    p.y=support(lip,p.angle)+(p.x-lip)*Math.tan(takeoff)
    p.grounded=false
    // Predict the landing window from the actual launch speed and trail.
    // Bots use this estimate to decide whether to attempt a double.
    let t=.2
    while(t<3&&p.y+p.vy*t-gravity*t*t/2>ground(p.x+p.vx*t)+RADIUS)t+=.025
    p.flight=t
    return
  }
  p.vx=v*Math.cos(angle)
  p.vy=v*Math.sin(angle)
  p.y=support(p.x,p.angle)
}
function fly(p,lean){
  p.spin+=(lean*maxSpin-p.spin)*.24
  p.angle+=p.spin*dt
  const flips=Math.round(p.angle/turn)
  const tilt=p.angle-flips*turn
  // Releasing near level gently squares the wheels. A half-turn or a
  // full-speed rotation at touchdown still throws the rider.
  if(!lean&&p.vy<0&&Math.abs(tilt)<.85)p.angle-=tilt*.055
  p.x+=p.vx*dt
  p.y+=p.vy*dt-gravity*dt*dt/2
  p.vy-=gravity*dt
  if(p.vy>0||p.y>support(p.x,p.angle))return
  const angle=slope(p.x)
  if(Math.abs(p.angle-flips*turn-angle)>.9||Math.abs(p.spin)>7||hitObstacle(p))return crash(p)
  p.grounded=true
  p.angle=angle
  p.y=support(p.x,angle)
  p.spin=p.flight=0
  p.vy=0
  if(flips){
    p.combo=flips
    p.flips+=Math.abs(flips)
    p.tricks+=100*Math.abs(flips)
    signal(p,'trick')
  }
}
function hitObstacle(p){
  const dx=Math.cos(p.angle)*WHEELBASE/2,dy=Math.sin(p.angle)*WHEELBASE/2
  return obstacles.some(o=>{
    if(Math.abs(p.x-o.x)>o.width/2+WHEELBASE/2+RADIUS)return false
    const top=ground(o.x)+o.height
    return [1,-1].some(end=>Math.abs(p.x+end*dx-o.x)<o.width/2+RADIUS&&p.y+end*dy-RADIUS<top)
  })
}
export function step(p,input={}){
  if(p.finish!=null)return
  p.elapsed+=dt
  if(p.crash>0){
    p.crash=Math.max(0,p.crash-dt)
    if(p.crash<1e-8){
      p.x=p.checkpoint
      p.y=ground(p.x)+RADIUS
      p.crash=p.angle=p.spin=p.flight=0
      p.grounded=true
      signal(p,'respawn')
    }
    return
  }
  const lean=Number(!!input.back)-Number(!!input.forward),from=p.x
  if(p.grounded)ride(p,input.gas,input.brake,lean)
  else fly(p,lean)
  if(p.crash)return
  if(hitObstacle(p))return crash(p)
  if(p.x>=LENGTH){
    p.finish=p.elapsed-dt*(p.x-LENGTH)/(p.x-from)
    p.x=LENGTH
    p.vx=p.vy=0
    signal(p,'finish')
  }else if(p.x>=p.checkpoint+sector){
    p.checkpoint+=sector
    signal(p,'checkpoint')
  }
}

export function botInput(p,level=1){
  const style=Number(String(p.id).split('-').at(-1))||0
  const index=section(p.x)+style
  const pace=[17.6,20.8,23][level]-.095*((7*style+section(p.x))%11)
  const input={gas:Math.hypot(p.vx,p.vy)<pace,brake:false,back:false,forward:false}
  if(level===0||p.grounded||p.crash||p.finish!=null)return input
  if(level===1?index%2:index%4===0)return input
  const count=level===2&&index%3&&p.flight*maxSpin>turn*2+1.6?2:1
  const target=(index%3?1:-1)*turn*count
  // Use the ordinary lean controls and release before the target angle to
  // let the remaining angular momentum carry the bike into the landing.
  const delta=target-p.angle-p.spin*.058
  input.back=delta>.2
  input.forward=delta<-.2
  return input
}
export const score=p=>(p.finish??p.elapsed)-(p.tricks??0)/100
export function compare(a,b){
  if(a.finish!=null&&b.finish!=null)return score(a)-score(b)
  if(a.finish!=null)return -1
  if(b.finish!=null)return 1
  return b.x-a.x||(b.tricks??0)-(a.tricks??0)
}
